import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { validateObjectId } from '../middleware/validateObjectId.js';
import {
  generateForOrder, getMine, submitMine, getPayments, verifyPayment,
} from '../controllers/paymentController.js';

const router = express.Router();
const orderId   = validateObjectId('orderId', 'Order not found');
const paymentId = validateObjectId('id', 'Payment not found');

// Buyer portal
router.get('/mine/:orderId',          protect, authorize('buyer'), orderId, getMine);
router.post('/mine/:orderId/submit',  protect, authorize('buyer'), orderId, submitMine);

// Staff / admin
router.get('/',                       protect, authorize('admin', 'staff'), getPayments);
router.post('/order/:orderId/qr',     protect, authorize('admin', 'staff'), orderId, generateForOrder);
router.patch('/:id/verify',           protect, authorize('admin', 'staff'), paymentId, verifyPayment);

export default router;
