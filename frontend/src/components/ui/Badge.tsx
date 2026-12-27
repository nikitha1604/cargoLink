import React from "react";
import clsx from "clsx";

interface BadgeProps {
  status: string;
  size?: "sm" | "md" | "lg";
}

export const Badge: React.FC<BadgeProps> = ({ status, size = "md" }) => {
  const s = status.toUpperCase();

  const getStyle = () => {
    switch (s) {
      case "AVAILABLE":
      case "VERIFIED":
      case "CONFIRMED":
      case "DELIVERED":
      case "SUCCESS":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "HOLD_PENDING":
      case "PENDING":
        return "bg-amber-50 text-amber-700 border-amber-200 animate-pulse";
      case "IN_TRANSIT":
      case "LOADED":
      case "CARGO_RECEIVED":
        return "bg-brand-50 text-brand-700 border-brand-200";
      case "HOLD_EXPIRED":
      case "REJECTED":
      case "CANCELLED":
      case "FAILED":
        return "bg-rose-50 text-rose-700 border-rose-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const sizeClass = {
    sm: "px-2 py-0.5 text-xs",
    md: "px-2.5 py-1 text-xs font-semibold",
    lg: "px-3 py-1.5 text-sm font-semibold",
  }[size];

  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full border tracking-wide uppercase font-mono",
        getStyle(),
        sizeClass
      )}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
      {status.replace(/_/g, " ")}
    </span>
  );
};
