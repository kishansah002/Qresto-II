const con = require('../config/database');

/**
 * Session Expiry Service
 * Background job to expire inactive 'active' sessions
 * Runs every 1 minute to check for stale sessions
 */
class SessionExpiryService {
    /**
     * Check and expire stale active sessions
     * Rules:
     * - Only expire sessions with status = 'active'
     * - Expire if: current_time - last_activity_at > 10 minutes (600 seconds)
     * - Set: status = 'expire', table_session_id = null, session_start_time = null, last_activity_time = null
     */
    static async expireStaleActiveSessions() {
        return new Promise((resolve, reject) => {
            const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000); // 10 minutes ago

            const sql = `
                UPDATE table_sessions
                SET 
                    status = 'expired',
                    closed_at = NOW()
                WHERE 
                    status = 'active' 
                    AND last_activity_at IS NOT NULL
                    AND last_activity_at < ?
            `;

            con.query(sql, [tenMinutesAgo], (err, result) => {
                if (err) {
                    console.error('❌ Error expiring stale sessions:', err);
                    reject(err);
                    return;
                }

                if (result.affectedRows > 0) {
                    console.log(`✅ Expired ${result.affectedRows} stale active session(s)`);
                }
                resolve({
                    expiredCount: result.affectedRows,
                    timestamp: new Date()
                });
            });
        });
    }

    /**
     * Start the expiry checker cron job
     * Runs every 1 minute
     */
    static startExpiryCheckerJob() {
        console.log('🕐 Starting session expiry checker job (runs every 1 minute)...');

        // Run immediately on startup
        SessionExpiryService.expireStaleActiveSessions()
            .catch(err => console.error('Initial expiry check failed:', err));

        // Schedule to run every 1 minute (60000 milliseconds)
        setInterval(async () => {
            try {
                await SessionExpiryService.expireStaleActiveSessions();
            } catch (error) {
                console.error('Expiry checker error:', error);
            }
        }, 60 * 1000); // 1 minute

        console.log('✅ Session expiry checker job started');
    }

    /**
     * Get statistics on expired sessions
     */
    static async getExpiryStats() {
        return new Promise((resolve, reject) => {
            const sql = `
                SELECT 
                    COUNT(*) as total_expired,
                    MIN(closed_at) as oldest_expiry,
                    MAX(closed_at) as latest_expiry
                FROM table_sessions
                WHERE status = 'expire'
            `;

            con.query(sql, (err, results) => {
                if (err) {
                    reject(err);
                    return;
                }

                resolve(results[0] || {
                    total_expired: 0,
                    oldest_expiry: null,
                    latest_expiry: null
                });
            });
        });
    }
}

module.exports = SessionExpiryService;
