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
  aiCount:          { type: Number, min: 0 }, // ekor the AI detected (AI sources only)
  kg:               { type: Number, min: 0 }, // weight of the ekor entered, when given (used only for pricing)
  batchDate:        { type: String, match: /^\d{4}-\d{2}-\d{2}$/ }, // stock-in date (YYYY-MM-DD, Asia/Makassar) = the batch of an AI stock-in
  source:           { type: String, enum: ['manual', 'ai_stock_in', 'ai_opname', 'order_sent'], default: 'manual' },
  changedBy:        { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

export default mongoose.model('StockLog', stockLogSchema);
