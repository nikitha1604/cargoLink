import React from "react";

interface CapacityBarProps {
  availableCbm: number;
  totalCbm: number;
  availableKg: number;
  totalKg: number;
}

export const CapacityBar: React.FC<CapacityBarProps> = ({
  availableCbm,
  totalCbm,
  availableKg,
  totalKg,
}) => {
  const usedCbm = Math.max(0, totalCbm - availableCbm);
  const fillPct = Math.min(100, Math.round((usedCbm / Math.max(1, totalCbm)) * 100));

  const getBarColor = () => {
    if (fillPct >= 85) return "bg-rose-500";
    if (fillPct >= 50) return "bg-amber-500";
    return "bg-brand-500";
  };

  return (
    <div className="space-y-1.5 w-full">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-500 font-medium">Container Fill Rate</span>
        <span className="font-semibold text-slate-800">{fillPct}% Filled</span>
      </div>

      {/* Progress Track */}
      <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden flex">
        <div
          className={`h-full transition-all duration-500 rounded-full ${getBarColor()}`}
          style={{ width: `${fillPct}%` }}
        />
      </div>

      <div className="flex justify-between items-center text-[11px] text-slate-500 font-mono pt-0.5">
        <span>
          Avail: <strong className="text-slate-700">{availableCbm.toFixed(1)}</strong> / {totalCbm.toFixed(1)} CBM
        </span>
        <span>
          Avail: <strong className="text-slate-700">{Math.round(availableKg)}</strong> / {Math.round(totalKg)} kg
        </span>
      </div>
    </div>
  );
};
