import express from 'express';
import { z } from 'zod';
import { CustodyHistory, FoundItem, Institution, User } from '../models/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { recordCustodyEvent } from '../services/custodyService.js';
import { logAudit } from '../services/auditService.js';
import { broadcastDashboardUpdate } from '../services/socketService.js';

const router = express.Router();

// Get custody events across platform (staff/admin) or filter by item
router.get('/', authenticate, async (req, res, next) => {
  try {
    const query = {};
    if (req.query.foundItemId) query.foundItemId = req.query.foundItemId;
    if (req.query.itemCode) query.itemCode = req.query.itemCode.toUpperCase();
    if (req.user.role === 'staff' && req.user.institutionId && !req.query.foundItemId && !req.query.itemCode) {
      query.institutionId = req.user.institutionId._id || req.user.institutionId;
    }

    const events = await CustodyHistory.find(query)
      .populate('foundItemId', 'itemCode itemName category status')
      .populate('institutionId', 'name code')
      .sort({ serverTimestamp: -1, createdAt: -1 })
      .limit(100);

    res.json({ events });
  } catch (err) {
    next(err);
  }
});

// Get chronological timeline for a specific found item (by ID or itemCode)
router.get('/item/:itemRef', authenticate, async (req, res, next) => {
  try {
    const ref = req.params.itemRef;
    let foundItem = null;
    if (/^[0-9a-fA-F]{24}$/.test(ref)) {
      foundItem = await FoundItem.findById(ref).populate('institutionId', 'name code city').populate('currentCustodianId', 'fullName role email');
    }
    if (!foundItem) {
      foundItem = await FoundItem.findOne({ itemCode: ref.toUpperCase() })
        .populate('institutionId', 'name code city')
        .populate('currentCustodianId', 'fullName role email');
    }
    if (!foundItem) return res.status(404).json({ message: 'Found item not found.' });

    const events = await CustodyHistory.find({ foundItemId: foundItem._id }).sort({ serverTimestamp: 1, createdAt: 1 });
    res.json({ foundItem, events });
  } catch (err) {
    next(err);
  }
});

// Record an authorised custody transfer event (append-only!)
router.post('/transfer', authenticate, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const schema = z.object({
      foundItemId: z.string().min(1),
      eventType: z.enum(['received_by_staff', 'stored', 'internal_transfer']).default('internal_transfer'),
      eventTitle: z.string().min(3).max(160).optional(),
      newCustodianId: z.string().optional().nullable(),
      transferLocation: z.string().min(2).max(200),
      transferReason: z.string().min(3).max(500),
      idempotencyKey: z.string().max(120).optional(),
    });
    const data = schema.parse(req.body);

    const foundItem = await FoundItem.findById(data.foundItemId);
    if (!foundItem) {
      await logAudit({
        actor: req.user,
        action: 'CUSTODY_TRANSFER_REJECTED',
        entityType: 'FoundItem',
        entityId: data.foundItemId,
        status: 'failure',
        ipAddress: req.ip,
        details: { reason: 'Item not found' },
      });
      return res.status(404).json({ message: 'Found item not found.' });
    }

    const institution = await Institution.findById(foundItem.institutionId);
    const previousCustodian = foundItem.currentCustodianId
      ? await User.findById(foundItem.currentCustodianId)
      : null;
    const newCustodian = data.newCustodianId ? await User.findById(data.newCustodianId) : req.user;

    const titleMap = {
      received_by_staff: 'Received by Authorised Staff',
      stored: 'Stored in Designated Secure Location',
      internal_transfer: 'Transferred to Authorised Staff Member',
    };

    const event = await recordCustodyEvent({
      foundItem,
      eventType: data.eventType,
      eventTitle: data.eventTitle || titleMap[data.eventType],
      previousCustodian,
      newCustodian,
      institution,
      transferLocation: data.transferLocation,
      transferReason: data.transferReason,
      responsibleStaff: req.user,
      confirmationStatus: 'confirmed',
      idempotencyKey: data.idempotencyKey,
    });

    foundItem.currentCustodianId = newCustodian?._id || req.user._id;
    foundItem.storageLocation = data.transferLocation;
    if (foundItem.status === 'reported') {
      foundItem.status = 'in_custody';
    }
    await foundItem.save();

    await logAudit({
      actor: req.user,
      action: 'CUSTODY_EVENT_RECORDED',
      entityType: 'CustodyHistory',
      entityId: event._id,
      ipAddress: req.ip,
      details: { itemCode: foundItem.itemCode, eventId: event.eventId, eventType: event.eventType },
    });
    broadcastDashboardUpdate('custody');

    res.status(201).json({ event, foundItem });
  } catch (err) {
    next(err);
  }
});

// Explicitly block modification/deletion attempts
router.all('/:id', (req, res, next) => {
  if (['PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    return res.status(403).json({
      message: 'Chain-of-custody records are immutable append-only audit entries and cannot be modified or deleted.',
    });
  }
  next();
});

export default router;
