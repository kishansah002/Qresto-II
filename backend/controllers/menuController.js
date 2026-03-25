const con = require('../config/database');

class MenuController {
    // Add menu item
    static async addMenuItem(req, res) {
        const { categoryid, name, description, price, half_price } = req.body;
        const email = req.user.email;
        
        // First verify the category belongs to the user
        const verifySql = 'SELECT * FROM category WHERE email = ? AND categoryid = ?';
        
        con.query(verifySql, [email, categoryid], (verifyErr, verifyResult) => {
            if (verifyErr) {
                console.error('Error verifying category:', verifyErr);
                return res.status(500).send('Internal server error');
            }
            
            if (verifyResult.length === 0) {
                return res.status(403).send('Category not found or not owned by user');
            }

            // Add the menu item
            const insertSql = `INSERT INTO menu (email, categoryid, name, description, price, half_price) 
                             VALUES (?, ?, ?, ?, ?, ?)`;
            
            con.query(insertSql, [email, categoryid, name, description || null, price, half_price], (err, result) => {
                if (err) {
                    console.error('Error adding menu item:', err);
                    return res.status(500).send('Internal server error');
                }
                res.send('Menu item added successfully');
            });
        });
    }

    // Get menu items for category
    static async getMenuItems(req, res) {
        const { categoryid } = req.params;
        const email = req.user.email;
        console.log(categoryid);
        
        const sql = 'SELECT * FROM menu WHERE email = ? AND categoryid = ? ORDER BY position ASC';
        
        con.query(sql, [email, categoryid], (err, result) => {
            if (err) {
                console.error('Error fetching menu items:', err);
                return res.status(500).send('Internal server error');
            }
            res.json(result);
        });
    }

    // Delete menu item
    static async deleteMenuItem(req, res) {
        const { menuid } = req.params;
        const email = req.user.email;

        const sql = 'DELETE FROM menu WHERE email = ? AND menuid = ?';
        
        con.query(sql, [email, menuid], (err, result) => {
            if (err) {
                console.error('Error deleting menu item:', err);
                return res.status(500).send('Internal server error');
            }
            if (result.affectedRows === 0) {
                return res.status(404).send('Menu item not found or not owned by user');
            }
            res.send('Menu item deleted successfully');
        });
    }

    // Update menu item
    static async updateMenuItem(req, res) {
        const { menuid } = req.params;
        const { name, description, price, half_price } = req.body;
        const email = req.user.email;

        const sql = 'UPDATE menu SET name = ?, description = ?, price = ?, half_price = ? WHERE email = ? AND menuid = ?';
        
        con.query(sql, [name, description || null, price, half_price, email, menuid], (err, result) => {
            if (err) {
                console.error('Error updating menu item:', err);
                return res.status(500).send('Internal server error');
            }
            if (result.affectedRows === 0) {
                return res.status(404).send('Menu item not found or not owned by user');
            }
            res.send('Menu item updated successfully');
        });
    }

    // Toggle show item
    static async toggleShowItem(req, res) {
        const { menuid, show_item } = req.body;
        const email = req.user.email;

        if (typeof show_item !== 'number' || (show_item !== 0 && show_item !== 1)) {
            return res.status(400).json({ message: 'Invalid show_item value' });
        }

        const sql = 'UPDATE menu SET show_item = ? WHERE email = ? AND menuid = ?';
        
        con.query(sql, [show_item, email, menuid], (err, result) => {
            if (err) {
                console.error('Error toggling show_item:', err);
                return res.status(500).json({ message: 'Internal server error' });
            }
            if (result.affectedRows === 0) {
                return res.status(404).json({ message: 'Menu item not found' });
            }
            res.json({ message: 'show_item toggled successfully' });
        });
    }
}

module.exports = MenuController;
