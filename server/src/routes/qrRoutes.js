import express from 'express';
import { z } from 'zod';
import { Claim, CollectionCode, FoundItem, LostItem, Institution, User } from '../models/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { generateCollectionQR, hashToken } from '../services/qrService.js';
import { recordCustodyEvent } from '../services/custodyService.js';
import { createNotification, logAudit } from '../services/auditService.js';
import { broadcastDashboardUpdate } from '../services/socketService.js';

const router = express.Router();

// Generate one-time collection QR code for an approved claim
router.post('/generate/:claimId', authenticate, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const claim = await Claim.findById(req.params.claimId);
    if (!claim) return res.status(404).json({ message: 'Claim not found.' });
    if (claim.status !== 'approved') {
      return res.status(400).json({ message: 'QR collection codes can only be generated for approved claims.' });
    }

    const foundItem = await FoundItem.findById(claim.foundItemId);
    const institution = await Institution.findById(claim.institutionId);

    // Revoke any previous active code for this claim
    await CollectionCode.updateMany(
      { claimId: claim._id, status: 'active' },
      { $set: { status: 'revoked' } }
    );

    const { rawToken, tokenHash, shortCode, qrDataUrl, expiresAt } = await generateCollectionQR({
      itemCode: foundItem?.itemCode || '',
    });

    const record = await CollectionCode.create({
      claimId: claim._id,
      foundItemId: claim.foundItemId,
      claimantId: claim.claimantId,
      institutionId: claim.institutionId,
      generatedByStaffId: req.user._id,
      tokenHash,
      shortCode,
      qrDataUrl,
      expiresAt,
      status: 'active',
    });

    if (foundItem && institution) {
      await recordCustodyEvent({
        foundItem,
        eventType: 'collection_approved',
        eventTitle: 'Collection QR Code Issued',
        previousCustodian: req.user,
        newCustodian: req.user,
        institution,
        transferLocation: foundItem.storageLocation || 'Security Office',
        transferReason: `One-time collection code ${shortCode} generated for claim ${claim.claimCode}.`,
        responsibleStaff: req.user,
        confirmationStatus: 'confirmed',
      });
    }

    await createNotification({
      userId: claim.claimantId,
      type: 'qr_generated',
      title: 'Collection QR Code Ready',
      message: `Present one-time code ${shortCode} or your QR pass to collect "${foundItem?.itemName || 'your item'}".`,
      link: '/dashboard/claims',
      metadata: { claimId: claim._id, shortCode, expiresAt },
    });

    await logAudit({
      actor: req.user,
      action: 'QR_CODE_GENERATED',
      entityType: 'CollectionCode',
      entityId: record._id,
      ipAddress: req.ip,
      details: { claimCode: claim.claimCode, shortCode, expiresAt },
    });

    res.status(201).json({
      collectionCode: {
        _id: record._id,
        shortCode: record.shortCode,
        qrDataUrl: record.qrDataUrl,
        expiresAt: record.expiresAt,
        status: record.status,
      },
      oneTimeToken: rawToken,
    });
  } catch (err) {
    next(err);
  }
});

// Get collection code for a claim (claimant or staff/admin)
router.get('/claim/:claimId', authenticate, async (req, res, next) => {
  try {
    const claim = await Claim.findById(req.params.claimId);
    if (!claim) return res.status(404).json({ message: 'Claim not found.' });
    const isOwner = claim.claimantId.toString() === req.user._id.toString();
    const isStaffOrAdmin = req.user.role === 'staff' || req.user.role === 'admin';
    if (!isOwner && !isStaffOrAdmin) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const code = await CollectionCode.findOne({ claimId: claim._id })
      .sort({ createdAt: -1 })
      .select('-tokenHash');
    res.json({ collectionCode: code || null });
  } catch (err) {
    next(err);
  }
});

