import mongoose from 'mongoose';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';
import crypto from 'node:crypto';
import StockPhoto from '../models/StockPhoto.js';
import { countImages, readSacks } from '../services/aiService.js';
import { planStockIn } from '../services/stockInService.js';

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

// Step 1 (per-sack) — photos in, one row per sack label out. Nothing is saved.
// Each photo gets a SHA-256 `hash`, and `duplicate: true` if it was used in an earlier stock-in.
export const readStock = async (req, res) => {
  try {
    if (!req.files?.length) return res.status(400).json({ message: 'Upload at least one photo' });
    const conf = req.body.conf !== undefined && req.body.conf !== '' ? Number(req.body.conf) : undefined;
    if (conf !== undefined && !(conf >= 0.01 && conf <= 0.99)) {
      return res.status(400).json({ message: 'Confidence must be between 0.01 and 0.99' });
    }

    const hashes = req.files.map((f) => crypto.createHash('sha256').update(f.buffer).digest('hex'));
    const seen = new Set((await StockPhoto.find({ hash: { $in: hashes } }).select('hash')).map((d) => d.hash));
    const result = await readSacks(req.files, conf);
    result.photos = result.photos.map((p, i) => ({ ...p, hash: hashes[i], duplicate: seen.has(hashes[i]) }));
    res.json(result);
  } catch (err) {
    fail(res, err);
  }
};

// Step 2 (per-sack) — Staff confirmed the rows. Adds the ekor to each product and logs it.
//   body: { sacks: [{ productId, ekor, kg?, aiEkor? }], photoHashes: [], note }
// Batch = today's date (stock-in date), not read from the label.
export const confirmStockIn = async (req, res) => {
  try {
    const { sacks, photoHashes, note } = req.body;
    const ids = [...new Set((Array.isArray(sacks) ? sacks : []).map((s) => String(s?.productId)))]
      .filter((id) => mongoose.isValidObjectId(id));
    const products = await Product.find({ _id: { $in: ids } });
    const plan = planStockIn(sacks, new Set(products.map((p) => String(p._id))));

    const batchDate = stockInDate();
    const extra = String(note || '').trim().slice(0, 200);
    const results = [];
    for (const g of plan) {
      const product = products.find((p) => String(p._id) === g.productId);
      const previousQuantity = product.quantity;
      product.quantity = previousQuantity + g.ekor;
      if (g.kgEkor > 0) product.weightPerPiece = g.kg / g.kgEkor;
      await product.save();
      await StockLog.create({
        product: product._id,
        previousQuantity,
        newQuantity: product.quantity,
        reason: `AI stock-in: ${g.sacks} sack${g.sacks === 1 ? '' : 's'}, ${g.ekor} ekor${extra ? ` — ${extra}` : ''}`,
        source: 'ai_stock_in',
        aiCount: g.aiEkor,
        kg: g.kg > 0 ? g.kg : undefined,
        batchDate,
        changedBy: req.user._id,
      });
      results.push({ productId: g.productId, name: product.name, added: g.ekor, newQuantity: product.quantity });
    }

    const hashes = [...new Set((Array.isArray(photoHashes) ? photoHashes : []).filter((h) => /^[a-f0-9]{64}$/.test(h)))];
    if (hashes.length) {
      await StockPhoto.insertMany(hashes.map((hash) => ({ hash, uploadedBy: req.user._id })), { ordered: false })
        .catch(() => {}); // a hash that already exists is fine
    }
    res.json({ message: 'AI stock-in recorded', batchDate, results });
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
