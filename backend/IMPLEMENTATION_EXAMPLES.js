// Example Implementation Patterns for Session-Based Table Locking

/**
 * ============================================================================
 * PATTERN 1: Restaurant Admin Dashboard - Get Table Status
 * ============================================================================
 */

// OLD CODE (WRONG) - Checks tables.status
async function getTableStatusOld(tableId, restaurantId) {
    const [result] = await con.promise().query(
        'SELECT status FROM tables WHERE table_id = ? AND restaurant_id = ?',
        [tableId, restaurantId]
    );
    return result[0].status; // WRONG - ignores table_sessions
}

// NEW CODE (CORRECT) - Uses SessionService
async function getTableStatus(tableId, restaurantId) {
    const session = await SessionService.getTableSession(tableId, restaurantId);
    if (!session) {
        return 'idle'; // No active session
    }
    if (session.status === 'active') {
        // Check if expired
        if (new Date(session.expires_at) < new Date()) {
            await SessionService.expireSession(session.session_id);
            return 'expired';
        }
        return 'active'; // Browsing menu
    }
    return session.status; // 'occupied', 'close', 'expire'
}

// Usage in dashboard API
async function getDashboardTableStatus(req, res) {
    const email = req.user.email;
    const restaurantId = req.user.restaurant_id;
    
    try {
        // Get all tables
        const [tables] = await con.promise().query(
            'SELECT table_id, table_number FROM tables WHERE restaurant_id = ?',
            [restaurantId]
        );
        
        // Get status for each table
        const tableStatuses = await Promise.all(
            tables.map(async (table) => ({
                table_id: table.table_id,
                table_number: table.table_number,
                status: await getTableStatus(table.table_id, restaurantId)
            }))
        );
        
        res.json(tableStatuses);
    } catch (error) {
        console.error('Error fetching dashboard:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
}

/**
 * ============================================================================
 * PATTERN 2: Bill/Payment Endpoint - Must Validate Session
 * ============================================================================
 */

async function generateBill(req, res) {
    const { session_id } = req.body;
    
    if (!session_id) {
        return res.status(400).json({ message: 'session_id is required' });
    }
    
    try {
        // Validate session
        const session = await SessionService.getSessionById(session_id);
        
        if (!session) {
            return res.status(404).json({ 
                message: 'Session not found',
                code: 'SESSION_NOT_FOUND'
            });
        }
        
        // Session must be in valid state
        if (!['active', 'occupied'].includes(session.status)) {
            return res.status(410).json({ 
                message: 'Session is no longer valid',
                code: 'SESSION_INVALID',
                session_status: session.status
            });
        }
        
        // For active sessions, check expiration
        if (session.status === 'active' && session.expires_at) {
            if (new Date(session.expires_at) < new Date()) {
                await SessionService.expireSession(session_id);
                return res.status(410).json({
                    message: 'Pre-order window expired. Please place an order.',
                    code: 'SESSION_EXPIRED'
                });
            }
        }
        
        // Get order items for this session
        const [orders] = await con.promise().query(
            'SELECT * FROM orders WHERE session_id = ? ORDER BY created_at ASC',
            [session_id]
        );
        
        // Calculate total
        let total = 0;
        orders.forEach(order => {
            total += order.amount;
        });
        
        // Generate bill
        const bill = {
            session_id,
            table_id: session.table_id,
            items: orders,
            total,
            generated_at: new Date()
        };
        
        res.json(bill);
    } catch (error) {
        console.error('Error generating bill:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
}

/**
 * ============================================================================
 * PATTERN 3: Table Release/Cleanup - Close Session
 * ============================================================================
 */

async function releaseTable(req, res) {
    const { table_id, restaurant_id } = req.body;
    
    try {
        // Get active session for table
        const session = await SessionService.getTableSession(table_id, restaurant_id);
        
        if (session) {
            // Close the session
            await SessionService.closeSession(session.session_id);
            
            res.json({
                message: 'Table released successfully',
                session_id: session.session_id
            });
        } else {
            res.status(404).json({ message: 'No active session for this table' });
        }
    } catch (error) {
        console.error('Error releasing table:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
}

/**
 * ============================================================================
 * PATTERN 4: Additional Order Items - Update Activity
 * ============================================================================
 */

async function addOrderItem(req, res) {
    const { session_id, menuid, quantity } = req.body;
    
    try {
        // Validate session
        const session = await SessionService.getSessionById(session_id);
        
        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }
        
        // For additional items, session MUST be occupied (not active)
        if (session.status !== 'occupied') {
            return res.status(400).json({
                message: 'Session must be occupied to add items',
                code: 'INVALID_SESSION_STATE',
                current_status: session.status
            });
        }
        
        // Update activity
        await SessionService.updateLastActivity(session_id);
        
        // Add item to order (implementation depends on your schema)
        const [result] = await con.promise().query(
            'INSERT INTO order_items (session_id, menuid, quantity, created_at) VALUES (?, ?, ?, ?)',
            [session_id, menuid, quantity, new Date()]
        );
        
        res.json({
            message: 'Item added successfully',
            item_id: result.insertId,
            session_id
        });
    } catch (error) {
        console.error('Error adding order item:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
}

/**
 * ============================================================================
 * PATTERN 5: Express Route Setup with Session Middleware
 * ============================================================================
 */

const express = require('express');
const router = express.Router();
const validateSessionMiddleware = require('../middleware/validateSession');
const { authenticateJWT } = require('../middleware/auth');

// Routes that REQUIRE valid session (order operations)
router.post('/orders/add-item', validateSessionMiddleware, addOrderItem);
router.post('/orders/generate-bill', generateBill); // Custom validation inside
router.post('/orders/complete', validateSessionMiddleware, completeOrder);

// Routes that DON'T require session (admin operations)
router.get('/dashboard', authenticateJWT, getDashboardTableStatus);
router.post('/release', authenticateJWT, releaseTable);

module.exports = router;

/**
 * ============================================================================
 * PATTERN 6: Handling Session Errors in Frontend
 * ============================================================================
 */

// JavaScript/React Example
async function placeOrder(sessionId, items) {
    try {
        const response = await fetch('/api/orders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ session_id: sessionId, items })
        });
        
        const data = await response.json();
        
        switch (response.status) {
            case 201:
                // Success
                console.log('Order placed:', data);
                break;
                
            case 404:
                // Session not found
                alert('Session expired. Please scan QR code again.');
                window.location.href = '/';
                break;
                
            case 410:
                if (data.code === 'SESSION_EXPIRED') {
                    alert('Pre-order window expired (10 minutes). Please scan QR code again.');
                } else if (data.code === 'SESSION_INVALID') {
                    alert('Session is no longer valid.');
                }
                window.location.href = '/';
                break;
                
            case 409:
                // Table occupied
                alert('This table is currently being used. Please try another table.');
                break;
                
            case 400:
                // Invalid request
                alert('Invalid order. Please check and try again.');
                break;
                
            default:
                alert('An error occurred. Please try again.');
        }
    } catch (error) {
        console.error('Error placing order:', error);
        alert('Network error. Please check your connection.');
    }
}

/**
 * ============================================================================
 * PATTERN 7: Batch Cleanup Job (Optional - Background Task)
 * ============================================================================
 */

// Run periodically (e.g., every hour) to clean up old sessions
async function cleanupOldSessions() {
    try {
        // Update active sessions that are expired but not marked as such
        const [expiredSessions] = await con.promise().query(`
            UPDATE table_sessions
            SET status = 'expire', closed_at = NOW()
            WHERE status = 'active'
            AND expires_at < NOW()
            AND closed_at IS NULL
        `);
        
        console.log(`Cleaned up ${expiredSessions.affectedRows} expired sessions`);
        
        // Optional: Delete very old sessions (e.g., older than 30 days)
        const [deletedSessions] = await con.promise().query(`
            DELETE FROM table_sessions
            WHERE closed_at IS NOT NULL
            AND DATE_ADD(closed_at, INTERVAL 30 DAY) < NOW()
        `);
        
        console.log(`Deleted ${deletedSessions.affectedRows} old sessions`);
    } catch (error) {
        console.error('Error cleaning up sessions:', error);
    }
}

// Schedule in your startup code:
// setInterval(cleanupOldSessions, 60 * 60 * 1000); // Every hour

module.exports = {
    getTableStatus,
    getDashboardTableStatus,
    generateBill,
    releaseTable,
    addOrderItem,
    placeOrder,
    cleanupOldSessions
};
