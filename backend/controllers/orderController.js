import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import { createOrderRecord } from '../services/orderService.js';

// View order list
export const getOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('buyer', 'name phone whatsapp')
      .populate('product', 'name unit')
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Update order status
export const updateOrderStatus = async (req, res) => {
  const { orderStatus } = req.body;
  try {
    if (!Order.schema.path('orderStatus').enumValues.includes(orderStatus)) {
      return res.status(400).json({ message: 'Invalid order status' });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    order.statusHistory.push({ status: orderStatus, changedBy: req.user._id });
    order.orderStatus = orderStatus;
    await order.save();

    res.json({ message: 'Order status updated', order });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Track order status (public — buyer uses the order ID).
// Exposes only what a buyer needs; internal staff IDs are never returned.
export const trackOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId)
      .populate('product', 'name')
      .populate('buyer', 'name');
    if (!order) return res.status(404).json({ message: 'Order not found' });

    res.json({
      orderId:       order._id,
      buyerName:     order.buyer?.name ?? 'Unknown buyer',
      product:       order.product?.name ?? 'Unknown product',
      quantity:      order.quantity,
      orderStatus:   order.orderStatus,
      paymentStatus: order.paymentStatus,
      statusHistory: order.statusHistory.map(({ status, changedAt }) => ({ status, changedAt })),
      createdAt:     order.createdAt,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Create order (staff entry; WhatsApp ordering will call the same service)
export const createOrder = async (req, res) => {
  try {
    const { buyer, product, quantity, notes } = req.body;
    const order = await createOrderRecord({ buyerId: buyer, productId: product, quantity, notes });
    res.status(201).json(order);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
};

// View My Orders — the signed-in buyer's own orders
export const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ buyer: req.user._id })
      .populate('product', 'name unit')
      .sort({ createdAt: -1 })
      .lean();

    const awaiting = await Payment.find({
      order: { $in: orders.map((o) => o._id) },
      status: 'Submitted',
    }).distinct('order');
    const awaitingIds = new Set(awaiting.map(String));

    res.json(orders.map((o) => ({ ...o, paymentSubmitted: awaitingIds.has(String(o._id)) })));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
