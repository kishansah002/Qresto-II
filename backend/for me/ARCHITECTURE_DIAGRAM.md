# Session System Architecture Diagram

## System Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                         CLIENT (Mobile/Web)                          │
└────────────────────────────┬─────────────────────────────────────────┘
                             │
                             │ QR Code Scan
                             ▼
┌──────────────────────────────────────────────────────────────────────┐
│                      API LAYER (Express Routes)                      │
│                                                                      │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐  │
│  │  /tables/occupy  │  │   /orders/       │  │ /orders/complete │  │
│  │   (QR Scan)      │  │ (Place Order)    │  │  (Close Session) │  │
│  └────────┬─────────┘  └────────┬─────────┘  └────────┬─────────┘  │
└───────────┼────────────────────┼────────────────────┼──────────────┘
            │                    │                    │
            │                    ▼                    │
            │         ┌──────────────────────┐        │
            │         │ validateSession      │        │
            │         │   Middleware         │        │
            │         └──────────┬───────────┘        │
            │                    │                    │
            ▼                    ▼                    ▼
┌──────────────────────────────────────────────────────────────────────┐
│                    CONTROLLER LAYER                                  │
│                                                                      │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐  │
│  │ TableController  │  │ OrderController  │  │ OrderController  │  │
│  │ .occupyTable()   │  │ .placeOrder()    │  │ .completeOrder() │  │
│  └────────┬─────────┘  └────────┬─────────┘  └────────┬─────────┘  │
└───────────┼────────────────────┼────────────────────┼──────────────┘
            │                    │                    │
            │                    │                    │
            ▼                    ▼                    ▼
┌──────────────────────────────────────────────────────────────────────┐
│                     SERVICE LAYER                                    │
│                                                                      │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │                    SessionService                              │  │
│  │                                                                │  │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐        │  │
│  │  │createSession │  │activateSession│  │closeSession  │        │  │
│  │  │(QR Scan)     │  │(First Order)  │  │(Complete)    │        │  │
│  │  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘        │  │
│  │         │                  │                  │                │  │
│  │  ┌──────▼──────────────────▼──────────────────▼───────┐        │  │
│  │  │  getTableSession() / isSessionValid()             │        │  │
│  │  │  getSessionById() / updateLastActivity()          │        │  │
│  │  │  expireSession()                                  │        │  │
│  │  └───────────────────────────────────────────────────┘        │  │
│  └────────────────────────────────────────────────────────────────┘  │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
                                ▼
┌──────────────────────────────────────────────────────────────────────┐
│                     DATABASE LAYER (MySQL)                           │
│                                                                      │
│  ┌──────────────────────────┐      ┌──────────────────────────┐    │
│  │       tables             │      │    table_sessions        │    │
│  ├──────────────────────────┤      ├──────────────────────────┤    │
│  │ table_id (PK)            │◄─────┤ session_id (PK)          │    │
│  │ restaurant_id            │      │ table_id (FK)            │    │
│  │ table_number             │      │ restaurant_id            │    │
│  │ table_code               │      │ status (enum)            │    │
│  │ ❌ status (IGNORED)      │      │ started_at               │    │
│  └──────────────────────────┘      │ expires_at               │    │
│                                    │ last_activity_at         │    │
│                                    │ closed_at                │    │
│                                    └──────────────────────────┘    │
└──────────────────────────────────────────────────────────────────────┘
```

## Session State Diagram

```
                          QR SCAN
                             │
                             ▼
                    ┌────────────────┐
                    │                │
                    │   ACTIVE       │ ◄─── 10-minute timer
                    │                │
                    └───┬────────┬───┘
                        │        │
            First Order │        │ Timeout (expires_at < NOW)
                        │        │
                        ▼        ▼
              ┌─────────────┐  ┌─────────────┐
              │             │  │             │
              │  OCCUPIED   │  │   EXPIRE    │
              │             │  │             │
              └──────┬──────┘  └─────────────┘
                     │
         Order       │
         Complete    │
                     ▼
              ┌─────────────┐
              │             │
              │   CLOSE     │
              │             │
              └─────────────┘
                     │
                     ▼
         New QR Scan Creates
          NEW Session
```

## Request Flow Example

### 1. Customer Scans QR Code

```
Client
  │
  │ POST /api/tables/occupy/1/T1-5
  │
  ▼
TableController.occupyTable()
  │
  │ 1. Get table by code
  │ 2. Check for existing session
  │
  ▼
SessionService.getTableSession(tableId, restaurantId)
  │
  │ SELECT ... WHERE status IN ('active', 'occupied')
  │
  ▼
Database
  │
  │ Returns: null (no existing session)
  │
  ▼
