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
        let { email, categoryid, categories, special, show_category = 0, total_price } = req.body;
        special = parseInt(special);
        if (isNaN(special)) special = 0;
        show_category = parseInt(show_category);
        if (isNaN(show_category)) show_category = 0;
        total_price = parseFloat(total_price);
        if (isNaN(total_price)) total_price = 0;
        const categoryImage = req.file ? req.file.filename : null;

        console.log('Received category data:', {
            email, categoryid, categories, special, show_category, total_price, categoryImage
        });

        const sql = 'INSERT INTO category (email, categoryid, categories, special, show_category, category_image, total_price) VALUES (?, ?, ?, ?, ?, ?, ?)';
        con.query(sql, [email, categoryid, categories, special, show_category, categoryImage, total_price], (err, result) => {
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

const fs = require('fs');

// Endpoint to update a category
router.post('/update', upload.single('category_image'), (req, res) => {
    try {
        let { categoryid, categories, special, total_price } = req.body;
        special = parseInt(special);
        if (isNaN(special)) special = 0;
        total_price = parseFloat(total_price);
        if (isNaN(total_price)) total_price = 0;
        const categoryImage = req.file ? req.file.filename : null;

        if (categoryImage) {
            // Fetch old image filename
            const selectSql = 'SELECT category_image FROM category WHERE categoryid = ?';
            con.query(selectSql, [categoryid], (selectErr, selectResult) => {
                if (selectErr) {
                    console.error('Database error:', selectErr);
                    return res.status(500).json({ error: selectErr.message });
                }
                if (selectResult.length === 0) {
                    return res.status(404).json({ error: 'Category not found' });
                }

                const oldImage = selectResult[0].category_image;

                // Delete old image file if exists
                if (oldImage) {
                    const oldImagePath = path.join(__dirname, '..', 'uploads', 'categories', oldImage);
                    fs.unlink(oldImagePath, (unlinkErr) => {
                        if (unlinkErr) {
                            console.error('Error deleting old image file:', unlinkErr);
                            // Not returning error here to avoid failing the whole request
                        } else {
                            console.log('Deleted old image file:', oldImagePath);
                        }
                    });
                }

                // Proceed with update after deleting old image
                let sql = 'UPDATE category SET categories = ?, special = ?, total_price = ?, category_image = ? WHERE categoryid = ?';
                const params = [categories, special, total_price, categoryImage, categoryid];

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
            });
        } else {
            // No new image uploaded, update other fields only
            let sql = 'UPDATE category SET categories = ?, special = ?, total_price = ? WHERE categoryid = ?';
            const params = [categories, special, total_price, categoryid];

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
                    categoryid
                });
            });
        }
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

router.post('/delete', (req, res) => {
    const { categoryid } = req.body;

    // First, get the category image filename from the database
    const selectSql = 'SELECT category_image FROM category WHERE categoryid = ?';
    con.query(selectSql, [categoryid], (selectErr, selectResult) => {
        if (selectErr) {
            console.error('Database error:', selectErr);
            return res.status(500).json({ error: selectErr.message });
        }
        if (selectResult.length === 0) {
            return res.status(404).json({ error: 'Category not found' });
        }

        const categoryImage = selectResult[0].category_image;

        // Delete the category record from the database
        const deleteSql = 'DELETE FROM category WHERE categoryid = ?';
        con.query(deleteSql, [categoryid], (deleteErr, deleteResult) => {
            if (deleteErr) {
                console.error('Database error:', deleteErr);
                return res.status(500).json({ error: deleteErr.message });
            }
            if (deleteResult.affectedRows === 0) {
                return res.status(404).json({ error: 'Category not found' });
            }

            // Delete the image file if it exists
            if (categoryImage) {
                const imagePath = path.join(__dirname, '..', 'uploads', 'categories', categoryImage);
                fs.unlink(imagePath, (unlinkErr) => {
                    if (unlinkErr) {
                        console.error('Error deleting image file:', unlinkErr);
                        // Not returning error here to avoid failing the whole request
                    } else {
                        console.log('Deleted image file:', imagePath);
                    }
                });
            }

            res.status(200).json({ message: 'Category and image deleted successfully' });
        });
    });
});
module.exports = router;