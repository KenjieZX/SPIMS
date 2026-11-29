import mongoose from 'mongoose';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';
import { countImages } from '../services/aiService.js';

// Batch = the day the stock-in is confirmed (not read from the handwritten label).
const stockInDate = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar' }).format(new Date()); // YYYY-MM-DD

const fail = (res, err) => res.status(err.status || 500).json({ message: err.message });

// Step 1 — photos in, AI count out. Nothing is saved; staff review it first.
export const countStock = async (req, res) => {
  try {
    if (!req.files?.length) return res.status(400).json({ message: 'Upload at least one photo' });

    const conf = req.body.conf !== undefined && req.body.conf !== '' ? Number(req.body.conf) : undefined;
    if (conf !== undefined && !(conf >= 0.01 && conf <= 0.99)) {
      return res.status(400).json({ message: 'Confidence must be between 0.01 and 0.99' });
    }

    res.json(await countImages(req.files, conf));
  } catch (err) {
    fail(res, err);
  }
};

// Step 2 — staff confirm (and may edit) the figure.
//   stock_in: adds `quantity` ekor to current stock    (AI Stock-In)
//   opname:   sets stock to `quantity` ekor            (AI Stock Opname)
// Optional `kg` = weight of those ekor; it only updates the price per ekor
//   (COGS per kg × kg) / ekor — stock itself is always counted in ekor.
// Either way a StockLog row records the old/new quantity and the AI's raw count.
export const confirmStock = async (req, res) => {
  const { productId, mode, quantity, aiCount, note, kg } = req.body;
  try {
    if (!['stock_in', 'opname'].includes(mode)) {
      return res.status(400).json({ message: "mode must be 'stock_in' or 'opname'" });
    }
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 0) {
      return res.status(400).json({ message: 'Quantity must be a whole number of ekor (0 or more)' });
    }
    const weight = kg === undefined || kg === '' || kg === null ? undefined : Number(kg);
    if (weight !== undefined && !(weight > 0)) {
      return res.status(400).json({ message: 'Weight (kg) must be greater than 0' });
    }
    if (mode === 'stock_in' && qty === 0) {
      return res.status(400).json({ message: 'Quantity to add must be greater than 0' });
    }
    const pieces = Number(aiCount);
    if (!Number.isInteger(pieces) || pieces < 0) {
      return res.status(400).json({ message: 'aiCount must be a whole number' });
    }

    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const previousQuantity = product.quantity;
    const newQuantity = mode === 'stock_in' ? previousQuantity + qty : qty;

    product.quantity = newQuantity;
    if (weight !== undefined && qty > 0) product.weightPerPiece = weight / qty;
    await product.save(); // recomputes low/sufficient status and price per ekor

    const label = mode === 'stock_in' ? 'AI stock-in' : 'AI stock opname';
    const extra = String(note || '').trim();
    const log = await StockLog.create({
      product: product._id,
      previousQuantity,
      newQuantity,
      reason: `${label}: ${pieces} pieces counted${extra ? ` — ${extra}` : ''}`,
      source: mode === 'stock_in' ? 'ai_stock_in' : 'ai_opname',
      aiCount: pieces,
      batchDate: mode === 'stock_in' ? stockInDate() : undefined,
      kg: weight,
      changedBy: req.user._id,
    });

    res.json({ message: `${label} recorded`, product, log });
  } catch (err) {
    fail(res, err);
  }
};
