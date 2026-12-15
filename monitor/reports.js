// PLU Monitor: report engine.
// Collects data about every part of the system and turns it into structured reports:
// { id, title, status, summary, generatedAt, sections: [kpis | findings | table | bars | text] }
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");

const COMPONENTS = [
  { id: "system", title: "Full System Report", icon: "◎" },
  { id: "backend", title: "Backend API", icon: "⇄" },
  { id: "frontend", title: "Frontend App", icon: "▣" },
  { id: "database", title: "Database", icon: "▦" },
  { id: "code", title: "Code Quality", icon: "✎" },
  { id: "git", title: "Git Activity", icon: "⑂" },
  { id: "errors", title: "Errors & Incidents", icon: "⚠" },
  { id: "runtime", title: "Runtime & Machine", icon: "⚙" },
];

// ------------------------------------------------------------------ small helpers
const kb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(2)} MB` : `${(n / 1024).toFixed(1)} kB`);
const num = (n) => (n == null ? "–" : Number(n).toLocaleString("en-US"));
const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(1)}%` : "–");
const readText = (f) => { try { return fs.readFileSync(f, "utf8"); } catch { return null; } };
const readJson = (f) => { try { return JSON.parse(readText(f).replace(/^﻿/, "")); } catch { return null; } };
function percentile(arr, p) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
}
function statusOf(findings) {
  if (findings.some((f) => f.severity === "critical")) return "critical";
  if (findings.some((f) => f.severity === "warning")) return "warning";
  return "healthy";
}
function finding(severity, title, detail, fix) { return { severity, title, detail, fix }; }

