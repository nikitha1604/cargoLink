import React, { useEffect, useRef, useState } from "react";
import { X, Send, MessageSquare, ShieldCheck, User as UserIcon, Radio, Ship } from "lucide-react";
import { api } from "../../api/client";
import { ChatMessage } from "../../types";
import { useAuthStore } from "../../store/authStore";
import { useWebSocket } from "../../hooks/useWebSocket";

interface ChatDrawerProps {
  bookingId: string;
  onClose: () => void;
}

export const ChatDrawer: React.FC<ChatDrawerProps> = ({ bookingId, onClose }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(true);
  const user = useAuthStore((state) => state.user);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [bookingDetails, setBookingDetails] = useState<any>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // 1. Load initial history via REST & booking details
  useEffect(() => {
    let mounted = true;
    const fetchHistory = async () => {
      try {
        const [historyRes, bookingRes] = await Promise.allSettled([
          api.chat.getHistory(bookingId),
          api.bookings.getById(bookingId),
        ]);
        if (mounted) {
          if (historyRes.status === "fulfilled") setMessages(historyRes.value.data);
          if (bookingRes.status === "fulfilled") setBookingDetails(bookingRes.value.data);
          setLoading(false);
        }
      } catch (err) {
        console.error("Failed to fetch chat history", err);
        if (mounted) setLoading(false);
      }
    };
    fetchHistory();
    return () => {
      mounted = false;
    };
  }, [bookingId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // 2. Connect to real-time WebSocket channel
  const { sendMessage } = useWebSocket(`chat/${bookingId}`, (data) => {
    if (data.event === "NEW_MESSAGE" && data.message) {
      setMessages((prev) => {
        // Prevent duplicate if already present
        if (prev.some((m) => m.id === data.message.id)) return prev;
        return [...prev, data.message];
      });
    }
  });

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const payload = {
      message_text: inputText.trim(),
      attachment_url: null,
    };

    sendMessage(payload);
    setInputText("");
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/60 backdrop-blur-sm flex justify-end transition-opacity">
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-500/20 text-brand-400 flex items-center justify-center border border-brand-500/30">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-100 flex items-center gap-2 text-sm">
                Live Shipment Chat
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/30">
                  <Radio className="w-2.5 h-2.5 animate-pulse" />
                  WS Live
                </span>
              </h3>
              <p className="text-xs text-brand-300 font-mono mt-0.5 flex items-center gap-1">
                <Ship className="w-3.5 h-3.5 text-brand-400 shrink-0" />
                <span>Container: {bookingDetails?.container?.container_number || "LCL Unit"}</span>
              </p>
              <p className="text-[10px] text-slate-400 font-mono">
                Ref: {bookingDetails?.booking_reference || bookingId.slice(0, 8)}
                {bookingDetails?.container?.origin_port && (
                  <span>
                    {" "}• {bookingDetails.container.origin_port.code} → {bookingDetails.container.destination_port?.code}
                  </span>
                )}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="Close chat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Notice Banner */}
        <div className="bg-amber-50 border-b border-amber-100 px-4 py-2 text-[11px] text-amber-800 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
          <span>Direct channel between verified Trader and Carrier. Audited for freight safety.</span>
        </div>

        {/* Message Container */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
          {loading ? (
            <div className="h-full flex items-center justify-center text-slate-400 text-sm">
              <div className="animate-spin w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full mr-2"></div>
              Loading chat transcript...
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
              <MessageSquare className="w-10 h-10 text-slate-300 mb-2 stroke-[1.5]" />
              <p className="text-sm font-medium text-slate-600">No messages yet</p>
              <p className="text-xs text-slate-400 mt-1 max-w-xs">
                Discuss cargo delivery details, documentation, or milestone updates in real-time.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.sender_id === user?.id;
              const formattedTime = new Date(msg.created_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              });

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                >
                  <div className="flex items-center gap-1.5 mb-1 px-1">
                    {!isMine && (
                      <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-1">
                        <UserIcon className="w-3 h-3" />
                        {msg.sender_name || (msg.sender_role === "PROVIDER" ? "Carrier" : "Trader")}
                      </span>
                    )}
                    {msg.sender_role && (
                      <span
                        className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase ${
                          msg.sender_role === "PROVIDER"
                            ? "bg-purple-100 text-purple-700"
                            : msg.sender_role === "ADMIN"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        {msg.sender_role}
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400">{formattedTime}</span>
                  </div>

                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
                      isMine
                        ? "bg-gradient-to-r from-brand-600 to-indigo-600 text-white rounded-br-xs"
                        : "bg-white text-slate-800 border border-slate-200/80 rounded-bl-xs"
                    }`}
                  >
                    <p className="break-words whitespace-pre-wrap">{msg.message_text}</p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Footer */}
        <form
          onSubmit={handleSend}
          className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type your message..."
            className="flex-1 px-4 py-2 text-sm bg-slate-100 border border-transparent rounded-xl focus:bg-white focus:border-brand-500 focus:outline-none transition"
          />
          <button
            type="submit"
            disabled={!inputText.trim()}
            className="p-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-40 text-white rounded-xl shadow-md transition flex items-center justify-center shrink-0 cursor-pointer disabled:cursor-not-allowed"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
