# Session Reuse Pattern - Frontend Implementation

## Problem

When a user scans a QR code and then refreshes the page (or closes and reopens the browser), the previous session is still active in the database. Without session reuse, the user would see an error message saying "Table is occupied" even though they were the original user who scanned it.

## Solution

The frontend now implements a **session reuse pattern** using localStorage:

### Flow

```
1. User scans QR code
   ↓
2. Check localStorage for existing session
   ↓
3a. If session found in localStorage:
    - Validate session with backend
    - If valid → reuse it
    - If invalid → create new session
   ↓
3b. If no session in localStorage:
    - Try to create new session
    - If 409 (conflict) → extract session_id from response
    - Store session_id and continue
   ↓
4. User can now browse menu and place orders
```

### Implementation Details

#### localStorage Key Format

```javascript
const sessionKey = `session_${restaurantId}_${tableCode}`;
// Example: "session_646095418_T646095418-5"
```

#### Session Storage

```javascript
// On successful QR scan or 409 with session_id:
localStorage.setItem(sessionKey, sessionId);
```

#### Session Validation

```javascript
// Check if stored session is still valid:
await menuservice.validateSession(sessionId);
```

#### Error Handling

| HTTP Status | Response Data | Action |
|-------------|---------------|--------|
| 200 | `{ session_id, expires_at }` | New session created, store it |
| 409 | `{ session_id, can_reuse: true }` | Reuse existing session |
| 409 | `{ can_reuse: false }` | Truly occupied by another user |
| 404 | - | Invalid table code |
| 410 | - | Session expired, create new |

## Code Example

### NewMenuTheme.jsx

```javascript
const validateTableCode = async () => {
  const restaurantId = parseInt(email, 10);
  const sessionKey = `session_${restaurantId}_${tableCode}`;
  
  // 1. Check localStorage first
  const storedSessionId = localStorage.getItem(sessionKey);
  
  if (storedSessionId) {
    try {
      // 2. Validate stored session
      await menuservice.validateSession(storedSessionId);
      setSessionId(storedSessionId);
      setTableValidated(true);
      return; // ✅ Reusing valid session
    } catch (err) {
      // Session invalid, remove it
      localStorage.removeItem(sessionKey);
    }
  }
  
  // 3. Try to create new session
  try {
    const response = await menuservice.occupyTable(restaurantId, tableCode);
    const newSessionId = response.data.session_id;
    
    localStorage.setItem(sessionKey, newSessionId);
    setSessionId(newSessionId);
    setTableValidated(true);
  } catch (err) {
    if (err?.response?.status === 409) {
      const existingSessionId = err.response.data.session_id;
      
      if (existingSessionId) {
        // 4. Reuse existing session from 409 response
        localStorage.setItem(sessionKey, existingSessionId);
        setSessionId(existingSessionId);
        setTableValidated(true);
        console.log('Reusing existing session');
      } else {
        setError('Table occupied by another customer');
      }
    }
  }
};
```

### menuservice.jsx

```javascript
// Validate if a session is still active
const validateSession = (sessionId) => {
  return axios.get(`${API_BASE_URL}/api/tables/session/${sessionId}`);
};
```

## Backend Response Format

### Successful Session Creation (200)

```json
{
  "valid": true,
  "occupied": false,
  "tableNumber": 5,
  "session_id": "a1b2c3d4e5f6...",
  "expires_at": "2026-03-02T10:10:00Z"
}
```

### Existing Session (409 - Can Reuse)

```json
{
  "valid": false,
  "occupied": true,
  "message": "Table already has an active session",
  "session_id": "a1b2c3d4e5f6...",
  "session_status": "active",
  "expires_at": "2026-03-02T10:10:00Z",
  "can_reuse": true
}
```

## User Experience

### Before (❌ Poor UX)

1. User scans QR → Session created
2. User accidentally refreshes page
3. **Error: "Table is occupied"**
4. User confused, can't continue

### After (✅ Good UX)

1. User scans QR → Session created & stored in localStorage
2. User accidentally refreshes page
3. **Session automatically reused from localStorage**
4. User continues seamlessly

## Edge Cases Handled

### Case 1: Refresh During Active Session
- ✅ Session reused from localStorage
- ✅ User continues browsing menu

### Case 2: Refresh After Session Expiration
- ✅ Validation fails (410)
- ✅ localStorage cleared
- ✅ New QR scan required

### Case 3: Different User Scans Same Table
- ✅ Backend returns 409 without session_id
- ✅ Frontend shows "Table occupied" error

### Case 4: Same User, Different Device
- ⚠️ Each device gets separate session
- ⚠️ Second device sees "Table occupied"
- 💡 Future enhancement: Allow user to claim session with auth

## Security Considerations

### localStorage Isolation

- ✅ Each table has unique key: `session_${restaurantId}_${tableCode}`
- ✅ Sessions from different tables don't conflict
- ✅ Sessions from different restaurants don't conflict

### Session Validation

- ✅ Backend validates session exists
- ✅ Backend checks session status
- ✅ Backend verifies expiration time
- ✅ Expired sessions automatically marked as 'expire'

### XSS Protection

- ✅ Session IDs are cryptographically random (256-bit)
- ✅ Session IDs don't contain sensitive data
- ✅ Session validation required before any order operation

## Testing

### Test Scenario 1: Normal Flow

```bash
1. Scan QR → session_id stored
2. Refresh page → session reused
3. Place order → works seamlessly
```

### Test Scenario 2: Expiration

```bash
1. Scan QR → session_id stored
2. Wait 10+ minutes
3. Refresh page → validation fails
4. Session cleared, error shown
5. Rescan QR → new session created
```

### Test Scenario 3: Multiple Devices

```bash
Device A:
1. Scan QR → session created
2. Browse menu

Device B:
3. Scan same QR → 409 error
4. Show "Table occupied" message
```

## Cleanup

### When to Clear Session

```javascript
// Option 1: Order completed
await completeOrder(sessionId);
localStorage.removeItem(sessionKey);

// Option 2: User manually leaves
window.addEventListener('beforeunload', () => {
  // Optional: keep session for return
  // Or clear: localStorage.removeItem(sessionKey);
});

// Option 3: Session expired (automatic)
// Handled in validation logic
```

## Future Enhancements

1. **Session Transfer Between Devices**
   - Generate QR code from session_id
   - Allow user to continue on different device

2. **Session Ownership**
   - Link session to user account (if logged in)
   - Allow session recovery across devices

3. **Multiple Sessions Per User**
   - Support party members on separate devices
   - All tied to same bill

4. **Session Timeout Warning**
   - Show countdown timer (10 min for active)
   - Prompt user before expiration