function walk(dir, { skip = /node_modules|[\\/]dist[\\/]?$|[\\/]\.git$|[\\/]uploads$/ } = {}) {
  const out = [];
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop();
    let entries;
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!skip.test(p)) stack.push(p); }
      else out.push(p);
    }
  }
  return out;
}
const CODE_EXT = new Set([".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".css", ".json", ".prisma", ".html", ".sql"]);

// ------------------------------------------------------------------ BACKEND
function backendInventory(root) {
  const idx = readText(path.join(root, "backend/src/index.js")) || "";
  const imports = {};
  for (const m of idx.matchAll(/import\s+(\w+)\s+from\s+["']\.\/routes\/([^"']+)["']/g)) imports[m[1]] = m[2];
  const mounts = [];
  for (const m of idx.matchAll(/app\.use\(\s*["'`](\/api[^"'`]*)["'`]\s*,\s*(\w+)\s*\)/g)) mounts.push({ prefix: m[1], file: imports[m[2]] || null, varName: m[2] });
  const endpoints = [];
  const unmounted = Object.entries(imports).filter(([v]) => !mounts.some((x) => x.varName === v)).map(([, f]) => f);
  for (const mt of mounts) {
    if (!mt.file) continue;
    const src = readText(path.join(root, "backend/src/routes", mt.file)) || "";
    const globalAuth = /router\.use\(\s*(requireAuth|authenticate)/.test(src);
    for (const m of src.matchAll(/router\.(get|post|put|patch|delete)\(\s*["'`]([^"'`]*)["'`]([^\n]{0,220})/g)) {
      const rest = m[3];
      const auth = globalAuth || /requireAuth|authenticate|requirePermission|requireCapability|requireRole/.test(rest);
      const admin = /requireCapability|requirePermission|requireRole|isAdmin/.test(rest);
      endpoints.push({ method: m[1].toUpperCase(), path: (mt.prefix + (m[2] === "/" ? "" : m[2])).replace(/\/+/g, "/"), file: mt.file, auth, admin });
    }
  }
  return { mounts, endpoints, unmounted };
}
function normPath(u) {
  return String(u || "").split("?")[0]
    .split("/").map((seg) => (/^\d+$/.test(seg) || /^c[a-z0-9]{20,}$/i.test(seg) || /^[0-9a-f-]{24,}$/i.test(seg) || /^[A-Z]{2,4}-\d+/i.test(seg) ? ":id" : seg)).join("/");
}

function reportBackend(ctx) {
  const { root, requests, health, procs } = ctx;
  const inv = backendInventory(root);
  const b = health.backend || {};
  const now = Date.now();
  const reqs = requests;
  const last15 = reqs.filter((r) => now - r.t < 15 * 60000);
  const errors5 = reqs.filter((r) => r.s >= 500);
  const errors4 = reqs.filter((r) => r.s >= 400 && r.s < 500);
  const times = reqs.map((r) => r.ms);

  const byEp = new Map();
  for (const r of reqs) {
    const k = r.m + " " + normPath(r.u);
    const e = byEp.get(k) || { k, n: 0, ms: [], e4: 0, e5: 0 };
    e.n++; e.ms.push(r.ms); if (r.s >= 500) e.e5++; else if (r.s >= 400) e.e4++;
    byEp.set(k, e);
  }
  const eps = [...byEp.values()];
  const busiest = [...eps].sort((a, b) => b.n - a.n).slice(0, 15);
  const slowest = [...eps].filter((e) => e.n >= 1).sort((a, b) => percentile(b.ms, 95) - percentile(a.ms, 95)).slice(0, 10);

  const byPrefix = {};
  for (const e of inv.endpoints) { const p = e.path.split("/").slice(0, 3).join("/"); byPrefix[p] = (byPrefix[p] || 0) + 1; }
  const open = inv.endpoints.filter((e) => !e.auth);
  const writeOpen = open.filter((e) => e.method !== "GET");

  const f = [];
  if (!b.up) f.push(finding("critical", "Backend is not responding", `Health check on http://localhost:4000/api/health failed (${b.error || "no answer"}).`, "Start “Backend API” from the Terminals page and read its output for the error."));
  else if (b.ms > 1000) f.push(finding("warning", "Backend health check is slow", `It took ${b.ms} ms.`, "Check CPU load on this machine and slow database queries."));
  else f.push(finding("ok", "Backend is online", `Health check answered in ${b.ms} ms.`));
  if (errors5.length) f.push(finding("critical", `${errors5.length} server errors (5xx) recorded`, `Most recent: ${errors5.slice(-3).map((r) => `${r.m} ${r.u} → ${r.s}`).join("; ")}`, "Open the Errors page and the backend terminal output to see the stack trace."));
  if (reqs.length >= 20 && errors4.length / reqs.length > 0.25) f.push(finding("warning", "High rate of client errors (4xx)", `${pct(errors4.length, reqs.length)} of requests were rejected.`, "Often a sign of expired logins, missing routes or validation mismatches between frontend and backend."));
  const p95 = percentile(times, 95);
  if (reqs.length >= 10 && p95 > 1500) f.push(finding("warning", "Slow responses", `95% of requests finish within ${Math.round(p95)} ms, which is too slow.`, "Look at the slowest endpoints table below; add database indexes or caching."));
  if (writeOpen.length) f.push(finding("warning", `${writeOpen.length} write endpoints have no auth middleware on their route line`, writeOpen.slice(0, 8).map((e) => `${e.method} ${e.path}`).join(", ") + (writeOpen.length > 8 ? " …" : ""), "Confirm each is meant to be public (login, register, public report) or add requireAuth."));
  if (inv.unmounted.length) f.push(finding("warning", `${inv.unmounted.length} route files are imported but never mounted`, inv.unmounted.join(", "), "Mount them with app.use or remove the import."));
  const p = procs.get("backend");
  if (p && p.crashes) f.push(finding("warning", `Backend crashed ${p.crashes} time(s) this session`, "", "See the backend terminal output around each crash."));
  if (!reqs.length) f.push(finding("info", "No request data yet", "Traffic is only recorded while the backend runs from this app.", "Start the backend in Terminals and use the site."));

  return {
    id: "backend", title: "Backend API Report", status: statusOf(f),
    summary: `${inv.endpoints.length} endpoints across ${inv.mounts.length} route groups. ${reqs.length} requests recorded this session, ${errors5.length} server errors, median response ${Math.round(percentile(times, 50))} ms.`,
    sections: [
      { type: "kpis", items: [
        { label: "Status", value: b.up ? "Online" : "Offline", tone: b.up ? "ok" : "bad", hint: b.up ? `${b.ms} ms health check` : "" },
        { label: "Endpoints", value: num(inv.endpoints.length), hint: `${inv.mounts.length} route groups` },
        { label: "Requests (session)", value: num(reqs.length), hint: `${last15.length} in last 15 min` },
        { label: "Median / p95", value: reqs.length ? `${Math.round(percentile(times, 50))} / ${Math.round(p95)} ms` : "–" },
        { label: "Server errors", value: num(errors5.length), tone: errors5.length ? "bad" : "ok", hint: pct(errors5.length, reqs.length) },
        { label: "Client errors", value: num(errors4.length), tone: errors4.length ? "warn" : "", hint: pct(errors4.length, reqs.length) },
      ] },
      { type: "findings", title: "Findings", items: f },
      { type: "table", title: "Busiest endpoints (this session)", columns: ["Endpoint", "Calls", "Avg ms", "p95 ms", "4xx", "5xx"],
        rows: busiest.map((e) => [e.k, e.n, Math.round(e.ms.reduce((a, x) => a + x, 0) / e.n), Math.round(percentile(e.ms, 95)), e.e4, e.e5]), empty: "No traffic recorded yet." },
      { type: "table", title: "Slowest endpoints (p95)", columns: ["Endpoint", "Calls", "p95 ms", "Max ms"],
        rows: slowest.map((e) => [e.k, e.n, Math.round(percentile(e.ms, 95)), Math.round(Math.max(...e.ms))]), empty: "No traffic recorded yet." },
      { type: "bars", title: "Endpoints per API area", items: Object.entries(byPrefix).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v })) },
      { type: "table", title: `Endpoint inventory (${inv.endpoints.length})`, columns: ["Method", "Path", "Auth", "Admin", "File"],
        rows: inv.endpoints.map((e) => [e.method, e.path, e.auth ? "yes" : "NO", e.admin ? "yes" : "", e.file]) },
    ],
  };
}

// ------------------------------------------------------------------ FRONTEND
function flatKeys(obj, pre = "") {
  const out = [];
  for (const [k, v] of Object.entries(obj || {})) {
    if (v && typeof v === "object" && !Array.isArray(v)) out.push(...flatKeys(v, pre + k + "."));
    else out.push(pre + k);
  }
  return out;
}
function reportFrontend(ctx) {
  const { root, health } = ctx;
  const fe = path.join(root, "frontend");
  const f = [];
  const h = health.frontend || {};
  const app = readText(path.join(fe, "src/App.tsx")) || "";
  const routes = [...new Set([...app.matchAll(/path="([^"]+)"/g)].map((m) => m[1]))];
  const guarded = (app.match(/RoleGuard/g) || []).length;
  const pages = walk(path.join(fe, "src/pages")).filter((p) => /\.(tsx|jsx)$/.test(p));
  const comps = walk(path.join(fe, "src/components")).filter((p) => /\.(tsx|jsx)$/.test(p));
  const pkg = readJson(path.join(fe, "package.json")) || {};

  // build output
  const assetsDir = path.join(fe, "dist/assets");
  let assets = [];
  try { assets = fs.readdirSync(assetsDir).map((n) => ({ n, size: fs.statSync(path.join(assetsDir, n)).size })); } catch {}
  let buildTime = null;
  try { buildTime = fs.statSync(path.join(fe, "dist/index.html")).mtimeMs; } catch {}
  const js = assets.filter((a) => a.n.endsWith(".js"));
  const css = assets.filter((a) => a.n.endsWith(".css"));
  const totalJs = js.reduce((s, a) => s + a.size, 0);
  const biggest = [...assets].sort((a, b) => b.size - a.size).slice(0, 12);

  // translations
  const locDir = path.join(fe, "src/i18n/locales");
  const locales = {};
  try { for (const n of fs.readdirSync(locDir).filter((x) => x.endsWith(".json"))) locales[n.replace(".json", "")] = new Set(flatKeys(readJson(path.join(locDir, n)))); } catch {}
  const base = locales.en || new Set();
  const locRows = Object.entries(locales).map(([k, set]) => {
    const missing = [...base].filter((x) => !set.has(x));
    return { k, total: set.size, missing };
  });

  if (!h.up) f.push(finding("warning", "Frontend dev server is not running", "http://localhost:5175 did not answer.", "Start “Frontend (Vite)” in Terminals to use the Live App view."));
  else f.push(finding("ok", "Frontend dev server is online", "http://localhost:5175 is answering."));
  if (!buildTime) f.push(finding("warning", "No production build found", "frontend/dist does not exist.", "Run “Production build” in Terminals before deploying."));
  else if (Date.now() - buildTime > 3 * 86400000) f.push(finding("info", "Production build is older than 3 days", `Built ${new Date(buildTime).toLocaleString()}.`, "Rebuild before deploying so it matches the current code."));
  for (const a of js.filter((x) => x.size > 500 * 1024)) f.push(finding("warning", `Large bundle: ${a.n}`, `${kb(a.size)} of JavaScript in one file slows first load on phones.`, "Split it with dynamic import() or move heavy libraries to lazy pages."));
  for (const l of locRows.filter((x) => x.k !== "en" && x.missing.length)) f.push(finding("warning", `Translation “${l.k}” is missing ${l.missing.length} keys`, l.missing.slice(0, 10).join(", ") + (l.missing.length > 10 ? " …" : ""), `Add these keys to src/i18n/locales/${l.k}.json.`));
  const adminRoutes = routes.filter((r) => /^\/(admin|staff)/.test(r));
  if (adminRoutes.length && !guarded) f.push(finding("critical", "Admin pages have no RoleGuard", adminRoutes.join(", "), "Wrap admin and staff routes with RoleGuard."));

  return {
    id: "frontend", title: "Frontend App Report", status: statusOf(f),
    summary: `${routes.length} routes, ${pages.length} page files, ${comps.length} components. ${buildTime ? `Last build ${new Date(buildTime).toLocaleString()}, ${kb(totalJs)} of JavaScript.` : "No production build yet."}`,
    sections: [
      { type: "kpis", items: [
        { label: "Dev server", value: h.up ? "Online" : "Offline", tone: h.up ? "ok" : "warn" },
        { label: "Routes", value: num(routes.length), hint: `${guarded} RoleGuard uses` },
        { label: "Pages / components", value: `${pages.length} / ${comps.length}` },
        { label: "JS bundle total", value: buildTime ? kb(totalJs) : "–", hint: `${js.length} files, ${css.length} CSS` },
        { label: "Last build", value: buildTime ? new Date(buildTime).toLocaleDateString() : "never", hint: buildTime ? new Date(buildTime).toLocaleTimeString() : "" },
        { label: "Languages", value: Object.keys(locales).join(", ") || "–" },
      ] },
      { type: "findings", title: "Findings", items: f },
      { type: "bars", title: "Largest build files", items: biggest.map((a) => ({ label: a.n, value: a.size, display: kb(a.size) })) },
      { type: "table", title: "Translations", columns: ["Language", "Keys", "Missing vs English", "Coverage"],
        rows: locRows.map((l) => [l.k, l.total, l.missing.length, pct(base.size - l.missing.length, base.size)]) },
      { type: "table", title: `Routes (${routes.length})`, columns: ["Path", "Area"], rows: routes.map((r) => [r, r.split("/")[1] || "home"]) },
      { type: "table", title: "Dependencies", columns: ["Package", "Version", "Type"],
        rows: [...Object.entries(pkg.dependencies || {}).map(([k, v]) => [k, v, "runtime"]), ...Object.entries(pkg.devDependencies || {}).map(([k, v]) => [k, v, "dev"])] },
    ],
  };
}

// ------------------------------------------------------------------ DATABASE
function schemaModels(root) {
  const src = readText(path.join(root, "backend/prisma/schema.prisma")) || "";
  const models = [];
  for (const m of src.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)) {
    const body = m[2];
    const map = (body.match(/@@map\("([^"]+)"\)/) || [])[1];
    models.push({ name: m[1], table: map || m[1], createdAt: /^\s*createdAt\s+DateTime/m.test(body), fields: (body.match(/^\s+\w+\s+\w/gm) || []).length, indexes: (body.match(/@@index|@unique|@@unique/g) || []).length });
  }
  return models;
}
async function reportDatabase(ctx) {
  const { root, getPool } = ctx;
  const models = schemaModels(root);
  const f = [];
  const pool = getPool();
  const rows = [];
  let size = null, members = [], regions = [], reportStatus = [], dbError = null, conns = null;
  if (!pool) dbError = "DATABASE_URL missing in backend/.env";
  else {
    try {
      const existing = new Set((await pool.query(`SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()`)).rows.map((x) => x.table_name));
      const present = models.filter((m) => existing.has(m.table));
      for (const m of models) if (!existing.has(m.table)) rows.push({ ...m, err: "table does not exist in the database" });
      if (present.length) {
        const sql = present.map((m) => m.createdAt
          ? `SELECT '${m.name}' AS name, COUNT(*)::int AS n, COUNT(*) FILTER (WHERE "createdAt" > now() - interval '24 hours')::int AS d1, COUNT(*) FILTER (WHERE "createdAt" > now() - interval '7 days')::int AS d7 FROM "${m.table}"`
          : `SELECT '${m.name}' AS name, COUNT(*)::int AS n, NULL::int AS d1, NULL::int AS d7 FROM "${m.table}"`).join(" UNION ALL ");
        let counted;
        try { counted = (await pool.query(sql)).rows; }
        catch { counted = null; }
        for (const m of present) {
          let row = counted && counted.find((x) => x.name === m.name);
          if (!row) { // fall back to one table at a time (a column may be missing)
            try { row = (await pool.query(`SELECT COUNT(*)::int AS n FROM "${m.table}"`)).rows[0]; } catch (e) { rows.push({ ...m, err: e.message }); continue; }
          }
          rows.push({ ...m, n: row.n, d1: row.d1, d7: row.d7 });
        }
      }
    } catch (e) { dbError = e.message; }
    if (!dbError) {
      const safe = async (sql) => { try { return (await pool.query(sql)).rows; } catch { return []; } };
      size = ((await safe(`SELECT pg_database_size(current_database())::bigint AS s`))[0] || {}).s;
      conns = ((await safe(`SELECT COUNT(*)::int AS n FROM pg_stat_activity WHERE datname = current_database()`))[0] || {}).n;
      members = await safe(`SELECT status, COUNT(*)::int AS n FROM "Member" GROUP BY status ORDER BY n DESC`);
      regions = await safe(`SELECT COALESCE(NULLIF(region, ''), '(none)') AS region, COUNT(*)::int AS n FROM "Member" GROUP BY 1 ORDER BY n DESC LIMIT 12`);
      reportStatus = await safe(`SELECT status, COUNT(*)::int AS n FROM "CorruptionReport" GROUP BY status ORDER BY n DESC`);
    }
  }
  const ok = rows.filter((r) => !r.err);
  const failed = rows.filter((r) => r.err);
  const totalRows = ok.reduce((s, r) => s + r.n, 0);
  const new24 = ok.reduce((s, r) => s + (r.d1 || 0), 0);

  if (dbError) f.push(finding("critical", "Database unreachable", dbError, "Check that PostgreSQL is running and DATABASE_URL in backend/.env is correct."));
  else f.push(finding("ok", "Database connected", `${ok.length} tables read successfully.`));
  if (failed.length && !dbError) f.push(finding("warning", `${failed.length} tables in schema.prisma are missing or unreadable in the database`, failed.map((r) => `${r.name}: ${r.err.split("\n")[0]}`).slice(0, 6).join("; "), "The schema and database are out of sync. Run “npm run db:push” in backend (back up first)."));
  const empty = ok.filter((r) => r.n === 0).map((r) => r.name);
  if (empty.length) f.push(finding("info", `${empty.length} tables are empty`, empty.join(", "), "Normal for features not used yet."));
  const noIdx = models.filter((m) => m.indexes === 0 && (ok.find((r) => r.name === m.name) || {}).n > 5000);
  if (noIdx.length) f.push(finding("warning", "Large tables without indexes", noIdx.map((m) => m.name).join(", "), "Add @@index on the columns you filter by."));
  if (size > 400 * 1048576) f.push(finding("warning", "Database is getting large", kb(size), "Check your hosting plan's storage limit and archive old audit logs."));

  return {
    id: "database", title: "Database Report", status: statusOf(f),
    summary: dbError ? `Database could not be reached: ${dbError.split("\n")[0]}` : `${models.length} tables, ${num(totalRows)} rows in total, ${num(new24)} new rows in the last 24 hours${size ? `, ${kb(Number(size))} on disk` : ""}.`,
    sections: [
      { type: "kpis", items: [
        { label: "Status", value: dbError ? "Offline" : "Connected", tone: dbError ? "bad" : "ok" },
        { label: "Tables", value: num(models.length) },
        { label: "Total rows", value: num(totalRows) },
        { label: "New rows (24 h)", value: num(new24) },
        { label: "Size on disk", value: size ? kb(Number(size)) : "–" },
        { label: "Open connections", value: num(conns) },
      ] },
      { type: "findings", title: "Findings", items: f },
      { type: "bars", title: "Members by status", items: members.map((r) => ({ label: r.status, value: r.n })) },
      { type: "bars", title: "Members by region (top 12)", items: regions.map((r) => ({ label: r.region, value: r.n })) },
      { type: "bars", title: "Corruption reports by status", items: reportStatus.map((r) => ({ label: r.status, value: r.n })) },
      { type: "table", title: "Tables", columns: ["Table", "Rows", "New 24 h", "New 7 days", "Fields", "Indexes"],
        rows: [...rows].sort((a, b) => (b.n || 0) - (a.n || 0)).map((r) => [r.name, r.err ? "error" : r.n, r.createdAt && !r.err ? r.d1 : "–", r.createdAt && !r.err ? r.d7 : "–", r.fields, r.indexes]) },
    ],
  };
}

// ------------------------------------------------------------------ CODE QUALITY
function reportCode(ctx) {
  const { root } = ctx;
  const areas = [["backend", "backend/src"], ["frontend", "frontend/src"], ["monitor", "monitor"]];
  const f = [];
  const byExt = {};
  const files = [];
  const areaStats = [];
  let todo = 0;
  const todoList = [];
  for (const [name, rel] of areas) {
    const all = walk(path.join(root, rel));
    let lines = 0, count = 0;
    for (const p of all) {
      const ext = path.extname(p).toLowerCase();
      if (!CODE_EXT.has(ext)) continue;
      const txt = readText(p);
      if (txt == null) continue;
      const n = txt.split("\n").length;
      lines += n; count++;
      byExt[ext] = (byExt[ext] || 0) + n;
      const relp = path.relative(root, p).replace(/\\/g, "/");
      files.push({ p: relp, n, size: txt.length });
      for (const m of txt.matchAll(/\b(TODO|FIXME|HACK|XXX)\b[:\s]*(.{0,80})/g)) { todo++; if (todoList.length < 25) todoList.push([relp, m[1], m[2].trim()]); }
    }
    areaStats.push({ name, count, lines });
  }
  const bak = walk(path.join(root, "backend")).concat(walk(path.join(root, "frontend/src"))).filter((p) => /\.bak|\.orig$|~$/.test(p)).map((p) => path.relative(root, p).replace(/\\/g, "/"));
  const nested = fs.existsSync(path.join(root, "backend/src/src")) ? walk(path.join(root, "backend/src/src")).length : 0;
  let rootClutter = [];
  try { rootClutter = fs.readdirSync(path.join(root, "backend")).filter((n) => /\.(log|txt|mjs|cjs)$/.test(n) || /^(browser|diag|login|verify|form|delete)-/.test(n)); } catch {}
  const huge = files.filter((x) => x.n > 800 && !x.p.endsWith(".json")).sort((a, b) => b.n - a.n);

  if (nested) f.push(finding("warning", "Duplicate folder backend/src/src", `${nested} files are a nested copy of the backend source. Changes there are never run and cause confusion.`, "Compare it with backend/src, then delete it."));
  if (bak.length) f.push(finding("warning", `${bak.length} backup files inside source folders`, bak.slice(0, 8).join(", ") + (bak.length > 8 ? " …" : ""), "Git already keeps history. Move these out of src or delete them."));
  if (rootClutter.length > 5) f.push(finding("info", `${rootClutter.length} debug scripts and logs in backend/`, rootClutter.slice(0, 10).join(", "), "Move one-off scripts to backend/scripts and logs out of the repo."));
  if (huge.length) f.push(finding("info", `${huge.length} very large source files (over 800 lines)`, huge.slice(0, 6).map((x) => `${x.p} (${x.n})`).join(", "), "Split big files into smaller modules to make them easier to maintain."));
  if (todo) f.push(finding("info", `${todo} TODO/FIXME notes in code`, "", "Review the list below."));
  if (!f.length) f.push(finding("ok", "No code hygiene issues found", ""));

  const totalLines = areaStats.reduce((s, a) => s + a.lines, 0);
  return {
    id: "code", title: "Code Quality Report", status: statusOf(f),
    summary: `${num(files.length)} source files and ${num(totalLines)} lines of code across backend, frontend and monitor. ${bak.length} backup files and ${nested} duplicated files found.`,
    sections: [
      { type: "kpis", items: [
        ...areaStats.map((a) => ({ label: a.name, value: `${num(a.lines)} lines`, hint: `${a.count} files` })),
        { label: "Backup files", value: num(bak.length), tone: bak.length ? "warn" : "ok" },
        { label: "Duplicate copies", value: num(nested), tone: nested ? "warn" : "ok" },
        { label: "TODO / FIXME", value: num(todo) },
      ] },
      { type: "findings", title: "Findings", items: f },
      { type: "bars", title: "Lines of code by file type", items: Object.entries(byExt).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v, display: num(v) })) },
      { type: "table", title: "Largest source files", columns: ["File", "Lines", "Size"], rows: files.filter((x) => !x.p.endsWith(".json")).sort((a, b) => b.n - a.n).slice(0, 20).map((x) => [x.p, x.n, kb(x.size)]) },
      { type: "table", title: "TODO / FIXME notes", columns: ["File", "Tag", "Text"], rows: todoList, empty: "None found." },
      { type: "table", title: "Backup files to clean up", columns: ["File"], rows: bak.map((b) => [b]), empty: "None found." },
    ],
  };
}

// ------------------------------------------------------------------ GIT
async function reportGit(ctx) {
  const { git, gitState } = ctx;
  const f = [];
  const log = await git(["log", "--since=30.days", "--pretty=format:%at\x1f%an\x1f%s"]);
  const statLog = await git(["log", "-40", "--pretty=format:@@%at", "--shortstat"]);
  const stats = new Map();
  let st = null;
  for (const line of statLog.out.split(/\r?\n/)) {
    if (line.startsWith("@@")) st = Number(line.slice(2)) * 1000;
    else if (st && /changed/.test(line)) stats.set(st, { add: Number((line.match(/(\d+) insertion/) || [])[1] || 0), del: Number((line.match(/(\d+) deletion/) || [])[1] || 0) });
  }
  const commits = [];
  let cur = null;
  for (const line of log.out.split(/\r?\n/)) {
    if (line.includes("\x1f")) { const [at, an, s] = line.split("\x1f"); const t = Number(at) * 1000; const x = stats.get(t) || {}; cur = { t, an, s, add: x.add, del: x.del }; commits.push(cur); }
  }
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
    const n = commits.filter((c) => c.t >= d.getTime() && c.t < d.getTime() + 86400000).length;
    days.push({ label: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }), value: n });
  }
  const types = {};
  for (const c of commits) { const t = (c.s.match(/^(\w+)(\(.+?\))?!?:/) || [])[1] || "other"; types[t] = (types[t] || 0) + 1; }
  const authors = {};
  for (const c of commits) authors[c.an] = (authors[c.an] || 0) + 1;
  const fixes = types.fix || 0;
  const unc = gitState.files.length;
  const last = gitState.commits[0];

  if (unc > 20) f.push(finding("warning", `${unc} uncommitted files`, "A lot of work is not saved in git yet.", "Commit in small, focused steps so changes are easy to undo."));
  else if (unc) f.push(finding("info", `${unc} uncommitted files`, gitState.files.slice(0, 8).map((x) => x.file).join(", ")));
  else f.push(finding("ok", "Working tree is clean", "Everything is committed."));
  if (commits.length >= 10 && fixes / commits.length > 0.6) f.push(finding("warning", "Most recent commits are fixes", `${fixes} of ${commits.length} commits in 30 days are “fix:”, which points to code breaking often.`, "Add a build/type check before committing (the Type check terminal helps)."));
  if (gitState.ahead) f.push(finding("info", `${gitState.ahead} commits not pushed`, "", "Push to keep a remote backup."));
  if (Object.keys(authors).some((a) => /^your name$/i.test(a))) f.push(finding("info", "Commits use the placeholder author “Your Name”", "", "Set git config user.name and user.email."));

  return {
    id: "git", title: "Git Activity Report", status: statusOf(f),
    summary: `${commits.length} commits in the last 30 days on branch ${gitState.branch}. ${unc} files uncommitted. Last commit ${last ? new Date(last.t).toLocaleString() : "unknown"}.`,
    sections: [
      { type: "kpis", items: [
        { label: "Branch", value: gitState.branch || "–" },
        { label: "Commits (30 days)", value: num(commits.length) },
        { label: "Lines +/− (last 40)", value: `+${num([...stats.values()].reduce((s, c) => s + c.add, 0))} / −${num([...stats.values()].reduce((s, c) => s + c.del, 0))}` },
        { label: "Uncommitted files", value: num(unc), tone: unc > 20 ? "warn" : "" },
        { label: "Fix commits", value: pct(fixes, commits.length) },
        { label: "Not pushed", value: num(gitState.ahead) },
      ] },
      { type: "findings", title: "Findings", items: f },
      { type: "bars", title: "Commits per day (last 14 days)", items: days },
      { type: "bars", title: "Commit types", items: Object.entries(types).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v })) },
      { type: "table", title: "Recent commits", columns: ["When", "Author", "Message", "+", "−"],
        rows: commits.slice(0, 30).map((c) => [new Date(c.t).toLocaleString(), c.an, c.s, c.add ?? "", c.del ?? ""]) },
      { type: "table", title: "Uncommitted files", columns: ["State", "File"], rows: gitState.files.map((x) => [x.code.trim() || "M", x.file]), empty: "None." },
    ],
  };
}