SessionService.createSession(tableId, restaurantId)
  │
  │ session_id = crypto.randomBytes(32)
  │ INSERT INTO table_sessions (...)
  │
  ▼
Database
  │
  │ Returns: session created
  │
  ▼
Client
  {
    "session_id": "a1b2c3...",
    "expires_at": "2026-03-02T10:10:00Z"
  }
```

### 2. Customer Places Order

```
Client
  │
  │ POST /api/orders
  │ { session_id, items }
  │
  ▼
validateSessionMiddleware
  │
  │ 1. Extract session_id
  │ 2. Validate session exists
  │ 3. Check status & expiration
  │
  ▼
OrderController.placeOrder()
  │
  │ 1. Get session status
  │ 2. If 'active' → activateSession()
  │ 3. If 'occupied' → updateLastActivity()
  │
  ▼
SessionService.activateSession(session_id)
  │
  │ UPDATE table_sessions
  │ SET status='occupied', expires_at=NULL
  │
  ▼
Database
  │
  │ Returns: success
  │
  ▼
Client
  {
    "order_id": "ORDER-a1b2c3-123456",
    "message": "Order placed successfully"
  }
```

### 3. Customer Completes Order

```
Client
  │
  │ POST /api/orders/complete
  │ { session_id }
  │
  ▼
OrderController.completeOrder()
  │
  │ 1. Validate session
  │ 2. Close session
  │
  ▼
SessionService.closeSession(session_id)
  │
  │ UPDATE table_sessions
  │ SET status='close', closed_at=NOW()
  │
  ▼
Database
  │
  │ Returns: success
  │
  ▼
Client
  {
    "message": "Order completed and session closed"
  }
```

## Concurrency Handling

### Scenario: Two Customers Scan Same QR Simultaneously

```
Customer A                    Customer B
    │                             │
    │ POST /occupy/1/T1-5         │ POST /occupy/1/T1-5
    │                             │
    ▼                             ▼
Check for session           Check for session
    │                             │
    │ No session found            │ No session found
    │                             │
    ▼                             ▼
Create session              Create session
    │                             │
    │ INSERT session_a            │ INSERT session_b
    │ ✅ SUCCESS                   │ ⏱️ WAIT (lock)
    │                             │
    ▼                             ▼
Return session_a            Check again
    │                             │
    │                             │ Session exists!
    │                             │ ❌ 409 CONFLICT
    │                             │
    ▼                             ▼
✅ Can browse menu          ❌ Table occupied
```

## Error Flow Example

```
Client
  │
  │ POST /api/orders (expired session)
  │
  ▼
validateSessionMiddleware
  │
  │ Get session by ID
  │
  ▼
SessionService.getSessionById()
  │
  │ Session found with status='active'
  │ expires_at = '2026-03-02T09:50:00'
  │ NOW = '2026-03-02T10:05:00'
  │
  │ expires_at < NOW → EXPIRED!
  │
  ▼
SessionService.expireSession()
  │
  │ UPDATE status='expire', closed_at=NOW()
  │
  ▼
Client
  {
    "status": 410,
    "code": "SESSION_EXPIRED",
    "message": "Session has expired"
  }
```

## Data Model

```
table_sessions
┌────────────────┬──────────────┬─────────────────────────────────┐
│ session_id     │ VARCHAR(64)  │ PRIMARY KEY                     │
│ table_id       │ INT          │ FOREIGN KEY → tables.table_id   │
│ restaurant_id  │ INT          │ FOREIGN KEY → users.restaurant  │
│ status         │ ENUM         │ 'active','occupied','close',    │
│                │              │ 'expire'                        │
│ started_at     │ DATETIME     │ Session creation time           │
│ expires_at     │ DATETIME     │ NULL for occupied sessions      │
│ last_activity  │ DATETIME     │ Last order time                 │
│ closed_at      │ DATETIME     │ Session end time                │
└────────────────┴──────────────┴─────────────────────────────────┘

Indexes:
- PRIMARY KEY: session_id
- INDEX: (table_id, restaurant_id, status)
- UNIQUE: Only ONE session per table with status IN ('active','occupied')
```

## Status Transitions

```
NULL ──(QR Scan)──> active
                     │
        ┌────────────┼────────────┐
        │            │            │
    (timeout)   (first order) (close)
        │            │            │
        ▼            ▼            ▼
     expire      occupied      close
                     │
                (complete)
                     │
                     ▼
                  close

Rules:
❌ expire → active  (NOT ALLOWED)
❌ close → active   (NOT ALLOWED)
✅ active → expire  (Automatic)
✅ active → occupied (First order)
✅ active → close   (Manual close)
✅ occupied → close (Order complete)
```
