/**
 * Dashboard Controller
 * 
 * Handles all dashboard-related operations:
 * - Getting dashboard status (tables with current order status)
 * - Updating order status (accept, decline, cancel)
 * - Managing table sessions
 */

const con = require('../config/database');
const { emitOrderStatusUpdate, emitSessionStatusUpdate } = require('../config/socket');

class DashboardController {
  static async resolveRestaurantId(reqUser) {
    if (reqUser?.restaurantId) {
      return Number(reqUser.restaurantId);
    }

    if (reqUser?.email) {
      const [userResult] = await con.promise().query(
        'SELECT restaurant_id FROM users WHERE email = ? LIMIT 1',
        [reqUser.email]
      );

      if (userResult.length > 0) {
        return Number(userResult[0].restaurant_id);
      }
    }

    return null;
  }

  /**
   * Get dashboard data for restaurant
   * Returns all tables with their current session and order status
   */
  static async getDashboardData(req, res) {
    const email = req.user.email;

    try {
      // Get restaurant_id from user email
      const [userResult] = await con.promise().query(
        'SELECT restaurant_id FROM users WHERE email = ?',
        [email]
      );

      if (userResult.length === 0) {
        return res.status(404).json({ message: 'User not found' });
      }

      const restaurantId = userResult[0].restaurant_id;

      console.log('🔍 Fetching dashboard for restaurant_id:', restaurantId);

      // Step 1: Get latest session per table using last_activity_at instead of started_at
      const [tables] = await con.promise().query(
        `SELECT 
          t.table_id,
          t.table_number,
          t.table_code,
          (SELECT ts1.session_id
           FROM table_sessions ts1
           WHERE ts1.table_id = t.table_id AND ts1.restaurant_id = ?
           ORDER BY ts1.last_activity_at DESC, ts1.session_id DESC
           LIMIT 1
          ) as session_id,
          (SELECT ts2.status
           FROM table_sessions ts2
           WHERE ts2.table_id = t.table_id AND ts2.restaurant_id = ?
           ORDER BY ts2.last_activity_at DESC, ts2.session_id DESC
           LIMIT 1
          ) as session_status
         FROM tables t
         WHERE t.restaurant_id = ?
             AND t.table_code NOT LIKE 'MANUAL_INTERNAL_%'
         ORDER BY t.table_number ASC`,
        [restaurantId, restaurantId, restaurantId]
      );

      // Step 2: For each table, get latest order and items
      const enrichedTables = await Promise.all(
        tables.map(async (table) => {
          if (!table.session_id) {
            return {
              tableId: table.table_id,
              tableNumber: table.table_number,
              tableCode: table.table_code,
              sessionStatus: null,
              sessionId: null,
              orderId: null,
              orderStatus: null,
              orderCreatedAt: null,
              itemCount: 0,
              orderTotal: 0,
              color: 'white'
            };
          }

          const [orders] = await con.promise().query(
            `SELECT o.id, o.status, o.total_amount, o.created_at,
                    COALESCE(SUM(COALESCE(oi.half_quantity, 0) + COALESCE(oi.full_quantity, 0)), 0) AS item_count
             FROM orders o
             LEFT JOIN order_items oi ON oi.order_id = o.id
             WHERE o.session_id = ?
               AND o.status NOT IN ('cancelled', 'paid')
             GROUP BY o.id, o.status, o.total_amount, o.created_at
             ORDER BY o.created_at DESC, o.id DESC
             LIMIT 1`,
            [table.session_id]
          );

          const order = orders[0] || null;

          const result = {
            tableId: table.table_id,
            tableNumber: table.table_number,
            tableCode: table.table_code,
            sessionStatus: table.session_status,
            sessionId: table.session_id,
            orderId: order?.id || null,
            orderStatus: order?.status || null,
            orderCreatedAt: order?.created_at || null,
            itemCount: order?.item_count || 0,
            orderTotal: order?.total_amount || 0,
            color: DashboardController.getTableColor(table.session_status, order?.status || null)
          };

          // console.log(`  T${result.tableNumber}: session=${result.sessionStatus}, order=${result.orderStatus} → color=${result.color}`);
          return result;
        })
      );

      // console.log('📊 Dashboard data enriched:', enrichedTables.map(t => 
      //   `T${t.tableNumber}:${t.color}(${t.orderStatus || 'none'})`
      // ).join(', '));

      res.json({
        restaurantId,
        tables: enrichedTables
      });
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  /**
   * Get order details for a specific table
   */
  static async getOrderDetails(req, res) {
    const { orderId } = req.params;

    try {
      const restaurantId = await DashboardController.resolveRestaurantId(req.user);

      if (!restaurantId) {
        return res.status(404).json({ message: 'Restaurant not found for current user' });
      }

      // Get order header
      const [order] = await con.promise().query(
        `SELECT 
          o.id, o.session_id, ts.table_id, t.table_number, o.status, o.created_at, o.total_amount
        FROM orders o
        LEFT JOIN table_sessions ts ON o.session_id = ts.session_id
        LEFT JOIN tables t ON ts.table_id = t.table_id
        WHERE o.id = ? AND t.restaurant_id = ?
        LIMIT 1`,
        [orderId, restaurantId]
      );

      if (order.length === 0) {
        return res.status(404).json({ message: 'Order not found' });
      }

      const orderData = order[0];

      // Get order line items separately (safer than GROUP_CONCAT JSON parsing)
      const [itemRows] = await con.promise().query(
        `SELECT
          oi.item_id,
          oi.item_name,
          COALESCE(oi.half_quantity, 0) AS half_quantity,
          COALESCE(oi.full_quantity, 0) AS full_quantity,
          COALESCE(oi.price, 0) AS price,
          COALESCE(m.half_price, 0) AS half_price
         FROM order_items oi
         LEFT JOIN menu m ON m.menuid = oi.item_id
         WHERE oi.order_id = ?
         ORDER BY oi.id ASC`,
        [orderId]
      );

      const items = itemRows.map((item) => ({
        itemId: item.item_id,
        name: item.item_name,
        halfQuantity: Number(item.half_quantity || 0),
        fullQuantity: Number(item.full_quantity || 0),
        quantity: Number(item.half_quantity || 0) + Number(item.full_quantity || 0),
        fullPrice: Number(item.price || 0),
        halfPrice: Number(item.half_price || 0) || Number(item.price || 0) / 2
      }));

      res.json({
        orderId: orderData.id,
        sessionId: orderData.session_id,
        tableNumber: orderData.table_number,
        status: orderData.status,
        createdAt: orderData.created_at,
        items,
        total: parseFloat(orderData.total_amount || 0)
      });
    } catch (error) {
      console.error('Error fetching order details:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  /**
   * Get all orders for a session (combined for sidebar)
   */
  static async getSessionOrders(req, res) {
    const { sessionId } = req.params;
    const email = req.user.email;

    try {
      const [userResult] = await con.promise().query(
        'SELECT restaurant_id FROM users WHERE email = ?',
        [email]
      );

      if (userResult.length === 0) {
        return res.status(404).json({ message: 'User not found' });
      }

      // Get all ACTIVE orders for this session (exclude cancelled, paid)
      const [orders] = await con.promise().query(
        `SELECT o.id, o.status, o.total_amount, o.created_at
         FROM orders o
         JOIN table_sessions ts ON o.session_id = ts.session_id
         WHERE o.session_id = ? AND ts.restaurant_id = ? AND o.status NOT IN ('cancelled', 'paid')
         ORDER BY o.created_at ASC`,
        [sessionId, userResult[0].restaurant_id]
      );

      if (orders.length === 0) {
        return res.json({ items: [], total: 0, orders: [], batches: [] });
      }

      const orderIds = orders.map(o => o.id);

      // Get all items from all orders
      const [allItems] = await con.promise().query(
        `SELECT 
          oi.order_id,
          oi.item_id,
          oi.item_name,
          COALESCE(oi.half_quantity, 0) AS half_quantity,
          COALESCE(oi.full_quantity, 0) AS full_quantity,
          COALESCE(oi.price, 0) AS price,
          m.half_price
         FROM order_items oi
         LEFT JOIN menu m ON m.menuid = oi.item_id
         WHERE oi.order_id IN (?)
         ORDER BY oi.order_id ASC, oi.id ASC`,
        [orderIds]
      );

      // Combine items with same name (legacy summary)
      const itemsMap = new Map();
      let grandTotal = 0;

      // Build batch-wise order map
      const batchesMap = new Map();
      orders.forEach((o) => {
        batchesMap.set(o.id, {
          orderId: o.id,
          status: o.status,
          total: parseFloat(o.total_amount || 0),
          createdAt: o.created_at,
          items: [],
          batchTotal: 0
        });
      });

      allItems.forEach(item => {
        const halfQty = Number(item.half_quantity || 0);
        const fullQty = Number(item.full_quantity || 0);
        const fullPrice = Number(item.price || 0);
        const halfPrice = Number(item.half_price || fullPrice / 2);

        const key = item.item_name;
        if (itemsMap.has(key)) {
          const existing = itemsMap.get(key);
          existing.halfQuantity += halfQty;
          existing.fullQuantity += fullQty;
        } else {
          itemsMap.set(key, {
            itemId: item.item_id,
            name: item.item_name,
            halfQuantity: halfQty,
            fullQuantity: fullQty,
            fullPrice: fullPrice,
            halfPrice: halfPrice
          });
        }

        grandTotal += (halfQty * halfPrice) + (fullQty * fullPrice);

        if (batchesMap.has(item.order_id)) {
          const batch = batchesMap.get(item.order_id);
          const lineTotal = (halfQty * halfPrice) + (fullQty * fullPrice);
          batch.items.push({
            itemId: item.item_id,
            name: item.item_name,
            halfQuantity: halfQty,
            fullQuantity: fullQty,
            fullPrice,
            halfPrice,
            lineTotal
          });
          batch.batchTotal += lineTotal;
        }
      });

      const combinedItems = Array.from(itemsMap.values());
      const batches = Array.from(batchesMap.values());

      res.json({
        sessionId,
        items: combinedItems,
        total: grandTotal,
        batches,
        orders: orders.map(o => ({
          orderId: o.id,
          status: o.status,
          total: parseFloat(o.total_amount || 0),
          createdAt: o.created_at
        }))
      });
    } catch (error) {
      console.error('Error fetching session orders:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  /**
   * Update quantities of an item inside an order batch
   */
  static async updateOrderItem(req, res) {
    const { orderId } = req.params;
    const { itemId, halfQuantity, fullQuantity } = req.body;
    const email = req.user.email;

    const nextHalf = Number(halfQuantity ?? 0);
    const nextFull = Number(fullQuantity ?? 0);

    if (!itemId || Number.isNaN(nextHalf) || Number.isNaN(nextFull) || nextHalf < 0 || nextFull < 0) {
      return res.status(400).json({ message: 'Invalid itemId/quantities' });
    }

    let connection;
    try {
      connection = await con.promise().getConnection();
      await connection.beginTransaction();

      const [userResult] = await connection.query(
        'SELECT restaurant_id FROM users WHERE email = ?',
        [email]
      );

      if (userResult.length === 0) {
        await connection.rollback();
        return res.status(404).json({ message: 'User not found' });
      }

      const restaurantId = userResult[0].restaurant_id;

      const [orderRows] = await connection.query(
        `SELECT o.id, o.session_id, o.status
         FROM orders o
         JOIN table_sessions ts ON o.session_id = ts.session_id
         WHERE o.id = ? AND ts.restaurant_id = ?
         LIMIT 1`,
        [orderId, restaurantId]
      );

      if (orderRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ message: 'Order not found' });
      }

      if (['preparing', 'prepared', 'ready', 'served', 'cancelled', 'paid'].includes(orderRows[0].status)) {
        await connection.rollback();
        return res.status(400).json({ message: 'Editing is not allowed in current order status' });
      }

      const [exists] = await connection.query(
        'SELECT id FROM order_items WHERE order_id = ? AND item_id = ? LIMIT 1',
        [orderId, itemId]
      );

      if (exists.length === 0) {
        await connection.rollback();
        return res.status(404).json({ message: 'Item not found in this order' });
      }

      if (nextHalf === 0 && nextFull === 0) {
        await connection.query(
          'DELETE FROM order_items WHERE order_id = ? AND item_id = ?',
          [orderId, itemId]
        );
      } else {
        await connection.query(
          'UPDATE order_items SET half_quantity = ?, full_quantity = ? WHERE order_id = ? AND item_id = ?',
          [nextHalf, nextFull, orderId, itemId]
        );
      }

      const [totals] = await connection.query(
        `SELECT
            COALESCE(SUM(COALESCE(oi.half_quantity, 0) * COALESCE(m.half_price, oi.price / 2, 0)
              + COALESCE(oi.full_quantity, 0) * COALESCE(oi.price, 0)), 0) AS total_amount,
            COALESCE(SUM(COALESCE(oi.half_quantity, 0) + COALESCE(oi.full_quantity, 0)), 0) AS item_count
         FROM order_items oi
         LEFT JOIN menu m ON m.menuid = oi.item_id
         WHERE oi.order_id = ?`,
        [orderId]
      );

      const nextTotal = Number(totals[0]?.total_amount || 0);
      const itemCount = Number(totals[0]?.item_count || 0);
      const nextStatus = itemCount > 0 ? orderRows[0].status : 'cancelled';

      await connection.query(
        'UPDATE orders SET total_amount = ?, status = ?, updated_at = NOW() WHERE id = ?',
        [nextTotal, nextStatus, orderId]
      );

      const [orderMeta] = await connection.query(
        `SELECT o.id, o.session_id, o.status, o.total_amount, o.created_at,
                ts.restaurant_id, t.table_number,
                COALESCE(SUM(COALESCE(oi.half_quantity, 0) + COALESCE(oi.full_quantity, 0)), 0) AS item_count
         FROM orders o
         JOIN table_sessions ts ON o.session_id = ts.session_id
         JOIN tables t ON ts.table_id = t.table_id
         LEFT JOIN order_items oi ON oi.order_id = o.id
         WHERE o.id = ?
         GROUP BY o.id, o.session_id, o.status, o.total_amount, o.created_at, ts.restaurant_id, t.table_number`,
        [orderId]
      );

      await connection.commit();

      if (orderMeta[0]?.restaurant_id) {
        emitOrderStatusUpdate(orderMeta[0].restaurant_id, {
          order_id: Number(orderId),
          session_id: orderMeta[0].session_id,
          table_number: orderMeta[0].table_number,
          status: orderMeta[0].status,
          total_amount: Number(orderMeta[0].total_amount || 0),
          item_count: Number(orderMeta[0].item_count || 0),
          created_at: orderMeta[0].created_at,
          action: 'edit-items'
        });
      }

      res.json({
        message: 'Order item updated',
        orderId: Number(orderId),
        itemId: Number(itemId),
        total: nextTotal,
        itemCount,
        status: nextStatus
      });
    } catch (error) {
      if (connection) await connection.rollback();
      console.error('Error updating order item:', error);
      res.status(500).json({ message: 'Internal server error' });
    } finally {
      if (connection) connection.release();
    }
  }

  /**
   * Update order status
   * Actions: accept, decline, cancel
   */
  static async updateOrderStatus(req, res) {
    const { orderId } = req.params;
    const { action } = req.body;
    const email = req.user.email;

    const validActions = ['accept', 'decline', 'cancel', 'decide-later'];
    if (!validActions.includes(action)) {
      return res.status(400).json({ message: 'Invalid action' });
    }

    let connection;
    try {
      connection = await con.promise().getConnection();
      await connection.beginTransaction();

      const [userResult] = await connection.query(
        'SELECT restaurant_id FROM users WHERE email = ?',
        [email]
      );

      if (userResult.length === 0) {
        await connection.rollback();
        return res.status(404).json({ message: 'User not found' });
      }

      const restaurantId = userResult[0].restaurant_id;

      // Get order details
      const [order] = await connection.query(
        `SELECT o.id, o.session_id, o.status
         FROM orders o
         JOIN table_sessions ts ON o.session_id = ts.session_id
         WHERE o.id = ? AND ts.restaurant_id = ?`,
        [orderId, restaurantId]
      );

      if (order.length === 0) {
        await connection.rollback();
        return res.status(404).json({ message: 'Order not found' });
      }

      const orderData = order[0];

      // Status guard rules for cancel action
      if (action === 'cancel' && ['prepared', 'ready', 'served', 'paid', 'cancelled'].includes(orderData.status)) {
        await connection.rollback();
        return res.status(400).json({ message: 'Cancel is not allowed in current order status' });
      }

      // Update order status based on action
      if (action === 'accept') {
        await connection.query(
          'UPDATE orders SET status = ? WHERE id = ?',
          ['accepted', orderId]
        );
        // Table remains orderPlaced for now (kitchen will update to preparing/prepared)
      } else if (action === 'decline') {
        await connection.query(
          'UPDATE orders SET status = ? WHERE id = ?',
          ['cancelled', orderId]
        );
        // Don't close session - keep it active for other orders
      } else if (action === 'cancel') {
        await connection.query(
          'UPDATE orders SET status = ? WHERE id = ?',
          ['cancelled', orderId]
        );
      } else if (action === 'decide-later') {
        // Keep order pending in placed state
        await connection.query(
          'UPDATE orders SET status = ? WHERE id = ?',
          ['placed', orderId]
        );
      }

      await connection.commit();

      const nextStatus = action === 'accept'
        ? 'accepted'
        : action === 'decide-later'
          ? 'placed'
          : 'cancelled';

      // Get full order details for socket emission
      const [orderDetails] = await connection.query(
        `SELECT o.id, o.session_id, o.status, o.total_amount, o.created_at,
                ts.restaurant_id, t.table_number,
                COALESCE(SUM(COALESCE(oi.half_quantity, 0) + COALESCE(oi.full_quantity, 0)), 0) AS item_count
         FROM orders o
         JOIN table_sessions ts ON o.session_id = ts.session_id
         JOIN tables t ON ts.table_id = t.table_id
         LEFT JOIN order_items oi ON oi.order_id = o.id
         WHERE o.id = ?
         GROUP BY o.id, o.session_id, o.status, o.total_amount, o.created_at, ts.restaurant_id, t.table_number`,
        [orderId]
      );

      // If declined, get latest active (non-cancelled) order for the session
      let statusToEmit = nextStatus;
      if (action === 'decline' && orderDetails[0]) {
        const [latestActiveOrder] = await connection.query(
          `SELECT status FROM orders 
           WHERE session_id = ? AND status NOT IN ('cancelled', 'paid')
           ORDER BY created_at DESC 
           LIMIT 1`,
          [orderData.session_id]
        );
        statusToEmit = latestActiveOrder.length > 0 ? latestActiveOrder[0].status : 'placed';
      }

      // Emit status update to dashboard with complete order data
      if (orderDetails[0]?.restaurant_id) {
        emitOrderStatusUpdate(orderDetails[0].restaurant_id, {
          order_id: Number(orderId),
          session_id: orderDetails[0].session_id,
          table_number: orderDetails[0].table_number,
          status: statusToEmit,
          total_amount: Number(orderDetails[0].total_amount || 0),
          item_count: Number(orderDetails[0].item_count || 0),
          created_at: orderDetails[0].created_at,
          action
        });

        // Don't emit session close on decline - session stays active for other orders
      }

      res.json({
        message: `Order ${action}ed successfully`,
        orderId,
        action
      });
    } catch (error) {
      if (connection) await connection.rollback();
      console.error('Error updating order status:', error);
      res.status(500).json({ message: 'Internal server error' });
    } finally {
      if (connection) connection.release();
    }
  }

  /**
   * Close table session (after bill printed/sent)
   */
  static async closeTableSession(req, res) {
    const { sessionId } = req.params;
    const email = req.user.email;

    let connection;
    try {
      connection = await con.promise().getConnection();
      await connection.beginTransaction();

      const [userResult] = await connection.query(
        'SELECT restaurant_id FROM users WHERE email = ?',
        [email]
      );

      if (userResult.length === 0) {
        await connection.rollback();
        return res.status(404).json({ message: 'User not found' });
      }

      // Update all orders in this session to paid
      await connection.query(
        'UPDATE orders SET status = ? WHERE session_id = ? AND status != ?',
        ['paid', sessionId, 'cancelled']
      );

      // Clear any pending cart rows for this session
      await connection.query(
        'DELETE FROM cart_items WHERE session_id = ?',
        [sessionId]
      );

      // Close the session
      await connection.query(
        'UPDATE table_sessions SET status = ? WHERE session_id = ?',
        ['closed', sessionId]
      );

      const [sessionMeta] = await connection.query(
        `SELECT ts.restaurant_id, t.table_number
         FROM table_sessions ts
         JOIN tables t ON ts.table_id = t.table_id
         WHERE ts.session_id = ?`,
        [sessionId]
      );

      await connection.commit();

      if (sessionMeta[0]?.restaurant_id) {
        emitSessionStatusUpdate(sessionMeta[0].restaurant_id, {
          session_id: sessionId,
          table_number: sessionMeta[0].table_number,
          status: 'closed'
        });
      }

      res.json({
        message: 'Table session closed successfully',
        sessionId
      });
    } catch (error) {
      if (connection) await connection.rollback();
      console.error('Error closing table session:', error);
      res.status(500).json({ message: 'Internal server error' });
    } finally {
      if (connection) connection.release();
    }
  }

  /**
   * Free table immediately (set session to expired)
   */
  static async freeTableSession(req, res) {
    const { sessionId } = req.params;
    const email = req.user.email;

    let connection;
    try {
      connection = await con.promise().getConnection();
      await connection.beginTransaction();

      const [userResult] = await connection.query(
        'SELECT restaurant_id FROM users WHERE email = ?',
        [email]
      );

      if (userResult.length === 0) {
        await connection.rollback();
        return res.status(404).json({ message: 'User not found' });
      }

      const restaurantId = userResult[0].restaurant_id;

      const [sessionMeta] = await connection.query(
        `SELECT ts.session_id, ts.restaurant_id, t.table_number
         FROM table_sessions ts
         JOIN tables t ON ts.table_id = t.table_id
         WHERE ts.session_id = ? AND ts.restaurant_id = ?
         LIMIT 1`,
        [sessionId, restaurantId]
      );

      if (sessionMeta.length === 0) {
        await connection.rollback();
        return res.status(404).json({ message: 'Session not found' });
      }

      await connection.query(
        `UPDATE orders
         SET status = 'cancelled', updated_at = NOW()
         WHERE session_id = ? AND status IN ('placed', 'accepted', 'preparing', 'ready', 'served')`,
        [sessionId]
      );

      await connection.query(
        `UPDATE table_sessions
         SET status = 'expired', closed_at = NOW(), last_activity_at = NOW()
         WHERE session_id = ?`,
        [sessionId]
      );

      await connection.commit();

      emitSessionStatusUpdate(restaurantId, {
        session_id: sessionId,
        table_number: sessionMeta[0].table_number,
        status: 'expired'
      });

      res.json({
        message: 'Table freed successfully',
        sessionId
      });
    } catch (error) {
      if (connection) await connection.rollback();
      console.error('Error freeing table session:', error);
      res.status(500).json({ message: 'Internal server error' });
    } finally {
      if (connection) connection.release();
    }
  }

  /**
   * Simulate kitchen status update (for testing)
   */
  static async updateKitchenStatus(req, res) {
    const { orderId } = req.params;
    const { status } = req.body;
    const email = req.user.email;

    const validStatuses = ['preparing', 'ready', 'served'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    try {
      const [userResult] = await con.promise().query(
        'SELECT restaurant_id FROM users WHERE email = ?',
        [email]
      );

      if (userResult.length === 0) {
        return res.status(404).json({ message: 'User not found' });
      }

      await con.promise().query(
        `UPDATE orders o
         JOIN table_sessions ts ON o.session_id = ts.session_id
         SET o.status = ?
         WHERE o.id = ? AND ts.restaurant_id = ?`,
        [status, orderId, userResult[0].restaurant_id]
      );

      const [orderMeta] = await con.promise().query(
        `SELECT o.id, o.session_id, o.status, o.total_amount, o.created_at,
                ts.restaurant_id, t.table_number,
                COALESCE(SUM(COALESCE(oi.half_quantity, 0) + COALESCE(oi.full_quantity, 0)), 0) AS item_count
         FROM orders o
         JOIN table_sessions ts ON o.session_id = ts.session_id
         JOIN tables t ON ts.table_id = t.table_id
         LEFT JOIN order_items oi ON oi.order_id = o.id
         WHERE o.id = ?
         GROUP BY o.id, o.session_id, o.status, o.total_amount, o.created_at, ts.restaurant_id, t.table_number`,
        [orderId]
      );

      if (orderMeta[0]?.restaurant_id) {
        emitOrderStatusUpdate(orderMeta[0].restaurant_id, {
          order_id: Number(orderId),
          session_id: orderMeta[0].session_id,
          table_number: orderMeta[0].table_number,
          status,
          total_amount: Number(orderMeta[0].total_amount || 0),
          item_count: Number(orderMeta[0].item_count || 0),
          created_at: orderMeta[0].created_at
        });
      }

      res.json({
        message: 'Kitchen status updated',
        orderId,
        status
      });
    } catch (error) {
      console.error('Error updating kitchen status:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  /**
   * Helper: Determine table color based on session and order status
   */
  static getTableColor(sessionStatus, orderStatus) {
    // If session is active, customer is viewing menu/ordering
    if (sessionStatus === 'active' && !orderStatus) {
      return 'orange'; // Viewing menu, no order yet
    }

    if (sessionStatus === 'active') {
      if (orderStatus === 'placed') return 'red';
      if (orderStatus === 'accepted') return 'blue';
      if (orderStatus === 'preparing') return 'yellow';
      if (orderStatus === 'prepared' || orderStatus === 'ready' || orderStatus === 'served') return 'green';
    }

    // Session is orderPlaced → check order status to determine color
    if (sessionStatus === 'orderPlaced' && orderStatus) {
      if (orderStatus === 'placed') return 'red';
      if (orderStatus === 'accepted') return 'blue';
      if (orderStatus === 'preparing') return 'yellow';
      if (orderStatus === 'prepared' || orderStatus === 'ready' || orderStatus === 'served') return 'green';
      if (orderStatus === 'paid' || orderStatus === 'cancelled') return 'white';
    }

    // Fallback: check order status directly for any other cases
    if (orderStatus) {
      if (orderStatus === 'placed') return 'red';
      if (orderStatus === 'accepted') return 'blue';
      if (orderStatus === 'preparing') return 'yellow';
      if (orderStatus === 'prepared' || orderStatus === 'ready' || orderStatus === 'served') return 'green';
    }

    // closed, expired, or null: table is available
    return 'white';
  }
}

module.exports = DashboardController;
