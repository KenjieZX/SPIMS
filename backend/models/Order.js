import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema({
  buyer:         { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  product:       { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  quantity:      { type: Number, required: true },
  orderStatus:   {
    type: String,
    enum: ['Packaging', 'Ready for Collection', 'Sent'],
    default: 'Packaging'
  },
  paymentStatus: { type: String, enum: ['Unpaid', 'Paid'], default: 'Unpaid' },
  notes:         { type: String },
  statusHistory: [{
    status:    String,
    changedAt: { type: Date, default: Date.now },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  }]
}, { timestamps: true });

export default mongoose.model('Order', orderSchema);