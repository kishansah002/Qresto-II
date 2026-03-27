const jwt = require('jsonwebtoken');
const uuid = require('uuid');
const nodemailer = require('nodemailer');
const con = require('../config/database');
const emailService = require('../services/emailService');
const TokenService = require('../services/tokenService');
require('dotenv').config();

const secretKey = process.env.SECRET_KEY;

const syncSubscriptionStatusByRestaurant = async (restaurantId) => {
    const [subscriptionRows] = await con.promise().query(
        'SELECT subscription_id, status, start_date, end_date FROM subscriptions WHERE restaurant_id = ? ORDER BY subscription_id DESC LIMIT 1',
        [restaurantId]
    );

    if (subscriptionRows.length === 0) {
        return null;
    }

    const subscription = subscriptionRows[0];
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startDate = subscription.start_date ? new Date(subscription.start_date) : null;
    const endDate = subscription.end_date ? new Date(subscription.end_date) : null;
    const startDay = startDate ? new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()) : null;
    const endDay = endDate ? new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate()) : null;

    let calculatedStatus = 'expired';
    if (
        startDay &&
        endDay &&
        !Number.isNaN(startDate.getTime()) &&
        !Number.isNaN(endDate.getTime()) &&
        today >= startDay &&
        today <= endDay
    ) {
        calculatedStatus = 'active';
    }

    if (subscription.status !== calculatedStatus) {
        await con.promise().query(
            'UPDATE subscriptions SET status = ? WHERE subscription_id = ?',
            [calculatedStatus, subscription.subscription_id]
        );
    }

    if (calculatedStatus === 'expired') {
        await con.promise().query(
            `UPDATE category
             SET show_category = 0
             WHERE email IN (
                SELECT email FROM users WHERE restaurant_id = ?
             )`,
            [restaurantId]
        );
    }

    return calculatedStatus;
};

// Create nodemailer transporter
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: 'qresto00@gmail.com',
        pass: process.env.EMAIL_PASS
    }
});

class AuthController {
    // User signup
    static async signup(req, res) {
        const { cafename, email, phone_number, address, password } = req.body;
        const verificationToken = uuid.v4();
        const signupDate = new Date();
        const startDate = signupDate;
        const endDate = new Date(startDate.getTime() + 60 * 24 * 60 * 60 * 1000); // 60 days later
        
        // Generate a unique restaurant_id
        const restaurantId = Math.floor(Math.random() * 1000000000);
        
        console.log('Verification token:', verificationToken);
        console.log('Generated restaurant_id:', restaurantId);
        
        const userSql = 'INSERT INTO users (email, cafename, phone_number, address, password, verificationToken, signupdate, restaurant_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';

        try {
            // Insert user with generated restaurant_id
            await con.promise().query(userSql, [email, cafename, phone_number, address, password, verificationToken, signupDate, restaurantId]);

            // Create subscription record using restaurant_id
            const subscriptionSql = 'INSERT INTO subscriptions (restaurant_id, plan, status, start_date, end_date) VALUES (?, ?, ?, ?, ?)';
            await con.promise().query(subscriptionSql, [restaurantId, 'pro', 'active', startDate, endDate]);

            res.json({ message: 'Registration successful! Please check your email to verify your account before logging in.' });

            const emailResult = await emailService.sendVerificationEmail(email, verificationToken);
            
            if (!emailResult.success) {
                console.error('Failed to send verification email:', {
                    error: emailResult.error.message,
                    email: email,
                    timestamp: new Date().toISOString()
                });
            }
        } catch (err) {
            console.error('Error executing query:', err);
            if (err.code === 'ER_DUP_ENTRY') {
                res.status(400).json({ message: 'Email already exists' });
            } else {
                res.status(500).json({ message: 'Internal Server Error' });
            }
        }
    }

    // Email verification
    static async verify(req, res) {
        const { token } = req.query;
        const sql = 'SELECT * FROM users WHERE verificationToken = ?';

        try {
            const [results] = await con.promise().query(sql, [token]);
            if (results.length === 0) {
                return res.status(400).send('Invalid or expired token.');
            }

            const updateQuery = 'UPDATE users SET isVerified = true WHERE email = ?';
            await con.promise().query(updateQuery, [results[0].email]);

            res.redirect(`${process.env.FRONTEND_URL}/email-verified?token=${token}`);
        } catch (err) {
            console.error('Error updating verification status:', err);
            res.status(500).send('Error updating verification status.');
        }
    }

    // User login with Access and Refresh Tokens (Admin)
    static async login(req, res) {
        const { email, password } = req.body;
        const sql = 'SELECT * FROM users WHERE email = ? AND password = ?';

        try {
            const [result] = await con.promise().query(sql, [email, password]);
            if (result.length > 0) {
                const user = result[0];
                if (!user.isVerified) {
                    return res.status(401).json({ message: 'Please verify your email before logging in.' });
                }

                // Sync subscription status based on start_date and end_date on every login
                await syncSubscriptionStatusByRestaurant(user.restaurant_id);

                // Generate access and refresh tokens for admin
                const tokens = await TokenService.generateAdminTokenPair(user);
                
                res.json({
                    message: 'Login successful',
                    accessToken: tokens.accessToken,
                    refreshToken: tokens.refreshToken,
                    expiresIn: tokens.expiresIn,
                    user: {
                        email: user.email,
                        cafename: user.cafename,
                        restaurantId: user.restaurant_id,
                        role: 'admin'
                    }
                });
            } else {
                res.status(401).json({ message: 'Invalid email or password' });
            }
        } catch (err) {
            console.error('Error executing query:', err);
            res.status(500).json({ message: 'Internal Server Error' });
        }
    }

