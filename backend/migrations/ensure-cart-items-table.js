const mysql = require('mysql2');
require('dotenv').config();

const connection = mysql.createConnection({
    host: process.env.HOST,
    user: process.env.DB_USER,
    password: process.env.PASSWORD,
    database: process.env.DATABASE
});

const ensureCartItemsTable = () => {
    console.log('🔍 Checking cart_items table...');

    // First check if table exists
    const checkTableSql = `SHOW TABLES LIKE 'cart_items'`;

    connection.query(checkTableSql, (checkErr, results) => {
        if (checkErr) {
            console.error('❌ Error checking table:', checkErr);
            connection.end();
            process.exit(1);
        }

        if (results.length === 0) {
            // Table doesn't exist, create it
            console.log('📝 Creating cart_items table...');
            createCartItemsTable();
        } else {
            // Table exists, check columns
            console.log('✅ cart_items table exists, checking columns...');
            checkAndAddColumns();
        }
    });
};

const createCartItemsTable = () => {
    const sql = `CREATE TABLE IF NOT EXISTS cart_items (
        cart_item_id INT AUTO_INCREMENT PRIMARY KEY,
        session_id VARCHAR(64) NOT NULL,
        item_id INT NOT NULL,
        half_quantity INT NOT NULL DEFAULT 0,
        full_quantity INT NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (session_id) REFERENCES table_sessions(session_id) ON DELETE CASCADE,
        INDEX idx_session_id (session_id),
        UNIQUE KEY unique_session_item (session_id, item_id)
    )`;

    connection.query(sql, (error, results) => {
        if (error) {
            console.error('❌ Error creating cart_items table:', error);
            connection.end();
            process.exit(1);
        }
        console.log('✅ cart_items table created successfully!');
        connection.end();
    });
};

const checkAndAddColumns = () => {
    const descSql = `DESCRIBE cart_items`;

    connection.query(descSql, (err, columns) => {
        if (err) {
            console.error('❌ Error describing table:', err);
            connection.end();
            process.exit(1);
        }

        const columnNames = columns.map(col => col.Field);
        console.log('📋 Existing columns:', columnNames);

        // Check if item_id column exists
        if (!columnNames.includes('item_id')) {
            if (columnNames.includes('menuid')) {
                console.log('⚠️  Table has menuid instead of item_id, will rename...');
                renameMenuidToItemId();
            } else {
                console.log('⚠️  No menuid or item_id column found, adding item_id...');
                addItemIdColumn();
            }
            return;
        }

        // Check if half_quantity and full_quantity columns exist
        if (!columnNames.includes('half_quantity') || !columnNames.includes('full_quantity')) {
            console.log('⚠️  Adding missing half/full quantity columns...');
            addHalfFullQuantityColumns();
            return;
        }

        console.log('✅ All required columns exist!');
        connection.end();
    });
};

const renameMenuidToItemId = () => {
    const sql = `ALTER TABLE cart_items CHANGE COLUMN menuid item_id INT NOT NULL`;

    connection.query(sql, (error) => {
        if (error) {
            console.error('❌ Error renaming column:', error);
            connection.end();
            process.exit(1);
        }
        console.log('✅ Renamed menuid to item_id');
        checkAndAddColumns(); // Check again for other columns
    });
};

const addItemIdColumn = () => {
    const sql = `ALTER TABLE cart_items ADD COLUMN item_id INT NOT NULL AFTER session_id`;

    connection.query(sql, (error) => {
        if (error) {
            console.error('❌ Error adding item_id column:', error);
            connection.end();
            process.exit(1);
        }
        console.log('✅ Added item_id column');
        checkAndAddColumns(); // Check again
    });
};

const addHalfFullQuantityColumns = () => {
    const sql = `
        ALTER TABLE cart_items
        ADD COLUMN IF NOT EXISTS half_quantity INT NOT NULL DEFAULT 0 AFTER item_id,
        ADD COLUMN IF NOT EXISTS full_quantity INT NOT NULL DEFAULT 0 AFTER half_quantity
    `;

    connection.query(sql, (error) => {
        if (error) {
            console.error('❌ Error adding half/full quantity columns:', error);
            connection.end();
            process.exit(1);
        } else {
            console.log('✅ Added half/full quantity columns');
        }
        connection.end();
    });
};

connection.connect((error) => {
    if (error) {
        console.error('❌ Database connection error:', error);
        process.exit(1);
    }
    console.log('✅ Connected to database');
    ensureCartItemsTable();
});
