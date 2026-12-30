import express from 'express';
import { z } from 'zod';
import { Match, LostItem, FoundItem } from '../models/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { runMatchingForLostItem, runMatchingForFoundItem } from '../services/matchingService.js';

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const query = {};
    if (req.user.role === 'user') {
      query.lostOwnerId = req.user._id;
    }
    if (req.query.status) query.status = req.query.status;
    if (req.query.minScore) query.score = { $gte: Number(req.query.minScore) };
    if (req.query.flagged === 'true') query.flaggedForStaffReview = true;

    const matches = await Match.find(query)
      .populate('lostItemId', 'itemCode itemName category brand colour description lastSeenLocation lostDate images status')
      .populate({
        path: 'foundItemId',
        select: 'itemCode itemName category brand colour description foundLocation foundDate images status institutionId verificationQuestions',
        populate: { path: 'institutionId', select: 'name code city' },
      })
      .populate('reviewedBy', 'fullName role')
      .sort({ score: -1, createdAt: -1 });

    res.json({ matches });
  } catch (err) {
    next(err);
  }
});

router.post('/run', authenticate, async (req, res, next) => {
  try {
    const { lostItemId, foundItemId } = req.body;
    let matches = [];
    if (lostItemId) {
      const lost = await LostItem.findById(lostItemId);
      if (!lost) return res.status(404).json({ message: 'Lost item not found.' });
      matches = await runMatchingForLostItem(lostItemId);
    } else if (foundItemId) {
      const found = await FoundItem.findById(foundItemId);
      if (!found) return res.status(404).json({ message: 'Found item not found.' });
      matches = await runMatchingForFoundItem(foundItemId);
    } else if (req.user.role === 'user') {
      const myLost = await LostItem.find({ userId: req.user._id, status: { $in: ['open', 'matched'] } });
      for (const item of myLost) {
        const resMatches = await runMatchingForLostItem(item._id);
        matches.push(...resMatches);
      }
    } else {
      const openLost = await LostItem.find({ status: { $in: ['open', 'matched'] } }).limit(20);
      for (const item of openLost) {
        const resMatches = await runMatchingForLostItem(item._id);
        matches.push(...resMatches);
      }
    }
    res.json({ message: 'AI matching scan completed.', count: matches.length });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/review', authenticate, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const data = z
      .object({
        status: z.enum(['suggested', 'reviewed', 'dismissed']),
        staffReviewNote: z.string().max(500).optional().default(''),
      })
      .parse(req.body);

    const match = await Match.findByIdAndUpdate(
      req.params.id,
      {
        status: data.status,
        staffReviewNote: data.staffReviewNote,
        reviewedBy: req.user._id,
        flaggedForStaffReview: false,
      },
      { new: true }
    );
    if (!match) return res.status(404).json({ message: 'Match not found.' });
    res.json({ match });
  } catch (err) {
    next(err);
  }
});

export default router;
