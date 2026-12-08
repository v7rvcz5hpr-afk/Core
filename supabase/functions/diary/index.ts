import { readBodyLimited } from "../coach-hub/request-validation.js";
const allowedOrigins = new Set([
  "https://core-fusion-rose.vercel.app",
  "https://core-fusion-dylanb2012-4699.vercel.app",
  "https://core-fusion-git-main-dylanb2012-4699.vercel.app",
  "https://core-fusion-git-feat-core-unified-navigation-dylanb2012-4699.vercel.app",
  "https://forge-musculation-dylan.vercel.app",
  "https://sillage-ecotrail-dylan.vercel.app",
  "https://forge-sillage-hub.vercel.app",
  "https://forge-sillage-programmes-2027.vercel.app"
]);
const isAllowedOrigin = (origin: string) => allowedOrigins.has(origin) || /^https:\/\/core-fusion-(?:git-[a-z0-9-]+|[a-z0-9]{9})-dylanb2012-4699\.vercel\.app$/.test(origin);

const jsonHeaders = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store, private",
  "Vary": "Origin",
  "X-Content-Type-Options": "nosniff"
};
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers: Record<string, string> = { ...jsonHeaders };
  if (origin && isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Headers"] = "authorization, apikey, content-type, x-client-info, x-retry-count, traceparent, tracestate, baggage";
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    headers["Access-Control-Max-Age"] = "600";
  }
  const respond = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers });
  if (origin && !isAllowedOrigin(origin)) return respond(403, { error: "origin_not_allowed" });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return respond(405, { error: "method_not_allowed" });
  const auth = req.headers.get("Authorization");
  if (!auth || !/^Bearer [^\s]+$/i.test(auth)) return respond(401, { error: "authentication_required" });
  if (!req.headers.get("apikey")) return respond(401, { error: "api_key_required" });
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const publish = Deno.env.get("SUPABASE_ANON_KEY")
      || JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
      || JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default;
    if (!url || !publish || !service) return respond(503, { error: "configuration_unavailable" });
    const contentType = req.headers.get("content-type") || "";
    if (!contentType.toLowerCase().includes("application/json")) return respond(415, { error: "unsupported_media_type" });
    let raw: string;
    try { raw = await readBodyLimited(req, 1800000); }
    catch (error) {
      if (error instanceof Error && error.message === "request_too_large") return respond(413, { error: "payload_too_large" });
      return respond(400, { error: "invalid_json" });
    }
    let body: any;
    try { body = JSON.parse(raw); } catch { return respond(400, { error: "invalid_json" }); }
    if (!body || typeof body.records !== "object" || body.records === null || Array.isArray(body.records)) {
      return respond(400, { error: "invalid_records" });
    }
    const userRes = await fetch(url + "/auth/v1/user", {
      headers: { apikey: publish, Authorization: auth },
      signal: AbortSignal.timeout(8000)
    });
    if (!userRes.ok) return respond(401, { error: "invalid_session" });
    const user = await userRes.json();
    if (!user.id || !user.email || !user.email_confirmed_at || user.is_anonymous === true) {
      return respond(403, { error: "verified_account_required" });
    }
    const rpc = await fetch(url + "/rest/v1/rpc/coach_diary_sync", {
      method: "POST",
      headers: {
        apikey: service,
        Authorization: "Bearer " + service,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ p_verified_email: user.email, p_user_id: user.id, p_records: body.records }),
      signal: AbortSignal.timeout(15000)
    });
    if (!rpc.ok) {
      console.error("coach_diary_sync_rpc_failed", rpc.status);
      return respond(503, { error: "sync_unavailable" });
    }
    const data = await rpc.json();
    if (!data || !data.records || !data.at) return respond(403, { error: "account_not_authorized" });
    return respond(200, data);
  } catch {
    return respond(503, { error: "service_unavailable" });
  }
});
