# CargoLink Matching & Optimization Engine

## 1. Problem Formulation
Less-than-Container-Load (LCL) cargo space allocation is modeled as a multi-dimensional constrained bin packing problem with dynamic pricing and segregation constraints.

Given:
- A set of partially filled containers $\mathcal{C}$, each with available volume $V_c$, payload weight capacity $W_c$, departure cut-off time $t_{\text{cutoff}, c}$, origin $O_c$, destination $D_c$, permitted cargo categories $\mathcal{A}_c$, base rate $P_c$, and carrier trust score $T_c \in [0, 5]$.
- A set of shipment requests $\mathcal{S}$, each with volume $v_s$, weight $w_s$, cargo type $k_s$, ready date $t_{\text{ready}, s}$, desired origin $O_s$, and destination $D_s$.

Objective:
Maximize total volume packed, minimize logistics costs for small traders, and maximize carrier space utilization while strictly enforcing route, deadline, weight, and chemical/biological segregation constraints.

---

## 2. Implemented Algorithms

### 2.1 First Fit (FF)
- Evaluates containers in natural arrival/listing sequence.
- Allocates the shipment to the first container satisfying:
  $$O_c = O_s, \quad D_c = D_s, \quad t_{\text{cutoff}, c} \ge t_{\text{ready}, s}, \quad k_s \in \mathcal{A}_c, \quad V_c \ge v_s, \quad W_c \ge w_s$$
- **Time Complexity**: $O(N \cdot M)$ worst-case.

### 2.2 Best Fit (BF)
- Computes residual volume for every eligible container: $R_c = V_c - v_s$.
- Assigns shipment to the container minimizing residual volume:
  $$\arg\min_{c \in \mathcal{C}_{\text{eligible}}} (V_c - v_s)$$
- Leaves larger continuous blocks of space open in other containers for subsequent larger shipments.

### 2.3 First Fit Decreasing (FFD)
- Sorts shipments descending by volume: $v_1 \ge v_2 \ge \dots \ge v_M$.
- Places each item into the first container that fits.
- Asymptotic approximation ratio: bounded within $\frac{11}{9} \text{OPT} + \frac{6}{9}$.

### 2.4 Multi-Objective Weighted Score (Proposed)
Computes a transparent composite utility score:
$$\text{Score}(c, s) = w_1 \cdot U(c, s) + w_2 \cdot P(c) + w_3 \cdot T(c, s) + w_4 \cdot D(c, s) + w_5 \cdot \text{Trust}(c)$$

*Where default weights ($\sum w_i = 1.0$):*
- $w_1 = 0.30$ (**Utilization Gain**): New space fill ratio $\frac{(V_{\text{total}} - V_c + v_s)}{V_{\text{total}}}$
- $w_2 = 0.25$ (**Price Competitiveness**): $1.0 - \frac{P(c) - P_{\min}}{P_{\max} - P_{\min}}$
- $w_3 = 0.20$ (**Time Fit**): Buffer quality between cargo readiness and vessel cutoff
- $w_4 = 0.15$ (**Proximity Fidelity**): Route alignment metric
- $w_5 = 0.10$ (**Provider Trust**): Carrier reliability score $\frac{T_c}{5.0}$

### 2.5 Google OR-Tools CP-SAT (Optimal Baseline)
Formulates an exact Mixed-Integer Linear Program (MILP):
- Binary variables $x_{s, c} \in \{0, 1\}$.
- Constraints:
  $$\sum_{c} x_{s, c} \le 1 \quad \forall s$$
  $$\sum_{s} x_{s, c} \cdot v_s \le V_c \quad \forall c$$
  $$\sum_{s} x_{s, c} \cdot w_s \le W_c \quad \forall c$$
- Maximize:
  $$\sum_{s, c} x_{s, c} \cdot (1000 \cdot v_s - \text{Cost}_{s, c})$$

---

## 3. Dynamic Pricing Model
Price discounts decay proportionally to remaining capacity and cut-off proximity:
$$P(t) = P_{\text{base}} \times \max\left(0.60, 1.0 - 0.50 \times \left(\frac{V_{\text{available}}}{V_{\text{total}}}\right) \times \left(1.0 - \frac{t - t_0}{t_{\text{cutoff}} - t_0}\right)\right)$$
