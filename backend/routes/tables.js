const express = require('express');
const router = express.Router();
const { authenticateJWT } = require('../middleware/auth');
const TableController = require('../controllers/tableController');

// Public routes
router.get('/validate/:restaurantId/:tableCode', TableController.validateTable);
router.post('/occupy/:restaurantId/:tableCode', TableController.occupyTable);

// Protected routes
router.post('/bulk-create', authenticateJWT, TableController.bulkCreateTables);
router.get('/', authenticateJWT, TableController.getAllTables);

module.exports = router;
