require('dotenv').config();
const express = require('express');
const router = express.Router();
const con = require('../connection');
const jwt = require('jsonwebtoken');
const secretKey = process.env.SECRET_KEY;

// Middleware to check JWT token
const authenticateJWT = (req, res, next) => {
    // console.log('Secret Key:', secretKey);
    const authHeader = req.headers.authorization;
    if (authHeader) {
        const token = authHeader.split(' ')[1];
        console.log('Token:', token);
        jwt.verify(token, secretKey, (err, user) => {
            if (err) {
                console.error('Token verification error:', err);
                return res.status(403).json({ message: 'Forbidden' });
            }
            req.user = user;
            next();
        });
    } else {
        console.error('No Authorization Header');
        res.status(401).json({ message: 'Unauthorized' });
    }
};

// Public API to get menu items by email/restaurant_id and categoryId without authentication
router.get('/public/:email/:categoryId', (req, res) => {
    const { email, categoryId } = req.params;
    console.log('Fetching menu for:', email, 'Category:', categoryId);
    
    // Function to handle the query with either email or restaurant_id
    const fetchMenuItems = (userEmail) => {
        // Query menu items by user email and categoryId ordered by position
        const menuSql = 'SELECT menuid, name, description, price, half_price FROM menu WHERE email = ? AND categoryid = ? AND show_item = 1 ORDER BY position ASC';
        con.query(menuSql, [userEmail, categoryId], (menuErr, menuResult) => {
            if (menuErr) {
                console.error('Error fetching menu items:', menuErr);
                return res.status(500).json({ error: 'Internal server error' });
            }
            res.json(menuResult);
        });
    };
    
    // Check if email is numeric (restaurant_id for PRO plan)
    if (/^\d+$/.test(email)) {
        // Look up user email by restaurant_id
        const userSql = 'SELECT email FROM users WHERE restaurant_id = ?';
        con.query(userSql, [email], (userErr, userResult) => {
            if (userErr) {
                console.error('Error fetching user by restaurant_id:', userErr);
                return res.status(500).json({ error: 'Internal server error' });
            }
            if (userResult.length === 0) {
                return res.status(404).json({ error: 'User not found' });
            }
            fetchMenuItems(userResult[0].email);
        });
    } else {
        // Use email directly (base plan)
        fetchMenuItems(email);
    }
});

// Add a menu item
router.post('/', authenticateJWT, (req, res) => {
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
});

router.get('/:categoryid', authenticateJWT, (req, res) => {
    const { categoryid } = req.params;
    const email = req.user.email;

    const sql = 'SELECT * FROM menu WHERE email = ? AND categoryid = ? ORDER by position ASC';
    con.query(sql, [email, categoryid], (err, result) => {
        if (err) {
            console.error('Error fetching menu items:', err);
            return res.status(500).send('Internal server error');
        }
        res.json(result);
    });
});

router.delete('/:menuid', authenticateJWT, (req, res) => {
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
});

router.put('/:menuid', authenticateJWT, (req, res) => {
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
});

// Toggle show_item for a menu item
router.post('/toggle-showitem', authenticateJWT, (req, res) => {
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
});
// New route to update menu item positions after drag-and-drop
router.post('/update-positions', authenticateJWT, (req, res) => {
    const email = req.user.email;
    const { positions } = req.body; // positions is an array of { menuid, position }

    if (!Array.isArray(positions)) {
        return res.status(400).json({ error: 'Invalid request data' });
    }

    // Build multiple update queries
    const queries = positions.map(pos => {
        return new Promise((resolve, reject) => {
            const sql = 'UPDATE menu SET position = ? WHERE email = ? AND menuid = ?';
            con.query(sql, [pos.position, email, pos.menuid], (err, result) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(result);
                }
            });
        });
    });

    Promise.all(queries)
        .then(() => {
            res.status(200).json({ message: 'Positions updated successfully' });
        })
        .catch(err => {
            console.error('Error updating positions:', err);
            res.status(500).json({ error: 'Internal server error' });
        });
});

module.exports = router;
