const SessionService = require('../services/sessionService');
const OrderService = require('../services/orderService');
const con = require('../config/database');
const { emitCartUpdate, emitOrderPlaced, emitOrderStatusUpdate } = require('../config/socket');

/**
 * Order Controller - All order operations MUST validate session before processing
 * Sessions are the source of truth for table state, not tables.status
 */
class OrderController {
    static async resolveRestaurantId(reqUser) {
        if (reqUser?.restaurantId) {
            return Number(reqUser.restaurantId);
        }

        if (reqUser?.role === 'kitchen' && reqUser?.restaurantId) {
            return Number(reqUser.restaurantId);
        }

        if (reqUser?.email) {
            const [userRows] = await con.promise().query(
                'SELECT restaurant_id FROM users WHERE email = ? LIMIT 1',
                [reqUser.email]
            );

            if (userRows.length > 0) {
                return Number(userRows[0].restaurant_id);
            }
        }

        return null;
    }

    /**
     * Place a new order or add items to existing order
     * REQUIRES: session_id AND controller_token
     * Only the CONTROLLER can place orders
     * Viewers can see cart but cannot place orders
     */
    static async placeOrder(req, res) {
        const { session_id, controller_token } = req.body;

        if (!session_id || !controller_token) {
            return res.status(400).json({ 
                message: 'session_id and controller_token are required',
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
            if (!['active', 'orderPlaced'].includes(session.status)) {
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

            // Place order atomically from cart_items
            const orderResult = await OrderService.placeOrderFromCart(session_id);

            // Emit cart reset to all devices in room
            emitCartUpdate(session_id, {
                items: [],
                summary: {
                    total: 0,
                    items: 0
                }
            });
            emitOrderPlaced(session_id, orderResult);

            res.status(201).json({ 
                message: 'Order placed successfully',
                code: 'ORDER_CREATED',
                order: orderResult
            });

        } catch (error) {
            console.error('Error placing order:', error);

            if (error.message === 'SESSION_NOT_FOUND') {
                return res.status(404).json({
                    message: 'Session not found',
                    code: 'SESSION_NOT_FOUND'
                });
            }

            if (error.message === 'SESSION_INVALID') {
                return res.status(410).json({
                    message: 'Session is no longer valid',
                    code: 'SESSION_INVALID'
                });
            }

            if (error.message === 'CART_EMPTY') {
                return res.status(400).json({
                    message: 'Cart is empty. Add items before placing order.',
                    code: 'CART_EMPTY'
                });
            }

            res.status(500).json({ 
                message: 'Internal server error',
                code: 'ORDER_ERROR'
            });
        }
    }

    static isValidManualSessionId(sessionId) {
        return typeof sessionId === 'string' && sessionId.length >= 8 && sessionId.length <= 128;
    }

    static async getManualBillingCatalog(req, res) {
        try {
            const restaurantId = await OrderController.resolveRestaurantId(req.user);

            if (!restaurantId) {
                return res.status(404).json({
                    message: 'Restaurant not found for current user',
                    code: 'RESTAURANT_NOT_FOUND'
                });
            }

            const categories = await OrderService.getManualMenuCatalog(restaurantId);

            return res.json({
                categories
            });
        } catch (error) {
            console.error('Error fetching manual billing catalog:', error);
            return res.status(500).json({
                message: 'Internal server error',
                code: 'ORDER_ERROR'
            });
        }
    }

    static async getManualBillingCart(req, res) {
        const { session_id } = req.params;

        if (!OrderController.isValidManualSessionId(session_id)) {
            return res.status(400).json({
                message: 'Valid session_id is required',
                code: 'INVALID_REQUEST'
            });
        }

        try {
            const restaurantId = await OrderController.resolveRestaurantId(req.user);

            if (!restaurantId) {
                return res.status(404).json({
                    message: 'Restaurant not found for current user',
                    code: 'RESTAURANT_NOT_FOUND'
                });
            }

            const cart = await OrderService.getManualCart(session_id, restaurantId);
            return res.json(cart);
        } catch (error) {
            console.error('Error fetching manual billing cart:', error);
            return res.status(500).json({
                message: 'Internal server error',
                code: 'ORDER_ERROR'
            });
        }
    }

    static async updateManualBillingCartItem(req, res) {
        const { session_id, item_id, price_type, action } = req.body;

        if (!OrderController.isValidManualSessionId(session_id) || !item_id) {
            return res.status(400).json({
                message: 'session_id and item_id are required',
                code: 'INVALID_REQUEST'
            });
        }

        if (!['half', 'full'].includes(price_type)) {
            return res.status(400).json({
                message: 'price_type must be half or full',
                code: 'INVALID_REQUEST'
            });
        }

        if (!['increment', 'decrement'].includes(action)) {
            return res.status(400).json({
                message: 'action must be increment or decrement',
                code: 'INVALID_REQUEST'
            });
        }

        try {
            const restaurantId = await OrderController.resolveRestaurantId(req.user);

            if (!restaurantId) {
                return res.status(404).json({
                    message: 'Restaurant not found for current user',
                    code: 'RESTAURANT_NOT_FOUND'
                });
            }

            const cart = await OrderService.adjustManualCartItem(
                session_id,
                restaurantId,
                Number(item_id),
                price_type,
                action
            );

            return res.json({
                message: 'Cart updated successfully',
                ...cart
            });
        } catch (error) {
            console.error('Error updating manual billing cart:', error);

            if (error.message === 'ITEM_NOT_FOUND') {
                return res.status(404).json({
                    message: 'Menu item not found',
                    code: 'ITEM_NOT_FOUND'
                });
            }

            if (error.message === 'MANUAL_TABLE_NOT_FOUND') {
                return res.status(400).json({
                    message: 'No table found for this restaurant. Create at least one table to use manual billing.',
                    code: 'MANUAL_TABLE_NOT_FOUND'
                });
            }

            if (error.message === 'MANUAL_SESSION_MISMATCH') {
                return res.status(409).json({
                    message: 'This manual session belongs to another restaurant.',
                    code: 'MANUAL_SESSION_MISMATCH'
                });
            }

            return res.status(500).json({
                message: 'Internal server error',
                code: 'ORDER_ERROR'
            });
        }
    }

    static async clearManualBillingCart(req, res) {
        const { session_id } = req.body;

        if (!OrderController.isValidManualSessionId(session_id)) {
            return res.status(400).json({
                message: 'session_id is required',
                code: 'INVALID_REQUEST'
            });
        }

        try {
            const restaurantId = await OrderController.resolveRestaurantId(req.user);

            if (!restaurantId) {
                return res.status(404).json({
                    message: 'Restaurant not found for current user',
                    code: 'RESTAURANT_NOT_FOUND'
                });
            }

            await con.promise().query(
                'DELETE FROM cart_items WHERE session_id = ?',
                [session_id]
            );

            return res.json({
                message: 'Cart cleared successfully',
                summary: {
                    item_count: 0,
                    total_amount: 0
                }
            });
        } catch (error) {
            console.error('Error clearing manual billing cart:', error);
            return res.status(500).json({
                message: 'Internal server error',
                code: 'ORDER_ERROR'
            });
        }
    }

    static async createManualOrder(req, res) {
        const { session_id } = req.body;

        if (!OrderController.isValidManualSessionId(session_id)) {
            return res.status(400).json({
                message: 'Valid session_id is required',
                code: 'INVALID_REQUEST'
            });
        }

        try {
            const restaurantId = await OrderController.resolveRestaurantId(req.user);

            if (!restaurantId) {
                return res.status(404).json({
                    message: 'Restaurant not found for current user',
                    code: 'RESTAURANT_NOT_FOUND'
                });
            }

            const order = await OrderService.placeManualOrderFromCart(session_id, restaurantId);

            return res.status(201).json(order);
        } catch (error) {
            console.error('Error creating manual order:', error);

            if (error.message === 'CART_EMPTY') {
                return res.status(400).json({
                    message: 'Cart is empty. Add items before continuing.',
                    code: 'CART_EMPTY'
                });
            }

            return res.status(500).json({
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

            const orders = await OrderService.getOrdersBySession(session_id);

            res.json({ 
                success: true,
                message: 'Orders retrieved',
                session_id,
                orders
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
     * Get kitchen dashboard orders for current kitchen day window.
     * Kitchen day resets at 2:00 AM server time.
     * Window: [last 2:00 AM, next 2:00 AM)
     */
    static async getKitchenOrders(req, res) {
        try {
            const restaurantId = await OrderController.resolveRestaurantId(req.user);

            if (!restaurantId) {
                return res.status(404).json({ message: 'Restaurant not found for current user' });
            }

            // Kitchen day reset: 2:00 AM server local time
            const now = new Date();
            const windowStart = new Date(now);
            windowStart.setHours(2, 0, 0, 0);
            if (now < windowStart) {
                windowStart.setDate(windowStart.getDate() - 1);
            }

            const [rows] = await con.promise().query(
                `SELECT
                    o.id,
                    o.session_id,
                    o.status,
                    o.total_amount,
                    o.created_at,
                    t.table_number,
                    COALESCE(SUM(COALESCE(oi.half_quantity, 0) + COALESCE(oi.full_quantity, 0)), 0) AS item_count
                 FROM orders o
                 JOIN table_sessions ts ON o.session_id = ts.session_id
                 JOIN tables t ON ts.table_id = t.table_id
                 LEFT JOIN order_items oi ON oi.order_id = o.id
                 WHERE ts.restaurant_id = ?
                                     AND o.created_at >= ?
                                     AND t.table_number <> 999999
                   AND o.status IN ('accepted', 'preparing', 'ready', 'paid')
                 GROUP BY o.id, o.session_id, o.status, o.total_amount, o.created_at, t.table_number
                 ORDER BY o.created_at DESC, o.id DESC`,
                                [restaurantId, windowStart]
            );

            return res.json({
                message: 'Orders fetched successfully',
                orders: rows.map((row) => ({
                    id: row.id,
                    session_id: row.session_id,
                    table_number: row.table_number,
                    status: row.status,
                    total_amount: Number(row.total_amount || 0),
                    item_count: Number(row.item_count || 0),
                    created_at: row.created_at
                }))
            });
        } catch (error) {
            console.error('Error fetching kitchen orders:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Kitchen workflow status update endpoint
     * PUT /api/orders/:orderId/status
     */
    static async updateKitchenOrderStatus(req, res) {
        const { orderId } = req.params;
        const { status } = req.body;

        if (!['preparing', 'ready'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status. Allowed: preparing, ready' });
        }

        try {
            const restaurantId = await OrderController.resolveRestaurantId(req.user);

            if (!restaurantId) {
                return res.status(404).json({ message: 'Restaurant not found for current user' });
            }

            const [orderRows] = await con.promise().query(
                `SELECT o.id, o.session_id, o.status, o.total_amount, o.created_at, t.table_number
                 FROM orders o
                 JOIN table_sessions ts ON o.session_id = ts.session_id
                 JOIN tables t ON ts.table_id = t.table_id
                 WHERE o.id = ? AND ts.restaurant_id = ?
                 LIMIT 1`,
                [orderId, restaurantId]
            );

            if (orderRows.length === 0) {
                return res.status(404).json({ message: 'Order not found' });
            }

            const currentStatus = orderRows[0].status;
            const invalidTransition =
                (status === 'preparing' && currentStatus !== 'accepted') ||
                (status === 'ready' && currentStatus !== 'preparing');

            if (invalidTransition) {
                return res.status(409).json({
                    message: `Invalid status transition from ${currentStatus} to ${status}`,
                    currentStatus
                });
            }

            await con.promise().query(
                'UPDATE orders SET status = ? WHERE id = ?',
                [status, orderId]
            );

            const [updatedRows] = await con.promise().query(
                `SELECT
                    o.id,
                    o.session_id,
                    o.status,
                    o.total_amount,
                    o.created_at,
                    t.table_number,
                    COALESCE(SUM(COALESCE(oi.half_quantity, 0) + COALESCE(oi.full_quantity, 0)), 0) AS item_count
                 FROM orders o
                 JOIN table_sessions ts ON o.session_id = ts.session_id
                 JOIN tables t ON ts.table_id = t.table_id
                 LEFT JOIN order_items oi ON oi.order_id = o.id
                 WHERE o.id = ?
                 GROUP BY o.id, o.session_id, o.status, o.total_amount, o.created_at, t.table_number`,
                [orderId]
            );

            const updatedOrder = updatedRows[0];

            emitOrderStatusUpdate(restaurantId, {
                order_id: updatedOrder.id,
                session_id: updatedOrder.session_id,
                table_number: updatedOrder.table_number,
                status: updatedOrder.status,
                total_amount: Number(updatedOrder.total_amount || 0),
                item_count: Number(updatedOrder.item_count || 0),
                created_at: updatedOrder.created_at
            });

            return res.json({
                message: 'Order status updated successfully',
                order: {
                    id: updatedOrder.id,
                    session_id: updatedOrder.session_id,
                    table_number: updatedOrder.table_number,
                    status: updatedOrder.status,
                    total_amount: Number(updatedOrder.total_amount || 0),
                    item_count: Number(updatedOrder.item_count || 0),
                    created_at: updatedOrder.created_at
                }
            });
        } catch (error) {
            console.error('Error updating kitchen order status:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Complete/finalize order - closes session
     * REQUIRES: session_id AND controller_token
     * Only CONTROLLER can complete order
     */
    static async completeOrder(req, res) {
        const { session_id, controller_token, order_id } = req.body;

        if (order_id) {
            if (!OrderController.isValidManualSessionId(session_id)) {
                return res.status(400).json({
                    message: 'Valid session_id is required',
                    code: 'INVALID_REQUEST'
                });
            }

            try {
                const response = await OrderService.completeManualOrder(Number(order_id), session_id);
                return res.json(response);
            } catch (error) {
                console.error('Error completing manual order:', error);

                if (error.message === 'ORDER_NOT_FOUND') {
                    return res.status(404).json({
                        message: 'Order not found',
                        code: 'ORDER_NOT_FOUND'
                    });
                }

                return res.status(500).json({
                    message: 'Internal server error',
                    code: 'ORDER_ERROR'
                });
            }
        }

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

            // Only allow closing sessions that are still in-progress
            if (!['active', 'orderPlaced'].includes(session.status)) {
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
