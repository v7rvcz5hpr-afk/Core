export async function readBodyLimited(req, maxBytes) {
 const declared = Number(req.headers.get("content-length") || 0);
 if (Number.isFinite(declared) && declared > maxBytes) throw new Error("request_too_large");
 const reader = req.body?.getReader();
 if (!reader) return "";
 const chunks = [];
 let total = 0;
 try {
  while (true) {
   const { done, value } = await reader.read();
   if (done) break;
   total += value.byteLength;
   if (total > maxBytes) {
    try { await reader.cancel(); } catch {}
    throw new Error("request_too_large");
   }
   chunks.push(value);
  }
 } finally {
  try { reader.releaseLock(); } catch {}
 }
 const bytes = new Uint8Array(total);
 let offset = 0;
 for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
 try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
 catch { throw new Error("invalid_json"); }
}

export function validateCheckin(body) {
 if (!body || typeof body !== "object" || Array.isArray(body) || body.action !== "checkin") return { ok: false, error: "invalid_action" };
 for (const key of ["energy", "fatigue", "soreness", "pain"]) {
  if (!Number.isInteger(body[key]) || body[key] < 0 || body[key] > 10) return { ok: false, error: "invalid_checkin" };
 }
 if (!Number.isInteger(body.available_minutes) || body.available_minutes < 0 || body.available_minutes > 180 ||
     typeof body.notes !== "string" || body.notes.length > 600) return { ok: false, error: "invalid_checkin" };
 return { ok: true, value: { energy: body.energy, fatigue: body.fatigue, soreness: body.soreness, pain: body.pain, available_minutes: body.available_minutes, notes: body.notes } };
}
