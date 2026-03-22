/**
 * Migration: Add GST fields to users table
 * 
 * Adds GST type and GST number fields for restaurant profile
 */

const con = require('../config/database');

const addGSTFieldsToUsers = async () => {
  try {
    // Check if gst_type column exists
    const [columns] = await con.promise().query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
       WHERE TABLE_NAME='users' AND COLUMN_NAME='gst_type'`
    );

    if (columns.length === 0) {
      await con.promise().query(`
        ALTER TABLE users 
        ADD COLUMN gst_type VARCHAR(50) DEFAULT 'none' AFTER address,
        ADD COLUMN gst_number VARCHAR(15) DEFAULT '' AFTER gst_type
      `);
      console.log('✅ gst_type and gst_number columns added to users table');
    } else {
      console.log('⚠️ gst_type column already exists in users table');
    }
  } catch (error) {
    if (error.code === 'ER_DUP_FIELDNAME') {
      console.log('⚠️ Column already exists, skipping');
    } else {
      console.error('❌ Error adding GST fields to users table:', error);
      throw error;
    }
  }
};

module.exports = addGSTFieldsToUsers;
