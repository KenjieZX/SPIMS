import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import { createOrderRecord } from '../services/orderService.js';
import { deductStockForOrder, restoreStockForOrder } from '../services/stockService.js';

// View order list
export const getOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('buyer', 'name whatsapp')
      .populate('product', 'name unit')
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Update order status. Stock is deducted when the order becomes Sent.
export const updateOrderStatus = async (req, res) => {
  const { orderStatus } = req.body;
  try {
    if (!Order.schema.path('orderStatus').enumValues.includes(orderStatus)) {
      return res.status(400).json({ message: 'Invalid order status' });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.orderStatus === orderStatus) return res.json({ message: 'Order status unchanged', order });

    // Stock first: if there is not enough, the status does not change
    if (orderStatus === 'Sent') await deductStockForOrder(order, req.user._id);
    else if (order.orderStatus === 'Sent') await restoreStockForOrder(order, req.user._id);

    const fresh = await Order.findById(order._id);
    fresh.statusHistory.push({ status: orderStatus, changedBy: req.user._id });
    fresh.orderStatus = orderStatus;
    await fresh.save();

    res.json({ message: 'Order status updated', order: fresh });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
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

// Create order (manual staff entry for walk-in / physical purchases)
export const createOrder = async (req, res) => {
  try {
    const { buyer, product, quantity, notes, paidInPerson } = req.body;
    const order = await createOrderRecord({
      buyerId: buyer, productId: product, quantity, notes, source: 'manual', createdBy: req.user._id,
    });
    // Counter sale paid on the spot: record a verified cash payment so the order shows as Paid.
    if (paidInPerson === true) {
      await Payment.create({
        order: order._id,
        amount: order.totalAmount,
        reference: `CASH-${String(order._id).slice(-8).toUpperCase()}`,
        method: 'Cash',
        qrPayload: 'N/A (paid in person)',
        status: 'Verified',
        submittedAt: new Date(),
        verifiedBy: req.user._id,
        verifiedAt: new Date(),
        note: 'Paid in person',
      });
      order.paymentStatus = 'Paid';
      await order.save();
    }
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
