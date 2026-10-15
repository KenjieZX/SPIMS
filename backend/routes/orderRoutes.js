import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { validateObjectId } from '../middleware/validateObjectId.js';
import { getOrders, getMyOrders, updateOrderStatus, trackOrder, createOrder } from '../controllers/orderController.js';

const router = express.Router();

router.get('/track/:orderId',    validateObjectId('orderId', 'Order not found'), trackOrder); // public
router.get('/mine',              protect, authorize('buyer'), getMyOrders);
router.get('/',                  protect, authorize('admin','staff'), getOrders);
router.put('/:id/status',        protect, authorize('admin','staff'), validateObjectId('id', 'Order not found'), updateOrderStatus);
router.post('/',                 protect, authorize('admin','staff'), createOrder);

export default router;