// ------------------------------------------------------------------ ERRORS
function reportErrors(ctx) {
  const { activity, requests } = ctx;
  const errs = activity.filter((a) => a.level === "error");
  const f = [];
  const groups = new Map();
  for (const e of errs) {
    const key = e.kind === "request" ? e.title.replace(/\/[^ ]*?(\d+|c[a-z0-9]{20,})/gi, "/:id") : e.title.split(":")[0] + ": " + (e.detail || "").replace(/\d+/g, "#").slice(0, 90);
    const g = groups.get(key) || { key, n: 0, last: 0, kind: e.kind };
    g.n++; g.last = Math.max(g.last, e.t);
    groups.set(key, g);
  }
  const top = [...groups.values()].sort((a, b) => b.n - a.n);
  const byKind = {};
  for (const e of errs) byKind[KIND[e.kind] || e.kind] = (byKind[KIND[e.kind] || e.kind] || 0) + 1;
  const hourAgo = errs.filter((e) => Date.now() - e.t < 3600000).length;
  const failing = requests.filter((r) => r.s >= 400);
  if (!errs.length) f.push(finding("ok", "No errors recorded this session", ""));
  else {
    if (hourAgo > 20) f.push(finding("critical", `${hourAgo} errors in the last hour`, "", "Start with the most frequent error below."));
    else if (hourAgo) f.push(finding("warning", `${hourAgo} errors in the last hour`, ""));
    for (const g of top.slice(0, 5)) f.push(finding(g.n > 5 ? "warning" : "info", `${g.n}× ${g.key}`, `Last seen ${new Date(g.last).toLocaleTimeString()}`));
  }
  return {
    id: "errors", title: "Errors & Incidents Report", status: statusOf(f),
    summary: `${errs.length} errors recorded this session (${hourAgo} in the last hour), ${top.length} distinct problems, ${failing.length} failed API requests.`,
    sections: [
      { type: "kpis", items: [
        { label: "Errors (session)", value: num(errs.length), tone: errs.length ? "bad" : "ok" },
        { label: "Last hour", value: num(hourAgo) },
        { label: "Distinct problems", value: num(top.length) },
        { label: "Failed requests", value: num(failing.length), hint: `${requests.filter((r) => r.s >= 500).length} were 5xx` },
      ] },
      { type: "findings", title: "Findings", items: f },
      { type: "bars", title: "Errors by source", items: Object.entries(byKind).map(([k, v]) => ({ label: k, value: v })) },
      { type: "table", title: "Most frequent problems", columns: ["Problem", "Count", "Last seen"], rows: top.slice(0, 30).map((g) => [g.key, g.n, new Date(g.last).toLocaleTimeString()]), empty: "None." },
      { type: "table", title: "Latest errors", columns: ["Time", "Source", "Message"], rows: errs.slice(-40).reverse().map((e) => [new Date(e.t).toLocaleTimeString(), KIND[e.kind] || e.kind, `${e.title}${e.detail ? " — " + e.detail : ""}`.slice(0, 220)]), empty: "None." },
    ],
  };
}
const KIND = { request: "API", user: "User", code: "Code", frontend: "Frontend", git: "Git", process: "Terminal", error: "Terminal", health: "Status" };

