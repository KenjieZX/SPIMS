import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
  name:      { type: String, required: true },
  quantity:  { type: Number, required: true, default: 0 },
  unit:      { type: String, default: 'kg' },
  status:    { type: String, enum: ['sufficient', 'low'], default: 'sufficient' },
  threshold: { type: Number, default: 50 }, // quantity below this = 'low'
  price:     { type: Number, default: 0, min: 0 }, // IDR per unit
  weightPerPiece: { type: Number, default: 0, min: 0 }, // avg kg per piece; converts AI piece counts to stock quantity
}, { timestamps: true });

// Auto-compute status before save
// (Mongoose 9: hooks no longer receive a `next` callback — just return.)
productSchema.pre('save', function () {
  this.status = this.quantity <= this.threshold ? 'low' : 'sufficient';
});

export default mongoose.model('Product', productSchema);