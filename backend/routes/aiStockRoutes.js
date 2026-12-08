import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { uploadImages } from '../middleware/uploadImages.js';
import { countStock, confirmStock, readStock, confirmStockIn } from '../controllers/aiStockController.js';

const router = express.Router();

router.post('/count',   protect, authorize('admin', 'staff'), uploadImages('images'), countStock);
router.post('/read',     protect, authorize('admin', 'staff'), uploadImages('images'), readStock);
router.post('/stock-in', protect, authorize('admin', 'staff'), confirmStockIn);
router.post('/confirm', protect, authorize('admin', 'staff'), confirmStock);

export default router;
