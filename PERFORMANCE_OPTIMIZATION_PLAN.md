# Qresto-II Performance Optimization Plan

## Objective
Current codebase ko optimize karke higher concurrent active users handle karna, without changing user-facing behavior.

---

## Current Situation (Codebase-based)
- Backend: Node.js + Express + MySQL + Socket.IO
- DB Pool: low limit (`connectionLimit: 10`)
- Frontend: multiple pages pe frequent polling (5s)
- Heartbeat + activity checks regular interval par
- PM2 config single app style (cluster mode not enabled)

Estimated current capacity (safe): **~100–250 concurrent active users** (VPS dependent).

---

## Problems and Solutions

### 1) Excessive polling load
**Problem:** 5-second polling multiple pages par simultaneously.

**Solution:**
- Socket-first realtime updates use karo.
- Polling ko fallback mode me rakho.
- Polling interval disconnected state me 15–30s.
- Same session ke liye duplicate polling avoid.

---

### 2) Socket + polling duplicate traffic
**Problem:** Same data ke liye socket listeners + polling dono.

**Solution:**
- Connected state: socket events only.
- Reconnect/failure state: adaptive polling fallback.

---

### 3) Heartbeat overhead
**Problem:** Heartbeat ke saath activity-status calls bhi frequent.

**Solution:**
- 60s par only heartbeat call.
- Activity status check 3–5 min par ya visibility change par.
- Backend par heartbeat write throttling (e.g., 30s minimum update interval).

---

### 4) DB pool bottleneck
**Problem:** Pool size low causes queueing under load.

**Solution:**
- `connectionLimit` increase (e.g., 20–30, VPS pe depend).
- `queueLimit` bounded rakho.
- Proper indexes add:
  - `table_sessions(session_id, status, last_activity_at)`
  - `orders(session_id, status, created_at)`
  - `cart_items(session_id, item_id)`

---

### 5) PM2 production settings
**Problem:** Single-instance setup + watch mode in production.

**Solution:**
- `exec_mode: cluster`
- `instances: max` (or fixed based on vCPU)
- `watch: false` in production

---

### 6) Socket scaling across instances
**Problem:** Multi-instance me room/events sync issue aa sakta hai.

**Solution:**
- Redis adapter for Socket.IO (`@socket.io/redis-adapter`) add karo.

---

### 7) Heavy console logs
**Problem:** High-frequency logs CPU and I/O load badhate hain.

**Solution:**
- Structured log levels use karo (`error/warn/info/debug`).
- Production me debug logs reduce karo.

---

## Expected Capacity After Optimization

If above items properly implement + test:

- 2 vCPU / 4 GB: **~250–500 concurrent active users**
- 4 vCPU / 8 GB: **~500–1200 concurrent active users**
- 8 vCPU / 16 GB: **~1200–2500+ concurrent active users**

> Practical target for 4 vCPU / 8 GB: **800+ concurrent active users** (with proper tuning).

---

## Will Existing Behavior Change?
**User-facing behavior should remain same** if changes are implemented correctly:
- QR scan flow
- Controller/Viewer role model
- Shared cart
- Order placement/status updates
- Session expiry behavior

Only backend efficiency and scalability improve honge.

---

## Validation Checklist (Must)
- Load test (k6) with real user flows
- Success criteria:
  - Error rate < 1%
  - p95 response time < 500ms
  - CPU < 75%, RAM < 80%
- Monitor:
  - DB slow queries
  - API latency
  - Socket disconnect/reconnect rate

---

## Rollout Plan
1. Staging me optimizations deploy
2. Load test baseline vs optimized compare
3. Production canary rollout
4. Metrics observe for 24–48h
5. Full rollout

---

## Final Note
Exact max users fixed number nahi hota; final capacity always infra + traffic pattern + query quality + realtime event rate par depend karegi. But this optimization plan se significant scale gain expected hai.