// Validate a scanned QR payload OR manual short code (does not consume it yet)
router.post('/validate', authenticate, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const { codeOrPayload } = z.object({ codeOrPayload: z.string().min(4) }).parse(req.body);
    let record = null;

    // Try JSON QR payload first
    try {
      const parsed = JSON.parse(codeOrPayload);
      if (parsed.t) {
        record = await CollectionCode.findOne({ tokenHash: hashToken(parsed.t) })
          .populate('foundItemId', 'itemCode itemName category brand colour images storageLocation status')
          .populate('claimantId', 'fullName email phone')
          .populate('claimId', 'claimCode status')
          .populate('institutionId', 'name code');
      }
    } catch {
      // Fallback to manual short code lookup (e.g. RC-A1B2C3)
      const cleaned = codeOrPayload.trim().toUpperCase();
      record = await CollectionCode.findOne({ shortCode: cleaned })
        .populate('foundItemId', 'itemCode itemName category brand colour images storageLocation status')
        .populate('claimantId', 'fullName email phone')
        .populate('claimId', 'claimCode status')
        .populate('institutionId', 'name code');
    }

    if (!record) {
      return res.status(404).json({ valid: false, message: 'Collection code not found.' });
    }
    if (record.status === 'used') {
      return res.status(400).json({ valid: false, message: 'This collection code has already been used.' });
    }
    if (record.status === 'revoked') {
      return res.status(400).json({ valid: false, message: 'This collection code has been revoked.' });
    }
    if (new Date(record.expiresAt) < new Date()) {
      record.status = 'expired';
      await record.save();
      return res.status(400).json({ valid: false, message: 'This collection code has expired.' });
    }

    res.json({ valid: true, collectionCode: record });
  } catch (err) {
    next(err);
  }
});

// Complete handover — invalidates one-time token, marks item recovered, writes final custody events
router.post('/handover', authenticate, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const { collectionCodeId, handoverNote = '' } = z
      .object({
        collectionCodeId: z.string().min(1),
        handoverNote: z.string().max(500).optional().default(''),
      })
      .parse(req.body);

    const record = await CollectionCode.findById(collectionCodeId);
    if (!record) return res.status(404).json({ message: 'Collection code not found.' });
    if (record.status !== 'active') {
      return res.status(400).json({ message: `Collection code cannot be used (status: ${record.status}).` });
    }
    if (new Date(record.expiresAt) < new Date()) {
      record.status = 'expired';
      await record.save();
      return res.status(400).json({ message: 'Collection code has expired.' });
    }

    const foundItem = await FoundItem.findById(record.foundItemId);
    const claim = await Claim.findById(record.claimId);
    const claimant = await User.findById(record.claimantId);
    const institution = await Institution.findById(record.institutionId);

    // Atomic-style token invalidation
    record.status = 'used';
    record.usedAt = new Date();
    record.usedByStaffId = req.user._id;
    record.handoverNote = handoverNote;
    await record.save();

    if (claim) {
      claim.status = 'completed';
      claim.completedAt = new Date();
      claim.history.push({
        status: 'completed',
        note: `Item securely handed over using one-time code ${record.shortCode}.`,
        actorId: req.user._id,
        actorRole: req.user.role,
        timestamp: new Date(),
      });
      await claim.save();

      if (claim.lostItemId) {
        await LostItem.findByIdAndUpdate(claim.lostItemId, { status: 'recovered' });
      }
    }

    if (foundItem && institution && claimant) {
      foundItem.status = 'recovered';
      foundItem.recoveredAt = new Date();
      foundItem.recoveredByUserId = claimant._id;
      await foundItem.save();

      await recordCustodyEvent({
        foundItem,
        eventType: 'handed_over',
        eventTitle: 'Handed Over to Verified Owner',
        previousCustodian: req.user,
        newCustodian: claimant,
        newCustodianName: claimant.fullName,
        institution,
        transferLocation: foundItem.storageLocation || 'Security Office Handover Desk',
        transferReason: handoverNote || `Verified QR/code handover (${record.shortCode}).`,
        responsibleStaff: req.user,
        confirmationStatus: 'verified',
      });

      await recordCustodyEvent({
        foundItem,
        eventType: 'recovery_completed',
        eventTitle: 'Successfully Returned — Recovery Completed',
        previousCustodian: claimant,
        newCustodian: claimant,
        newCustodianName: claimant.fullName,
        institution,
        transferLocation: foundItem.storageLocation || 'Security Office Handover Desk',
        transferReason: `Claim ${claim?.claimCode || ''} closed after verified collection.`,
        responsibleStaff: req.user,
        confirmationStatus: 'verified',
      });
    }

    await createNotification({
      userId: record.claimantId,
      type: 'item_recovered',
      title: 'Item Successfully Recovered!',
      message: `Your recovery of "${foundItem?.itemName || 'your item'}" is complete. Thank you for using ReClaim 360.`,
      link: '/dashboard/tracking',
    });

    await logAudit({
      actor: req.user,
      action: 'ITEM_HANDOVER_COMPLETED',
      entityType: 'FoundItem',
      entityId: foundItem?._id || '',
      ipAddress: req.ip,
      details: { itemCode: foundItem?.itemCode, shortCode: record.shortCode },
    });
    broadcastDashboardUpdate('recovery');

    res.json({ message: 'Item handover completed and chain-of-custody finalized.', foundItem, claim });
  } catch (err) {
    next(err);
  }
});

export default router;
