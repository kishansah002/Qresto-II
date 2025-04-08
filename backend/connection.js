const mysql = require('mysql2');

const con = mysql.createConnection({
    host: "localhost",
    user: "qrestoUser",
    password: "Qrestosql@02",
    database: "qrestodatabase"
});

module.exports = con;