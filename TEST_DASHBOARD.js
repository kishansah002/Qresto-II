/**
 * Dashboard Testing Script
 * Run this to verify the dashboard is working correctly
 */

const http = require('http');

console.log('🧪 Qresto Dashboard Testing Guide\n');
console.log('=====================================\n');

// Step 1: Database
console.log('STEP 1: Database Setup');
console.log('─────────────────────');
console.log('Run these commands in MySQL:');
console.log('');
console.log('  CREATE TABLE table_sessions (');
console.log('    id INT PRIMARY KEY AUTO_INCREMENT,');
console.log('    restaurant_id INT NOT NULL,');
console.log('    table_number INT NOT NULL,');
console.log('    session_id VARCHAR(255) UNIQUE NOT NULL,');
console.log('    status ENUM("active","expired","closed","orderPlaced") DEFAULT "active",');
console.log('    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,');
console.log('    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,');
console.log('    UNIQUE KEY unique_restaurant_table (restaurant_id, table_number)');
console.log('  );');
console.log('');
console.log('  ALTER TABLE orders ADD COLUMN (');
console.log('    table_number INT,');
console.log('    status ENUM("placed","accepted","cancelled","preparing","prepared","paid") DEFAULT "placed"');
console.log('  );');
console.log('\n');

// Step 2: Migrations
console.log('STEP 2: Run Migrations');
console.log('─────────────────────');
console.log('$ node backend/migrations/create-table-sessions.js');
console.log('$ node backend/migrations/update-orders-for-dashboard.js');
console.log('\n');

// Step 3: Start servers
console.log('STEP 3: Start Services');
console.log('────────────────────');
console.log('Terminal 1:');
console.log('$ cd backend');
console.log('$ npm start');
console.log('');
console.log('Terminal 2:');
console.log('$ cd frontend');
console.log('$ npm run dev');
console.log('\n');

// Step 4: Access dashboard
console.log('STEP 4: Access Dashboard');
console.log('───────────────────────');
console.log('1. Open browser: http://localhost:5173');
console.log('2. Login with credentials');
console.log('3. Navigate to http://localhost:5173/dashboard');
console.log('\n');

// Step 5: Test order flow
console.log('STEP 5: Test Order Flow');
console.log('──────────────────────');
console.log('');
console.log('Scenario A: Customer Places Order');
console.log('  1. Open menu page (scan QR code)');
console.log('  2. Add items to cart');
console.log('  3. Click "Place Order"');
console.log('  4. Listen for: ');
console.log('     - Sound notification 🔔');
console.log('     - Red box appears on dashboard');
console.log('     - Popup shows on dashboard');
console.log('');
console.log('Scenario B: Accept Order');
console.log('  1. See red box + popup');
console.log('  2. Click "✓ Accept" button');
console.log('  3. Verify:');
console.log('     - Box turns BLUE');
console.log('     - Sidebar opens');
console.log('     - Shows order items and total');
console.log('');
console.log('Scenario C: Decline Order');
console.log('  1. See red box + popup');
console.log('  2. Click "✕ Decline" button');
console.log('  3. Verify:');
console.log('     - Box turns WHITE');
console.log('     - Popup closes');
console.log('     - Table becomes available');
console.log('');
console.log('Scenario D: Decide Later');
console.log('  1. See red box + popup');
console.log('  2. Click "Decide Later" button');
console.log('  3. Verify:');
console.log('     - Popup closes');
console.log('     - Box stays RED');
console.log('     - Click red box again → popup reappears');
console.log('');
console.log('Scenario E: Kitchen Updates');
console.log('  1. After accepting order (blue box)');
console.log('  2. In dashboard bottom-left, see kitchen panel');
console.log('  3. Click "🍳 Preparing"');
console.log('     - Box turns YELLOW');
console.log('  4. Click "✓ Prepared"');
console.log('     - Box turns GREEN');
console.log('');
console.log('Scenario F: Print Bill');
console.log('  1. Click GREEN/YELLOW/BLUE table');
console.log('  2. Sidebar opens');
console.log('  3. Click "🖨️ Print Bill"');
console.log('  4. Verify:');
console.log('     - Box turns WHITE');
console.log('     - Sidebar closes');
console.log('     - Table is available');
console.log('\n');

// Step 6: Real-time testing
console.log('STEP 6: Test Real-time Sync');
console.log('──────────────────────────');
console.log('1. Open dashboard in 2 browser tabs');
console.log('2. Place order from one');
console.log('3. Both tabs should show:');
console.log('   - Red box instantly');
console.log('   - Popup with sound');
console.log('4. Accept on one tab');
console.log('5. Other tab should update in real-time');
console.log('6. Kitchen updates should sync everywhere');
console.log('\n');

// Step 7: Troubleshooting
console.log('TROUBLESHOOTING');
console.log('───────────────');
console.log('');
console.log('❌ Dashboard shows blank/no tables');
console.log('  → Check user has restaurant_id in database');
console.log('  → Check tables exist in `tables` table');
console.log('');
console.log('❌ No sound when order placed');
console.log('  → Check /notification.mp3 exists in public folder');
console.log('  → Check browser audio is not muted');
console.log('');
console.log('❌ Popup not showing');
console.log('  → Check Socket.io connected (F12 → Network → WS)');
console.log('  → Check order.status is "placed" in database');
console.log('');
console.log('❌ Real-time updates not syncing');
console.log('  → Check WebSocket connection in Network tab');
console.log('  → Verify backend logs show dashboard events');
console.log('');
console.log('❌ Sidebar not opening');
console.log('  → Check order has valid orderId');
console.log('  → Verify order.status is "accepted" or higher');
console.log('\n');

// Step 8: Files to check
console.log('FILES TO VERIFY');
console.log('───────────────');
console.log('Backend:');
console.log('  ✓ backend/controllers/dashboardController.js');
console.log('  ✓ backend/routes/dashboard.js');
console.log('  ✓ backend/migrations/create-table-sessions.js');
console.log('  ✓ backend/migrations/update-orders-for-dashboard.js');
console.log('  ✓ backend/config/socket.js (modified)');
console.log('');
console.log('Frontend:');
console.log('  ✓ frontend/src/pages/Dashboard.jsx');
console.log('  ✓ frontend/src/pages/Dashboard.css');
console.log('  ✓ frontend/src/components/TableBox.jsx');
console.log('  ✓ frontend/src/components/OrderPopup.jsx');
console.log('  ✓ frontend/src/components/BillSidebar.jsx');
console.log('  ✓ frontend/src/services/dashboardService.js');
console.log('  ✓ frontend/src/App.jsx (modified)');
console.log('\n');

console.log('✅ Setup Complete! Happy Testing! 🎉\n');

// Optional: API endpoint test
console.log('OPTIONAL: Test API Endpoints');
console.log('───────────────────────────');
console.log('');
console.log('1. Test get dashboard data:');
console.log('   curl -H "Authorization: Bearer YOUR_TOKEN" \\');
console.log('        http://localhost:3000/api/dashboard/dashboard');
console.log('');
console.log('2. Test get order details:');
console.log('   curl -H "Authorization: Bearer YOUR_TOKEN" \\');
console.log('        http://localhost:3000/api/dashboard/order/1');
console.log('');
console.log('3. Test update order status:');
console.log('   curl -X POST \\');
console.log('        -H "Authorization: Bearer YOUR_TOKEN" \\');
console.log('        -H "Content-Type: application/json" \\');
console.log('        -d "{"action":"accept"}" \\');
console.log('        http://localhost:3000/api/dashboard/order/1/status');
console.log('\n');
