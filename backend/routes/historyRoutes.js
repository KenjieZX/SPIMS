import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { getStockHistory, getOrderHistory } from '../controllers/historyController.js';

const router = express.Router();

router.get('/stock',  protect, authorize('admin', 'staff'), getStockHistory);
router.get('/orders', protect, authorize('admin', 'staff'), getOrderHistory);

export default router;
