const con = require('../config/database');
const { getAnalyticsDateRange } = require('../utils/analyticsDateRange');

class AnalyticsController {
  static orderItemsColumnsCache = null;

  static async resolveRestaurantId(reqUser) {
    if (reqUser?.restaurantId) {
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

  static async getOrderItemsColumns() {
    if (AnalyticsController.orderItemsColumnsCache) {
      return AnalyticsController.orderItemsColumnsCache;
    }

    const [columns] = await con.promise().query(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'order_items'`,
      [process.env.DATABASE]
    );

    const names = new Set(columns.map((c) => c.COLUMN_NAME));
    AnalyticsController.orderItemsColumnsCache = names;
    return names;
  }

  static async buildTopItemsExpressions() {
    const columns = await AnalyticsController.getOrderItemsColumns();

    const quantityParts = [];
    if (columns.has('quantity')) quantityParts.push('COALESCE(oi.quantity, 0)');
    if (columns.has('half_quantity')) quantityParts.push('COALESCE(oi.half_quantity, 0)');
    if (columns.has('full_quantity')) quantityParts.push('COALESCE(oi.full_quantity, 0)');

    const quantityExpr = quantityParts.length > 0 ? quantityParts.join(' + ') : '0';
    const itemNameExpr = columns.has('item_name')
      ? `COALESCE(NULLIF(TRIM(MAX(oi.item_name)), ''), CONCAT('Item #', oi.item_id))`
      : `CONCAT('Item #', oi.item_id)`;

    return { quantityExpr, itemNameExpr };
  }

  static parseRange(query) {
    return getAnalyticsDateRange({
      filter: query.filter,
      from: query.from,
      to: query.to
    });
  }

  static async getSummary(req, res) {
    try {
      const restaurantId = await AnalyticsController.resolveRestaurantId(req.user);
      if (!restaurantId) {
        return res.status(404).json({ message: 'Restaurant not found for current user' });
      }

      const { filter, startDate, endDate } = AnalyticsController.parseRange(req.query);

      const [rows] = await con.promise().query(
        `SELECT
           COALESCE(SUM(o.total_amount), 0) AS totalRevenue,
           COUNT(*) AS totalOrders,
           COALESCE(AVG(o.total_amount), 0) AS avgOrderValue
         FROM orders o
         JOIN table_sessions ts ON ts.session_id = o.session_id
         WHERE ts.restaurant_id = ?
           AND o.created_at BETWEEN ? AND ?
           AND o.status NOT IN ('cancelled', 'declined')`,
        [restaurantId, startDate, endDate]
      );

      const summary = rows[0] || {};

      return res.json({
        filter,
        startDate,
        endDate,
        totalRevenue: Number(summary.totalRevenue || 0),
        totalOrders: Number(summary.totalOrders || 0),
        avgOrderValue: Number(summary.avgOrderValue || 0)
      });
    } catch (error) {
      if (error.message?.startsWith('INVALID_')) {
        return res.status(400).json({ message: 'Invalid date filter or date range' });
      }

      console.error('Error fetching analytics summary:', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async getOrdersPerDay(req, res) {
    try {
      const restaurantId = await AnalyticsController.resolveRestaurantId(req.user);
      if (!restaurantId) {
        return res.status(404).json({ message: 'Restaurant not found for current user' });
      }

      const { filter, startDate, endDate } = AnalyticsController.parseRange(req.query);

      const [rows] = await con.promise().query(
        `SELECT
           DATE_FORMAT(o.created_at, '%Y-%m-%d') AS orderDate,
           COUNT(*) AS totalOrders,
           COALESCE(SUM(o.total_amount), 0) AS totalRevenue
         FROM orders o
         JOIN table_sessions ts ON ts.session_id = o.session_id
         WHERE ts.restaurant_id = ?
           AND o.created_at BETWEEN ? AND ?
           AND o.status NOT IN ('cancelled', 'declined')
         GROUP BY DATE_FORMAT(o.created_at, '%Y-%m-%d')
         ORDER BY orderDate ASC`,
        [restaurantId, startDate, endDate]
      );

      return res.json({
        filter,
        startDate,
        endDate,
        points: rows.map((row) => ({
          date: String(row.orderDate),
          totalOrders: Number(row.totalOrders || 0),
          totalRevenue: Number(row.totalRevenue || 0)
        }))
      });
    } catch (error) {
      if (error.message?.startsWith('INVALID_')) {
        return res.status(400).json({ message: 'Invalid date filter or date range' });
      }

      console.error('Error fetching orders per day analytics:', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async getTopSellingItems(req, res) {
    try {
      const restaurantId = await AnalyticsController.resolveRestaurantId(req.user);
      if (!restaurantId) {
        return res.status(404).json({ message: 'Restaurant not found for current user' });
      }

      const { filter, startDate, endDate } = AnalyticsController.parseRange(req.query);
      const { quantityExpr, itemNameExpr } = await AnalyticsController.buildTopItemsExpressions();

      const [rows] = await con.promise().query(
        `SELECT
           oi.item_id AS itemId,
           ${itemNameExpr} AS itemName,
           SUM(${quantityExpr}) AS totalQuantity
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         JOIN table_sessions ts ON ts.session_id = o.session_id
         WHERE ts.restaurant_id = ?
           AND o.created_at BETWEEN ? AND ?
           AND o.status NOT IN ('cancelled', 'declined')
         GROUP BY oi.item_id
         ORDER BY totalQuantity DESC
         LIMIT 5`,
        [restaurantId, startDate, endDate]
      );

      return res.json({
        filter,
        startDate,
        endDate,
        items: rows.map((row) => ({
          itemId: Number(row.itemId),
          itemName: row.itemName,
          totalQuantity: Number(row.totalQuantity || 0)
        }))
      });
    } catch (error) {
      if (error.message?.startsWith('INVALID_')) {
        return res.status(400).json({ message: 'Invalid date filter or date range' });
      }

      console.error('Error fetching top selling items analytics:', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async getItemsByDate(req, res) {
    try {
      const restaurantId = await AnalyticsController.resolveRestaurantId(req.user);
      if (!restaurantId) {
        return res.status(404).json({ message: 'Restaurant not found for current user' });
      }

      const { date } = req.query;
      const normalizedDate = String(date || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedDate)) {
        return res.status(400).json({ message: 'Valid date (YYYY-MM-DD) is required' });
      }

      const { quantityExpr, itemNameExpr } = await AnalyticsController.buildTopItemsExpressions();

      const [rows] = await con.promise().query(
        `SELECT
           oi.item_id AS itemId,
           ${itemNameExpr} AS itemName,
           SUM(${quantityExpr}) AS totalQuantity
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         JOIN table_sessions ts ON ts.session_id = o.session_id
         WHERE ts.restaurant_id = ?
           AND DATE_FORMAT(o.created_at, '%Y-%m-%d') = ?
           AND o.status NOT IN ('cancelled', 'declined')
         GROUP BY oi.item_id, TRIM(COALESCE(oi.item_name, ''))
         ORDER BY totalQuantity DESC, itemName ASC`,
        [restaurantId, normalizedDate]
      );

      return res.json({
        date: normalizedDate,
        totalQuantity: rows.reduce((sum, row) => sum + Number(row.totalQuantity || 0), 0),
        items: rows.map((row) => ({
          itemId: Number(row.itemId),
          itemName: row.itemName,
          totalQuantity: Number(row.totalQuantity || 0)
        }))
      });
    } catch (error) {
      console.error('Error fetching items by date analytics:', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }
}

module.exports = AnalyticsController;
