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

// Update stock manually — quantity is in ekor (pieces). Optional kg (the weight of
// that quantity) is used only to recalculate the price per ekor:
//   price per ekor = (COGS per kg × kg) / ekor
export const updateStockManually = async (req, res) => {
  const { quantity, reason, kg } = req.body;
  try {
    const newQuantity = Number(quantity);
    if (!Number.isInteger(newQuantity) || newQuantity < 0) {
      return res.status(400).json({ message: 'Quantity must be a whole number of ekor (0 or more)' });
    }
    if (!reason || !String(reason).trim()) {
      return res.status(400).json({ message: 'A reason for the adjustment is required' });
    }
    const weight = kg === undefined || kg === '' || kg === null ? undefined : Number(kg);
    if (weight !== undefined && !(weight > 0)) {
      return res.status(400).json({ message: 'Weight (kg) must be greater than 0' });
    }

    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const previousQuantity = product.quantity;
    product.quantity = newQuantity;
    if (weight !== undefined && newQuantity > 0) product.weightPerPiece = weight / newQuantity;
    await product.save(); // recomputes status and price per ekor

    await StockLog.create({
      product: product._id,
      previousQuantity,
      newQuantity,
      reason: String(reason).trim(),
      source: 'manual',
      kg: weight,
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
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ message: 'Product name is required' });

    const num = (v, def = 0) => (v === undefined || v === '' || v === null ? def : Number(v));
    const quantity  = num(req.body.quantity);
    const threshold = num(req.body.threshold, 50);
    const cogsPerKg = num(req.body.cogsPerKg);
    const kg        = req.body.kg === undefined || req.body.kg === '' ? undefined : Number(req.body.kg);

    if (!Number.isInteger(quantity) || quantity < 0) {
      return res.status(400).json({ message: 'Initial quantity must be a whole number of ekor (0 or more)' });
    }
    if (!Number.isFinite(threshold) || threshold < 0) {
      return res.status(400).json({ message: 'Low-stock threshold must be 0 or more' });
    }
    if (!Number.isFinite(cogsPerKg) || cogsPerKg < 0) {
      return res.status(400).json({ message: 'COGS per kg must be 0 or more' });
    }
    if (kg !== undefined && !(kg > 0)) {
      return res.status(400).json({ message: 'Weight (kg) must be greater than 0' });
    }

    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (await Product.findOne({ name: new RegExp(`^${escaped}$`, 'i') })) {
      return res.status(409).json({ message: 'A product with this name already exists' });
    }

    const product = new Product({
      name, quantity, threshold, cogsPerKg, unit: 'ekor',
      weightPerPiece: kg && quantity > 0 ? kg / quantity : 0,
    });
    await product.save(); // sets status and price per ekor

    if (quantity > 0) {
      await StockLog.create({
        product: product._id,
        previousQuantity: 0,
        newQuantity: quantity,
        reason: 'Initial stock (new product)',
        source: 'manual',
        kg,
        changedBy: req.user._id,
      });
    }
    res.status(201).json(product);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Edit commercial details. Admin only.
//   cogsPerKg      cost of goods sold, IDR per kg
//   weightPerPiece kg per ekor
//   price          IDR per ekor — calculated as (COGS × kg) / ekor once both of the above are set;
//                  it can be typed directly only while COGS is not set.
export const updateProductDetails = async (req, res) => {
  try {
    const update = {};
    for (const field of ['price', 'cogsPerKg', 'weightPerPiece']) {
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
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    product.set(update);
    await product.save(); // the save hook recalculates the price per ekor
    res.json(product);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
