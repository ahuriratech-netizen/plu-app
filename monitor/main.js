// PLU Monitor: main process.
// Runs the project's terminals, watches code and git, polls the database
// and service health, and streams everything to the window in batches.
const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const { spawn, execFile } = require("child_process");
const { pathToFileURL } = require("url");
const reports = require("./reports");
const docgen = require("./docgen");

const ROOT = path.resolve(__dirname, "..");
const HOOK_URL = pathToFileURL(path.join(__dirname, "hook", "request-hook.mjs")).href;
const REQ_TAG = "@@PLU_REQ@@";
const BACKEND_URL = "http://localhost:4000";
const FRONTEND_URL = "http://localhost:5175";
const CUSTOM_FILE = () => path.join(app.getPath("userData"), "custom-terminals.json");

const MAX_LINES = 3000;
const MAX_REQ = 2000;
const MAX_FILES = 500;
const MAX_ACT = 1500;

let win = null;
let queue = [];
const emit = (ev) => queue.push(ev);

// ------------------------------------------------------------------ activity
let actSeq = 0;
const activity = [];
function addActivity(kind, level, title, detail = "", ref = null) {
  const a = { id: ++actSeq, t: Date.now(), kind, level, title, detail, ref };
  activity.push(a);
  if (activity.length > MAX_ACT) activity.splice(0, activity.length - MAX_ACT);
  emit({ type: "activity", a });
}

// ------------------------------------------------------------------ processes
const PRESETS = [
  { id: "backend", name: "Backend API", cwd: "backend", cmd: "npm run dev", hook: true, note: "Express on :4000 (nodemon)" },
  { id: "frontend", name: "Frontend (Vite)", cwd: "frontend", cmd: "npm run dev", note: "Vite dev server on :5175" },
  { id: "studio", name: "Prisma Studio", cwd: "backend", cmd: "npm run db:studio", note: "Database browser" },
  { id: "typecheck", name: "Type check (watch)", cwd: "frontend", cmd: "npx tsc -b --watch --preserveWatchOutput", note: "TypeScript errors live" },
  { id: "tests", name: "Frontend tests (watch)", cwd: "frontend", cmd: "npx vitest", note: "Vitest watch mode" },
  { id: "build", name: "Production build", cwd: "frontend", cmd: "npm run build", note: "tsc + vite build" },
];

const procs = new Map(); // id -> { cfg, child, status, pid, startedAt, exitCode, lines, partial }

function loadCustom() {
  try {
    return JSON.parse(fs.readFileSync(CUSTOM_FILE(), "utf8"));
  } catch {
    return [];
  }
}
function saveCustom() {
  const list = [...procs.values()].filter((p) => p.cfg.custom).map((p) => p.cfg);
  try {
    fs.mkdirSync(path.dirname(CUSTOM_FILE()), { recursive: true });
    fs.writeFileSync(CUSTOM_FILE(), JSON.stringify(list, null, 2));
  } catch (e) {
    addActivity("process", "warn", "Could not save custom terminals", String(e.message || e));
  }
}

function registerProc(cfg) {
  procs.set(cfg.id, { cfg, child: null, status: "stopped", pid: null, startedAt: null, exitCode: null, lines: [], partial: { out: "", err: "" } });
}

function procInfo(p) {
  return {
    id: p.cfg.id, name: p.cfg.name, cwd: p.cfg.cwd, cmd: p.cfg.cmd, note: p.cfg.note || "",
    custom: !!p.cfg.custom, status: p.status, pid: p.pid, startedAt: p.startedAt, exitCode: p.exitCode,
  };
}

const ANSI = /\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07]*\x07/g;
const ERR_RE = /\b(error|exception|failed|unhandled|EADDRINUSE|ECONNREFUSED|ERR!|fatal|crash(ed)?)\b/i;
const NOT_ERR_RE = /\b(0 errors?|no errors?|found 0)\b/i;

