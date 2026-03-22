/**
 * Migration: Add GST and tax fields to orders table
 * 
 * Adds fields for tax calculation and final amount tracking
 */

const con = require('../config/database');

const addTaxFieldsToOrders = async () => {
  try {
    // Check if tax column exists
    const [columns] = await con.promise().query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
       WHERE TABLE_NAME='orders' AND COLUMN_NAME='tax'`
    );

    if (columns.length === 0) {
      await con.promise().query(`
        ALTER TABLE orders 
        ADD COLUMN tax DECIMAL(10, 2) DEFAULT 0 AFTER total_amount,
        ADD COLUMN final_amount DECIMAL(10, 2) DEFAULT 0 AFTER tax
      `);
      console.log('✅ tax and final_amount columns added to orders table');
    } else {
      console.log('⚠️ tax column already exists in orders table');
    }
  } catch (error) {
    if (error.code === 'ER_DUP_FIELDNAME') {
      console.log('⚠️ Column already exists, skipping');
    } else {
      console.error('❌ Error adding tax fields to orders table:', error);
      throw error;
    }
  }
};

module.exports = addTaxFieldsToOrders;
