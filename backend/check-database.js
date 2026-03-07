const con = require('./config/database');

async function checkDatabase() {
    try {
        console.log('\n=== Checking Table Sessions ===');
        const [sessions] = await con.promise().query(
            `SELECT session_id, table_id, status, started_at, last_activity_at 
             FROM table_sessions 
             ORDER BY started_at DESC 
             LIMIT 10`
        );
        console.table(sessions);

        console.log('\n=== Checking Orders ===');
        const [orders] = await con.promise().query(
            `SELECT o.id, o.session_id, o.status, o.total_amount, o.created_at,
                    t.table_number
             FROM orders o
             LEFT JOIN table_sessions ts ON o.session_id = ts.session_id
             LEFT JOIN tables t ON ts.table_id = t.table_id
             ORDER BY o.created_at DESC
             LIMIT 10`
        );
        console.table(orders);

        console.log('\n=== Active Sessions with Orders ===');
        const [active] = await con.promise().query(
            `SELECT ts.session_id, ts.status as session_status, t.table_number,
                    o.id as order_id, o.status as order_status, o.total_amount
             FROM table_sessions ts
             JOIN tables t ON ts.table_id = t.table_id
             LEFT JOIN orders o ON o.session_id = ts.session_id AND o.status NOT IN ('cancelled', 'paid')
             WHERE ts.status IN ('active', 'orderPlaced')
             ORDER BY ts.started_at DESC`
        );
        console.table(active);

        process.exit(0);
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

checkDatabase();
