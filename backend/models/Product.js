import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
  name:      { type: String, required: true },
  quantity:  { type: Number, required: true, default: 0 },
  unit:      { type: String, enum: ['ekor', 'pcs'], default: 'ekor' }, // stock is counted in pieces, never in kg
  status:    { type: String, enum: ['sufficient', 'low'], default: 'sufficient' },
  threshold: { type: Number, default: 50 }, // quantity below this = 'low'
  price:     { type: Number, default: 0, min: 0 }, // SELLING price, IDR per ekor (set by Admin; HPP per ekor = cogsPerKg × weightPerPiece is shown separately)
  cogsPerKg: { type: Number, default: 0, min: 0 }, // cost of goods sold, IDR per kg
  weightPerPiece: { type: Number, default: 0, min: 0 }, // kg per ekor (kg / ekor from the latest stock entry); used only to price a piece
}, { timestamps: true });

// Auto-compute status before save
// (Mongoose 9: hooks no longer receive a `next` callback — just return.)
productSchema.pre('save', function () {
  this.status = this.quantity <= this.threshold ? 'low' : 'sufficient';
});

export default mongoose.model('Product', productSchema);