import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { getDashboard, getProducts, updateStockManually, createProduct } from '../controllers/productController.js';

const router = express.Router();

router.get('/dashboard', protect, authorize('admin','staff'), getDashboard);         // UC5
router.get('/',          protect, authorize('admin','staff'), getProducts);           // UC6
router.post('/',         protect, authorize('admin'), createProduct);
router.put('/:id/stock', protect, authorize('admin','staff'), updateStockManually);   // UC9

export default router;