// ------------------------------------------------------------------ RUNTIME
function cpuSample() {
  return new Promise((resolve) => {
    const a = os.cpus();
    setTimeout(() => {
      const b = os.cpus();
      let idle = 0, total = 0;
      b.forEach((c, i) => {
        const pa = a[i].times, pb = c.times;
        const t = Object.keys(pb).reduce((s, k) => s + (pb[k] - pa[k]), 0);
        idle += pb.idle - pa.idle; total += t;
      });
      resolve(total ? Math.round((1 - idle / total) * 100) : 0);
    }, 700);
  });
}
async function reportRuntime(ctx) {
  const { procs, health, startedAt } = ctx;
  const cpu = await cpuSample();
  const total = os.totalmem(), free = os.freemem();
  const usedPct = Math.round(((total - free) / total) * 100);
  const disk = await new Promise((resolve) => { try { fs.statfs(ctx.root, (e, s) => resolve(e ? null : { free: s.bavail * s.bsize, total: s.blocks * s.bsize })); } catch { resolve(null); } });
  const f = [];
  if (cpu > 85) f.push(finding("critical", `CPU is at ${cpu}%`, "The machine is overloaded; apps and dev servers will be slow or freeze.", "Close unused programs and browser tabs, or stop terminals you don't need."));
  else if (cpu > 65) f.push(finding("warning", `CPU is busy (${cpu}%)`, "", "Stop terminals you don't need (tests, type check watch)."));
  if (free < 1.5 * 1073741824) f.push(finding(free < 0.8 * 1073741824 ? "critical" : "warning", `Low free memory: ${(free / 1073741824).toFixed(1)} GB`, `${usedPct}% of ${(total / 1073741824).toFixed(1)} GB in use.`, "Close browser tabs and other heavy apps; Vite and Electron each need several hundred MB."));
  if (disk && disk.free < 5 * 1073741824) f.push(finding("warning", `Low disk space: ${(disk.free / 1073741824).toFixed(1)} GB free`, "", "Clean old backups (backup-*, backups/) and node_modules you don't use."));
  const crashed = [...procs.values()].filter((p) => p.crashes);
  for (const p of crashed) f.push(finding("warning", `${p.cfg.name} crashed ${p.crashes} time(s)`, "", "Check its terminal output."));
  if (!f.length) f.push(finding("ok", "Machine resources look fine", ""));
  return {
    id: "runtime", title: "Runtime & Machine Report", status: statusOf(f),
    summary: `CPU ${cpu}%, memory ${usedPct}% used (${(free / 1073741824).toFixed(1)} GB free), ${[...procs.values()].filter((p) => p.child).length} terminals running. Monitor up for ${Math.round((Date.now() - startedAt) / 60000)} minutes.`,
    sections: [
      { type: "kpis", items: [
        { label: "CPU", value: `${cpu}%`, tone: cpu > 85 ? "bad" : cpu > 65 ? "warn" : "ok", hint: `${os.cpus().length} cores · ${os.cpus()[0].model.trim().slice(0, 28)}` },
        { label: "Memory used", value: `${usedPct}%`, tone: usedPct > 85 ? "bad" : usedPct > 70 ? "warn" : "ok", hint: `${(free / 1073741824).toFixed(1)} of ${(total / 1073741824).toFixed(1)} GB free` },
        { label: "Disk free", value: disk ? `${(disk.free / 1073741824).toFixed(1)} GB` : "–", hint: disk ? `of ${(disk.total / 1073741824).toFixed(0)} GB` : "" },
        { label: "OS", value: `${os.type()} ${os.release()}`, hint: os.hostname() },
        { label: "Node / Electron", value: `${process.versions.node} / ${process.versions.electron}` },
        { label: "Machine uptime", value: `${Math.round(os.uptime() / 3600)} h` },
      ] },
      { type: "findings", title: "Findings", items: f },
      { type: "table", title: "Terminals", columns: ["Process", "Status", "Uptime", "Restarts / crashes", "Command"],
        rows: [...procs.values()].map((p) => [p.cfg.name, p.status, p.child ? `${Math.round((Date.now() - p.startedAt) / 60000)} min` : "–", `${p.starts || 0} / ${p.crashes || 0}`, p.cfg.cmd]) },
      { type: "table", title: "Service health", columns: ["Service", "Status", "Latency"],
        rows: [["Backend API :4000", health.backend && health.backend.up ? "up" : "down", health.backend && health.backend.ms != null ? `${health.backend.ms} ms` : "–"],
          ["Frontend :5175", health.frontend && health.frontend.up ? "up" : "down", health.frontend && health.frontend.ms != null ? `${health.frontend.ms} ms` : "–"]] },
    ],
  };
}

