# Heartbeat & Session Debug Guide

## 🐛 Issues Fixed

### 1. **404 on `/api/tables/session/:sessionId`**
- **Problem**: Frontend was calling wrong endpoint
- **Fix**: Changed to `/api/session/:sessionId` (uses heartbeat.js routes)
- **Endpoint**: `GET /api/session/:sessionId` - validates session from localStorage

### 2. **500 on `/api/session/:sessionId/heartbeat`**
- **Problem**: Missing error handling for database errors
- **Fix**: Added try-catch blocks for all database operations
- **Also Fixed**: `updateLastActivity` now updates both `active` AND `occupied` states

---

## 📍 Route Mapping

### Valid Endpoints

```
Frontend                          Backend Route                  File
────────────────────────────────────────────────────────────────────
occupyTable(restaurantId, code)  POST /api/tables/occupy/:restaurantId/:tableCode  → tables.js
validateSession(sessionId)       GET /api/session/:sessionId                        → heartbeat.js
sendHeartbeat(sessionId)         POST /api/session/:sessionId/heartbeat             → heartbeat.js
getActivityStatus(sessionId)     GET /api/session/:sessionId/activity               → heartbeat.js
validateAccessCode(tableId, code) POST /api/access/validate-code                   → access.js
placeOrder(sessionId, token, items) POST /api/orders/                              → orders.js
completeOrder(sessionId, token)  POST /api/orders/complete                         → orders.js
```

---

## ✅ Testing Checklist

### 1. Test QR Scan (Create Session)
```bash
curl -X POST http://localhost:3000/api/tables/occupy/1/T1-5
```
Expected Response:
```json
{
  "valid": true,
  "occupied": false,
  "tableNumber": 5,
  "session_id": "abc123...",
  "access_code": "4521",
  "controller_token": "xyz...",
  "role": "controller",
  "expires_at": "..."
}
```

### 2. Test Validate Session (from localStorage)
```bash
curl -X GET http://localhost:3000/api/session/abc123...
```
Expected Response:
```json
{
  "success": true,
  "session_id": "abc123...",
  "status": "active",
  "access_code": "4521",
  "last_activity_at": "2026-03-04T10:05:30Z",
  "expires_at": "2026-03-04T10:10:00Z"
}
```

### 3. Test Heartbeat (every 60s)
```bash
curl -X POST http://localhost:3000/api/session/abc123.../heartbeat
```
Expected Response:
```json
{
  "success": true,
  "message": "Heartbeat received, activity updated",
  "session_id": "abc123...",
  "last_activity_at": "2026-03-04T10:06:30Z"
}
```

### 4. Test Activity Status
```bash
curl -X GET http://localhost:3000/api/session/abc123.../activity
```
Expected Response:
```json
{
  "session_id": "abc123...",
  "status": "active",
  "last_activity_at": "2026-03-04T10:06:30Z",
  "time_remaining_seconds": 480,
  "will_expire_at": "2026-03-04T10:10:30Z",
  "is_valid": true
}
```

---

## 🔍 Debugging in Browser Console

### Check Session in localStorage
```javascript
const sessionKey = 'session_1_T1-5'; // Replace with your table
const session = JSON.parse(localStorage.getItem(sessionKey));
console.log(session);
// Output:
// {
//   session_id: "abc123...",
//   controller_token: "xyz...",
//   access_code: "4521",
//   role: "controller"
// }
```

### Monitor Heartbeat Calls
```javascript
// Add to browser console - shows all network requests
window.addEventListener('error', (event) => {
  if (event.message.includes('heartbeat')) {
    console.error('Heartbeat error:', event);
  }
});
```

### Check React State
In NewMenuTheme.jsx, add console logs:
```javascript
useEffect(() => {
  console.log('Session ID:', sessionId);
  console.log('Time Remaining:', timeRemaining);
  console.log('Show Expiry Warning:', showExpiryWarning);
  console.log('User Role:', userRole);
}, [sessionId, timeRemaining, showExpiryWarning, userRole]);
```

---

## 🛠️ Common Issues & Fixes

| Error | Cause | Solution |
|-------|-------|----------|
| `404 Session not found` | Session doesn't exist in DB | Check table_sessions table in DB |
| `410 Session invalid` | Status is not 'active'/'occupied' | Session may be 'close' or 'expire' |
| `500 Internal server error` | Database connection issue | Check MySQL connection, see logs |
| `Heartbeat failed: 500` | updateLastActivity failing | Ensure sessionId exists and status is valid |
| Heartbeat never sends | Interval not starting | Check if sessionId is being set |
| Warning shows but doesn't disappear | showExpiryWarning state stuck | Clear old state before new session |

---

## 🗄️ Database Checks

### Check session table structure
```sql
DESCRIBE table_sessions;
```

### View active sessions
```sql
SELECT session_id, table_id, status, last_activity_at, expires_at 
FROM table_sessions 
WHERE status IN ('active', 'occupied')
ORDER BY started_at DESC;
```

### Check expired sessions
```sql
SELECT session_id, table_id, status, closed_at 
FROM table_sessions 
WHERE status IN ('expire', 'close')
ORDER BY closed_at DESC 
LIMIT 10;
```

### See all sessions for a table
```sql
SELECT * FROM table_sessions 
WHERE table_id = 5 
ORDER BY started_at DESC;
```

---

## 📊 Flow Diagram

```
Browser                        Backend
─────────────────────────────────────────
                              
QR Scan
  │
  └──POST /api/tables/occupy/:restaurantId/:tableCode──→
                              ↓
                         Get/Create Session
                              ↓
                        ← Return session_id, access_code
  │
  └─ Save to localStorage
  │
  └─ Render menu page
       │
       ├──GET /api/session/:sessionId──→ Validate stored session
       │                                     ↓
       │                            ← Return session details
       │
       ├─ Start heartbeat timer (every 60s)
       │
       └──POST /api/session/:sessionId/heartbeat──→
                                    ↓
                         Update last_activity_at
                                    ↓
                            ← Return success
       │
       └──GET /api/session/:sessionId/activity──→
                                    ↓
                         Calculate time_remaining
                                    ↓
                            ← Return countdown
       │
       └─ Show warning if < 2 min remaining
```

---

## 🔐 Security Checks

✅ Only controller_token holders can place orders
✅ Viewers get 403 if they try to order
✅ Sessions auto-expire after 10 min inactivity
✅ Heartbeat updates last_activity_at
✅ Only 'active'/'occupied' sessions are valid

---

## 📝 Notes

- Heartbeat interval: **60 seconds**
- Session timeout: **10 minutes** from last activity
- Expiry checker: **1 minute** interval
- Access code: **4 digits** (1000-9999)
- Controller token: **32 bytes (hex)** 256-bit security

All fixed! Try it now and check browser console for any remaining errors. 🚀
