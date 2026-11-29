import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { verifyWebhook, receiveWebhook, listConversations, getConversation, simulateMessage } from '../controllers/whatsappController.js';

const router = express.Router();

// Called by Meta (public, protected by the verify token / signature)
router.get('/webhook', verifyWebhook);
router.post('/webhook', receiveWebhook);

// Used by the staff web app
router.post('/simulate',            protect, authorize('admin', 'staff'), simulateMessage);
router.get('/conversations',        protect, authorize('admin', 'staff'), listConversations);
router.get('/conversations/:phone', protect, authorize('admin', 'staff'), getConversation);

export default router;