// ------------------------------------------------------------------ FULL SYSTEM
async function buildReport(id, ctx) {
  switch (id) {
    case "backend": return reportBackend(ctx);
    case "frontend": return reportFrontend(ctx);
    case "database": return reportDatabase(ctx);
    case "code": return reportCode(ctx);
    case "git": return reportGit(ctx);
    case "errors": return reportErrors(ctx);
    case "runtime": return reportRuntime(ctx);
    case "system": {
      const parts = [];
      for (const c of COMPONENTS.filter((x) => x.id !== "system")) {
        try { parts.push(await buildReport(c.id, ctx)); }
        catch (e) { parts.push({ id: c.id, title: c.title, status: "warning", summary: "Report failed: " + e.message, sections: [] }); }
      }
      const score = Math.round((parts.reduce((s, p) => s + (p.status === "healthy" ? 100 : p.status === "warning" ? 60 : 15), 0) / parts.length));
      const all = parts.flatMap((p) => ((p.sections.find((s) => s.type === "findings") || {}).items || []).map((x) => ({ ...x, title: `[${p.title.replace(" Report", "")}] ${x.title}` })));
      const order = { critical: 0, warning: 1, info: 2, ok: 3 };
      all.sort((a, b) => order[a.severity] - order[b.severity]);
      const crit = all.filter((x) => x.severity === "critical").length, warn = all.filter((x) => x.severity === "warning").length;
      return {
        id: "system", title: "PLU Mobi — Full System Report", status: crit ? "critical" : warn ? "warning" : "healthy", score,
        summary: `Overall health score ${score}/100. ${crit} critical and ${warn} warning findings across ${parts.length} components.`,
        components: parts.map((p) => ({ id: p.id, title: p.title, status: p.status, summary: p.summary })),
        parts,
        sections: [
          { type: "kpis", items: [{ label: "Health score", value: `${score}/100`, tone: score >= 85 ? "ok" : score >= 60 ? "warn" : "bad" },
            { label: "Critical", value: num(crit), tone: crit ? "bad" : "ok" }, { label: "Warnings", value: num(warn), tone: warn ? "warn" : "ok" },
            ...parts.map((p) => ({ label: p.title.replace(" Report", ""), value: p.status, tone: p.status === "healthy" ? "ok" : p.status === "warning" ? "warn" : "bad" }))] },
          { type: "table", title: "Component summary", columns: ["Component", "Status", "Summary"], rows: parts.map((p) => [p.title.replace(" Report", ""), p.status.toUpperCase(), p.summary]) },
          { type: "findings", title: "All findings, most serious first", items: all.filter((x) => x.severity !== "ok") },
          ...parts.flatMap((p) => [{ type: "heading", title: p.title }, ...p.sections.filter((s) => s.type !== "findings" || true)]),
        ],
      };
    }
  }
  throw new Error("Unknown report " + id);
}

