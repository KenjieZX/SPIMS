import Product from '../models/Product.js';
import Order   from '../models/Order.js';

// UC5 — Dashboard summary
export const getDashboard = async (req, res) => {
  try {
    const totalProducts  = await Product.countDocuments();
    const lowStock       = await Product.countDocuments({ status: 'low' });
    const pendingOrders  = await Order.countDocuments({ orderStatus: 'Packaging' });
    const recentProducts = await Product.find().sort({ updatedAt: -1 }).limit(5);
    res.json({ totalProducts, lowStock, pendingOrders, recentProducts });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// UC6 — View stock list
export const getProducts = async (req, res) => {
  const products = await Product.find().sort({ name: 1 });
  res.json(products);
};

// UC9 — Update stock manually
export const updateStockManually = async (req, res) => {
  const { quantity, reason } = req.body;
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    product.quantity = quantity;
    await product.save(); // triggers status recomputation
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