const express = require('express');
const router = express.Router();
const { authenticateJWT } = require('../middleware/auth');
const MenuController = require('../controllers/menuController');

// Protected routes
router.post('/', authenticateJWT, MenuController.addMenuItem);
router.get('/:categoryid', authenticateJWT, MenuController.getMenuItems);
router.delete('/:menuid', authenticateJWT, MenuController.deleteMenuItem);
router.put('/:menuid', authenticateJWT, MenuController.updateMenuItem);
router.post('/toggle-showitem', authenticateJWT, MenuController.toggleShowItem);

module.exports = router;
