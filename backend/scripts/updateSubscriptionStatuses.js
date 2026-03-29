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

        console.log('✅ Optimized subscription status update completed');
    } catch (err) {
        console.error('🔥 Error during optimized subscription status update:', err.message);
    }
}

updateSubscriptionStatuses();
