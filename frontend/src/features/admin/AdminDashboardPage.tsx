import React, { useEffect, useState } from "react";
import {
  ShieldAlert,
  CheckCircle,
  XCircle,
  FileText,
  Users,
  Box,
  CreditCard,
  TrendingUp,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Building,
  AlertTriangle,
} from "lucide-react";
import { api } from "../../api/client";
import { ProviderProfile } from "../../types";
import { Badge } from "../../components/ui/Badge";

interface PlatformStats {
  total_users: number;
  total_containers: number;
  active_containers: number;
  total_bookings: number;
  confirmed_bookings: number;
  total_revenue_inr: number;
}

export const AdminDashboardPage: React.FC = () => {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [pendingProviders, setPendingProviders] = useState<ProviderProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState<{ [key: string]: string }>({});

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [statsRes, pendingRes] = await Promise.all([
        api.admin.getStats(),
        api.admin.getPendingProviders(),
      ]);
      setStats(statsRes.data);
      setPendingProviders(pendingRes.data);
    } catch (err) {
      console.error("Failed to fetch admin data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleVerify = async (profileId: string, status: "VERIFIED" | "REJECTED") => {
    const notes = reviewNotes[profileId] || (status === "VERIFIED" ? "Approved by Admin KYC review." : "Documents insufficient or invalid.");
    setActionLoadingId(profileId);
    try {
      await api.admin.verifyProvider(profileId, status, notes);
      await loadAdminData();
    } catch (err) {
      console.error("Failed to verify provider", err);
      alert("Failed to update carrier verification status.");
    } finally {
      setActionLoadingId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full" />
          <p className="text-sm font-medium text-slate-500">Loading Governance & Analytics Portal...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="p-2 rounded-xl bg-indigo-500/20 text-indigo-300">
                <ShieldCheck className="w-6 h-6" />
              </span>
              <span className="text-xs uppercase tracking-wider text-indigo-300 font-semibold">
                Administrator Control Center
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              Platform Governance & Analytics
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Verify maritime carriers, audit KYC compliance, and monitor LCL market utilization.
            </p>
          </div>

          <button
            onClick={loadAdminData}
            className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold backdrop-blur-md transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh Analytics
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Users
            </div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">
              {stats?.total_users ?? 0}
            </div>
            <div className="text-[11px] text-slate-400">Traders & Carriers</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <Box className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              LCL Containers
            </div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">
              {stats?.active_containers ?? 0}{" "}
              <span className="text-xs text-slate-400 font-normal">
                / {stats?.total_containers ?? 0} total
              </span>
            </div>
            <div className="text-[11px] text-emerald-600 font-semibold">Active available routes</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Confirmed Bookings
            </div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">
              {stats?.confirmed_bookings ?? 0}{" "}
              <span className="text-xs text-slate-400 font-normal">
                / {stats?.total_bookings ?? 0} holds
              </span>
            </div>
            <div className="text-[11px] text-slate-400">Paid space allocations</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <CreditCard className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Platform Gross Revenue
            </div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">
              ₹{(stats?.total_revenue_inr ?? 0).toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-400">Processed in Razorpay Sandbox</div>
          </div>
        </div>
      </div>

      {/* Carrier KYC Approvals Section */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-600" />
              Pending Carrier KYC Verifications
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Review freight credentials, registration certs, and grant Tier-1 verified carrier status.
            </p>
          </div>
          <span className="px-3 py-1 bg-amber-100 text-amber-800 text-xs font-bold rounded-full">
            {pendingProviders.length} Pending
          </span>
        </div>

        {pendingProviders.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">All Carrier Applications Reviewed</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              No pending KYC documents require administrator verification right now.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingProviders.map((provider) => {
              const isProcessing = actionLoadingId === provider.id;

              return (
                <div key={provider.id} className="p-6 hover:bg-slate-50/50 transition space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Building className="w-4 h-4 text-slate-400" />
                        <h3 className="text-base font-bold text-slate-900">
                          {provider.company_name}
                        </h3>
                        <Badge status={provider.verification_status} />
                      </div>
                      <div className="text-xs text-slate-500 mt-1 flex flex-wrap gap-x-4 gap-y-1">
                        <span>
                          Registration No:{" "}
                          <strong className="font-mono text-slate-700">
                            {provider.registration_number}
                          </strong>
                        </span>
                        {provider.tax_id && (
                          <span>
                            Tax ID:{" "}
                            <strong className="font-mono text-slate-700">{provider.tax_id}</strong>
                          </span>
                        )}
                        <span>
                          Initial Trust Score:{" "}
                          <strong className="text-amber-600">
                            ★ {provider.trust_score.toFixed(1)} / 5.0
                          </strong>
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleVerify(provider.id, "VERIFIED")}
                        disabled={isProcessing}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold rounded-xl shadow-sm transition cursor-pointer"
                      >
                        <CheckCircle className="w-4 h-4" />
                        Approve & Verify
                      </button>
                      <button
                        onClick={() => handleVerify(provider.id, "REJECTED")}
                        disabled={isProcessing}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 disabled:opacity-40 text-xs font-semibold rounded-xl transition cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        Reject
                      </button>
                    </div>
                  </div>

                  {/* Uploaded Documents List */}
                  <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 space-y-2">
                    <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-brand-600" />
                      Uploaded Verification Documents ({provider.documents?.length || 0})
                    </div>

                    {provider.documents && provider.documents.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-1">
                        {provider.documents.map((doc) => (
                          <div
                            key={doc.id}
                            className="bg-white p-2.5 rounded-xl border border-slate-200 flex items-center justify-between text-xs shadow-xs"
                          >
                            <div className="truncate mr-2">
                              <p className="font-semibold text-slate-800 truncate">{doc.file_name}</p>
                              <p className="text-[10px] text-slate-400 uppercase">
                                {doc.document_type.replace("_", " ")}
                              </p>
                            </div>
                            <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                              {Math.round(doc.file_size_bytes / 1024)} KB
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-amber-700 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        No documents attached. You may approve based on manual phone verification or request documents.
                      </p>
                    )}

                    {/* Review Notes Input */}
                    <div className="pt-2">
                      <input
                        type="text"
                        placeholder="Optional audit review notes (e.g. 'Verified Ministry of Shipping certificate')..."
                        value={reviewNotes[provider.id] || ""}
                        onChange={(e) =>
                          setReviewNotes({ ...reviewNotes, [provider.id]: e.target.value })
                        }
                        className="w-full text-xs px-3 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
