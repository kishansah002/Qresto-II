const SessionService = require('../services/sessionService');

/**
 * Middleware to validate session from request
 * Expects session_id in request body or headers
 * Sets req.session with session details if valid
 */
const validateSessionMiddleware = async (req, res, next) => {
    try {
        const sessionId = req.body.session_id || req.headers['x-session-id'];

        if (!sessionId) {
            return res.status(400).json({ 
                message: 'Session ID is required',
                code: 'NO_SESSION_ID'
            });
        }

        const session = await SessionService.getSessionById(sessionId);

        if (!session) {
            return res.status(404).json({ 
                message: 'Session not found',
                code: 'SESSION_NOT_FOUND'
            });
        }

        // Check if session is in valid state
        if (!['active', 'orderPlaced'].includes(session.status)) {
            return res.status(410).json({ 
                message: 'Session is no longer valid',
                code: 'SESSION_INVALID',
                status: session.status
            });
        }

        // For 'active' sessions, check expiration
        if (session.status === 'active') {
            if (session.expires_at && new Date(session.expires_at) < new Date()) {
                // Expire the session
                await SessionService.expireSession(sessionId);
                return res.status(410).json({ 
                    message: 'Session has expired',
                    code: 'SESSION_EXPIRED'
                });
            }
        }

        // Attach session to request
        req.session = session;
        next();
    } catch (error) {
        console.error('Session validation error:', error);
        res.status(500).json({ 
            message: 'Internal server error',
            code: 'SESSION_VALIDATION_ERROR'
        });
    }
};

module.exports = validateSessionMiddleware;
