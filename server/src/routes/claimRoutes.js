import express from 'express';
import { z } from 'zod';
import { Claim, FoundItem, LostItem, Match, Institution, User } from '../models/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { uploadImages, persistUploadedFiles } from '../middleware/upload.js';
import { assessClaimRisk } from '../services/fraudService.js';
import { recordCustodyEvent } from '../services/custodyService.js';
import { createNotification, logAudit } from '../services/auditService.js';
import { broadcastDashboardUpdate } from '../services/socketService.js';

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const query = {};
    if (req.user.role === 'user') {
      query.claimantId = req.user._id;
    } else if (req.user.role === 'staff' && req.user.institutionId && req.query.scope !== 'all') {
      query.institutionId = req.user.institutionId._id || req.user.institutionId;
    }
    if (req.query.status) query.status = req.query.status;
    if (req.query.riskLevel) query.riskLevel = req.query.riskLevel;

    const claims = await Claim.find(query)
      .populate('foundItemId', 'itemCode itemName category brand colour foundLocation foundDate images status')
      .populate('lostItemId', 'itemCode itemName')
      .populate('claimantId', 'fullName email phone riskScore')
      .populate('institutionId', 'name code')
      .populate('assignedStaffId', 'fullName')
      .sort({ createdAt: -1 });

    res.json({ claims });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const claim = await Claim.findById(req.params.id)
      .select('+verificationAnswers +proofImages +staffNotes +additionalInfoResponse')
      .populate({
        path: 'foundItemId',
        select: '+sensitiveDetails',
        populate: { path: 'institutionId', select: 'name code city' },
      })
      .populate('lostItemId', 'itemCode itemName category description images')
      .populate('claimantId', 'fullName email phone riskScore')
      .populate('institutionId', 'name code')
      .populate('assignedStaffId', 'fullName email')
      .populate('history.actorId', 'fullName role');

    if (!claim) return res.status(404).json({ message: 'Claim not found.' });

    const isOwner = claim.claimantId._id.toString() === req.user._id.toString();
    const isStaffOrAdmin = req.user.role === 'staff' || req.user.role === 'admin';
    if (!isOwner && !isStaffOrAdmin) {
      return res.status(403).json({ message: 'Only the claimant or authorised staff can view claim details.' });
    }

    // Hide staff internal notes & found item sensitiveDetails from normal users
    const json = claim.toObject();
    if (!isStaffOrAdmin) {
      delete json.staffNotes;
      if (json.foundItemId) delete json.foundItemId.sensitiveDetails;
    }

    res.json({ claim: json });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, uploadImages.array('proofImages', 3), async (req, res, next) => {
  try {
    let verificationAnswers = [];
    if (typeof req.body.verificationAnswers === 'string') {
      try {
        verificationAnswers = JSON.parse(req.body.verificationAnswers);
      } catch {
        verificationAnswers = [];
      }
    } else if (Array.isArray(req.body.verificationAnswers)) {
      verificationAnswers = req.body.verificationAnswers;
    }

    const schema = z.object({
      foundItemId: z.string().min(1),
      lostItemId: z.string().optional().nullable(),
      matchId: z.string().optional().nullable(),
      ownershipStatement: z.string().min(10).max(2000),
    });
    const data = schema.parse(req.body);

    const foundItem = await FoundItem.findById(data.foundItemId);
    if (!foundItem) return res.status(404).json({ message: 'Found item not found.' });
    if (foundItem.status === 'recovered') {
      return res.status(400).json({ message: 'This item has already been recovered.' });
    }

    const proofImages = await persistUploadedFiles(req.files, 'reclaim360/claims');

    // Run rule-based fraud/risk indicator check (never auto-rejects)
    const risk = await assessClaimRisk({
      claimantId: req.user._id,
      foundItemId: foundItem._id,
      ownershipStatement: data.ownershipStatement,
      verificationAnswers,
    });

    const claim = await Claim.create({
      foundItemId: foundItem._id,
      lostItemId: data.lostItemId || null,
      matchId: data.matchId || null,
      claimantId: req.user._id,
      institutionId: foundItem.institutionId,
      ownershipStatement: data.ownershipStatement,
      verificationAnswers,
      proofImages,
      status: 'pending',
      riskLevel: risk.riskLevel,
      riskScore: risk.riskScore,
      riskFlags: risk.riskFlags,
      history: [
        {
          status: 'pending',
          note: 'Ownership claim submitted with private verification responses.',
          actorId: req.user._id,
          actorRole: req.user.role,
          timestamp: new Date(),
        },
      ],
    });

    if (foundItem.status === 'in_custody' || foundItem.status === 'reported') {
      foundItem.status = 'claim_pending';
      await foundItem.save();
    }

    if (data.matchId) {
      await Match.findByIdAndUpdate(data.matchId, { status: 'claimed' });
    }
    if (data.lostItemId) {
      await LostItem.findByIdAndUpdate(data.lostItemId, { status: 'claim_submitted' });
    }

    // Update user risk indicator softly if elevated
    if (risk.riskScore >= 40) {
      await User.findByIdAndUpdate(req.user._id, {
        $max: { riskScore: risk.riskScore },
      });
    }

    // Notify institution staff
    const staffMembers = await User.find({
      role: 'staff',
      institutionId: foundItem.institutionId,
      accountStatus: 'active',
    });
    for (const staff of staffMembers) {
      await createNotification({
        userId: staff._id,
        type: 'claim_submitted',
        title: risk.riskLevel === 'high' ? 'New Claim (Risk Review Flagged)' : 'New Ownership Claim',
        message: `${req.user.fullName} submitted a claim for "${foundItem.itemName}" (${foundItem.itemCode}).`,
        link: '/staff/claims',
        metadata: { claimId: claim._id, riskLevel: risk.riskLevel },
      });
    }

    await logAudit({
      actor: req.user,
      action: 'CLAIM_SUBMITTED',
      entityType: 'Claim',
      entityId: claim._id,
      status: risk.riskLevel === 'high' ? 'warning' : 'success',
      ipAddress: req.ip,
      details: { claimCode: claim.claimCode, riskLevel: risk.riskLevel, riskFlags: risk.riskFlags },
    });
    broadcastDashboardUpdate('claims');

    res.status(201).json({ claim });
  } catch (err) {
    next(err);
  }
});

