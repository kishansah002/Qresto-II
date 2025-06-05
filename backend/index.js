process.on('uncaughtException', (err) => {
    console.log("kuch toh hai");
    console.error("💣 UNCAUGHT EXCEPTION:", err);
  });
  
  process.on('unhandledRejection', (reason, promise) => {
    console.log("kuch toh hai");
    console.error("💥 UNHANDLED PROMISE REJECTION:", reason);
  });

// Required Modules
const https = require('https');
const express = require('express');
const mysql = require('mysql2');
const bodyParser = require('body-parser');
const cors = require('cors');
const con = require('./connection'); // Your database connection
const categoryService = require('./services/categoryService');
const feedbackService = require('./services/feedback');
const nodemailer = require('nodemailer');
const uuid = require('uuid');
const multer = require('multer');
const path = require('path');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const menuService = require('./services/menuservice');
// const { createClient } = require('redis'); // Redis client import
// const RedisStore = require('connect-redis').default; // Proper RedisStore import
const port = process.env.PORT;
require('dotenv').config();
const secretKey = process.env.SECRET_KEY;
const app = express();
app.options('*', cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
  }));
  
// const redisClient = createClient({
//     url: 'redis://localhost:6379', // Redis URL
// });

// redisClient.on('error', (err) => {
//     console.error('❌ Redis Connection Error:', err);
// });

// redisClient.connect()
//     .then(() => console.log('✅ Connected to Redis successfully!'))
//     .catch((err) => console.error('❌ Redis Connection Error:', err));

// Middleware to check JWT token
const authenticateJWT = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (authHeader) {
        const token = authHeader.split(' ')[1];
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

// CORS Configuration
const allowedOrigins = [process.env.FRONTEND_URL,'https://app.qresto.in'];
app.use(cors({
    origin: function (origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
}));

// Serve static files from uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
    setHeaders: (res, path) => {
        if (path.endsWith('.jpg') || path.endsWith('.png') || path.endsWith('.jpeg')) {
            res.set('Cache-Control', 'public, max-age=86400');
        }
    }
}));
// Middleware for session handling
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use(cookieParser());
//server
// app.use(session({
//     store: new RedisStore({
//         client: redisClient,
//         ttl: 86400 // 1 day in seconds
//     }),
//     secret: secretKey,
//     resave: false,
//     saveUninitialized: false,
//     cookie: {
//         secure: false,
//         maxAge: 1000 * 60 * 60 * 24
//     }
// }));
//local
app.use(session({
    secret: 'secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        maxAge: 1000 * 60 * 60 * 24
    }
}));
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ message: 'Unexpected server error' });
  });
// Use category service routes
app.get('/api/user/theme/public/:email', async (req, res) => {
    const email = req.params.email;
    try {
        const [rows] = await con.promise().query('SELECT theme_id FROM user_theme WHERE email = ?', [email]);
        if (rows.length === 0) {
            // If no theme set, default to 1
            return res.json({ theme_id: 1 });
        }
        res.json({ theme_id: rows[0].theme_id });
    } catch (err) {
        console.error('Error fetching public user theme:', err);
        res.status(500).json({ message: 'Internal Server Error' });
    }
});

app.get('/api/banners/public/:email', async (req, res) => {
    const email = req.params.email;
    try {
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
});

app.use('/api/category', categoryService);
app.use('/api/menu', menuService);
app.use('/api/feedback', feedbackService);

const checkSubscriptionStatus = require('./middleware/checkSubscriptionStatus');

app.use('/api', authenticateJWT);

// Apply checkSubscriptionStatus middleware globally after authenticateJWT middleware
app.use('/api', checkSubscriptionStatus);
// Configure Multer for file uploads
app.use((req, res, next) => {
    req.setTimeout(300000); // 5 mins
    res.setTimeout(300000);
    next();
  });
const bannerStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/banners');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({
    storage: bannerStorage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB increased limit
    fileFilter: (req, file, cb) => {
      if (file.mimetype.startsWith('image/')) cb(null, true);
      else cb(new Error('Only images allowed'));
    }
  });

// Error handling middleware for multer errors
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        console.error('Multer error:', err);
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({ message: 'File too large. Max 10MB allowed.' });
        }
        return res.status(400).json({ message: 'File upload error.', error: err.message });
    }
    next(err);
});

// Global error handler middleware to catch all errors
app.use((err, req, res, next) => {
    console.error('Global error handler caught an error:', err);
    if (!res.headersSent) {
        res.status(500).json({ message: 'Internal Server Error', error: err.message || err.toString() });
    } else {
        next(err);
    }
});
con.getConnection(err => {
    if (err) throw err;
    console.log('Connected to database');
});

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: 'qresto00@gmail.com',
        pass: process.env.EMAIL_PASS
    }
});

