import express from 'express';
import { z } from 'zod';
import { LostItem, FoundItem, Institution, ITEM_CATEGORIES, CustodyHistory } from '../models/index.js';
import { authenticate, optionalAuth, requireRole } from '../middleware/auth.js';
import { uploadImages, persistUploadedFiles } from '../middleware/upload.js';
import { runMatchingForLostItem, runMatchingForFoundItem } from '../services/matchingService.js';
import { recordCustodyEvent } from '../services/custodyService.js';
import { broadcastDashboardUpdate } from '../services/socketService.js';
import { logAudit } from '../services/auditService.js';

const router = express.Router();

const lostItemSchema = z.object({
  itemName: z.string().min(2).max(140),
  category: z.enum(ITEM_CATEGORIES),
  brand: z.string().max(80).optional().default(''),
  colour: z.string().max(60).optional().default(''),
  description: z.string().min(10).max(2000),
  lastSeenLocation: z.string().min(2).max(200),
  lostDate: z.string().min(4),
  approximateTime: z.string().max(40).optional().default(''),
  identifyingInfo: z.string().max(1000).optional().default(''),
  institutionId: z.string().optional().nullable(),
});

const foundItemSchema = z.object({
  itemName: z.string().min(2).max(140),
  category: z.enum(ITEM_CATEGORIES),
  brand: z.string().max(80).optional().default(''),
  colour: z.string().max(60).optional().default(''),
  description: z.string().min(10).max(2000),
  foundLocation: z.string().min(2).max(200),
  storageLocation: z.string().max(160).optional().default('Pending intake storage'),
  foundDate: z.string().min(4),
  approximateTime: z.string().max(40).optional().default(''),
  sensitiveDetails: z.string().max(1000).optional().default(''),
  institutionId: z.string().min(1),
});

// ================= LOST ITEMS =================