    // Refresh access token for admin
    static async refreshToken(req, res) {
        try {
            const { refreshToken } = req.body;

            if (!refreshToken) {
                return res.status(400).json({ message: 'Refresh token is required' });
            }

            // Verify refresh token signature
            const verification = TokenService.verifyRefreshToken(refreshToken);
            if (!verification.valid) {
                return res.status(401).json({ message: 'Invalid or expired refresh token' });
            }

            const role = verification.user.role;

            // Handle admin token refresh
            if (role === 'admin') {
                const restaurantId = verification.user.restaurantId;

                // Verify refresh token exists in database and is not revoked
                const isValidInDb = await TokenService.validateAdminRefreshTokenInDb(restaurantId, refreshToken);
                if (!isValidInDb) {
                    return res.status(401).json({ message: 'Refresh token has been revoked or expired' });
                }

                // Get user details using restaurant_id
                const [userResult] = await con.promise().query(
                    'SELECT * FROM users WHERE restaurant_id = ?',
                    [restaurantId]
                );

                if (userResult.length === 0) {
                    return res.status(404).json({ message: 'User not found' });
                }

                const user = userResult[0];

                // Generate new access token
                const newAccessToken = TokenService.generateAdminAccessToken(user);

                return res.json({
                    accessToken: newAccessToken,
                    expiresIn: '15m',
                    user: {
                        email: user.email,
                        cafename: user.cafename,
                        restaurantId: user.restaurant_id,
                        role: 'admin'
                    }
                });
            }
            
            // Handle kitchen token refresh
            if (role === 'kitchen') {
                const kitchenId = verification.user.kitchenId;

                // Verify refresh token exists in database and is not revoked
                const isValidInDb = await TokenService.validateKitchenRefreshTokenInDb(kitchenId, refreshToken);
                if (!isValidInDb) {
                    return res.status(401).json({ message: 'Refresh token has been revoked or expired' });
                }

                // Get kitchen user details
                const [kitchenResult] = await con.promise().query(
                    'SELECT * FROM kitchen_users WHERE id = ?',
                    [kitchenId]
                );

                if (kitchenResult.length === 0) {
                    return res.status(404).json({ message: 'Kitchen user not found' });
                }

                const kitchenUser = kitchenResult[0];

                // Generate new access token
                const newAccessToken = TokenService.generateKitchenAccessToken(kitchenUser);

                return res.json({
                    accessToken: newAccessToken,
                    expiresIn: '15m',
                    user: {
                        id: kitchenUser.id,
                        username: kitchenUser.username,
                        restaurantId: kitchenUser.restaurant_id,
                        role: 'kitchen'
                    }
                });
            }

            res.status(401).json({ message: 'Invalid token role' });

        } catch (err) {
            console.error('Error refreshing token:', err);
            res.status(500).json({ message: 'Internal Server Error' });
        }
    }

    // Logout - works for both admin and kitchen
    static async logout(req, res) {
        try {
            const user = req.user;
            const role = user.role || 'admin'; // Default to admin for backward compatibility

            if (role === 'admin') {
                const restaurantId = user.restaurantId;
                await TokenService.revokeAdminRefreshToken(restaurantId);
            } else if (role === 'kitchen') {
                const kitchenId = user.kitchenId;
                await TokenService.revokeKitchenRefreshToken(kitchenId);
            }

            res.json({ message: 'Logout successful' });
        } catch (err) {
            console.error('Error during logout:', err);
            res.status(500).json({ message: 'Internal Server Error' });
        }
    }

    // Forgot password
    static async forgotPassword(req, res) {
        const { email } = req.body;
        const verificationToken = uuid.v4();
        const sql = 'UPDATE users SET verificationToken = ? WHERE email = ?';

        try {
            const [results] = await con.promise().query(sql, [verificationToken, email]);
            if (results.affectedRows === 0) {
                return res.status(400).json({ message: 'Email not found.' });
            }

            res.json({ message: 'Password reset link sent to your email.' });

            const resetLink = `${process.env.FRONTEND_URL}/reset-password?token=${verificationToken}`;

            setImmediate(() => {
                const mailOptions = {
                    from: 'QResto00@gmail.com',
                    to: email,
                    subject: 'Password Reset',
                    text: `Please click the following link to reset your password: ${resetLink}`
                };

                transporter.sendMail(mailOptions, (error, info) => {
                    if (error) {
                        console.error('Error sending email:', error);
                    }
                });
            });

        } catch (err) {
            console.error('Error executing query:', err);
            res.status(500).json({ message: 'Internal Server Error' });
        }
    }

    // Reset password
    static async resetPassword(req, res) {
        const { token, newPassword } = req.body;
        const sql = 'SELECT * FROM users WHERE verificationToken = ?';

        try {
            const [rows] = await con.promise().query(sql, [token]);

            if (rows.length === 0) {
                return res.status(400).json({ message: 'Invalid or expired token.' });
            }

            const updateSql = 'UPDATE users SET password = ? WHERE verificationToken = ?';
            await con.promise().query(updateSql, [newPassword, token]);

            res.json({ message: 'Password reset successfully.' });
        } catch (err) {
            console.error('Error executing query:', err.message);
            res.status(500).json({ message: 'Internal Server Error', error: err.message });
        }
    }
}

// Export individual methods for legacy route compatibility
module.exports = AuthController;
module.exports.signup = AuthController.signup;
module.exports.verify = AuthController.verify;
module.exports.login = AuthController.login;
module.exports.refreshToken = AuthController.refreshToken;
module.exports.logout = AuthController.logout;
module.exports.forgotPassword = AuthController.forgotPassword;
module.exports.resetPassword = AuthController.resetPassword;
