import QRCode from 'qrcode';
import Payment from '../models/Payment.js';
import { buildPaymentPayload } from '../utils/qris.js';
import { httpError } from '../utils/httpError.js';

/**
 * Generate QR Payment: returns the order's open payment, creating one if
 * needed. Rejected payments stay as history; a new QR is issued after them.
 */
export const getOrCreatePayment = async (order) => {
  const open = await Payment.findOne({
    order: order._id,
    status: { $in: ['Pending', 'Submitted', 'Verified'] },
  });
  if (open) return open;

  if (order.paymentStatus === 'Paid') throw httpError(400, 'This order is already marked as paid');
  if (!order.totalAmount || order.totalAmount <= 0) {
    throw httpError(400, 'This order has no payable amount — set a price for the product first');
  }

  const reference = `SPIMS-${String(order._id).slice(-6).toUpperCase()}`;
  const { payload, isDemo } = buildPaymentPayload({ reference, amount: order.totalAmount });

  return Payment.create({
    order: order._id,
    amount: order.totalAmount,
    reference,
    qrPayload: payload,
    isDemo,
  });
};

export const withQr = async (payment) => ({
  ...payment.toObject(),
  qrDataUrl: await QRCode.toDataURL(payment.qrPayload, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 360,
  }),
});
