const con = require('../config/database');

class CartService {
    /**
     * Add or update item in cart
     * If item exists, update quantity. Otherwise insert.
     */
    static async addToCart(sessionId, menuId, quantity) {
        return new Promise((resolve, reject) => {
            const sql = `
                INSERT INTO cart_items (session_id, menuid, quantity)
                VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE 
                    quantity = quantity + VALUES(quantity),
                    updated_at = NOW()
            `;

            con.query(sql, [sessionId, menuId, quantity], (err, result) => {
                if (err) {
                    reject(err);
                    return;
                }

                resolve({
                    menuid: menuId,
                    quantity: quantity,
                    message: 'Item added to cart'
                });
            });
        });
    }

    /**
     * Remove item from cart
     */
    static async removeFromCart(sessionId, menuId) {
        return new Promise((resolve, reject) => {
            const sql = `
                DELETE FROM cart_items
                WHERE session_id = ? AND menuid = ?
            `;

            con.query(sql, [sessionId, menuId], (err, result) => {
                if (err) {
                    reject(err);
                    return;
                }

                resolve(result.affectedRows > 0);
            });
        });
    }

    /**
     * Update item quantity
     */
    static async updateQuantity(sessionId, menuId, quantity) {
        return new Promise((resolve, reject) => {
            if (quantity <= 0) {
                // Delete if quantity is 0 or negative
                CartService.removeFromCart(sessionId, menuId)
                    .then(resolve)
                    .catch(reject);
                return;
            }

            const sql = `
                UPDATE cart_items
                SET quantity = ?, updated_at = NOW()
                WHERE session_id = ? AND menuid = ?
            `;

            con.query(sql, [quantity, sessionId, menuId], (err, result) => {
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
                SELECT ci.cart_item_id, ci.menuid, ci.quantity, ci.created_at, ci.updated_at,
                       m.name, m.price, m.half_price
                FROM cart_items ci
                LEFT JOIN menu m ON ci.menuid = m.menuid
                WHERE ci.session_id = ?
                ORDER BY ci.created_at ASC
            `;

            con.query(sql, [sessionId], (err, results) => {
                if (err) {
                    reject(err);
                    return;
                }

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
                SELECT SUM(ci.quantity * m.price) as total, COUNT(ci.menuid) as items
                FROM cart_items ci
                LEFT JOIN menu m ON ci.menuid = m.menuid
                WHERE ci.session_id = ?
            `;

            con.query(sql, [sessionId], (err, results) => {
                if (err) {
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
