import express from 'express';
import { z } from 'zod';
import {
  User,
  Institution,
  LostItem,
  FoundItem,
  Claim,
  Match,
  CustodyHistory,
  TransferRequest,
  AuditLog,
} from '../models/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { createNotification, logAudit } from '../services/auditService.js';
import { broadcastDashboardUpdate } from '../services/socketService.js';

const router = express.Router();

// Dashboard summary stats for normal users
router.get('/user/stats', authenticate, async (req, res, next) => {
  try {
    const uid = req.user._id;
    const [myLost, myFound, potentialMatches, pendingClaims, approvedClaims, recovered] = await Promise.all([
      LostItem.countDocuments({ userId: uid }),
      FoundItem.countDocuments({ reporterId: uid }),
      Match.countDocuments({ lostOwnerId: uid, status: { $in: ['suggested', 'reviewed'] } }),
      Claim.countDocuments({ claimantId: uid, status: { $in: ['pending', 'under_review', 'additional_info_required'] } }),
      Claim.countDocuments({ claimantId: uid, status: 'approved' }),
      Claim.countDocuments({ claimantId: uid, status: 'completed' }),
    ]);
    res.json({
      myLostReports: myLost,
      myFoundReports: myFound,
      potentialMatches,
      pendingClaims,
      approvedClaims,
      recoveredItems: recovered,
    });
  } catch (err) {
    next(err);
  }
});

// Dashboard summary stats for institution staff
router.get('/staff/stats', authenticate, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const instFilter =
      req.user.role === 'staff' && req.user.institutionId
        ? { institutionId: req.user.institutionId._id || req.user.institutionId }
        : {};
    const transferFilter =
      req.user.role === 'staff' && req.user.institutionId
        ? {
            $or: [
              { fromInstitutionId: req.user.institutionId._id || req.user.institutionId },
              { toInstitutionId: req.user.institutionId._id || req.user.institutionId },
            ],
          }
        : {};

    const [totalFound, inCustody, pendingClaims, approvedClaims, pendingTransfers, completedRecoveries] =
      await Promise.all([
        FoundItem.countDocuments(instFilter),
        FoundItem.countDocuments({ ...instFilter, status: 'in_custody' }),
        Claim.countDocuments({ ...instFilter, status: { $in: ['pending', 'under_review', 'additional_info_required'] } }),
        Claim.countDocuments({ ...instFilter, status: 'approved' }),
        TransferRequest.countDocuments({ ...transferFilter, status: { $in: ['requested', 'approved', 'in_transit'] } }),
        FoundItem.countDocuments({ ...instFilter, status: 'recovered' }),
      ]);

    res.json({
      totalFoundItems: totalFound,
      itemsInCustody: inCustody,
      pendingClaims,
      approvedClaims,
      pendingTransfers,
      completedRecoveries,
    });
  } catch (err) {
    next(err);
  }
});

