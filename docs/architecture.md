# CargoLink System Architecture

## 1. System Overview
CargoLink is a specialized platform for matching and booking unused capacity in Less-than-Container-Load (LCL) sea freight containers. It is engineered to satisfy both commercial production demands and rigorous CSE academic research evaluation.

```mermaid
graph TD
    Trader[Trader Client] -->|REST API & WebSockets| API[FastAPI Backend Server]
    Provider[Provider Client] -->|KYC Upload & Container Listing| API
    Admin[Admin Client] -->|Carrier Verification & Audit| API
    
    API -->|Async Session via asyncpg| DB[(PostgreSQL 16 Database)]
    API -->|Pure Python Heuristics & OR-Tools| MatchEngine[Optimization Engine]
    API -->|Local Storage S3 API| Storage[(Local Storage S3-Adapter)]
    API -->|Idempotent Webhooks & Sandbox| Razorpay[Razorpay Sandbox Gateway]
    API -->|Broadcasts: Chat, Capacity, Status| WS[WebSocket Manager]
    
    subgraph "Optimization Engine"
        MatchEngine --> FF[First Fit Heuristic]
        MatchEngine --> BF[Best Fit Heuristic]
        MatchEngine --> FFD[First Fit Decreasing]
        MatchEngine --> WS_Algo[Multi-Objective Weighted Score]
        MatchEngine --> OR[Google OR-Tools CP-SAT Solver]
    end
```

---

## 2. Concurrency & Anti-Double-Booking Architecture
1. **Pessimistic Row Locking (`SELECT ... FOR UPDATE`)**:
   - Holds are placed within an atomic database transaction.
   - When a hold is initiated, the target container is locked exclusively at the row level.
   - Any active holds on that container with `hold_expires_at < NOW()` are automatically marked `HOLD_EXPIRED` and released back to available volume before verifying capacity limits.
2. **Hold Expiry Management**:
   - Holds default to a 10-minute TTL window (`hold_expires_at = NOW() + INTERVAL '10 minutes'`).
   - Dual cleanup strategy:
     - **Lazy evaluation**: Expired holds on a specific container are freed on-demand during subsequent hold attempts.
     - **Asynchronous background sweeper**: An event-loop task running every 60 seconds scans for orphaned expired holds.
3. **Payment Webhook Idempotency**:
   - Webhook processing generates a deterministic idempotency hash: `SHA256(order_id + ":" + payment_id)`.
   - Repeated deliveries from Razorpay return HTTP 200 without duplicating booking status transitions or ledger records.

---

## 3. Real-Time WebSocket Infrastructure
Active WebSocket channels are partitioned into 3 topics:
- `container:{container_id}`: Broadcasts `CAPACITY_UPDATED` whenever a hold is created, expired, or cancelled.
- `booking:{booking_id}`: Broadcasts `BOOKING_STATUS_CHANGED` as cargo moves across milestones (`HOLD_PENDING` $\to$ `CONFIRMED` $\to$ `CARGO_RECEIVED` $\to$ `LOADED` $\to$ `IN_TRANSIT` $\to$ `ARRIVED` $\to$ `DELIVERED`).
- `chat:{booking_id}`: Bi-directional messaging channel between the authenticated Trader and Provider.

---

## 4. Storage Abstraction
Provider KYC compliance files (Commercial Registration, Maritime Freight Licenses, Insurance Bonds) are handled through `StorageService` (`app/core/storage.py`), exposing an S3-compatible interface backed by local filesystem paths in development.
