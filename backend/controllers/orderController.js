const con = require('../config/database');
const SessionService = require('../services/sessionService');

/**
 * Order Controller - All order operations MUST validate session before processing
 * Sessions are the source of truth for table state, not tables.status
 */
class OrderController {
    /**
     * Place a new order or add items to existing order
     * REQUIRES: session_id AND controller_token
     * Only the CONTROLLER can place orders
     * Viewers can see cart but cannot place orders
     */
    static async placeOrder(req, res) {
        const { session_id, controller_token, items } = req.body;

        if (!session_id || !controller_token || !items || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ 
                message: 'session_id, controller_token, and items array are required',
                code: 'INVALID_REQUEST'
            });
        }

        try {
            // Validate controller token FIRST
            const isController = await SessionService.validateControllerToken(session_id, controller_token);

            if (!isController) {
                return res.status(403).json({ 
                    message: 'Only controller can place orders. You are a viewer.',
                    code: 'NOT_CONTROLLER'
                });
            }

            // Get and validate session
            const session = await SessionService.getSessionById(session_id);

            if (!session) {
                return res.status(404).json({ 
                    message: 'Session not found',
                    code: 'SESSION_NOT_FOUND'
                });
            }

            // Check session status
            if (!['active', 'occupied'].includes(session.status)) {
                return res.status(410).json({ 
                    message: 'Session is no longer valid',
                    code: 'SESSION_INVALID',
                    session_status: session.status
                });
            }

            // For 'active' sessions, check if not expired
            if (session.status === 'active' && session.expires_at) {
                if (new Date(session.expires_at) < new Date()) {
                    await SessionService.expireSession(session_id);
                    return res.status(410).json({ 
                        message: 'Session has expired',
                        code: 'SESSION_EXPIRED'
                    });
                }
            }

            // If this is the first order (session is 'active'), transition to 'occupied'
            if (session.status === 'active') {
                await SessionService.activateSession(session_id);
            } else {
                // For additional orders, just update activity
                await SessionService.updateLastActivity(session_id);
            }

            // TODO: Insert order items into orders table
            // Example structure:
            // INSERT INTO orders (session_id, table_id, restaurant_id, items_json, created_at)
            // This is where you would save the actual order

            res.status(201).json({ 
                message: 'Order placed successfully',
                code: 'ORDER_CREATED',
                session_id,
                order_id: `ORDER-${session_id.substring(0, 8)}-${Date.now()}` // placeholder
            });

        } catch (error) {
            console.error('Error placing order:', error);
            res.status(500).json({ 
                message: 'Internal server error',
                code: 'ORDER_ERROR'
            });
        }
    }

    /**
     * Get current order for a session
     */
    static async getOrderBySession(req, res) {
        const { session_id } = req.params;

        try {
            // Validate session exists
            const session = await SessionService.getSessionById(session_id);

            if (!session) {
                return res.status(404).json({ 
                    message: 'Session not found',
                    code: 'SESSION_NOT_FOUND'
                });
            }

            // TODO: Fetch order from orders table
            // const order = await getOrderBySessionId(session_id);

            res.json({ 
                message: 'Order retrieved',
                session_id,
                // order
            });

        } catch (error) {
            console.error('Error fetching order:', error);
            res.status(500).json({ 
                message: 'Internal server error',
                code: 'ORDER_ERROR'
            });
        }
    }

    /**
     * Complete/finalize order - closes session
     * REQUIRES: session_id AND controller_token
     * Only CONTROLLER can complete order
     */
    static async completeOrder(req, res) {
        const { session_id, controller_token } = req.body;

        if (!session_id || !controller_token) {
            return res.status(400).json({ 
                message: 'session_id and controller_token are required',
                code: 'INVALID_REQUEST'
            });
        }

        try {
            // Validate controller token
            const isController = await SessionService.validateControllerToken(session_id, controller_token);

            if (!isController) {
                return res.status(403).json({ 
                    message: 'Only controller can complete order',
                    code: 'NOT_CONTROLLER'
                });
            }

            const session = await SessionService.getSessionById(session_id);

            if (!session) {
                return res.status(404).json({ 
                    message: 'Session not found',
                    code: 'SESSION_NOT_FOUND'
                });
            }

            // Only allow closing occupied sessions
            if (!['active', 'occupied'].includes(session.status)) {
                return res.status(410).json({ 
                    message: 'Session is already closed',
                    code: 'SESSION_CLOSED',
                    session_status: session.status
                });
            }

            // Close the session
            await SessionService.closeSession(session_id);

            res.json({ 
                message: 'Order completed and session closed',
                code: 'ORDER_COMPLETED',
                session_id
            });

        } catch (error) {
            console.error('Error completing order:', error);
            res.status(500).json({ 
                message: 'Internal server error',
                code: 'ORDER_ERROR'
            });
        }
    }
}

module.exports = OrderController;
