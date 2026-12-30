import express from 'express';
import { z } from 'zod';
import { LostItem, FoundItem, Institution, User, AuditLog } from '../models/index.js';
import { logAudit } from '../services/auditService.js';

const router = express.Router();

// Dynamic landing page statistics from real MongoDB counts
router.get('/stats', async (_req, res, next) => {
  try {
    const [lostCount, foundCount, recoveredCount, institutionCount, activeUsers] = await Promise.all([
      LostItem.countDocuments(),
      FoundItem.countDocuments(),
      FoundItem.countDocuments({ status: 'recovered' }),
      Institution.countDocuments({ registrationStatus: 'approved' }),
      User.countDocuments({ accountStatus: 'active' }),
    ]);
    res.json({
      totalItemsReported: lostCount + foundCount,
      lostReports: lostCount,
      foundReports: foundCount,
      itemsRecovered: recoveredCount,
      registeredInstitutions: institutionCount,
      activeUsers,
    });
  } catch (err) {
    next(err);
  }
});

// Public approved institutions list (used in dropdowns and Institutions section)
router.get('/institutions', async (_req, res, next) => {
  try {
    const institutions = await Institution.find({ registrationStatus: 'approved' })
      .select('name code type address city contactEmail contactNumber description')
      .sort({ name: 1 });
    res.json({ institutions });
  } catch (err) {
    next(err);
  }
});

// Public institution registration request
router.post('/institutions/register', async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(3).max(160),
      type: z.enum(['university', 'college', 'office', 'transport_hub', 'hospital', 'public_venue', 'other']),
      address: z.string().min(5).max(300),
      city: z.string().min(2).max(100).optional().default(''),
      contactEmail: z.string().email(),
      contactNumber: z.string().min(6).max(30),
      description: z.string().max(1000).optional().default(''),
    });
    const data = schema.parse(req.body);
    const codeBase = data.name
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(0, 5)
      .toUpperCase();
    const code = `${codeBase}-${Math.floor(100 + Math.random() * 900)}`;

    const institution = await Institution.create({
      ...data,
      code,
      registrationStatus: 'pending',
    });

    await logAudit({
      action: 'INSTITUTION_APPLICATION_SUBMITTED',
      entityType: 'Institution',
      entityId: institution._id,
      ipAddress: req.ip,
      details: { name: data.name, contactEmail: data.contactEmail },
    });

    res.status(201).json({
      message: 'Institution registration request submitted. Our admin team will review it shortly.',
      institution,
    });
  } catch (err) {
    next(err);
  }
});

// Contact message endpoint (records in AuditLogs for admin visibility)
router.post('/contact', async (req, res, next) => {
  try {
    const data = z
      .object({
        name: z.string().min(2).max(120),
        email: z.string().email(),
        organization: z.string().max(160).optional().default(''),
        message: z.string().min(10).max(2000),
      })
      .parse(req.body);

    await AuditLog.create({
      actorEmail: data.email,
      actorRole: 'visitor',
      action: 'CONTACT_INQUIRY',
      entityType: 'Contact',
      status: 'success',
      ipAddress: req.ip,
      details: data,
    });

    res.status(201).json({ message: 'Thank you for reaching out. Our team will respond shortly.' });
  } catch (err) {
    next(err);
  }
});

export default router;
