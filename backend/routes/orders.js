const express = require('express');
const router = express.Router();
const OrderController = require('../controllers/orderController');

/**
 * Order Routes
 * IMPORTANT: Order placement REQUIRES controller_token for security
 * Only the CONTROLLER (first QR scan) can place orders
 * Viewers can view cart but cannot place orders
 */

// Place a new order (REQUIRES: session_id + controller_token)
// Viewers will get 403 error if they try to place order
router.post('/', OrderController.placeOrder);
router.post('/place', OrderController.placeOrder);

// Get order by session ID
router.get('/:session_id', OrderController.getOrderBySession);

// Complete/finalize order (REQUIRES: session_id + controller_token)
router.post('/complete', OrderController.completeOrder);

module.exports = router;
