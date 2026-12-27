# CargoLink: Capstone Presentation & Viva Defense Guide

> **Target Audience**: 4-Member CSE Capstone Team  
> **Evaluation Criteria**: Working Integrated System, Algorithmic & Parametric Testing, Research Analysis, System Documentation, and Viva Defense.

---

## 1. 4-Member Team Role Breakdown for Presentation

| Member | Focus Area | What They Present During the Demo |
| :--- | :--- | :--- |
| **Member 1 (System Architect & Backend)** | Architecture & Database Concurrency | • Microservice-ready modular monolith (FastAPI, SQLAlchemy 2.0 async, PostgreSQL 16)<br>• Anti-overbooking concurrency control via `SELECT ... FOR UPDATE` row-level locks<br>• 10-minute hold reservation with lazy TTL expiration |
| **Member 2 (Optimization & Algorithm Lead)** | The 5 Matching Engines & Bin Packing | • 2-Dimensional Multi-Container Knapsack Problem (Volume vs. Weight)<br>• Comparative evaluation: First Fit vs. Best Fit vs. FFD ($11/9$ approx) vs. Weighted Score vs. Google OR-Tools CP-SAT<br>• Co-loading segregation (hazardous vs food-grade) |
| **Member 3 (Market Economics & Pricing Engine)** | Departure-Decay Dynamic Pricing & Trust Score | • Mathematical formulation: $P(t) = P_{\text{base}} \times \max(0.60, 1.0 - 0.5 \times \dots)$<br>• 60% price floor protection & up to 40% automated discounts<br>• Provider Trust Rating formula ($0.0 - 5.0$) penalizing cancellations |
| **Member 4 (Frontend UI/UX & Real-Time Comms)** | React Application & WebSockets & Payments | • React 18, Vite, TypeScript, Tailwind CSS, TanStack Query, Zustand<br>• Real-time WebSocket pub/sub for capacity broadcast and live chat drawer<br>• Idempotent Razorpay test payment integration with HMAC-SHA256 signature verification |

---

## 2. 10-Minute Live Demo Script for Evaluators

```
[Minute 0-2] ──► Member 1: Project Objective & Architecture Overview
                 - Problem: Traded LCL cargo has 30-40% empty space shipped globally.
                 - Solution: Real-time discovery, optimization & 10-min reservation platform.

[Minute 2-4] ──► Member 2: Trader Search & 5-Algorithm Comparison
                 - Open http://localhost:5173/search
                 - Enter Nhava Sheva (INNSA) to Singapore (SGSIN), 2 CBM, 1500 kg.
                 - Switch between algorithms: Best Fit, Weighted Score, and OR-Tools.
                 - Click "Score Breakdown" to show the 5 trade-off weights.

[Minute 4-6] ──► Member 1 & 4: Concurrency Lock & Razorpay Payment
                 - Click "Hold Space" -> Confirm 10-Min Hold -> Confetti fires!
                 - Show global hold countdown pill: 09:59 ... 09:58.
                 - Go to "My Cargo Bookings" -> Click "Pay Now".
                 - Explain idempotent payment verification -> status turns "CONFIRMED".

[Minute 6-7] ──► Member 4: Real-Time WebSocket Chat
                 - Click "Chat Carrier" -> Live slide-out drawer opens.
                 - Send a message over WebSocket -> instant broadcast with zero page refresh.

[Minute 7-8] ──► Member 3: Carrier Command Center & KYC Review
                 - Log in as Carrier -> Show Trust Score (★ 4.8 / 5.0) & KYC document uploader.
                 - Show container fleet utilization progress bars (CBM and kg).
                 - Log in as Admin -> Show Governance Dashboard & KPI gross revenue.

[Minute 8-10] ──► Member 2 & 3: Research Lab & Simulator Benchmarks
                 - Open http://localhost:5173/research
                 - Click "Run Comparative Sweep" across all 5 algorithms.
                 - Show latency comparison bars and click "Export CSV Benchmark".
```

---

## 3. Top 15 Viva & Examiner Questions with Model Answers

### Q1. Why did you use `SELECT ... FOR UPDATE` instead of Optimistic Locking?
**Answer**: Optimistic locking (e.g., version checking `WHERE version = :expected`) fails when multiple traders attempt to book the last remaining space concurrently; it simply aborts transactions and requires trader retries. In cargo logistics, traders want a guaranteed hold. Pessimistic row-level locking (`SELECT ... FOR UPDATE`) serializes access at the database level: the first transaction holds the lock, verifies capacity, deducts space, and commits atomically, guaranteeing **0.0% overbooking rate** with no lost updates.

