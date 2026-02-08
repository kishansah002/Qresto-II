const con = require('../connection');

async function updateSubscriptionStatuses() {
    try {
        console.log('🔄 Starting optimized subscription status update');

        const today = new Date().toISOString().split('T')[0]; // Format as YYYY-MM-DD

        // Update subscriptions that have expired
        const [result1] = await con.promise().query(`
            UPDATE subscriptions 
            SET status = 'expired' 
            WHERE end_date <= ? AND status = 'active'
        `, [today]);
        console.log(`✅ Deactivated expired subscriptions: ${result1.affectedRows}`);

        // Unpublish categories for users with expired subscriptions
        const [result2] = await con.promise().query(`
            UPDATE category 
            SET show_category = 0 
            WHERE email IN (
                SELECT u.email FROM users u 
                INNER JOIN subscriptions s ON u.restaurant_id = s.restaurant_id 
                WHERE s.status = 'expired'
            )
        `);
        console.log(`🚫 Unpublished categories for inactive users: ${result2.affectedRows}`);

        console.log('✅ Optimized subscription status update completed');
    } catch (err) {
        console.error('🔥 Error during optimized subscription status update:', err.message);
    }
}

updateSubscriptionStatuses();
