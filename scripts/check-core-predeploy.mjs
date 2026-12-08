import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const appRoot = "fusion/CORE_unified_preview";
const moduleRoot = path.join(appRoot, "imports/forge-sillage-public-backup/forge-sillage");
const required = [
  "index.html",
  "profile.js",
  "profile.css",
  "core-refinement.css",
  "core-assets/core-native-journeys.css",
  "core-assets/core-refinement.css",
  "core-assets/profile.css",
  "core-assets/core-cloud-sync.js",
  "core-assets/core-training-model.js",
  "core-assets/core-native-journeys.js",
  "core-assets/core-native-training-suite.js",
  "core-assets/profile.js",
  "core-assets/core-native-forge-program.json",
  "core-assets/core-native-sillage-plan.json",
  "manifest.webmanifest",
  "icon.svg",
  "imports/forge-sillage-public-backup/forge-sillage/index.html",
  "imports/forge-sillage-public-backup/forge-sillage/sillage/index.html",
  "imports/forge-sillage-public-backup/forge-sillage/coach-hub/index.html",
  "imports/forge-sillage-public-backup/forge-sillage/recovery/index.html",
];
for (const file of required) {
  assert.ok(fs.existsSync(path.join(appRoot, file)), `Missing CORE file: ${file}`);
}

