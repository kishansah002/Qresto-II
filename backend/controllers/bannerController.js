const fs = require('fs');
const con = require('../config/database');

class BannerController {
    // Check if banner exists
    static async checkBanner(req, res) {
        const email = req.user.email;

        try {
            const [results] = await con.promise().query('SELECT path FROM banners WHERE email = ?', [email]);
            if (results.length > 0) {
                res.json({ exists: true, path: results[0].path });
            } else {
                res.json({ exists: false });
            }
        } catch (err) {
            console.error('Error checking banner:', err);
            res.status(500).json({ message: 'Internal Server Error' });
        }
    }

    // Get public banner
    static async getPublicBanner(req, res) {
        const identifier = req.params.email; // Could be email or restaurant_id
        
        try {
            let email = identifier;

            if (/^\d+$/.test(identifier)) {
                const [userResult] = await con.promise().query(
                    'SELECT email FROM users WHERE restaurant_id = ?',
                    [identifier]
                );
                if (userResult.length === 0) {
                    return res.json({ exists: false });
                }
                email = userResult[0].email;
            }

            const [results] = await con.promise().query('SELECT path FROM banners WHERE email = ?', [email]);
            if (results.length > 0) {
                res.json({ exists: true, path: results[0].path });
            } else {
                res.json({ exists: false });
            }
        } catch (err) {
            console.error('Error fetching public banner:', err);
            res.status(500).json({ message: 'Internal Server Error' });
        }
    }

    // Upload banner
    static async uploadBanner(req, res) {
        try {
            console.log("Reached after multer at:", Date.now());
            const email = req.user.email;
            const bannerPath = req.file?.path;

            if (!bannerPath) {
                return res.status(400).json({ message: 'No file uploaded.' });
            }

            const [existing] = await con.promise().query('SELECT path FROM banners WHERE email = ?', [email]);

            if (existing.length > 0) {
                try {
                    if (fs.existsSync(existing[0].path)) {
                        fs.unlinkSync(existing[0].path);
                        console.log('Deleted old banner file:', existing[0].path);
                    }
                } catch (unlinkErr) {
                    console.error('Error deleting old banner file:', unlinkErr);
                }
                await con.promise().query('UPDATE banners SET path = ? WHERE email = ?', [bannerPath, email]);
            } else {
                await con.promise().query('INSERT INTO banners (email, path) VALUES (?, ?)', [email, bannerPath]);
            }

            res.json({ message: 'Banner uploaded successfully', path: bannerPath });
        } catch (err) {
            console.error('Error saving banner to database:', err);
            res.status(500).json({ message: 'Internal Server Error' });
        }
    }

    // Change banner
    static async changeBanner(req, res) {
        const email = req.user.email;
        const bannerPath = req.file.path;

        try {
            // Fetch the current banner path
            const [results] = await con.promise().query('SELECT path FROM banners WHERE email = ?', [email]);
            if (results.length === 0) {
                return res.status(404).json({ message: 'Banner not found' });
            }

            // Delete the old banner file
            fs.unlinkSync(results[0].path);

            // Update the database with the new banner path
            await con.promise().query('UPDATE banners SET path = ? WHERE email = ?', [bannerPath, email]);
            res.json({ message: 'Banner changed successfully', path: bannerPath });
        } catch (err) {
            console.error('Error changing banner:', err);
            res.status(500).json({ message: 'Internal Server Error' });
        }
    }

    // Delete banner
    static async deleteBanner(req, res) {
        const email = req.user.email;

        try {
            // Get current banner path from database
            const [results] = await con.promise().query('SELECT path FROM banners WHERE email = ?', [email]);
            
            if (results.length > 0) {
                const bannerPath = results[0].path;
                // Delete the banner file if it exists
                if (fs.existsSync(bannerPath)) {
                    fs.unlinkSync(bannerPath);
                }
                // Delete the banner from the database
                await con.promise().query('DELETE FROM banners WHERE email = ?', [email]);
            }
            
            res.json({ message: 'Banner deleted successfully' });
        } catch (err) {
            console.error('Error deleting banner:', err);
            res.status(500).json({ message: 'Internal Server Error' });
        }
    }
}

// Export individual methods for legacy route compatibility
module.exports = BannerController;
module.exports.checkBanner = BannerController.checkBanner;
module.exports.getPublicBanner = BannerController.getPublicBanner;
module.exports.uploadBanner = BannerController.uploadBanner;
module.exports.changeBanner = BannerController.changeBanner;
module.exports.deleteBanner = BannerController.deleteBanner;
