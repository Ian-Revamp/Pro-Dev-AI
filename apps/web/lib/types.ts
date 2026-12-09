export type Category = "urgent" | "safety" | "routine" | "question" | "spam";
export type CallStatus = "new" | "called_back" | "handled";
export type ConversationMode = "ai" | "staff";

export type User = {
  id: string;
  name: string;
  email: string;
  role: "owner" | "office_staff";
};

export type Contractor = {
  id: string;
  name: string;
  phone: string;
  timezone: string;
  afterHoursStart: string;
  afterHoursEnd: string;
  serviceArea: string;
  jobTypes: string[];
  greeting: string;
  bookingSlotMinutes: number;
};

export type Session = {
  user: User;
  contractor: Contractor;
};

export type TranscriptTurn = {
  speaker: "ai" | "caller";
  text: string;
  at?: string;
};

export type Booking = {
  id: string;
  contractorId: string;
  callId: string | null;
  conversationId: string | null;
  customerName: string;
  phone: string;
  address: string | null;
  jobType: string;
  slotStart: string;
  slotEnd: string;
  notes: string | null;
  status: "booked" | "confirmed" | "cancelled";
  source: "call" | "text";
  createdAt: string;
};

export type CallListItem = {
  id: string;
  callerName: string | null;
  callerPhone: string;
  address: string | null;
  startedAt: string;
  durationSeconds: number;
  category: Category | null;
  status: CallStatus;
  aiSummary: string | null;
  bookingId: string | null;
};

export type CallDetail = {
  id: string;
  callerName: string | null;
  callerPhone: string;
  address: string | null;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  category: Category | null;
  status: CallStatus;
  aiSummary: string | null;
  transcript: TranscriptTurn[];
  recordingUrl: string | null;
  consentNoticePlayed: boolean;
  promisedNextStep: string | null;
  booking: Booking | null;
};

export type CallsResponse = { calls: CallListItem[] };
export type CallDetailResponse = { call: CallDetail };

export type ThreadListItem = {
  id: string;
  customerName: string | null;
  customerPhone: string;
  mode: ConversationMode;
  category: Category | null;
  takenOverByName: string | null;
  lastMessageAt: string;
  messageCount: number;
  lastMessage: {
    body: string;
    sender: "customer" | "ai" | "staff";
    sentAt: string;
  } | null;
};

export type ThreadsResponse = { conversations: ThreadListItem[] };

export type Conversation = {
  id: string;
  contractorId: string;
  customerPhone: string;
  customerName: string | null;
  mode: ConversationMode;
  takenOverBy: string | null;
  lastMessageAt: string;
  category: Category | null;
  createdAt: string;
  takenOverByName: string | null;
};

export type Message = {
  id: string;
  conversationId: string;
  direction: "in" | "out";
  sender: "customer" | "ai" | "staff";
  body: string;
  sentAt: string;
};

export type ThreadDetailResponse = {
  conversation: Conversation;
  messages: Message[];
};

export type BookingsResponse = { bookings: Booking[] };

export type OvernightData = {
  window: { start: string; end: string };
  urgent: { count: number; calls: CallListItem[] };
  report: {
    callsAnswered: number;
    urgent: number;
    safety: number;
    jobsBooked: number;
    textsHandled: number;
    spamBlocked: number;
  };
  activity: CallListItem[];
};
