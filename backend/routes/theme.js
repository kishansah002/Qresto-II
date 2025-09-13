const express = require('express');
const router = express.Router();
const { authenticateJWT } = require('../middleware/auth');
const ThemeController = require('../controllers/themeController');

// Public routes
router.get('/public/:email', ThemeController.getPublicUserTheme);

// Protected routes
router.get('/', authenticateJWT, ThemeController.getUserTheme);
router.post('/', authenticateJWT, ThemeController.updateUserTheme);

module.exports = router;
