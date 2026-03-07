/**
 * Migration: Create table_sessions table
 * 
 * Tracks the session and status of each table at the restaurant
 */

const con = require('../config/database');

const createTableSessionsTable = async () => {
  const createTableSQL = `
    CREATE TABLE IF NOT EXISTS table_sessions (
      id INT PRIMARY KEY AUTO_INCREMENT,
      restaurant_id INT NOT NULL,
      table_number INT NOT NULL,
      session_id VARCHAR(255) UNIQUE NOT NULL,
      status ENUM('active', 'expired', 'closed', 'orderPlaced') DEFAULT 'active',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_restaurant_id (restaurant_id),
      KEY idx_table_number (table_number),
      KEY idx_status (status),
      UNIQUE KEY unique_restaurant_table (restaurant_id, table_number)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `;

  try {
    await con.promise().query(createTableSQL);
    console.log('✅ table_sessions table created successfully');
  } catch (error) {
    if (error.code === 'ER_TABLE_EXISTS_ERROR') {
      console.log('⚠️ table_sessions table already exists');
    } else {
      console.error('❌ Error creating table_sessions table:', error);
      throw error;
    }
  }
};

module.exports = createTableSessionsTable;
