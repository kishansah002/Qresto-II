const con = require('../config/database');

class ProfileController {
    // Get user profile
    static async getProfile(req, res) {
        const email = req.user.email;
        
        try {
            // Get user data
            const [userData] = await con.promise().query(
                `SELECT u.email, u.cafename, u.phone_number, u.address, u.signupDate, s.end_date AS enddate, u.restaurant_id, u.gst_type, u.gst_number
                 FROM users u
                 LEFT JOIN subscriptions s ON s.restaurant_id = u.restaurant_id
                 WHERE u.email = ?`,
                [email]
            );
            
            if (userData.length === 0) {
                return res.status(404).json({ message: 'User not found' });
            }

            // Get banner path if exists
            const [bannerData] = await con.promise().query(
                'SELECT path FROM banners WHERE email = ?',
                [email]
            );

            const profile = {
                ...userData[0],
                banner: bannerData.length > 0 ? bannerData[0].path : null
            };

            res.json(profile);
        } catch (err) {
            console.error('Error fetching profile:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    // Get user status
    static async getProfileStatus(req, res) {
        const email = req.user.email;

        try {
            const [rows] = await con.promise().query(
                `SELECT s.status
                 FROM users u
                 LEFT JOIN subscriptions s ON s.restaurant_id = u.restaurant_id
                 WHERE u.email = ?`,
                [email]
            );

            if (rows.length === 0) {
                return res.status(404).json({ message: 'User not found' });
            }

            res.json({ status: rows[0].status || 'expired' });
        } catch (err) {
            console.error('Error fetching subscription status:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    // Get verification token
    static async getVerificationToken(req, res) {
        const email = req.user.email;

        try {
            const [result] = await con.promise().query(
                'SELECT verificationToken FROM users WHERE email = ?',
                [email]
            );

            if (result.length === 0) {
                return res.status(404).json({ message: 'User not found' });
            }

            res.json({ verificationToken: result[0].verificationToken });
        } catch (err) {
            console.error('Error fetching verification token:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    // Update user profile
    static async updateProfile(req, res) {
        const email = req.user.email;
        const { cafename, phone_number, address, gst_type, gst_number } = req.body;

        try {
            await con.promise().query(
                'UPDATE users SET cafename = ?, phone_number = ?, address = ?, gst_type = ?, gst_number = ? WHERE email = ?',
                [cafename, phone_number, address, gst_type || 'none', gst_number || '', email]
            );
            res.json({ message: 'Profile updated successfully' });
        } catch (err) {
            console.error('Error updating profile:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    // Get user subscription
    static async getSubscription(req, res) {
        const userEmail = req.user.email;
        const sql = `SELECT s.end_date AS enddate
                 FROM users u
                 LEFT JOIN subscriptions s ON s.restaurant_id = u.restaurant_id
                 WHERE u.email = ?`;

        con.query(sql, [userEmail], (error, results) => {
            if (error) {
                console.error('Error fetching subscription end date:', error);
                return res.status(500).json({ message: 'Internal Server Error' });
            }
            if (results.length === 0) {
                return res.status(404).json({ message: 'User not found' });
            }
            res.json({ subscriptionEndDate: results[0].enddate });
        });
    }

    // Get user info
    static async getUserInfo(req, res) {
        const userEmail = req.user.email;
        const sql = 'SELECT cafename FROM users WHERE email = ?';

        con.query(sql, [userEmail], (error, results) => {
            if (error) {
                return res.status(500).json({ message: "Internal Server Error" });
            }
            if (results.length === 0) {
                return res.status(404).json({ message: "User not found" });
            }
            res.json({ username: results[0].cafename });
        });
    }
}

// Export individual methods for legacy route compatibility
module.exports = ProfileController;
module.exports.getProfile = ProfileController.getProfile;
module.exports.getProfileStatus = ProfileController.getProfileStatus;
module.exports.getVerificationToken = ProfileController.getVerificationToken;
module.exports.updateProfile = ProfileController.updateProfile;
module.exports.getSubscription = ProfileController.getSubscription;
module.exports.getUserInfo = ProfileController.getUserInfo;
