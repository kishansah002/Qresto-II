// Global error handlers
process.on('uncaughtException', (err) => {
    console.error("💣 UNCAUGHT EXCEPTION:", err);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error("💥 UNHANDLED PROMISE REJECTION:", reason);
});

// Required modules
const http = require('http');
const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const session = require('express-session');
require('dotenv').config();

// Import configurations
const { corsMiddleware, corsOptions } = require('./config/cors');
const sessionConfig = require('./config/session');
const { globalErrorHandler, multerErrorHandler, unhandledErrorHandler } = require('./middleware/errorHandler');
const { timeoutMiddleware, uploadTimingMiddleware } = require('./middleware/timeout');
const { authenticateJWT } = require('./middleware/auth');
const checkSubscriptionStatus = require('./middleware/checkSubscriptionStatus');

// Import routes
const routes = require('./routes');

// Import database connection
const con = require('./config/database');

// Import session expiry service
const SessionExpiryService = require('./services/sessionExpiryService');
const SubscriptionCron = require('./jobs/subscriptionCron');

// Initialize Express app
const app = express();
const port = process.env.PORT || 3000;

// CORS configuration
app.options('*', corsMiddleware);
app.use(corsMiddleware);

// Static file serving
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
    setHeaders: (res, path) => {
        if (path.endsWith('.jpg') || path.endsWith('.png') || path.endsWith('.jpeg')) {
            res.set('Cache-Control', 'public, max-age=86400');
        }
    }
}));

// Middleware setup
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use(cookieParser());
app.use(session(sessionConfig));

// Timeout middleware
app.use(timeoutMiddleware);

// Error handling middleware
app.use(multerErrorHandler);
app.use(unhandledErrorHandler);

// Upload timing middleware
app.use(uploadTimingMiddleware);

// Public routes (no authentication required)
app.get('/api/user/theme/public/:email', async (req, res) => {
    const email = req.params.email;
    try {
        const [rows] = await con.promise().query('SELECT theme_id FROM user_theme WHERE email = ?', [email]);
        if (rows.length === 0) {
            return res.json({ theme_id: 1 });
        }
        res.json({ theme_id: rows[0].theme_id });
    } catch (err) {
        console.error('Error fetching public user theme:', err);
        res.status(500).json({ message: 'Internal Server Error' });
    }
});

app.get('/api/banners/public/:email', async (req, res) => {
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
});

// Legacy authentication routes (for frontend compatibility)
app.post('/signup', require('./controllers/authController').signup);
app.get('/verify', require('./controllers/authController').verify);
app.post('/login', require('./controllers/authController').login);
app.post('/forgot-password', require('./controllers/authController').forgotPassword);
app.post('/reset-password', require('./controllers/authController').resetPassword);

// Legacy banner routes (for frontend compatibility)
app.get('/api/banners/check', authenticateJWT, require('./controllers/bannerController').checkBanner);
app.post('/upload-banner', authenticateJWT, require('./config/multer').bannerUpload.single('banner'), require('./controllers/bannerController').uploadBanner);
app.post('/change-banner', authenticateJWT, require('./config/multer').bannerUpload.single('banner'), require('./controllers/bannerController').changeBanner);
app.delete('/delete-banner', authenticateJWT, require('./controllers/bannerController').deleteBanner);

// Mount API routes
app.use('/api', routes);

// Mount heartbeat routes (for session activity tracking)
const heartbeatRoutes = require('./routes/heartbeat');
app.use('/api/session', heartbeatRoutes);

// Apply authentication middleware to all /api routes
app.use('/api', authenticateJWT);

// Apply subscription status check middleware
app.use('/api', checkSubscriptionStatus);

// Legacy user route (for frontend compatibility)
app.get('/user', authenticateJWT, require('./controllers/profileController').getUserInfo);

// Protected dashboard route
app.get('/', authenticateJWT, (req, res) => {
    res.json({ message: 'Welcome to the dashboard!' });
});
app.get('/create-menu', authenticateJWT, (req, res) => {
    res.json({ message: 'Welcome to the create menu page!' });
});
// Global error handler (must be last)
app.use(globalErrorHandler);

// Create HTTP server for Socket.IO
const server = http.createServer(app);

// Initialize Socket.IO
const { initializeSocket } = require('./config/socket');
initializeSocket(server);

server.listen(port, () => {
    console.log(`🚀 Server running on port ${port}`);
    console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    
    // Start session expiry checker job (runs every 1 minute)
    SessionExpiryService.startExpiryCheckerJob();

    // Start subscription maintenance job (runs every 1 minute)
    SubscriptionCron.startCronJob(60 * 1000);
});

module.exports = app;
