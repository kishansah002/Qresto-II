const con = require('../config/database');

class CartService {
    /**
     * Add or update item in cart
     * If item exists, update half_quantity or full_quantity. Otherwise insert.
     */
    static async addToCart(sessionId, itemId, quantity, priceType = 'full') {
        return new Promise((resolve, reject) => {
            // Validate that menu item exists
            const getPriceSql = `SELECT menuid FROM menu WHERE menuid = ?`;
            
            con.query(getPriceSql, [itemId], (priceErr, priceResult) => {
                if (priceErr) {
                    reject(priceErr);
                    return;
                }

                if (!priceResult || priceResult.length === 0) {
                    reject(new Error('Menu item not found'));
                    return;
                }

                // Insert or update cart item with half_quantity and full_quantity
                const quantityField = priceType === 'half' ? 'half_quantity' : 'full_quantity';
                const sql = `
                    INSERT INTO cart_items (session_id, item_id, half_quantity, full_quantity)
                    VALUES (?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE 
                        ${quantityField} = ${quantityField} + VALUES(${quantityField}),
                        updated_at = NOW()
                `;

                const halfQty = priceType === 'half' ? quantity : 0;
                const fullQty = priceType === 'full' ? quantity : 0;

                con.query(sql, [sessionId, itemId, halfQty, fullQty], (err, result) => {
                    if (err) {
                        reject(err);
                        return;
                    }

                    resolve({
                        item_id: itemId,
                        quantity: quantity,
                        price_type: priceType,
                        message: 'Item added to cart'
                    });
                });
            });
        });
    }

    /**
     * Remove item from cart (specific portion or entire item)
     */
    static async removeFromCart(sessionId, itemId, priceType = null) {
        return new Promise((resolve, reject) => {
            if (priceType) {
                // Set specific quantity to 0, delete if both become 0
                const quantityField = priceType === 'half' ? 'half_quantity' : 'full_quantity';
                const sql = `
                    UPDATE cart_items
                    SET ${quantityField} = 0, updated_at = NOW()
                    WHERE session_id = ? AND item_id = ?
                `;

                con.query(sql, [sessionId, itemId], (err, result) => {
                    if (err) {
                        reject(err);
                        return;
                    }

                    // Delete row if both quantities are 0
                    const deleteSql = `
                        DELETE FROM cart_items
                        WHERE session_id = ? AND item_id = ? AND half_quantity = 0 AND full_quantity = 0
                    `;

                    con.query(deleteSql, [sessionId, itemId], (err) => {
                        if (err) {
                            reject(err);
                            return;
                        }
                        resolve(result.affectedRows > 0);
                    });
                });
            } else {
                // Remove entire item
                const sql = `
                    DELETE FROM cart_items
                    WHERE session_id = ? AND item_id = ?
                `;

                con.query(sql, [sessionId, itemId], (err, result) => {
                    if (err) {
                        reject(err);
                        return;
                    }

                    resolve(result.affectedRows > 0);
                });
            }
        });
    }

    /**
     * Update item quantity for specific portion type
     */
    static async updateQuantity(sessionId, itemId, quantity, priceType = 'full') {
        return new Promise((resolve, reject) => {
            if (quantity <= 0) {
                // Remove if quantity is 0 or negative
                CartService.removeFromCart(sessionId, itemId, priceType)
                    .then(resolve)
                    .catch(reject);
                return;
            }

            const quantityField = priceType === 'half' ? 'half_quantity' : 'full_quantity';
            const sql = `
                UPDATE cart_items
                SET ${quantityField} = ?, updated_at = NOW()
                WHERE session_id = ? AND item_id = ?
            `;

            con.query(sql, [quantity, sessionId, itemId], (err, result) => {
                if (err) {
                    reject(err);
                    return;
                }

                resolve(result.affectedRows > 0);
            });
        });
    }

    /**
     * Get all cart items for a session
     */
    static async getCart(sessionId) {
        return new Promise((resolve, reject) => {
            const sql = `
                SELECT ci.id, ci.item_id, ci.half_quantity, ci.full_quantity, ci.added_at, ci.updated_at,
                       m.name, m.price, m.half_price
                FROM cart_items ci
                LEFT JOIN menu m ON ci.item_id = m.menuid
                WHERE ci.session_id = ? AND (ci.half_quantity > 0 OR ci.full_quantity > 0)
                ORDER BY ci.added_at ASC
            `;

            console.log('🔍 Running getCart query for sessionId:', sessionId);
            con.query(sql, [sessionId], (err, results) => {
                if (err) {
                    console.error('❌ CartService.getCart error:', err.message, err.code);
                    console.error('   Full error:', err);
                    reject(err);
                    return;
                }

                console.log('✅ CartService.getCart success, found', results.length, 'items');
                resolve(results || []);
            });
        });
    }

    /**
     * Clear entire cart for a session
     */
    static async clearCart(sessionId) {
        return new Promise((resolve, reject) => {
            const sql = `
                DELETE FROM cart_items
                WHERE session_id = ?
            `;

            con.query(sql, [sessionId], (err, result) => {
                if (err) {
                    reject(err);
                    return;
                }

                resolve(result.affectedRows);
            });
        });
    }

    /**
     * Get cart total
     */
    static async getCartTotal(sessionId) {
        return new Promise((resolve, reject) => {
            const sql = `
                SELECT 
                    SUM(ci.half_quantity * COALESCE(m.half_price, m.price) + ci.full_quantity * COALESCE(m.price, 0)) as total,
                    SUM(ci.half_quantity + ci.full_quantity) as items
                FROM cart_items ci
                LEFT JOIN menu m ON ci.item_id = m.menuid
                WHERE ci.session_id = ? AND (ci.half_quantity > 0 OR ci.full_quantity > 0)
            `;

            con.query(sql, [sessionId], (err, results) => {
                if (err) {
                    console.error('❌ CartService.getCartTotal error:', err.message, err.code);
                    reject(err);
                    return;
                }

                const result = results[0];
                resolve({
                    total: result.total || 0,
                    items: result.items || 0
                });
            });
        });
    }
}

module.exports = CartService;
