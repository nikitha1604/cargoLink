import React, { useEffect } from "react";
import { MessageSquare, X, Ship, ArrowRight, User } from "lucide-react";
import { useNotificationStore, ChatNotification } from "../../store/notificationStore";
import { useWebSocket } from "../../hooks/useWebSocket";
import { useAuthStore } from "../../store/authStore";

const ToastItem: React.FC<{
  notif: ChatNotification;
  onDismiss: (id: string) => void;
  onOpenChat: (bookingId: string) => void;
}> = ({ notif, onDismiss, onOpenChat }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(notif.id);
    }, 8000);
    return () => clearTimeout(timer);
  }, [notif.id, onDismiss]);

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-slate-200/90 p-4 space-y-3 pointer-events-auto animate-in slide-in-from-top-3 duration-300 hover:shadow-2xl transition">
      {/* Top Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-brand-50 text-brand-600 rounded-xl">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-800">{notif.sender_name}</span>
              <span
                className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase ${
                  notif.sender_role === "PROVIDER"
                    ? "bg-purple-100 text-purple-700 border border-purple-200"
                    : notif.sender_role === "ADMIN"
                    ? "bg-rose-100 text-rose-700 border border-rose-200"
                    : "bg-blue-100 text-blue-700 border border-blue-200"
                }`}
              >
                {notif.sender_role === "PROVIDER" ? "Carrier" : "Trader"}
              </span>
            </div>
            <span className="text-[10px] text-slate-400">sent a new shipment message</span>
          </div>
        </div>

        <button
          onClick={() => onDismiss(notif.id)}
          className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Container & Booking Reference Badge */}
      <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100 space-y-1">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
          <Ship className="w-3.5 h-3.5 text-brand-600 shrink-0" />
          <span>Container:</span>
          <span className="font-mono text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded border border-brand-200">
            {notif.container_number}
          </span>
        </div>
        <div className="text-[10px] text-slate-500 font-mono">
          Booking Ref: {notif.booking_reference}
        </div>
      </div>

      {/* Message Snippet */}
      <p className="text-xs text-slate-700 italic line-clamp-2 px-1">
        "{notif.message_text}"
      </p>

      {/* Open Chat Action */}
      <button
        onClick={() => onOpenChat(notif.booking_id)}
        className="w-full py-1.5 px-3 bg-brand-600 hover:bg-brand-700 active:scale-95 text-white font-semibold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
      >
        <span>Open Chat & Reply</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

export const NotificationToastContainer: React.FC = () => {
  const { notifications, removeNotification, openChatForBooking } = useNotificationStore();
  const token = useAuthStore((state) => state.token);

  // Connect to notifications WebSocket channel
  useWebSocket(token ? "notifications" : null, (data) => {
    if (data.event === "CHAT_NOTIFICATION" && data.notification) {
      useNotificationStore.getState().addNotification(data.notification);
    }
  });

  if (notifications.length === 0) return null;

  return (
    <div className="fixed top-20 right-4 z-50 flex flex-col gap-3 max-w-sm w-full pointer-events-none">
      {notifications.map((notif) => (
        <ToastItem
          key={notif.id}
          notif={notif}
          onDismiss={removeNotification}
          onOpenChat={openChatForBooking}
        />
      ))}
    </div>
  );
};
