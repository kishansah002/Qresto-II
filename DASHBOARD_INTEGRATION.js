/**
 * Dashboard Integration Guide
 * 
 * This file documents how to integrate the new dashboard with existing order placement
 */

// ============================================
// 1. ORDER PLACEMENT INTEGRATION
// ============================================
// When a customer places an order (in NewMenuTheme or Cart), emit Socket events:

// In cartService.js or orderService.js, after order is created:
const { emitNewOrder } = require('./config/socket');

// After order is saved to database:
emitNewOrder(restaurantId, {
  order_id: order.id,
  table_number: tableNumber,
  status: 'placed',
  created_at: new Date(),
  itemCount: cartItems.length,
  orderTotal: cartTotal
});

// ============================================
// 2. KITCHEN STATUS UPDATE INTEGRATION  
// ============================================
// When kitchen updates order status:

const { emitOrderStatusUpdate } = require('./config/socket');

// After updating orders.status to 'preparing' or 'prepared':
emitOrderStatusUpdate(restaurantId, {
  order_id: orderId,
  status: 'preparing', // or 'prepared'
  itemCount: items.length,
  orderTotal: total
});

// ============================================
// 3. TABLE SESSION INTEGRATION
// ============================================
// When table session status changes:

const { emitSessionStatusUpdate } = require('./config/socket');

// After updating table_sessions.status:
emitSessionStatusUpdate(restaurantId, {
  table_number: tableNumber,
  status: 'closed' // or 'orderPlaced', 'active', etc.
});

// ============================================
// 4. FRONTEND SOCKET CONNECTION
// ============================================
// The Dashboard component automatically:
// 1. Connects to Socket.io
// 2. Joins dashboard room with restaurantId
// 3. Listens to: new_order, order_status_update, session_status_update
// 4. Updates table grid in real-time

// ============================================
// 5. DATABASE SETUP CHECKLIST
// ============================================
// Run these migrations:
//
// 1. Create table_sessions table:
//    node backend/migrations/create-table-sessions.js
//
// 2. Add columns to orders table:
//    node backend/migrations/update-orders-for-dashboard.js
//
// Verify tables:
// SELECT * FROM table_sessions;
// SELECT id, table_number, status FROM orders;

// ============================================
// 6. TESTING CHECKLIST
// ============================================
/*
□ Database tables created
□ Backend server running (npm run start or npm run dev)
□ Frontend server running (npm run dev)
□ Navigate to /dashboard (need to be logged in)
□ Verify table grid displays
□ Scan table QR code
□ Add items to cart and place order
□ Dashboard should show red box + popup with sound
□ Click "Accept" - box becomes blue, sidebar opens
□ Click "Decline" - box becomes white, order cancelled
□ Click "Decide Later" - box stays red, can click again
□ In sidebar, click "Print Bill" - closes table (white)
□ Open multiple dashboard tabs
□ Place order - should sync across all tabs instantly
*/

// ============================================
// 7. REQUIRED CHANGES TO EXISTING CODE
// ============================================

// In backend/controllers/orderController.js (or similar):
// Add after creating new order:
/*
const { emitNewOrder } = require('../config/socket');

if (order) {
  emitNewOrder(restaurantId, {
    order_id: order.id,
    table_number: tableNumber,
    status: 'placed',
    created_at: new Date(),
    itemCount: items.length,
    orderTotal: total
  });
}
*/

// In frontend services (where orders are placed):
// Ensure order placement includes table_number and sets status to 'placed'
// REST API call should POST to orders endpoint

// ============================================
// 8. DEBUGGING TIPS
// ============================================

// Check Socket.io connection in browser console:
// > Socket.IO client version: ...
// > If error, check CORS and socket origin in backend/config/socket.js

// Check database inserts:
// mysql> SELECT * FROM table_sessions WHERE table_number = 1;
// mysql> SELECT id, table_number, status FROM orders ORDER BY id DESC LIMIT 5;

// Check emitted events in console:
// Backend: 📢 Broadcasting new_order to dashboard room...
// Frontend: Console → Network → Messages → See 'new_order' event

// Check table color logic:
// Dashboard.jsx > getTableColor() function
// Verify order.status is being set correctly

// ============================================
// 9. COMMON ISSUES & FIXES
// ============================================

// Issue: Dashboard shows blank/no tables
// Fix: Verify user has restaurant_id set in database
//      Verify tables created in `tables` table

// Issue: New order popup doesn't show
// Fix: Check Socket.io connected (browser console)
//      Check order created with status='placed'
//      Verify emitNewOrder() called in backend

// Issue: Real-time updates not syncing
// Fix: Verify Socket.io room name is dashboard-{restaurantId}
//      Check browser Network tab for WebSocket connection
//      Verify both frontend and backend are on same origin/port

// Issue: Sidebar doesn't open
// Fix: Check order has orderId
//      Check order.status is 'accepted' or 'preparing' or 'prepared'
//      Verify getOrderDetails() returns data

// ============================================
// 10. OPTIONAL ENHANCEMENTS
// ============================================

// 1. Add order notifications to Home page
// 2. Send SMS when order placed (integrate Twilio)
// 3. Send email bill (integrate SendGrid)
// 4. Add kitchen display system (KDS) for chefs
// 5. Add table analytics/reports
// 6. Implement table merge/split
// 7. Add waiter assignment
// 8. Multi-restaurant support
// 9. Payment integration
// 10. Staff roles and permissions

module.exports = {
  documentation: "See DASHBOARD_SETUP_GUIDE.md and DASHBOARD_QUICK_REFERENCE.md"
};
