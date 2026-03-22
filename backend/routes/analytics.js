const express = require('express');
const router = express.Router();
const AnalyticsController = require('../controllers/analyticsController');
const { authenticateJWT, requireRole } = require('../middleware/auth');

router.get('/summary', authenticateJWT, requireRole(['admin']), AnalyticsController.getSummary);
router.get('/orders-per-day', authenticateJWT, requireRole(['admin']), AnalyticsController.getOrdersPerDay);
router.get('/top-items', authenticateJWT, requireRole(['admin']), AnalyticsController.getTopSellingItems);
router.get('/items-by-date', authenticateJWT, requireRole(['admin']), AnalyticsController.getItemsByDate);

module.exports = router;
