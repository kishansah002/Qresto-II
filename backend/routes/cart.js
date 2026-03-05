const express = require('express');
const router = express.Router();
const CartService = require('../services/cartService');
const SessionService = require('../services/sessionService');
const { emitCartUpdate, emitCartCleared } = require('../config/socket');

/**
 * Cart Routes
 * Both controller and viewer can access cart (read operations)
 * Cart is shared server-side using session_id
 * Socket.IO events are emitted for real-time synchronization
 */

// Validate session before cart operations
const validateSessionForCart = async (req, res, next) => {
    try {
        const { session_id } = req.body || req.params;

        if (!session_id) {
            return res.status(400).json({ 
                message: 'session_id is required',
                code: 'INVALID_REQUEST'
            });
        }

        const session = await SessionService.getSessionById(session_id);

        if (!session) {
            return res.status(404).json({ 
                message: 'Session not found',
                code: 'SESSION_NOT_FOUND'
            });
        }

        if (!['active', 'orderPlaced'].includes(session.status)) {
            return res.status(410).json({ 
                message: 'Session is no longer valid',
                code: 'SESSION_INVALID'
            });
        }

        req.tableSession = session;
        next();
    } catch (error) {
        console.error('Cart session validation error:', error);
        res.status(500).json({ 
            message: 'Internal server error',
            code: 'CART_ERROR'
        });
    }
};

// Add item to cart (both controller and viewer can add)
router.post('/add', validateSessionForCart, async (req, res) => {
    try {
        const { session_id, item_id, menuid, quantity = 1, price_type = 'full' } = req.body;
        const itemId = item_id || menuid;

        if (!itemId || quantity <= 0) {
            return res.status(400).json({ 
                message: 'item_id and valid quantity are required',
                code: 'INVALID_ITEM'
            });
        }

        const result = await CartService.addToCart(session_id, itemId, quantity, price_type);

        // Get updated cart and emit to all clients in the session
        const updatedCart = await CartService.getCart(session_id);
        const total = await CartService.getCartTotal(session_id);
        
        emitCartUpdate(session_id, {
            items: updatedCart,
            summary: total
        });

        res.json({
            success: true,
            message: 'Item added to cart',
            item: result
        });
    } catch (error) {
        console.error('Error adding to cart:', error);
        res.status(500).json({ 
            message: 'Internal server error',
            code: 'CART_ERROR'
        });
    }
});

// Remove item from cart (both controller and viewer can remove)
router.post('/remove', validateSessionForCart, async (req, res) => {
    try {
        const { session_id, item_id, menuid, price_type } = req.body;
        const itemId = item_id || menuid;

        if (!itemId) {
            return res.status(400).json({ 
                message: 'item_id is required',
                code: 'INVALID_REQUEST'
            });
        }

        const removed = await CartService.removeFromCart(session_id, itemId, price_type);

        if (!removed) {
            return res.status(404).json({ message: 'Item not found in cart' });
        }

        // Get updated cart and emit to all clients in the session
        const updatedCart = await CartService.getCart(session_id);
        const total = await CartService.getCartTotal(session_id);
        
        emitCartUpdate(session_id, {
            items: updatedCart,
            summary: total
        });

        res.json({
            success: true,
            message: 'Item removed from cart'
        });
    } catch (error) {
        console.error('Error removing from cart:', error);
        res.status(500).json({ 
            message: 'Internal server error',
            code: 'CART_ERROR'
        });
    }
});

// Update item quantity (both controller and viewer can update)
router.post('/update', validateSessionForCart, async (req, res) => {
    try {
        const { session_id, item_id, menuid, quantity, price_type } = req.body;
        const itemId = item_id || menuid;

        if (!itemId || quantity === undefined) {
            return res.status(400).json({ 
                message: 'item_id and quantity are required',
                code: 'INVALID_REQUEST'
            });
        }

        const updated = await CartService.updateQuantity(session_id, itemId, quantity, price_type);

        if (!updated) {
            return res.status(404).json({ message: 'Item not found in cart' });
        }

        // Get updated cart and emit to all clients in the session
        const updatedCart = await CartService.getCart(session_id);
        const total = await CartService.getCartTotal(session_id);
        
        emitCartUpdate(session_id, {
            items: updatedCart,
            summary: total
        });

        res.json({
            success: true,
            message: quantity <= 0 ? 'Item removed from cart' : 'Quantity updated'
        });
    } catch (error) {
        console.error('Error updating cart:', error);
        res.status(500).json({ 
            message: 'Internal server error',
            code: 'CART_ERROR'
        });
    }
});

// Get cart contents (both controller and viewer can view)
router.get('/:sessionId', async (req, res) => {
    try {
        const { sessionId } = req.params;

        if (!sessionId) {
            return res.status(400).json({ 
                message: 'sessionId is required',
                code: 'INVALID_REQUEST'
            });
        }

        const session = await SessionService.getSessionById(sessionId);

        if (!session) {
            return res.status(404).json({ 
                message: 'Session not found',
                code: 'SESSION_NOT_FOUND'
            });
        }

        if (!['active', 'orderPlaced'].includes(session.status)) {
            return res.status(410).json({ 
                message: 'Session is no longer valid',
                code: 'SESSION_INVALID'
            });
        }

        const items = await CartService.getCart(sessionId);
        const total = await CartService.getCartTotal(sessionId);

        res.json({
            success: true,
            session_id: sessionId,
            items: items,
            summary: total
        });
    } catch (error) {
        console.error('❌ Error fetching cart:', error.message);
        console.error('   Full error:', error);
        res.status(500).json({ 
            message: 'Internal server error',
            code: 'CART_ERROR',
            error: error.message
        });
    }
});

// Clear cart (only controller can do this)
router.post('/clear', async (req, res) => {
    try {
        const { session_id, controller_token } = req.body;

        if (!session_id || !controller_token) {
            return res.status(400).json({ 
                message: 'session_id and controller_token are required',
                code: 'INVALID_REQUEST'
            });
        }

        // Validate controller token
        const SessionService = require('../services/sessionService');
        const isController = await SessionService.validateControllerToken(session_id, controller_token);

        if (!isController) {
            return res.status(403).json({ 
                message: 'Only controller can clear cart',
                code: 'NOT_CONTROLLER'
            });
        }

        const itemsCleared = await CartService.clearCart(session_id);

        // Emit cart cleared event to all clients in the session
        emitCartCleared(session_id);

        res.json({
            success: true,
            message: 'Cart cleared',
            items_removed: itemsCleared
        });
    } catch (error) {
        console.error('Error clearing cart:', error);
        res.status(500).json({ 
            message: 'Internal server error',
            code: 'CART_ERROR'
        });
    }
});

module.exports = router;
