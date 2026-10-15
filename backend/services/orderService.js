import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { httpError } from '../utils/httpError.js';

/**
 * Single place orders are created, so staff-entered orders, seed data and
 * (next) WhatsApp orders all get the same validation and pricing.
 */
export const createOrderRecord = async ({ buyerId, productId, quantity, notes }) => {
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) throw httpError(400, 'Quantity must be greater than 0');

  const [buyer, product] = await Promise.all([User.findById(buyerId), Product.findById(productId)]);
  if (!buyer || buyer.role !== 'buyer' || !buyer.isActive) throw httpError(400, 'Buyer not found or inactive');
  if (!product) throw httpError(400, 'Product not found');

  return Order.create({
    buyer: buyer._id,
    product: product._id,
    quantity: qty,
    totalAmount: Math.round(qty * product.price),
    notes,
    statusHistory: [{ status: 'Packaging' }],
  });
};
