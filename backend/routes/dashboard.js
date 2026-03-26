/**
 * Dashboard Routes
 */

const express = require('express');
const router = express.Router();
const { authenticateJWT } = require('../middleware/auth');
const checkProPlan = require('../middleware/checkProPlan');
const DashboardController = require('../controllers/dashboardController');

// Get dashboard data (all tables with status)
router.get('/dashboard', authenticateJWT, checkProPlan, DashboardController.getDashboardData);

// Get order details for a specific table
router.get('/order/:orderId', authenticateJWT, checkProPlan, DashboardController.getOrderDetails);

// Get all orders for a session (combined)
router.get('/session/:sessionId/orders', authenticateJWT, checkProPlan, DashboardController.getSessionOrders);

// Update order status (accept, decline, cancel)
router.post('/order/:orderId/status', authenticateJWT, checkProPlan, DashboardController.updateOrderStatus);

// Update quantities of an item within a batch order
router.post('/order/:orderId/item', authenticateJWT, checkProPlan, DashboardController.updateOrderItem);

// Close table session (after bill sent)
router.post('/session/:sessionId/close', authenticateJWT, checkProPlan, DashboardController.closeTableSession);

// Free table immediately (set session expired)
router.post('/session/:sessionId/free', authenticateJWT, checkProPlan, DashboardController.freeTableSession);

// Simulate kitchen status update (for testing)
router.post('/order/:orderId/kitchen-status', authenticateJWT, checkProPlan, DashboardController.updateKitchenStatus);

module.exports = router;
