import mongoose from 'mongoose';
import { ITEM_CATEGORIES } from './LostItem.js';

const imageSubSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
  },
  { _id: false }
);

const foundItemSchema = new mongoose.Schema(
  {
    itemCode: { type: String, unique: true, index: true },
    reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    currentCustodianId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    itemName: { type: String, required: true, trim: true, maxlength: 140 },
    category: { type: String, enum: ITEM_CATEGORIES, required: true, index: true },
    brand: { type: String, trim: true, default: '' },
    colour: { type: String, trim: true, default: '' },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    foundLocation: { type: String, required: true, trim: true, index: true },
    storageLocation: { type: String, trim: true, default: 'Pending intake storage' },
    foundDate: { type: Date, required: true, index: true },
    approximateTime: { type: String, trim: true, default: '' },
    images: { type: [imageSubSchema], default: [] },
    // Hidden from public browse listings to prevent fraudulent claims
    sensitiveDetails: { type: String, trim: true, default: '', select: false },
    verificationQuestions: {
      type: [String],
      default: [
        'What unique mark, scratch, or feature does the item have?',
        'What was stored inside or attached to the item?',
        'Can you describe an exact model number, wallpaper, or purchase proof?',
      ],
    },
    aiSummary: { type: String, default: '' },
    status: {
      type: String,
      enum: ['reported', 'in_custody', 'in_transit', 'claim_pending', 'approved_for_pickup', 'recovered', 'archived'],
      default: 'reported',
      index: true,
    },
    recoveredAt: { type: Date, default: null },
    recoveredByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

foundItemSchema.index({ itemName: 'text', description: 'text', brand: 'text', foundLocation: 'text' });

foundItemSchema.pre('validate', function (next) {
  if (!this.itemCode) {
    const suffix = Math.random().toString(36).substring(2, 7).toUpperCase();
    this.itemCode = `FND-${Date.now().toString().slice(-5)}-${suffix}`;
  }
  next();
});

export const FoundItem = mongoose.model('FoundItem', foundItemSchema);
