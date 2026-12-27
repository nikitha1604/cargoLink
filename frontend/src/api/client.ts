import axios from "axios";
import {
  AuthResponse,
  Booking,
  Container,
  MatchResponse,
  Port,
  ProviderDocument,
  ProviderProfile,
  ShipmentRequest,
  User,
} from "../types";

export const API_BASE_URL = "http://localhost:8000/api/v1";
export const WS_BASE_URL = "ws://localhost:8000/ws";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor: attach bearer JWT token
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("cargolink_access_token");
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor: handle token refresh or logout on 401
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = localStorage.getItem("cargolink_refresh_token");
      if (refreshToken) {
        try {
          const res = await axios.post<AuthResponse>(`${API_BASE_URL}/auth/refresh`, {
            refresh_token: refreshToken,
          });
          const newAccess = res.data.access_token;
          const newRefresh = res.data.refresh_token;
          localStorage.setItem("cargolink_access_token", newAccess);
          localStorage.setItem("cargolink_refresh_token", newRefresh);
          originalRequest.headers.Authorization = `Bearer ${newAccess}`;
          return apiClient(originalRequest);
        } catch {
          localStorage.removeItem("cargolink_access_token");
          localStorage.removeItem("cargolink_refresh_token");
          localStorage.removeItem("cargolink_user");
          window.location.href = "/login";
        }
      }
    }
    return Promise.reject(error);
  }
);

// Typed API Service Methods
export const api = {
  auth: {
    login: (data: any) => apiClient.post<AuthResponse>("/auth/login", data),
    register: (data: any) => apiClient.post<AuthResponse>("/auth/register", data),
    getMe: () => apiClient.get<User>("/auth/me"),
  },
  ports: {
    list: () => apiClient.get<Port[]>("/ports"),
    getByCode: (code: string) => apiClient.get<Port>(`/ports/${code}`),
  },
  containers: {
    search: (params?: any) => apiClient.get<Container[]>("/containers", { params }),
    getById: (id: string) => apiClient.get<Container>(`/containers/${id}`),
    create: (data: any) => apiClient.post<Container>("/containers", data),
    getMine: () => apiClient.get<Container[]>("/containers/provider/mine"),
  },
  matching: {
    search: (data: ShipmentRequest, algorithm = "weighted_score", weights?: any) =>
      apiClient.post<MatchResponse>("/matching/search", data, {
        params: { algorithm },
      }),
  },
  bookings: {
    hold: (data: any) => apiClient.post<Booking>("/bookings/hold", data),
    getMy: () => apiClient.get<Booking[]>("/bookings/my"),
    getProviderMine: () => apiClient.get<Booking[]>("/bookings/provider/mine"),
    getById: (id: string) => apiClient.get<Booking>(`/bookings/${id}`),
    confirm: (id: string) => apiClient.post<Booking>(`/bookings/${id}/confirm`),
    updateStatus: (id: string, data: { to_status: string; notes?: string }) =>
      apiClient.post<Booking>(`/bookings/${id}/status`, data),
    cancel: (id: string, reason?: string) =>
      apiClient.post<Booking>(`/bookings/${id}/cancel`, null, { params: { reason } }),
  },
  payments: {
    createOrder: (booking_id: string) =>
      apiClient.post<{
        order_id: string;
        amount: number;
        currency: string;
        booking_id: string;
        key_id: string;
        booking_reference: string;
      }>("/payments/create-order", { booking_id }),
    verify: (data: {
      booking_id: string;
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }) => apiClient.post<Booking>("/payments/verify", data),
  },
  chat: {
    getHistory: (booking_id: string) => apiClient.get(`/chat/${booking_id}/messages`),
    sendMessage: (booking_id: string, text: string) =>
      apiClient.post(`/chat/${booking_id}/messages`, { message_text: text }),
  },
  providers: {
    getMyProfile: () => apiClient.get<ProviderProfile>("/providers/me"),
    uploadDocument: (formData: FormData) =>
      apiClient.post<ProviderDocument>("/providers/me/documents", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      }),
    getMyDocuments: () => apiClient.get<ProviderDocument[]>("/providers/me/documents"),
  },
  admin: {
    getPendingProviders: () => apiClient.get<ProviderProfile[]>("/admin/providers/pending"),
    verifyProvider: (profileId: string, status: string, notes?: string) =>
      apiClient.post<ProviderProfile>(`/admin/providers/${profileId}/verify`, {
        status,
        verification_notes: notes,
      }),
    getStats: () => apiClient.get("/admin/stats"),
  },
};