// Admin overview + analytics powered by real MongoDB data
router.get('/admin/overview', authenticate, requireRole('admin'), async (_req, res, next) => {
  try {
    const [
      totalUsers,
      totalInstitutions,
      totalLost,
      totalFound,
      totalClaims,
      successfulRecoveries,
      pendingApprovals,
      suspiciousAlerts,
      totalCustodyEvents,
    ] = await Promise.all([
      User.countDocuments(),
      Institution.countDocuments(),
      LostItem.countDocuments(),
      FoundItem.countDocuments(),
      Claim.countDocuments(),
      FoundItem.countDocuments({ status: 'recovered' }),
      Institution.countDocuments({ registrationStatus: 'pending' }),
      Claim.countDocuments({ riskLevel: { $in: ['medium', 'high'] } }),
      CustodyHistory.countDocuments(),
    ]);

    // Category distribution
    const categoryAgg = await FoundItem.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]);

    // Claim status breakdown
    const claimStatusAgg = await Claim.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);

    // Institution performance
    const institutions = await Institution.find({ registrationStatus: 'approved' }).select('name code').limit(8);
    const institutionPerformance = await Promise.all(
      institutions.map(async (inst) => {
        const [found, recovered] = await Promise.all([
          FoundItem.countDocuments({ institutionId: inst._id }),
          FoundItem.countDocuments({ institutionId: inst._id, status: 'recovered' }),
        ]);
        return { name: inst.code || inst.name.slice(0, 10), fullName: inst.name, found, recovered };
      })
    );

    // Monthly Lost vs Found vs Recovered (last 6 months)
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const label = start.toLocaleString('en-US', { month: 'short' });
      const [lost, found, recovered] = await Promise.all([
        LostItem.countDocuments({ createdAt: { $gte: start, $lt: end } }),
        FoundItem.countDocuments({ createdAt: { $gte: start, $lt: end } }),
        FoundItem.countDocuments({ status: 'recovered', recoveredAt: { $gte: start, $lt: end } }),
      ]);
      months.push({ month: label, lost, found, recovered });
    }

    res.json({
      stats: {
        totalUsers,
        totalInstitutions,
        totalLost,
        totalFound,
        totalClaims,
        successfulRecoveries,
        pendingApprovals,
        suspiciousAlerts,
        totalCustodyEvents,
      },
      charts: {
        monthlyTrends: months,
        categoryDistribution: categoryAgg.map((c) => ({ name: c._id, value: c.count })),
        claimStatuses: claimStatusAgg.map((s) => ({ name: s._id.replace(/_/g, ' '), value: s.count })),
        institutionPerformance,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Admin User Management
router.get('/admin/users', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const query = {};
    if (req.query.role) query.role = req.query.role;
    if (req.query.search) {
      query.$or = [
        { fullName: { $regex: req.query.search, $options: 'i' } },
        { email: { $regex: req.query.search, $options: 'i' } },
      ];
    }
    const users = await User.find(query)
      .populate('institutionId', 'name code')
      .sort({ createdAt: -1 });
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

router.patch('/admin/users/:id', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const data = z
      .object({
        role: z.enum(['user', 'staff', 'admin']).optional(),
        accountStatus: z.enum(['active', 'suspended', 'pending']).optional(),
        institutionId: z.string().nullable().optional(),
      })
      .parse(req.body);

    const user = await User.findByIdAndUpdate(req.params.id, data, { new: true }).populate('institutionId', 'name code');
    if (!user) return res.status(404).json({ message: 'User not found.' });

    await logAudit({
      actor: req.user,
      action: 'ADMIN_USER_UPDATED',
      entityType: 'User',
      entityId: user._id,
      ipAddress: req.ip,
      details: data,
    });
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// Admin Institution Management
router.get('/admin/institutions', authenticate, requireRole('admin'), async (_req, res, next) => {
  try {
    const institutions = await Institution.find()
      .populate('administratorId', 'fullName email')
      .sort({ createdAt: -1 });
    res.json({ institutions });
  } catch (err) {
    next(err);
  }
});

router.patch('/admin/institutions/:id', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const data = z
      .object({
        registrationStatus: z.enum(['pending', 'approved', 'rejected', 'suspended']).optional(),
        administratorId: z.string().nullable().optional(),
      })
      .parse(req.body);

    const institution = await Institution.findByIdAndUpdate(req.params.id, data, { new: true });
    if (!institution) return res.status(404).json({ message: 'Institution not found.' });

    if (data.registrationStatus === 'approved' && institution.administratorId) {
      await createNotification({
        userId: institution.administratorId,
        type: 'institution_approved',
        title: 'Institution Approved',
        message: `${institution.name} has been approved on the ReClaim 360 network.`,
        link: '/staff',
      });
    }

    await logAudit({
      actor: req.user,
      action: 'ADMIN_INSTITUTION_UPDATED',
      entityType: 'Institution',
      entityId: institution._id,
      ipAddress: req.ip,
      details: data,
    });
    broadcastDashboardUpdate('institutions');
    res.json({ institution });
  } catch (err) {
    next(err);
  }
});

// Admin Audit Logs
router.get('/admin/audit-logs', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    const query = {};
    if (req.query.status) query.status = req.query.status;
    if (req.query.entityType) query.entityType = req.query.entityType;
    const logs = await AuditLog.find(query).sort({ createdAt: -1 }).limit(120);
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

// Staff helper: list staff members in same institution for internal custody transfer dropdown
router.get('/staff/colleagues', authenticate, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const query = { role: { $in: ['staff', 'admin'] }, accountStatus: 'active' };
    if (req.user.role === 'staff' && req.user.institutionId) {
      query.institutionId = req.user.institutionId._id || req.user.institutionId;
    }
    const staff = await User.find(query).select('fullName email role institutionId').populate('institutionId', 'name code');
    res.json({ staff });
  } catch (err) {
    next(err);
  }
});

export default router;
