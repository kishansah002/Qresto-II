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

class TokenService {
    // Hash token using SHA256
    static hashToken(token) {
        return crypto.createHash('sha256').update(token).digest('hex');
    }

    // Generate access token
    static generateAccessToken(user) {
        const payload = {
            id: user.id,
            email: user.email,
            restaurantId: user.restaurant_id,
            cafename: user.cafename
        };

        return jwt.sign(payload, ACCESS_TOKEN_SECRET, {
            expiresIn: ACCESS_TOKEN_EXPIRY
        });
    }

    // Generate refresh token
    static generateRefreshToken(user) {
        const payload = {
            id: user.id,
            email: user.email,
            restaurantId: user.restaurant_id,
            type: 'refresh'
        };

        return jwt.sign(payload, REFRESH_TOKEN_SECRET, {
            expiresIn: REFRESH_TOKEN_EXPIRY
        });
    }

    // Store refresh token hash in database
    static async storeRefreshToken(restaurantId, refreshToken) {
        try {
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + 7); // 7 days from now

            const tokenHash = this.hashToken(refreshToken);

            const sql = `
                INSERT INTO refresh_tokens (restaurant_id, token_hash, expires_at)
                VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE token_hash = VALUES(token_hash), expires_at = VALUES(expires_at)
            `;

            await con.promise().query(sql, [restaurantId, tokenHash, expiresAt]);
            console.log('Refresh token stored for restaurant_id:', restaurantId);
        } catch (err) {
            console.error('Error storing refresh token:', err);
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

    // Validate refresh token exists in database
    static async validateRefreshTokenInDb(restaurantId, token) {
        try {
            const tokenHash = this.hashToken(token);
            
            const [result] = await con.promise().query(
                'SELECT * FROM refresh_tokens WHERE restaurant_id = ? AND token_hash = ? AND expires_at > NOW()',
                [restaurantId, tokenHash]
            );

            return result.length > 0;
        } catch (err) {
            console.error('Error validating refresh token in DB:', err);
            return false;
        }
    }

    // Revoke refresh token (logout)
    static async revokeRefreshToken(restaurantId) {
        try {
            const sql = 'DELETE FROM refresh_tokens WHERE restaurant_id = ?';
            await con.promise().query(sql, [restaurantId]);
            console.log('Refresh token revoked for restaurant_id:', restaurantId);
        } catch (err) {
            console.error('Error revoking refresh token:', err);
            throw err;
        }
    }

    // Generate both tokens together
    static async generateTokenPair(user) {
        const accessToken = this.generateAccessToken(user);
        const refreshToken = this.generateRefreshToken(user);

        try {
            await this.storeRefreshToken(user.restaurant_id, refreshToken);
        } catch (err) {
            console.error('Failed to store refresh token:', err);
            throw err;
        }

        return {
            accessToken,
            refreshToken,
            expiresIn: '15m'
        };
    }
}

module.exports = TokenService;
