const express = require('express');
const router = express.Router();

// Import route modules
const authRoutes = require('./auth');
const bannerRoutes = require('./banner');
const profileRoutes = require('./profile');
const themeRoutes = require('./theme');
const categoryRoutes = require('./category');
const menuRoutes = require('./menu');
const subscriptionRoutes = require('./subscriptionRoutes');
const tablesRoutes = require('./tables');
const ordersRoutes = require('./orders');
const cartRoutes = require('./cart');
const accessRoutes = require('./access');
const dashboardRoutes = require('./dashboard');
const kitchenRoutes = require('./kitchen');
const analyticsRoutes = require('./analytics');
const feedbackRoutes = require('../services/feedback');
const categoryServiceRoutes = require('../services/categoryService');
const menuServiceRoutes = require('../services/menuservice');

// Mount routes
router.use('/auth', authRoutes);
router.use('/banners', bannerRoutes);
router.use('/profile', profileRoutes);
router.use('/user/theme', themeRoutes);
router.use('/category', categoryRoutes);
router.use('/menu', menuRoutes);
router.use('/subscription', subscriptionRoutes);
router.use('/tables', tablesRoutes);
router.use('/orders', ordersRoutes);
router.use('/cart', cartRoutes);
router.use('/access', accessRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/kitchen', kitchenRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/feedback', feedbackRoutes);

// Legacy service routes (keeping for backward compatibility)
router.use('/category', categoryServiceRoutes);
router.use('/menu', menuServiceRoutes);

module.exports = router;
