import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { httpError } from '../utils/httpError.js';
import { isPieceUnit } from '../utils/pricing.js';

/**
 * Single place orders are created, so staff-entered orders, seed data and
 * (next) WhatsApp orders all get the same validation and pricing.
 */
export const createOrderRecord = async ({ buyerId, productId, quantity, notes, source, createdBy }) => {
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) throw httpError(400, 'Quantity must be greater than 0');

  const [buyer, product] = await Promise.all([User.findById(buyerId), Product.findById(productId)]);
  if (!buyer || buyer.role !== 'buyer' || !buyer.isActive) throw httpError(400, 'Buyer not found or inactive');
  if (!product) throw httpError(400, 'Product not found');
  if (isPieceUnit(product.unit) && !Number.isInteger(qty)) throw httpError(400, `Quantity must be a whole number of ${product.unit}`);

  return Order.create({
    buyer: buyer._id,
    product: product._id,
    quantity: qty,
    totalAmount: Math.round(qty * product.price),
    notes,
    source: ['whatsapp', 'manual'].includes(source) ? source : 'web',
    statusHistory: [{ status: 'Packaging', changedBy: createdBy }],
  });
};