router.get('/lost', authenticate, async (req, res, next) => {
  try {
    const query = {};
    if (req.user.role === 'user') {
      query.userId = req.user._id;
    } else if (req.query.mine === 'true') {
      query.userId = req.user._id;
    }
    if (req.query.status) query.status = req.query.status;
    if (req.query.category) query.category = req.query.category;
    if (req.query.search) {
      query.$or = [
        { itemName: { $regex: req.query.search, $options: 'i' } },
        { description: { $regex: req.query.search, $options: 'i' } },
        { lastSeenLocation: { $regex: req.query.search, $options: 'i' } },
      ];
    }

    const items = await LostItem.find(query)
      .populate('userId', 'fullName email')
      .populate('institutionId', 'name code')
      .sort({ createdAt: -1 });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post('/lost', authenticate, uploadImages.array('images', 5), async (req, res, next) => {
  try {
    const data = lostItemSchema.parse(req.body);
    const images = await persistUploadedFiles(req.files, 'reclaim360/lost');

    const item = await LostItem.create({
      ...data,
      institutionId: data.institutionId || null,
      lostDate: new Date(data.lostDate),
      userId: req.user._id,
      images,
    });

    // Run AI / Hybrid matching asynchronously so response is fast
    let matchCount = 0;
    try {
      const matches = await runMatchingForLostItem(item._id);
      matchCount = matches.length;
    } catch (e) {
      console.warn('[LostItem] Matching error:', e.message);
    }

    await logAudit({
      actor: req.user,
      action: 'LOST_ITEM_REPORTED',
      entityType: 'LostItem',
      entityId: item._id,
      ipAddress: req.ip,
      details: { itemCode: item.itemCode, category: item.category },
    });
    broadcastDashboardUpdate('items');

    res.status(201).json({ item, matchCount });
  } catch (err) {
    next(err);
  }
});

router.get('/lost/:id', authenticate, async (req, res, next) => {
  try {
    const item = await LostItem.findById(req.params.id)
      .select('+identifyingInfo')
      .populate('userId', 'fullName email phone')
      .populate('institutionId', 'name code');
    if (!item) return res.status(404).json({ message: 'Lost item report not found.' });
    if (req.user.role === 'user' && item.userId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

// ================= FOUND ITEMS =================

// Public browse endpoint — sensitiveDetails are NEVER exposed
router.get('/found', optionalAuth, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
    const sortMap = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      date_desc: { foundDate: -1 },
      date_asc: { foundDate: 1 },
    };
    const sort = sortMap[req.query.sort] || { createdAt: -1 };

    const query = {};
    // Public browsing only shows available non-archived items unless staff/admin requests all
    if (!req.user || req.user.role === 'user') {
      if (req.query.mine === 'true' && req.user) {
        query.reporterId = req.user._id;
      } else {
        query.status = { $in: ['reported', 'in_custody', 'claim_pending'] };
      }
    } else if (req.user.role === 'staff' && req.query.scope === 'institution' && req.user.institutionId) {
      query.institutionId = req.user.institutionId._id || req.user.institutionId;
    }

    if (req.query.status && req.user && req.user.role !== 'user') {
      query.status = req.query.status;
    }
    if (req.query.category) query.category = req.query.category;
    if (req.query.institutionId) query.institutionId = req.query.institutionId;
    if (req.query.location) {
      query.foundLocation = { $regex: req.query.location, $options: 'i' };
    }
    if (req.query.dateFrom || req.query.dateTo) {
      query.foundDate = {};
      if (req.query.dateFrom) query.foundDate.$gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) query.foundDate.$lte = new Date(req.query.dateTo);
    }
    if (req.query.search) {
      query.$or = [
        { itemName: { $regex: req.query.search, $options: 'i' } },
        { description: { $regex: req.query.search, $options: 'i' } },
        { brand: { $regex: req.query.search, $options: 'i' } },
        { foundLocation: { $regex: req.query.search, $options: 'i' } },
        { itemCode: { $regex: req.query.search, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      FoundItem.find(query)
        .populate('institutionId', 'name code type city')
        .populate('reporterId', 'fullName')
        .populate('currentCustodianId', 'fullName role')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit),
      FoundItem.countDocuments(query),
    ]);

    res.json({
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/found', authenticate, uploadImages.array('images', 5), async (req, res, next) => {
  try {
    const data = foundItemSchema.parse(req.body);
    const institution = await Institution.findById(data.institutionId);
    if (!institution) {
      return res.status(400).json({ message: 'Selected institution not found.' });
    }

    const images = await persistUploadedFiles(req.files, 'reclaim360/found');
    const isStaff = req.user.role === 'staff' || req.user.role === 'admin';

    const item = await FoundItem.create({
      ...data,
      foundDate: new Date(data.foundDate),
      reporterId: req.user._id,
      institutionId: institution._id,
      currentCustodianId: isStaff ? req.user._id : null,
      status: isStaff ? 'in_custody' : 'reported',
      images,
    });

    // Record initial append-only Chain-of-Custody events
    await recordCustodyEvent({
      foundItem: item,
      eventType: 'item_reported',
      eventTitle: 'Item Reported in ReClaim 360',
      newCustodian: isStaff ? req.user : null,
      newCustodianName: isStaff ? req.user.fullName : `${institution.name} (Pending Intake)`,
      institution,
      transferLocation: data.foundLocation,
      transferReason: `Initial found-item report submitted by ${req.user.fullName}.`,
      responsibleStaff: req.user,
      confirmationStatus: isStaff ? 'confirmed' : 'pending_confirmation',
    });

    if (isStaff) {
      await recordCustodyEvent({
        foundItem: item,
        eventType: 'received_by_staff',
        eventTitle: 'Received by Authorised Institution Staff',
        previousCustodian: req.user,
        newCustodian: req.user,
        institution,
        transferLocation: data.storageLocation || 'Security Office',
        transferReason: 'Direct intake and custody registration by institution staff.',
        responsibleStaff: req.user,
        confirmationStatus: 'verified',
      });
    }

    let matchCount = 0;
    try {
      const matches = await runMatchingForFoundItem(item._id);
      matchCount = matches.length;
    } catch (e) {
      console.warn('[FoundItem] Matching error:', e.message);
    }

    await logAudit({
      actor: req.user,
      action: 'FOUND_ITEM_REPORTED',
      entityType: 'FoundItem',
      entityId: item._id,
      ipAddress: req.ip,
      details: { itemCode: item.itemCode, institution: institution.name },
    });
    broadcastDashboardUpdate('items');

    res.status(201).json({ item, matchCount });
  } catch (err) {
    next(err);
  }
});

router.get('/found/:id', optionalAuth, async (req, res, next) => {
  try {
    const canSeeSensitive = req.user && (req.user.role === 'staff' || req.user.role === 'admin');
    const query = FoundItem.findById(req.params.id)
      .populate('institutionId', 'name code type address city contactEmail')
      .populate('reporterId', 'fullName role')
      .populate('currentCustodianId', 'fullName role email');

    if (canSeeSensitive) {
      query.select('+sensitiveDetails');
    }

    const item = await query;
    if (!item) return res.status(404).json({ message: 'Found item not found.' });

    const custodyEvents = await CustodyHistory.find({ foundItemId: item._id }).sort({ serverTimestamp: 1, createdAt: 1 });
    res.json({ item, custodyEvents });
  } catch (err) {
    next(err);
  }
});

router.patch('/found/:id', authenticate, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const data = z
      .object({
        itemName: z.string().min(2).max(140).optional(),
        description: z.string().min(10).max(2000).optional(),
        storageLocation: z.string().max(160).optional(),
        colour: z.string().max(60).optional(),
        brand: z.string().max(80).optional(),
        sensitiveDetails: z.string().max(1000).optional(),
        status: z.enum(['reported', 'in_custody', 'in_transit', 'claim_pending', 'approved_for_pickup', 'recovered', 'archived']).optional(),
      })
      .parse(req.body);

    const item = await FoundItem.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Found item not found.' });

    const prevStatus = item.status;
    Object.assign(item, data);
    if (data.status === 'in_custody' && !item.currentCustodianId) {
      item.currentCustodianId = req.user._id;
    }
    await item.save();

    if (prevStatus === 'reported' && data.status === 'in_custody') {
      const institution = await Institution.findById(item.institutionId);
      await recordCustodyEvent({
        foundItem: item,
        eventType: 'received_by_staff',
        eventTitle: 'Received into Custody Storage',
        newCustodian: req.user,
        institution,
        transferLocation: item.storageLocation || 'Security Office',
        transferReason: 'Physical item accepted and logged into institutional storage.',
        responsibleStaff: req.user,
        confirmationStatus: 'verified',
      });
    }

    await logAudit({
      actor: req.user,
      action: 'FOUND_ITEM_UPDATED',
      entityType: 'FoundItem',
      entityId: item._id,
      ipAddress: req.ip,
      details: { updatedFields: Object.keys(data) },
    });
    broadcastDashboardUpdate('items');

    res.json({ item });
  } catch (err) {
    next(err);
  }
});

export default router;
