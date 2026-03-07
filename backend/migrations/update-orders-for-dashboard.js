/**
 * Migration: Update orders table with dashboard fields
 * 
 * Adds fields needed for dashboard order management
 */

const con = require('../config/database');

const updateOrdersTable = async () => {
  try {
    // Check if table_number column exists
    const [columns] = await con.promise().query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
       WHERE TABLE_NAME='orders' AND COLUMN_NAME='table_number'`
    );

    if (columns.length === 0) {
      await con.promise().query(`
        ALTER TABLE orders 
        ADD COLUMN table_number INT AFTER session_id,
        ADD COLUMN status ENUM('placed', 'accepted', 'cancelled', 'preparing', 'prepared', 'paid') DEFAULT 'placed' AFTER table_number,
        ADD KEY idx_table_number (table_number),
        ADD KEY idx_status (status)
      `);
      console.log('✅ orders table updated with dashboard fields');
    } else {
      console.log('⚠️ table_number column already exists in orders table');
    }
  } catch (error) {
    if (error.code === 'ER_DUP_FIELDNAME') {
      console.log('⚠️ Column already exists, skipping');
    } else {
      console.error('❌ Error updating orders table:', error);
      throw error;
    }
  }
};

module.exports = updateOrdersTable;
