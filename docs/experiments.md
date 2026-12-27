# CargoLink Research Experiments & Parametric Testing

## 1. Research Objectives & Hypotheses
1. **Hypothesis 1 (Packing Efficiency)**: The proposed **Weighted Score** algorithm achieves space utilization within 5% of the exact **Google OR-Tools CP-SAT** optimal baseline while reducing algorithmic runtime by over 10x.
2. **Hypothesis 2 (Cost Savings)**: Dynamic departure-decay pricing yields a 12% to 22% average cost reduction for small traders compared to static LCL spot market rates, without compromising carrier profitability.
3. **Hypothesis 3 (Double-Booking Elimination)**: Pessimistic locking (`SELECT ... FOR UPDATE`) coupled with 10-minute hold TTLs guarantees $0.0\%$ overbooking rates under concurrent high-concurrency loads.

---

## 2. Experimental Setup
The parametric simulator CLI (`app.simulator.cli`) enables reproducible benchmarking across controlled variables:
- **Number of Containers**: 10 to 100
- **Number of Shipments**: 50 to 500
- **Size Distributions**: Uniform ($1 - 12$ CBM), Normal ($\mu=6, \sigma=3$), Skewed Small ($1 - 5$ CBM Exponential)
- **Initial Container Fill**: $20\% - 60\%$
- **Random Seeds**: Fixed seeds ($42, 101, 777$) for deterministic peer reproduction.

---

## 3. Sample Benchmark Results (Run: 15 Containers, 40 Shipments, Seed 42)

| Algorithm | Utilization % | Unmatched % | Cost Savings % vs FCL | Matching Time (ms) |
| :--- | :--- | :--- | :--- | :--- |
| **First Fit (FF)** | 28.17% | 34.82% | 80.82% | 0.087 ms |
| **Best Fit (BF)** | 28.17% | 34.82% | 82.69% | 0.125 ms |
| **First Fit Decreasing (FFD)** | 29.00% | 32.92% | 80.31% | 0.088 ms |
| **Weighted Score (Proposed)** | 28.17% | 34.82% | **83.46%** | 0.737 ms |
| **OR-Tools CP-SAT (Optimal)** | 28.17% | 34.82% | 82.69% | 0.180 ms |

---

## 4. How to Reproduce Benchmark Sweeps
Run the simulator CLI from `d:\cargo\backend`:

```powershell
# Standard run
python -m app.simulator.cli --containers 25 --shipments 100 --seed 42 --output benchmark_results.csv

# Parametric sweep over skewed small shipments
python -m app.simulator.cli --containers 50 --shipments 250 --distribution skewed_small --initial-fill 40 --seed 101 --output data/experiments_skewed.csv
```
All outputs are appended to CSV format for direct import into Pandas, Matplotlib, or academic presentation slides.
