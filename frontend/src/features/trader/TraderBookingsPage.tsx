import React, { useEffect, useState } from "react";
import { MessageSquare, CreditCard, Clock, AlertTriangle, CheckCircle, Package, ArrowRight, XCircle } from "lucide-react";
import confetti from "canvas-confetti";
import { api } from "../../api/client";
import { Booking, BookingStatus } from "../../types";
import { Badge } from "../../components/ui/Badge";
import { ChatDrawer } from "../chat/ChatDrawer";

import { useHoldStore } from "../../store/holdStore";

export const TraderBookingsPage: React.FC = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeChatBookingId, setActiveChatBookingId] = useState<string | null>(null);
  const [payingBookingId, setPayingBookingId] = useState<string | null>(null);

  const { activeHold, clearHold } = useHoldStore();

  const loadBookings = async () => {
    try {
      const res = await api.bookings.getMy();
      setBookings(res.data);
      if (activeHold && !res.data.some((b) => b.id === activeHold.id && b.status === "HOLD_PENDING")) {
        clearHold();
      }
    } catch (err) {
      console.error("Failed to load trader bookings", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
    const interval = setInterval(loadBookings, 4000);
    return () => clearInterval(interval);
  }, []);

  const handlePayNow = async (booking: Booking) => {
    setPayingBookingId(booking.id);
    try {
      // 1. Create order
      const orderRes = await api.payments.createOrder(booking.id);

      // Check if standard Razorpay SDK is loaded
      const Razorpay = (window as any).Razorpay;
      if (Razorpay && orderRes.data.key_id !== "rzp_test_placeholder") {
        const options = {
          key: orderRes.data.key_id,
          amount: Math.round(orderRes.data.amount * 100),
          currency: orderRes.data.currency,
          name: "CargoLink LCL",
          description: `Booking ${orderRes.data.booking_reference}`,
          order_id: orderRes.data.order_id,
          handler: async (response: any) => {
            await api.payments.verify({
              booking_id: booking.id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
            clearHold();
            await loadBookings();
          },
          theme: { color: "#0c8ee9" },
        };
        const rzp = new Razorpay(options);
        rzp.open();
      } else {
        // Test Sandbox Simulation (Instant confirmation without external popup)
        await api.payments.verify({
          booking_id: booking.id,
          razorpay_order_id: orderRes.data.order_id,
          razorpay_payment_id: `pay_sandbox_${Date.now()}`,
          razorpay_signature: "mock_signature_sandbox",
        });
        confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
        clearHold();
        await loadBookings();
      }
    } catch (err: any) {
      alert(err.response?.data?.detail?.message || "Payment simulation failed.");
    } finally {
      setPayingBookingId(null);
    }
  };

  const handleCancel = async (bookingId: string) => {
    if (!window.confirm("Are you sure you want to cancel this booking?")) return;
    try {
      await api.bookings.cancel(bookingId, "Cancelled by trader.");
      if (activeHold?.id === bookingId) {
        clearHold();
      }
      await loadBookings();
    } catch (err) {
      console.error("Cancel failed", err);
    }
  };

  const milestones: { key: BookingStatus; label: string }[] = [
    { key: "HOLD_PENDING", label: "Held (10m)" },
    { key: "CONFIRMED", label: "Confirmed" },
    { key: "CARGO_RECEIVED", label: "Cargo Received" },
    { key: "LOADED", label: "Loaded" },
    { key: "IN_TRANSIT", label: "In Transit" },
    { key: "ARRIVED", label: "Arrived" },
    { key: "DELIVERED", label: "Delivered" },
  ];

  const getMilestoneIndex = (status: BookingStatus) => {
    return milestones.findIndex((m) => m.key === status);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">My Cargo Bookings</h1>
          <p className="text-xs text-slate-500">Track active holds, confirm payments, and follow vessel milestones</p>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-400 font-medium">Loading your bookings...</div>
      ) : bookings.length === 0 ? (
        <div className="p-12 bg-white rounded-3xl border border-slate-200 text-center space-y-3">
          <Package className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="font-bold text-slate-800 text-base">No Bookings Placed Yet</h3>
          <p className="text-xs text-slate-500">Search available container capacity and place a 10-minute hold to get started.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {bookings.map((booking) => {
            const currentIdx = getMilestoneIndex(booking.status);
            const isHoldPending = booking.status === "HOLD_PENDING";

            return (
              <div
                key={booking.id}
                className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-6 hover:shadow-md transition"
              >
                {/* Top Info Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-brand-50 text-brand-600 rounded-2xl">
                      <Package className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-900">{booking.booking_reference}</span>
                        <Badge status={booking.status} size="sm" />
                      </div>
                      <p className="text-xs text-slate-500 font-mono mt-0.5">
                        Container: {booking.container?.container_number} • {booking.container?.origin_port?.code} →{" "}
                        {booking.container?.destination_port?.code}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-xs text-slate-400 block font-medium">Total Amount</span>
                      <span className="text-xl font-black text-slate-900 font-mono">
                        ${booking.total_amount.toFixed(2)}
                      </span>
                    </div>

                    {isHoldPending && (
                      <button
                        onClick={() => handlePayNow(booking)}
                        disabled={payingBookingId === booking.id}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-md shadow-emerald-500/20 flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>{payingBookingId === booking.id ? "Processing..." : "Pay Now (Sandbox)"}</span>
                      </button>
                    )}

                    <button
                      onClick={() => setActiveChatBookingId(booking.id)}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-brand-50 hover:text-brand-700 text-slate-700 font-semibold text-xs rounded-xl border border-slate-200 flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>Chat</span>
                    </button>

                    {booking.status !== "CANCELLED" && booking.status !== "DELIVERED" && (
                      <button
                        onClick={() => handleCancel(booking.id)}
                        className="p-2 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 transition"
                        title="Cancel reservation"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Cargo Details Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <div>
                    <span className="text-slate-400 block font-medium">Allocated Space</span>
                    <span className="font-bold font-mono text-slate-800 text-sm">
                      {booking.allocated_volume_cbm} CBM
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">Weight</span>
                    <span className="font-bold font-mono text-slate-800 text-sm">
                      {booking.allocated_weight_kg} kg
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">Category</span>
                    <span className="font-bold font-mono text-slate-800 text-sm">
                      {booking.cargo_type}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">Locked Rate</span>
                    <span className="font-bold font-mono text-slate-800 text-sm">
                      ${booking.unit_price_per_cbm.toFixed(2)}/CBM
                    </span>
                  </div>
                </div>

                {/* Visual Milestone Stepper */}
                {booking.status !== "CANCELLED" && (
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                      Vessel & Cargo Milestone Timeline
                    </span>
                    <div className="flex items-center justify-between w-full overflow-x-auto pb-2">
                      {milestones.map((m, idx) => {
                        const isDone = currentIdx >= idx;
                        const isCurrent = currentIdx === idx;
                        return (
                          <div key={m.key} className="flex-1 flex flex-col items-center min-w-[70px] relative">
                            {idx > 0 && (
                              <div
                                className={`absolute top-3.5 right-1/2 left-[-50%] h-0.5 z-0 ${
                                  isDone ? "bg-emerald-500" : "bg-slate-200"
                                }`}
                              />
                            )}
                            <div
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold z-10 transition ${
                                isCurrent
                                  ? "bg-brand-600 text-white ring-4 ring-brand-100 animate-pulse"
                                  : isDone
                                  ? "bg-emerald-500 text-white"
                                  : "bg-slate-200 text-slate-400"
                              }`}
                            >
                              {isDone && !isCurrent ? <CheckCircle className="w-4 h-4" /> : idx + 1}
                            </div>
                            <span
                              className={`text-[11px] font-medium mt-1.5 text-center ${
                                isCurrent ? "text-brand-600 font-bold" : isDone ? "text-slate-700" : "text-slate-400"
                              }`}
                            >
                              {m.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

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
