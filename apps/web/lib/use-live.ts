"use client";

import { useEffect, useRef } from "react";
import { API_URL, getToken } from "@/lib/api";

export type LiveEvent = {
  type:
    | "call-started"
    | "call-ended"
    | "call-updated"
    | "sms-inbound"
    | "sms-outbound"
    | "conversation-updated"
    | "reset";
  callId?: string;
  conversationId?: string;
  at: string;
};

export function useLive(onEvent: (event: LiveEvent) => void) {
  const handler = useRef(onEvent);
  handler.current = onEvent;

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const source = new EventSource(
      `${API_URL}/api/stream?token=${encodeURIComponent(token)}`,
    );
    source.onmessage = (message) => {
      try {
        handler.current(JSON.parse(message.data) as LiveEvent);
      } catch {
        // Ignore malformed live messages.
      }
    };
    return () => source.close();
  }, []);
}
