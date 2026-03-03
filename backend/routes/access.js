const express = require('express');
const router = express.Router();
const AccessController = require('../controllers/accessController');

/**
 * Access Routes
 * Handles VIEWER access code validation and session info
 */

// Validate access code for viewer join
// POST /api/access/validate-code
// Body: { table_id, access_code }
router.post('/validate-code', AccessController.validateAccessCode);

// Get session info (public, no auth needed)
// GET /api/access/session/:sessionId
router.get('/session/:sessionId', AccessController.getSessionInfo);

module.exports = router;
