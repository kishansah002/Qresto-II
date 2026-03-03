# Session-Based Table Locking System Documentation

## Overview

The application now uses a **session-based table locking system** where all table state is managed through the `table_sessions` table. The legacy `tables.status` column is completely ignored and should not be used for any table state logic.

## Architecture

### Database Structure

```sql
table_sessions (
    session_id VARCHAR(64) PRIMARY KEY,
    table_id INT NOT NULL,
    restaurant_id INT NOT NULL,
    status ENUM('active', 'occupied', 'close', 'expire'),
    started_at DATETIME,
    expires_at DATETIME,
    last_activity_at DATETIME,
    closed_at DATETIME
)
```

### Key Principles

1. **Single Session Per Table**: A table can have at most ONE session with status IN ('active', 'occupied') at any time
2. **No Status Transitions Back**: Once a session is 'close' or 'expire', it cannot transition back to 'active'
3. **Session-First Decisions**: All table availability/occupancy decisions depend ONLY on `table_sessions.status`
4. **tables.status Ignored**: The `tables.status` column in the tables table is deprecated and should not be queried

## Session Lifecycle

### 1. QR Scan (Create Session)

**Endpoint**: `POST /api/tables/occupy/:restaurantId/:tableCode`

**Logic**:
```
1. Check if table exists
2. Check if ANY active/occupied session exists for this table
   - If YES → return 409 (occupied)
   - If NO → continue
3. Create new session:
   - session_id = crypto.randomBytes(32).toString('hex')
   - status = 'active'
   - started_at = NOW()
   - expires_at = NOW() + 10 MINUTES
   - last_activity_at = NOW()
4. Return session_id to client
```

**Response** (Success):
```json
{
  "valid": true,
  "occupied": false,
  "tableNumber": 5,
  "session_id": "a1b2c3d4...",
  "expires_at": "2026-03-02T10:10:00Z"
}
```

**Response** (Already Occupied):
```json
{
  "valid": false,
  "occupied": true,
  "message": "Table already has an active session",
  "session_status": "active"
}
```

### 2. Pre-Order Hold (Active State)

**Session State**: `status = 'active'`

**Validity Rules**:
- Session is valid ONLY if `expires_at > NOW()`
- If `expires_at < NOW()`, session automatically becomes 'expire'

**Client-Side Behavior**:
- User can browse menu during 10-minute window
- Session auto-expires if user doesn't place order within 10 minutes

### 3. Order Placement

**Endpoint**: `POST /api/orders/`

**Request**:
```json
{
  "session_id": "a1b2c3d4...",
  "items": [
    { "menuid": 1, "quantity": 2 },
    { "menuid": 3, "quantity": 1 }
  ]
}
```

**Validation Logic**:
```
1. Get session by session_id
2. Check status IN ('active', 'occupied')
3. If status = 'active':
   - Check expires_at > NOW()
   - If expired → expire session, return 410
4. If status = 'active' AND first order:
   - Transition to 'occupied':
     UPDATE table_sessions
     SET status = 'occupied', expires_at = NULL, last_activity_at = NOW()
     WHERE session_id = ?
5. If status = 'occupied' AND additional order:
   - Update last_activity_at only
6. Insert order items into orders table
```

**Response** (Success - First Order):
```json
{
  "message": "Order placed successfully",
  "code": "ORDER_CREATED",
  "session_id": "a1b2c3d4...",
  "order_id": "ORDER-a1b2c3d4-1234567890"
}
```

**Response** (Expired Session):
```json
{
  "message": "Session has expired",
  "code": "SESSION_EXPIRED"
}
```

### 4. Order Completion

**Endpoint**: `POST /api/orders/complete`

**Request**:
```json
{
  "session_id": "a1b2c3d4..."
}
```

**Logic**:
```
1. Validate session exists
2. Check status IN ('active', 'occupied')
3. Update status = 'close', closed_at = NOW()
4. Session can now be cleaned up (optional)
5. New QR scan can create new session for same table
```

**Response**:
```json
{
  "message": "Order completed and session closed",
  "code": "ORDER_COMPLETED",
  "session_id": "a1b2c3d4..."
}
```

## Service Layer

### SessionService

Located in `backend/services/sessionService.js`

#### Key Methods

```javascript
// Create a new session for QR scan
SessionService.createSession(tableId, restaurantId)
// Returns: { session_id, status, started_at, expires_at }

// Get active session for a table
SessionService.getTableSession(tableId, restaurantId)
// Returns: session object or null if no active session

// Get session by ID
SessionService.getSessionById(sessionId)
// Returns: full session object

// Validate if session is still valid
SessionService.isSessionValid(sessionId)
// Returns: boolean

// Transition from 'active' to 'occupied'
SessionService.activateSession(sessionId)
// Returns: { session_id, status: 'occupied' }

// Update activity timestamp for occupied session
SessionService.updateLastActivity(sessionId)
// Returns: boolean (success)

// Close a session
SessionService.closeSession(sessionId)
// Returns: boolean (success)

// Expire a session
SessionService.expireSession(sessionId)
// Returns: boolean (success)
```

