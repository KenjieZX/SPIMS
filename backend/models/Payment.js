import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema({
  order:       { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  amount:      { type: Number, required: true, min: 0 },
  reference:   { type: String, required: true },
  method:      { type: String, default: 'QRIS' },
  qrPayload:   { type: String, required: true },
  isDemo:      { type: Boolean, default: false },
  status:      { type: String, enum: ['Pending', 'Submitted', 'Verified', 'Rejected'], default: 'Pending' },
  submittedAt: { type: Date },
  verifiedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  verifiedAt:  { type: Date },
  note:        { type: String, trim: true },
}, { timestamps: true });

export default mongoose.model('Payment', paymentSchema);
