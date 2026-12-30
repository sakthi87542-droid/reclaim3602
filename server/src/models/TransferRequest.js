import mongoose from 'mongoose';

const transferRequestSchema = new mongoose.Schema(
  {
    transferCode: { type: String, unique: true, index: true },
    foundItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'FoundItem', required: true, index: true },
    fromInstitutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    toInstitutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    requestedByStaffId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    receivingStaffId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reason: { type: String, required: true, trim: true, maxlength: 1000 },
    notes: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['requested', 'approved', 'in_transit', 'received', 'rejected', 'cancelled'],
      default: 'requested',
      index: true,
    },
    dispatchedAt: { type: Date, default: null },
    receivedAt: { type: Date, default: null },
    receivingLocation: { type: String, trim: true, default: '' },
    rejectionReason: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

transferRequestSchema.pre('validate', function (next) {
  if (!this.transferCode) {
    const suffix = Math.random().toString(36).substring(2, 7).toUpperCase();
    this.transferCode = `TRF-${Date.now().toString().slice(-5)}-${suffix}`;
  }
  next();
});

export const TransferRequest = mongoose.model('TransferRequest', transferRequestSchema);
