const mysql = require('mysql2');
require('dotenv').config();
console.log('HOST:', process.env.HOST);
console.log('USERNAME:', process.env.DB_USER);
console.log('PASSWORD:', process.env.PASSWORD);
console.log('DATABASE:', process.env.DATABASE);

const con = mysql.createConnection({
    host: process.env.HOST,
    user: process.env.DB_USER,
    password: process.env.PASSWORD,
    database: process.env.DATABASE
});

module.exports = con;