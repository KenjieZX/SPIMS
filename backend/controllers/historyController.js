import mongoose from 'mongoose';
import StockLog from '../models/StockLog.js';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import User from '../models/User.js';
import { escapeRegex, parseDate, getPaging, pageInfo } from '../utils/query.js';
import { normalizeWhatsapp } from '../utils/phone.js';

const bad = (res, message) => res.status(400).json({ message });

// Builds { createdAt: { $gte, $lte } } or undefined; returns { error } for bad dates.
const createdRange = (query) => {
  const from = parseDate(query.from);
  const to = parseDate(query.to);
  if (from === null || to === null) return { error: 'Invalid date' };
  if (!from && !to) return {};
  return { range: { ...(from && { $gte: from }), ...(to && { $lte: to }) } };
};

/**
 * View Stock History — chronological log of manual adjustments, AI stock-ins and
 * AI stock opnames, newest first.
 * Query: product, source, from, to, page, limit, all=true (export)
 */
export const getStockHistory = async (req, res) => {
  try {
    const { product, source } = req.query;
    const filter = {};

    if (product) {
      if (!mongoose.isValidObjectId(product)) return bad(res, 'Invalid product');
      filter.product = product;
    }
    if (source) {
      if (!StockLog.schema.path('source').enumValues.includes(source)) return bad(res, 'Invalid transaction type');
      filter.source = source;
    }
    const { range, error } = createdRange(req.query);
    if (error) return bad(res, error);
    if (range) filter.createdAt = range;

    const { page, limit, skip } = getPaging(req.query);
    const [total, logs] = await Promise.all([
      StockLog.countDocuments(filter),
      StockLog.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .populate('product', 'name unit')
        .populate('changedBy', 'name')
        .lean(),
    ]);

    res.json({
      items: logs.map((l) => ({
        _id: l._id,
        createdAt: l.createdAt,
        product: l.product,
        source: l.source,
        previousQuantity: l.previousQuantity,
        newQuantity: l.newQuantity,
        change: Math.round((l.newQuantity - l.previousQuantity) * 100) / 100,
        reason: l.reason,
        aiCount: l.aiCount,
        changedBy: l.changedBy ? { name: l.changedBy.name } : null,
      })),
      ...pageInfo(total, page, limit),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * View Order History — every order with its status timeline and payment records.
 * Query: q (buyer name / WhatsApp / order id), status, payment, product, from, to, page, limit, all=true
 */
export const getOrderHistory = async (req, res) => {
  try {
    const { status, payment, product, q } = req.query;
    const filter = {};

    if (status) {
      if (!Order.schema.path('orderStatus').enumValues.includes(status)) return bad(res, 'Invalid order status');
      filter.orderStatus = status;
    }
    if (payment) {
      if (!Order.schema.path('paymentStatus').enumValues.includes(payment)) return bad(res, 'Invalid payment status');
      filter.paymentStatus = payment;
    }
    if (product) {
      if (!mongoose.isValidObjectId(product)) return bad(res, 'Invalid product');
      filter.product = product;
    }
    const { range, error } = createdRange(req.query);
    if (error) return bad(res, error);
    if (range) filter.createdAt = range;

    const term = String(q || '').trim();
    if (term) {
      const rx = escapeRegex(term);
      const buyerMatch = [{ name: { $regex: rx, $options: 'i' } }];
      if (/^[+\d][\d\s()+-]*$/.test(term)) {
        const digits = normalizeWhatsapp(term);
        if (digits && digits.length >= 4) buyerMatch.push({ whatsapp: { $regex: escapeRegex(digits) } });
      }
      const buyerIds = (await User.find({ role: 'buyer', $or: buyerMatch }).select('_id').lean()).map((u) => u._id);

      filter.$or = [
        { buyer: { $in: buyerIds } },
        { $expr: { $regexMatch: { input: { $toString: '$_id' }, regex: rx, options: 'i' } } }, // order id (or its last characters)
      ];
    }

    const { page, limit, skip } = getPaging(req.query);
    const [total, orders] = await Promise.all([
      Order.countDocuments(filter),
      Order.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .populate('buyer', 'name whatsapp')
        .populate('product', 'name unit')
        .populate('statusHistory.changedBy', 'name')
        .lean(),
    ]);

    const payments = await Payment.find({ order: { $in: orders.map((o) => o._id) } })
      .sort({ createdAt: 1 })
      .populate('verifiedBy', 'name')
      .lean();
    const byOrder = new Map();
    for (const p of payments) {
      const key = String(p.order);
      if (!byOrder.has(key)) byOrder.set(key, []);
      byOrder.get(key).push({
        _id: p._id, reference: p.reference, amount: p.amount, status: p.status, isDemo: p.isDemo,
        note: p.note, createdAt: p.createdAt, submittedAt: p.submittedAt, verifiedAt: p.verifiedAt,
        verifiedBy: p.verifiedBy ? { name: p.verifiedBy.name } : null,
      });
    }

    res.json({
      items: orders.map((o) => ({
        _id: o._id,
        createdAt: o.createdAt,
        buyer: o.buyer ? { name: o.buyer.name, whatsapp: o.buyer.whatsapp } : null,
        product: o.product ? { name: o.product.name, unit: o.product.unit } : null,
        quantity: o.quantity,
        totalAmount: o.totalAmount,
        orderStatus: o.orderStatus,
        paymentStatus: o.paymentStatus,
        notes: o.notes,
        source: o.source || 'web',
        statusHistory: (o.statusHistory || []).map((h) => ({
          status: h.status, changedAt: h.changedAt, changedBy: h.changedBy ? { name: h.changedBy.name } : null,
        })),
        payments: byOrder.get(String(o._id)) || [],
      })),
      ...pageInfo(total, page, limit),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