app.post('/signup', async (req, res) => {
    const { cafename, email, phone_number, address, password } = req.body;
    const verificationToken = uuid.v4();
    const signupDate = new Date();
    const startDate = signupDate;
    const endDate = new Date(startDate.getTime() + 60 * 24 * 60 * 60 * 1000); // 30 days later
    const activeStatus = 1;
    console.log(verificationToken);
    const sql = 'INSERT INTO users (email, cafename, phone_number, address, password, verificationToken, signupdate, startdate, enddate, active_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';

    try {
        await con.promise().query(sql, [email, cafename, phone_number, address, password, verificationToken, signupDate, startDate, endDate, activeStatus]);

        res.json({ message: 'Registration successful! Please check your email to verify your account before logging in.' });

        const emailService = require('./services/emailService');
        const emailResult = await emailService.sendVerificationEmail(email, verificationToken);
        
        if (!emailResult.success) {
            console.error('Failed to send verification email:', {
                error: emailResult.error.message,
                email: email,
                timestamp: new Date().toISOString()
            });
            // Consider adding to a retry queue here
        }
    } catch (err) {
        console.error('Error executing query:', err);
        if (err.code === 'ER_DUP_ENTRY') {
            res.status(400).json({ message: 'Email already exists' });
        } else {
            res.status(500).json({ message: 'Internal Server Error' });
        }
    }
});

app.get('/verify', async (req, res) => {
    const { token } = req.query;
    const sql = 'SELECT * FROM users WHERE verificationToken = ?';

    try {
        const [results] = await con.promise().query(sql, [token]);
        if (results.length === 0) {
            return res.status(400).send('Invalid or expired token.');
        }

        const updateQuery = 'UPDATE users SET isVerified = true WHERE email = ?';
        await con.promise().query(updateQuery, [results[0].email]);

        res.redirect(`${process.env.FRONTEND_URL}/email-verified?token=${token}`);
    } catch (err) {
        console.error('Error updating verification status:', err);
        res.status(500).send('Error updating verification status.');
    }
});

app.post('/login', async (req, res) => {
    const { email, password } = req.body;
    const sql = 'SELECT * FROM users WHERE email = ? AND password = ?';

    try {
        const [result] = await con.promise().query(sql, [email, password]);
        if (result.length > 0) {
            const user = result[0];
            if (!user.isVerified) {
                return res.status(401).json({ message: 'Please verify your email before logging in.' });
            }

            // Generate JWT token
            const token = jwt.sign({ id: user.id, email: user.email }, secretKey);
            res.json({ message: 'Login successful', token });
        } else {
            res.status(401).json({ message: 'Invalid email or password' });
        }
    } catch (err) {
        console.error('Error executing query:', err);
        res.status(500).json({ message: 'Internal Server Error' });
    }
});
app.post('/forgot-password', async (req, res) => {
    const { email } = req.body;
    const verificationToken = uuid.v4();
    const sql = 'UPDATE users SET verificationToken = ? WHERE email = ?';

    try {
        const [results] = await con.promise().query(sql, [verificationToken, email]);
        if (results.affectedRows === 0) {
            return res.status(400).json({ message: 'Email not found.' });
        }

        res.json({ message: 'Password reset link sent to your email.' });

        const resetLink = `${process.env.FRONTEND_URL}/reset-password?token=${verificationToken}`;

        setImmediate(() => {
            const mailOptions = {
                from: 'QResto00@gmail.com',
                to: email,
                subject: 'Password Reset',
                text: `Please click the following link to reset your password: ${resetLink}`
            };

            transporter.sendMail(mailOptions, (error, info) => {
                if (error) {
                    console.error('Error sending email:', error);
                }
            });
        });

    } catch (err) {
        console.error('Error executing query:', err);
        res.status(500).json({ message: 'Internal Server Error' });
    }
});

app.post('/reset-password', async (req, res) => {
    const { token, newPassword } = req.body;
    const sql = 'SELECT * FROM users WHERE verificationToken = ?';

    try {
        const [rows] = await con.promise().query(sql, [token]);

        if (rows.length === 0) {
            return res.status(400).json({ message: 'Invalid or expired token.' });
        }

        const updateSql = 'UPDATE users SET password = ? WHERE verificationToken = ?';
        await con.promise().query(updateSql, [newPassword, token]);

        res.json({ message: 'Password reset successfully.' });
    } catch (err) {
        console.error('Error executing query:', err.message);
        res.status(500).json({ message: 'Internal Server Error', error: err.message });
    }
});
//checking existense banner
app.get('/api/banners/check', authenticateJWT, async (req, res) => {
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
});
app.use((req, res, next) => {
    req.uploadStart = Date.now(); // Record start time before multer runs
    console.log("start = "+req.uploadStart);
    next();
});
// Route to handle banner upload
app.post('/upload-banner', authenticateJWT, upload.single('banner'), async (req, res) => {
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
});

