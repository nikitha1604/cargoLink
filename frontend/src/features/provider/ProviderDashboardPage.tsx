import React, { useEffect, useState } from "react";
import {
  Ship,
  Plus,
  ShieldCheck,
  FileText,
  Upload,
  AlertCircle,
  Star,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowRight,
  TrendingDown,
  RefreshCw,
  Clock,
  MessageSquare,
  PackageCheck,
  Navigation,
  Truck,
  CheckCircle,
} from "lucide-react";
import { api } from "../../api/client";
import { Booking, BookingStatus, Container, DocumentType, Port, ProviderDocument, ProviderProfile } from "../../types";
import { Badge } from "../../components/ui/Badge";
import { CapacityBar } from "../../components/ui/CapacityBar";
import { ListContainerModal } from "./ListContainerModal";
import { ChatDrawer } from "../chat/ChatDrawer";

export const ProviderDashboardPage: React.FC = () => {
  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const [documents, setDocuments] = useState<ProviderDocument[]>([]);
  const [containers, setContainers] = useState<Container[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [ports, setPorts] = useState<Port[]>([]);
  const [loading, setLoading] = useState(true);
  const [isListModalOpen, setIsListModalOpen] = useState(false);
  const [activeChatBookingId, setActiveChatBookingId] = useState<string | null>(null);
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null);

  // Document upload state
  const [uploadDocType, setUploadDocType] = useState<DocumentType>("BUSINESS_REGISTRATION");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [profileRes, docsRes, containersRes, portsRes, bookingsRes] = await Promise.all([
        api.providers.getMyProfile(),
        api.providers.getMyDocuments(),
        api.containers.getMine(),
        api.ports.list(),
        api.bookings.getProviderMine(),
      ]);
      setProfile(profileRes.data);
      setDocuments(docsRes.data);
      setContainers(containersRes.data);
      setPorts(portsRes.data);
      setBookings(bookingsRes.data);
    } catch (err) {
      console.error("Failed to load provider data", err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateMilestone = async (bookingId: string, nextStatus: BookingStatus, label: string) => {
    setUpdatingBookingId(bookingId);
    try {
      await api.bookings.updateStatus(bookingId, {
        to_status: nextStatus,
        notes: `Carrier confirmed milestone: ${label}`,
      });
      await loadData();
    } catch (err: any) {
      alert(err.response?.data?.detail?.message || "Failed to update cargo milestone.");
    } finally {
      setUpdatingBookingId(null);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDocumentUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadMsg({ type: "error", text: "Please select a document file to upload." });
      return;
    }

    setUploading(true);
    setUploadMsg(null);

    const formData = new FormData();
    formData.append("document_type", uploadDocType);
    formData.append("file", selectedFile);

    try {
      await api.providers.uploadDocument(formData);
      setUploadMsg({ type: "success", text: "KYC document uploaded successfully! Admin will review." });
      setSelectedFile(null);
      // Refresh docs & profile
      const [docsRes, profileRes] = await Promise.all([
        api.providers.getMyDocuments(),
        api.providers.getMyProfile(),
      ]);
      setDocuments(docsRes.data);
      setProfile(profileRes.data);
    } catch (err: any) {
      setUploadMsg({
        type: "error",
        text: err.response?.data?.detail?.message || "Document upload failed.",
      });
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin w-8 h-8 border-3 border-brand-600 border-t-transparent rounded-full" />
          <p className="text-sm font-medium text-slate-500">Loading Carrier Command Center...</p>
        </div>
      </div>
    );
  }

  const totalCapacityCbm = containers.reduce((acc, c) => acc + c.total_volume_cbm, 0);
  const totalAvailableCbm = containers.reduce((acc, c) => acc + c.available_volume_cbm, 0);
  const overallFillRate =
    totalCapacityCbm > 0
      ? Math.round(((totalCapacityCbm - totalAvailableCbm) / totalCapacityCbm) * 100)
      : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Banner & Carrier Verification Card */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-brand-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="p-2 rounded-xl bg-white/10 backdrop-blur-md">
                <Ship className="w-6 h-6 text-brand-400" />
              </span>
              <span className="text-xs uppercase tracking-wider text-brand-300 font-semibold">
                Carrier Command Center
              </span>
              <Badge status={profile?.verification_status || "PENDING"} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              {profile?.company_name || "Logistics Operations"}
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Registration No:{" "}
              <span className="font-mono text-slate-300">
                {profile?.registration_number || "REG-PENDING"}
              </span>{" "}
              • Tax ID:{" "}
              <span className="font-mono text-slate-300">{profile?.tax_id || "N/A"}</span>
            </p>
          </div>

          {/* Trust Score & Reliability Gauge */}
          <div className="flex flex-wrap items-center gap-4 bg-white/5 border border-white/10 rounded-2xl p-4 backdrop-blur-md">
            <div>
              <div className="text-xs text-slate-400 font-medium">Platform Trust Score</div>
              <div className="flex items-center gap-2 mt-0.5">
                <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
                <span className="text-2xl font-black text-white">
                  {profile?.trust_score?.toFixed(1) || "5.0"}
                </span>
                <span className="text-xs text-slate-400">/ 5.0</span>
              </div>
            </div>
            <div className="h-9 w-px bg-white/10 hidden sm:block" />
            <div>
              <div className="text-xs text-slate-400 font-medium">Completed Bookings</div>
              <div className="text-xl font-bold text-slate-200 mt-0.5">
                {profile?.total_bookings_completed ?? 0}
              </div>
            </div>
            <div className="h-9 w-px bg-white/10 hidden sm:block" />
            <div>
              <div className="text-xs text-slate-400 font-medium">Cancellations</div>
              <div className="text-xl font-bold text-rose-300 mt-0.5">
                {profile?.total_cancellations ?? 0}
              </div>
            </div>
          </div>
        </div>

        {/* Verification Status Banner */}
        {profile?.verification_status === "PENDING" && (
          <div className="mt-6 bg-amber-500/20 border border-amber-500/40 rounded-2xl p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-amber-200">KYC Verification in Progress</h4>
              <p className="text-xs text-amber-300/90 mt-0.5">
                Upload your Business Registration, Freight Forwarding License, and Cargo Insurance
                below to achieve Tier-1 Verified status. Admin team reviews pending submissions.
              </p>
            </div>
          </div>
        )}

        {profile?.verification_status === "VERIFIED" && (
          <div className="mt-6 bg-emerald-500/20 border border-emerald-500/40 rounded-2xl p-4 flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <h4 className="text-sm font-semibold text-emerald-200">
                Verified Logistics Provider
              </h4>
              <p className="text-xs text-emerald-300/90">
                Your credentials are authenticated. Your partially filled containers receive high trust score weighting in the multi-objective matcher.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Fleet KPI Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Active Containers
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">{containers.length}</div>
          <div className="text-xs text-slate-400 mt-1">Listed on maritime routes</div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Total Capacity
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {totalCapacityCbm.toFixed(1)}{" "}
            <span className="text-sm font-normal text-slate-500">CBM</span>
          </div>
          <div className="text-xs text-slate-400 mt-1">Nominal ocean volume</div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Available Space
          </div>
          <div className="text-2xl font-black text-brand-600 mt-1">
            {totalAvailableCbm.toFixed(1)}{" "}
            <span className="text-sm font-normal text-slate-500">CBM</span>
          </div>
          <div className="text-xs text-slate-400 mt-1">Uncommitted cargo volume</div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Average Fill Rate
          </div>
          <div className="text-2xl font-black text-emerald-600 mt-1">{overallFillRate}%</div>
          <div className="text-xs text-slate-400 mt-1">Space utilization index</div>
        </div>
      </div>

      {/* Main Grid: Containers List (Left 2 cols) & KYC Upload (Right 1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left Column: Container Listings */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Layers className="w-5 h-5 text-brand-600" />
                Listed LCL Containers
              </h2>
              <p className="text-xs text-slate-500">
                Manage partially filled container space and monitor live booking reservations
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={loadData}
                className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition"
                title="Refresh listings"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsListModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-xl shadow-md transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                List Container Space
              </button>
            </div>
          </div>

          {containers.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 border border-slate-200 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center">
                <Ship className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-800">No Containers Listed Yet</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Publish available space in your partially filled containers to start receiving LCL cargo bookings from verified exporters and traders.
              </p>
              <button
                onClick={() => setIsListModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 text-white text-xs font-semibold rounded-xl shadow transition"
              >
                <Plus className="w-4 h-4" />
                Create First Listing
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {containers.map((container) => {
                const effectivePrice =
                  container.current_effective_price_per_cbm || container.base_price_per_cbm;
                const hasDiscount = effectivePrice < container.base_price_per_cbm;
                const discountPct = hasDiscount
                  ? Math.round(
                      ((container.base_price_per_cbm - effectivePrice) /
                        container.base_price_per_cbm) *
                        100
                    )
                  : 0;

                return (
                  <div
                    key={container.id}
                    className="bg-white rounded-2xl p-5 border border-slate-200 hover:border-brand-300 hover:shadow-md transition space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-3">
                        <span className="px-2.5 py-1 bg-slate-100 font-mono text-xs font-bold text-slate-800 rounded-lg">
                          {container.container_number}
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          {container.container_type.replace("_", " ")}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {container.is_dynamic_pricing_enabled && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full border border-emerald-200">
                            <TrendingDown className="w-3 h-3" />
                            Dynamic Decay
                            {discountPct > 0 && ` (-${discountPct}%)`}
                          </span>
                        )}
                        <Badge status={container.status} />
                      </div>
                    </div>

                    {/* Route Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase font-semibold">
                            Origin Port
                          </div>
                          <div className="font-medium text-slate-800">
                            {container.origin_port?.name || "Port of Departure"} (
                            {container.origin_port?.code})
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0" />
                        <div>
                          <div className="text-[10px] text-slate-400 uppercase font-semibold">
                            Destination Port
                          </div>
                          <div className="font-medium text-slate-800">
                            {container.destination_port?.name || "Destination Port"} (
                            {container.destination_port?.code})
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Capacity Utilization Progress Bar */}
                    <CapacityBar
                      totalCbm={container.total_volume_cbm}
                      availableCbm={container.available_volume_cbm}
                      totalKg={container.total_weight_kg}
                      availableKg={container.available_weight_kg}
                    />

                    {/* Bottom Metadata */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-slate-500 border-t border-slate-100">
                      <div className="flex items-center gap-4">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          Departure:{" "}
                          <strong className="text-slate-700 font-semibold">
                            {new Date(container.departure_date).toLocaleDateString()}
                          </strong>
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          Cutoff:{" "}
                          <strong className="text-slate-700 font-semibold">
                            {new Date(container.cutoff_date).toLocaleDateString()}
                          </strong>
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 uppercase font-medium">
                          Rate / CBM:{" "}
                        </span>
                        <span className="text-sm font-bold text-slate-900">
                          ${effectivePrice.toFixed(2)}
                        </span>
                        {hasDiscount && (
                          <span className="text-xs text-slate-400 line-through ml-1.5">
                            ${container.base_price_per_cbm.toFixed(2)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: KYC Verification & Document Upload */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-5">
            <div>
              <h3 className="font-bold text-slate-900 flex items-center gap-2 text-base">
                <FileText className="w-5 h-5 text-brand-600" />
                KYC & Compliance Docs
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Upload operational licenses to maintain Tier-1 verification on CargoLink.
              </p>
            </div>

            {/* Document Upload Form */}
            <form onSubmit={handleDocumentUpload} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Document Type
                </label>
                <select
                  value={uploadDocType}
                  onChange={(e) => setUploadDocType(e.target.value as DocumentType)}
                  className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-500"
                >
                  <option value="BUSINESS_REGISTRATION">Company Registration Certificate</option>
                  <option value="FREIGHT_LICENSE">Freight Forwarding / MTO License</option>
                  <option value="INSURANCE">Marine Cargo Liability Insurance</option>
                  <option value="ID_PROOF">Director Identification Proof</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select File (PDF, PNG, JPG)
                </label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100 cursor-pointer"
                />
              </div>

              {uploadMsg && (
                <div
                  className={`text-xs p-3 rounded-xl ${
                    uploadMsg.type === "success"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-rose-50 text-rose-800 border border-rose-200"
                  }`}
                >
                  {uploadMsg.text}
                </div>
              )}

              <button
                type="submit"
                disabled={uploading || !selectedFile}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold rounded-xl shadow transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {uploading ? (
                  <>
                    <div className="animate-spin w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" />
                    Upload Document
                  </>
                )}
              </button>
            </form>

            {/* List of Uploaded Documents */}
            <div className="border-t border-slate-100 pt-4 space-y-3">
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Submitted Documents ({documents.length})
              </h4>

              {documents.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No documents uploaded yet.</p>
              ) : (
                <div className="space-y-2">
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2.5 overflow-hidden">
                        <FileText className="w-4 h-4 text-brand-600 shrink-0" />
                        <div className="truncate">
                          <p className="font-semibold text-slate-800 truncate">{doc.file_name}</p>
                          <p className="text-[10px] text-slate-400 uppercase">
                            {doc.document_type.replace("_", " ")} •{" "}
                            {Math.round(doc.file_size_bytes / 1024)} KB
                          </p>
                        </div>
                      </div>
                      <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full shrink-0">
                        <CheckCircle2 className="w-3 h-3" />
                        Uploaded
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Booked Cargo Manifest & Milestone Progression */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <PackageCheck className="w-5 h-5 text-brand-600" />
              Booked Cargo Manifest & Milestone Progression
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Track LCL consignments, verify CFS cargo handover, and update maritime shipping milestones
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-3 py-1 bg-slate-100 text-slate-700 rounded-full font-mono">
              Total Bookings: {bookings.length}
            </span>
            <button
              onClick={loadData}
              className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition"
              title="Refresh bookings"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {bookings.length === 0 ? (
          <div className="py-12 text-center text-slate-400 font-medium space-y-2">
            <PackageCheck className="w-12 h-12 text-slate-300 mx-auto" />
            <p className="text-sm text-slate-600 font-semibold">No cargo bookings yet</p>
            <p className="text-xs text-slate-400">
              When traders book space in your containers, their consignments and milestone actions will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => {
              const isUpdating = updatingBookingId === booking.id;

              return (
                <div
                  key={booking.id}
                  className="p-5 rounded-2xl border border-slate-200 hover:border-brand-200 bg-slate-50/50 hover:bg-white transition space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-slate-900 text-sm">
                        {booking.booking_reference}
                      </span>
                      <Badge status={booking.status} size="sm" />
                      <span className="text-xs text-slate-400 font-mono">
                        Container: {booking.container?.container_number || "LCL Unit"}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 font-mono">
                        ${booking.total_amount.toFixed(2)}
                      </span>
                      <button
                        onClick={() => setActiveChatBookingId(booking.id)}
                        className="px-3 py-1.5 bg-white hover:bg-brand-50 hover:text-brand-700 text-slate-700 font-semibold text-xs rounded-xl border border-slate-200 flex items-center gap-1.5 transition cursor-pointer shadow-sm"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Chat Trader</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                    <div>
                      <span className="text-slate-400 block font-medium">Route</span>
                      <span className="font-bold text-slate-800">
                        {booking.container?.origin_port?.code || "ORIGIN"} →{" "}
                        {booking.container?.destination_port?.code || "DEST"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block font-medium">Cargo Space</span>
                      <span className="font-bold font-mono text-slate-800">
                        {booking.allocated_volume_cbm} CBM • {booking.allocated_weight_kg} kg
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block font-medium">Cargo Category</span>
                      <span className="font-bold text-slate-800">{booking.cargo_type}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block font-medium">Locked Rate</span>
                      <span className="font-bold font-mono text-slate-800">
                        ${booking.unit_price_per_cbm.toFixed(2)} / CBM
                      </span>
                    </div>
                  </div>

                  {/* Milestone Action Controller */}
                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100">
                    <div className="text-xs text-slate-500 flex items-center gap-1.5">
                      <span className="font-semibold text-slate-700">Status Flow:</span>
                      <span>
                        {booking.status === "HOLD_PENDING" && "Trader reservation active (10m hold window)"}
                        {booking.status === "CONFIRMED" && "Payment confirmed. Awaiting cargo delivery at CFS warehouse"}
                        {booking.status === "CARGO_RECEIVED" && "Packages verified at CFS. Ready for container stuffing"}
                        {booking.status === "LOADED" && "Container sealed and staged. Ready for vessel departure"}
                        {booking.status === "IN_TRANSIT" && "Ocean vessel underway on maritime route"}
                        {booking.status === "ARRIVED" && "Vessel berthed at destination port. Destuffing underway"}
                        {booking.status === "DELIVERED" && "Cargo successfully released to consignee"}
                        {booking.status === "CANCELLED" && "Reservation cancelled"}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {booking.status === "HOLD_PENDING" && (
                        <span className="text-xs text-amber-600 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl font-medium flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          Awaiting Payment
                        </span>
                      )}

                      {booking.status === "CONFIRMED" && (
                        <button
                          onClick={() =>
                            handleUpdateMilestone(booking.id, "CARGO_RECEIVED", "Cargo Received at CFS")
                          }
                          disabled={isUpdating}
                          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <PackageCheck className="w-3.5 h-3.5" />
                          <span>{isUpdating ? "Updating..." : "Mark Cargo Received at CFS"}</span>
                        </button>
                      )}

                      {booking.status === "CARGO_RECEIVED" && (
                        <button
                          onClick={() =>
                            handleUpdateMilestone(booking.id, "LOADED", "Loaded into Container")
                          }
                          disabled={isUpdating}
                          className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>{isUpdating ? "Updating..." : "Mark Loaded into Container"}</span>
                        </button>
                      )}

                      {booking.status === "LOADED" && (
                        <button
                          onClick={() =>
                            handleUpdateMilestone(booking.id, "IN_TRANSIT", "Vessel Departed (In Transit)")
                          }
                          disabled={isUpdating}
                          className="px-3.5 py-1.5 bg-cyan-600 hover:bg-cyan-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Ship className="w-3.5 h-3.5" />
                          <span>{isUpdating ? "Updating..." : "Mark In Transit (Vessel Departed)"}</span>
                        </button>
                      )}

                      {booking.status === "IN_TRANSIT" && (
                        <button
                          onClick={() =>
                            handleUpdateMilestone(booking.id, "ARRIVED", "Arrived at Destination Port")
                          }
                          disabled={isUpdating}
                          className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          <span>{isUpdating ? "Updating..." : "Mark Arrived at Destination Port"}</span>
                        </button>
                      )}

                      {booking.status === "ARRIVED" && (
                        <button
                          onClick={() =>
                            handleUpdateMilestone(booking.id, "DELIVERED", "Delivered to Consignee")
                          }
                          disabled={isUpdating}
                          className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>{isUpdating ? "Updating..." : "Mark Delivered to Consignee"}</span>
                        </button>
                      )}

                      {booking.status === "DELIVERED" && (
                        <span className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          Shipment Complete
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* List Container Modal */}
      <ListContainerModal
        isOpen={isListModalOpen}
        onClose={() => setIsListModalOpen(false)}
        ports={ports}
        onSuccess={() => {
          setIsListModalOpen(false);
          loadData();
        }}
      />

      {/* Real-Time WebSocket Chat Drawer */}
      {activeChatBookingId && (
        <ChatDrawer
          bookingId={activeChatBookingId}
          onClose={() => setActiveChatBookingId(null)}
        />
      )}
    </div>
  );
};
