import React, { useEffect, useState } from "react";
import { X, Clock, ShieldCheck, AlertCircle, ArrowRight, Check } from "lucide-react";
import confetti from "canvas-confetti";
import { api } from "../../api/client";
import { CargoCategory, Container } from "../../types";
import { useHoldStore } from "../../store/holdStore";
import { useNavigate } from "react-router-dom";

interface HoldBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  container: Container | null;
  defaultCbm?: number;
  defaultKg?: number;
  defaultCargoType?: CargoCategory;
}

export const HoldBookingModal: React.FC<HoldBookingModalProps> = ({
  isOpen,
  onClose,
  container,
  defaultCbm = 3.5,
  defaultKg = 1200,
  defaultCargoType = "GENERAL",
}) => {
  const [cbm, setCbm] = useState(defaultCbm);
  const [kg, setKg] = useState(defaultKg);
  const [cargoType, setCargoType] = useState<CargoCategory>(defaultCargoType);
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { setActiveHold } = useHoldStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (isOpen && container) {
      setCbm(defaultCbm);
      setKg(defaultKg);
      const allowed = container.allowed_cargo_types || [];
      setCargoType(
        allowed.length > 0 && !allowed.includes(defaultCargoType)
          ? allowed[0]
          : defaultCargoType
      );
      setError(null);
    }
  }, [isOpen, container, defaultCbm, defaultKg, defaultCargoType]);

  if (!isOpen || !container) return null;

  const unitPrice = container.current_effective_price_per_cbm || container.base_price_per_cbm;
  const totalCost = (cbm * unitPrice).toFixed(2);

  const isCutoffPassed = new Date(container.cutoff_date) <= new Date();

  const handleSubmitHold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCutoffPassed) {
      setError("Cargo cut-off has passed for this container. Booking is closed.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const res = await api.bookings.hold({
        container_id: container.id,
        allocated_volume_cbm: Number(cbm),
        allocated_weight_kg: Number(kg),
        cargo_type: cargoType,
        cargo_description: description || "LCL Commercial Shipment",
      });

      // Save to hold store
      setActiveHold(res.data);

      // Trigger Confetti Celebration
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.6 },
      });

      onClose();
      navigate("/trader/bookings");
    } catch (err: any) {
      setError(
        err.response?.data?.detail?.message || "Failed to hold space. Another trader may have just reserved it."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-lg w-full overflow-hidden">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-brand-900 to-ocean-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/20 text-amber-300 rounded-xl border border-amber-400/30">
              <Clock className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h3 className="font-bold text-lg">Reserve Cargo Space (10-Min Hold)</h3>
              <p className="text-xs text-brand-200">
                Pessimistic row locking guarantees no double booking
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selected Route Info */}
        <div className="p-4 bg-slate-50 border-b border-slate-100 grid grid-cols-3 gap-2 text-xs font-mono">
          <div>
            <span className="text-slate-400 block text-[10px]">ROUTE</span>
            <span className="font-bold text-slate-800">
              {container.origin_port?.code} → {container.destination_port?.code}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block text-[10px]">CUT-OFF</span>
            <span className={`font-bold ${isCutoffPassed ? "text-rose-600" : "text-slate-800"}`}>
              {new Date(container.cutoff_date).toLocaleDateString()}
            </span>
          </div>
          <div className="text-right">
            <span className="text-slate-400 block text-[10px]">RATE</span>
            <span className="font-bold text-emerald-600">${unitPrice.toFixed(2)}/CBM</span>
          </div>
        </div>

        {isCutoffPassed && (
          <div className="m-5 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Booking closed: The cargo cut-off date for this container has already passed. Please select a later departure.</span>
          </div>
        )}

        {error && (
          <div className="m-5 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmitHold} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Volume (CBM)</label>
              <input
                type="number"
                step="any"
                min="0.1"
                max={container.available_volume_cbm}
                required
                value={cbm}
                onChange={(e) => setCbm(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition"
              />
              <span className="text-[10px] text-slate-400">Max available: {container.available_volume_cbm} CBM</span>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Weight (kg)</label>
              <input
                type="number"
                step="any"
                min="1"
                max={container.available_weight_kg}
                required
                value={kg}
                onChange={(e) => setKg(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition"
              />
              <span className="text-[10px] text-slate-400">Max available: {Math.round(container.available_weight_kg)} kg</span>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">Cargo Category</label>
            <select
              value={cargoType}
              onChange={(e) => setCargoType(e.target.value as CargoCategory)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition"
            >
              {container.allowed_cargo_types.map((cat, i) => (
                <option key={i} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">Goods Description / HS Code</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Cotton garment cartons (HS 6109)"
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition"
            />
          </div>

          {/* Pricing Total Summary Box */}
          <div className="p-4 bg-gradient-to-br from-brand-50 to-blue-50/50 rounded-2xl border border-brand-200/80 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-brand-900 block">Total Estimated Cost</span>
              <span className="text-[11px] text-brand-700 font-mono">
                {cbm} CBM × ${unitPrice.toFixed(2)}/CBM
              </span>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-brand-900 font-mono">${totalCost}</span>
              <span className="text-[10px] block text-brand-600 font-medium">Locked for 10 minutes</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Capacity will be deducted immediately. If unpaid after 10 min, space releases automatically.</span>
          </div>

          <div className="pt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || isCutoffPassed}
              className="flex-2 py-3 bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold rounded-xl text-sm shadow-md shadow-brand-500/20 flex items-center justify-center gap-2 transition disabled:opacity-70 cursor-pointer"
            >
              {isCutoffPassed
                ? "Booking Closed (Cut-off Passed)"
                : loading
                ? "Acquiring Row Lock..."
                : "Confirm 10-Min Hold"}
              {!isCutoffPassed && <ArrowRight className="w-4 h-4" />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
