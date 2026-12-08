import test from "node:test";
import assert from "node:assert/strict";
import { readBodyLimited, validateCheckin } from "./request-validation.js";

test("bounded body reader accepts a body within the byte limit", async () => {
 const req = new Request("https://example.test", { method: "POST", body: JSON.stringify({ ok: true }) });
 assert.equal(await readBodyLimited(req, 32), '{"ok":true}');
});
test("bounded body reader rejects declared and streamed oversize bodies", async () => {
 const declared = new Request("https://example.test", { method: "POST", headers: { "content-length": "100" }, body: "x" });
 await assert.rejects(readBodyLimited(declared, 8), /request_too_large/);
 const streamed = new Request("https://example.test", { method: "POST", body: "123456789" });
 await assert.rejects(readBodyLimited(streamed, 8), /request_too_large/);
});
test("bounded body reader rejects invalid UTF-8", async () => {
 const body = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array([0xc3, 0x28])); controller.close(); } });
 const req = new Request("https://example.test", { method: "POST", body, duplex: "half" });
 await assert.rejects(readBodyLimited(req, 8), /invalid_json/);
});
test("check-in validator accepts exact allowed ranges", () => {
 assert.equal(validateCheckin({ action:"checkin", energy:0, fatigue:10, soreness:5, pain:10, available_minutes:180, notes:"" }).ok, true);
});
test("check-in validator rejects arrays, missing fields and out-of-range values", () => {
 assert.equal(validateCheckin([]).ok, false);
 assert.equal(validateCheckin({ action:"checkin", energy:11, fatigue:1, soreness:1, pain:1, available_minutes:20, notes:"" }).ok, false);
 assert.equal(validateCheckin({ action:"checkin", energy:1, fatigue:1, soreness:1, pain:1, available_minutes:181, notes:"" }).ok, false);
 assert.equal(validateCheckin({ action:"checkin", energy:1, fatigue:1, soreness:1, pain:1, available_minutes:20, notes:"x".repeat(601) }).ok, false);
});
