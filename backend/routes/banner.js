const express = require('express');
const router = express.Router();
const { authenticateJWT } = require('../middleware/auth');
const { bannerUpload } = require('../config/multer');
const BannerController = require('../controllers/bannerController');

// Public routes
router.get('/public/:email', BannerController.getPublicBanner);

// Protected routes
router.get('/check', authenticateJWT, BannerController.checkBanner);
router.post('/upload', authenticateJWT, bannerUpload.single('banner'), BannerController.uploadBanner);
router.post('/change', authenticateJWT, bannerUpload.single('banner'), BannerController.changeBanner);
router.delete('/delete', authenticateJWT, BannerController.deleteBanner);

module.exports = router;
