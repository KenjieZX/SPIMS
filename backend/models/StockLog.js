import mongoose from 'mongoose';

/**
 * One row per stock quantity change. Written by manual updates today,
 * and by AI Stock-In / Stock Opname in Iteration 2. Iteration 3's
 * "View Stock History" simply reads this collection.
 */
const stockLogSchema = new mongoose.Schema({
  product:          { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  previousQuantity: { type: Number, required: true },
  newQuantity:      { type: Number, required: true },
  reason:           { type: String, required: true, trim: true },
  aiCount:          { type: Number, min: 0 }, // pieces the AI detected (AI sources only)
  source:           { type: String, enum: ['manual', 'ai_stock_in', 'ai_opname'], default: 'manual' },
  changedBy:        { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

export default mongoose.model('StockLog', stockLogSchema);
