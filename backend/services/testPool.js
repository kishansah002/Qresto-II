const pool = require('../connection');

async function test() {
  try {
    const [rows] = await pool.query('SELECT NOW() AS now');
    console.log(rows);
  } catch (err) {
    console.error(err);
  }
}

test();