// ------------------------------------------------------------------ export to standalone HTML
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function sectionHtml(s) {
  switch (s.type) {
    case "heading": return `<h2 class="part">${esc(s.title)}</h2>`;
    case "kpis": return `<div class="kpis">${s.items.map((k) => `<div class="kpi ${esc(k.tone || "")}"><div class="kl">${esc(k.label)}</div><div class="kv">${esc(k.value)}</div>${k.hint ? `<div class="kh">${esc(k.hint)}</div>` : ""}</div>`).join("")}</div>`;
    case "findings": return `<h3>${esc(s.title || "Findings")}</h3>${s.items.length ? s.items.map((f) => `<div class="fd ${f.severity}"><span class="sev">${esc(f.severity)}</span><div><b>${esc(f.title)}</b>${f.detail ? `<div class="det">${esc(f.detail)}</div>` : ""}${f.fix ? `<div class="fix">➜ ${esc(f.fix)}</div>` : ""}</div></div>`).join("") : `<p class="muted">No findings.</p>`}`;
    case "table": return `<h3>${esc(s.title)}</h3>${s.rows.length ? `<table><thead><tr>${s.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${s.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p class="muted">${esc(s.empty || "No data.")}</p>`}`;
    case "bars": {
      const max = Math.max(1, ...s.items.map((i) => i.value));
      return `<h3>${esc(s.title)}</h3>${s.items.length ? `<div class="bars">${s.items.map((i) => `<div class="br"><span class="bl">${esc(i.label)}</span><span class="bt"><span class="bf" style="width:${((i.value / max) * 100).toFixed(1)}%"></span></span><span class="bv">${esc(i.display || i.value)}</span></div>`).join("")}</div>` : `<p class="muted">No data.</p>`}`;
    }
    case "text": return `<h3>${esc(s.title)}</h3><p>${esc(s.body)}</p>`;
  }
  return "";
}
function reportToHtml(r) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(r.title)}</title><style>
body{font:13px/1.5 "Segoe UI",system-ui,sans-serif;color:#1f2328;margin:32px auto;max-width:1000px;padding:0 24px}
h1{font-size:24px;margin:0}h2.part{margin:36px 0 8px;padding-top:16px;border-top:2px solid #d0d7de;font-size:19px}h3{font-size:14px;margin:22px 0 8px}
.meta{color:#59636e;margin:4px 0 16px}.badge{display:inline-block;padding:3px 10px;border-radius:12px;font-weight:600;font-size:12px;text-transform:uppercase}
.badge.healthy{background:#dafbe1;color:#116329}.badge.warning{background:#fff8c5;color:#7d4e00}.badge.critical{background:#ffebe9;color:#a40e26}
.summary{background:#f6f8fa;border:1px solid #d0d7de;border-radius:8px;padding:12px 14px;margin:12px 0}
.kpis{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:12px 0}
.kpi{border:1px solid #d0d7de;border-radius:8px;padding:10px 12px;break-inside:avoid}.kl{color:#59636e;font-size:11.5px}.kv{font-size:17px;font-weight:650}.kh{color:#818b98;font-size:11px}
.kpi.ok .kv{color:#1a7f37}.kpi.warn .kv{color:#9a6700}.kpi.bad .kv{color:#cf222e}
.fd{display:flex;gap:10px;border:1px solid #d0d7de;border-left-width:4px;border-radius:6px;padding:8px 12px;margin:6px 0;break-inside:avoid}
.fd.critical{border-left-color:#cf222e}.fd.warning{border-left-color:#d4a72c}.fd.info{border-left-color:#0969da}.fd.ok{border-left-color:#1a7f37}
.sev{font-size:10.5px;font-weight:700;text-transform:uppercase;color:#59636e;min-width:62px;padding-top:2px}.det{color:#59636e;word-break:break-word}.fix{color:#0969da;margin-top:2px}
table{width:100%;border-collapse:collapse;font-size:12px}th{text-align:left;background:#f6f8fa;color:#59636e;font-weight:600}th,td{padding:5px 8px;border-bottom:1px solid #eaeef2;vertical-align:top;word-break:break-word}tr{break-inside:avoid}
.bars{display:flex;flex-direction:column;gap:4px}.br{display:grid;grid-template-columns:220px 1fr 80px;gap:10px;align-items:center}.bl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bt{background:#eaeef2;border-radius:4px;height:12px;overflow:hidden}.bf{display:block;height:100%;background:#0969da;border-radius:4px}.bv{text-align:right;font-variant-numeric:tabular-nums}
.muted{color:#818b98}.foot{margin-top:40px;color:#818b98;font-size:11px;border-top:1px solid #d0d7de;padding-top:10px}
@media print{body{margin:0;max-width:none}}
</style></head><body>
<h1>${esc(r.title)}</h1>
<div class="meta">Generated ${esc(new Date(r.generatedAt).toLocaleString())} by PLU Monitor · <span class="badge ${esc(r.status)}">${esc(r.status)}</span></div>
<div class="summary">${esc(r.summary)}</div>
${r.sections.map(sectionHtml).join("\n")}
<div class="foot">PLU Mobi · automatic report from PLU Monitor. Figures for requests and errors cover the time the monitor has been running.</div>
</body></html>`;
}

module.exports = { COMPONENTS, buildReport, reportToHtml };
