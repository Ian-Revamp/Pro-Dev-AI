import { getConnectionString } from "@netlify/database";
import serverless from "serverless-http";
import { createApp } from "../../../../api/src/app";
import { createDb } from "../../../../api/src/db/client";
import { config, env } from "../../../../api/src/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ExpressResult = {
  statusCode: number;
  headers: Record<string, string>;
  cookies?: string[];
  body: string;
  isBase64Encoded: boolean;
};

let handleExpress: ReturnType<typeof serverless> | undefined;

async function handler(request: Request) {
  const url = new URL(request.url);
  if (/^\/api\/stream\/?$/i.test(url.pathname)) {
    return Response.json(
      { error: "Use dashboard polling on this deployment" },
      { status: 501 },
    );
  }

  if (!handleExpress) {
    if (
      process.env.NODE_ENV === "production" &&
      (!process.env.JWT_SECRET || !process.env.EVENTS_SHARED_SECRET)
    ) {
      return Response.json({ error: "API secrets are not configured" }, { status: 503 });
    }

    const connectionString = process.env.NETLIFY_DB_URL
      ? getConnectionString()
      : env.databaseUrl;
    const { db } = createDb(connectionString);
    handleExpress = serverless(createApp({ db, config }));
  }

  const result = (await handleExpress(
    {
      version: "2.0",
      rawPath: url.pathname,
      rawQueryString: url.search.slice(1),
      requestContext: { http: { method: request.method } },
      headers: Object.fromEntries(request.headers),
      body: request.body
        ? Buffer.from(await request.arrayBuffer()).toString("base64")
        : undefined,
      isBase64Encoded: true,
    },
    {},
  )) as ExpressResult;

  const headers = new Headers(result.headers);
  for (const cookie of result.cookies ?? []) headers.append("set-cookie", cookie);
  const status = result.statusCode;
  const body = request.method === "HEAD" || [204, 205, 304].includes(status)
    ? null
    : Buffer.from(result.body, result.isBase64Encoded ? "base64" : "utf8");
  return new Response(body, { status, headers });
}

export {
  handler as GET,
  handler as HEAD,
  handler as POST,
  handler as PUT,
  handler as PATCH,
  handler as DELETE,
  handler as OPTIONS,
};
