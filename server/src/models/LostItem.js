import mongoose from 'mongoose';

export const ITEM_CATEGORIES = [
  'Electronics',
  'Mobile Phones',
  'Laptops',
  'Bags',
  'Wallets',
  'Documents',
  'Jewellery',
  'Clothing',
  'Books',
  'Accessories',
  'Other',
];

const imageSubSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
  },
  { _id: false }
);

const lostItemSchema = new mongoose.Schema(
  {
    itemCode: { type: String, unique: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', default: null },
    itemName: { type: String, required: true, trim: true, maxlength: 140 },
    category: { type: String, enum: ITEM_CATEGORIES, required: true, index: true },
    brand: { type: String, trim: true, default: '' },
    colour: { type: String, trim: true, default: '' },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    lastSeenLocation: { type: String, required: true, trim: true, index: true },
    lostDate: { type: Date, required: true, index: true },
    approximateTime: { type: String, trim: true, default: '' },
    images: { type: [imageSubSchema], default: [] },
    identifyingInfo: { type: String, trim: true, default: '', select: false },
    aiSummary: { type: String, default: '' },
    status: {
      type: String,
      enum: ['open', 'matched', 'claim_submitted', 'recovered', 'closed'],
      default: 'open',
      index: true,
    },
  },
  { timestamps: true }
);

lostItemSchema.index({ itemName: 'text', description: 'text', brand: 'text', lastSeenLocation: 'text' });

lostItemSchema.pre('validate', function (next) {
  if (!this.itemCode) {
    const suffix = Math.random().toString(36).substring(2, 7).toUpperCase();
    this.itemCode = `LST-${Date.now().toString().slice(-5)}-${suffix}`;
  }
  next();
});

export const LostItem = mongoose.model('LostItem', lostItemSchema);
