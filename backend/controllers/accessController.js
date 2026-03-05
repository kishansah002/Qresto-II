const con = require('../config/database');
const SessionService = require('../services/sessionService');

class AccessController {
    /**
     * Validate access code for VIEWER join
     * POST /api/access/validate-code
     * Body: { table_id, access_code }
     */
    static async validateAccessCode(req, res) {
        const { table_id, access_code } = req.body;

        if (!table_id || !access_code) {
            return res.status(400).json({ 
                message: 'table_id and access_code are required',
                code: 'INVALID_REQUEST'
            });
        }

        try {
            // Validate access code
            const session = await SessionService.validateAccessCode(table_id, access_code);

            if (!session) {
                return res.status(401).json({ 
                    message: 'Invalid access code',
                    code: 'INVALID_CODE'
                });
            }

            // Return session_id for viewer (DO NOT return controller_token)
            return res.json({
                success: true,
                session_id: session.session_id,
                role: 'viewer', // This is a viewer, not controller
                message: 'Access code validated'
            });

        } catch (error) {
            console.error('Error validating access code:', error);
            res.status(500).json({ 
                message: 'Internal server error',
                code: 'ACCESS_ERROR'
            });
        }
    }

    /**
     * Get session info (for both controller and viewer)
     * GET /api/access/session/:sessionId
     */
    static async getSessionInfo(req, res) {
        const { sessionId } = req.params;

        if (!sessionId) {
            return res.status(400).json({ message: 'sessionId is required' });
        }

        try {
            const session = await SessionService.getSessionById(sessionId);

            if (!session) {
                return res.status(404).json({ 
                    message: 'Session not found',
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

            // Check if active session is expired
            if (session.status === 'active' && session.expires_at && new Date(session.expires_at) < new Date()) {
                await SessionService.expireSession(sessionId);
                return res.status(410).json({ 
                    message: 'Session has expired',
                    code: 'SESSION_EXPIRED'
                });
            }

            // Return session info (never expose controller_token)
            return res.json({
                session_id: session.session_id,
                table_id: session.table_id,
                status: session.status,
                expires_at: session.expires_at,
                last_activity_at: session.last_activity_at
            });

        } catch (error) {
            console.error('Error getting session info:', error);
            res.status(500).json({ 
                message: 'Internal server error',
                code: 'SESSION_ERROR'
            });
        }
    }
}

module.exports = AccessController;
