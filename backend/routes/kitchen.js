const express = require('express');
const router = express.Router();
const { authenticateJWT, requireKitchenRole, requireAdminRole } = require('../middleware/auth');
const KitchenController = require('../controllers/kitchenController');

// POST /api/kitchen/login - Kitchen staff login (public, no JWT, returns tokens)
router.post('/login', KitchenController.kitchenLogin);

// GET /api/kitchen - get kitchen user for authenticated restaurant (admin only)
router.get('/', authenticateJWT, requireAdminRole, KitchenController.getKitchenUser);

// POST /api/kitchen - create kitchen user (admin only)
router.post('/', authenticateJWT, requireAdminRole, KitchenController.createKitchenUser);

// PUT /api/kitchen/password - change kitchen password (admin only)
router.put('/password', authenticateJWT, requireAdminRole, KitchenController.changePassword);

// PUT /api/kitchen/status - enable or disable kitchen access (admin only)
router.put('/status', authenticateJWT, requireAdminRole, KitchenController.updateStatus);

module.exports = router;
