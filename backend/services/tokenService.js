const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const con = require('../config/database');
require('dotenv').config();

const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET || process.env.SECRET_KEY;
const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET || 'refresh-secret-key-change-in-production';

// Access token expires in 15 minutes
const ACCESS_TOKEN_EXPIRY = '15m';

// Refresh token expires in 7 days
const REFRESH_TOKEN_EXPIRY = '7d';

// Max sessions per admin
const MAX_ADMIN_SESSIONS = 2;

class TokenService {
    // Hash token using SHA256
    static hashToken(token) {
        return crypto.createHash('sha256').update(token).digest('hex');
    }

    // Generate access token for admin
    static generateAdminAccessToken(user) {
        const payload = {
            id: user.id,
            email: user.email,
            role: 'admin',
            restaurantId: user.restaurant_id,
            cafename: user.cafename
        };

        return jwt.sign(payload, ACCESS_TOKEN_SECRET, {
            expiresIn: ACCESS_TOKEN_EXPIRY
        });
    }

    // Generate access token for kitchen
    static generateKitchenAccessToken(kitchenUser) {
        const payload = {
            id: kitchenUser.id,
            role: 'kitchen',
            kitchenId: kitchenUser.id,
            restaurantId: kitchenUser.restaurant_id,
            username: kitchenUser.username
        };

        return jwt.sign(payload, ACCESS_TOKEN_SECRET, {
            expiresIn: ACCESS_TOKEN_EXPIRY
        });
    }

    // Generate refresh token for admin
    static generateAdminRefreshToken(user) {
        const payload = {
            id: user.id,
            role: 'admin',
            restaurantId: user.restaurant_id,
            type: 'refresh'
        };

        return jwt.sign(payload, REFRESH_TOKEN_SECRET, {
            expiresIn: REFRESH_TOKEN_EXPIRY
        });
    }

    // Generate refresh token for kitchen
    static generateKitchenRefreshToken(kitchenUser) {
        const payload = {
            id: kitchenUser.id,
            role: 'kitchen',
            kitchenId: kitchenUser.id,
            restaurantId: kitchenUser.restaurant_id,
            type: 'refresh'
        };

        return jwt.sign(payload, REFRESH_TOKEN_SECRET, {
            expiresIn: REFRESH_TOKEN_EXPIRY
        });
    }

