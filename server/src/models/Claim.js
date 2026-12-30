import mongoose from 'mongoose';

const answerSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true },
  },
  { _id: false }
);

const historyEntrySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    note: { type: String, default: '' },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const claimSchema = new mongoose.Schema(
  {
    claimCode: { type: String, unique: true, index: true },
    foundItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'FoundItem', required: true, index: true },
    lostItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'LostItem', default: null },
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', default: null },
    claimantId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    assignedStaffId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    ownershipStatement: { type: String, required: true, trim: true, maxlength: 2000 },
    // Confidential verification answers — excluded from general queries unless explicitly selected by authorized staff/admin/claimant
    verificationAnswers: { type: [answerSchema], default: [], select: false },
    proofImages: {
      type: [
        {
          url: { type: String, required: true },
          publicId: { type: String, default: '' },
        },
      ],
      default: [],
      select: false,
    },
    status: {
      type: String,
      enum: ['pending', 'under_review', 'additional_info_required', 'approved', 'rejected', 'completed'],
      default: 'pending',
      index: true,
    },
    staffNotes: { type: String, default: '', select: false },
    decisionReason: { type: String, default: '' },
    additionalInfoRequest: { type: String, default: '' },
    additionalInfoResponse: { type: String, default: '', select: false },
    // Fraud / risk indicator flags (require human review — never auto-reject)
    riskLevel: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'low',
      index: true,
    },
    riskScore: { type: Number, default: 0, min: 0, max: 100 },
    riskFlags: { type: [String], default: [] },
    history: { type: [historyEntrySchema], default: [] },
    reviewedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

claimSchema.pre('validate', function (next) {
  if (!this.claimCode) {
    const suffix = Math.random().toString(36).substring(2, 7).toUpperCase();
    this.claimCode = `CLM-${Date.now().toString().slice(-5)}-${suffix}`;
  }
  next();
});

export const Claim = mongoose.model('Claim', claimSchema);
