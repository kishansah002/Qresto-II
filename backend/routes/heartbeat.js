const express = require('express');
const router = express.Router();
const SessionService = require('../services/sessionService');

/**
 * Session Heartbeat Endpoint
 * Frontend sends heartbeat every 60 seconds while menu is active
 * This updates last_activity_at to prevent session expiry
 */
router.post('/:sessionId/heartbeat', async (req, res) => {
    try {
        const { sessionId } = req.params;

        if (!sessionId || sessionId.trim() === '') {
            return res.status(400).json({
                message: 'sessionId is required and cannot be empty',
                code: 'MISSING_SESSION_ID'
            });
        }

        // Get current session
        let session;
        try {
            session = await SessionService.getSessionById(sessionId);
        } catch (dbErr) {
            console.error('Database error fetching session:', dbErr);
            return res.status(500).json({
                message: 'Database error',
                code: 'DB_ERROR'
            });
        }

        if (!session) {
            return res.status(404).json({
                message: 'Session not found',
                code: 'SESSION_NOT_FOUND'
            });
        }

        // Check if session is still valid (active/orderPlaced)
        if (!['active', 'orderPlaced'].includes(session.status)) {
            return res.status(410).json({
                message: 'Session is no longer valid',
                code: 'SESSION_INVALID',
                session_status: session.status
            });
        }

        // Update last_activity_at
        let updated;
        try {
            updated = await SessionService.updateLastActivity(sessionId);
        } catch (dbErr) {
            console.error('Database error updating activity:', dbErr);
            return res.status(500).json({
                message: 'Failed to update activity',
                code: 'UPDATE_FAILED'
            });
        }

        if (!updated) {
            return res.status(500).json({
                message: 'Failed to update activity',
                code: 'UPDATE_FAILED'
            });
        }

        return res.json({
            success: true,
            message: 'Heartbeat received, activity updated',
            session_id: sessionId,
            last_activity_at: new Date()
        });

    } catch (error) {
        console.error('Error processing heartbeat:', error);
        res.status(500).json({
            message: 'Internal server error',
            code: 'HEARTBEAT_ERROR'
        });
    }
});

/**
 * Get Session Activity Status
 * Frontend can check remaining time before session expires
 */
router.get('/:sessionId/activity', async (req, res) => {
    try {
        const { sessionId } = req.params;

        if (!sessionId) {
            return res.status(400).json({
                message: 'sessionId is required',
                code: 'MISSING_SESSION_ID'
            });
        }

        const session = await SessionService.getSessionById(sessionId);

        if (!session) {
            return res.status(404).json({
                message: 'Session not found',
                code: 'SESSION_NOT_FOUND'
            });
        }

        // Calculate time remaining for active sessions
        let timeRemaining = null;
        let willExpireAt = null;

        if (session.status === 'active' && session.last_activity_at) {
            const lastActivity = new Date(session.last_activity_at);
            const expiresAt = new Date(lastActivity.getTime() + 10 * 60 * 1000); // 10 minutes
            willExpireAt = expiresAt;

            const now = new Date();
            timeRemaining = Math.max(0, Math.floor((expiresAt - now) / 1000)); // in seconds
        }

        return res.json({
            session_id: sessionId,
            status: session.status,
            last_activity_at: session.last_activity_at,
            time_remaining_seconds: timeRemaining,
            will_expire_at: willExpireAt,
            is_valid: ['active', 'orderPlaced'].includes(session.status)
        });

    } catch (error) {
        console.error('Error fetching activity status:', error);
        res.status(500).json({
            message: 'Internal server error',
            code: 'ACTIVITY_ERROR'
        });
    }
});

/**
 * Validate Session (check if session exists and is valid)
 * Called when frontend loads with existing session from localStorage
 */
router.get('/:sessionId', async (req, res) => {
    try {
        const { sessionId } = req.params;

        if (!sessionId || sessionId.trim() === '') {
            return res.status(400).json({
                message: 'sessionId is required',
                code: 'MISSING_SESSION_ID'
            });
        }

        // Get session
        let session;
        try {
            session = await SessionService.getSessionById(sessionId);
        } catch (dbErr) {
            console.error('Database error fetching session:', dbErr);
            return res.status(500).json({
                message: 'Database error',
                code: 'DB_ERROR'
            });
        }

        if (!session) {
            return res.status(404).json({
                message: 'Session not found or expired',
                code: 'SESSION_NOT_FOUND'
            });
        }

        // Check if session is valid
        if (!['active', 'orderPlaced'].includes(session.status)) {
            return res.status(410).json({
                message: 'Session is no longer valid',
                code: 'SESSION_INVALID',
                status: session.status
            });
        }

        return res.json({
            success: true,
            session_id: sessionId,
            status: session.status,
            access_code: session.access_code,
            last_activity_at: session.last_activity_at,
            expires_at: session.expires_at
        });

    } catch (error) {
        console.error('Error validating session:', error);
        res.status(500).json({
            message: 'Internal server error',
            code: 'VALIDATION_ERROR'
        });
    }
});

module.exports = router;
