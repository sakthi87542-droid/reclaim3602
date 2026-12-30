import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    lostItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'LostItem', required: true, index: true },
    foundItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'FoundItem', required: true, index: true },
    lostOwnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    score: { type: Number, required: true, min: 0, max: 100, index: true },
    scoreBreakdown: {
      imageScore: { type: Number, default: 0 },
      nameScore: { type: Number, default: 0 },
      descriptionScore: { type: Number, default: 0 },
      categoryScore: { type: Number, default: 0 },
      colourScore: { type: Number, default: 0 },
      brandScore: { type: Number, default: 0 },
      locationScore: { type: Number, default: 0 },
      dateScore: { type: Number, default: 0 },
    },
    explanation: { type: String, required: true },
    matchingEngine: {
      type: String,
      enum: ['gemini', 'hybrid_heuristic'],
      default: 'hybrid_heuristic',
    },
    status: {
      type: String,
      enum: ['suggested', 'reviewed', 'dismissed', 'claimed'],
      default: 'suggested',
      index: true,
    },
    flaggedForStaffReview: { type: Boolean, default: false },
    staffReviewNote: { type: String, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

matchSchema.index({ lostItemId: 1, foundItemId: 1 }, { unique: true });

export const Match = mongoose.model('Match', matchSchema);
