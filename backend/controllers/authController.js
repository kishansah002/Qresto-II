const jwt = require('jsonwebtoken');
const uuid = require('uuid');
const nodemailer = require('nodemailer');
const con = require('../config/database');
const emailService = require('../services/emailService');
require('dotenv').config();

const secretKey = process.env.SECRET_KEY;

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
        const activeStatus = 1;
        
        console.log('Verification token:', verificationToken);
        
        const sql = 'INSERT INTO users (email, cafename, phone_number, address, password, verificationToken, signupdate, startdate, enddate, active_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';

        try {
            await con.promise().query(sql, [email, cafename, phone_number, address, password, verificationToken, signupDate, startDate, endDate, activeStatus]);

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

    // User login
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

                // Generate JWT token
                const token = jwt.sign({ id: user.id, email: user.email }, secretKey);
                res.json({ message: 'Login successful', token });
            } else {
                res.status(401).json({ message: 'Invalid email or password' });
            }
        } catch (err) {
            console.error('Error executing query:', err);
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
module.exports.forgotPassword = AuthController.forgotPassword;
module.exports.resetPassword = AuthController.resetPassword;
