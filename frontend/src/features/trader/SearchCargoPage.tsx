import React, { useEffect, useState } from "react";
import {
  Search,
  Compass,
  SlidersHorizontal,
  Sparkles,
  Filter,
  AlertCircle,
  RefreshCw,
  Box,
  Zap,
  Scale,
  TrendingDown,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { api } from "../../api/client";
import { CargoCategory, Container, MatchCandidate, MatchResponse, Port } from "../../types";
import { ContainerCard } from "./ContainerCard";
import { HoldBookingModal } from "./HoldBookingModal";

export const SearchCargoPage: React.FC = () => {
  const [ports, setPorts] = useState<Port[]>([]);
  const [originPortId, setOriginPortId] = useState("");
  const [destPortId, setDestPortId] = useState("");
  const [volumeCbm, setVolumeCbm] = useState(4.5);
  const [weightKg, setWeightKg] = useState(1500);
  const [cargoType, setCargoType] = useState<CargoCategory>("GENERAL");
  const [algorithm, setAlgorithm] = useState("weighted_score");
  const [readyDate, setReadyDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().split("T")[0];
  });

  const [candidates, setCandidates] = useState<MatchCandidate[]>([]);
  const [allContainers, setAllContainers] = useState<Container[]>([]);
  const [searchExecuted, setSearchExecuted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal State
  const [selectedContainer, setSelectedContainer] = useState<Container | null>(null);
  const [isHoldModalOpen, setIsHoldModalOpen] = useState(false);

  // Load ports and default containers on mount
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        const [portsRes, containersRes] = await Promise.all([
          api.ports.list(),
          api.containers.search(),
        ]);
        setPorts(portsRes.data);
        setAllContainers(containersRes.data);

        if (portsRes.data.length >= 2) {
          // Default: Nhava Sheva -> Singapore
          const innsa = portsRes.data.find((p) => p.code === "INNSA");
          const sgsin = portsRes.data.find((p) => p.code === "SGSIN");
          if (innsa) setOriginPortId(innsa.id);
          if (sgsin) setDestPortId(sgsin.id);
        }
      } catch (err) {
        console.error("Failed to load initial search data", err);
      }
    };
    loadInitialData();
  }, []);

  const handleSearch = async (e?: React.FormEvent, algoToUse?: string) => {
    if (e) e.preventDefault();
    if (!originPortId || !destPortId) return;

    const currentAlgo = algoToUse || algorithm;
    setLoading(true);
    setError(null);

    const todayStr = new Date().toISOString().split("T")[0];
    if (readyDate < todayStr) {
      setError("Cargo ready date cannot be in the past.");
      setLoading(false);
      return;
    }
    try {
      const res = await api.matching.search(
        {
          origin_port_id: originPortId,
          destination_port_id: destPortId,
          volume_cbm: Number(volumeCbm),
          weight_kg: Number(weightKg),
          cargo_type: cargoType,
          ready_date: new Date(readyDate).toISOString(),
          allow_split: false,
        },
        currentAlgo
      );

      setCandidates(res.data.candidates);
      setSearchExecuted(true);
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      const msg =
        typeof detail === "string"
          ? detail
          : detail?.message ||
            (Array.isArray(detail)
              ? detail.map((d: any) => d.msg).join(", ")
              : "Search failed. Please verify your inputs.");
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenHold = (container: Container) => {
    setSelectedContainer(container);
    setIsHoldModalOpen(true);
  };

  const userPerspectiveFilters = [
    {
      id: "weighted_score",
      userLabel: "Best Value & Trust",
      badge: "Recommended",
      badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-200",
      description: "Balances lowest price, top carrier reliability, and cut-off schedule",
      academicAlgo: "Weighted Multi-Objective Score",
      icon: Sparkles,
    },
    {
      id: "first_fit",
      userLabel: "Fastest Departure",
      badge: "Earliest Sailing",
      badgeColor: "bg-blue-100 text-blue-800 border-blue-200",
      description: "Allocates your cargo into the very first available sailing slot",
      academicAlgo: "First Fit (Arrival Order)",
      icon: Zap,
    },
    {
      id: "best_fit",
      userLabel: "Eco Max Fill",
      badge: "Tightest Fit",
      badgeColor: "bg-cyan-100 text-cyan-800 border-cyan-200",
      description: "Packs into containers with the smallest leftover gap to reduce dead freight",
      academicAlgo: "Best Fit (Residual Space Minimization)",
      icon: Layers,
    },
    {
      id: "first_fit_decreasing",
      userLabel: "Bulk & Heavy Cargo",
      badge: "High Density",
      badgeColor: "bg-purple-100 text-purple-800 border-purple-200",
      description: "Prioritizes high volume and heavy consolidated parcels first",
      academicAlgo: "First Fit Decreasing (FFD)",
      icon: Scale,
    },
    {
      id: "ortools_optimal",
      userLabel: "Lowest Absolute Rate",
      badge: "Exact Solver",
      badgeColor: "bg-amber-100 text-amber-800 border-amber-200",
      description: "Global mathematical optimization solver for absolute minimum shipping cost",
      academicAlgo: "Google OR-Tools CP-SAT Baseline",
      icon: TrendingDown,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      {/* Search Header Banner */}
      <div className="relative rounded-3xl bg-gradient-to-r from-ocean-900 via-brand-950 to-brand-900 text-white p-8 sm:p-10 shadow-2xl overflow-hidden border border-slate-800">
        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-500/20 border border-brand-400/30 text-brand-300 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Real-Time LCL Capacity Discovery Engine</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Find & Hold Partially Filled Sea Containers
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
            Directly match small exporter cargo into verified logistics provider containers. Dynamic pricing discounts space as vessel cut-off approaches.
          </p>
        </div>

        {/* Search Query Form */}
        <form onSubmit={handleSearch} className="relative z-10 mt-8 bg-white text-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Origin Port */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Origin Port</label>
              <select
                value={originPortId}
                onChange={(e) => setOriginPortId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              >
                <option value="">Select departure port...</option>
                {ports.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code}) - {p.country}
                  </option>
                ))}
              </select>
            </div>

            {/* Destination Port */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Destination Port</label>
              <select
                value={destPortId}
                onChange={(e) => setDestPortId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              >
                <option value="">Select arrival port...</option>
                {ports.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code}) - {p.country}
                  </option>
                ))}
              </select>
            </div>

            {/* Volume CBM */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs font-bold text-slate-600 uppercase tracking-wider">
                <span>Volume</span>
                <span className="font-mono text-brand-600">{volumeCbm} CBM</span>
              </div>
              <input
                type="number"
                step="any"
                min="0.1"
                max="100"
                value={volumeCbm}
                onChange={(e) => setVolumeCbm(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold font-mono focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
            </div>

            {/* Weight kg */}
            <div className="space-y-1">
              <div className="flex justify-between items-center text-xs font-bold text-slate-600 uppercase tracking-wider">
                <span>Weight</span>
                <span className="font-mono text-brand-600">{weightKg} kg</span>
              </div>
              <input
                type="number"
                step="any"
                min="1"
                max="50000"
                value={weightKg}
                onChange={(e) => setWeightKg(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold font-mono focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
            </div>
          </div>

          {/* Secondary Filters & Algorithm Selection */}
          <div className="pt-3 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500">Cargo Type:</span>
                <select
                  value={cargoType}
                  onChange={(e) => setCargoType(e.target.value as CargoCategory)}
                  className="px-2.5 py-1.5 bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none"
                >
                  <option value="GENERAL">GENERAL</option>
                  <option value="FOOD_GRADE">FOOD_GRADE</option>
                  <option value="HAZARDOUS">HAZARDOUS</option>
                  <option value="FRAGILE">FRAGILE</option>
                  <option value="LIQUIDS">LIQUIDS</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500">Ready Date:</span>
                <input
                  type="date"
                  min={new Date().toISOString().split("T")[0]}
                  value={readyDate}
                  onChange={(e) => setReadyDate(e.target.value)}
                  className="px-2.5 py-1 bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium focus:outline-none"
                />
              </div>
            </div>

            {/* Search CTA */}
            <button
              type="submit"
              disabled={loading || !originPortId || !destPortId}
              className="px-6 py-2.5 bg-brand-600 hover:bg-brand-700 active:scale-95 text-white font-bold rounded-xl text-sm shadow-md shadow-brand-500/20 flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              <span>Search & Optimize Match</span>
            </button>
          </div>

          {/* User-Perspective Booking Priority Filters */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5 uppercase tracking-wider">
                <SlidersHorizontal className="w-3.5 h-3.5 text-brand-600" />
                Select Your Shipping Priority (Matching Engine):
              </span>
              <span className="text-[11px] text-slate-400">
                Click any priority to re-rank containers in real time
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {userPerspectiveFilters.map((filter) => {
                const IconComponent = filter.icon;
                const isSelected = algorithm === filter.id;

                return (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => {
                      setAlgorithm(filter.id);
                      if (searchExecuted) handleSearch(undefined, filter.id);
                    }}
                    className={`p-3 rounded-2xl text-left transition border flex flex-col justify-between cursor-pointer ${
                      isSelected
                        ? "bg-brand-50/90 border-brand-500 ring-2 ring-brand-500/20 shadow-xs"
                        : "bg-slate-50 border-slate-200 hover:bg-slate-100 hover:border-slate-300"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1.5">
                        <span
                          className={`p-1.5 rounded-lg ${
                            isSelected
                              ? "bg-brand-600 text-white"
                              : "bg-white text-slate-600 border border-slate-200"
                          }`}
                        >
                          <IconComponent className="w-3.5 h-3.5" />
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${filter.badgeColor}`}
                        >
                          {filter.badge}
                        </span>
                      </div>
                      <div className="font-bold text-xs text-slate-900">{filter.userLabel}</div>
                      <p className="text-[11px] text-slate-500 leading-snug mt-1 line-clamp-2">
                        {filter.description}
                      </p>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[10px]">
                      <span className="text-slate-400 font-mono">Algorithm:</span>
                      <span
                        className={`font-semibold font-mono ${
                          isSelected ? "text-brand-700" : "text-slate-500"
                        }`}
                      >
                        {filter.id}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-sm text-rose-700 flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Results Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
              {searchExecuted ? `Matching Container Results (${candidates.length})` : "Available Partially Filled Containers"}
            </h2>
            <p className="text-xs text-slate-500">
              {searchExecuted
                ? `Sorted by Priority: ${
                    userPerspectiveFilters.find((f) => f.id === algorithm)?.userLabel
                  } (${
                    userPerspectiveFilters.find((f) => f.id === algorithm)?.academicAlgo
                  }) • Click "Details" on any container for full score breakdown`
                : "Browse listed containers or pick your shipping priority above to optimize match"}
            </p>
          </div>
        </div>

        {searchExecuted ? (
          candidates.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {candidates.map((cand, idx) => (
                <ContainerCard
                  key={cand.container.id || idx}
                  container={cand.container}
                  matchData={cand}
                  onHoldClick={handleOpenHold}
                />
              ))}
            </div>
          ) : (
            <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 space-y-3">
              <Box className="w-12 h-12 text-slate-300 mx-auto" />
              <h3 className="font-bold text-slate-800 text-base">No Matching Containers Found</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                No active containers match your exact port pair, volume limit, or cargo compatibility restrictions. Try adjusting volume or selecting a different port.
              </p>
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {allContainers.map((container) => (
              <ContainerCard
                key={container.id}
                container={container}
                onHoldClick={handleOpenHold}
              />
            ))}
          </div>
        )}
      </div>

      {/* Hold Modal */}
      <HoldBookingModal
        isOpen={isHoldModalOpen}
        onClose={() => setIsHoldModalOpen(false)}
        container={selectedContainer}
        defaultCbm={volumeCbm}
        defaultKg={weightKg}
        defaultCargoType={cargoType}
      />
    </div>
  );
};
