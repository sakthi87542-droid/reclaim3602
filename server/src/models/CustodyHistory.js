import mongoose from 'mongoose';
import crypto from 'crypto';

// Append-only, immutable digital chain-of-custody ledger
const custodyHistorySchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      unique: true,
      required: true,
      index: true,
      default: () => `CUS-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    },
    foundItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'FoundItem', required: true, index: true },
    itemCode: { type: String, required: true, index: true },
    eventType: {
      type: String,
      enum: [
        'item_discovered',
        'item_reported',
        'received_by_staff',
        'stored',
        'internal_transfer',
        'institution_transfer_dispatched',
        'institution_transfer_received',
        'ownership_verified',
        'collection_approved',
        'handed_over',
        'recovery_completed',
      ],
      required: true,
      index: true,
    },
    eventTitle: { type: String, required: true, trim: true },
    previousCustodianId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    previousCustodianName: { type: String, default: 'N/A' },
    newCustodianId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    newCustodianName: { type: String, required: true },
    institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
    institutionName: { type: String, required: true },
    transferLocation: { type: String, required: true, trim: true },
    transferReason: { type: String, required: true, trim: true },
    responsibleStaffId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    responsibleStaffName: { type: String, required: true },
    confirmationStatus: {
      type: String,
      enum: ['confirmed', 'pending_confirmation', 'verified'],
      default: 'confirmed',
    },
    idempotencyKey: { type: String, unique: true, sparse: true },
    serverTimestamp: { type: Date, default: () => new Date(), immutable: true },
    // Cryptographic hash chain linking to previous event for tamper-evidence
    previousHash: { type: String, default: 'GENESIS' },
    recordHash: { type: String, default: '' },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Prevent silent modification or deletion of historical custody records
const blockMutation = function (next) {
  next(new Error('Chain-of-custody records are append-only and cannot be modified or deleted.'));
};
custodyHistorySchema.pre('updateOne', blockMutation);
custodyHistorySchema.pre('updateMany', blockMutation);
custodyHistorySchema.pre('findOneAndUpdate', blockMutation);
custodyHistorySchema.pre('deleteOne', blockMutation);
custodyHistorySchema.pre('deleteMany', blockMutation);
custodyHistorySchema.pre('findOneAndDelete', blockMutation);

custodyHistorySchema.pre('save', function (next) {
  if (!this.isNew) {
    return next(new Error('Chain-of-custody records are immutable.'));
  }
  const payload = [
    this.eventId,
    this.itemCode,
    this.eventType,
    this.previousCustodianName,
    this.newCustodianName,
    this.institutionName,
    this.transferLocation,
    this.transferReason,
    this.serverTimestamp.toISOString(),
    this.previousHash,
  ].join('|');
  this.recordHash = crypto.createHash('sha256').update(payload).digest('hex');
  next();
});

export const CustodyHistory = mongoose.model('CustodyHistory', custodyHistorySchema);
