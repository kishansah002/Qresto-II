const express = require('express');
const router = express.Router();
const { authenticateJWT } = require('../middleware/auth');
const ProfileController = require('../controllers/profileController');

// All routes require authentication
router.get('/', authenticateJWT, ProfileController.getProfile);
router.get('/status', authenticateJWT, ProfileController.getProfileStatus);
router.get('/token', authenticateJWT, ProfileController.getVerificationToken);
router.put('/', authenticateJWT, ProfileController.updateProfile);
router.get('/subscription', authenticateJWT, ProfileController.getSubscription);
router.get('/user', authenticateJWT, ProfileController.getUserInfo);

module.exports = router;