const shell = fs.readFileSync(path.join(appRoot, "index.html"), "utf8");
const coreShellAssetPattern = /<(?:script|link|img|iframe|source|video|audio)[^>]+(?:src|href)=["']([^"']+)["'][^>]*>/gi;
for (const [, raw] of shell.matchAll(coreShellAssetPattern)) {
  if (/^(?:https?:)?\/\//i.test(raw) || /^(?:#|data:|blob:|javascript:|about:blank)/i.test(raw)) continue;
  const clean = raw.split(/[?#]/, 1)[0];
  const resolved = clean.startsWith("/")
    ? path.join(appRoot, clean.slice(1))
    : path.resolve(appRoot, clean);
  assert.ok(fs.existsSync(resolved), `Missing CORE shell asset ${raw}`);
}

assert.match(shell, /const forgePath=["']\/imports\/forge-sillage-public-backup\/forge-sillage\/index\.html["']/);
assert.match(shell, /const sillagePath=["']\/imports\/forge-sillage-public-backup\/forge-sillage\/sillage\/index\.html["']/);

const activePages = [
  path.join(moduleRoot, "index.html"),
  path.join(moduleRoot, "sillage/index.html"),
  path.join(moduleRoot, "coach-hub/index.html"),
  path.join(moduleRoot, "recovery/index.html"),
  path.join(moduleRoot, "sillage/fiches.html"),
];
const assetPattern = /<(?:script|link|img|iframe|source|video|audio)[^>]+(?:src|href)=["']([^"']+)["'][^>]*>/gi;
for (const page of activePages) {
  assert.ok(fs.existsSync(page), `Missing module page: ${page}`);
  const html = fs.readFileSync(page, "utf8");
  for (const [, raw] of html.matchAll(assetPattern)) {
    if (/^(?:https?:)?\/\//i.test(raw) || /^(?:#|data:|blob:|javascript:|about:blank)/i.test(raw)) continue;
    const clean = raw.split(/[?#]/, 1)[0];
    const resolved = clean.startsWith("/")
      ? path.join(moduleRoot, clean.slice(1))
      : path.resolve(path.dirname(page), clean);
    assert.ok(fs.existsSync(resolved), `Missing module asset ${raw} referenced by ${page}`);
  }
}

const serviceWorker = fs.readFileSync(path.join(appRoot, "sw.js"), "utf8");
const appShellMatch = serviceWorker.match(/const APP_SHELL=\[([\s\S]*?)\];/);
assert.ok(appShellMatch, "Service worker must declare its precache shell");
for (const [, asset] of appShellMatch[1].matchAll(/["']([^"']+)["']/g)) {
  const pathname = asset.split(/[?#]/, 1)[0];
  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\//, "");
  assert.ok(fs.existsSync(path.join(appRoot, relative)), `Missing service-worker precache asset: ${asset}`);
}
const activeSync = fs.readFileSync(path.join(appRoot, "core-assets/core-cloud-sync.js"), "utf8");
const syncMirror = fs.readFileSync(path.join(appRoot, "core-cloud-sync.js"), "utf8");
assert.equal(activeSync, syncMirror, "Cloud sync source and compatibility mirror must remain identical");
assert.match(activeSync, /localSnapshotHash/, "Cloud sync must detect concurrent local edits before applying remote data");
assert.match(activeSync, /sync_local_changed/, "Concurrent local edit must abort local overwrite");
assert.match(activeSync, /preserved\[scopeName\]/, "Cloud sync must preserve local records without stable IDs");

const migrationFiles = fs.readdirSync("supabase/migrations").filter((file) => file.endsWith(".sql")).sort();
assert.equal(migrationFiles.length, 0, "No deployable migrations are authorized until the 10 remote versions are reconciled with their exact source SQL. Keep reconstructions under supabase/schema-snapshots, never supabase/migrations.");
assert.ok(fs.existsSync("supabase/migrations/README.md"), "Migration safety lock documentation must be present");
assert.ok(fs.existsSync("supabase/schema-snapshots/core_schema_baseline.sql"), "Reconstructed schema snapshot must be archived outside migration path");
assert.ok(fs.existsSync("supabase/schema-snapshots/diary_sync_reconstruction.sql"), "Diary reconstruction must be archived outside migration path");
const hubSource = fs.readFileSync("supabase/functions/coach-hub/index.ts", "utf8");
assert.match(hubSource, /SUPABASE_PUBLISHABLE_KEYS/, "coach-hub must support Supabase publishable key environment");
assert.match(hubSource, /SUPABASE_SECRET_KEYS/, "coach-hub must support Supabase secret key environment");

const config = fs.readFileSync("supabase/config.toml", "utf8");
for (const slug of ["coach-ai", "coach-dashboard", "coach-hub", "diary"]) {
  assert.match(config, new RegExp(`\\[functions\\.${slug}\\]\\s*\\nverify_jwt\\s*=\\s*true`), `JWT verification must remain enabled for ${slug}`);
  const source = fs.readFileSync(`supabase/functions/${slug}/index.ts`, "utf8");
  assert.match(source, /isAllowedOrigin\(origin\)/, `Missing CORS preview validation in ${slug}`);
  assert.match(source, /core-fusion-\(\?:git-/, `Missing CORE preview host restriction in ${slug}`);
  assert.match(source, /x-retry-count, traceparent, tracestate, baggage/i, `Missing Supabase SDK retry/trace CORS headers in ${slug}`);
  assert.match(source, /Access-Control-Allow-Origin/, `Missing explicit CORS origin header in ${slug}`);
  assert.doesNotMatch(source, /Access-Control-Allow-Origin.*["\']\*["\']/i, `Wildcard CORS origin forbidden in ${slug}`);
  assert.ok(source.includes(String.raw`Bearer [^\s]+`), `Bearer token validation must reject whitespace in ${slug}`);
}

const previewHost = /^https:\/\/core-fusion-(?:git-[a-z0-9-]+|[a-z0-9]{9})-dylanb2012-4699\.vercel\.app$/;
assert.ok(previewHost.test("https://core-fusion-git-main-dylanb2012-4699.vercel.app"), "Expected legitimate branch preview to match");
assert.ok(previewHost.test("https://core-fusion-i5jvc6qpg-dylanb2012-4699.vercel.app"), "Expected short-hash preview to match");
assert.ok(!previewHost.test("https://core-fusion-git-main-dylanb2012-4699.vercel.app.attacker.example"), "Preview allowlist must reject suffix spoofing");
assert.ok(!previewHost.test("https://core-fusion-other-team.vercel.app"), "Preview allowlist must reject other teams");
for (const host of [
  "https://core-fusion-git-main-dylanb2012-4699.vercel.app",
  "https://core-fusion-git-feat-core-today-dashboard-dylanb2012-4699.vercel.app",
  "https://core-fusion-git-ui-core-final-ux-clarity-de4f5e-dylanb2012-4699.vercel.app",
  "https://core-fusion-i5jvc6qpg-dylanb2012-4699.vercel.app",
]) assert.match(host, previewHost, `Expected CORE preview host to match: ${host}`);
for (const host of [
  "https://evil.example",
  "https://core-fusion-other-team.vercel.app",
  "https://core-premium-prototype-git-main-dylanb2012-4699.vercel.app",
]) assert.doesNotMatch(host, previewHost, `Unexpected host accepted: ${host}`);

const scanTextFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  return entry.isDirectory() ? scanTextFiles(full) : /\.(?:html|js|css|json|webmanifest|svg|mjs|txt|env|ya?ml|toml)$/i.test(full) ? [full] : [];
});
const clientTextFiles = scanTextFiles(appRoot);
const secretPatterns = [
  /SUPABASE_SERVICE_ROLE_KEY/i,
  /SUPABASE_SECRET_KEYS/i,
  /GROQ_API_KEY/i,
  /OPENAI_API_KEY/i,
  /ANTHROPIC_API_KEY/i,
  /sb_secret_[A-Za-z0-9_-]{16,}/i,
  /gsk_[A-Za-z0-9_-]{20,}/i,
  /sk-proj-[A-Za-z0-9_-]{20,}/i,
  /sk-ant-api03-[A-Za-z0-9_-]{20,}/i,
  /gh[pousr]_[A-Za-z0-9]{30,}/i,
  /github_pat_[A-Za-z0-9_]{30,}/i,
  /xox[baprs]-[A-Za-z0-9-]{20,}/i,
  /AKIA[0-9A-Z]{16}/,
];
for (const file of clientTextFiles) {
  const source = fs.readFileSync(file, "utf8");
  for (const pattern of secretPatterns) {
    assert.doesNotMatch(source, pattern, `Server secret reference found in browser asset: ${file}`);
  }
}
assert.ok(clientTextFiles.includes(path.join(appRoot, "index.html")), "CORE shell must be included in secret scan");
assert.ok(clientTextFiles.includes(path.join(appRoot, "profile.js")), "CORE profile must be included in secret scan");
console.log("CORE predeploy static checks passed.");

const { execFileSync } = await import("node:child_process");
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(full) : [full];
});
const jsFiles = walk(appRoot).filter((file) => file.endsWith(".js"));
for (const file of jsFiles) {
  execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
}
console.log(`JavaScript syntax checked: ${jsFiles.length} files.`);


const inlinePages = [path.join(appRoot, "index.html"), ...activePages];
for (const page of inlinePages) {
  const html = fs.readFileSync(page, "utf8");
  let inlineIndex = 0;
  for (const [, attributes, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (/\bsrc\s*=/.test(attributes) || /type\s*=\s*["'](?:application\/(?:json|ld\+json)|importmap)["']/i.test(attributes)) continue;
    if (!body.trim()) continue;
    const isModule = /type\s*=\s*["']module["']/i.test(attributes);
    const temp = path.join(os.tmpdir(), "core-inline-" + process.pid + "-" + inlineIndex++ + (isModule ? ".mjs" : ".js"));
    try {
      fs.writeFileSync(temp, body, "utf8");
      execFileSync(process.execPath, ["--check", temp], { stdio: "inherit" });
    } finally {
      try { fs.unlinkSync(temp); } catch {}
    }
  }
}
console.log("Inline scripts syntax checked: " + inlinePages.length + " HTML pages.");
