import path from "path";
import bcrypt from "bcryptjs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import type { Db } from "../src/db/client";
import { contractors, users } from "../src/db/schema";
import type { AppConfig } from "../src/types";

const config: AppConfig = {
  jwtSecret: "test-jwt-secret",
  eventsSecret: "test-events-secret",
  webOrigin: "*",
};

const SECRET = { "x-ooo-secret": config.eventsSecret };

let pglite: PGlite;
let db: Db;
let app: ReturnType<typeof createApp>;
let contractorA: string;
let contractorB: string;
let tokenA: string;
let tokenB: string;
let createdCallId: string;

async function login(email: string) {
  const response = await request(app)
    .post("/api/auth/login")
    .send({ email, password: "password123" });
  expect(response.status).toBe(200);
  return response.body.token as string;
}

beforeAll(async () => {
  pglite = new PGlite();
  const pgliteDb = drizzle(pglite);
  await migrate(pgliteDb, {
    migrationsFolder: path.join(process.cwd(), "drizzle"),
  });
  db = pgliteDb as unknown as Db;
  app = createApp({ db, config });

  const [a] = await db
    .insert(contractors)
    .values({
      name: "Alpha Air",
      phone: "+14075550100",
      timezone: "America/New_York",
    })
    .returning();
  const [b] = await db
    .insert(contractors)
    .values({
      name: "Beta Heat",
      phone: "+13055550100",
      timezone: "America/New_York",
    })
    .returning();
  contractorA = a.id;
  contractorB = b.id;

  const passwordHash = await bcrypt.hash("password123", 4);
  await db.insert(users).values([
    {
      contractorId: contractorA,
      name: "A Owner",
      email: "a@example.com",
      passwordHash,
      role: "owner",
    },
    {
      contractorId: contractorB,
      name: "B Owner",
      email: "b@example.com",
      passwordHash,
      role: "owner",
    },
  ]);

  tokenA = await login("a@example.com");
  tokenB = await login("b@example.com");
});

afterAll(async () => {
  await pglite.close();
});

describe("auth", () => {
  it("rejects a wrong password", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "a@example.com", password: "nope" });
    expect(response.status).toBe(401);
  });

  it("scopes /me to the logged in contractor", async () => {
    const response = await request(app)
      .get("/api/auth/me")
      .set("authorization", `Bearer ${tokenA}`);
    expect(response.status).toBe(200);
    expect(response.body.contractor.id).toBe(contractorA);
  });
});

