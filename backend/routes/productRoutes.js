import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { validateObjectId } from '../middleware/validateObjectId.js';
import { getDashboard, getProducts, updateStockManually, createProduct, updateProductDetails, deleteProduct } from '../controllers/productController.js';

const router = express.Router();

router.get('/dashboard', protect, authorize('admin','staff'), getDashboard);      
router.get('/',          protect, authorize('admin','staff'), getProducts);      
router.post('/',         protect, authorize('admin'), createProduct);
router.put('/:id/stock', protect, authorize('admin','staff'), validateObjectId('id', 'Product not found'), updateStockManually);
router.put('/:id/details', protect, authorize('admin'), validateObjectId('id', 'Product not found'), updateProductDetails);
router.delete('/:id',      protect, authorize('admin'), validateObjectId('id', 'Product not found'), deleteProduct);

export default router;