// Change Banner
app.post('/change-banner', authenticateJWT, upload.single('banner'), async (req, res) => {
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
});
// Route to handle banner deletion
app.delete('/delete-banner', authenticateJWT, async (req, res) => {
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
});
//category page...........................................................................................
// Add or update categories for a user
// app.post('/api/category', authenticateJWT, uploadCategory.single('category_image'), (req, res) => {
//     console.log("adding Start....");
//     let { email, categories, special, total_price } = req.body;
//     special = parseInt(special);
//     if (isNaN(special)) special = 0;
//     total_price = parseFloat(total_price);
//     if (isNaN(total_price)) total_price = 0;
//     const categoryid = uuid.v4();
//     const imagePath = req.file ? req.file.filename : null; // Just store filename, not full path

//     console.log('Adding Category:', { email, categoryid, categories, special, total_price, imagePath });

//     const sql = `INSERT INTO category (email, categories, special, categoryid, category_image, total_price) 
//                  VALUES (?, ?, ?, ?, ?, ?)`;
//     con.query(sql, [email, categories, special, categoryid, imagePath, total_price], (err, result) => {
//         if (err) {
//             console.error('Error adding category:', err);
//             // Delete the uploaded file if DB operation fails
//             if (req.file) {
//                 fs.unlinkSync(req.file.path);
//             }
//             console.log("ye hai category error");
//             return res.status(500).json({ message: 'Internal server error', error: err.message });
//         }
//         res.json({ 
//             message: 'Category added successfully',
//             categoryid,
//             imagePath
//         });
//     });
// });


// Get categories for a user

app.get('/api/category/user', authenticateJWT, (req, res) => {
    try {
        const email = req.user.email;
        console.log('Fetched User Email:', email); // Debug log
        res.json({ email });
    } catch (error) {
        console.error('Failed to fetch user details:', error); // Log the error
        res.status(500).json({ error: 'Failed to fetch user details' });
    }
});


app.get('/api/category/:email', authenticateJWT, (req, res) => {
    const email = req.params.email;
    console.log('Fetching categories for email:', email); // Debug log

    const sql = 'SELECT categoryid, categories, special, category_image, show_category, total_price FROM category WHERE email = ? ORDER BY position ASC';
    con.query(sql, [email], (err, result) => {
        if (err) {
            console.error('Error fetching categories:', err);
            return res.status(500).send('Internal server error');
        }

        let categories = [];
        if (result.length > 0) {
            try {
                // Loop through results to collect all categories along with categoryid and category_image
                categories = result.map(row => ({
                    categoryid: row.categoryid,
                    categories: row.categories,
                    special: row.special,
                    category_image: row.category_image,
                    show_category: row.show_category,
                    total_price: row.total_price
                }));
                console.log('Parsed Categories:', categories); // Debug log
            } catch (e) {
                console.error('Error parsing categories:', e);
            }
        } else {
            console.log('No categories found for email:', email); // Debug log
        }
        res.json(categories);
    });
});




// Delete a category for a user
app.post('/api/category/delete', authenticateJWT, (req, res) => {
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
});

// Menu routes
app.post('/api/menu', authenticateJWT, (req, res) => {
    const { categoryid, name, price } = req.body;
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
        const insertSql = `INSERT INTO menu (email, categoryid, name, price) 
                         VALUES (?, ?, ?, ?)`;
        con.query(insertSql, [email, categoryid, name, price], (err, result) => {
            if (err) {
                console.error('Error adding menu item:', err);
                return res.status(500).send('Internal server error');
            }
            res.send('Menu item added successfully');
        });
    });
});

app.get('/api/menu/:categoryid', authenticateJWT, (req, res) => {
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
});

