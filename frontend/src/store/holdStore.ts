import { create } from "zustand";
import { Booking } from "../types";

interface HoldState {
  activeHold: Booking | null;
  secondsRemaining: number;
  setActiveHold: (booking: Booking) => void;
  clearHold: () => void;
  tick: () => void;
}

export const useHoldStore = create<HoldState>((set, get) => ({
  activeHold: null,
  secondsRemaining: 0,
  setActiveHold: (booking: Booking) => {
    let secs = 600; // 10 minutes default
    if (booking.hold_expires_at) {
      const expiry = new Date(booking.hold_expires_at).getTime();
      const now = new Date().getTime();
      secs = Math.max(0, Math.floor((expiry - now) / 1000));
    }
    set({ activeHold: booking, secondsRemaining: secs });
  },
  clearHold: () => set({ activeHold: null, secondsRemaining: 0 }),
  tick: () => {
    const current = get().secondsRemaining;
    if (current > 0) {
      set({ secondsRemaining: current - 1 });
    } else if (get().activeHold) {
      // Hold expired
      set({ activeHold: null, secondsRemaining: 0 });
    }
  },
}));
