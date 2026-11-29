import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema({
  buyer:         { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  product:       { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  quantity:      { type: Number, required: true, min: 0.01 },
  totalAmount:   { type: Number, default: 0, min: 0 }, // IDR, fixed when the order is placed
  orderStatus:   {
    type: String,
    enum: ['Packaging', 'Ready for Collection', 'Sent'],
    default: 'Packaging'
  },
  paymentStatus: { type: String, enum: ['Unpaid', 'Paid'], default: 'Unpaid' },
  source:        { type: String, enum: ['web', 'whatsapp', 'manual'], default: 'web' }, // where the order was placed
  stockDeducted: { type: Boolean, default: false }, // stock leaves when the order is Sent; this stops a double deduction
  notes:         { type: String },
  statusHistory: [{
    status:    String,
    changedAt: { type: Date, default: Date.now },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  }]
}, { timestamps: true });

export default mongoose.model('Order', orderSchema);