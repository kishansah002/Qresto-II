const con = require('../config/database');
const bcrypt = require('bcryptjs');
const TokenService = require('../services/tokenService');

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

class KitchenController {

    // POST /api/kitchen/login - Kitchen staff login with tokens (public)
    static async kitchenLogin(req, res) {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ message: 'Username and password are required' });
        }

        try {
            const [rows] = await con.promise().query(
                'SELECT * FROM kitchen_users WHERE username = ?',
                [username]
            );

            if (rows.length === 0) {
                return res.status(401).json({ message: 'Invalid username or password' });
            }

            const kitchenUser = rows[0];

            if (kitchenUser.status === 'disabled') {
                return res.status(403).json({ message: 'Kitchen access is currently disabled. Contact your admin.' });
            }

            const passwordMatch = await bcrypt.compare(password, kitchenUser.password);
            if (!passwordMatch) {
                return res.status(401).json({ message: 'Invalid username or password' });
            }

            // Sync subscription status based on start_date and end_date on every login
            await syncSubscriptionStatusByRestaurant(kitchenUser.restaurant_id);

            // Generate access and refresh tokens for kitchen
            const tokens = await TokenService.generateKitchenTokenPair(kitchenUser);

            return res.json({
                message: 'Kitchen login successful',
                accessToken: tokens.accessToken,
                refreshToken: tokens.refreshToken,
                expiresIn: tokens.expiresIn,
                kitchen: {
                    id: kitchenUser.id,
                    username: kitchenUser.username,
                    restaurant_id: kitchenUser.restaurant_id,
                    status: kitchenUser.status,
                    role: 'kitchen'
                }
            });

        } catch (err) {
            console.error('Error during kitchen login:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    // GET /api/kitchen - Get kitchen user for the authenticated restaurant
    static async getKitchenUser(req, res) {
        const email = req.user.email;

        try {
            const [userRows] = await con.promise().query(
                'SELECT restaurant_id FROM users WHERE email = ?',
                [email]
            );

            if (userRows.length === 0) {
                return res.status(404).json({ message: 'User not found' });
            }

            const restaurant_id = userRows[0].restaurant_id;

            const [kitchenRows] = await con.promise().query(
                'SELECT id, restaurant_id, username, status, created_at FROM kitchen_users WHERE restaurant_id = ?',
                [restaurant_id]
            );

            if (kitchenRows.length === 0) {
                return res.json({ exists: false });
            }

            return res.json({ exists: true, ...kitchenRows[0] });

        } catch (err) {
            console.error('Error fetching kitchen user:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    // POST /api/kitchen - Create kitchen user
    static async createKitchenUser(req, res) {
        const email = req.user.email;
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ message: 'Username and password are required' });
        }

        if (/\s/.test(username)) {
            return res.status(400).json({ message: 'Username must not contain spaces' });
        }

        if (password.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters' });
        }

        try {
            const [userRows] = await con.promise().query(
                'SELECT restaurant_id FROM users WHERE email = ?',
                [email]
            );

            if (userRows.length === 0) {
                return res.status(404).json({ message: 'User not found' });
            }

            const restaurant_id = userRows[0].restaurant_id;

            // Check if kitchen user already exists
            const [existing] = await con.promise().query(
                'SELECT id FROM kitchen_users WHERE restaurant_id = ?',
                [restaurant_id]
            );

            if (existing.length > 0) {
                return res.status(409).json({ message: 'Kitchen user already exists for this restaurant' });
            }

            // Check if username is already taken by another restaurant
            const [usernameCheck] = await con.promise().query(
                'SELECT id FROM kitchen_users WHERE username = ?',
                [username]
            );

            if (usernameCheck.length > 0) {
                return res.status(409).json({ message: 'Username already exists. Please choose a different one.' });
            }

            const hashedPassword = await bcrypt.hash(password, 10);

            await con.promise().query(
                'INSERT INTO kitchen_users (restaurant_id, username, password, status) VALUES (?, ?, ?, ?)',
                [restaurant_id, username, hashedPassword, 'active']
            );

            return res.status(201).json({ message: 'Kitchen user created successfully' });

        } catch (err) {
            console.error('Error creating kitchen user:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    // PUT /api/kitchen/password - Change kitchen password
    static async changePassword(req, res) {
        const email = req.user.email;
        const { newPassword } = req.body;

        if (!newPassword) {
            return res.status(400).json({ message: 'New password is required' });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters' });
        }

        try {
            const [userRows] = await con.promise().query(
                'SELECT restaurant_id FROM users WHERE email = ?',
                [email]
            );

            if (userRows.length === 0) {
                return res.status(404).json({ message: 'User not found' });
            }

            const restaurant_id = userRows[0].restaurant_id;
            const hashedPassword = await bcrypt.hash(newPassword, 10);

            const [result] = await con.promise().query(
                'UPDATE kitchen_users SET password = ? WHERE restaurant_id = ?',
                [hashedPassword, restaurant_id]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Kitchen user not found' });
            }

            return res.json({ message: 'Password updated successfully' });

        } catch (err) {
            console.error('Error changing kitchen password:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    // PUT /api/kitchen/status - Enable or disable kitchen access
    static async updateStatus(req, res) {
        const email = req.user.email;
        const { status } = req.body;

        if (!['active', 'disabled'].includes(status)) {
            return res.status(400).json({ message: 'Status must be "active" or "disabled"' });
        }

        try {
            const [userRows] = await con.promise().query(
                'SELECT restaurant_id FROM users WHERE email = ?',
                [email]
            );

            if (userRows.length === 0) {
                return res.status(404).json({ message: 'User not found' });
            }

            const restaurant_id = userRows[0].restaurant_id;

            const [result] = await con.promise().query(
                'UPDATE kitchen_users SET status = ? WHERE restaurant_id = ?',
                [status, restaurant_id]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Kitchen user not found' });
            }

            return res.json({
                message: `Kitchen access ${status === 'active' ? 'enabled' : 'disabled'} successfully`,
                status
            });

        } catch (err) {
            console.error('Error updating kitchen status:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }
}

module.exports = KitchenController;
