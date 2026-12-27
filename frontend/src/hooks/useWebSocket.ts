import { useEffect, useRef } from "react";
import { WS_BASE_URL } from "../api/client";
import { useAuthStore } from "../store/authStore";

export function useWebSocket(
  channel: string | null, // e.g. "chat/123", "containers/456", "bookings/789"
  onMessage: (data: any) => void
) {
  const wsRef = useRef<WebSocket | null>(null);
  const token = useAuthStore((state) => state.token);

  useEffect(() => {
    if (!channel) return;

    const url = token
      ? `${WS_BASE_URL}/${channel}?token=${encodeURIComponent(token)}`
      : `${WS_BASE_URL}/${channel}`;

    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log(`[WebSocket Connected] ${channel}`);
    };

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);
        onMessage(parsed);
      } catch (err) {
        console.error("Failed to parse WS message", err);
      }
    };

    ws.onerror = (err) => {
      console.warn(`[WebSocket Error] ${channel}`, err);
    };

    ws.onclose = () => {
      console.log(`[WebSocket Closed] ${channel}`);
    };

    return () => {
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    };
  }, [channel, token]);

  const sendMessage = (payload: any) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  return { sendMessage };
}
