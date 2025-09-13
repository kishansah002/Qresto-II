const express = require('express');
const router = express.Router();
const { authenticateJWT } = require('../middleware/auth');
const CategoryController = require('../controllers/categoryController');

// Protected routes
router.get('/user', authenticateJWT, CategoryController.getUserEmail);
router.get('/:email', authenticateJWT, CategoryController.getUserCategories);
router.post('/delete', authenticateJWT, CategoryController.deleteCategory);
router.post('/update', authenticateJWT, CategoryController.updateCategory);
router.post('/toggle-publish', authenticateJWT, CategoryController.togglePublishStatus);

module.exports = router;
