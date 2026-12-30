import express from 'express';
import { z } from 'zod';
import { TransferRequest, FoundItem, Institution, User } from '../models/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { recordCustodyEvent } from '../services/custodyService.js';
import { createNotification, logAudit } from '../services/auditService.js';
import { broadcastDashboardUpdate } from '../services/socketService.js';

const router = express.Router();

router.get('/', authenticate, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const query = {};
    if (req.user.role === 'staff' && req.user.institutionId) {
      const instId = req.user.institutionId._id || req.user.institutionId;
      query.$or = [{ fromInstitutionId: instId }, { toInstitutionId: instId }];
    }
    if (req.query.status) query.status = req.query.status;

    const transfers = await TransferRequest.find(query)
      .populate('foundItemId', 'itemCode itemName category status storageLocation')
      .populate('fromInstitutionId', 'name code city')
      .populate('toInstitutionId', 'name code city')
      .populate('requestedByStaffId', 'fullName email')
      .populate('receivingStaffId', 'fullName email')
      .sort({ createdAt: -1 });

    res.json({ transfers });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const data = z
      .object({
        foundItemId: z.string().min(1),
        toInstitutionId: z.string().min(1),
        receivingStaffId: z.string().optional().nullable(),
        reason: z.string().min(5).max(1000),
        notes: z.string().max(1000).optional().default(''),
      })
      .parse(req.body);

    const foundItem = await FoundItem.findById(data.foundItemId);
    if (!foundItem) return res.status(404).json({ message: 'Found item not found.' });
    if (foundItem.status === 'recovered') {
      return res.status(400).json({ message: 'Recovered items cannot be transferred.' });
    }
    if (foundItem.institutionId.toString() === data.toInstitutionId) {
      return res.status(400).json({ message: 'Destination institution must differ from current institution.' });
    }

    const toInst = await Institution.findById(data.toInstitutionId);
    if (!toInst || toInst.registrationStatus !== 'approved') {
      return res.status(400).json({ message: 'Destination institution is not approved.' });
    }

    const transfer = await TransferRequest.create({
      foundItemId: foundItem._id,
      fromInstitutionId: foundItem.institutionId,
      toInstitutionId: toInst._id,
      requestedByStaffId: req.user._id,
      receivingStaffId: data.receivingStaffId || null,
      reason: data.reason,
      notes: data.notes,
      status: 'requested',
    });

    const destStaff = await User.find({ role: 'staff', institutionId: toInst._id, accountStatus: 'active' });
    for (const s of destStaff) {
      await createNotification({
        userId: s._id,
        type: 'custody_transfer_initiated',
        title: 'Incoming Transfer Request',
        message: `Transfer request ${transfer.transferCode} created for "${foundItem.itemName}".`,
        link: '/staff/transfers',
      });
    }

    await logAudit({
      actor: req.user,
      action: 'TRANSFER_REQUESTED',
      entityType: 'TransferRequest',
      entityId: transfer._id,
      ipAddress: req.ip,
      details: { transferCode: transfer.transferCode, toInstitution: toInst.name },
    });
    broadcastDashboardUpdate('transfers');

    res.status(201).json({ transfer });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/action', authenticate, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const data = z
      .object({
        action: z.enum(['approve', 'dispatch', 'receive', 'reject', 'cancel']),
        receivingLocation: z.string().max(200).optional().default('Main Lost & Found Vault'),
        rejectionReason: z.string().max(500).optional().default(''),
      })
      .parse(req.body);

    const transfer = await TransferRequest.findById(req.params.id);
    if (!transfer) return res.status(404).json({ message: 'Transfer request not found.' });

    const foundItem = await FoundItem.findById(transfer.foundItemId);
    const fromInst = await Institution.findById(transfer.fromInstitutionId);
    const toInst = await Institution.findById(transfer.toInstitutionId);

    if (data.action === 'approve') {
      transfer.status = 'approved';
    } else if (data.action === 'dispatch') {
      transfer.status = 'in_transit';
      transfer.dispatchedAt = new Date();
      foundItem.status = 'in_transit';
      await foundItem.save();

      await recordCustodyEvent({
        foundItem,
        eventType: 'institution_transfer_dispatched',
        eventTitle: `Dispatched to ${toInst.name}`,
        previousCustodian: req.user,
        newCustodianName: `In Transit → ${toInst.name}`,
        institution: fromInst,
        transferLocation: `${fromInst.name} Dispatch Desk`,
        transferReason: transfer.reason,
        responsibleStaff: req.user,
        confirmationStatus: 'pending_confirmation',
      });
    } else if (data.action === 'receive') {
      transfer.status = 'received';
      transfer.receivedAt = new Date();
      transfer.receivingStaffId = req.user._id;
      transfer.receivingLocation = data.receivingLocation;

      foundItem.institutionId = toInst._id;
      foundItem.currentCustodianId = req.user._id;
      foundItem.storageLocation = data.receivingLocation;
      foundItem.status = 'in_custody';
      await foundItem.save();

      await recordCustodyEvent({
        foundItem,
        eventType: 'institution_transfer_received',
        eventTitle: `Received at ${toInst.name}`,
        newCustodian: req.user,
        institution: toInst,
        transferLocation: data.receivingLocation,
        transferReason: `Confirmed receipt of transfer ${transfer.transferCode} from ${fromInst.name}.`,
        responsibleStaff: req.user,
        confirmationStatus: 'verified',
      });

      await createNotification({
        userId: transfer.requestedByStaffId,
        type: 'custody_transfer_received',
        title: 'Transfer Receipt Confirmed',
        message: `${toInst.name} confirmed receipt of "${foundItem.itemName}" (${transfer.transferCode}).`,
        link: '/staff/transfers',
      });
    } else if (data.action === 'reject') {
      transfer.status = 'rejected';
      transfer.rejectionReason = data.rejectionReason;
    } else if (data.action === 'cancel') {
      transfer.status = 'cancelled';
    }

    await transfer.save();
    await logAudit({
      actor: req.user,
      action: `TRANSFER_${data.action.toUpperCase()}`,
      entityType: 'TransferRequest',
      entityId: transfer._id,
      ipAddress: req.ip,
      details: { transferCode: transfer.transferCode },
    });
    broadcastDashboardUpdate('transfers');

    res.json({ transfer });
  } catch (err) {
    next(err);
  }
});

export default router;
