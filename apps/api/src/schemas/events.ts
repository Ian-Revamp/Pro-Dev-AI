import { z } from "zod";

const phone = z
  .string()
  .trim()
  .min(7)
  .max(24)
  .regex(/^[0-9()+.\-\s]+$/, "Phone can only contain digits and () + . -");

const isoDateTime = z.string().datetime({ offset: true });

export const transcriptTurnSchema = z.object({
  speaker: z.enum(["ai", "caller"]),
  text: z.string().min(1).max(4000),
  at: isoDateTime.optional(),
});

export const callStartedSchema = z.object({
  contractorId: z.string().uuid(),
  callerName: z.string().trim().min(1).max(120).optional(),
  callerPhone: phone,
  address: z.string().trim().max(240).optional(),
  startedAt: isoDateTime.optional(),
});

export const bookingSchema = z
  .object({
    jobType: z.string().trim().min(1).max(120),
    slotStart: isoDateTime,
    slotEnd: isoDateTime,
    notes: z.string().trim().max(1000).optional(),
  })
  .refine((value) => new Date(value.slotEnd) > new Date(value.slotStart), {
    message: "slotEnd must be after slotStart",
  });

export const callEndedSchema = z.object({
  contractorId: z.string().uuid(),
  callId: z.string().uuid(),
  durationSeconds: z.number().int().min(0).max(60 * 60 * 6),
  category: z.enum(["urgent", "safety", "routine", "question", "spam"]),
  aiSummary: z.string().trim().min(1).max(2000),
  transcript: z.array(transcriptTurnSchema).max(400),
  recordingUrl: z.string().trim().min(1).max(2000).optional(),
  consentNoticePlayed: z.boolean(),
  promisedNextStep: z.string().trim().min(1).max(2000),
  callerName: z.string().trim().min(1).max(120).optional(),
  callerPhone: phone.optional(),
  address: z.string().trim().max(240).optional(),
  booking: bookingSchema.optional(),
});

export const smsInboundSchema = z.object({
  contractorId: z.string().uuid(),
  customerPhone: phone,
  customerName: z.string().trim().min(1).max(120).optional(),
  body: z.string().trim().min(1).max(2000),
  sentAt: isoDateTime.optional(),
});

export const smsOutboundSchema = z.object({
  contractorId: z.string().uuid(),
  customerPhone: phone,
  body: z.string().trim().min(1).max(2000),
  sender: z.enum(["ai", "staff"]).default("ai"),
  sentAt: isoDateTime.optional(),
});

export type CallStartedInput = z.infer<typeof callStartedSchema>;
export type CallEndedInput = z.infer<typeof callEndedSchema>;
export type SmsInboundInput = z.infer<typeof smsInboundSchema>;
export type SmsOutboundInput = z.infer<typeof smsOutboundSchema>;
