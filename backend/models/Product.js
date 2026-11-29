import mongoose from 'mongoose';
import { pricePerPcs } from '../utils/pricing.js';

const productSchema = new mongoose.Schema({
  name:      { type: String, required: true },
  quantity:  { type: Number, required: true, default: 0 },
  unit:      { type: String, enum: ['ekor', 'pcs'], default: 'ekor' }, // stock is counted in pieces, never in kg
  status:    { type: String, enum: ['sufficient', 'low'], default: 'sufficient' },
  threshold: { type: Number, default: 50 }, // quantity below this = 'low'
  price:     { type: Number, default: 0, min: 0 }, // IDR per ekor = (cogsPerKg × kg) / ekor
  cogsPerKg: { type: Number, default: 0, min: 0 }, // cost of goods sold, IDR per kg
  weightPerPiece: { type: Number, default: 0, min: 0 }, // kg per ekor (kg / ekor from the latest stock entry); used only to price a piece
}, { timestamps: true });

// Auto-compute status before save
// (Mongoose 9: hooks no longer receive a `next` callback — just return.)
productSchema.pre('save', function () {
  this.status = this.quantity <= this.threshold ? 'low' : 'sufficient';
  // price per ekor = (COGS × kg) / ekor = COGS × kg-per-ekor; legacy products without COGS keep their price
  if (this.cogsPerKg > 0 && this.weightPerPiece > 0) {
    this.price = pricePerPcs(this.cogsPerKg, this.weightPerPiece, 1);
  }
});

export default mongoose.model('Product', productSchema);