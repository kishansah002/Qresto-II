const con = require('../config/database');

class ThemeController {
    // Get user theme
    static async getUserTheme(req, res) {
        const email = req.user.email;
        
        try {
            const [rows] = await con.promise().query('SELECT theme_id FROM user_theme WHERE email = ?', [email]);
            if (rows.length === 0) {
                // If no theme set, default to 2
                return res.json({ theme_id: 2 });
            }
            res.json({ theme_id: rows[0].theme_id });
        } catch (err) {
            console.error('Error fetching user theme:', err);
            res.status(500).json({ message: 'Internal Server Error' });
        }
    }

    // Get public user theme
    static async getPublicUserTheme(req, res) {
        let identifier = req.params.email; // Could be email or restaurant_id
        console.log(identifier);
        try {
            let rows = [];
            
            // Check if identifier is numeric (restaurant_id for PRO plan)
            if (/^\d+$/.test(identifier)) {
                // Look up by restaurant_id first
                const [userResult] = await con.promise().query(
                    'SELECT email FROM users WHERE restaurant_id = ?',
                    [identifier]
                );
                if (userResult.length > 0) {
                    const [themeResult] = await con.promise().query(
                        'SELECT theme_id FROM user_theme WHERE email = ?',
                        [userResult[0].email]
                    );
                    rows = themeResult;
                }
            } else {
                // Look up by email (base plan)
                const [result] = await con.promise().query(
                    'SELECT theme_id FROM user_theme WHERE email = ?',
                    [identifier]
                );
                rows = result;
            }
            
            // Return default theme 2 if not found
            if (rows.length === 0) {
                return res.json({ theme_id: 2 });
            }
            res.json({ theme_id: rows[0].theme_id });
        } catch (err) {
            console.error('Error fetching public user theme:', err);
            res.status(500).json({ message: 'Internal Server Error' });
        }
    }

    // Update user theme
    static async updateUserTheme(req, res) {
        const email = req.user.email;
        const { theme_id } = req.body;
        
        if (![1, 2].includes(theme_id)) {
            return res.status(400).json({ message: 'Invalid theme_id' });
        }
        
        try {
            const [rows] = await con.promise().query('SELECT * FROM user_theme WHERE email = ?', [email]);
            if (rows.length === 0) {
                // Insert new record
                await con.promise().query('INSERT INTO user_theme (email, theme_id) VALUES (?, ?)', [email, theme_id]);
            } else {
                // Update existing record
                await con.promise().query('UPDATE user_theme SET theme_id = ? WHERE email = ?', [theme_id, email]);
            }
            res.json({ message: 'Theme updated successfully' });
        } catch (err) {
            console.error('Error updating user theme:', err);
            res.status(500).json({ message: 'Internal Server Error' });
        }
    }
}

module.exports = ThemeController;
