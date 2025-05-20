const express = require('express');
const multer = require('multer');
const path = require('path');
const con = require('../connection');
const fs = require('fs');
const router = express.Router();

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, path.join(__dirname, '..', 'uploads', 'categories'));
    },
    filename: function (req, file, cb) {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, uniqueSuffix + path.extname(file.originalname));
    }
  });
  const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  });

router.use((req, res, next) => {
    req.setTimeout(300000); // 5 mins
    res.setTimeout(300000);
    next();
  });
// Public API to get categories by verificationToken without authentication
router.get('/public/:verificationToken', (req, res) => {
    console.log("aaya isme hai");
    const verificationToken = req.params.verificationToken;
    // Query to find user email and cafeName by verificationToken
    const userSql = 'SELECT email, cafeName FROM users WHERE verificationToken = ? AND isVerified = 1';
    con.query(userSql, [verificationToken], (userErr, userResult) => {
        if (userErr) {
            console.error('Error fetching user by verificationToken:', userErr);
            return res.status(500).json({ error: 'Internal server error' });
        }
        if (userResult.length === 0) {
            // Return empty array instead of 404 to avoid frontend errors
            return res.json([]);
        }

        const email = userResult[0].email;
        const cafeName = userResult[0].cafeName || '';

        // Query categories by user email ordered by position
        const categorySql = 'SELECT categoryid, categories, special, category_image, show_category, total_price FROM category WHERE email = ? AND show_category = 1 ORDER BY position ASC';
        con.query(categorySql, [email], (catErr, catResult) => {
            if (catErr) {
                console.error('Error fetching categories:', catErr);
                return res.status(500).json({ error: 'Internal server error' });
            }

            let categories = [];
            if (catResult.length > 0) {
                try {
                    categories = catResult.map(row => ({
                        categoryid: row.categoryid,
                        categories: row.categories,
                        special: row.special,
                        category_image: row.category_image,
                        show_category: row.show_category,
                        total_price: row.total_price,
                        email: email,
                        cafeName: cafeName
                    }));
                } catch (e) {
                    console.error('Error parsing categories:', e);
                }
            }
            res.json(categories);
        });
    });
});

// Endpoint to add a new category
router.post('/', (req, res) => {
    console.log("Aa raha hai");
    upload.single('category_image')(req, res,(err) => {
        console.log("📥 Inside multer callback");
      if (err instanceof multer.MulterError) {
        console.log("ye hai error "+err);
        console.error("📛 Multer error:", err);
        return res.status(400).json({ error: "Multer error: " + err.message });
      } else if (err) {
        console.log("ye hai error "+err);
        console.error("📛 Unknown error during upload:", err);
        return res.status(500).json({ error: "Unknown error: " + err.message });
      }else {
        console.log("koi error nahi");
      }
  
      // ✅ Yaha tabhi aayega jab upload successful ho
      console.log("✅ adding start....");
  
      try {
        let { email, categoryid, categories, special, show_category = 0, total_price } = req.body;
        special = parseInt(special) || 0;
        show_category = parseInt(show_category) || 0;
        total_price = parseFloat(total_price) || 0;
        const categoryImage = req.file ? req.file.filename : null;
  
        console.log("📦 Request Data:", {
          email, categoryid, categories, special, show_category, total_price, categoryImage
        });
  
        const sql = 'INSERT INTO category (email, categoryid, categories, special, show_category, category_image, total_price) VALUES (?, ?, ?, ?, ?, ?, ?)';
        con.query(sql, [email, categoryid, categories, special, show_category, categoryImage, total_price], (err, result) => {
          if (err) {
            console.error("🧨 DB Error:", err);
            return res.status(500).json({ error: err.message });
          }
          console.log("✅ Category inserted:", result);
          return res.status(201).json({
            message: 'Category added successfully',
            categoryid,
            categoryImage
          });
        });
  
      } catch (e) {
        console.error("💥 Server error after multer:", e);
        res.status(500).json({ error: 'Internal server error' });
      }
    });
  });
  
// Endpoint to update a category
router.post('/update', (req, res) => {
    upload.single('category_image')(req, res, (err) => {
      if (err) {
        // Multer error (file size, invalid file, etc)
        console.error('Multer error:', err);
        return res.status(400).json({ error: err.message });
      }
  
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
  
            if (oldImage) {
              const oldImagePath = path.join(__dirname, '..', 'uploads', 'categories', oldImage);
              try {
                fs.unlinkSync(oldImagePath);
                console.log('Deleted old image file:', oldImagePath);
              } catch (unlinkErr) {
                console.error('Error deleting old image file:', unlinkErr);
                // continue without failing request
              }
            }
  
            // Update with new image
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
          // Update without new image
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
/* Add new route to update category positions */
router.post('/update-positions', (req, res) => {
    const { email, positions } = req.body; // positions is an array of { categoryid, position }

    if (!email || !Array.isArray(positions)) {
        return res.status(400).json({ error: 'Invalid request data' });
    }

    // Build multiple update queries
    const queries = positions.map(pos => {
        return new Promise((resolve, reject) => {
            const sql = 'UPDATE category SET position = ? WHERE email = ? AND categoryid = ?';
            con.query(sql, [pos.position, email, pos.categoryid], (err, result) => {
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

/* New route to reorder categories - accepts array of {categoryid, order} */
router.post('/reorder', (req, res) => {
    const positions = req.body; // expecting array of { categoryid, order }

    if (!Array.isArray(positions)) {
        return res.status(400).json({ error: 'Invalid request data' });
    }

    // Build multiple update queries
    const queries = positions.map(pos => {
        return new Promise((resolve, reject) => {
            const sql = 'UPDATE category SET position = ? WHERE categoryid = ?';
            con.query(sql, [pos.order, pos.categoryid], (err, result) => {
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
            res.status(200).json({ message: 'Category order updated successfully' });
        })
        .catch(err => {
            console.error('Error updating category order:', err);
            res.status(500).json({ error: 'Internal server error' });
        });
});
module.exports = router;