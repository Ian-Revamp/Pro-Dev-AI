CREATE TYPE "public"."booking_source" AS ENUM('call', 'text');--> statement-breakpoint
CREATE TYPE "public"."booking_status" AS ENUM('booked', 'confirmed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."call_category" AS ENUM('urgent', 'safety', 'routine', 'question', 'spam');--> statement-breakpoint
CREATE TYPE "public"."call_status" AS ENUM('new', 'called_back', 'handled');--> statement-breakpoint
CREATE TYPE "public"."conversation_mode" AS ENUM('ai', 'staff');--> statement-breakpoint
CREATE TYPE "public"."message_direction" AS ENUM('in', 'out');--> statement-breakpoint
CREATE TYPE "public"."message_sender" AS ENUM('customer', 'ai', 'staff');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('owner', 'office_staff');--> statement-breakpoint
CREATE TABLE "bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contractor_id" uuid NOT NULL,
	"call_id" uuid,
	"conversation_id" uuid,
	"customer_name" text NOT NULL,
	"phone" text NOT NULL,
	"address" text,
	"job_type" text NOT NULL,
	"slot_start" timestamp with time zone NOT NULL,
	"slot_end" timestamp with time zone NOT NULL,
	"notes" text,
	"status" "booking_status" DEFAULT 'booked' NOT NULL,
	"source" "booking_source" DEFAULT 'call' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "calls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contractor_id" uuid NOT NULL,
	"caller_name" text,
	"caller_phone" text NOT NULL,
	"address" text,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"duration_seconds" integer DEFAULT 0 NOT NULL,
	"category" "call_category",
	"status" "call_status" DEFAULT 'new' NOT NULL,
	"ai_summary" text,
	"transcript" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"recording_url" text,
	"consent_notice_played" boolean DEFAULT false NOT NULL,
	"promised_next_step" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contractors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"timezone" text DEFAULT 'America/New_York' NOT NULL,
	"after_hours_start" text DEFAULT '17:30' NOT NULL,
	"after_hours_end" text DEFAULT '08:00' NOT NULL,
	"service_area" text DEFAULT '' NOT NULL,
	"job_types" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"greeting" text DEFAULT '' NOT NULL,
	"booking_slot_minutes" integer DEFAULT 60 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contractor_id" uuid NOT NULL,
	"customer_phone" text NOT NULL,
	"customer_name" text,
	"mode" "conversation_mode" DEFAULT 'ai' NOT NULL,
	"taken_over_by" uuid,
	"last_message_at" timestamp with time zone DEFAULT now() NOT NULL,
	"category" "call_category",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"direction" "message_direction" NOT NULL,
	"sender" "message_sender" NOT NULL,
	"body" text NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contractor_id" uuid NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" "user_role" DEFAULT 'owner' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_contractor_id_contractors_id_fk" FOREIGN KEY ("contractor_id") REFERENCES "public"."contractors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_call_id_calls_id_fk" FOREIGN KEY ("call_id") REFERENCES "public"."calls"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calls" ADD CONSTRAINT "calls_contractor_id_contractors_id_fk" FOREIGN KEY ("contractor_id") REFERENCES "public"."contractors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_contractor_id_contractors_id_fk" FOREIGN KEY ("contractor_id") REFERENCES "public"."contractors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_taken_over_by_users_id_fk" FOREIGN KEY ("taken_over_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_contractor_id_contractors_id_fk" FOREIGN KEY ("contractor_id") REFERENCES "public"."contractors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bookings_contractor_idx" ON "bookings" USING btree ("contractor_id");--> statement-breakpoint
CREATE INDEX "bookings_contractor_slot_idx" ON "bookings" USING btree ("contractor_id","slot_start");--> statement-breakpoint
CREATE INDEX "calls_contractor_idx" ON "calls" USING btree ("contractor_id");--> statement-breakpoint
CREATE INDEX "calls_contractor_started_idx" ON "calls" USING btree ("contractor_id","started_at");--> statement-breakpoint
CREATE INDEX "calls_contractor_status_idx" ON "calls" USING btree ("contractor_id","status");--> statement-breakpoint
CREATE INDEX "calls_contractor_category_idx" ON "calls" USING btree ("contractor_id","category");--> statement-breakpoint
CREATE INDEX "conversations_contractor_idx" ON "conversations" USING btree ("contractor_id");--> statement-breakpoint
CREATE UNIQUE INDEX "conversations_contractor_phone_unique" ON "conversations" USING btree ("contractor_id","customer_phone");--> statement-breakpoint
CREATE INDEX "messages_conversation_idx" ON "messages" USING btree ("conversation_id","sent_at");--> statement-breakpoint
CREATE INDEX "users_contractor_idx" ON "users" USING btree ("contractor_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique" ON "users" USING btree ("email");
