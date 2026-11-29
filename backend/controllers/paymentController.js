import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import { getOrCreatePayment, withQr } from '../services/paymentService.js';

const fail = (res, err) => res.status(err.status || 500).json({ message: err.message });

// Generate QR Payment — staff/admin, for any order
export const generateForOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    res.json(await withQr(await getOrCreatePayment(order)));
  } catch (err) {
    fail(res, err);
  }
};

// Generate QR Payment — buyer, own orders only
export const getMine = async (req, res) => {
  try {
    const order = await Order.findOne({ _id: req.params.orderId, buyer: req.user._id });
    if (!order) return res.status(404).json({ message: 'Order not found' });
    res.json(await withQr(await getOrCreatePayment(order)));
  } catch (err) {
    fail(res, err);
  }
};

// Buyer tells the shop "I've paid" → moves the payment into the staff verification queue
export const submitMine = async (req, res) => {
  try {
    const order = await Order.findOne({ _id: req.params.orderId, buyer: req.user._id });
    if (!order) return res.status(404).json({ message: 'Order not found' });

    const payment = await Payment.findOne({ order: order._id, status: 'Pending' });
    if (!payment) return res.status(400).json({ message: 'There is no pending payment for this order' });

    payment.status = 'Submitted';
    payment.submittedAt = new Date();
    await payment.save();
    res.json({ message: 'Payment submitted for verification', payment });
  } catch (err) {
    fail(res, err);
  }
};

// Verify Payment — list, newest first, optionally filtered by ?status=
export const getPayments = async (req, res) => {
  try {
    const filter = req.query.status ? { status: req.query.status } : {};
    const payments = await Payment.find(filter)
      .populate({
        path: 'order',
        select: 'quantity totalAmount orderStatus paymentStatus buyer product',
        populate: [
          { path: 'buyer', select: 'name whatsapp' },
          { path: 'product', select: 'name unit' },
        ],
      })
      .populate('verifiedBy', 'name')
      .sort({ createdAt: -1 });
    res.json(payments);
  } catch (err) {
    fail(res, err);
  }
};

// Verify Payment — approve or reject. Approving marks the order as Paid.
export const verifyPayment = async (req, res) => {
  const { approved, note } = req.body;
  try {
    if (typeof approved !== 'boolean') {
      return res.status(400).json({ message: '`approved` must be true or false' });
    }
    if (!approved && !String(note || '').trim()) {
      return res.status(400).json({ message: 'A reason is required when rejecting a payment' });
    }

    const payment = await Payment.findById(req.params.id);
    if (!payment) return res.status(404).json({ message: 'Payment not found' });
    if (!['Pending', 'Submitted'].includes(payment.status)) {
      return res.status(400).json({ message: `Payment is already ${payment.status.toLowerCase()}` });
    }

    payment.status = approved ? 'Verified' : 'Rejected';
    if (!approved) payment.isOpen = false; // a rejected payment is history; the buyer can get a new QR
    payment.verifiedBy = req.user._id;
    payment.verifiedAt = new Date();
    if (note) payment.note = note;
    await payment.save();

    if (approved) {
      await Order.findByIdAndUpdate(payment.order, { paymentStatus: 'Paid' });
    }
    res.json({ message: approved ? 'Payment verified' : 'Payment rejected', payment });
  } catch (err) {
    fail(res, err);
  }
};
