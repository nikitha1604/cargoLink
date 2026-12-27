import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { Anchor, Box, LogOut, Shield, User, Compass, FlaskConical } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { HoldCountdownPill } from "../ui/HoldCountdownPill";

export const Navbar: React.FC = () => {
  const { user, logout, isAuthenticated } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="sticky top-0 z-40 w-full glass-panel border-b border-slate-200/80 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-700 to-brand-500 flex items-center justify-center text-white shadow-md shadow-brand-500/20 group-hover:scale-105 transition">
            <Box className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-xl tracking-tight text-slate-900">
                Cargo<span className="text-brand-600">Link</span>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-brand-100 text-brand-800 px-1.5 py-0.5 rounded">
                LCL Sea
              </span>
            </div>
            <p className="text-[10px] text-slate-400 font-medium">Partially Filled Container Booking</p>
          </div>
        </Link>

        {/* Center Nav Links */}
        <nav className="hidden md:flex items-center gap-1 text-sm font-medium text-slate-600">
          {(!isAuthenticated() || user?.role === "TRADER") && (
            <Link
              to="/search"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg hover:text-brand-600 hover:bg-slate-100/70 transition"
            >
              <Compass className="w-4 h-4 text-brand-500" />
              <span>Find Container Space</span>
            </Link>
          )}

          {isAuthenticated() && user?.role === "TRADER" && (
            <Link
              to="/trader/bookings"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg hover:text-brand-600 hover:bg-slate-100/70 transition"
            >
              <Anchor className="w-4 h-4 text-slate-400" />
              <span>My Cargo Bookings</span>
            </Link>
          )}

          {isAuthenticated() && user?.role === "PROVIDER" && (
            <Link
              to="/provider/dashboard"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-emerald-700 bg-emerald-50 hover:bg-emerald-100 font-semibold transition"
            >
              <Box className="w-4 h-4 text-emerald-600" />
              <span>Carrier Fleet Dashboard</span>
            </Link>
          )}

          {isAuthenticated() && user?.role === "ADMIN" && (
            <Link
              to="/admin/dashboard"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg hover:text-brand-600 hover:bg-slate-100/70 transition"
            >
              <Shield className="w-4 h-4 text-purple-500" />
              <span>Admin Verification</span>
            </Link>
          )}

          {/* Research Evaluation Simulator (Hidden as requested) */}
          {/* 
          <Link
            to="/research"
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-brand-700 bg-brand-50 hover:bg-brand-100 font-semibold transition"
          >
            <FlaskConical className="w-4 h-4 text-brand-600" />
            <span>Research Lab</span>
          </Link>
          */}
        </nav>

        {/* Right Action Bar */}
        <div className="flex items-center gap-3">
          <HoldCountdownPill />

          {isAuthenticated() && user ? (
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex flex-col text-right">
                <span className="text-xs font-bold text-slate-800">{user.full_name}</span>
                <span className="text-[10px] uppercase font-mono font-semibold text-brand-600">
                  {user.role}
                </span>
              </div>
              <button
                onClick={handleLogout}
                title="Log out"
                className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="px-3.5 py-1.5 text-sm font-semibold text-slate-700 hover:text-brand-600 transition"
              >
                Log In
              </Link>
              <Link
                to="/register"
                className="px-4 py-1.5 text-sm font-semibold bg-brand-600 hover:bg-brand-700 text-white rounded-xl shadow-sm transition"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
