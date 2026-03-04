## QR-Based Restaurant Table Session System - Complete Implementation

This document explains the complete backend logic for managing table sessions with 4 states: **active**, **occupied**, **close**, **expire**.

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                   FRONTEND (React)                          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  1. QR Scan → occupyTable()                               │
│  2. Menu Open → Heartbeat every 60s (sendHeartbeat)      │
│  3. Place Order → placeOrder()                            │
│  4. Complete Order → completeOrder()                      │
│                                                             │
└────────────────┬────────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────────┐
│                   BACKEND (Express)                         │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Routes:                                                    │
│  • /tables/occupy/:restaurantId/:tableCode                │
│  • /session/:sessionId/heartbeat                          │
│  • /orders/                                                │
│  • /orders/complete                                        │
│                                                             │
│  Services:                                                  │
│  • SessionService (CRUD operations)                        │
│  • SessionExpiryService (Background job - runs every 1m)  │
│                                                             │
└────────────────┬────────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────────────┐
│                   DATABASE (MySQL)                          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  table_sessions:                                            │
│  • session_id (PK)                                          │
│  • table_id (FK)                                            │
│  • restaurant_id                                            │
│  • status (active|occupied|close|expire)                  │
│  • started_at                                               │
│  • expires_at (10 min timer for active state)             │
│  • last_activity_at (updated by heartbeat)                │
│  • closed_at (when session is closed)                     │
│  • access_code (4-digit code for viewers)                 │
│  • controller_token (for order placement auth)            │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## Session Lifecycle

### 1️⃣ QR SCAN - CREATE SESSION (Status: `active`)

**Endpoint**: `POST /api/tables/occupy/:restaurantId/:tableCode`

**Flow**:
```
Customer scans QR code
        ↓
TableController.occupyTable()
        ↓
1. Get table by code from 'tables' table
2. Check if table already has an active/occupied session:
   SELECT * FROM table_sessions 
   WHERE table_id = ? 
   AND status IN ('active', 'occupied')
        ↓
3. If session exists → Return 409 (occupied)
        ↓
4. If no session → Create new session:
   • session_id = crypto.randomBytes(32).toString('hex')
   • status = 'active'
   • started_at = NOW()
   • expires_at = NOW() + 10 MINUTES
   • last_activity_at = NOW()
   • access_code = random(1000-9999)
   • controller_token = random(32 bytes)
        ↓
5. Return to client:
   {
     session_id: "abc123...",
     access_code: "4521",
     controller_token: "xyz...",
     expires_at: "2026-03-04T10:10:00Z",
     role: "controller"
   }
```

**Database Update**:
```sql
INSERT INTO table_sessions (
  session_id, table_id, restaurant_id, status, 
  started_at, expires_at, last_activity_at, 
  access_code, controller_token
) VALUES (...)
```

---

### 2️⃣ MENU OPEN - HEARTBEAT (Every 60 seconds)

**Endpoint**: `POST /api/session/:sessionId/heartbeat`

**Frontend Code** (NewMenuTheme.jsx):
```javascript
// Heartbeat effect - runs every 60 seconds
useEffect(() => {
  if (!sessionId) return;

  const sendHeartbeatNow = async () => {
    try {
      await menuservice.sendHeartbeat(sessionId);
      const statusRes = await menuservice.getActivityStatus(sessionId);
      const remaining = statusRes?.data?.time_remaining_seconds || 0;
      setTimeRemaining(remaining);
      
      if (remaining > 0 && remaining < 120) {
        setShowExpiryWarning(true); // Warn if < 2 min left
      }
    } catch (err) {
      console.error('Heartbeat failed:', err);
    }
  };

  sendHeartbeatNow();
  const heartbeatInterval = setInterval(sendHeartbeatNow, 60 * 1000); // 60 seconds
  
  return () => clearInterval(heartbeatInterval);
}, [sessionId]);
```

**Backend Logic** (routes/heartbeat.js):
```javascript
// 1. Validate session exists and is active/occupied
const session = await SessionService.getSessionById(sessionId);
if (!['active', 'occupied'].includes(session.status)) {
  return res.status(410).json({ message: 'Session invalid' });
}

// 2. Update last_activity_at to current time
UPDATE table_sessions
SET last_activity_at = NOW()
WHERE session_id = ?

// 3. Return response with time remaining
{
  success: true,
  session_id: sessionId,
  last_activity_at: "2026-03-04T10:05:30Z",
  time_remaining_seconds: 540 // 9 minutes
}
```

**Why Heartbeat?**
- Prevents session expiry while customer is browsing menu
- Resets the 10-minute inactivity timer
- If no heartbeat for 10 minutes → Session auto-expires