    // Store admin refresh token (max 2 sessions per restaurant)
    static async storeAdminRefreshToken(restaurantId, refreshToken, deviceInfo = null) {
        try {
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + 7); // 7 days from now
            const tokenHash = this.hashToken(refreshToken);

            // Check current session count (admin tokens: kitchen_id IS NULL)
            const [sessions] = await con.promise().query(
                'SELECT id FROM refresh_tokens WHERE restaurant_id = ? AND kitchen_id IS NULL ORDER BY created_at ASC',
                [restaurantId]
            );

            // If already 2 sessions, delete the oldest one
            if (sessions.length >= MAX_ADMIN_SESSIONS) {
                await con.promise().query(
                    'DELETE FROM refresh_tokens WHERE id = ?',
                    [sessions[0].id]
                );
                console.log('Deleted oldest admin session for restaurant_id:', restaurantId);
            }

            // Insert new admin token (kitchen_id = NULL)
            const sql = `
                INSERT INTO refresh_tokens (restaurant_id, token_hash, expires_at, device_info)
                VALUES (?, ?, ?, ?)
            `;

            await con.promise().query(sql, [restaurantId, tokenHash, expiresAt, deviceInfo]);
            console.log('Admin refresh token stored for restaurant_id:', restaurantId);
        } catch (err) {
            console.error('Error storing admin refresh token:', err);
            throw err;
        }
    }

    // Store kitchen refresh token (only 1 session allowed per kitchen)
    static async storeKitchenRefreshToken(kitchenId, restaurantId, refreshToken, deviceInfo = null) {
        try {
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + 7); // 7 days from now
            const tokenHash = this.hashToken(refreshToken);

            // Insert or replace kitchen token (UNIQUE on kitchen_id)
            const sql = `
                INSERT INTO refresh_tokens (restaurant_id, kitchen_id, token_hash, expires_at, device_info)
                VALUES (?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE token_hash = VALUES(token_hash), expires_at = VALUES(expires_at), device_info = VALUES(device_info), created_at = CURRENT_TIMESTAMP
            `;

            await con.promise().query(sql, [restaurantId, kitchenId, tokenHash, expiresAt, deviceInfo]);
            console.log('Kitchen refresh token stored for kitchen_id:', kitchenId);
        } catch (err) {
            console.error('Error storing kitchen refresh token:', err);
            throw err;
        }
    }

    // Verify access token
    static verifyAccessToken(token) {
        try {
            const decoded = jwt.verify(token, ACCESS_TOKEN_SECRET);
            return { valid: true, user: decoded };
        } catch (err) {
            console.error('Access token verification failed:', err.message);
            return { valid: false, error: err.message };
        }
    }

    // Verify refresh token
    static verifyRefreshToken(token) {
        try {
            const decoded = jwt.verify(token, REFRESH_TOKEN_SECRET);
            return { valid: true, user: decoded };
        } catch (err) {
            console.error('Refresh token verification failed:', err.message);
            return { valid: false, error: err.message };
        }
    }

    // Validate admin refresh token in database
    static async validateAdminRefreshTokenInDb(restaurantId, token) {
        try {
            const tokenHash = this.hashToken(token);
            
            // Admin tokens: restaurant_id set, kitchen_id IS NULL
            const [result] = await con.promise().query(
                'SELECT * FROM refresh_tokens WHERE restaurant_id = ? AND token_hash = ? AND expires_at > NOW() AND kitchen_id IS NULL',
                [restaurantId, tokenHash]
            );

            return result.length > 0;
        } catch (err) {
            console.error('Error validating admin refresh token in DB:', err);
            return false;
        }
    }

    // Validate kitchen refresh token in database
    static async validateKitchenRefreshTokenInDb(kitchenId, token) {
        try {
            const tokenHash = this.hashToken(token);
            
            // Kitchen tokens: kitchen_id set (UNIQUE), restaurant_id also set
            const [result] = await con.promise().query(
                'SELECT * FROM refresh_tokens WHERE kitchen_id = ? AND token_hash = ? AND expires_at > NOW()',
                [kitchenId, tokenHash]
            );

            return result.length > 0;
        } catch (err) {
            console.error('Error validating kitchen refresh token in DB:', err);
            return false;
        }
    }

    // Legacy method for backward compatibility
    static async validateRefreshTokenInDb(restaurantId, token) {
        return this.validateAdminRefreshTokenInDb(restaurantId, token);
    }

    // Revoke admin refresh token (logout)
    static async revokeAdminRefreshToken(restaurantId) {
        try {
            // Delete admin tokens: kitchen_id IS NULL
            const sql = 'DELETE FROM refresh_tokens WHERE restaurant_id = ? AND kitchen_id IS NULL';
            await con.promise().query(sql, [restaurantId]);
            console.log('Admin refresh token revoked for restaurant_id:', restaurantId);
        } catch (err) {
            console.error('Error revoking admin refresh token:', err);
            throw err;
        }
    }

    // Revoke kitchen refresh token (logout)
    static async revokeKitchenRefreshToken(kitchenId) {
        try {
            // Delete kitchen token using UNIQUE kitchen_id
            const sql = 'DELETE FROM refresh_tokens WHERE kitchen_id = ?';
            await con.promise().query(sql, [kitchenId]);
            console.log('Kitchen refresh token revoked for kitchen_id:', kitchenId);
        } catch (err) {
            console.error('Error revoking kitchen refresh token:', err);
            throw err;
        }
    }

    // Legacy method for backward compatibility
    static async revokeRefreshToken(restaurantId) {
        return this.revokeAdminRefreshToken(restaurantId);
    }

    // Generate both tokens for admin
    static async generateAdminTokenPair(user) {
        const accessToken = this.generateAdminAccessToken(user);
        const refreshToken = this.generateAdminRefreshToken(user);

        try {
            await this.storeAdminRefreshToken(user.restaurant_id, refreshToken);
        } catch (err) {
            console.error('Failed to store admin refresh token:', err);
            throw err;
        }

        return {
            accessToken,
            refreshToken,
            expiresIn: '15m'
        };
    }

    // Generate both tokens for kitchen
    static async generateKitchenTokenPair(kitchenUser) {
        const accessToken = this.generateKitchenAccessToken(kitchenUser);
        const refreshToken = this.generateKitchenRefreshToken(kitchenUser);

        try {
            // Pass both kitchen_id and restaurant_id (required by schema)
            await this.storeKitchenRefreshToken(kitchenUser.id, kitchenUser.restaurant_id, refreshToken);
        } catch (err) {
            console.error('Failed to store kitchen refresh token:', err);
            throw err;
        }

        return {
            accessToken,
            refreshToken,
            expiresIn: '15m'
        };
    }

    // Legacy method for backward compatibility
    static async generateTokenPair(user) {
        return this.generateAdminTokenPair(user);
    }
}

module.exports = TokenService;
