import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: [
        'registration',
        'ai_match',
        'claim_submitted',
        'claim_under_review',
        'claim_approved',
        'claim_rejected',
        'evidence_requested',
        'custody_transfer_initiated',
        'custody_transfer_received',
        'qr_generated',
        'item_recovered',
        'institution_approved',
        'security_alert',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    link: { type: String, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const Notification = mongoose.model('Notification', notificationSchema);
