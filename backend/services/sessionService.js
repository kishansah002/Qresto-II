const con = require('../config/database');
const crypto = require('crypto');

class SessionService {
    /**
     * Generate a 4-digit access code
     */
    static generateAccessCode() {
        return Math.floor(1000 + Math.random() * 9000).toString(); // 1000-9999
    }

    /**
     * Generate a controller token
     */
    static generateControllerToken() {
        return crypto.randomBytes(32).toString('hex');
    }
    /**
     * Check if a session is valid (not expired, and has correct status)
     * For 'active' sessions: must not be expired (expires_at > NOW())
    * For 'orderPlaced' sessions: always valid (no expiration)
     */
    static async isSessionValid(sessionId) {
        return new Promise((resolve, reject) => {
            const sql = `
                SELECT session_id, status, expires_at
                FROM table_sessions
                WHERE session_id = ?
                LIMIT 1
            `;

            con.query(sql, [sessionId], (err, results) => {
                if (err) {
                    reject(err);
                    return;
                }

                if (results.length === 0) {
                    resolve(false);
                    return;
                }

                const session = results[0];

                // Check if session status allows orders
                if (!['active', 'orderPlaced'].includes(session.status)) {
                    resolve(false);
                    return;
                }

                // For 'active' state: check if not expired
                if (session.status === 'active') {
                    if (session.expires_at && new Date(session.expires_at) < new Date()) {
                        resolve(false);
                        return;
                    }
                }

                resolve(true);
            });
        });
    }

    /**
    * Get active/orderPlaced session for a table
     * Returns null if no valid session exists
     */
    static async getTableSession(tableId, restaurantId) {
        return new Promise((resolve, reject) => {
            const sql = `
                SELECT session_id, status, expires_at, last_activity_at
                FROM table_sessions
                WHERE table_id = ? 
                AND restaurant_id = ? 
                AND status IN ('active', 'orderPlaced')
                LIMIT 1
            `;

            con.query(sql, [tableId, restaurantId], (err, results) => {
                if (err) {
                    reject(err);
                    return;
                }

                if (results.length === 0) {
                    resolve(null);
                    return;
                }

                const session = results[0];

                // If active and expired, mark as expired and return null
                if (session.status === 'active' && session.expires_at && new Date(session.expires_at) < new Date()) {
                    // Mark session as expired (don't wait for completion)
                    SessionService.expireSession(session.session_id).catch(console.error);
                    resolve(null);
                    return;
                }

                resolve(session);
            });
        });
    }

    /**
     * Create a new session for QR scan (CONTROLLER - First Scan)
     * Requires: tableId, restaurantId
     * Returns: { session_id, access_code, controller_token, expires_at }
     */
    static async createSession(tableId, restaurantId) {
        const sessionId = crypto.randomBytes(32).toString('hex');
        const accessCode = SessionService.generateAccessCode();
        const controllerToken = SessionService.generateControllerToken();
        const now = new Date();
        const expiresAt = new Date(now.getTime() + 10 * 60 * 1000); // 10 minutes

        return new Promise((resolve, reject) => {
            const sql = `
                INSERT INTO table_sessions 
                (session_id, table_id, restaurant_id, status, access_code, controller_token, started_at, expires_at, last_activity_at)
                VALUES (?, ?, ?, 'active', ?, ?, ?, ?, ?)
            `;

            con.query(
                sql,
                [sessionId, tableId, restaurantId, accessCode, controllerToken, now, expiresAt, now],
                (err, result) => {
                    if (err) {
                        reject(err);
                        return;
                    }

                    resolve({
                        session_id: sessionId,
                        access_code: accessCode,
                        controller_token: controllerToken,
                        status: 'active',
                        started_at: now,
                        expires_at: expiresAt
                    });
                }
            );
        });
    }

