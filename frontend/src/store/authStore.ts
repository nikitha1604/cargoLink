import { create } from "zustand";
import { User } from "../types";

interface AuthState {
  user: User | null;
  token: string | null;
  setAuth: (user: User, token: string, refreshToken: string) => void;
  logout: () => void;
  isAuthenticated: () => boolean;
}

const getStoredUser = (): User | null => {
  try {
    const raw = localStorage.getItem("cargolink_user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: getStoredUser(),
  token: localStorage.getItem("cargolink_access_token"),
  setAuth: (user, token, refreshToken) => {
    localStorage.setItem("cargolink_user", JSON.stringify(user));
    localStorage.setItem("cargolink_access_token", token);
    localStorage.setItem("cargolink_refresh_token", refreshToken);
    set({ user, token });
  },
  logout: () => {
    localStorage.removeItem("cargolink_user");
    localStorage.removeItem("cargolink_access_token");
    localStorage.removeItem("cargolink_refresh_token");
    set({ user: null, token: null });
  },
  isAuthenticated: () => !!get().token && !!get().user,
}));