---

### 3️⃣ PLACE ORDER - TRANSITION TO OCCUPIED

**Endpoint**: `POST /api/orders/` (or cart endpoint)

**Flow**:
```
Customer adds items to cart and places order
        ↓
OrderController.placeOrder()
        ↓
1. Validate controller_token (only controller can order)
2. Get session by session_id
3. Check status is 'active' or 'occupied'
4. If 'active' status:
   - Check if expires_at > NOW()
   - If expired → expire session, return 410
        ↓
5. If first order AND status = 'active':
   UPDATE table_sessions
   SET 
     status = 'occupied',      ← TRANSITION
     expires_at = NULL,         ← No timeout on occupied
     last_activity_at = NOW()
   WHERE session_id = ?
        ↓
6. If additional order AND status = 'occupied':
   UPDATE table_sessions
   SET last_activity_at = NOW()
   WHERE session_id = ?
        ↓
7. Insert order items into cart/orders table
8. Return success response
```

**Database Update**:
```sql
-- First order transition
UPDATE table_sessions
SET status = 'occupied', expires_at = NULL, last_activity_at = NOW()
WHERE session_id = ? AND status = 'active'

-- Additional orders just update activity
UPDATE table_sessions
SET last_activity_at = NOW()
WHERE session_id = ? AND status = 'occupied'
```

**Key Point**: Once `status = 'occupied'`, session does NOT expire. It lasts until explicitly closed.

---

### 4️⃣ VIEWER JOINS - USE ACCESS CODE

**Endpoint**: `POST /api/access/validate-code`

**Flow**:
```
Second person scans same QR code
        ↓
occupyTable() detects existing active/occupied session
        ↓
Returns: { requires_code: true, table_id: 5 }
        ↓
Frontend shows access code modal
Second person enters 4-digit code (e.g., "4521")
        ↓
validateAccessCode() called:
  SELECT session_id FROM table_sessions
  WHERE table_id = ? AND access_code = ?
  AND status IN ('active', 'occupied')
        ↓
If found:
  {
    session_id: "abc123...",
    role: "viewer"
    ❌ NO controller_token
  }
        ↓
Viewer can see cart, but cannot place orders
(No controller_token = can't authorize order placement)
```

---

### 5️⃣ SESSION EXPIRY - AUTO EXPIRE (Background Job)

**Service**: SessionExpiryService (runs every 1 minute)

**Backend Code** (services/sessionExpiryService.js):
```javascript
static startExpiryCheckerJob() {
  console.log('Starting expiry checker job (every 1 minute)...');
  
  setInterval(async () => {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    
    UPDATE table_sessions
    SET status = 'expire', closed_at = NOW()
    WHERE 
      status = 'active' 
      AND last_activity_at < tenMinutesAgo
  }, 60 * 1000); // 1 minute
}
```

**Conditions for Expiry**:
- ✅ Only when `status = 'active'`
- ✅ When `current_time - last_activity_at > 10 minutes`
- ❌ Does NOT expire if `status = 'occupied'`

**Update on Expiry**:
```sql
UPDATE table_sessions
SET 
  status = 'expire',
  closed_at = NOW()
WHERE 
  status = 'active' 
  AND last_activity_at < (NOW() - INTERVAL 10 MINUTE)
```

**Why This Works**:
- Heartbeat every 60s keeps `last_activity_at` fresh
- If customer stops browsing → no heartbeat
- After 10 min of inactivity → session auto-expires
- New QR scan can create fresh session for same table

---

### 6️⃣ COMPLETE ORDER - CLOSE SESSION

**Endpoint**: `POST /api/orders/complete`

**Flow**:
```
Restaurant staff completes bill/order
        ↓
Controller sends completeOrder request
        ↓
OrderController.completeOrder()
        ↓
1. Validate controller_token
2. Get session
3. Check status is 'active' or 'occupied'
        ↓
4. CLOSE SESSION:
   UPDATE table_sessions
   SET 
     status = 'close',
     closed_at = NOW()
   WHERE session_id = ?
        ↓
5. Return success
6. TABLE IS NOW AVAILABLE for new QR scan
```

**Database Update**:
```sql
UPDATE table_sessions
SET 
  status = 'close',
  closed_at = NOW()
WHERE session_id = ? AND status IN ('active', 'occupied')
```

---

## Session States

