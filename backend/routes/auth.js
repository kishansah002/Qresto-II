const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/authController');

// Public routes (no authentication required)
router.post('/signup', AuthController.signup);
router.get('/verify', AuthController.verify);
router.post('/login', AuthController.login);
router.post('/forgot-password', AuthController.forgotPassword);
router.post('/reset-password', AuthController.resetPassword);

module.exports = router;
