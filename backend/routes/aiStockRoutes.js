import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { uploadImages } from '../middleware/uploadImages.js';
import { countStock, confirmStock } from '../controllers/aiStockController.js';

const router = express.Router();

router.post('/count',   protect, authorize('admin', 'staff'), uploadImages('images'), countStock);
router.post('/confirm', protect, authorize('admin', 'staff'), confirmStock);

export default router;
