import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Navbar } from "./components/layout/Navbar";
import { Footer } from "./components/layout/Footer";
import { ProtectedRoute } from "./components/layout/ProtectedRoute";
import { LoginPage } from "./features/auth/LoginPage";
import { RegisterPage } from "./features/auth/RegisterPage";
import { SearchCargoPage } from "./features/trader/SearchCargoPage";
import { TraderBookingsPage } from "./features/trader/TraderBookingsPage";
import { ProviderDashboardPage } from "./features/provider/ProviderDashboardPage";
import { AdminDashboardPage } from "./features/admin/AdminDashboardPage";
import { ResearchSimulatorPage } from "./features/research/ResearchSimulatorPage";
import { NotificationToastContainer } from "./components/notifications/NotificationToastContainer";
import { ChatDrawer } from "./features/chat/ChatDrawer";
import { useNotificationStore } from "./store/notificationStore";

import { useAuthStore } from "./store/authStore";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const IndexRedirect: React.FC = () => {
  const user = useAuthStore((state) => state.user);
  if (user?.role === "PROVIDER") {
    return <Navigate to="/provider/dashboard" replace />;
  }
  if (user?.role === "ADMIN") {
    return <Navigate to="/admin/dashboard" replace />;
  }
  return <Navigate to="/search" replace />;
};

export const App: React.FC = () => {
  const { activeChatBookingId, closeChat } = useNotificationStore();

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans antialiased selection:bg-brand-500 selection:text-white">
          <Navbar />
          <NotificationToastContainer />
          <main className="flex-1 pb-16">
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<IndexRedirect />} />
              <Route path="/search" element={<SearchCargoPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/research" element={<ResearchSimulatorPage />} />

              {/* Protected Trader Routes */}
              <Route
                path="/trader/bookings"
                element={
                  <ProtectedRoute allowedRoles={["TRADER", "PROVIDER", "ADMIN"]}>
                    <TraderBookingsPage />
                  </ProtectedRoute>
                }
              />

              {/* Protected Provider Routes */}
              <Route
                path="/provider/dashboard"
                element={
                  <ProtectedRoute allowedRoles={["PROVIDER", "ADMIN"]}>
                    <ProviderDashboardPage />
                  </ProtectedRoute>
                }
              />

              {/* Protected Admin Routes */}
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute allowedRoles={["ADMIN"]}>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/search" replace />} />
            </Routes>
          </main>
          <Footer />
          {activeChatBookingId && (
            <ChatDrawer bookingId={activeChatBookingId} onClose={closeChat} />
          )}
        </div>
      </BrowserRouter>
    </QueryClientProvider>
  );
};