describe("event endpoints", () => {
  it("rejects a missing secret", async () => {
    const response = await request(app)
      .post("/api/events/call-started")
      .send({ contractorId: contractorA, callerPhone: "407-555-0123" });
    expect(response.status).toBe(401);
  });

  it("rejects a wrong secret", async () => {
    const response = await request(app)
      .post("/api/events/call-started")
      .set("x-ooo-secret", "wrong")
      .send({ contractorId: contractorA, callerPhone: "407-555-0123" });
    expect(response.status).toBe(401);
  });

  it("rejects an invalid payload", async () => {
    const response = await request(app)
      .post("/api/events/call-started")
      .set(SECRET)
      .send({ contractorId: "not-a-uuid", callerPhone: "abc" });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Invalid payload");
  });

  it("rejects an unknown contractor", async () => {
    const response = await request(app)
      .post("/api/events/call-started")
      .set(SECRET)
      .send({
        contractorId: "00000000-0000-4000-8000-000000000000",
        callerPhone: "407-555-0123",
      });
    expect(response.status).toBe(404);
  });

  it("accepts call-started and call-ended, and creates a booking", async () => {
    const started = await request(app)
      .post("/api/events/call-started")
      .set(SECRET)
      .send({
        contractorId: contractorA,
        callerName: "Test Caller",
        callerPhone: "407-555-0123",
        address: "1 Test St, Orlando, FL",
      });
    expect(started.status).toBe(201);
    createdCallId = started.body.callId;
    expect(createdCallId).toBeTruthy();

    const ended = await request(app)
      .post("/api/events/call-ended")
      .set(SECRET)
      .send({
        contractorId: contractorA,
        callId: createdCallId,
        durationSeconds: 180,
        category: "urgent",
        aiSummary: "AC is out and it is 94 degrees inside.",
        transcript: [
          { speaker: "ai", text: "How can I help?" },
          { speaker: "caller", text: "The AC is out." },
        ],
        consentNoticePlayed: true,
        promisedNextStep: "The shop will call first thing.",
        booking: {
          jobType: "AC repair",
          slotStart: new Date(Date.now() + 86400000).toISOString(),
          slotEnd: new Date(Date.now() + 90000000).toISOString(),
        },
      });
    expect(ended.status).toBe(200);
    expect(ended.body.bookingId).toBeTruthy();
  });

  it("rejects call-ended for a call that does not exist", async () => {
    const response = await request(app)
      .post("/api/events/call-ended")
      .set(SECRET)
      .send({
        contractorId: contractorA,
        callId: "00000000-0000-4000-8000-000000000000",
        durationSeconds: 30,
        category: "question",
        aiSummary: "Nothing happened.",
        transcript: [],
        consentNoticePlayed: false,
        promisedNextStep: "Nothing.",
      });
    expect(response.status).toBe(404);
  });

  it("creates a text conversation from sms-inbound and records sms-outbound", async () => {
    const inbound = await request(app)
      .post("/api/events/sms-inbound")
      .set(SECRET)
      .send({
        contractorId: contractorA,
        customerPhone: "407-555-0199",
        customerName: "Text Customer",
        body: "Can someone come tomorrow?",
      });
    expect(inbound.status).toBe(201);

    const outbound = await request(app)
      .post("/api/events/sms-outbound")
      .set(SECRET)
      .send({
        contractorId: contractorA,
        customerPhone: "407-555-0199",
        sender: "ai",
        body: "Yes, tomorrow between 10 and 2 is open.",
      });
    expect(outbound.status).toBe(201);
  });

  it("blocks AI replies after staff takes over a thread", async () => {
    const threads = await request(app)
      .get("/api/texts")
      .set("authorization", `Bearer ${tokenA}`);
    expect(threads.status).toBe(200);
    const conversationId = threads.body.conversations[0].id as string;

    const takeover = await request(app)
      .post(`/api/texts/${conversationId}/takeover`)
      .set("authorization", `Bearer ${tokenA}`);
    expect(takeover.status).toBe(200);

    const blocked = await request(app)
      .post("/api/events/sms-outbound")
      .set(SECRET)
      .send({
        contractorId: contractorA,
        customerPhone: "407-555-0199",
        sender: "ai",
        body: "The AI should not send this after a takeover.",
      });
    expect(blocked.status).toBe(409);

    const staffReply = await request(app)
      .post(`/api/texts/${conversationId}/reply`)
      .set("authorization", `Bearer ${tokenA}`)
      .send({ body: "Staff is handling this one." });
    expect(staffReply.status).toBe(201);

    const handback = await request(app)
      .post(`/api/texts/${conversationId}/handback`)
      .set("authorization", `Bearer ${tokenA}`);
    expect(handback.status).toBe(200);
  });
});

describe("tenant scoping", () => {
  it("only lists the logged in contractor's calls", async () => {
    const a = await request(app)
      .get("/api/calls")
      .set("authorization", `Bearer ${tokenA}`);
    expect(a.status).toBe(200);
    expect(a.body.calls).toHaveLength(1);

    const b = await request(app)
      .get("/api/calls")
      .set("authorization", `Bearer ${tokenB}`);
    expect(b.status).toBe(200);
    expect(b.body.calls).toHaveLength(0);
  });

  it("never returns another contractor's call detail", async () => {
    const response = await request(app)
      .get(`/api/calls/${createdCallId}`)
      .set("authorization", `Bearer ${tokenB}`);
    expect(response.status).toBe(404);
  });

  it("never updates another contractor's call", async () => {
    const response = await request(app)
      .patch(`/api/calls/${createdCallId}`)
      .set("authorization", `Bearer ${tokenB}`)
      .send({ status: "handled" });
    expect(response.status).toBe(404);

    const stillNew = await request(app)
      .get(`/api/calls/${createdCallId}`)
      .set("authorization", `Bearer ${tokenA}`);
    expect(stillNew.body.call.status).toBe("new");
  });

  it("scopes the urgent banner to the logged in contractor", async () => {
    const a = await request(app)
      .get("/api/overnight")
      .set("authorization", `Bearer ${tokenA}`);
    expect(a.status).toBe(200);
    expect(a.body.urgent.count).toBe(1);

    const b = await request(app)
      .get("/api/overnight")
      .set("authorization", `Bearer ${tokenB}`);
    expect(b.body.urgent.count).toBe(0);
  });

  it("scopes text threads to the logged in contractor", async () => {
    const a = await request(app)
      .get("/api/texts")
      .set("authorization", `Bearer ${tokenA}`);
    expect(a.body.conversations).toHaveLength(1);

    const b = await request(app)
      .get("/api/texts")
      .set("authorization", `Bearer ${tokenB}`);
    expect(b.body.conversations).toHaveLength(0);
  });
});

describe("demo simulation", () => {
  it("runs demo events without a separate HTTP listener", async () => {
    for (const type of ["urgent", "safety", "routine", "text"]) {
      const response = await request(app)
        .post("/api/demo/simulate")
        .set("authorization", `Bearer ${tokenA}`)
        .send({ type });
      expect(response.status).toBe(201);
      expect(response.body).toEqual({ ok: true, type });
    }
  });
});
