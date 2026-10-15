import Product from '../models/Product.js';
import Order   from '../models/Order.js';
import StockLog from '../models/StockLog.js';
import Payment from '../models/Payment.js';

// Dashboard summary
export const getDashboard = async (req, res) => {
  try {
    const totalProducts  = await Product.countDocuments();
    const lowStock       = await Product.countDocuments({ status: 'low' });
    const pendingOrders  = await Order.countDocuments({ orderStatus: 'Packaging' });
    const awaitingPayments = await Payment.countDocuments({ status: 'Submitted' });
    const recentProducts = await Product.find().sort({ updatedAt: -1 }).limit(5);
    res.json({ totalProducts, lowStock, pendingOrders, awaitingPayments, recentProducts });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// View stock list
export const getProducts = async (req, res) => {
  const products = await Product.find().sort({ name: 1 });
  res.json(products);
};

// Update stock manually — validates input and records why the quantity changed
export const updateStockManually = async (req, res) => {
  const { quantity, reason } = req.body;
  try {
    const newQuantity = Number(quantity);
    if (!Number.isFinite(newQuantity) || newQuantity < 0) {
      return res.status(400).json({ message: 'Quantity must be a number of 0 or more' });
    }
    if (!reason || !String(reason).trim()) {
      return res.status(400).json({ message: 'A reason for the adjustment is required' });
    }

    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const previousQuantity = product.quantity;
    product.quantity = newQuantity;
    await product.save(); // triggers status recomputation

    await StockLog.create({
      product: product._id,
      previousQuantity,
      newQuantity,
      reason: String(reason).trim(),
      source: 'manual',
      changedBy: req.user._id,
    });

    res.json({ message: 'Stock updated', product });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Create product (for seeding / admin use)
export const createProduct = async (req, res) => {
  try {
    const product = await Product.create(req.body);
    res.status(201).json(product);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Edit commercial details — price (IDR per unit) and average weight per piece (kg). Admin only.
export const updateProductDetails = async (req, res) => {
  try {
    const update = {};
    for (const field of ['price', 'weightPerPiece']) {
      if (req.body[field] === undefined) continue;
      const value = Number(req.body[field]);
      if (!Number.isFinite(value) || value < 0) {
        return res.status(400).json({ message: `${field} must be a number of 0 or more` });
      }
      update[field] = value;
    }
    if (Object.keys(update).length === 0) {
      return res.status(400).json({ message: 'Nothing to update' });
    }
    const product = await Product.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json(product);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
