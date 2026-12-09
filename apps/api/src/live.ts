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

type Listener = (event: LiveEvent) => void;

const channels = new Map<string, Set<Listener>>();

export function subscribe(contractorId: string, listener: Listener) {
  const set = channels.get(contractorId) ?? new Set<Listener>();
  set.add(listener);
  channels.set(contractorId, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) channels.delete(contractorId);
  };
}

export function publish(contractorId: string, event: LiveEvent) {
  const set = channels.get(contractorId);
  if (!set) return;
  for (const listener of set) {
    try {
      listener(event);
    } catch {
      // A broken client should never break an event write.
    }
  }
}

export function liveEvent(
  type: LiveEvent["type"],
  ids: { callId?: string; conversationId?: string } = {},
): LiveEvent {
  return { type, ...ids, at: new Date().toISOString() };
}
