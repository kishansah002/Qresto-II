# Session-Based Table Locking - Quick Reference

## Files Created/Modified

### New Files
- `backend/services/sessionService.js` - Core session management service
- `backend/middleware/validateSession.js` - Session validation middleware
- `backend/controllers/orderController.js` - Order controller template
- `backend/routes/orders.js` - Order routes
- `backend/SESSION_SYSTEM_DOCS.md` - Complete documentation

### Modified Files
- `backend/controllers/tableController.js` - Refactored to use sessions
- `backend/routes/tables.js` - Added session endpoints
- `backend/routes/index.js` - Added orders route

## Quick Usage Examples

### 1. Client Scans QR Code

```javascript
// Frontend: Scan QR and occupy table
const response = await fetch('/api/tables/occupy/:restaurantId/:tableCode', {
  method: 'POST'
});
const { session_id, expires_at } = response.json();
// Store session_id in localStorage or state
```

### 2. Place Order

```javascript
// Frontend: Place order using session
const response = await fetch('/api/orders', {
  method: 'POST',
  body: JSON.stringify({
    session_id: 'a1b2c3d4...',
    items: [
      { menuid: 1, quantity: 2 },
      { menuid: 3, quantity: 1 }
    ]
  })
});
```

### 3. Complete Order

```javascript
// Frontend: Close session and finish
const response = await fetch('/api/orders/complete', {
  method: 'POST',
  body: JSON.stringify({
    session_id: 'a1b2c3d4...'
  })
});
```

## Session Status Flow

```
┌─────────────┐
│   Create    │ QR Scan → session_id, status='active', expires_at=NOW+10min
│   (QR Scan) │
└──────┬──────┘
       │
       ▼
┌─────────────────┐
│ ACTIVE (10 min) │ User browses menu, can place order
│  (Pre-Order)    │ If expires → AUTO EXPIRE
└──────┬──────────┘
       │ First Order
       ▼
┌─────────────────────────────────────┐
│ OCCUPIED (No Expiration)            │ User has placed order
│ (Order Phase - Can add more items)  │ Updates last_activity_at on each order
└──────┬──────────────────────────────┘
       │ Order Complete / Table Release
       ▼
┌─────────────┐
│   CLOSE     │ Session ends, table available for new QR scan
│ (Completed) │
└─────────────┘
```

## Error Handling

```javascript
// Session Not Found
{ status: 404, code: 'SESSION_NOT_FOUND' }

// Session Expired
{ status: 410, code: 'SESSION_EXPIRED' }

// Session Invalid (closed/expired)
{ status: 410, code: 'SESSION_INVALID' }

// Table Already Occupied
{ status: 409, code: 'TABLE_OCCUPIED' }
```

## Key Design Decisions

1. **No tables.status**: All state in `table_sessions.status` only
2. **One Session Per Table**: Prevents race conditions
3. **Auto-Expiration**: 10-min timer for active sessions
4. **Lazy Expiration**: Sessions expire on access, not via background job
5. **Session-First Validation**: Always validate session before order operations

## Testing Commands

```bash
# Create session (QR scan)
curl -X POST http://localhost:5000/api/tables/occupy/1/T1-5

# Get session
curl http://localhost:5000/api/tables/session/a1b2c3d4...

# Place order
curl -X POST http://localhost:5000/api/orders \
  -H "Content-Type: application/json" \
  -d '{"session_id":"a1b2c3d4...","items":[{"menuid":1,"quantity":2}]}'

# Complete order
curl -X POST http://localhost:5000/api/orders/complete \
  -H "Content-Type: application/json" \
  -d '{"session_id":"a1b2c3d4..."}'

# Close session directly
curl -X POST http://localhost:5000/api/tables/session/a1b2c3d4.../close
```

## Critical Rules (MUST FOLLOW)

❌ **NEVER** check `tables.status` for table availability
✅ **ALWAYS** use `SessionService` methods
✅ **ALWAYS** validate session before order operations
✅ **ALWAYS** check for existing session before QR scan
✅ **ALWAYS** use transactions for multi-step operations
❌ **NEVER** allow status transition from 'close'/'expire' back to 'active'

## Integration Checklist

- [ ] Frontend stores session_id from QR scan response
- [ ] Frontend sends session_id with all order requests
- [ ] Frontend handles 410 (expired) errors gracefully
- [ ] Frontend handles 409 (occupied) errors with user message
- [ ] All existing order APIs updated to validate session
- [ ] Session middleware applied to all order routes
- [ ] Admin dashboard updated to query table status from sessions
- [ ] No code references tables.status anywhere
