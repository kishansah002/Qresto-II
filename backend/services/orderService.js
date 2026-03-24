const con = require('../config/database');
const { emitNewOrder } = require('../config/socket');

class OrderService {
    static async ensureManualShadowTable(restaurantId, connection = con.promise()) {
        const internalTableCode = `MANUAL_INTERNAL_${Number(restaurantId)}`;

        const [existingRows] = await connection.query(
            `SELECT table_id
             FROM tables
             WHERE table_code = ?
             LIMIT 1`,
            [internalTableCode]
        );

        if (existingRows.length > 0) {
            return Number(existingRows[0].table_id);
        }

        const [insertResult] = await connection.query(
            `INSERT INTO tables (restaurant_id, table_number, table_code, status, created_at, updated_at)
             VALUES (?, 999999, ?, 'idle', NOW(), NOW())`,
            [Number(restaurantId), internalTableCode]
        );

        return Number(insertResult.insertId);
    }

    static isManualSessionId(sessionId) {
        return String(sessionId || '').startsWith('manual_');
    }

    static generateRandomDigits(length = 6) {
        let out = '';
        for (let i = 0; i < length; i += 1) {
            out += Math.floor(Math.random() * 10);
        }
        return out;
    }

    static generateControllerToken(length = 48) {
        const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let out = '';
        for (let i = 0; i < length; i += 1) {
            out += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return out;
    }

    static async ensureManualSessionExists(sessionId, restaurantId, connection = con.promise()) {
        if (!OrderService.isManualSessionId(sessionId)) {
            return;
        }

        const [existingRows] = await connection.query(
            `SELECT session_id, restaurant_id
             FROM table_sessions
             WHERE session_id = ?
             LIMIT 1`,
            [sessionId]
        );

        if (existingRows.length > 0) {
            const existingRestaurantId = Number(existingRows[0].restaurant_id || 0);
            if (existingRestaurantId && existingRestaurantId !== Number(restaurantId)) {
                throw new Error('MANUAL_SESSION_MISMATCH');
            }
            return;
        }

        const shadowTableId = await OrderService.ensureManualShadowTable(restaurantId, connection);

        await connection.query(
            `INSERT INTO table_sessions
             (session_id, table_id, restaurant_id, status, started_at, expires_at, last_activity_at, access_code, controller_token)
             VALUES (?, ?, ?, 'active', NOW(), DATE_ADD(NOW(), INTERVAL 1 DAY), NOW(), ?, ?)`,
            [
                sessionId,
                shadowTableId,
                Number(restaurantId),
                OrderService.generateRandomDigits(6),
                OrderService.generateControllerToken(48)
            ]
        );
    }

    static async getRestaurantGstPercentage(restaurantId, connection = con.promise()) {
        const [gstRows] = await connection.query(
            `SELECT gst_type
             FROM users
             WHERE restaurant_id = ?
             LIMIT 1`,
            [restaurantId]
        );

        const gstType = gstRows[0]?.gst_type || 'none';
        const parsed = Number(gstType);
        return Number.isFinite(parsed) ? parsed : 0;
    }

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
            SELECT
                oi.id,
                oi.order_id,
                oi.item_id,
                oi.item_name,
                oi.half_quantity,
                oi.full_quantity,
                oi.price,
                COALESCE(m.half_price, m.price, oi.price, 0) AS half_price,
                oi.created_at
            FROM order_items oi
            LEFT JOIN menu m ON m.menuid = oi.item_id
            WHERE order_id IN (?)
            ORDER BY oi.created_at ASC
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

    static async getManualMenuCatalog(restaurantId) {
        const [rows] = await con.promise().query(
            `SELECT
                c.categoryid,
                c.categories AS categoryname,
                c.category_image,
                c.special,
                m.menuid,
                m.name,
                COALESCE(m.price, 0) AS price,
                COALESCE(m.half_price, m.price, 0) AS half_price
             FROM category c
             JOIN users u ON u.email = c.email
             LEFT JOIN menu m
               ON m.categoryid = c.categoryid
                            AND m.email = c.email
             WHERE u.restaurant_id = ?
               AND c.show_category = 1
               AND (m.menuid IS NULL OR m.show_item = 1)
                         ORDER BY c.categoryid ASC,
                                            m.menuid ASC`,
            [restaurantId]
        );

        const categoriesMap = new Map();

        rows.forEach((row) => {
            if (!categoriesMap.has(row.categoryid)) {
                categoriesMap.set(row.categoryid, {
                    category_id: row.categoryid,
                    category_name: row.categoryname,
                    category_image: row.category_image || null,
                    special: Number(row.special || 0),
                    items: []
                });
            }

            if (row.menuid) {
                categoriesMap.get(row.categoryid).items.push({
                    item_id: Number(row.menuid),
                    item_name: row.name,
                    full_price: Number(row.price || 0),
                    half_price: Number(row.half_price || 0)
                });
            }
        });

        return Array.from(categoriesMap.values());
    }

    static async getManualCart(sessionId, restaurantId) {
        const [cartRows] = await con.promise().query(
            `SELECT
                ci.id,
                ci.item_id,
                COALESCE(ci.half_quantity, 0) AS half_quantity,
                COALESCE(ci.full_quantity, 0) AS full_quantity,
                m.name AS item_name,
                COALESCE(m.price, 0) AS full_price,
                COALESCE(m.half_price, m.price, 0) AS half_price
             FROM cart_items ci
             JOIN menu m ON m.menuid = ci.item_id
             JOIN users u ON u.email = m.email
             WHERE ci.session_id = ?
               AND u.restaurant_id = ?
               AND (COALESCE(ci.half_quantity, 0) > 0 OR COALESCE(ci.full_quantity, 0) > 0)
             ORDER BY ci.updated_at ASC, ci.id ASC`,
            [sessionId, restaurantId]
        );

        const totalAmount = cartRows.reduce((sum, row) => {
            const halfPart = Number(row.half_quantity || 0) * Number(row.half_price || 0);
            const fullPart = Number(row.full_quantity || 0) * Number(row.full_price || 0);
            return sum + halfPart + fullPart;
        }, 0);

        const itemCount = cartRows.reduce(
            (sum, row) => sum + Number(row.half_quantity || 0) + Number(row.full_quantity || 0),
            0
        );

        return {
            session_id: sessionId,
            items: cartRows.map((row) => ({
                id: Number(row.id),
                item_id: Number(row.item_id),
                item_name: row.item_name,
                half_quantity: Number(row.half_quantity || 0),
                full_quantity: Number(row.full_quantity || 0),
                half_price: Number(row.half_price || 0),
                full_price: Number(row.full_price || 0)
            })),
            summary: {
                total_amount: Number(totalAmount),
                item_count: Number(itemCount)
            }
        };
    }

    static async adjustManualCartItem(sessionId, restaurantId, itemId, priceType, action) {
        const db = con.promise();
        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            await OrderService.ensureManualSessionExists(sessionId, restaurantId, connection);

            const [menuRows] = await connection.query(
                `SELECT m.menuid
                 FROM menu m
                 JOIN users u ON u.email = m.email
                 WHERE m.menuid = ? AND u.restaurant_id = ?
                 LIMIT 1`,
                [itemId, restaurantId]
            );

            if (!menuRows.length) {
                throw new Error('ITEM_NOT_FOUND');
            }

            const [cartRows] = await connection.query(
                `SELECT id, half_quantity, full_quantity
                 FROM cart_items
                 WHERE session_id = ? AND item_id = ?
                 LIMIT 1
                 FOR UPDATE`,
                [sessionId, itemId]
            );

            const isIncrement = action === 'increment';

            if (!cartRows.length) {
                if (isIncrement) {
                    const halfQty = priceType === 'half' ? 1 : 0;
                    const fullQty = priceType === 'full' ? 1 : 0;

                    await connection.query(
                        `INSERT INTO cart_items (session_id, item_id, half_quantity, full_quantity, added_at, updated_at)
                         VALUES (?, ?, ?, ?, NOW(), NOW())`,
                        [sessionId, itemId, halfQty, fullQty]
                    );
                }
            } else {
                const current = cartRows[0];
                const nextHalf = priceType === 'half'
                    ? Math.max(0, Number(current.half_quantity || 0) + (isIncrement ? 1 : -1))
                    : Number(current.half_quantity || 0);
                const nextFull = priceType === 'full'
                    ? Math.max(0, Number(current.full_quantity || 0) + (isIncrement ? 1 : -1))
                    : Number(current.full_quantity || 0);

                if (nextHalf === 0 && nextFull === 0) {
                    await connection.query(
                        `DELETE FROM cart_items WHERE id = ?`,
                        [current.id]
                    );
                } else {
                    await connection.query(
                        `UPDATE cart_items
                         SET half_quantity = ?, full_quantity = ?, updated_at = NOW()
                         WHERE id = ?`,
                        [nextHalf, nextFull, current.id]
                    );
                }
            }

            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

        return OrderService.getManualCart(sessionId, restaurantId);
    }

    static async placeManualOrderFromCart(sessionId, restaurantId) {
        const db = con.promise();
        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            const [cartRows] = await connection.query(
                `SELECT
                    ci.item_id,
                    COALESCE(ci.half_quantity, 0) AS half_quantity,
                    COALESCE(ci.full_quantity, 0) AS full_quantity,
                    m.name AS item_name,
                    COALESCE(m.price, 0) AS full_price,
                    COALESCE(m.half_price, m.price, 0) AS half_price
                 FROM cart_items ci
                 JOIN menu m ON m.menuid = ci.item_id
                 JOIN users u ON u.email = m.email
                 WHERE ci.session_id = ?
                   AND u.restaurant_id = ?
                   AND (COALESCE(ci.half_quantity, 0) > 0 OR COALESCE(ci.full_quantity, 0) > 0)
                 FOR UPDATE`,
                [sessionId, restaurantId]
            );

            if (!cartRows.length) {
                throw new Error('CART_EMPTY');
            }

            const totalAmount = cartRows.reduce((sum, row) => {
                const halfPart = Number(row.half_quantity || 0) * Number(row.half_price || 0);
                const fullPart = Number(row.full_quantity || 0) * Number(row.full_price || 0);
                return sum + halfPart + fullPart;
            }, 0);

            const gstPercentage = await OrderService.getRestaurantGstPercentage(restaurantId, connection);
            const taxAmount = (totalAmount * gstPercentage) / 100;
            const finalAmount = totalAmount + taxAmount;

            const [draftRows] = await connection.query(
                `SELECT id
                 FROM orders
                 WHERE session_id = ? AND status = 'placed'
                 ORDER BY id DESC
                 LIMIT 1
                 FOR UPDATE`,
                [sessionId]
            );

            let orderId;

            if (draftRows.length > 0) {
                orderId = Number(draftRows[0].id);

                await connection.query(
                    `UPDATE orders
                     SET total_amount = ?, tax = ?, final_amount = ?, updated_at = NOW()
                     WHERE id = ?`,
                    [totalAmount, taxAmount, finalAmount, orderId]
                );

                await connection.query(
                    `DELETE FROM order_items WHERE order_id = ?`,
                    [orderId]
                );
            } else {
                const [orderResult] = await connection.query(
                    `INSERT INTO orders (session_id, status, total_amount, tax, final_amount, created_at, updated_at)
                     VALUES (?, 'placed', ?, ?, ?, NOW(), NOW())`,
                    [sessionId, totalAmount, taxAmount, finalAmount]
                );

                orderId = Number(orderResult.insertId);
            }

            const orderItemsValues = cartRows.map((row) => {
                const halfQty = Number(row.half_quantity || 0);
                const fullQty = Number(row.full_quantity || 0);
                const halfPrice = Number(row.half_price || 0);
                const fullPrice = Number(row.full_price || 0);

                return [
                    orderId,
                    Number(row.item_id),
                    row.item_name || 'Unknown Item',
                    halfQty,
                    fullQty,
                    (halfQty * halfPrice) + (fullQty * fullPrice),
                    new Date()
                ];
            });

            await connection.query(
                `INSERT INTO order_items
                 (order_id, item_id, item_name, half_quantity, full_quantity, price, created_at)
                 VALUES ?`,
                [orderItemsValues]
            );

            await connection.commit();

            return {
                order_id: orderId,
                session_id: sessionId,
                items: cartRows.map((row) => ({
                    item_id: Number(row.item_id),
                    item_name: row.item_name,
                    half_quantity: Number(row.half_quantity || 0),
                    full_quantity: Number(row.full_quantity || 0),
                    half_price: Number(row.half_price || 0),
                    full_price: Number(row.full_price || 0)
                })),
                total_amount: Number(totalAmount),
                tax: Number(taxAmount),
                final_amount: Number(finalAmount)
            };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    static async completeManualOrder(orderId, sessionId) {
        const db = con.promise();
        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            const [orderRows] = await connection.query(
                `SELECT id, session_id, total_amount, tax, final_amount, status
                 FROM orders
                 WHERE id = ? AND session_id = ?
                 LIMIT 1
                 FOR UPDATE`,
                [orderId, sessionId]
            );

            if (!orderRows.length) {
                throw new Error('ORDER_NOT_FOUND');
            }

            const orderRow = orderRows[0];

            const [itemRows] = await connection.query(
                `SELECT item_id, item_name, half_quantity, full_quantity, price
                 FROM order_items
                 WHERE order_id = ?
                 ORDER BY id ASC`,
                [orderId]
            );

            await connection.query(
                `UPDATE orders
                 SET status = 'paid', updated_at = NOW()
                 WHERE id = ?`,
                [orderId]
            );

            await connection.query(
                `DELETE FROM cart_items
                 WHERE session_id = ?`,
                [sessionId]
            );

            await connection.commit();

            return {
                order_id: Number(orderRow.id),
                items: itemRows.map((row) => ({
                    item_id: Number(row.item_id),
                    item_name: row.item_name,
                    half_quantity: Number(row.half_quantity || 0),
                    full_quantity: Number(row.full_quantity || 0),
                    price: Number(row.price || 0)
                })),
                total_amount: Number(orderRow.total_amount || 0),
                tax: Number(orderRow.tax || 0),
                final_amount: Number(orderRow.final_amount || 0)
            };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }
}

module.exports = OrderService;
