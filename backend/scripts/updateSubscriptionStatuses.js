const con = require('../connection');

async function updateSubscriptionStatuses() {
    try {
        console.log('🔄 Starting optimized subscription status update');

        const today = new Date().toISOString().split('T')[0]; // Format as YYYY-MM-DD

        // Update users whose subscriptions have expired
        const [result1] = await con.promise().query(`
            UPDATE users 
            SET active_status = 0 
            WHERE enddate <= ? AND active_status = 1
        `, [today]);
        console.log(`✅ Deactivated expired subscriptions: ${result1.affectedRows}`);

        // Unpublish categories for users with inactive subscriptions
        const [result2] = await con.promise().query(`
            UPDATE category 
            SET show_category = 0 
            WHERE email IN (
                SELECT email FROM users WHERE active_status = 0
            )
        `);
        console.log(`🚫 Unpublished categories for inactive users: ${result2.affectedRows}`);

        console.log('✅ Optimized subscription status update completed');
    } catch (err) {
        console.error('🔥 Error during optimized subscription status update:', err.message);
    }
}

updateSubscriptionStatuses();