app.delete('/api/menu/:menuid', authenticateJWT, (req, res) => {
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

app.put('/api/menu/:menuid', authenticateJWT, (req, res) => {
    const { menuid } = req.params;
    const { name, price } = req.body;
    const email = req.user.email;

    const sql = 'UPDATE menu SET name = ?, price = ? WHERE email = ? AND menuid = ?';
    con.query(sql, [name, price, email, menuid], (err, result) => {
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

// Get complete user profile with banner
app.get('/api/profile', authenticateJWT, async (req, res) => {
    const email = req.user.email;
    
    try {
        // Get user data
        const [userData] = await con.promise().query(
            'SELECT email, cafename, phone_number, address, signupDate, enddate FROM users WHERE email = ?', 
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
});

// New endpoint to get active_status
app.get('/api/profile/status', authenticateJWT, async (req, res) => {
    const email = req.user.email;

    try {
        const [rows] = await con.promise().query(
            'SELECT active_status FROM users WHERE email = ?',
            [email]
        );

        if (rows.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.json({ active_status: rows[0].active_status });
    } catch (err) {
        console.error('Error fetching active_status:', err);
        res.status(500).json({ message: 'Internal server error' });
    }
});

app.get('/api/profile/token', authenticateJWT, async (req, res) => {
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
});

// Update user profile
app.put('/api/profile', authenticateJWT, async (req, res) => {
    const email = req.user.email;
    const { cafename, phone_number, address } = req.body;

    try {
        await con.promise().query(
            'UPDATE users SET cafename = ?, phone_number = ?, address = ? WHERE email = ?',
            [cafename, phone_number, address, email]
        );
        res.json({ message: 'Profile updated successfully' });
    } catch (err) {
        console.error('Error updating profile:', err);
        res.status(500).json({ message: 'Internal server error' });
    }
});
//
//update category
app.post('/api/category/update', authenticateJWT, (req, res) => {
    let { categoryid, categories, special, total_price } = req.body;
    special = parseInt(special);
    if (isNaN(special)) special = 0;
    total_price = parseFloat(total_price);
    if (isNaN(total_price)) total_price = 0;
    console.log('Updating Category:', { categoryid, categories, special, total_price });

    const sql = 'UPDATE category SET categories = ?, special = ?, total_price = ? WHERE categoryid = ?';
    con.query(sql, [categories, special, total_price, categoryid], (err, result) => {
        if (err) {
            console.error('Error updating category:', err);
            return res.status(500).send('Internal server error');
        }
        res.send('Category updated...');
    });
});

// Add toggle publish endpoint
app.post('/api/category/toggle-publish', authenticateJWT, async (req, res) => {
    const { categoryid, show_category } = req.body;
    const email = req.user.email;

    try {
        console.log('API called with data:', { categoryid, show_category, email });

        // Fetch the user's active status
        const [rows] = await con.promise().query(
            'SELECT active_status FROM users WHERE email = ?',
            [email]
        );
        console.log('Database response:', rows);

        // Check if user is found
        if (!rows || rows.length === 0) {
            console.log('User not found in database.');
            return res.status(404).json({ message: 'User not found' });
        }

        // Log the fetched active_status
        console.log('Fetched active_status:', rows[0].active_status);

        // Check if the user's subscription is expired
        if (parseInt(rows[0].active_status) === 0) {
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
});





app.post('/api/menu/toggle-showitem', authenticateJWT, (req, res) => {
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

// Protected routes........................................................................................

app.get('/', authenticateJWT, (req, res) => {
    res.json({ message: 'Welcome to the dashboard!' });
});
app.get('/user', authenticateJWT, (req, res) => {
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
});

app.get('/api/user/subscription', authenticateJWT, (req, res) => {
    const userEmail = req.user.email;
    const sql = 'SELECT enddate FROM users WHERE email = ?';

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
});

// Get user's theme_id
app.get('/api/user/theme', authenticateJWT, async (req, res) => {
    const email = req.user.email;
    try {
        const [rows] = await con.promise().query('SELECT theme_id FROM user_theme WHERE email = ?', [email]);
        if (rows.length === 0) {
            // If no theme set, default to 1
            return res.json({ theme_id: 1 });
        }
        res.json({ theme_id: rows[0].theme_id });
    } catch (err) {
        console.error('Error fetching user theme:', err);
        res.status(500).json({ message: 'Internal Server Error' });
    }
});

// Public API to get theme_id by email without authentication
app.get('/api/user/theme/public/:email', async (req, res) => {
    const email = req.params.email;
    try {
        const [rows] = await con.promise().query('SELECT theme_id FROM user_theme WHERE email = ?', [email]);
        if (rows.length === 0) {
            // If no theme set, default to 1
            return res.json({ theme_id: 1 });
        }
        res.json({ theme_id: rows[0].theme_id });
    } catch (err) {
        console.error('Error fetching public user theme:', err);
        res.status(500).json({ message: 'Internal Server Error' });
    }
});

// Update or insert user's theme_id
app.post('/api/user/theme', authenticateJWT, async (req, res) => {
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
});
app.use((err, req, res, next) => {
    console.error('🔥 Unhandled error:', err);
    res.status(500).json({ error: 'Something broke!' });
    
  });
app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});
