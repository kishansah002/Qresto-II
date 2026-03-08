const con = require('../config/database');
const { emitSessionStatusUpdate } = require('../config/socket');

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
        const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000); // 10 minutes ago
        const connection = await con.promise().getConnection();

        try {
            await connection.beginTransaction();

            const [staleSessions] = await connection.query(
                `SELECT ts.session_id, ts.restaurant_id, t.table_number
                 FROM table_sessions ts
                 JOIN tables t ON t.table_id = ts.table_id
                 WHERE ts.status = 'active'
                   AND ts.last_activity_at IS NOT NULL
                   AND ts.last_activity_at < ?`,
                [tenMinutesAgo]
            );

            if (staleSessions.length === 0) {
                await connection.commit();
                return {
                    expiredCount: 0,
                    timestamp: new Date()
                };
            }

            const staleSessionIds = staleSessions.map((s) => s.session_id);

            await connection.query(
                `UPDATE table_sessions
                 SET status = 'expired', closed_at = NOW()
                 WHERE session_id IN (?) AND status = 'active'`,
                [staleSessionIds]
            );

            await connection.commit();

            for (const session of staleSessions) {
                emitSessionStatusUpdate(session.restaurant_id, {
                    session_id: session.session_id,
                    table_number: session.table_number,
                    status: 'expired'
                });
            }

            console.log(`✅ Expired ${staleSessions.length} stale active session(s)`);
            return {
                expiredCount: staleSessions.length,
                timestamp: new Date()
            };
        } catch (err) {
            await connection.rollback();
            console.error('❌ Error expiring stale sessions:', err);
            throw err;
        } finally {
            connection.release();
        }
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
                WHERE status = 'expired'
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
