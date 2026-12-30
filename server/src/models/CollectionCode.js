import mongoose from 'mongoose';

const collectionCodeSchema = new mongoose.Schema(
  {
    claimId: { type: mongoose.Schema.Types.ObjectId, ref: 'Claim', required: true, index: true },
    foundItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'FoundItem', required: true, index: true },
    claimantId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    generatedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Secure one-time token stored as SHA-256 hash; human-readable short code shown once / stored encrypted
    tokenHash: { type: String, required: true, unique: true, index: true },
    shortCode: { type: String, required: true, index: true },
    qrDataUrl: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: true },
    status: {
      type: String,
      enum: ['active', 'used', 'expired', 'revoked'],
      default: 'active',
      index: true,
    },
    usedAt: { type: Date, default: null },
    usedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    handoverNote: { type: String, default: '' },
  },
  { timestamps: true }
);

export const CollectionCode = mongoose.model('CollectionCode', collectionCodeSchema);
