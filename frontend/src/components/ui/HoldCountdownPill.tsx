import React, { useEffect } from "react";
import { Clock, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useHoldStore } from "../../store/holdStore";

export const HoldCountdownPill: React.FC = () => {
  const { activeHold, secondsRemaining, tick } = useHoldStore();

  useEffect(() => {
    if (!activeHold) return;
    const interval = setInterval(() => {
      tick();
    }, 1000);
    return () => clearInterval(interval);
  }, [activeHold, tick]);

  if (!activeHold || activeHold.status !== "HOLD_PENDING" || secondsRemaining <= 0) return null;

  const mins = Math.floor(secondsRemaining / 60);
  const secs = secondsRemaining % 60;
  const timeStr = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

  const isUrgent = secondsRemaining < 180; // Under 3 mins

  return (
    <Link
      to="/trader/bookings"
      className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold shadow-sm transition border ${
        isUrgent
          ? "bg-rose-50 text-rose-700 border-rose-300 animate-bounce"
          : "bg-amber-50 text-amber-800 border-amber-300"
      }`}
    >
      <Clock className={`w-3.5 h-3.5 ${isUrgent ? "text-rose-600 animate-spin" : "text-amber-600"}`} />
      <span>Hold Active: <strong className="font-mono">{timeStr}</strong></span>
      <ArrowRight className="w-3 h-3 opacity-60" />
    </Link>
  );
};
