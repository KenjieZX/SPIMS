import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { validateObjectId } from '../middleware/validateObjectId.js';
import { registerBuyer, getUsers, listBuyers, createStaff, updateUser, deactivateUser } from '../controllers/userController.js';

const router = express.Router();
const userId = validateObjectId('id', 'User not found');

router.post('/register-buyer',  protect, authorize('admin'), registerBuyer);
router.get('/buyers',           protect, authorize('admin', 'staff'), listBuyers);
router.get('/',                 protect, authorize('admin'), getUsers);
router.post('/staff',           protect, authorize('admin'), createStaff);
router.put('/:id',              protect, authorize('admin'), userId, updateUser);
router.patch('/:id/deactivate', protect, authorize('admin'), userId, deactivateUser);

export default router;
