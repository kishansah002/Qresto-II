const express = require('express');
const multer = require('multer');
const path = require('path');
const con = require('../connection');

const router = express.Router();
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/categories/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage: storage });

// Endpoint to add a new category
router.post('/', upload.single('category_image'), (req, res) => {
    try {
        const { email, categoryid, categories, special, show_category = 0 } = req.body;
        const categoryImage = req.file ? req.file.filename : null;

        console.log('Received category data:', {
            email, categoryid, categories, special, show_category, categoryImage
        });

        const sql = 'INSERT INTO category (email, categoryid, categories, special, show_category, category_image) VALUES (?, ?, ?, ?, ?, ?)';
        con.query(sql, [email, categoryid, categories, special, show_category, categoryImage], (err, result) => {
            if (err) {
                console.error('Database error:', err);
                return res.status(500).json({ error: err.message });
            }
            console.log('Category added successfully:', result);
            res.status(201).json({ 
                message: 'Category added successfully', 
                categoryid,
                categoryImage
            });
        });
    } catch (error) {
        console.error('Server error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Endpoint to update a category
router.post('/update', upload.single('category_image'), (req, res) => {
    try {
        const { categoryid, categories, special } = req.body;
        const categoryImage = req.file ? req.file.filename : null;

        let sql = 'UPDATE category SET categories = ?, special = ?';
        const params = [categories, special];

        if (categoryImage) {
            sql += ', category_image = ?';
            params.push(categoryImage);
        }

        sql += ' WHERE categoryid = ?';
        params.push(categoryid);

        con.query(sql, params, (err, result) => {
            if (err) {
                console.error('Database error:', err);
                return res.status(500).json({ error: err.message });
            }
            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Category not found' });
            }
            res.status(200).json({ 
                message: 'Category updated successfully',
                categoryid,
                categoryImage
            });
        });
    } catch (error) {
        console.error('Server error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Endpoint to toggle publish status
router.post('/toggle-publish', (req, res) => {
    const { categoryid, show_category } = req.body;

    const sql = 'UPDATE category SET show_category = ? WHERE categoryid = ?';
    con.query(sql, [show_category, categoryid], (err, result) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Category not found' });
        }
        res.status(200).json({ 
            message: 'Publish status updated successfully',
            show_category: show_category 
        });
    });
});

module.exports = router;