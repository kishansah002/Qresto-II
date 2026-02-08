const express = require('express');
const router = express.Router();
const { authenticateJWT } = require('../middleware/auth');
const TableController = require('../controllers/tableController');

router.post('/bulk-create', authenticateJWT, TableController.bulkCreateTables);
router.get('/', authenticateJWT, TableController.getAllTables);

module.exports = router;
