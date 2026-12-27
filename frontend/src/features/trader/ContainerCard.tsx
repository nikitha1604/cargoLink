import React, { useState } from "react";
import { ArrowRight, Calendar, CheckCircle2, ShieldCheck, Sparkles, TrendingDown } from "lucide-react";
import { Container, MatchCandidate } from "../../types";
import { CapacityBar } from "../../components/ui/CapacityBar";
import { ScoreBreakdownModal } from "../../components/ui/ScoreBreakdownModal";

interface ContainerCardProps {
  container: Container;
  matchData?: MatchCandidate;
  onHoldClick: (container: Container) => void;
}

export const ContainerCard: React.FC<ContainerCardProps> = ({
  container,
  matchData,
  onHoldClick,
}) => {
  const [showBreakdown, setShowBreakdown] = useState(false);

  const effPrice = container.current_effective_price_per_cbm || container.base_price_per_cbm;
  const hasDiscount = effPrice < container.base_price_per_cbm;
  const discountPct = hasDiscount
    ? Math.round(((container.base_price_per_cbm - effPrice) / container.base_price_per_cbm) * 100)
    : 0;

  const cutoff = new Date(container.cutoff_date);
  const departure = new Date(container.departure_date);
  const now = new Date();
  const daysLeft = Math.max(0, Math.ceil((cutoff.getTime() - now.getTime()) / (1000 * 86400)));

  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md transition-all p-5 sm:p-6 space-y-4 relative overflow-hidden group">
        {/* Dynamic Discount Highlight Ribbon */}
        {hasDiscount && (
          <div className="absolute -top-1 -right-1 bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-[10px] font-bold px-3 py-1 rounded-bl-xl shadow-xs flex items-center gap-1">
            <TrendingDown className="w-3 h-3" />
            <span>-{discountPct}% Dynamic Price Decay</span>
          </div>
        )}

        {/* Route Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-slate-900 text-base">
                  {container.origin_port?.name || "Origin Port"}
                </span>
                <span className="text-xs font-mono font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                  {container.origin_port?.code}
                </span>
                <ArrowRight className="w-4 h-4 text-brand-500" />
                <span className="font-extrabold text-slate-900 text-base">
                  {container.destination_port?.name || "Destination Port"}
                </span>
                <span className="text-xs font-mono font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                  {container.destination_port?.code}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-mono mt-0.5">Box: {container.container_number} ({container.container_type})</p>
            </div>
          </div>

          {/* Match Score Badge (if from search result) */}
          {matchData && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowBreakdown(true)}
                className="flex items-center gap-1.5 px-3 py-1 bg-brand-50 hover:bg-brand-100 border border-brand-200 text-brand-800 rounded-xl text-xs font-bold transition cursor-pointer"
                title="Click to view full 5-weight score breakdown"
              >
                <Sparkles className="w-3.5 h-3.5 text-brand-600" />
                <span>Match: {(matchData.match_score * 100).toFixed(0)}%</span>
                <span className="text-[10px] text-brand-600 underline ml-0.5">Details</span>
              </button>
            </div>
          )}
        </div>

        {/* Timing & Dates */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
          <div>
            <span className="text-slate-400 block font-medium">Cargo Cut-Off</span>
            <div className="flex items-center gap-1 font-semibold text-slate-800 mt-0.5">
              <Calendar className="w-3.5 h-3.5 text-rose-500" />
              <span>{cutoff.toLocaleDateString()}</span>
            </div>
            <span className="text-[10px] text-rose-600 font-medium">({daysLeft} days left)</span>
          </div>

          <div>
            <span className="text-slate-400 block font-medium">Vessel Departure</span>
            <div className="flex items-center gap-1 font-semibold text-slate-800 mt-0.5">
              <Calendar className="w-3.5 h-3.5 text-brand-500" />
              <span>{departure.toLocaleDateString()}</span>
            </div>
          </div>

          <div className="col-span-2 sm:col-span-1">
            <span className="text-slate-400 block font-medium">Verified Carrier</span>
            <div className="flex items-center gap-1 font-semibold text-slate-800 mt-0.5 truncate">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">{container.provider_company_name || "Apex Logistics"}</span>
            </div>
            <span className="text-[10px] text-emerald-700 font-mono font-medium">
              ★ {container.provider_trust_score?.toFixed(1) || "4.8"} Trust Score
            </span>
          </div>
        </div>

        {/* Capacity Gauge */}
        <CapacityBar
          availableCbm={container.available_volume_cbm}
          totalCbm={container.total_volume_cbm}
          availableKg={container.available_weight_kg}
          totalKg={container.total_weight_kg}
        />

        {/* Cargo Restrictions Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] text-slate-400 font-medium mr-1">Permitted:</span>
          {container.allowed_cargo_types.map((cat, i) => (
            <span
              key={i}
              className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700"
            >
              {cat}
            </span>
          ))}
        </div>

        {/* Pricing & Booking CTA */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900 font-mono">
                ${effPrice.toFixed(2)}
              </span>
              <span className="text-xs text-slate-500 font-medium">/ CBM</span>
              {hasDiscount && (
                <span className="text-xs text-slate-400 line-through font-mono">
                  ${container.base_price_per_cbm.toFixed(2)}
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-400">Min. order: {container.min_booking_cbm} CBM</p>
          </div>

          <button
            onClick={() => onHoldClick(container)}
            className="px-5 py-2.5 bg-brand-600 hover:bg-brand-700 active:scale-95 text-white text-xs font-bold rounded-xl shadow-md shadow-brand-500/20 transition flex items-center gap-2 cursor-pointer"
          >
            <span>Hold Space (10-Min)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Score Breakdown Modal */}
      {matchData && (
        <ScoreBreakdownModal
          isOpen={showBreakdown}
          onClose={() => setShowBreakdown(false)}
          containerNumber={container.container_number}
          breakdown={matchData.score_breakdown}
          matchScore={matchData.match_score}
        />
      )}
    </>
  );
};
