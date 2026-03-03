const express = require('express');
const router = express.Router();
const { authenticateJWT } = require('../middleware/auth');
const TableController = require('../controllers/tableController');
const SessionService = require('../services/sessionService');

// Public routes - QR scan endpoints
router.get('/validate/:restaurantId/:tableCode', TableController.validateTable);
router.post('/occupy/:restaurantId/:tableCode', TableController.occupyTable);

// Session management endpoints
router.get('/session/:sessionId', async (req, res) => {
    try {
        const { sessionId } = req.params;
        const session = await SessionService.getSessionById(sessionId);

        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }

        res.json(session);
    } catch (error) {
        console.error('Error fetching session:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// Close session endpoint
router.post('/session/:sessionId/close', async (req, res) => {
    try {
        const { sessionId } = req.params;
        const closed = await SessionService.closeSession(sessionId);

        if (!closed) {
            return res.status(404).json({ message: 'Session not found or already closed' });
        }

        res.json({ message: 'Session closed successfully', session_id: sessionId });
    } catch (error) {
        console.error('Error closing session:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// Protected routes
router.post('/bulk-create', authenticateJWT, TableController.bulkCreateTables);
router.get('/', authenticateJWT, TableController.getAllTables);

module.exports = router;
