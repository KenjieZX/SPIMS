import Order from '../models/Order.js';
import Product from '../models/Product.js';
import StockLog from '../models/StockLog.js';
import { httpError } from '../utils/httpError.js';

const shortId = (order) => String(order._id).slice(-8).toUpperCase();

/**
 * Stock leaves the warehouse when an order is Sent (not when it is placed or packed).
 * The `stockDeducted` flag is claimed atomically, so a double click or a
 * Sent → Packaging → Sent correction can never deduct the same order twice.
 */
export const deductStockForOrder = async (order, userId) => {
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, stockDeducted: { $ne: true } },
    { $set: { stockDeducted: true } },
  );
  if (!claimed) return; // already deducted

  try {
    // Atomic: only deducts if enough stock is left, so two orders can't oversell
    const product = await Product.findOneAndUpdate(
      { _id: order.product, quantity: { $gte: order.quantity } },
      { $inc: { quantity: -order.quantity } },
      { new: true },
    );
    if (!product) {
      const current = await Product.findById(order.product);
      throw httpError(409, current
        ? `Not enough stock to send this order: ${current.quantity} ${current.unit} left, the order needs ${order.quantity}.`
        : 'The product of this order no longer exists.');
    }
    await product.save(); // recomputes the low/sufficient status
    await StockLog.create({
      product: product._id,
      previousQuantity: product.quantity + order.quantity,
      newQuantity: product.quantity,
      reason: `Order ${shortId(order)} sent`,
      source: 'order_sent',
      changedBy: userId,
    });
  } catch (err) {
    await Order.updateOne({ _id: order._id }, { $set: { stockDeducted: false } }); // undo the claim
    throw err;
  }
};

/** A Sent order moved back to an earlier status (a correction) returns its stock. */
export const restoreStockForOrder = async (order, userId) => {
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, stockDeducted: true },
    { $set: { stockDeducted: false } },
  );
  if (!claimed) return;

  const product = await Product.findByIdAndUpdate(order.product, { $inc: { quantity: order.quantity } }, { new: true });
  if (!product) return;
  await product.save();
  await StockLog.create({
    product: product._id,
    previousQuantity: product.quantity - order.quantity,
    newQuantity: product.quantity,
    reason: `Order ${shortId(order)} moved back from Sent`,
    source: 'order_sent',
    changedBy: userId,
  });
};