### Q2. What is the difference between "Cubing Out" and "Weighing Out"?
**Answer**: 
- **Cubing out**: When a container runs out of physical volume (CBM) while remaining under its legal weight limit (e.g. lightweight apparel or footwear).
- **Weighing out**: When a container reaches its maximum allowable gross payload weight (kg) while empty space remains (e.g. steel coils, marble).
CargoLink models both simultaneously as a **2-Dimensional Knapsack Constraint**.

### Q3. Why do you have 5 algorithms instead of just 1?
**Answer**: Academic research requires comparing a proposed solution against established baselines:
1. **First Fit**: Greedy industry baseline ($O(N)$).
2. **Best Fit**: Classic residual volume minimizer ($O(N)$).
3. **First Fit Decreasing (FFD)**: Proven $11/9 \times \text{OPT}$ approximation bound ($O(M \log M)$).
4. **Weighted Score (Proposed)**: Multi-objective formulation balancing space fill, price, cut-off time buffer, geographic route, and carrier trust score.
5. **Google OR-Tools CP-SAT**: Combinatorial exact branch-and-bound baseline showing theoretical global maximum.

### Q4. How does the departure-decay pricing formula protect carrier revenue?
**Answer**: The formula is $P(t) = P_{\text{base}} \times \max\left(0.60, 1.0 - 0.5 \times \frac{V_{\text{avail}}}{V_{\text{total}}} \times \left(1 - \frac{t - t_0}{t_{\text{cutoff}} - t_0}\right)\right)$.  
The strict **$0.60$ floor bound** guarantees that no matter how close to cut-off the container gets, the discount never exceeds 40%. This prevents distressed pricing while monetizing capacity that would otherwise sail empty.

### Q5. How does the 10-minute hold expiration work without cron job overhead?
**Answer**: CargoLink uses a **hybrid expiration model**:
1. **Lazy on-demand evaluation**: Whenever any user queries or attempts to lock a container, `release_expired_holds_for_container()` checks for expired holds (`hold_expires_at < now()`), marks them `HOLD_EXPIRED`, and restores the CBM/kg back to the container inside the same row lock transaction.
2. **Background sweep**: A periodic async task runs every 60 seconds as a safety net.

### Q6. How is Razorpay webhook idempotency handled?
**Answer**: When a payment verification request or webhook arrives, the backend looks up the `order_id` in the `payments` table. If the order is already marked `SUCCESS`, the handler returns the existing confirmed booking without modifying state, re-charging, or emitting duplicate notifications.

### Q7. How does the real-time chat handle connection drops?
**Answer**: The WebSocket client implements reconnection logic and stores messages in PostgreSQL. If the connection drops, upon reconnect the client fetches full history via `GET /api/v1/chat/{bookingId}/messages` before listening for new incoming `NEW_MESSAGE` WebSocket events.

### Q8. What happens if hazardous cargo is co-loaded with food items?
**Answer**: [compatibility.py](file:///d:/cargo/backend/app/matching/compatibility.py) maintains strict IMO segregation pairs. `frozenset({"HAZARDOUS", "FOOD_GRADE"})` is marked incompatible. The algorithm excludes food containers if hazardous cargo is requested.

### Q9. Why FastAPI over Django or Flask?
**Answer**: FastAPI provides native Python `async/await` concurrency for high-throughput I/O (handling WebSockets, database row locks, and external payment APIs concurrently) with automatic OpenAPI/Swagger documentation and Pydantic v2 type safety.

### Q10. What is the role of PostGIS in this project?
**Answer**: PostgreSQL PostGIS stores geographic port coordinates (latitude/longitude) and calculates real maritime great-circle distances via the Haversine formula, driving the `proximity` sub-score in the matching engine.

---

## 4. Verification Check Commands

To demonstrate the test suite and benchmark during your evaluation:

```powershell
# 1. Run all 13 automated tests (demonstrating concurrency, idempotency, matching, pricing)
cd d:\cargo\backend
venv\Scripts\python -m pytest tests/ -v

# 2. Run the research simulator CLI benchmark
venv\Scripts\python -m app.simulator.cli --containers 20 --shipments 80 --output benchmark_results.csv

# 3. View live Swagger documentation
# Open http://localhost:8000/docs
```