## Middleware

### validateSessionMiddleware

Located in `backend/middleware/validateSession.js`

**Purpose**: Validates session from request before allowing order operations

**Usage**:
```javascript
router.post('/orders', validateSessionMiddleware, OrderController.placeOrder);
```

**Behavior**:
- Extracts `session_id` from request body or `x-session-id` header
- Validates session exists and has valid status
- Checks expiration for 'active' sessions
- Automatically expires expired sessions
- Attaches session object to `req.session`
- Returns appropriate error codes

## API Endpoints

### Table Validation

#### GET /api/tables/validate/:restaurantId/:tableCode
Check if a table exists and is available (no active session)

**Response**:
```json
{
  "valid": true,
  "tableNumber": 5,
  "tableCode": "T123-5"
}
```

### Session Management

#### GET /api/tables/session/:sessionId
Get session details

#### POST /api/tables/session/:sessionId/close
Close a session (alternative to order completion)

### Order Management

#### POST /api/orders/
Place a new order (validates session)

#### GET /api/orders/:session_id
Get current order for session

#### POST /api/orders/complete
Complete order and close session

## Concurrency Safety

### Single Session Per Table

**Mechanism**: The database constraint ensures only ONE session with status IN ('active', 'occupied') exists per table at any time.

**Validation Before Create**:
```sql
SELECT COUNT(*) FROM table_sessions 
WHERE table_id = ? AND restaurant_id = ? AND status IN ('active', 'occupied')
```

If count > 0, reject QR scan with 409 error.

### Transaction Isolation

- Session creation uses single INSERT (atomic)
- Session state transitions use UPDATE with WHERE clause (atomic)
- Order placement uses transaction for multi-step operations

### Race Condition Handling

1. **Multiple QR Scans Simultaneously**: 
   - First wins, creates session
   - Others see existing session, get 409 error

2. **Scan After Expiration**:
   - Session expiration is lazy (checked on access)
   - New scan checks for active/occupied session
   - If only 'expire' session exists, new session created

3. **Order After Session Close**:
   - Session status checked before processing
   - Invalid status returns 410 error

## Migration Guide

### From tables.status to table_sessions

**Old Code** (WRONG):
```javascript
// DON'T DO THIS ANYMORE
const [result] = await con.promise().query(
    'SELECT status FROM tables WHERE table_id = ?',
    [tableId]
);
if (result[0].status === 'occupied') { ... }
```

**New Code** (CORRECT):
```javascript
const session = await SessionService.getTableSession(tableId, restaurantId);
if (session && session.status === 'occupied') { ... }
```

### Adding Session Validation to New Controllers

```javascript
// Controller method
static async myOrderOperation(req, res) {
    const { session_id, ...otherData } = req.body;
    
    try {
        // Validate session
        const session = await SessionService.getSessionById(session_id);
        if (!session) {
            return res.status(404).json({ message: 'Session not found' });
        }
        
        if (!['active', 'occupied'].includes(session.status)) {
            return res.status(410).json({ message: 'Session is invalid' });
        }
        
        // Check expiration for active sessions
        if (session.status === 'active' && session.expires_at < new Date()) {
            await SessionService.expireSession(session_id);
            return res.status(410).json({ message: 'Session expired' });
        }
        
        // Proceed with operation
        // ...
    } catch (error) {
        // Handle error
    }
}
```

## Error Codes

| Code | HTTP | Meaning |
|------|------|---------|
| SESSION_NOT_FOUND | 404 | Session doesn't exist |
| SESSION_INVALID | 410 | Session status is 'close' or 'expire' |
| SESSION_EXPIRED | 410 | Session is 'active' but past expires_at |
| NO_SESSION_ID | 400 | session_id not provided |
| INVALID_REQUEST | 400 | Missing required fields |
| ORDER_CREATED | 201 | Order placed successfully |
| ORDER_COMPLETED | 200 | Order completed and session closed |
| ORDER_ERROR | 500 | Internal server error |

## Testing Checklist

- [ ] QR scan creates session with correct expiration
- [ ] Second QR scan on same table returns 409
- [ ] Session expires after 10 minutes without order
- [ ] First order transitions session to 'occupied'
- [ ] Additional orders only update last_activity_at
- [ ] Order completion closes session
- [ ] New QR scan after close creates new session
- [ ] Concurrent requests handled safely
- [ ] Session validation rejects expired sessions
- [ ] Invalid session_id returns 404

## Implementation Status

✅ SessionService created with all methods
✅ validateSessionMiddleware created
✅ TableController refactored (validateTable, occupyTable)
✅ OrderController created as template
✅ Orders routes created
✅ tables.status removed from all queries
✅ Session endpoints added to tables routes
✅ Concurrency safety implemented