    /**
    * Transition session from 'active' to 'orderPlaced' on first order
     */
    static async activateSession(sessionId) {
        return new Promise((resolve, reject) => {
            const now = new Date();
            const sql = `
                UPDATE table_sessions
                SET status = 'orderPlaced', last_activity_at = ?
                WHERE session_id = ? AND status = 'active'
            `;

            con.query(sql, [now, sessionId], (err, result) => {
                if (err) {
                    reject(err);
                    return;
                }

                if (result.affectedRows === 0) {
                    reject(new Error('Session not found or not in active state'));
                    return;
                }

                resolve({ session_id: sessionId, status: 'orderPlaced' });
            });
        });
    }

    /**
    * Update last_activity_at for any valid session (active/orderPlaced)
     * Used by heartbeat endpoint to keep session alive
     */
    static async updateLastActivity(sessionId) {
        return new Promise((resolve, reject) => {
            const now = new Date();
            const sql = `
                UPDATE table_sessions
                SET last_activity_at = ?
                WHERE session_id = ? AND status IN ('active', 'orderPlaced')
            `;

            con.query(sql, [now, sessionId], (err, result) => {
                if (err) {
                    reject(err);
                    return;
                }

                resolve(result.affectedRows > 0);
            });
        });
    }

    /**
     * Close a session (when table is released)
     */
    static async closeSession(sessionId) {
        return new Promise((resolve, reject) => {
            const now = new Date();
            const sql = `
                UPDATE table_sessions
                SET status = 'close', closed_at = ?
                WHERE session_id = ? AND status IN ('active', 'orderPlaced')
            `;

            con.query(sql, [now, sessionId], (err, result) => {
                if (err) {
                    reject(err);
                    return;
                }

                resolve(result.affectedRows > 0);
            });
        });
    }

    /**
     * Mark a session as expired
     */
    static async expireSession(sessionId) {
        return new Promise((resolve, reject) => {
            const now = new Date();
            const sql = `
                UPDATE table_sessions
                SET status = 'expire', closed_at = ?
                WHERE session_id = ? AND status = 'active'
            `;

            con.query(sql, [now, sessionId], (err, result) => {
                if (err) {
                    reject(err);
                    return;
                }

                resolve(result.affectedRows > 0);
            });
        });
    }

    /**
     * Get session by ID
     */
    static async getSessionById(sessionId) {
        return new Promise((resolve, reject) => {
            const sql = `
                SELECT * FROM table_sessions WHERE session_id = ?
            `;

            con.query(sql, [sessionId], (err, results) => {
                if (err) {
                    reject(err);
                    return;
                }

                resolve(results.length > 0 ? results[0] : null);
            });
        });
    }

    /**
     * Validate access code for VIEWER access
     * Returns session_id if valid
     */
    static async validateAccessCode(tableId, accessCode) {
        return new Promise((resolve, reject) => {
            const sql = `
                SELECT session_id, status, expires_at
                FROM table_sessions
                WHERE table_id = ? AND access_code = ? AND status IN ('active', 'orderPlaced')
                LIMIT 1
            `;

            con.query(sql, [tableId, accessCode], (err, results) => {
                if (err) {
                    reject(err);
                    return;
                }

                if (results.length === 0) {
                    resolve(null);
                    return;
                }

                const session = results[0];

                // Check if active session is expired
                if (session.status === 'active' && session.expires_at && new Date(session.expires_at) < new Date()) {
                    SessionService.expireSession(session.session_id).catch(console.error);
                    resolve(null);
                    return;
                }

                resolve({
                    session_id: session.session_id,
                    status: session.status
                });
            });
        });
    }

    /**
     * Validate controller token
     * Only controller can place orders
     */
    static async validateControllerToken(sessionId, controllerToken) {
        return new Promise((resolve, reject) => {
            const sql = `
                SELECT session_id, status
                FROM table_sessions
                WHERE session_id = ? AND controller_token = ? AND status IN ('active', 'orderPlaced')
                LIMIT 1
            `;

            con.query(sql, [sessionId, controllerToken], (err, results) => {
                if (err) {
                    reject(err);
                    return;
                }

                resolve(results.length > 0);
            });
        });
    }
}

module.exports = SessionService;
