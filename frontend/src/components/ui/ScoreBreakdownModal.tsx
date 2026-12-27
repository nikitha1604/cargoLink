import React from "react";
import { X, Award, BarChart3, Clock, DollarSign, MapPin, ShieldCheck } from "lucide-react";
import { ScoreBreakdown } from "../../types";

interface ScoreBreakdownModalProps {
  isOpen: boolean;
  onClose: () => void;
  containerNumber: string;
  breakdown: ScoreBreakdown;
  matchScore: number;
}

export const ScoreBreakdownModal: React.FC<ScoreBreakdownModalProps> = ({
  isOpen,
  onClose,
  containerNumber,
  breakdown,
  matchScore,
}) => {
  if (!isOpen) return null;

  const metrics = [
    {
      title: "Utilisation Gain (w₁)",
      weight: "30%",
      score: breakdown.utilisation_gain,
      icon: <BarChart3 className="w-4 h-4 text-brand-600" />,
      desc: "How effectively adding this cargo optimizes the remaining void volume in the box.",
      color: "bg-brand-500",
    },
    {
      title: "Price Competitiveness (w₂)",
      weight: "25%",
      score: breakdown.price_score,
      icon: <DollarSign className="w-4 h-4 text-emerald-600" />,
      desc: "Price score normalized against available spot market container listings on this route.",
      color: "bg-emerald-500",
    },
    {
      title: "Time Fit (w₃)",
      weight: "20%",
      score: breakdown.time_fit,
      icon: <Clock className="w-4 h-4 text-amber-600" />,
      desc: "Optimality of the buffer days between shipment ready date and vessel cargo cut-off.",
      color: "bg-amber-500",
    },
    {
      title: "Route & Port Proximity (w₄)",
      weight: "15%",
      score: breakdown.proximity,
      icon: <MapPin className="w-4 h-4 text-indigo-600" />,
      desc: "Direct port-to-port fidelity and geographic alignment calculated via Haversine geodesics.",
      color: "bg-indigo-500",
    },
    {
      title: "Carrier Trust Score (w₅)",
      weight: "10%",
      score: breakdown.provider_trust,
      icon: <ShieldCheck className="w-4 h-4 text-purple-600" />,
      desc: "Carrier reliability rating derived from verification, completion history, and cancellation rate.",
      color: "bg-purple-500",
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-lg w-full overflow-hidden">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-brand-900 to-ocean-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/10 rounded-xl backdrop-blur-md">
              <Award className="w-6 h-6 text-brand-300" />
            </div>
            <div>
              <h3 className="font-bold text-lg">Multi-Objective Score Breakdown</h3>
              <p className="text-xs text-brand-200 font-mono">Container {containerNumber}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Total Score Banner */}
        <div className="bg-brand-50 px-6 py-4 border-b border-brand-100 flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-brand-800 uppercase tracking-wider">
              Total Composite Weighted Match
            </span>
            <p className="text-xs text-brand-600">Formula: Σ (wᵢ × ComponentScoreᵢ)</p>
          </div>
          <div className="text-right">
            <span className="text-3xl font-black text-brand-700 font-mono">
              {(matchScore * 100).toFixed(1)}%
            </span>
          </div>
        </div>

        {/* Breakdown Items */}
        <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
          {metrics.map((m, idx) => (
            <div key={idx} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {m.icon}
                  <span className="font-semibold text-slate-800 text-sm">{m.title}</span>
                  <span className="text-[11px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-mono font-medium">
                    Weight: {m.weight}
                  </span>
                </div>
                <span className="font-mono font-bold text-slate-800 text-sm">
                  {(m.score * 100).toFixed(1)}%
                </span>
              </div>

              {/* Progress bar */}
              <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                <div
                  className={`h-full ${m.color} transition-all duration-500`}
                  style={{ width: `${Math.min(100, m.score * 100)}%` }}
                />
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">{m.desc}</p>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-medium rounded-xl text-sm transition shadow-sm"
          >
            Close Breakdown
          </button>
        </div>
      </div>
    </div>
  );
};
