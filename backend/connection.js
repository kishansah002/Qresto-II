const mysql = require('mysql2');
require('dotenv').config();

// console.log('HOST:', process.env.HOST);
// console.log('USERNAME:', process.env.DB_USER);
// console.log('PASSWORD:', process.env.PASSWORD);
// console.log('DATABASE:', process.env.DATABASE);

// Create a MySQL connection pool
const pool = mysql.createPool({
    host: process.env.HOST,
    user: process.env.DB_USER,
    password: process.env.PASSWORD,
    database: process.env.DATABASE,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

module.exports = pool;