function pushLines(p, stream, chunk) {
  const text = p.partial[stream] + chunk.toString("utf8").replace(ANSI, "").replace(/\r(?!\n)/g, "\n");
  const parts = text.split(/\r?\n/);
  p.partial[stream] = parts.pop();
  const out = [];
  for (const line of parts) {
    if (line.startsWith(REQ_TAG)) {
      handleRequestLine(line.slice(REQ_TAG.length));
      continue;
    }
    if (!line.trim()) continue;
    const isErr = ERR_RE.test(line) && !NOT_ERR_RE.test(line);
    const entry = { t: Date.now(), s: stream, x: line, e: isErr };
    out.push(entry);
    if (isErr) addActivity("error", "error", `${p.cfg.name}: error output`, line, { proc: p.cfg.id });
    else if (/hmr update|page reload/i.test(line)) addActivity("frontend", "info", "Frontend hot update", line.trim(), { proc: p.cfg.id });
    else if (/restarting due to changes|starting `node/i.test(line)) addActivity("process", "info", `${p.cfg.name}: restarting`, line.trim(), { proc: p.cfg.id });
    else if (/listening|ready in|running on|local:\s+http/i.test(line)) addActivity("process", "ok", `${p.cfg.name}: ready`, line.trim(), { proc: p.cfg.id });
  }
  if (!out.length) return;
  p.lines.push(...out);
  if (p.lines.length > MAX_LINES) p.lines.splice(0, p.lines.length - MAX_LINES);
  emit({ type: "out", id: p.cfg.id, lines: out });
}

function setStatus(p, status, extra = {}) {
  p.status = status;
  Object.assign(p, extra);
  emit({ type: "proc", proc: procInfo(p) });
}

function startProc(id) {
  const p = procs.get(id);
  if (!p || p.child) return false;
  const env = { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1", BROWSER: "none" };
  for (const k of Object.keys(env)) if (k.startsWith("ELECTRON_")) delete env[k];
  if (p.cfg.hook) env.NODE_OPTIONS = `${env.NODE_OPTIONS || ""} --import=${HOOK_URL}`.trim();
  const cwd = path.resolve(ROOT, p.cfg.cwd || ".");
  if (!fs.existsSync(cwd)) {
    addActivity("process", "error", `${p.cfg.name}: folder not found`, cwd, { proc: id });
    return false;
  }
  const child = spawn(p.cfg.cmd, { cwd, env, shell: true, windowsHide: true });
  p.starts = (p.starts || 0) + 1;
  p.child = child;
  p.partial = { out: "", err: "" };
  setStatus(p, "running", { pid: child.pid, startedAt: Date.now(), exitCode: null });
  pushLines(p, "out", Buffer.from(`▶ ${p.cfg.cmd}   (in ${p.cfg.cwd || "."})\n`));
  addActivity("process", "ok", `Started ${p.cfg.name}`, p.cfg.cmd, { proc: id });
  child.stdout.on("data", (d) => pushLines(p, "out", d));
  child.stderr.on("data", (d) => pushLines(p, "err", d));
  child.on("error", (e) => {
    pushLines(p, "err", Buffer.from(`Failed to start: ${e.message}\n`));
  });
  child.on("close", (code) => {
    for (const s of ["out", "err"]) if (p.partial[s]) pushLines(p, s, Buffer.from("\n"));
    p.child = null;
    const stoppedByUser = p.status === "stopping";
    if (!stoppedByUser && code !== 0) p.crashes = (p.crashes || 0) + 1;
    setStatus(p, stoppedByUser ? "stopped" : code === 0 ? "exited" : "crashed", { pid: null, exitCode: code });
    pushLines(p, code === 0 || stoppedByUser ? "out" : "err", Buffer.from(`■ process ended (exit code ${code})\n`));
    addActivity("process", stoppedByUser || code === 0 ? "info" : "error",
      stoppedByUser ? `Stopped ${p.cfg.name}` : code === 0 ? `${p.cfg.name} finished` : `${p.cfg.name} crashed (exit ${code})`, "", { proc: id });
  });
  return true;
}

function killTree(pid) {
  return new Promise((resolve) => {
    if (process.platform === "win32") execFile("taskkill", ["/pid", String(pid), "/T", "/F"], () => resolve());
    else {
      try { process.kill(-pid, "SIGTERM"); } catch { try { process.kill(pid, "SIGTERM"); } catch {} }
      resolve();
    }
  });
}

async function stopProc(id) {
  const p = procs.get(id);
  if (!p || !p.child) return false;
  setStatus(p, "stopping");
  await killTree(p.child.pid);
  return true;
}

function waitClosed(id, ms = 8000) {
  return new Promise((resolve) => {
    const start = Date.now();
    const tick = () => {
      const p = procs.get(id);
      if (!p || !p.child || Date.now() - start > ms) return resolve();
      setTimeout(tick, 150);
    };
    tick();
  });
}

// ------------------------------------------------------------------ requests
const requests = [];
let reqSeq = 0;
function handleRequestLine(json) {
  let r;
  try { r = JSON.parse(json); } catch { return; }
  r.id = ++reqSeq;
  requests.push(r);
  if (requests.length > MAX_REQ) requests.splice(0, requests.length - MAX_REQ);
  emit({ type: "req", req: r });
  if (r.s >= 500) addActivity("request", "error", `${r.m} ${r.u} → ${r.s}`, `${r.ms} ms`, { req: r.id });
  else if (r.s >= 400) addActivity("request", "warn", `${r.m} ${r.u} → ${r.s}`, `${r.ms} ms`, { req: r.id });
  else addActivity("request", "info", `${r.m} ${r.u} → ${r.s}`, `${r.ms} ms`, { req: r.id });
}

// ------------------------------------------------------------------ file watching
const fileChanges = [];
let fileSeq = 0;
const WATCH_DIRS = ["backend/src", "backend/prisma", "backend/scripts", "frontend/src", "frontend/public", "monitor/renderer"];
const IGNORE = /(node_modules|[\\/]\.git[\\/]|[\\/]dist[\\/]|\.bak|~$|\.log$|\.tmp$|[\\/]uploads[\\/])/i;
const pending = new Map();
const watchers = [];

function startWatchers() {
  for (const rel of WATCH_DIRS) {
    const dir = path.join(ROOT, rel);
    if (!fs.existsSync(dir)) continue;
    try {
      const w = fs.watch(dir, { recursive: true }, (evt, name) => {
        if (!name) return;
        const abs = path.join(dir, name.toString());
        if (IGNORE.test(abs)) return;
        clearTimeout(pending.get(abs));
        pending.set(abs, setTimeout(() => {
          pending.delete(abs);
          let kind = "modified";
          let isDir = false;
          try { isDir = fs.statSync(abs).isDirectory(); } catch { kind = "deleted"; }
          if (isDir) return;
          if (evt === "rename" && kind !== "deleted") kind = "added";
          const relFile = path.relative(ROOT, abs).replace(/\\/g, "/");
          const fc = { id: ++fileSeq, t: Date.now(), file: relFile, kind, area: relFile.split("/")[0] };
          fileChanges.push(fc);
          if (fileChanges.length > MAX_FILES) fileChanges.splice(0, fileChanges.length - MAX_FILES);
          emit({ type: "file", file: fc });
          addActivity("code", kind === "deleted" ? "warn" : "info", `File ${kind}: ${relFile}`, fc.area, { file: relFile });
          scheduleGit(400);
        }, 350));
      });
      watchers.push(w);
    } catch (e) {
      addActivity("code", "warn", `Cannot watch ${rel}`, String(e.message || e));
    }
  }
}

// ------------------------------------------------------------------ git
function git(args, maxBuffer = 8 * 1024 * 1024) {
  return new Promise((resolve) => {
    execFile("git", args, { cwd: ROOT, maxBuffer, windowsHide: true }, (err, stdout, stderr) =>
      resolve({ ok: !err, out: stdout || "", err: stderr || (err && err.message) || "" }));
  });
}

let gitState = { branch: "", ahead: 0, behind: 0, files: [], commits: [] };
let lastHead = null;
let gitTimer = null;
function scheduleGit(ms) {
  clearTimeout(gitTimer);
  gitTimer = setTimeout(pollGit, ms);
}

async function pollGit() {
  const [st, lg] = await Promise.all([
    git(["status", "--porcelain=v1", "-b", "-uall"]),
    git(["log", "-25", "--pretty=format:%H\x1f%h\x1f%an\x1f%at\x1f%s"]),
  ]);
  if (st.ok) {
    const lines = st.out.split(/\r?\n/).filter(Boolean);
    const head = lines.shift() || "";
    const m = head.match(/^## ([^.\s]+)(?:\.\.\.\S+)?(?: \[(.*)\])?/);
    gitState.branch = m ? m[1] : head.replace(/^## /, "");
    gitState.ahead = Number((head.match(/ahead (\d+)/) || [])[1] || 0);
    gitState.behind = Number((head.match(/behind (\d+)/) || [])[1] || 0);
    gitState.files = lines
      .map((l) => ({ code: l.slice(0, 2), file: l.slice(3).replace(/^"|"$/g, "") }))
      .filter((f) => !IGNORE.test("/" + f.file));
  }
  if (lg.ok) {
    const commits = lg.out.split(/\r?\n/).filter(Boolean).map((l) => {
      const [hash, short, author, at, subject] = l.split("\x1f");
      return { hash, short, author, t: Number(at) * 1000, subject };
    });
    if (lastHead && commits[0] && commits[0].hash !== lastHead) {
      for (const c of commits) {
        if (c.hash === lastHead) break;
        addActivity("git", "ok", `New commit ${c.short}: ${c.subject}`, c.author, { commit: c.hash });
      }
    }
    lastHead = commits[0] ? commits[0].hash : lastHead;
    gitState.commits = commits;
  }
  emit({ type: "git", git: gitState });
}

async function fileDiff(file) {
  const safe = path.resolve(ROOT, file);
  if (!safe.startsWith(ROOT)) return { ok: false, text: "Outside project." };
  const tracked = await git(["ls-files", "--error-unmatch", "--", file]);
  if (tracked.ok) {
    const d = await git(["diff", "--no-color", "HEAD", "--", file]);
    if (d.out.trim()) return { ok: true, kind: "diff", text: d.out };
    return { ok: true, kind: "empty", text: "No uncommitted changes in this file (it matches the last commit)." };
  }
  if (!fs.existsSync(safe)) return { ok: true, kind: "empty", text: "This file has been deleted." };
  try {
    const content = fs.readFileSync(safe, "utf8").split(/\r?\n/).slice(0, 1500);
    return { ok: true, kind: "diff", text: `New file (not yet in git): ${file}\n@@ new file @@\n` + content.map((l) => "+" + l).join("\n") };
  } catch (e) {
    return { ok: false, text: String(e.message || e) };
  }
}

// ------------------------------------------------------------------ database
function readEnv() {
  try {
    const raw = fs.readFileSync(path.join(ROOT, "backend", ".env"), "utf8").replace(/^﻿/, "");
    const env = {};
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
    return env;
  } catch {
    return {};
  }
}

let pool = null;
let dbState = { ok: false, error: "Not connected yet", stats: {}, feed: [], updatedAt: null };
const seenRows = new Set();
let dbFirstLoad = true;

function getPool() {
  if (pool) return pool;
  const url = readEnv().DATABASE_URL;
  if (!url) {
    dbState = { ...dbState, ok: false, error: "DATABASE_URL not found in backend/.env" };
    return null;
  }
  const { Pool } = require("pg");
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const cleanUrl = url.replace(/([?&])sslmode=[^&]*&?/, "$1").replace(/[?&]$/, "");
  pool = new Pool({ connectionString: cleanUrl, max: 2, ssl: local ? false : { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  pool.on("error", () => {});
  return pool;
}

const DB_QUERIES = {
  audit: `SELECT id, action, "actorPc", "targetPc", "createdAt" FROM "AuditLog" ORDER BY "createdAt" DESC LIMIT 60`,
  points: `SELECT pt.id, pt.points, pt.reason, pt."createdAt", m."pcNumber", m.name FROM "PointTransaction" pt JOIN "Member" m ON m.id = pt."memberId" ORDER BY pt."createdAt" DESC LIMIT 40`,
  reports: `SELECT id, "trackingCode", category, status, location, "createdAt" FROM "CorruptionReport" ORDER BY "createdAt" DESC LIMIT 40`,
  members: `SELECT id, "pcNumber", name, status, location, "createdAt" FROM "Member" ORDER BY "createdAt" DESC LIMIT 40`,
  stats: `SELECT
      (SELECT COUNT(*) FROM "Member")::int AS members,
      (SELECT COUNT(*) FROM "Member" WHERE "createdAt" >= date_trunc('day', now()))::int AS "membersToday",
      (SELECT COUNT(*) FROM "CorruptionReport")::int AS reports,
      (SELECT COUNT(*) FROM "CorruptionReport" WHERE "createdAt" >= date_trunc('day', now()))::int AS "reportsToday",
      (SELECT COUNT(*) FROM "AuditLog" WHERE "createdAt" >= date_trunc('day', now()))::int AS "auditToday",
      (SELECT COALESCE(SUM(points), 0) FROM "PointTransaction" WHERE "createdAt" >= date_trunc('day', now()))::int AS "pointsToday"`,
};

function toFeed(kind, row) {
  const t = new Date(row.createdAt).getTime();
  switch (kind) {
    case "audit": return { key: "a" + row.id, t, kind: "Audit", title: row.action, who: row.actorPc, detail: row.targetPc ? `→ ${row.targetPc}` : "" };
    case "points": return { key: "p" + row.id, t, kind: "Points", title: `${row.points > 0 ? "+" : ""}${row.points} pts · ${row.reason}`, who: row.pcNumber, detail: row.name };
    case "reports": return { key: "r" + row.id, t, kind: "Report", title: `${row.category} · ${row.status}`, who: row.trackingCode, detail: row.location };
    case "members": return { key: "m" + row.id, t, kind: "Member", title: `New member · ${row.status}`, who: row.pcNumber, detail: `${row.name} · ${row.location}` };
  }
}

let dbBusy = false;
async function pollDb() {
  if (dbBusy) return;
  dbBusy = true;
  try { await pollDbOnce(); } finally { dbBusy = false; }
}
async function pollDbOnce() {
  const p = getPool();
  if (!p) return emit({ type: "db", db: dbState });
  const feed = [];
  const errors = [];
  let stats = dbState.stats;
  for (const [kind, sql] of Object.entries(DB_QUERIES)) {
    try {
      const res = await p.query(sql);
      if (kind === "stats") stats = res.rows[0] || {};
      else for (const row of res.rows) feed.push(toFeed(kind, row));
    } catch (e) {
      errors.push(`${kind}: ${e.message}`);
      if (/ECONNREFUSED|password|ENOTFOUND/i.test(e.message)) break;
    }
  }
  feed.sort((a, b) => b.t - a.t);
  for (const f of feed) {
    if (!seenRows.has(f.key)) {
      seenRows.add(f.key);
      if (!dbFirstLoad) addActivity("user", f.kind === "Report" ? "warn" : "ok", `${f.kind}: ${f.title}`, [f.who, f.detail].filter(Boolean).join(" · "));
    }
  }
  const wasOk = dbState.ok;
  const ok = errors.length < Object.keys(DB_QUERIES).length && feed.length + Object.keys(stats).length > 0;
  dbState = { ok, error: errors.join("\n"), stats, feed: feed.slice(0, 200), updatedAt: Date.now() };
  if (feed.length || ok) dbFirstLoad = false;
  if (wasOk !== ok) addActivity("health", ok ? "ok" : "error", ok ? "Database connected" : "Database unreachable", errors[0] || "");
  emit({ type: "db", db: dbState });
}

// ------------------------------------------------------------------ health
let health = { backend: { up: false }, frontend: { up: false } };
const healthFails = { backend: 0, frontend: 0 };
async function probe(url) {
  const start = Date.now();
  try {
    const res = await fetch(url, { headers: { "x-plu-monitor": "1" }, signal: AbortSignal.timeout(8000) });
    return { up: res.status < 500, status: res.status, ms: Date.now() - start };
  } catch (e) {
    return { up: false, error: e.cause ? e.cause.code || e.message : e.message };
  }
}
async function pollHealth() {
  const [b, f] = await Promise.all([probe(`${BACKEND_URL}/api/health`), probe(FRONTEND_URL + "/")]);
  for (const [name, now, label] of [["backend", b, "Backend API"], ["frontend", f, "Frontend"]]) {
    healthFails[name] = now.up ? 0 : healthFails[name] + 1;
    if (!now.up && health[name].up && healthFails[name] < 2) continue; // one slow answer is not an outage
    if (health[name].up !== now.up && (health[name].checked || now.up)) {
      addActivity("health", now.up ? "ok" : "error", `${label} is ${now.up ? "UP" : "DOWN"}`, now.up ? `${now.ms} ms` : now.error || "");
    }
    health[name] = { ...now, checked: true };
  }
  emit({ type: "health", health });
}

// ------------------------------------------------------------------ window + IPC
function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1100, minHeight: 680,
    backgroundColor: "#ffffff", title: "PLU Monitor", autoHideMenuBar: true,
    icon: path.join(__dirname, "renderer", "assets", process.platform === "win32" ? "plu.ico" : "plu-icon-512.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadFile(path.join(__dirname, "renderer", "index.html"));
  let lastNav = { url: "", t: 0 };
  const liveNav = (url, isMain) => {
    if (isMain || !String(url).startsWith(FRONTEND_URL)) return;
    if (url === lastNav.url && Date.now() - lastNav.t < 3000) return;
    lastNav = { url, t: Date.now() };
    emit({ type: "liveNav", url });
    addActivity("frontend", "info", "Page opened: " + (url.slice(FRONTEND_URL.length) || "/"), "in the Live App view");
  };
  win.webContents.on("did-frame-navigate", (_e, url, _c, _s, isMain) => liveNav(url, isMain));
  win.webContents.on("did-navigate-in-page", (_e, url, isMain) => liveNav(url, isMain));
  win.webContents.on("render-process-gone", (_e, d) => console.log("RENDERER GONE", d.reason, d.exitCode));
  win.webContents.on("console-message", (e) => { if (e.level === "error" || e.level === "warning" || e.level === 3 || e.level === 2) console.log("RENDERER", e.level, e.message); });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
}

// ------------------------------------------------------------------ reports
const START_TIME = Date.now();
const reportCache = {};
const reportCtx = () => ({ root: ROOT, requests, activity, procs, health, gitState, git, getPool, startedAt: START_TIME });
const reportInFlight = new Map();
function generateReport(id) {
  if (!reportInFlight.has(id)) reportInFlight.set(id, generateReportNow(id).finally(() => reportInFlight.delete(id)));
  return reportInFlight.get(id);
}
async function generateReportNow(id) {
  const r = await reports.buildReport(id, reportCtx());
  r.generatedAt = Date.now();
  reportCache[id] = r;
  if (id === "system" && r.components) for (const c of r.components) if (!reportCache[c.id]) reportCache[c.id] = { ...c, generatedAt: r.generatedAt, partial: true };
  emit({ type: "report", id, status: r.status, generatedAt: r.generatedAt, score: r.score, components: r.components });
  return r;
}
async function exportReport(id, fmt) {
  const r = reportCache[id] && !reportCache[id].partial ? reportCache[id] : await generateReport(id);
  const formats = fmt === "all" ? Object.keys(docgen.FORMATS) : [fmt];
  const printPdf = async (htmlFile) => {
    const pw = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } });
    try {
      await pw.loadFile(htmlFile);
      return await pw.webContents.printToPDF({ printBackground: true, pageSize: "A4", margins: { top: 0.5, bottom: 0.5, left: 0.4, right: 0.4 } });
    } finally { pw.destroy(); }
  };
  const { files, errors } = await docgen.exportDocument(r, formats, path.join(ROOT, "reports"), { printPdf, opts: {} });
  if (!files.length) throw new Error("Unknown format: " + fmt);
  const file = files[0];
  addActivity("process", errors.length ? "warn" : "ok", `Report exported: ${files.map((f) => path.basename(f)).join(", ")}`, path.relative(ROOT, file));
  for (const e of errors) addActivity("process", "error", "Report export failed", e);
  shell.showItemInFolder(file);
  return { ok: true, file, files, errors };
}

function registerIpc() {
  ipcMain.handle("state", () => ({
    root: ROOT,
    procs: [...procs.values()].map((p) => ({ ...procInfo(p), lines: p.lines })),
    requests, fileChanges, git: gitState, db: dbState, health, activity,
  }));
  ipcMain.handle("proc:start", (_e, id) => startProc(id));
  ipcMain.handle("proc:stop", (_e, id) => stopProc(id));
  ipcMain.handle("proc:restart", async (_e, id) => {
    await stopProc(id);
    await waitClosed(id);
    return startProc(id);
  });
  ipcMain.handle("proc:input", (_e, id, text) => {
    const p = procs.get(id);
    if (!p || !p.child || !p.child.stdin.writable) return false;
    p.child.stdin.write(text + "\n");
    pushLines(p, "out", Buffer.from(`› ${text}\n`));
    return true;
  });
  ipcMain.handle("proc:add", (_e, cfg) => {
    const name = String(cfg.name || "").trim().slice(0, 60);
    const cmd = String(cfg.cmd || "").trim();
    const cwd = String(cfg.cwd || ".").trim() || ".";
    if (!name || !cmd) return { ok: false, error: "Name and command are required." };
    if (!path.resolve(ROOT, cwd).startsWith(ROOT)) return { ok: false, error: "Folder must be inside the project." };
    const id = "custom-" + Date.now().toString(36);
    registerProc({ id, name, cmd, cwd, custom: true, note: "Custom command" });
    saveCustom();
    emit({ type: "proc", proc: procInfo(procs.get(id)) });
    return { ok: true, id };
  });
  ipcMain.handle("proc:remove", async (_e, id) => {
    const p = procs.get(id);
    if (!p || !p.cfg.custom) return false;
    if (p.child) { await stopProc(id); await waitClosed(id); }
    procs.delete(id);
    saveCustom();
    emit({ type: "procRemoved", id });
    return true;
  });
  ipcMain.handle("proc:clear", (_e, id) => {
    if (id === "*") for (const p of procs.values()) p.lines = [];
    else if (procs.get(id)) procs.get(id).lines = [];
    return true;
  });
  ipcMain.handle("git:diff", (_e, file) => fileDiff(String(file)));
  ipcMain.handle("git:show", async (_e, hash) => {
    if (!/^[0-9a-f]{4,40}$/i.test(String(hash))) return { ok: false, text: "Bad commit id." };
    const r = await git(["show", "--no-color", "--stat", "--patch", String(hash)], 16 * 1024 * 1024);
    const text = r.out.length > 400000 ? r.out.slice(0, 400000) + "\n… (truncated)" : r.out;
    return { ok: r.ok, kind: "diff", text: text || r.err };
  });
  ipcMain.handle("open:file", (_e, file) => {
    const abs = path.resolve(ROOT, String(file));
    if (!abs.startsWith(ROOT)) return false;
    return shell.openPath(abs);
  });
  ipcMain.handle("open:url", (_e, url) => {
    if (/^https?:\/\/localhost(:\d+)?\//.test(String(url))) shell.openExternal(String(url));
  });
  ipcMain.handle("db:refresh", () => pollDb());
  ipcMain.handle("report:list", () => ({ components: reports.COMPONENTS, cache: Object.fromEntries(Object.entries(reportCache).map(([k, v]) => [k, { status: v.status, generatedAt: v.generatedAt, score: v.score, partial: !!v.partial }])) }));
  ipcMain.handle("report:get", (_e, id) => (reportCache[id] && !reportCache[id].partial ? reportCache[id] : null));
  ipcMain.handle("report:build", async (_e, id) => { try { return { ok: true, report: await generateReport(String(id)) }; } catch (e) { return { ok: false, error: String(e.message || e) }; } });
  ipcMain.handle("report:export", async (_e, id, fmt) => { try { return await exportReport(String(id), fmt === "all" || docgen.FORMATS[fmt] ? fmt : "pdf"); } catch (e) { return { ok: false, error: String(e.message || e) }; } });
}

app.disableHardwareAcceleration();

app.whenReady().then(() => {
  for (const cfg of PRESETS) registerProc(cfg);
  for (const cfg of loadCustom()) if (cfg && cfg.id && cfg.cmd) registerProc({ ...cfg, custom: true });
  registerIpc();
  createWindow();
  startWatchers();
  addActivity("process", "info", "PLU Monitor started", ROOT);

  setInterval(() => {
    if (queue.length && win && !win.isDestroyed()) win.webContents.send("events", queue.splice(0));
    else if (queue.length > 20000) queue = [];
  }, 120);
  pollGit(); setInterval(pollGit, 5000);
  pollHealth(); setInterval(pollHealth, 3000);
  pollDb(); setInterval(pollDb, 4000);
  const autoReport = () => generateReport("system").catch((e) => addActivity("process", "warn", "Automatic system report failed", String(e.message || e)));
  setTimeout(autoReport, 30000); setInterval(autoReport, 15 * 60000);

  if (process.env.PLU_SELFTEST) {
    if (process.env.PLU_SELFTEST === "backend") {
      startProc("backend");
      setTimeout(() => { fetch(BACKEND_URL + "/api/health").catch(() => {}); fetch(BACKEND_URL + "/api/does-not-exist").catch(() => {}); }, 25000);
      setTimeout(() => console.log("SELFTEST backend", procs.get("backend").status, "requests:", JSON.stringify(requests.map((r) => r.m + " " + r.u + " " + r.s)), "lastLines:", JSON.stringify(procs.get("backend").lines.slice(-4).map((l) => l.x))), 33000);
    }
    const view = process.env.PLU_SELFTEST_VIEW;
    const wait = Number(process.env.PLU_SELFTEST_WAIT || 40000);
    if (view) setTimeout(() => win.webContents.executeJavaScript(`go(${JSON.stringify(view)})`).catch(() => {}), 4000);
    setTimeout(async () => {
      const js = 'JSON.stringify({view: UI.view, cards: document.querySelectorAll(".card").length, pills: document.getElementById("pills").textContent, iframe: (document.querySelector("#live-stage iframe") || {}).src || null})';
      try { console.log("SELFTEST", await win.webContents.executeJavaScript(js)); } catch (e) { console.log("SELFTEST FAIL", e.message); }
      for (const fr of win.webContents.mainFrame.framesInSubtree) {
        if (fr === win.webContents.mainFrame) continue;
        try { console.log("FRAME", fr.url, await fr.executeJavaScript("JSON.stringify({href: location.href, len: document.body.innerHTML.length, text: document.body.innerText.slice(0, 200), root: (document.getElementById(\"root\") || {}).innerHTML ? document.getElementById(\"root\").innerHTML.length : -1})")); } catch (e) { console.log("FRAME FAIL", fr.url, e.message); }
      }
      if (process.env.PLU_SELFTEST_SHOT) {
        try { win.show(); win.focus(); win.moveTop(); await new Promise((r) => setTimeout(r, 1500)); fs.writeFileSync(process.env.PLU_SELFTEST_SHOT, (await win.webContents.capturePage()).toPNG()); console.log("SHOT saved"); } catch (e) { console.log("SHOT FAIL", e.message); }
      }
      app.quit();
    }, wait);
  }
});

let quitting = false;
app.on("before-quit", async (e) => {
  if (quitting) return;
  const running = [...procs.values()].filter((p) => p.child);
  if (!running.length) return;
  e.preventDefault();
  quitting = true;
  await Promise.all(running.map((p) => killTree(p.child.pid)));
  for (const w of watchers) try { w.close(); } catch {}
  if (pool) pool.end().catch(() => {});
  app.quit();
});
app.on("window-all-closed", () => app.quit());
