import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export type TranscriptTurn = {
  speaker: "ai" | "caller";
  text: string;
  at?: string;
};

export const callCategoryEnum = pgEnum("call_category", [
  "urgent",
  "safety",
  "routine",
  "question",
  "spam",
]);

export const callStatusEnum = pgEnum("call_status", [
  "new",
  "called_back",
  "handled",
]);

export const bookingStatusEnum = pgEnum("booking_status", [
  "booked",
  "confirmed",
  "cancelled",
]);

export const bookingSourceEnum = pgEnum("booking_source", ["call", "text"]);

export const conversationModeEnum = pgEnum("conversation_mode", [
  "ai",
  "staff",
]);

export const messageDirectionEnum = pgEnum("message_direction", ["in", "out"]);

export const messageSenderEnum = pgEnum("message_sender", [
  "customer",
  "ai",
  "staff",
]);

export const userRoleEnum = pgEnum("user_role", ["owner", "office_staff"]);

export const contractors = pgTable("contractors", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  timezone: text("timezone").notNull().default("America/New_York"),
  afterHoursStart: text("after_hours_start").notNull().default("17:30"),
  afterHoursEnd: text("after_hours_end").notNull().default("08:00"),
  serviceArea: text("service_area").notNull().default(""),
  jobTypes: jsonb("job_types").$type<string[]>().notNull().default([]),
  greeting: text("greeting").notNull().default(""),
  bookingSlotMinutes: integer("booking_slot_minutes").notNull().default(60),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    contractorId: uuid("contractor_id")
      .notNull()
      .references(() => contractors.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: userRoleEnum("role").notNull().default("owner"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("users_contractor_idx").on(table.contractorId),
    uniqueIndex("users_email_unique").on(table.email),
  ],
);

export const calls = pgTable(
  "calls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    contractorId: uuid("contractor_id")
      .notNull()
      .references(() => contractors.id, { onDelete: "cascade" }),
    callerName: text("caller_name"),
    callerPhone: text("caller_phone").notNull(),
    address: text("address"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    durationSeconds: integer("duration_seconds").notNull().default(0),
    category: callCategoryEnum("category"),
    status: callStatusEnum("status").notNull().default("new"),
    aiSummary: text("ai_summary"),
    transcript: jsonb("transcript")
      .$type<TranscriptTurn[]>()
      .notNull()
      .default([]),
    recordingUrl: text("recording_url"),
    consentNoticePlayed: boolean("consent_notice_played")
      .notNull()
      .default(false),
    promisedNextStep: text("promised_next_step"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("calls_contractor_idx").on(table.contractorId),
    index("calls_contractor_started_idx").on(
      table.contractorId,
      table.startedAt,
    ),
    index("calls_contractor_status_idx").on(table.contractorId, table.status),
    index("calls_contractor_category_idx").on(
      table.contractorId,
      table.category,
    ),
  ],
);

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    contractorId: uuid("contractor_id")
      .notNull()
      .references(() => contractors.id, { onDelete: "cascade" }),
    customerPhone: text("customer_phone").notNull(),
    customerName: text("customer_name"),
    mode: conversationModeEnum("mode").notNull().default("ai"),
    takenOverBy: uuid("taken_over_by").references(() => users.id, {
      onDelete: "set null",
    }),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    category: callCategoryEnum("category"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("conversations_contractor_idx").on(table.contractorId),
    uniqueIndex("conversations_contractor_phone_unique").on(
      table.contractorId,
      table.customerPhone,
    ),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    direction: messageDirectionEnum("direction").notNull(),
    sender: messageSenderEnum("sender").notNull(),
    body: text("body").notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("messages_conversation_idx").on(
      table.conversationId,
      table.sentAt,
    ),
  ],
);

export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    contractorId: uuid("contractor_id")
      .notNull()
      .references(() => contractors.id, { onDelete: "cascade" }),
    callId: uuid("call_id").references(() => calls.id, {
      onDelete: "set null",
    }),
    conversationId: uuid("conversation_id").references(
      () => conversations.id,
      { onDelete: "set null" },
    ),
    customerName: text("customer_name").notNull(),
    phone: text("phone").notNull(),
    address: text("address"),
    jobType: text("job_type").notNull(),
    slotStart: timestamp("slot_start", { withTimezone: true }).notNull(),
    slotEnd: timestamp("slot_end", { withTimezone: true }).notNull(),
    notes: text("notes"),
    status: bookingStatusEnum("status").notNull().default("booked"),
    source: bookingSourceEnum("source").notNull().default("call"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("bookings_contractor_idx").on(table.contractorId),
    index("bookings_contractor_slot_idx").on(
      table.contractorId,
      table.slotStart,
    ),
  ],
);
