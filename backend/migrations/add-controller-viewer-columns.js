const mysql = require('mysql2');
require('dotenv').config();

const connection = mysql.createConnection({
    host: process.env.HOST,
    user: process.env.DB_USER,
    password: process.env.PASSWORD,
    database: process.env.DATABASE
});

const updateTableSessions = () => {
    const sql = `
        ALTER TABLE table_sessions
        ADD COLUMN access_code VARCHAR(6) AFTER status,
        ADD COLUMN controller_token VARCHAR(64) AFTER access_code,
        ADD INDEX idx_access_code (table_id, access_code),
        ADD INDEX idx_controller_token (session_id, controller_token);
    `;

    connection.query(sql, (error, results) => {
        if (error) {
            if (error.code === 'ER_DUP_FIELDNAME') {
                console.log('✅ Columns already exist in table_sessions');
                connection.end();
                process.exit(0);
            } else {
                console.error('❌ Error updating table_sessions:', error);
                connection.end();
                process.exit(1);
            }
        }
        console.log('✅ Table sessions updated successfully with access_code and controller_token!');
        connection.end();
        process.exit(0);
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
        console.log('✅ Cart items table created successfully!');
        updateTableSessions();
    });
};

connection.connect((error) => {
    if (error) {
        console.error('❌ Database connection error:', error);
        process.exit(1);
    }
    console.log('✅ Connected to database');
    createCartItemsTable();
});
