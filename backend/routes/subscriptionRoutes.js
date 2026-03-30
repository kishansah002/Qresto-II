const express = require('express');
const router = express.Router();

const SubscriptionController = require('../controllers/subscriptionController');
const { authenticateJWT, requireAdminRole } = require('../middleware/auth');

// Current subscription overview
router.get('/plan', authenticateJWT, SubscriptionController.getPlan);

// Public endpoint to check subscription status for unauthenticated customers (QR code access)
router.get('/status/:email', SubscriptionController.getStatusByEmail);

// Razorpay order creation (secure amount from backend pricing only)
router.post('/create-order', authenticateJWT, requireAdminRole, SubscriptionController.createOrder);

// Razorpay payment verification + subscription state transition
router.post('/verify-payment', authenticateJWT, requireAdminRole, SubscriptionController.verifyPayment);

module.exports = router;
