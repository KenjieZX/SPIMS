import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { registerBuyer, getUsers, createStaff, updateUser, deactivateUser } from '../controllers/userController.js';

const router = express.Router();

router.post('/register-buyer', protect, authorize('admin'), registerBuyer); // UC3
router.get('/',                protect, authorize('admin'), getUsers);       // UC4
router.post('/staff',          protect, authorize('admin'), createStaff);   // UC4
router.put('/:id',             protect, authorize('admin'), updateUser);     // UC4
router.patch('/:id/deactivate',protect, authorize('admin'), deactivateUser); // UC4

export default router;