// Claimant responds to Additional Information Required
router.patch('/:id/respond', authenticate, async (req, res, next) => {
  try {
    const { response } = z.object({ response: z.string().min(5).max(2000) }).parse(req.body);
    const claim = await Claim.findById(req.params.id).select('+additionalInfoResponse');
    if (!claim) return res.status(404).json({ message: 'Claim not found.' });
    if (claim.claimantId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the claimant can respond to this request.' });
    }
    claim.additionalInfoResponse = response;
    claim.status = 'under_review';
    claim.history.push({
      status: 'under_review',
      note: 'Claimant submitted additional verification evidence.',
      actorId: req.user._id,
      actorRole: req.user.role,
      timestamp: new Date(),
    });
    await claim.save();
    res.json({ claim });
  } catch (err) {
    next(err);
  }
});

// Staff / Admin review decision
router.patch('/:id/decision', authenticate, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const data = z
      .object({
        status: z.enum(['under_review', 'additional_info_required', 'approved', 'rejected']),
        decisionReason: z.string().max(1000).optional().default(''),
        staffNotes: z.string().max(1000).optional().default(''),
        additionalInfoRequest: z.string().max(1000).optional().default(''),
      })
      .parse(req.body);

    const claim = await Claim.findById(req.params.id).select('+staffNotes');
    if (!claim) return res.status(404).json({ message: 'Claim not found.' });

    const foundItem = await FoundItem.findById(claim.foundItemId);
    const institution = await Institution.findById(claim.institutionId);

    claim.status = data.status;
    claim.assignedStaffId = req.user._id;
    claim.reviewedAt = new Date();
    if (data.decisionReason) claim.decisionReason = data.decisionReason;
    if (data.staffNotes) claim.staffNotes = data.staffNotes;
    if (data.additionalInfoRequest) claim.additionalInfoRequest = data.additionalInfoRequest;

    claim.history.push({
      status: data.status,
      note: data.decisionReason || data.additionalInfoRequest || `Status changed to ${data.status}.`,
      actorId: req.user._id,
      actorRole: req.user.role,
      timestamp: new Date(),
    });
    await claim.save();

    if (data.status === 'approved' && foundItem && institution) {
      foundItem.status = 'approved_for_pickup';
      await foundItem.save();

      await recordCustodyEvent({
        foundItem,
        eventType: 'ownership_verified',
        eventTitle: 'Ownership Verified by Authorised Staff',
        previousCustodian: req.user,
        newCustodian: req.user,
        institution,
        transferLocation: foundItem.storageLocation || 'Security Office',
        transferReason: `Claim ${claim.claimCode} approved after private verification review.`,
        responsibleStaff: req.user,
        confirmationStatus: 'verified',
      });
    } else if (data.status === 'rejected' && foundItem && foundItem.status === 'claim_pending') {
      const remaining = await Claim.countDocuments({
        foundItemId: foundItem._id,
        status: { $in: ['pending', 'under_review', 'additional_info_required', 'approved'] },
      });
      if (remaining === 0) {
        foundItem.status = 'in_custody';
        await foundItem.save();
      }
    }

    const notifMap = {
      under_review: {
        type: 'claim_under_review',
        title: 'Claim Under Review',
        message: `Your claim ${claim.claimCode} is now being reviewed by ${req.user.fullName}.`,
      },
      additional_info_required: {
        type: 'evidence_requested',
        title: 'Additional Information Required',
        message: data.additionalInfoRequest || `Staff requested more details for claim ${claim.claimCode}.`,
      },
      approved: {
        type: 'claim_approved',
        title: 'Ownership Claim Approved!',
        message: `Your claim ${claim.claimCode} was approved. A collection QR code will be ready shortly.`,
      },
      rejected: {
        type: 'claim_rejected',
        title: 'Ownership Claim Update',
        message: `Your claim ${claim.claimCode} could not be approved. ${data.decisionReason || ''}`.trim(),
      },
    };

    const notif = notifMap[data.status];
    if (notif) {
      await createNotification({
        userId: claim.claimantId,
        type: notif.type,
        title: notif.title,
        message: notif.message,
        link: '/dashboard/claims',
        metadata: { claimId: claim._id },
      });
    }

    await logAudit({
      actor: req.user,
      action: `CLAIM_${data.status.toUpperCase()}`,
      entityType: 'Claim',
      entityId: claim._id,
      ipAddress: req.ip,
      details: { claimCode: claim.claimCode },
    });
    broadcastDashboardUpdate('claims');

    res.json({ claim });
  } catch (err) {
    next(err);
  }
});

export default router;
