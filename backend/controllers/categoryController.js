const con = require('../config/database');
const path = require('path');
const fs = require('fs');

class CategoryController {
    // Get user email
    static async getUserEmail(req, res) {
        try {
            const email = req.user.email;
            console.log('Fetched User Email:', email);
            res.json({ email });
        } catch (error) {
            console.error('Failed to fetch user details:', error);
            res.status(500).json({ error: 'Failed to fetch user details' });
        }
    }

    // Get categories for user
    static async getUserCategories(req, res) {
        const email = req.params.email;
        console.log('Fetching categories for email:', email);

        const sql = 'SELECT categoryid, categories, special, category_image, show_category, total_price FROM category WHERE email = ? ORDER BY position ASC';
        
        con.query(sql, [email], (err, result) => {
            if (err) {
                console.error('Error fetching categories:', err);
                return res.status(500).send('Internal server error');
            }

            let categories = [];
            if (result.length > 0) {
                try {
                    categories = result.map(row => ({
                        categoryid: row.categoryid,
                        categories: row.categories,
                        special: row.special,
                        category_image: row.category_image,
                        show_category: row.show_category,
                        total_price: row.total_price
                    }));
                    console.log('Parsed Categories:', categories);
                } catch (e) {
                    console.error('Error parsing categories:', e);
                }
            } else {
                console.log('No categories found for email:', email);
            }
            res.json(categories);
        });
    }

    // Delete category
    static async deleteCategory(req, res) {
        const { categoryid } = req.body;
        console.log('Deleting Category:', { categoryid });
        
        const sql = 'DELETE FROM category WHERE categoryid = ?';
        
        con.query(sql, [categoryid], (err, result) => {
            if (err) {
                console.error('Error deleting category:', err);
                return res.status(500).send('Internal server error');
            }
            res.send('Category deleted...');
        });
    }

    // Update category
    static async updateCategory(req, res) {
        let { categoryid, categories, special, total_price } = req.body;
        special = parseInt(special);
        if (isNaN(special)) special = 0;
        total_price = parseFloat(total_price);
        if (isNaN(total_price)) total_price = 0;
        const newImage = req.file ? req.file.filename : null;
        
        if (!categoryid) {
            return res.status(400).json({ error: 'categoryid is required' });
        }

        console.log('Updating Category:', { categoryid, categories, special, total_price, newImage });

        if (!newImage) {
            const sql = 'UPDATE category SET categories = ?, special = ?, total_price = ? WHERE categoryid = ?';
            return con.query(sql, [categories, special, total_price, categoryid], (err, result) => {
                if (err) {
                    console.error('Error updating category:', err);
                    return res.status(500).send('Internal server error');
                }
                if (result.affectedRows === 0) {
                    return res.status(404).json({ error: 'Category not found' });
                }
                res.send('Category updated...');
            });
        }

        const selectSql = 'SELECT category_image FROM category WHERE categoryid = ?';
        con.query(selectSql, [categoryid], (selectErr, selectResult) => {
            if (selectErr) {
                console.error('Error fetching existing image:', selectErr);
                return res.status(500).send('Internal server error');
            }
            if (selectResult.length === 0) {
                return res.status(404).json({ error: 'Category not found' });
            }

            const oldImage = selectResult[0].category_image;
            if (oldImage) {
                const oldImagePath = path.join(__dirname, '..', 'uploads', 'categories', oldImage);
                fs.unlink(oldImagePath, (unlinkErr) => {
                    if (unlinkErr) {
                        console.error('Error deleting old image file:', unlinkErr);
                    }
                });
            }

            const updateSql = 'UPDATE category SET categories = ?, special = ?, total_price = ?, category_image = ? WHERE categoryid = ?';
            con.query(updateSql, [categories, special, total_price, newImage, categoryid], (err, result) => {
                if (err) {
                    console.error('Error updating category with image:', err);
                    return res.status(500).send('Internal server error');
                }
                if (result.affectedRows === 0) {
                    return res.status(404).json({ error: 'Category not found' });
                }
                res.send('Category updated...');
            });
        });
    }

    // Toggle category publish status
    static async togglePublishStatus(req, res) {
        const { categoryid, show_category } = req.body;
        const email = req.user.email;

        try {
            console.log('API called with data:', { categoryid, show_category, email });

            // Fetch the user's subscription status
            const [rows] = await con.promise().query(
                `SELECT s.status
                 FROM users u
                 LEFT JOIN subscriptions s ON s.restaurant_id = u.restaurant_id
                 WHERE u.email = ?`,
                [email]
            );
            console.log('Database response:', rows);

            // Check if user is found
            if (!rows || rows.length === 0) {
                console.log('User not found in database.');
                return res.status(404).json({ message: 'User not found' });
            }

            // Log the fetched status
            console.log('Fetched subscription status:', rows[0].status);

            // Check if the user's subscription is expired
            if (rows[0].status !== 'active') {
                console.log('Subscription expired, blocking toggle');
                return res.status(403).json({ message: 'Your subscription has expired, subscribe to continue.' });
            }

            // Update the category publish status
            const sql = 'UPDATE category SET show_category = ? WHERE categoryid = ?';
            const [result] = await con.promise().query(sql, [show_category, categoryid]);
            console.log('Update result:', result);
            res.json({ success: true, message: 'Publish status updated successfully', show_category });

        } catch (err) {
            console.error('Error toggling publish status:', err.message);
            res.status(500).send('Internal server error');
        }
    }
}

module.exports = CategoryController;
