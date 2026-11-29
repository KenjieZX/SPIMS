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
  isOpen:      { type: Boolean, default: true }, // false once rejected; only ONE open payment may exist per order
}, { timestamps: true });

// Database-level guard: two requests at the same moment can no longer create two payments for one order.
paymentSchema.index({ order: 1 }, { name: 'one_open_payment_per_order', unique: true, partialFilterExpression: { isOpen: true } });

export default mongoose.model('Payment', paymentSchema);
