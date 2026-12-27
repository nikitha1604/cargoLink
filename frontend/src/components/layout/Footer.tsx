import React from "react";
import { Box, Github, Shield, Sparkles } from "lucide-react";

export const Footer: React.FC = () => {
  return (
    <footer className="bg-ocean-900 text-slate-400 py-12 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="space-y-3 col-span-1 md:col-span-2">
          <div className="flex items-center gap-2 text-white">
            <div className="p-1.5 bg-brand-600 rounded-lg">
              <Box className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight">CargoLink Platform</span>
          </div>
          <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
            Real-time cargo space matching and reservation system for partially filled LCL sea containers.
            Engineered with multi-objective optimization, dynamic departure-decay pricing, and anti-double-booking concurrency control.
          </p>
          <div className="flex items-center gap-2 text-xs text-slate-500 pt-2 font-mono">
            <Sparkles className="w-3.5 h-3.5 text-brand-400" />
            <span>CSE Final Year Capstone & Research Evaluation System</span>
          </div>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">Algorithms</h4>
          <ul className="space-y-2 text-xs">
            <li>Weighted Score (Proposed Multi-Objective)</li>
            <li>Google OR-Tools CP-SAT Baseline</li>
            <li>First Fit Decreasing (FFD)</li>
            <li>Best Fit & First Fit Heuristics</li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">System Security</h4>
          <ul className="space-y-2 text-xs">
            <li>SELECT ... FOR UPDATE Locking</li>
            <li>10-Minute Hold TTL Expiration</li>
            <li>Idempotent Webhook Processing</li>
            <li>Argon2id Hashing & JWT Auth</li>
          </ul>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500">
        <p>&copy; {new Date().getFullYear()} CargoLink. Developed for Maritime LCL Freight Logistics.</p>
        <div className="flex items-center gap-4 mt-2 sm:mt-0 font-mono">
          <span>PostgreSQL 16</span>
          <span>•</span>
          <span>FastAPI</span>
          <span>•</span>
          <span>React + Vite</span>
        </div>
      </div>
    </footer>
  );
};