```
┌─────────────┐
│   ACTIVE    │  ← 10-minute timer
│             │    Last heartbeat < 10 min ago
└────┬────────┘
     │
     ├─────────────────────────────┬──────────────────┐
     │                             │                  │
     │ First Order                 │ 10 min No        │
     │ (controller_token valid)    │ Activity         │
     │                             │                  │
     ▼                             ▼                  ▼
┌──────────────┐              ┌──────────┐        
│  OCCUPIED    │              │  EXPIRE  │
│              │              │          │
│ No timeout   │              │ Clear    │
│              │              │ Session  │
└────┬─────────┘              └──────────┘
     │
     │ Order Complete
     │
     ▼
┌──────────┐
│  CLOSE   │
│          │
│ Cleanup  │
└──────────┘
     │
     ▼
NEW QR Scan can create new session
```

---

## Key Rules & Security

| Rule | Implementation |
|------|-----------------|
| **Only 1 active session per table** | Check before creating session |
| **Controller-only orders** | Validate `controller_token` on order placement |
| **Auto-expire inactive sessions** | Cron job every 1 minute |
| **Heartbeat prevents expiry** | Update `last_activity_at` |
| **Occupied ≠ Expire** | Expiry only applies to `active` status |
| **Fresh session on new scan** | Create new `session_id` every time |
| **Access code for viewers** | 4-digit code from `table_sessions.access_code` |
| **No double-ordering** | Viewers don't have `controller_token` |

---

## API Summary

### Table Session Management

```bash
# Create session (QR scan)
POST /api/tables/occupy/:restaurantId/:tableCode

# Get session info
GET /api/tables/session/:sessionId

# Send heartbeat (keep alive)
POST /api/session/:sessionId/heartbeat

# Check activity status & time remaining
GET /api/session/:sessionId/activity

# Close session (complete order)
POST /api/tables/session/:sessionId/close
```

### Order Operations

```bash
# Place order (requires controller_token)
POST /api/orders/
{
  "session_id": "abc123...",
  "controller_token": "xyz...",
  "items": [...]
}

# Complete order (requires controller_token)
POST /api/orders/complete
{
  "session_id": "abc123...",
  "controller_token": "xyz..."
}
```

### Access Control

```bash
# Validate access code (viewer join)
POST /api/access/validate-code
{
  "table_id": 5,
  "access_code": "4521"
}
```

---

## Frontend Integration (React)

### 1. Send Heartbeat Every 60 Seconds

Already implemented in [frontend/src/pages/NewMenuTheme.jsx](../../frontend/src/pages/NewMenuTheme.jsx#L214-L246)

### 2. Show Expiry Warning

When time remaining < 2 minutes, show amber warning banner.

### 3. Display Access Code

Show controller's 4-digit code in session banner for viewers to join.

---

## Backend Initialization

The server automatically starts the expiry checker on startup:

```javascript
// In index.js
SessionExpiryService.startExpiryCheckerJob();
// Runs every 1 minute to expire stale sessions
```

---

## Testing Scenarios

### Scenario 1: Customer Places Order Within 10 Minutes
```
t=0:00   → QR Scan → status = 'active', expires_at = t+10m
t=1:00   → Heartbeat → last_activity_at = NOW()
t=2:00   → Heartbeat → last_activity_at = NOW()
t=3:30   → Place Order → status = 'occupied', expires_at = NULL
t=5:00   → Order Complete → status = 'close'
Result: ✅ SUCCESS
```

### Scenario 2: Customer Never Places Order
```
t=0:00   → QR Scan → status = 'active', expires_at = t+10m
t=1:00   → Heartbeat → last_activity_at = NOW()
t=2:00   → [Browser closed, no more heartbeats]
t=11:00  → Cron job runs → Sees last_activity_at < 10 min ago
         → Updates status = 'expire'
Result: ✅ Session expired automatically
```

### Scenario 3: Multiple People Scanning Same Table
```
t=0:00   → Person A scans → session_id = "abc...", access_code = "4521"
t=0:05   → Person B scans → Gets 409 "occupied", requires_code = true
         → Person B enters "4521"
         → Joins as viewer (no controller_token)
         → Person B tries to order → 403 Forbidden (viewer)
Result: ✅ Order control maintained
```

---

## Files Modified/Created

### Backend
- ✅ `/backend/routes/heartbeat.js` - New heartbeat endpoints
- ✅ `/backend/services/sessionExpiryService.js` - New background job
- ✅ `/backend/index.js` - Initialize expiry job on startup
- ✅ `/backend/controllers/orderController.js` - Order validation logic
- ✅ `/backend/services/sessionService.js` - Session CRUD ops

### Frontend
- ✅ `/frontend/src/pages/NewMenuTheme.jsx` - Heartbeat + expiry warning
- ✅ `/frontend/src/services/menuservice.jsx` - sendHeartbeat() + getActivityStatus()
- ✅ `/frontend/src/css/NewMenuTheme.css` - Expiry warning styling

---

This implementation provides a complete, production-ready session management system! 🚀
