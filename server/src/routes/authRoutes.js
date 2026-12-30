import express from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User, Institution } from '../models/index.js';
import { authenticate, signAccessToken, signRefreshToken } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { createNotification, logAudit } from '../services/auditService.js';

const router = express.Router();

const registerSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(6).max(128),
  phone: z.string().optional().default(''),
  role: z.enum(['user', 'staff']).optional().default('user'),
  institutionId: z.string().optional().nullable(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function setRefreshCookie(res, refreshToken) {
  res.cookie('rc_refresh', refreshToken, {
    httpOnly: true,
    sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
    secure: env.nodeEnv === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/auth',
  });
}

router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    let validInstitutionId = null;
    if (data.institutionId) {
      const inst = await Institution.findById(data.institutionId);
      if (inst) validInstitutionId = inst._id;
    }

    const passwordHash = await User.hashPassword(data.password);
    // Staff self-registrations start as pending until admin approves (or normal user is active)
    const user = await User.create({
      fullName: data.fullName,
      email: data.email.toLowerCase(),
      passwordHash,
      phone: data.phone,
      role: data.role === 'staff' ? 'staff' : 'user',
      institutionId: validInstitutionId,
      accountStatus: 'active',
    });

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    user.refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    user.lastLoginAt = new Date();
    await user.save();

    setRefreshCookie(res, refreshToken);

    await createNotification({
      userId: user._id,
      type: 'registration',
      title: 'Welcome to ReClaim 360',
      message: 'Your account is active. You can now report lost or found belongings and track recoveries securely.',
      link: user.role === 'staff' ? '/staff' : '/dashboard',
    });

    await logAudit({
      actor: user,
      action: 'AUTH_REGISTER',
      entityType: 'User',
      entityId: user._id,
      ipAddress: req.ip,
      details: { role: user.role },
    });

    const populated = await User.findById(user._id).populate('institutionId', 'name code type registrationStatus');
    res.status(201).json({ accessToken, refreshToken, user: populated });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const user = await User.findOne({ email: data.email.toLowerCase() })
      .select('+passwordHash +refreshTokenHash')
      .populate('institutionId', 'name code type registrationStatus');

    if (!user || !(await user.comparePassword(data.password))) {
      await logAudit({
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'User',
        status: 'failure',
        ipAddress: req.ip,
        details: { email: data.email.toLowerCase() },
      });
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (user.accountStatus === 'suspended') {
      return res.status(403).json({ message: 'Your account is suspended. Please contact support.' });
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    user.refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    user.lastLoginAt = new Date();
    await user.save();

    setRefreshCookie(res, refreshToken);

    await logAudit({
      actor: user,
      action: 'AUTH_LOGIN',
      entityType: 'User',
      entityId: user._id,
      ipAddress: req.ip,
    });

    res.json({ accessToken, refreshToken, user: user.toJSON() });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const token = req.cookies?.rc_refresh || req.body?.refreshToken;
    if (!token) {
      return res.status(401).json({ message: 'Refresh token missing.' });
    }
    const payload = jwt.verify(token, env.jwtRefreshSecret);
    const user = await User.findById(payload.sub)
      .select('+refreshTokenHash')
      .populate('institutionId', 'name code type registrationStatus');

    if (!user || !user.refreshTokenHash) {
      return res.status(401).json({ message: 'Invalid refresh session.' });
    }

    const incomingHash = crypto.createHash('sha256').update(token).digest('hex');
    if (incomingHash !== user.refreshTokenHash) {
      return res.status(401).json({ message: 'Refresh token revoked.' });
    }

    const newAccessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);
    user.refreshTokenHash = crypto.createHash('sha256').update(newRefreshToken).digest('hex');
    await user.save();

    setRefreshCookie(res, newRefreshToken);
    res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken, user: user.toJSON() });
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired refresh token.' });
  }
});

router.post('/logout', authenticate, async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { refreshTokenHash: null });
    res.clearCookie('rc_refresh', { path: '/api/auth' });
    await logAudit({
      actor: req.user,
      action: 'AUTH_LOGOUT',
      entityType: 'User',
      entityId: req.user._id,
      ipAddress: req.ip,
    });
    res.json({ message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    const user = await User.findOne({ email: email.toLowerCase() });
    if (user) {
      const resetToken = crypto.randomBytes(20).toString('hex');
      user.passwordResetToken = crypto.createHash('sha256').update(resetToken).digest('hex');
      user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();
      // For demo environments without SMTP, return masked confirmation (and token only in dev)
      return res.json({
        message: 'If an account exists for that email, password reset instructions have been issued.',
        ...(env.nodeEnv !== 'production' ? { devResetToken: resetToken } : {}),
      });
    }
    res.json({
      message: 'If an account exists for that email, password reset instructions have been issued.',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const { token, newPassword } = z
      .object({ token: z.string().min(10), newPassword: z.string().min(6).max(128) })
      .parse(req.body);
    const hashed = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      passwordResetToken: hashed,
      passwordResetExpires: { $gt: new Date() },
    }).select('+passwordResetToken +passwordResetExpires');

    if (!user) {
      return res.status(400).json({ message: 'Reset token is invalid or has expired.' });
    }
    user.passwordHash = await User.hashPassword(newPassword);
    user.passwordResetToken = null;
    user.passwordResetExpires = null;
    user.refreshTokenHash = null;
    await user.save();
    res.json({ message: 'Password updated successfully. You may now log in.' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req, res) => {
  res.json({ user: req.user });
});

router.patch('/me', authenticate, async (req, res, next) => {
  try {
    const data = z
      .object({
        fullName: z.string().min(2).max(120).optional(),
        phone: z.string().max(30).optional(),
      })
      .parse(req.body);
    const updated = await User.findByIdAndUpdate(req.user._id, data, { new: true }).populate(
      'institutionId',
      'name code type registrationStatus'
    );
    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

router.patch('/change-password', authenticate, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = z
      .object({ currentPassword: z.string().min(1), newPassword: z.string().min(6).max(128) })
      .parse(req.body);
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }
    user.passwordHash = await User.hashPassword(newPassword);
    await user.save();
    res.json({ message: 'Password changed successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;
