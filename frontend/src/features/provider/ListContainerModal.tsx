import React, { useState } from "react";
import { X, Box, ArrowRight, TrendingDown } from "lucide-react";
import { api } from "../../api/client";
import { CargoCategory, ContainerType, Port } from "../../types";

interface ListContainerModalProps {
  isOpen: boolean;
  onClose: () => void;
  ports: Port[];
  onSuccess: () => void;
}

export const ListContainerModal: React.FC<ListContainerModalProps> = ({
  isOpen,
  onClose,
  ports,
  onSuccess,
}) => {
  const [containerNumber, setContainerNumber] = useState("");
  const [containerType, setContainerType] = useState<ContainerType>("20FT_STANDARD");
  const [originPortId, setOriginPortId] = useState("");
  const [destPortId, setDestPortId] = useState("");
  const [departureDate, setDepartureDate] = useState("");
  const [cutoffDate, setCutoffDate] = useState("");
  const [totalCbm, setTotalCbm] = useState(33.2);
  const [totalKg, setTotalKg] = useState(28000);
  const [basePrice, setBasePrice] = useState(85.0);
  const [minBookingCbm, setMinBookingCbm] = useState(1.0);
  const [dynamicPricing, setDynamicPricing] = useState(true);
  const [allowedTypes, setAllowedTypes] = useState<CargoCategory[]>(["GENERAL", "FOOD_GRADE"]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleContainerTypeChange = (t: ContainerType) => {
    setContainerType(t);
    if (t === "20FT_STANDARD" || t === "20FT_REEFER") {
      setTotalCbm(33.2);
      setTotalKg(28000);
    } else if (t === "40FT_HC") {
      setTotalCbm(76.4);
      setTotalKg(28600);
    } else {
      setTotalCbm(67.7);
      setTotalKg(26500);
    }
  };

  const toggleCategory = (cat: CargoCategory) => {
    if (allowedTypes.includes(cat)) {
      setAllowedTypes(allowedTypes.filter((c) => c !== cat));
    } else {
      setAllowedTypes([...allowedTypes, cat]);
    }
  };

  const nowIso = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const now = new Date();
    const cutoff = new Date(cutoffDate);
    const departure = new Date(departureDate);

    if (cutoff <= now) {
      setError("Cargo cut-off date must be in the future.");
      setLoading(false);
      return;
    }

    if (departure <= cutoff) {
      setError("Vessel departure date must be strictly after the cargo cut-off date.");
      setLoading(false);
      return;
    }

    try {
      await api.containers.create({
        container_number: containerNumber,
        container_type: containerType,
        origin_port_id: originPortId,
        destination_port_id: destPortId,
        departure_date: new Date(departureDate).toISOString(),
        cutoff_date: new Date(cutoffDate).toISOString(),
        total_volume_cbm: Number(totalCbm),
        total_weight_kg: Number(totalKg),
        base_price_per_cbm: Number(basePrice),
        min_booking_cbm: Number(minBookingCbm),
        is_dynamic_pricing_enabled: dynamicPricing,
        allowed_cargo_types: allowedTypes,
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to list container.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-xl w-full overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-ocean-900 to-brand-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/10 rounded-xl">
              <Box className="w-6 h-6 text-brand-300" />
            </div>
            <div>
              <h3 className="font-bold text-lg">List Container Capacity</h3>
              <p className="text-xs text-brand-200">Post partially filled space for exporter matching</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="m-5 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Container Number</label>
              <input
                type="text"
                required
                value={containerNumber}
                onChange={(e) => setContainerNumber(e.target.value.toUpperCase())}
                placeholder="MSKU-104928-3"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Container Type</label>
              <select
                value={containerType}
                onChange={(e) => handleContainerTypeChange(e.target.value as ContainerType)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              >
                <option value="20FT_STANDARD">20ft Standard (33.2 CBM)</option>
                <option value="40FT_STANDARD">40ft Standard (67.7 CBM)</option>
                <option value="40FT_HC">40ft High Cube (76.4 CBM)</option>
                <option value="20FT_REEFER">20ft Reefer</option>
                <option value="40FT_REEFER">40ft Reefer</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Origin Port</label>
              <select
                required
                value={originPortId}
                onChange={(e) => setOriginPortId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              >
                <option value="">Select departure...</option>
                {ports.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Destination Port</label>
              <select
                required
                value={destPortId}
                onChange={(e) => setDestPortId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              >
                <option value="">Select arrival...</option>
                {ports.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Cargo Cut-Off Date</label>
              <input
                type="datetime-local"
                min={nowIso}
                required
                value={cutoffDate}
                onChange={(e) => setCutoffDate(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Vessel Departure Date</label>
              <input
                type="datetime-local"
                min={cutoffDate || nowIso}
                required
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Total CBM</label>
              <input
                type="number"
                step="any"
                required
                value={totalCbm}
                onChange={(e) => setTotalCbm(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Total kg</label>
              <input
                type="number"
                step="any"
                required
                value={totalKg}
                onChange={(e) => setTotalKg(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Base $/CBM</label>
              <input
                type="number"
                step="any"
                required
                value={basePrice}
                onChange={(e) => setBasePrice(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold text-emerald-600"
              />
            </div>
          </div>

          {/* Dynamic Pricing Toggle */}
          <div className="p-4 bg-emerald-50/60 rounded-2xl border border-emerald-200 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl">
                <TrendingDown className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-emerald-950 block">Enable Dynamic Departure Decay</span>
                <p className="text-[11px] text-emerald-700">
                  Automatically discounts remaining space as cut-off approaches (min floor 60%) to maximize fill rate.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={dynamicPricing}
              onChange={(e) => setDynamicPricing(e.target.checked)}
              className="w-5 h-5 accent-emerald-600 rounded cursor-pointer"
            />
          </div>

          {/* Permitted Cargo Pills */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">Permitted Cargo Categories</label>
            <div className="flex flex-wrap gap-2">
              {(["GENERAL", "FOOD_GRADE", "HAZARDOUS", "FRAGILE", "LIQUIDS", "REFRIGERATED"] as CargoCategory[]).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition border ${
                      allowedTypes.includes(cat)
                        ? "bg-brand-600 text-white border-brand-600 shadow-2xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="pt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-2 py-3 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl text-sm shadow-md shadow-brand-500/20 flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Listing..." : "Post Container Listing"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
