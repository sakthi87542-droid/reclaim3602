import mongoose from 'mongoose';

const institutionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true, maxlength: 160 },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: {
      type: String,
      enum: ['university', 'college', 'office', 'transport_hub', 'hospital', 'public_venue', 'other'],
      default: 'university',
      index: true,
    },
    address: { type: String, required: true, trim: true },
    city: { type: String, trim: true, default: '' },
    contactEmail: { type: String, required: true, lowercase: true, trim: true },
    contactNumber: { type: String, required: true, trim: true },
    registrationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'suspended'],
      default: 'pending',
      index: true,
    },
    administratorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    description: { type: String, trim: true, default: '' },
    storageLocations: [{ type: String, trim: true }],
  },
  { timestamps: true }
);

export const Institution = mongoose.model('Institution', institutionSchema);
