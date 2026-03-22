const con = require('../config/database');
const { emitNewOrder } = require('../config/socket');

class OrderService {
    /**
     * Place an order from cart_items in a single transaction.
     * Flow:
     * 1) Lock session row
     * 2) Read + lock cart rows
     * 3) Insert into orders
     * 4) Insert into order_items (snapshot)
     * 5) Clear cart_items
     * 6) Mark session as orderPlaced
     */
    static async placeOrderFromCart(sessionId) {
        const db = con.promise();
        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            // 1) Lock session row to prevent concurrent place-order operations
            const [sessions] = await connection.query(
                `
                SELECT session_id, status
                FROM table_sessions
                WHERE session_id = ?
                FOR UPDATE
                `,
                [sessionId]
            );

            if (!sessions.length) {
                throw new Error('SESSION_NOT_FOUND');
            }

            const session = sessions[0];
            if (!['active', 'orderPlaced'].includes(session.status)) {
                throw new Error('SESSION_INVALID');
            }

            // 2) Read cart rows with lock (prevents double place)
            const [cartRows] = await connection.query(
                `
                SELECT
                    ci.item_id,
                    ci.half_quantity,
                    ci.full_quantity,
                    m.name AS item_name,
                    COALESCE(m.price, 0) AS full_price,
                    COALESCE(m.half_price, m.price, 0) AS half_price
                FROM cart_items ci
                LEFT JOIN menu m ON m.menuid = ci.item_id
                WHERE ci.session_id = ?
                  AND (ci.half_quantity > 0 OR ci.full_quantity > 0)
                FOR UPDATE
                `,
                [sessionId]
            );

            if (!cartRows.length) {
                throw new Error('CART_EMPTY');
            }

            // 3) Calculate total
            const totalAmount = cartRows.reduce((sum, row) => {
                const halfPart = Number(row.half_quantity || 0) * Number(row.half_price || 0);
                const fullPart = Number(row.full_quantity || 0) * Number(row.full_price || 0);
                return sum + halfPart + fullPart;
            }, 0);

            // 3a) Get restaurant's GST type
            const [restaurantData] = await connection.query(
                `SELECT ts.restaurant_id, u.gst_type 
                 FROM table_sessions ts
                 JOIN tables t ON ts.table_id = t.table_id
                 JOIN users u ON t.restaurant_id = u.restaurant_id
                 WHERE ts.session_id = ?`,
                [sessionId]
            );

            const gstType = restaurantData[0]?.gst_type || 'none';
            let taxAmount = 0;
            let finalAmount = totalAmount;

            if (gstType !== 'none') {
                const gstPercentage = Number(gstType);
                taxAmount = (totalAmount * gstPercentage) / 100;
                finalAmount = totalAmount + taxAmount;
            }

            // 4) Create order record with tax and final_amount
            const [orderResult] = await connection.query(
                `
                INSERT INTO orders (session_id, status, total_amount, tax, final_amount, created_at, updated_at)
                VALUES (?, 'placed', ?, ?, ?, NOW(), NOW())
                `,
                [sessionId, totalAmount, taxAmount, finalAmount]
            );

            const orderId = orderResult.insertId;

            // 5) Snapshot items into order_items
            const orderItemsValues = cartRows.map((row) => [
                orderId,
                row.item_id,
                row.item_name || 'Unknown Item',
                Number(row.half_quantity || 0),
                Number(row.full_quantity || 0),
                Number(row.full_price || 0),
                new Date()
            ]);

            await connection.query(
                `
                INSERT INTO order_items
                (order_id, item_id, item_name, half_quantity, full_quantity, price, created_at)
                VALUES ?
                `,
                [orderItemsValues]
            );

            // 6) Clear cart for next batch order
            await connection.query(
                `
                DELETE FROM cart_items
                WHERE session_id = ?
                `,
                [sessionId]
            );

            // 7) Mark session as orderPlaced
            await connection.query(
                `
                UPDATE table_sessions
                SET status = 'orderPlaced', last_activity_at = NOW()
                WHERE session_id = ?
                `,
                [sessionId]
            );

            await connection.commit();

            // Get restaurant_id and table info for dashboard notification
            const [tableInfo] = await con.promise().query(
                `SELECT ts.restaurant_id, ts.table_id, t.table_number
                 FROM table_sessions ts
                 JOIN tables t ON ts.table_id = t.table_id
                 WHERE ts.session_id = ?`,
                [sessionId]
            );

            const orderData = {
                order_id: orderId,
                session_id: sessionId,
                status: 'placed',
                total_amount: Number(totalAmount),
                tax: Number(taxAmount),
                final_amount: Number(finalAmount),
                table_number: tableInfo[0]?.table_number,
                created_at: new Date(),
                item_count: cartRows.reduce((sum, row) => sum + Number(row.half_quantity || 0) + Number(row.full_quantity || 0), 0),
                items: cartRows.map((row) => ({
                    item_id: row.item_id,
                    item_name: row.item_name,
                    half_quantity: Number(row.half_quantity || 0),
                    full_quantity: Number(row.full_quantity || 0),
                    price: Number(row.full_price || 0),
                    half_price: Number(row.half_price || 0)
                }))
            };

            // Emit to dashboard room for real-time update
            if (tableInfo[0]?.restaurant_id) {
                emitNewOrder(tableInfo[0].restaurant_id, orderData);
            }

            return orderData;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    static async getOrdersBySession(sessionId) {
        const [orders] = await con.promise().query(
            `
            SELECT id, session_id, status, total_amount, created_at, updated_at
            FROM orders
            WHERE session_id = ?
            ORDER BY created_at DESC
            `,
            [sessionId]
        );

        if (!orders.length) {
            return [];
        }

        const orderIds = orders.map((o) => o.id);
        const [orderItems] = await con.promise().query(
            `
            SELECT id, order_id, item_id, item_name, half_quantity, full_quantity, price, created_at
            FROM order_items
            WHERE order_id IN (?)
            ORDER BY created_at ASC
            `,
            [orderIds]
        );

        const itemsByOrder = orderItems.reduce((acc, item) => {
            if (!acc[item.order_id]) acc[item.order_id] = [];
            acc[item.order_id].push(item);
            return acc;
        }, {});

        return orders.map((order) => ({
            ...order,
            items: itemsByOrder[order.id] || []
        }));
    }
}

module.exports = OrderService;
