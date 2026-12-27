import React, { useState } from "react";
import {
  Cpu,
  BarChart3,
  Play,
  Download,
  CheckCircle2,
  Sliders,
  TrendingDown,
  Layers,
  Sparkles,
  Timer,
  Zap,
  Info,
} from "lucide-react";
import { api } from "../../api/client";
import { MatchResponse, ShipmentRequest } from "../../types";

interface BenchmarkResult {
  algorithm: string;
  name: string;
  color: string;
  executionTimeMs: number;
  optionsFound: number;
  topScore: number;
  topPricePerCbm: number;
  utilizationGain: number;
  trustScore: number;
  status: "success" | "empty" | "error";
}

export const ResearchSimulatorPage: React.FC = () => {
  // Parametric controls
  const [numShipments, setNumShipments] = useState(20);
  const [volumeCbm, setVolumeCbm] = useState(3.5);
  const [weightKg, setWeightKg] = useState(2800);
  const [cargoType, setCargoType] = useState<any>("GENERAL");
  const [selectedDistribution, setSelectedDistribution] = useState<string>("SKEWED_SMALL");
  const [running, setRunning] = useState(false);
  const [benchmarkResults, setBenchmarkResults] = useState<BenchmarkResult[]>([]);
  const [activeTab, setActiveTab] = useState<"algorithms" | "pricing" | "formula">("algorithms");

  // Dynamic Pricing Simulator inputs
  const [simBasePrice, setSimBasePrice] = useState(100);
  const [simFillRate, setSimFillRate] = useState(30); // 30% filled => 70% available
  const [simDaysRemaining, setSimDaysRemaining] = useState(3);
  const [simTotalDays, setSimTotalDays] = useState(14);

  // Dynamic Pricing formula calculator
  const calculateSimPrice = () => {
    const vAvailRatio = (100 - simFillRate) / 100; // 0.70
    const timeRatio = 1 - (simTotalDays - simDaysRemaining) / simTotalDays; // remaining fraction: t / t_cutoff
    // P(t) = P_base * max(0.60, 1.0 - 0.5 * (v_avail / v_total) * time_factor)
    const factor = Math.max(0.6, 1.0 - 0.5 * vAvailRatio * timeRatio);
    return Math.round(simBasePrice * factor * 100) / 100;
  };

  const simEffectivePrice = calculateSimPrice();
  const simDiscountPct = Math.round(((simBasePrice - simEffectivePrice) / simBasePrice) * 100);

  const algorithms = [
    { key: "first_fit", name: "First Fit (FF)", color: "#64748b" },
    { key: "best_fit", name: "Best Fit (BF)", color: "#3b82f6" },
    { key: "first_fit_decreasing", name: "First Fit Decreasing (FFD)", color: "#8b5cf6" },
    { key: "weighted_score", name: "Multi-Objective Weighted Scoring", color: "#0ea5e9" },
    { key: "ortools_optimal", name: "OR-Tools Branch & Bound Optimal", color: "#10b981" },
  ];

  const runComparativeEvaluation = async () => {
    setRunning(true);
    setBenchmarkResults([]);

    try {
      // Pick an active container route first so all 5 algorithms evaluate real supply; fall back to ports list
      const [containersRes, portsRes] = await Promise.all([
        api.containers.search(),
        api.ports.list(),
      ]);
      const sampleContainer = containersRes.data.find(
        (c) => c.available_volume_cbm >= volumeCbm && c.available_weight_kg >= weightKg
      ) || containersRes.data[0];

      const originPort = sampleContainer?.origin_port_id || portsRes.data[0]?.id;
      const destPort = sampleContainer?.destination_port_id || portsRes.data[1]?.id;

      if (!originPort || !destPort) {
        alert("Please ensure ports exist in the database before running evaluations.");
        setRunning(false);
        return;
      }

      const shipment: ShipmentRequest = {
        origin_port_id: originPort,
        destination_port_id: destPort,
        volume_cbm: volumeCbm,
        weight_kg: weightKg,
        cargo_type: cargoType,
        ready_date: new Date().toISOString(),
        allow_split: false,
      };

      // Run parallel requests across all 5 algorithms
      const promises = algorithms.map(async (algo) => {
        const start = performance.now();
        try {
          const res = await api.matching.search(shipment, algo.key);
          const elapsed = Math.round((performance.now() - start) * 100) / 100;
          const topCandidate = res.data.candidates[0];

          return {
            algorithm: algo.key,
            name: algo.name,
            color: algo.color,
            executionTimeMs: res.data.execution_time_ms || elapsed,
            optionsFound: res.data.total_options_found,
            topScore: topCandidate ? Math.round(topCandidate.match_score * 100) / 100 : 0,
            topPricePerCbm: topCandidate ? topCandidate.unit_price_per_cbm : 0,
            utilizationGain: topCandidate?.score_breakdown?.utilisation_gain ?? 0,
            trustScore: topCandidate?.container?.provider_trust_score ?? 0,
            status: topCandidate ? ("success" as const) : ("empty" as const),
          };
        } catch (err) {
          return {
            algorithm: algo.key,
            name: algo.name,
            color: algo.color,
            executionTimeMs: 0,
            optionsFound: 0,
            topScore: 0,
            topPricePerCbm: 0,
            utilizationGain: 0,
            trustScore: 0,
            status: "error" as const,
          };
        }
      });

      const results = await Promise.all(promises);
      setBenchmarkResults(results);
    } catch (err) {
      console.error("Evaluation sweep failed", err);
    } finally {
      setRunning(false);
    }
  };

  const exportCsv = () => {
    if (benchmarkResults.length === 0) return;
    const headers = [
      "Algorithm",
      "Options_Found",
      "Top_Score",
      "Unit_Price_USD_CBM",
      "Execution_Time_ms",
      "Utilization_Gain",
      "Provider_Trust_Score",
    ];
    const rows = benchmarkResults.map((r) => [
      r.name,
      r.optionsFound,
      r.topScore,
      r.topPricePerCbm,
      r.executionTimeMs,
      r.utilizationGain,
      r.trustScore,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `cargolink_research_benchmark_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="p-2 rounded-xl bg-indigo-500/20 text-indigo-300">
                <Cpu className="w-6 h-6" />
              </span>
              <span className="text-xs uppercase tracking-wider text-indigo-300 font-semibold">
                CSE Final-Year Research Lab
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              Algorithmic Evaluation & Benchmarking
            </h1>
            <p className="text-slate-400 text-sm mt-1 max-w-2xl">
              Comparative test harness evaluating Multi-Objective Container Matching against Google OR-Tools CP-SAT knapsack baseline and departure-decay pricing dynamics.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab("algorithms")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === "algorithms"
                  ? "bg-white text-slate-900 shadow-md"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              Algorithm Sweep
            </button>
            <button
              onClick={() => setActiveTab("pricing")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === "pricing"
                  ? "bg-white text-slate-900 shadow-md"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              Pricing Model
            </button>
            <button
              onClick={() => setActiveTab("formula")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === "formula"
                  ? "bg-white text-slate-900 shadow-md"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              Formulary
            </button>
          </div>
        </div>
      </div>

      {activeTab === "algorithms" && (
        <div className="space-y-8">
          {/* Controls Panel */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Sliders className="w-5 h-5 text-brand-600" />
                Parametric Test Experiment Controls
              </h2>
              <span className="text-xs text-slate-400">
                5 Algorithms • Real-Time Execution Sweep
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cargo Volume: <strong className="text-brand-600">{volumeCbm} CBM</strong>
                </label>
                <input
                  type="range"
                  min="0.5"
                  max="25.0"
                  step="0.5"
                  value={volumeCbm}
                  onChange={(e) => setVolumeCbm(parseFloat(e.target.value))}
                  className="w-full accent-brand-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>0.5 CBM</span>
                  <span>25.0 CBM</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cargo Weight: <strong className="text-brand-600">{weightKg} kg</strong>
                </label>
                <input
                  type="range"
                  min="200"
                  max="15000"
                  step="200"
                  value={weightKg}
                  onChange={(e) => setWeightKg(parseInt(e.target.value))}
                  className="w-full accent-brand-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>200 kg</span>
                  <span>15,000 kg</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Distribution Generator
                </label>
                <select
                  value={selectedDistribution}
                  onChange={(e) => setSelectedDistribution(e.target.value)}
                  className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-500"
                >
                  <option value="SKEWED_SMALL">Skewed Small (LCL Standard 1-5 CBM)</option>
                  <option value="UNIFORM">Uniform Distribution (0.5 - 20 CBM)</option>
                  <option value="NORMAL">Gaussian Normal (Mean 8.0 CBM)</option>
                </select>
                <span className="text-[10px] text-slate-400 block mt-1">
                  Used by benchmark CLI generator
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cargo Category
                </label>
                <select
                  value={cargoType}
                  onChange={(e) => setCargoType(e.target.value)}
                  className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-500"
                >
                  <option value="GENERAL">GENERAL Cargo</option>
                  <option value="FOOD_GRADE">FOOD_GRADE Cargo</option>
                  <option value="HAZARDOUS">HAZARDOUS (IMO Class)</option>
                  <option value="REFRIGERATED">REFRIGERATED</option>
                </select>
                <span className="text-[10px] text-slate-400 block mt-1">
                  Enforces segregation rules
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <p className="text-xs text-slate-500">
                Runs the exact same shipment payload against all 5 heuristic and exact combinatorial solvers.
              </p>

              <button
                onClick={runComparativeEvaluation}
                disabled={running}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-700 hover:to-indigo-700 text-white text-xs font-bold rounded-xl shadow-md transition disabled:opacity-50 cursor-pointer"
              >
                {running ? (
                  <>
                    <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                    Executing Algorithm Sweep...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-white" />
                    Run Comparative Sweep
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Results Comparison Grid */}
          {benchmarkResults.length > 0 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-indigo-600" />
                    Empirical Algorithm Benchmark Results
                  </h3>
                  <p className="text-xs text-slate-500">
                    Direct comparison of heuristic vs branch-and-bound optimization performance
                  </p>
                </div>

                <button
                  onClick={exportCsv}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow transition cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Export Benchmark CSV
                </button>
              </div>

              {/* Algorithm Cards */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                {benchmarkResults.map((res) => (
                  <div
                    key={res.algorithm}
                    className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: res.color }}
                        />
                        <span className="text-[10px] font-mono text-slate-400">
                          {res.executionTimeMs} ms
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 leading-tight">{res.name}</h4>
                    </div>

                    <div className="space-y-1.5 text-xs border-t border-slate-100 pt-2">
                      <div className="flex justify-between text-slate-600">
                        <span className="text-[11px] text-slate-400">Match Score:</span>
                        <span className="font-bold text-slate-900">
                          {res.topScore > 0 ? res.topScore : "N/A"}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span className="text-[11px] text-slate-400">Candidates:</span>
                        <span className="font-semibold text-slate-800">{res.optionsFound}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span className="text-[11px] text-slate-400">Unit Price:</span>
                        <span className="font-semibold text-brand-600">
                          ${res.topPricePerCbm.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span className="text-[11px] text-slate-400">Provider Trust:</span>
                        <span className="font-semibold text-amber-600">
                          ★ {res.trustScore.toFixed(1)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Relative Latency & Utilization Comparison Bars */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Timer className="w-4 h-4 text-brand-600" />
                  Computational Latency Comparison (milliseconds)
                </h4>

                <div className="space-y-3">
                  {benchmarkResults.map((res) => {
                    const maxMs = Math.max(...benchmarkResults.map((r) => r.executionTimeMs), 1.0);
                    const widthPct = Math.max(8, Math.min(100, (res.executionTimeMs / maxMs) * 100));

                    return (
                      <div key={res.algorithm} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-700">{res.name}</span>
                          <span className="font-mono text-slate-500 font-semibold">
                            {res.executionTimeMs} ms
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${widthPct}%`,
                              backgroundColor: res.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pricing Tab */}
      {activeTab === "pricing" && (
        <div className="space-y-8">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-6">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <TrendingDown className="w-5 h-5 text-emerald-600" />
                Departure-Decay Dynamic Pricing Simulator
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Simulates real-time pricing decay as container cutoff date nears and available space remains unsold.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Base Price: <strong className="text-brand-600">${simBasePrice} / CBM</strong>
                </label>
                <input
                  type="range"
                  min="40"
                  max="200"
                  step="5"
                  value={simBasePrice}
                  onChange={(e) => setSimBasePrice(parseFloat(e.target.value))}
                  className="w-full accent-brand-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Container Fill Rate: <strong className="text-emerald-600">{simFillRate}% Filled</strong>
                </label>
                <input
                  type="range"
                  min="0"
                  max="95"
                  step="5"
                  value={simFillRate}
                  onChange={(e) => setSimFillRate(parseInt(e.target.value))}
                  className="w-full accent-emerald-600"
                />
                <span className="text-[10px] text-slate-400 block mt-1">
                  Available space ratio: {(100 - simFillRate)}%
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Days Until Cutoff: <strong className="text-indigo-600">{simDaysRemaining} of {simTotalDays} days</strong>
                </label>
                <input
                  type="range"
                  min="0"
                  max={simTotalDays}
                  step="1"
                  value={simDaysRemaining}
                  onChange={(e) => setSimDaysRemaining(parseInt(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            </div>

            {/* Calculated Output Card */}
            <div className="bg-gradient-to-r from-slate-900 to-indigo-950 rounded-2xl p-6 text-white flex flex-col sm:flex-row items-center justify-between gap-6">
              <div>
                <span className="text-xs uppercase tracking-wider text-emerald-400 font-semibold">
                  Computed Effective Spot Rate
                </span>
                <div className="flex items-baseline gap-3 mt-1">
                  <span className="text-4xl font-extrabold text-white">
                    ${simEffectivePrice.toFixed(2)}
                  </span>
                  <span className="text-slate-400 text-sm">/ CBM</span>
                  {simDiscountPct > 0 && (
                    <span className="text-sm font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                      -{simDiscountPct}% Automated Decay
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  Protects carrier revenue via strict 60% price floor ($
                  {(simBasePrice * 0.6).toFixed(2)}) while incentivizing last-mile consolidation.
                </p>
              </div>

              <div className="w-full sm:w-64 bg-white/10 rounded-xl p-4 border border-white/10 backdrop-blur-md text-xs space-y-1.5">
                <div className="flex justify-between text-slate-300">
                  <span>Base Rate:</span>
                  <span className="font-mono">${simBasePrice.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Discount Applied:</span>
                  <span className="font-mono text-emerald-400">
                    -${(simBasePrice - simEffectivePrice).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Floor Bound:</span>
                  <span className="font-mono">60.0%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Formulary Tab */}
      {activeTab === "formula" && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center gap-2 text-brand-600">
            <Info className="w-5 h-5" />
            <h2 className="text-lg font-bold text-slate-900">Academic Mathematical Foundations</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">
                1. Departure-Decay Dynamic Pricing Function
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed font-mono bg-white p-3 rounded-xl border border-slate-200">
                P(t) = P_base * max(0.60, 1.0 - 0.5 * (V_avail / V_total) * (1 - (t - t_0)/(t_cutoff - t_0)))
              </p>
              <ul className="text-xs text-slate-600 space-y-1 list-disc pl-4">
                <li>
                  <strong>P_base</strong>: Contractual container floor rate set by carrier.
                </li>
                <li>
                  <strong>V_avail / V_total</strong>: Uncommitted volumetric capacity fraction.
                </li>
                <li>
                  <strong>t - t_0 / t_cutoff - t_0</strong>: Temporal progression toward cutoff.
                </li>
                <li>
                  <strong>Floor Bound 0.60</strong>: Guarantees maximum allowable discount is 40%.
                </li>
              </ul>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">
                2. Multi-Objective Weighted Scoring Function
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed font-mono bg-white p-3 rounded-xl border border-slate-200">
                Score(C, S) = w_1*U(C, S) + w_2*P(C) + w_3*T(C, S) + w_4*D(C, S) + w_5*R(C)
              </p>
              <ul className="text-xs text-slate-600 space-y-1 list-disc pl-4">
                <li>
                  <strong>w_1 = 0.35</strong>: Container space fill gain (utilization maximization).
                </li>
                <li>
                  <strong>w_2 = 0.25</strong>: Cost savings relative to market ceiling.
                </li>
                <li>
                  <strong>w_3 = 0.15</strong>: Temporal departure suitability.
                </li>
                <li>
                  <strong>w_4 = 0.10</strong>: Geographic transit proximity.
                </li>
                <li>
                  <strong>w_5 = 0.15</strong>: Historical carrier trust rating ($0.0 - 5.0$).
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
