const express = require('express');
const router = express.Router();
const SubscriptionController = require('../controllers/subscriptionController');
const { authenticateJWT } = require('../middleware/auth');

// Get current user's subscription plan
router.get('/plan', authenticateJWT, SubscriptionController.getPlan);

module.exports = router;
