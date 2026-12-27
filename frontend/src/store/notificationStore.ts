import { create } from "zustand";

export interface ChatNotification {
  id: string;
  booking_id: string;
  booking_reference: string;
  container_number: string;
  sender_id: string;
  sender_name: string;
  sender_role: string;
  message_text: string;
  created_at: string;
}

interface NotificationState {
  notifications: ChatNotification[];
  activeChatBookingId: string | null;
  addNotification: (notif: ChatNotification) => void;
  removeNotification: (id: string) => void;
  openChatForBooking: (bookingId: string) => void;
  closeChat: () => void;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  notifications: [],
  activeChatBookingId: null,
  addNotification: (notif) =>
    set((state) => {
      if (state.notifications.some((n) => n.id === notif.id)) return state;
      return { notifications: [notif, ...state.notifications] };
    }),
  removeNotification: (id) =>
    set((state) => ({
      notifications: state.notifications.filter((n) => n.id !== id),
    })),
  openChatForBooking: (bookingId) =>
    set((state) => ({
      activeChatBookingId: bookingId,
      notifications: state.notifications.filter((n) => n.booking_id !== bookingId),
    })),
  closeChat: () => set({ activeChatBookingId: null }),
}));
