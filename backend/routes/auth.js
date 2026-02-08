const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/authController');
const { authenticateJWT } = require('../middleware/auth');

// Public routes (no authentication required)
router.post('/signup', AuthController.signup);
router.get('/verify', AuthController.verify);
router.post('/login', AuthController.login);
router.post('/refresh-token', AuthController.refreshToken);
router.post('/forgot-password', AuthController.forgotPassword);
router.post('/reset-password', AuthController.resetPassword);

// Protected routes (authentication required)
router.post('/logout', authenticateJWT, AuthController.logout);

module.exports = router;
