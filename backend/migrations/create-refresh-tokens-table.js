const mysql = require('mysql2');
require('dotenv').config();

const connection = mysql.createConnection({
    host: process.env.HOST,
    user: process.env.DB_USER,
    password: process.env.PASSWORD,
    database: process.env.DATABASE
});

const createRefreshTokensTable = () => {
    const sql = `CREATE TABLE IF NOT EXISTS refresh_tokens (
        id INT AUTO_INCREMENT PRIMARY KEY,
        restaurant_id INT NOT NULL,
        token_hash VARCHAR(255) NOT NULL,
        expires_at DATETIME NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_refresh_token_restaurant FOREIGN KEY (restaurant_id) REFERENCES users(restaurant_id) ON DELETE CASCADE,
        CONSTRAINT uq_one_refresh_token_per_restaurant UNIQUE (restaurant_id)
    )`;

    connection.query(sql, (error, results) => {
        if (error) {
            console.error('❌ Error creating refresh_tokens table:', error);
            connection.end();
            process.exit(1);
        }
        console.log('✅ Refresh tokens table created successfully!');
        connection.end();
        process.exit(0);
    });
};

connection.connect((error) => {
    if (error) {
        console.error('❌ Database connection error:', error);
        process.exit(1);
    }
    console.log('✅ Connected to database');
    createRefreshTokensTable();
});
