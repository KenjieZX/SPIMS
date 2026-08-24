import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { getOrders, updateOrderStatus, trackOrder, createOrder } from '../controllers/orderController.js';

const router = express.Router();

router.get('/track/:orderId',    trackOrder);                                          // UC17 — public
router.get('/',                  protect, authorize('admin','staff'), getOrders);      // UC12
router.put('/:id/status',        protect, authorize('admin','staff'), updateOrderStatus); // UC13
router.post('/',                 protect, authorize('admin','staff'), createOrder);

export default router;