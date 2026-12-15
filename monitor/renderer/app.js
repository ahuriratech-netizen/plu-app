// PLU Monitor: window UI. All text goes in through textContent, never innerHTML.
"use strict";

// ------------------------------------------------------------------ helpers
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "value") el.value = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : String(kid));
  }
  return el;
}
function fill(el, ...nodes) {
  if (!el) return;
  const top = el.scrollTop;
  el.replaceChildren(...nodes.flat(Infinity).filter((n) => n != null && n !== false));
  el.scrollTop = top;
}
const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, "0");
const hms = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const isToday = (t) => new Date(t).toDateString() === new Date().toDateString();
const stamp = (t) => (isToday(t) ? hms(t) : new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " " + hms(t).slice(0, 5));
function ago(t) {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
function dur(ms) {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}
const PROC_COLORS = ["#0969da", "#1a7f37", "#8250df", "#9a6700", "#1b7c83", "#cf222e", "#bf3989", "#0550ae"];
function procColor(id) {
  const ids = [...S.procs.keys()];
  return PROC_COLORS[Math.max(0, ids.indexOf(id)) % PROC_COLORS.length];
}
const KIND_LABEL = { request: "API", user: "User", code: "Code", frontend: "Frontend", git: "Git", process: "Terminal", error: "Error", health: "Status" };

// ------------------------------------------------------------------ state
const S = { root: "", procs: new Map(), requests: [], files: [], git: { files: [], commits: [] }, db: { stats: {}, feed: [] }, health: {}, activity: [] };
const UI = {
  view: "overview", feedFilter: "all", termSel: "all", autoScroll: true,
  reqSearch: "", reqStatus: "all", reqMethod: "all", reqSel: null,
  userFilter: "all", codeSel: null, gitSel: null,
  errorsSeen: 0, userNew: 0, freshAct: new Set(),
};
const MAX_TERM_DOM = 2500;

// ------------------------------------------------------------------ boot
(async function boot() {
  const st = await window.plu.getState();
  S.root = st.root;
  for (const p of st.procs) S.procs.set(p.id, p);
  S.requests = st.requests; S.files = st.fileChanges; S.git = st.git; S.db = st.db; S.health = st.health; S.activity = st.activity;
  $("root-path").textContent = st.root;
  document.querySelectorAll("#nav button").forEach((b) => b.addEventListener("click", () => go(b.dataset.view)));
  window.plu.onEvents(onEvents);
  repRefreshList().catch(() => {});
  go("overview");
  setInterval(() => { $("clock").textContent = new Date().toLocaleString(); }, 1000);
  setInterval(() => schedule(), 5000); // keep "ago" times and uptimes fresh
})();

function onEvents(batch) {
  const newOut = [];
  for (const ev of batch) {
    switch (ev.type) {
      case "proc": {
        const old = S.procs.get(ev.proc.id);
        S.procs.set(ev.proc.id, { ...ev.proc, lines: old ? old.lines : [] });
        break;
      }
      case "procRemoved": S.procs.delete(ev.id); if (UI.termSel === ev.id) UI.termSel = "all"; break;
      case "out": {
        const p = S.procs.get(ev.id);
        if (!p) break;
        p.lines.push(...ev.lines);
        if (p.lines.length > 3000) p.lines.splice(0, p.lines.length - 3000);
        newOut.push(ev);
        break;
      }
      case "req": S.requests.push(ev.req); if (S.requests.length > 2000) S.requests.shift(); break;
      case "file": S.files.push(ev.file); if (S.files.length > 500) S.files.shift(); if (UI.codeSel && UI.codeSel === ev.file.file) loadDiff(ev.file.file); break;
      case "git": S.git = ev.git; break;
      case "db": S.db = ev.db; break;
      case "health": S.health = ev.health; break;
      case "report":
        REP.cache[ev.id] = { status: ev.status, generatedAt: ev.generatedAt, score: ev.score };
        if (ev.components) for (const c of ev.components) REP.cache[c.id] = REP.cache[c.id] && !REP.cache[c.id].partial && REP.cache[c.id].generatedAt > ev.generatedAt ? REP.cache[c.id] : { status: c.status, generatedAt: ev.generatedAt, partial: true, summary: c.summary };
        break;
      case "liveNav": {
        UI.livePath = ev.url.slice("http://localhost:5175".length) || "/";
        const u = document.getElementById("live-url");
        if (u && document.activeElement !== u) u.value = ev.url;
        break;
      }
      case "activity":
        S.activity.push(ev.a);
        UI.freshAct.add(ev.a.id);
        if (S.activity.length > 1500) S.activity.shift();
        if (ev.a.kind === "user" && UI.view !== "users") UI.userNew++;
        break;
    }
  }
  if (UI.view === "terminals" && newOut.length) appendTerminal(newOut);
  schedule();
}

let rafPending = false;
function schedule() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    renderChrome();
    if (VIEWS[UI.view].update) VIEWS[UI.view].update();
    UI.freshAct.clear();
  });
}

function go(view, opts = {}) {
  UI.view = view;
  Object.assign(UI, opts);
  if (view === "errors") UI.errorsSeen = errorList().length;
  if (view === "users") UI.userNew = 0;
  document.querySelectorAll("#nav button").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
  $("view-title").textContent = VIEWS[view].title;
  const c = $("content");
  c.className = "content" + (VIEWS[view].fill ? " fill" : "");
  c.replaceChildren();
  VIEWS[view].mount(c);
  renderChrome();
  if (VIEWS[view].update) VIEWS[view].update();
}

// ------------------------------------------------------------------ chrome (top pills + badges)
const errorList = () => S.activity.filter((a) => a.level === "error");
function healthDot(x) { return x && x.up ? "ok" : x && x.checked ? "err" : ""; }
function renderChrome() {
  const b = S.health.backend || {}, f = S.health.frontend || {};
  fill($("pills"),
    h("div", { class: "pill" }, h("span", { class: "dot " + healthDot(b) }), `Backend ${b.up ? `· ${b.ms} ms` : "· down"}`),
    h("div", { class: "pill" }, h("span", { class: "dot " + healthDot(f) }), `Frontend ${f.up ? "· up" : "· down"}`),
    h("div", { class: "pill" }, h("span", { class: "dot " + (S.db.ok ? "ok" : S.db.updatedAt ? "err" : "") }), `Database ${S.db.ok ? "· connected" : "· offline"}`),
    h("div", { class: "pill" }, h("span", { class: "dot " + (S.git.files.length ? "warn" : "ok") }), `⑂ ${S.git.branch || "…"} · ${S.git.files.length} changed`),
  );
  const running = [...S.procs.values()].filter((p) => p.status === "running").length;
  $("b-terminals").textContent = running ? `${running} on` : "";
  $("b-requests").textContent = S.requests.length || "";
  $("b-users").textContent = UI.userNew || "";
  $("b-code").textContent = S.git.files.length || "";
  const unseen = errorList().length - UI.errorsSeen;
  $("b-errors").textContent = unseen > 0 ? unseen : "";
  const crit = Object.values(REP.cache).filter((x) => x.status === "critical").length;
  $("b-reports").textContent = crit ? `${crit} !` : "";
  $("b-reports").className = "badge" + (crit ? " danger" : "");
}

// ------------------------------------------------------------------ shared pieces
function card(title, sub, right, ...body) {
  return h("div", { class: "card" },
    h("div", { class: "card-h" }, title, sub ? h("span", { class: "sub" }, sub) : null, right ? h("div", { class: "right" }, right) : null),
    ...body);
}
function procDot(p) {
  return h("span", { class: "dot " + (p.status === "running" ? "run" : p.status === "crashed" ? "err" : p.status === "stopping" ? "warn" : "") });
}
function procButtons(p, small = true) {
  const cls = "btn" + (small ? " sm" : "");
  const stop = (e) => { e.stopPropagation(); window.plu.stopProc(p.id); };
  const start = (e) => { e.stopPropagation(); window.plu.startProc(p.id); };
  const restart = (e) => { e.stopPropagation(); window.plu.restartProc(p.id); };
  if (p.status === "running") return [h("button", { class: cls, onclick: restart, title: "Restart" }, "↻"), h("button", { class: cls + " danger", onclick: stop }, "Stop")];
  if (p.status === "stopping") return [h("button", { class: cls, disabled: true }, "Stopping…")];
  return [h("button", { class: cls + " primary", onclick: start }, "Start")];
}
function activityRow(a) {
  const target = a.ref ? a.ref.proc ? () => go("terminals", { termSel: a.ref.proc })
    : a.ref.req ? () => go("requests", { reqSel: a.ref.req })
    : a.ref.file ? () => { go("code"); selectFile(a.ref.file); }
    : a.ref.commit ? () => { go("git"); selectCommit(a.ref.commit); } : null
    : a.kind === "user" ? () => go("users") : null;
  return h("div", { class: "feed-row" + (target ? " click" : "") + (UI.freshAct.has(a.id) ? " fresh" : ""), onclick: target },
    h("span", { class: "time" }, hms(a.t)),
    h("span", null, h("span", { class: "tag " + (a.level === "error" ? "error" : a.kind) }, KIND_LABEL[a.kind] || a.kind)),
    h("div", { class: "fmain" },
      h("div", { class: "ftitle " + a.level }, a.title),
      a.detail ? h("div", { class: "fdetail" }, a.detail) : null));
}
function diffView(text) {
  const lines = String(text || "").split(/\r?\n/);
  const shown = lines.slice(0, 8000);
  return [
    ...shown.map((l) => {
      let c = "dl";
      if (/^(diff --git|index |commit |Author:|Date:|new file mode|deleted file mode)/.test(l)) c += " meta";
      else if (l.startsWith("+++") || l.startsWith("---")) c += " meta";
      else if (l.startsWith("@@")) c += " hunk";
      else if (l.startsWith("+")) c += " add";
      else if (l.startsWith("-")) c += " del";
      return h("div", { class: c }, l || " ");
    }),
    lines.length > shown.length ? h("div", { class: "dl meta" }, `… ${lines.length - shown.length} more lines`) : null,
  ];
}

// ------------------------------------------------------------------ views
const VIEWS = {};

// ---------- Overview
VIEWS.overview = {
  title: "Overview",
  mount(c) {
    const chips = ["all", "request", "user", "code", "process", "git", "error"].map((k) =>
      h("button", { class: "chip" + (UI.feedFilter === k ? " on" : ""), "data-k": k, onclick: () => { UI.feedFilter = k; document.querySelectorAll("#feed-chips .chip").forEach((x) => x.classList.toggle("on", x.dataset.k === k)); VIEWS.overview.update(); } },
        k === "all" ? "Everything" : k === "process" ? "Terminals" : KIND_LABEL[k] + (k === "error" ? "s" : "")));
    c.append(
      h("div", { class: "grid g4", id: "ov-status" }),
      card("System health", "from the latest automatic report (every 15 min)", h("button", { class: "btn sm", onclick: () => go("reports") }, "Open reports"), h("div", { class: "health-grid", id: "ov-health" })),
      h("div", { class: "grid g6 mt", id: "ov-stats" }),
      h("div", { class: "grid g2 mt" },
        card("Live activity", "everything happening, newest first", h("div", { class: "chips", id: "feed-chips" }, chips), h("div", { class: "feed", id: "ov-feed" })),
        h("div", { class: "grid" },
          card("Terminals", null, h("button", { class: "btn sm", onclick: () => go("terminals") }, "Open"), h("div", { id: "ov-procs" })),
          card("API traffic", "requests per 10 s, last 5 min", null, h("div", { class: "sparkline", id: "ov-spark" })),
          card("Latest errors", null, h("button", { class: "btn sm", onclick: () => go("errors") }, "All errors"), h("div", { id: "ov-errors" })))));
  },
  update() {
    const b = S.health.backend || {}, f = S.health.frontend || {};
    const st = S.db.stats || {};
    const statusCard = (label, dot, value, hint) => h("div", { class: "card status-card" },
      h("div", { class: "label" }, h("span", { class: "dot " + dot }), label), h("div", { class: "value" }, value), h("div", { class: "hint" }, hint));
    fill($("ov-status"),
      statusCard("Backend API · :4000", healthDot(b), b.up ? "Online" : "Offline", b.up ? `Health check ${b.ms} ms` : b.error || "Start it in Terminals"),
      statusCard("Frontend · :5175", healthDot(f), f.up ? "Online" : "Offline", f.up ? "Vite dev server responding" : f.error || "Start it in Terminals"),
      statusCard("Database", S.db.ok ? "ok" : S.db.updatedAt ? "err" : "", S.db.ok ? `${st.members ?? "–"} members` : "Offline",
        S.db.ok ? `Updated ${ago(S.db.updatedAt)}` : (S.db.error || "Connecting…").split("\n")[0]),
      statusCard("Git", S.git.files.length ? "warn" : "ok", S.git.branch || "…",
        `${S.git.files.length} uncommitted · ${S.git.commits[0] ? "last commit " + ago(S.git.commits[0].t) : ""}`));

    const sys = REP.cache.system;
    fill($("ov-health"), [
      h("div", { class: "health-item", onclick: () => { go("reports"); repSelect("system"); } }, repStatusDot(sys && sys.status), h("div", null, h("div", { class: "hi-t" }, sys && sys.score != null ? `Score ${sys.score}/100` : "Overall"), h("div", { class: "hi-s" }, sys ? `${sys.status} · ${ago(sys.generatedAt)}` : "first report in ~30 s"))),
      ...["backend", "frontend", "database", "code", "git", "errors", "runtime"].map((id) => {
        const c = REP.cache[id];
        const meta = (REP.list.find((x) => x.id === id) || { title: id });
        return h("div", { class: "health-item", onclick: () => { go("reports"); repSelect(id); } }, repStatusDot(c && c.status), h("div", null, h("div", { class: "hi-t" }, meta.title), h("div", { class: "hi-s" }, c ? c.status : "pending")));
      }),
    ]);
    const now = Date.now();
    const recent = S.requests.filter((r) => now - r.t < 300000);
    const avg = recent.length ? Math.round(recent.reduce((s, r) => s + r.ms, 0) / recent.length) : 0;
    const err5 = S.requests.filter((r) => r.s >= 500).length;
    const stat = (num, lbl, cls) => h("div", { class: "card stat" }, h("div", { class: "num " + (cls || "") }, num), h("div", { class: "lbl" }, lbl));
    fill($("ov-stats"),
      stat(recent.length, "API requests (5 min)"),
      stat(recent.length ? `${avg} ms` : "–", "Avg response (5 min)", avg > 800 ? "slow" : ""),
      stat(err5, "Server errors (5xx)", err5 ? "s5" : ""),
      stat(st.membersToday ?? "–", "New members today"),
      stat(st.reportsToday ?? "–", "Reports today"),
      stat(S.files.length, "Files changed (session)"));

    const list = S.activity.filter((a) => UI.feedFilter === "all" || (UI.feedFilter === "error" ? a.level === "error" : UI.feedFilter === "code" ? (a.kind === "code" || a.kind === "frontend") : a.kind === UI.feedFilter));
    fill($("ov-feed"), list.length ? list.slice(-250).reverse().map(activityRow) : h("div", { class: "empty" }, "No activity yet. Start the backend and frontend from Terminals."));

    fill($("ov-procs"), [...S.procs.values()].filter((p) => !["build"].includes(p.id) || p.status !== "stopped").slice(0, 8).map((p) =>
      h("div", { class: "list-item", onclick: () => go("terminals", { termSel: p.id }) },
        procDot(p),
        h("div", { class: "li-main" }, h("div", { class: "li-title" }, p.name), h("div", { class: "li-sub" }, p.status === "running" ? `running · ${dur(Date.now() - p.startedAt)}` : p.status + (p.exitCode != null ? ` (exit ${p.exitCode})` : ""))),
        h("div", { class: "li-actions" }, procButtons(p)))));

    const buckets = Array.from({ length: 30 }, () => ({ n: 0, e: 0 }));
    for (const r of recent) {
      const i = 29 - Math.floor((now - r.t) / 10000);
      if (i >= 0 && i < 30) { buckets[i].n++; if (r.s >= 500) buckets[i].e++; }
    }
    const max = Math.max(1, ...buckets.map((x) => x.n));
    fill($("ov-spark"), buckets.map((x) => {
      const bar = h("div", { class: "bar" + (x.e ? " has-err" : ""), title: `${x.n} requests` });
      bar.style.height = `${Math.max(2, (x.n / max) * 100)}%`;
      if (!x.n) bar.style.opacity = ".2";
      return bar;
    }));

    const errs = errorList().slice(-6).reverse();
    fill($("ov-errors"), errs.length ? errs.map(activityRow) : h("div", { class: "empty" }, "No errors. 👍"));
  },
};

// ---------- Terminals
VIEWS.terminals = {
  title: "Terminals",
  fill: true,
  mount(c) {
    const msg = h("div", { class: "form-msg" });
    const name = h("input", { placeholder: "Name, e.g. E2E tests" });
    const cwd = h("select", null, ["backend", "frontend", "e2e-tests", "."].map((d) => h("option", { value: d }, d === "." ? "project root" : d)));
    const cmd = h("input", { placeholder: "Command, e.g. npm test" });
    const add = async () => {
      const r = await window.plu.addCustom({ name: name.value, cwd: cwd.value, cmd: cmd.value });
      if (!r.ok) { msg.textContent = r.error; return; }
      msg.textContent = ""; name.value = ""; cmd.value = "";
      UI.termSel = r.id; VIEWS.terminals.update(); rebuildTerminal();
    };
    cmd.addEventListener("keydown", (e) => { if (e.key === "Enter") add(); });

    const input = h("input", { id: "term-in", placeholder: "Type input for the selected terminal and press Enter (e.g. rs to restart nodemon)" });
    input.addEventListener("keydown", async (e) => {
      if (e.key !== "Enter" || UI.termSel === "all") return;
      await window.plu.sendInput(UI.termSel, input.value);
      input.value = "";
    });

    c.append(
      h("div", { class: "note" }, h("b", null, "Run your terminals here instead of in separate windows. "),
        "Everything they print, every API request and every error then shows up live in this app. ",
        "Close any terminal you already have open for the backend or frontend first, or the port will be busy (EADDRINUSE)."),
      h("div", { class: "split" },
        h("div", { class: "card" },
          h("div", { class: "card-h" }, "Processes", h("div", { class: "right" },
            h("button", { class: "btn sm primary", onclick: () => ["backend", "frontend"].forEach((id) => window.plu.startProc(id)) }, "Start backend + frontend"))),
          h("div", { class: "scroll", id: "term-list" }),
          h("div", { class: "add-form" },
            h("div", { class: "section-label" }, "Add your own terminal"),
            name, h("div", { class: "row" }, cwd), cmd,
            h("button", { class: "btn primary", onclick: add }, "Add terminal"), msg)),
        h("div", { class: "card" },
          h("div", { class: "card-h", id: "term-head" }),
          h("div", { class: "term", id: "term-out" }),
          h("div", { class: "term-input" }, input))));
    rebuildTerminal();
  },
  update() {
    const items = [
      h("div", { class: "list-item" + (UI.termSel === "all" ? " sel" : ""), onclick: () => { UI.termSel = "all"; VIEWS.terminals.update(); rebuildTerminal(); } },
        h("span", { class: "dot ok" }), h("div", { class: "li-main" }, h("div", { class: "li-title" }, "All terminals combined"), h("div", { class: "li-sub" }, "every output line, labelled by source"))),
      h("div", { class: "section-label" }, "Project processes"),
    ];
    for (const p of S.procs.values()) {
      items.push(h("div", { class: "list-item" + (UI.termSel === p.id ? " sel" : ""), onclick: () => { UI.termSel = p.id; VIEWS.terminals.update(); rebuildTerminal(); } },
        procDot(p),
        h("div", { class: "li-main" },
          h("div", { class: "li-title" }, p.name),
          h("div", { class: "li-sub", title: `${p.cwd} › ${p.cmd}` }, `${p.cwd} › ${p.cmd}`)),
        h("div", { class: "li-actions" }, procButtons(p),
          p.custom ? h("button", { class: "btn sm", title: "Remove", onclick: (e) => { e.stopPropagation(); window.plu.removeProc(p.id); } }, "✕") : null)));
    }
    fill($("term-list"), items);

    const p = S.procs.get(UI.termSel);
    const auto = h("button", { class: "btn sm" + (UI.autoScroll ? " primary" : ""), onclick: () => { UI.autoScroll = !UI.autoScroll; VIEWS.terminals.update(); } }, "Auto-scroll");
    const clear = h("button", { class: "btn sm", onclick: async () => {
      await window.plu.clearOutput(UI.termSel === "all" ? "*" : UI.termSel);
      if (UI.termSel === "all") S.procs.forEach((x) => (x.lines = [])); else if (p) p.lines = [];
      rebuildTerminal();
    } }, "Clear");
    const openBtn = p && p.id === "frontend" ? h("button", { class: "btn sm", onclick: () => window.plu.openUrl("http://localhost:5175/") }, "Open in browser")
      : p && p.id === "backend" ? h("button", { class: "btn sm", onclick: () => window.plu.openUrl("http://localhost:4000/api/health") }, "Open health check") : null;
    fill($("term-head"),
      p ? procDot(p) : h("span", { class: "dot ok" }),
      p ? p.name : "All terminals",
      h("span", { class: "sub" }, p ? (p.status === "running" ? `running · pid ${p.pid} · up ${dur(Date.now() - p.startedAt)}` : p.status + (p.exitCode != null ? ` · exit ${p.exitCode}` : "")) : `${[...S.procs.values()].filter((x) => x.status === "running").length} running`),
      h("div", { class: "right" }, openBtn, p ? procButtons(p) : null, clear, auto));
    const inp = $("term-in");
    if (inp) inp.disabled = !p || p.status !== "running";
  },
};

function termLine(procId, l, combined) {
  const row = h("div", { class: "tl" + (l.e ? " e" : l.s === "err" ? " err" : "") });
  row.append(h("span", { class: "ts" }, hms(l.t)));
  if (combined) {
    const p = S.procs.get(procId);
    const src = h("span", { class: "src" }, `[${p ? p.name : procId}]`);
    src.style.color = procColor(procId);
    row.append(src);
  }
  row.append(l.x);
  return row;
}
function rebuildTerminal() {
  const out = $("term-out");
  if (!out) return;
  let rows;
  if (UI.termSel === "all") {
    const all = [];
    for (const p of S.procs.values()) for (const l of p.lines) all.push([p.id, l]);
    all.sort((a, b) => a[1].t - b[1].t);
    rows = all.slice(-MAX_TERM_DOM).map(([id, l]) => termLine(id, l, true));
  } else {
    const p = S.procs.get(UI.termSel);
    rows = p ? p.lines.slice(-MAX_TERM_DOM).map((l) => termLine(p.id, l, false)) : [];
  }
  out.replaceChildren(...(rows.length ? rows : [h("div", { class: "tl" }, "No output yet. Press Start on a process to run it here.")]));
  out.scrollTop = out.scrollHeight;
}
function appendTerminal(events) {
  const out = $("term-out");
  if (!out) return;
  const rel = events.filter((ev) => UI.termSel === "all" || ev.id === UI.termSel);
  if (!rel.length) return;
  if (out.firstChild && out.childElementCount === 1 && out.firstChild.textContent.startsWith("No output")) out.replaceChildren();
  const frag = document.createDocumentFragment();
  for (const ev of rel) for (const l of ev.lines) frag.append(termLine(ev.id, l, UI.termSel === "all"));
  out.append(frag);
  while (out.childElementCount > MAX_TERM_DOM) out.firstChild.remove();
  if (UI.autoScroll) out.scrollTop = out.scrollHeight;
}

// ---------- API Requests
VIEWS.requests = {
  title: "API Requests",
  fill: true,
  mount(c) {
    const search = h("input", { class: "grow", placeholder: "Filter by path, e.g. /api/auth", value: UI.reqSearch });
    search.addEventListener("input", () => { UI.reqSearch = search.value; VIEWS.requests.update(); });
    const status = h("select", { onchange: (e) => { UI.reqStatus = e.target.value; VIEWS.requests.update(); } },
      [["all", "All statuses"], ["2", "2xx success"], ["3", "3xx redirect"], ["4", "4xx client error"], ["5", "5xx server error"]].map(([v, t]) => h("option", { value: v, selected: UI.reqStatus === v }, t)));
    const method = h("select", { onchange: (e) => { UI.reqMethod = e.target.value; VIEWS.requests.update(); } },
      ["all", "GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => h("option", { value: m, selected: UI.reqMethod === m }, m === "all" ? "All methods" : m)));
    c.append(
      h("div", { id: "req-note" }),
      h("div", { class: "toolbar" }, search, method, status, h("span", { class: "sub", id: "req-count" })),
      h("div", { class: "split wide-left" },
        h("div", { class: "card" }, h("div", { class: "table-wrap", id: "req-table" })),
        h("div", { class: "card" }, h("div", { class: "card-h" }, "Request details"), h("div", { class: "card-b scroll", id: "req-detail" }))));
  },
  update() {
    const backend = S.procs.get("backend");
    fill($("req-note"), !S.requests.length ? h("div", { class: "note" },
      h("b", null, "Requests are captured from the backend that this app runs. "),
      backend && backend.status === "running" ? "The backend is running. Use the website and requests will appear here."
        : "Open Terminals and start “Backend API”. If you already run the backend in another window, close it and start it here.") : null);
    const q = UI.reqSearch.toLowerCase();
    const list = S.requests.filter((r) =>
      (!q || r.u.toLowerCase().includes(q)) &&
      (UI.reqStatus === "all" || String(r.s)[0] === UI.reqStatus) &&
      (UI.reqMethod === "all" || r.m === UI.reqMethod));
    $("req-count").textContent = `${list.length} of ${S.requests.length} requests`;
    const rows = list.slice(-600).reverse().map((r) => h("tr", { class: "click" + (UI.reqSel === r.id ? " sel" : ""), onclick: () => { UI.reqSel = r.id; VIEWS.requests.update(); } },
      h("td", { class: "mono" }, hms(r.t)),
      h("td", null, h("span", { class: "method m-" + r.m }, r.m)),
      h("td", { class: "mono", title: r.u }, r.u),
      h("td", { class: "mono s" + String(r.s)[0] }, r.s),
      h("td", { class: "mono" + (r.ms > 800 ? " slow" : "") }, `${r.ms} ms`)));
    fill($("req-table"), h("table", null,
      h("thead", null, h("tr", null, ["Time", "Method", "Path", "Status", "Duration"].map((t) => h("th", null, t)))),
      h("tbody", null, rows.length ? rows : h("tr", null, h("td", { colspan: 5, class: "empty" }, "No requests match.")))));
    const r = S.requests.find((x) => x.id === UI.reqSel);
    fill($("req-detail"), r ? h("div", { class: "kv" },
      h("div", { class: "k" }, "Time"), h("div", { class: "v" }, new Date(r.t).toLocaleString()),
      h("div", { class: "k" }, "Method"), h("div", { class: "v" }, r.m),
      h("div", { class: "k" }, "Path"), h("div", { class: "v" }, r.u),
      h("div", { class: "k" }, "Status"), h("div", { class: "v s" + String(r.s)[0] }, r.s),
      h("div", { class: "k" }, "Duration"), h("div", { class: "v" }, `${r.ms} ms`),
      h("div", { class: "k" }, "Response size"), h("div", { class: "v" }, r.len != null ? `${r.len} bytes` : "unknown"),
      h("div", { class: "k" }, "Client IP"), h("div", { class: "v" }, r.ip || "–"),
      h("div", { class: "k" }, "User agent"), h("div", { class: "v" }, r.ua || "–"),
    ) : h("div", { class: "empty" }, "Click a request to see its details."));
  },
};

// ---------- User Activity
VIEWS.users = {
  title: "User Activity",
  fill: true,
  mount(c) {
    const chips = [["all", "Everything"], ["Member", "New members"], ["Report", "Reports"], ["Points", "Points"], ["Audit", "Audit log"]].map(([k, t]) =>
      h("button", { class: "chip" + (UI.userFilter === k ? " on" : ""), "data-k": k, onclick: () => { UI.userFilter = k; c.querySelectorAll(".chip").forEach((x) => x.classList.toggle("on", x.dataset.k === k)); VIEWS.users.update(); } }, t));
    c.append(
      h("div", { id: "u-note" }),
      h("div", { class: "grid g6", id: "u-stats" }),
      h("div", { class: "toolbar mt" }, h("div", { class: "chips" }, chips), h("span", { class: "grow" }), h("span", { class: "sub", id: "u-upd" }),
        h("button", { class: "btn sm", onclick: () => window.plu.refreshDb() }, "Refresh now")),
      h("div", { class: "card table-wrap", id: "u-table" }));
  },
  update() {
    const st = S.db.stats || {};
    fill($("u-note"), !S.db.ok ? h("div", { class: "note" }, h("b", null, "Can't read the database. "),
      "The app connects with DATABASE_URL from backend/.env. Make sure PostgreSQL is running. Details: ", (S.db.error || "connecting…").split("\n")[0]) : null);
    const stat = (n, l) => h("div", { class: "card stat" }, h("div", { class: "num" }, n ?? "–"), h("div", { class: "lbl" }, l));
    fill($("u-stats"), stat(st.members, "Members total"), stat(st.membersToday, "New members today"), stat(st.reports, "Reports total"),
      stat(st.reportsToday, "Reports today"), stat(st.auditToday, "Audit events today"), stat(st.pointsToday, "Points awarded today"));
    $("u-upd").textContent = S.db.updatedAt ? `Live · updated ${ago(S.db.updatedAt)}` : "";
    const list = (S.db.feed || []).filter((f) => UI.userFilter === "all" || f.kind === UI.userFilter);
    const kindTag = { Member: "user", Report: "error", Points: "git", Audit: "request" };
    fill($("u-table"), h("table", null,
      h("thead", null, h("tr", null, ["When", "Type", "What happened", "PC / code", "Details"].map((t) => h("th", null, t)))),
      h("tbody", null, list.length ? list.map((f) => h("tr", null,
        h("td", { class: "mono", title: new Date(f.t).toLocaleString() }, stamp(f.t)),
        h("td", null, h("span", { class: "tag " + (kindTag[f.kind] || "") }, f.kind)),
        h("td", { title: f.title }, f.title),
        h("td", { class: "mono" }, f.who || "–"),
        h("td", { title: f.detail || "" }, f.detail || ""))) : h("tr", null, h("td", { colspan: 5, class: "empty" }, "No user activity yet.")))));
  },
};

// ---------- Code Changes
let diffReq = 0;
async function loadDiff(file) {
  const my = ++diffReq;
  const r = await window.plu.fileDiff(file);
  if (my !== diffReq || UI.view !== "code") return;
  fill($("diff-out"), r.kind === "diff" ? diffView(r.text) : h("div", { class: "empty" }, r.text));
}
function selectFile(file) {
  UI.codeSel = file;
  if (UI.view !== "code") return;
  VIEWS.code.update();
  fill($("diff-out"), h("div", { class: "empty" }, "Loading…"));
  loadDiff(file);
}
VIEWS.code = {
  title: "Code Changes",
  fill: true,
  mount(c) {
    c.append(h("div", { class: "split" },
      h("div", { class: "card" }, h("div", { class: "scroll", id: "code-list" })),
      h("div", { class: "card" }, h("div", { class: "card-h", id: "code-head" }), h("div", { class: "diff", id: "diff-out" }, h("div", { class: "empty" }, "Pick a file on the left to see exactly what changed.")))));
    if (UI.codeSel) selectFile(UI.codeSel);
  },
  update() {
    const live = [];
    const seen = new Set();
    for (const f of [...S.files].reverse()) {
      if (seen.has(f.file)) continue;
      seen.add(f.file);
      live.push(f);
    }
    const item = (file, kindCls, kindTxt, sub) => h("div", { class: "list-item" + (UI.codeSel === file ? " sel" : ""), onclick: () => selectFile(file) },
      h("span", { class: "kind k-" + kindCls }, kindTxt),
      h("div", { class: "li-main" }, h("div", { class: "li-title", title: file }, file.split("/").pop()), h("div", { class: "li-sub", title: file }, sub)));
    fill($("code-list"),
      h("div", { class: "section-label" }, `Changed while the app is open (${live.length})`),
      live.length ? live.slice(0, 150).map((f) => item(f.file, f.kind, f.kind[0].toUpperCase(), `${ago(f.t)} · ${f.file}`))
        : h("div", { class: "empty" }, "Edits in backend/ and frontend/ show up here the moment a file is saved."),
      h("div", { class: "section-label" }, `Not yet committed in git (${S.git.files.length})`),
      S.git.files.map((f) => {
        const code = f.code.trim() === "??" ? "U" : f.code.trim()[0] || "M";
        return item(f.file.replace(/^.* -> /, ""), code, code, f.file);
      }));
    fill($("code-head"), UI.codeSel ? [UI.codeSel, h("div", { class: "right" },
      h("button", { class: "btn sm", onclick: () => loadDiff(UI.codeSel) }, "Reload"),
      h("button", { class: "btn sm", onclick: () => window.plu.openFile(UI.codeSel) }, "Open file"))] : "Changes");
  },
};

// ---------- Git
async function selectCommit(hash) {
  UI.gitSel = hash;
  if (UI.view !== "git") return;
  VIEWS.git.update();
  fill($("git-out"), h("div", { class: "empty" }, "Loading…"));
  const r = await window.plu.commitShow(hash);
  if (UI.gitSel === hash && UI.view === "git") fill($("git-out"), diffView(r.text));
}
VIEWS.git = {
  title: "Git",
  fill: true,
  mount(c) {
    c.append(h("div", { class: "split" },
      h("div", { class: "card" }, h("div", { class: "card-h", id: "git-head" }), h("div", { class: "scroll", id: "git-list" })),
      h("div", { class: "card" }, h("div", { class: "card-h" }, "Commit contents"), h("div", { class: "diff", id: "git-out" }, h("div", { class: "empty" }, "Pick a commit to see the full code changes.")))));
    if (UI.gitSel) selectCommit(UI.gitSel);
  },
  update() {
    const g = S.git;
    fill($("git-head"), "⑂ " + (g.branch || "…"), h("span", { class: "sub" },
      [g.ahead ? `${g.ahead} ahead` : "", g.behind ? `${g.behind} behind` : "", `${g.files.length} uncommitted`].filter(Boolean).join(" · ")));
    fill($("git-list"), g.commits.map((cm) => h("div", { class: "list-item" + (UI.gitSel === cm.hash ? " sel" : ""), onclick: () => selectCommit(cm.hash) },
      h("div", { class: "li-main" }, h("div", { class: "li-title", title: cm.subject }, cm.subject), h("div", { class: "li-sub" }, `${cm.short} · ${cm.author} · ${ago(cm.t)}`)))));
  },
};

// ---------- Errors
VIEWS.errors = {
  title: "Errors",
  fill: true,
  mount(c) {
    c.append(h("div", { class: "toolbar" }, h("span", { class: "sub" }, "Errors from every terminal, failed API requests (4xx/5xx) and services going down. Click one to jump to its source."),
      h("span", { class: "grow" })),
      h("div", { class: "card scroll", id: "err-list" }));
  },
  update() {
    const list = S.activity.filter((a) => a.level === "error" || (a.kind === "request" && a.level === "warn"));
    UI.errorsSeen = errorList().length;
    fill($("err-list"), list.length ? list.slice(-500).reverse().map(activityRow) : h("div", { class: "empty" }, "No errors so far."));
  },
};

// ---------- Live App (the running frontend, shown inside the monitor)
const FRONT = "http://localhost:5175";
const LIVE_PAGES = [
  ["/", "Home"], ["/register", "Register"], ["/dashboard", "Dashboard"], ["/members", "Members"],
  ["/corruption/report", "Report"], ["/corruption/track", "Track"], ["/corruption/wall", "Wall"],
  ["/officers", "Officers"], ["/notifications", "Notifications"], ["/admin", "Admin"],
  ["/admin/analytics", "Analytics"], ["/staff/dash", "Staff"], ["/settings", "Settings"],
];
UI.livePath = "/";
UI.liveDevice = "desktop";
UI.liveShownUp = null;
function liveLoad(pathname) {
  let p = String(pathname || "/").trim();
  if (p.startsWith(FRONT)) p = p.slice(FRONT.length) || "/";
  if (!p.startsWith("/")) p = "/" + p;
  UI.livePath = p;
  const url = $("live-url");
  if (url) url.value = FRONT + p;
  const stage = $("live-stage");
  if (!stage) return;
  if (!(S.health.frontend || {}).up) return renderLiveOffline();
  const loading = h("div", { class: "live-loading" }, h("div", { class: "spinner" }), "Loading the app… the first load can take a little while.");
  const frame = h("iframe", { src: FRONT + p, title: "PLU Mobi frontend", allow: "camera; microphone; geolocation; clipboard-write", onload: () => loading.remove() });
  stage.replaceChildren(frame, loading);
  UI.liveShownUp = true;
}
function renderLiveOffline() {
  const stage = $("live-stage");
  if (!stage) return;
  UI.liveShownUp = false;
  const f = S.procs.get("frontend"), b = S.procs.get("backend");
  const starting = !!(f && f.status === "running");
  UI.liveStarting = starting;
  stage.replaceChildren(h("div", { class: "live-offline" },
    h("div", { class: "big" }, starting ? "⏳" : "▣"),
    h("h3", null, starting ? "Frontend is starting…" : "The frontend is not running"),
    h("p", null, starting ? "The page appears here by itself as soon as Vite is ready."
      : "Start it and your live site appears right here. Every click you make shows up in the activity panel on the right."),
    starting ? null : h("button", { class: "btn primary", onclick: () => {
      window.plu.startProc("frontend");
      if (b && b.status !== "running" && !(S.health.backend || {}).up) window.plu.startProc("backend");
    } }, "Start frontend + backend")));
}
VIEWS.live = {
  title: "Live App",
  fill: true,
  mount(c) {
    const url = h("input", { id: "live-url", class: "url", value: FRONT + UI.livePath, title: "Type a page path and press Enter" });
    url.addEventListener("keydown", (e) => { if (e.key === "Enter") liveLoad(url.value); });
    const seg = h("div", { class: "seg" }, [["desktop", "Desktop"], ["tablet", "Tablet"], ["phone", "Phone"]].map(([k, t]) =>
      h("button", { class: UI.liveDevice === k ? "on" : "", "data-k": k, onclick: () => {
        UI.liveDevice = k;
        seg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.k === k));
        $("live-stage").className = "live-stage " + k;
      } }, t)));
    const pages = h("div", { class: "chips" }, LIVE_PAGES.map(([p, t]) => h("button", { class: "chip", onclick: () => liveLoad(p) }, t)));
    c.append(h("div", { class: "split wide-left live-split" },
      h("div", { class: "card" },
        h("div", { class: "live-bar" },
          h("span", { class: "dot", id: "live-dot" }),
          h("button", { class: "btn sm", title: "Home", onclick: () => liveLoad("/") }, "⌂"),
          h("button", { class: "btn sm", title: "Reload", onclick: () => liveLoad(UI.livePath) }, "↻"),
          url, seg,
          h("button", { class: "btn sm", onclick: () => window.plu.openUrl(FRONT + UI.livePath) }, "Open in browser")),
        h("div", { class: "live-bar" }, pages),
        h("div", { class: "live-stage " + UI.liveDevice, id: "live-stage" })),
      h("div", { class: "card" },
        h("div", { class: "card-h" }, "What the app is doing", h("span", { class: "sub" }, "live, as you click")),
        h("div", { class: "scroll", id: "live-feed" }))));
    UI.liveShownUp = null;
    if ((S.health.frontend || {}).up) liveLoad(UI.livePath); else renderLiveOffline();
  },
  update() {
    const up = !!(S.health.frontend || {}).up;
    const dot = $("live-dot");
    if (dot) dot.className = "dot " + (up ? "ok" : "err");
    if (up && UI.liveShownUp !== true) liveLoad(UI.livePath);
    else if (!up && UI.liveShownUp !== false) renderLiveOffline();
    else if (!up && UI.liveStarting !== !!((S.procs.get("frontend") || {}).status === "running")) renderLiveOffline();
    const list = S.activity.filter((a) => ["request", "frontend", "user", "error"].includes(a.kind) || a.level === "error");
    fill($("live-feed"), list.length ? list.slice(-150).reverse().map(activityRow)
      : h("div", { class: "empty" }, "Click around the app on the left. API calls, database changes and errors appear here."));
  },
};

// ---------- Reports
const REP = { list: [], cache: {}, current: null, sel: "system", busy: null, msg: "" };
async function repRefreshList() {
  const r = await window.plu.reportList();
  REP.list = r.components;
  REP.cache = r.cache;
}
function repStatusDot(st) { return h("span", { class: "dot " + (st === "healthy" ? "ok" : st === "warning" ? "warn" : st === "critical" ? "err" : "") }); }
async function repSelect(id, build) {
  REP.sel = id;
  REP.msg = "";
  REP.current = build ? null : await window.plu.reportGet(id);
  if (!REP.current || build) {
    REP.busy = id;
    VIEWS.reports.update();
    const res = await window.plu.reportBuild(id);
    REP.busy = null;
    if (res.ok) REP.current = res.report; else REP.msg = "Report failed: " + res.error;
    await repRefreshList();
  }
  if (UI.view === "reports") { VIEWS.reports.update(); renderReportDoc(); }
}
async function repExport(fmt) {
  if (!REP.current) return;
  REP.msg = fmt === "all" ? "Creating all formats…" : `Creating ${fmt.toUpperCase()}…`;
  VIEWS.reports.update();
  const r = await window.plu.reportExport(REP.current.id, fmt);
  REP.msg = !r.ok ? `Export failed: ${r.error}` : (r.files && r.files.length > 1 ? `Saved ${r.files.length} files in reports folder` : `Saved: ${r.file}`) + (r.errors && r.errors.length ? ` (failed: ${r.errors.join("; ")})` : "");
  VIEWS.reports.update();
}
function sectionNode(s) {
  switch (s.type) {
    case "heading": return h("h2", { class: "rp-part" }, s.title);
    case "kpis": return h("div", { class: "rp-kpis" }, s.items.map((k) => h("div", { class: "rp-kpi " + (k.tone || "") },
      h("div", { class: "kl" }, k.label), h("div", { class: "kv" }, String(k.value)), k.hint ? h("div", { class: "kh" }, k.hint) : null)));
    case "findings": return h("div", null, h("h3", null, s.title || "Findings"),
      s.items.length ? s.items.map((f) => h("div", { class: "rp-fd " + f.severity }, h("span", { class: "sev" }, f.severity),
        h("div", null, h("b", null, f.title), f.detail ? h("div", { class: "det" }, f.detail) : null, f.fix ? h("div", { class: "fix" }, "➜ " + f.fix) : null)))
        : h("p", { class: "muted" }, "No findings."));
    case "table": return h("div", null, h("h3", null, s.title),
      s.rows.length ? h("div", { class: "rp-tablewrap" }, h("table", { class: "rp-table" },
        h("thead", null, h("tr", null, s.columns.map((c) => h("th", null, c)))),
        h("tbody", null, s.rows.slice(0, 400).map((r) => h("tr", null, r.map((c) => h("td", { class: c === "NO" ? "s4" : c === "error" ? "s5" : "" }, String(c ?? "")))))))) : h("p", { class: "muted" }, s.empty || "No data."));
    case "bars": {
      const max = Math.max(1, ...s.items.map((i) => i.value));
      return h("div", null, h("h3", null, s.title), s.items.length ? h("div", { class: "rp-bars" }, s.items.map((i) => {
        const fillEl = h("span", { class: "bf" });
        fillEl.style.width = `${((i.value / max) * 100).toFixed(1)}%`;
        return h("div", { class: "br" }, h("span", { class: "bl", title: i.label }, i.label), h("span", { class: "bt" }, fillEl), h("span", { class: "bv" }, String(i.display ?? i.value)));
      })) : h("p", { class: "muted" }, "No data."));
    }
    case "text": return h("div", null, h("h3", null, s.title), h("p", null, s.body));
  }
  return null;
}
function renderReportDoc() {
  const out = $("rp-doc");
  if (!out) return;
  const r = REP.current;
  if (REP.busy === REP.sel) return fill(out, h("div", { class: "live-offline" }, h("div", { class: "spinner" }), h("p", null, "Collecting data and writing the report… the database part can take a minute.")));
  if (!r) return fill(out, h("div", { class: "empty" }, REP.msg || "Pick a component and press Generate."));
  out.replaceChildren(h("div", { class: "rp" },
    h("div", { class: "rp-head" },
      h("div", null, h("h1", null, r.title), h("div", { class: "rp-meta" }, `Generated ${new Date(r.generatedAt).toLocaleString()}`, " · ", h("span", { class: "rp-badge " + r.status }, r.status))),
      r.score != null ? h("div", { class: "rp-score " + r.status }, h("div", { class: "n" }, String(r.score)), h("div", { class: "l" }, "health score")) : null),
    h("div", { class: "rp-summary" }, r.summary),
    r.components ? h("div", { class: "rp-comps" }, r.components.map((c) => h("div", { class: "rp-comp click", onclick: () => repSelect(c.id) },
      repStatusDot(c.status), h("div", null, h("b", null, c.title.replace(" Report", "")), h("div", { class: "det" }, c.summary))))) : null,
    r.sections.map(sectionNode)));
  out.scrollTop = 0;
}
VIEWS.reports = {
  title: "Reports",
  fill: true,
  mount(c) {
    c.append(h("div", { class: "split rp-split" },
      h("div", { class: "card" },
        h("div", { class: "card-h" }, "Components", h("div", { class: "right" }, h("button", { class: "btn sm primary", onclick: () => repSelect("system", true) }, "Generate all"))),
        h("div", { class: "scroll", id: "rp-list" })),
      h("div", { class: "card" },
        h("div", { class: "card-h", id: "rp-toolbar" }),
        h("div", { class: "rp-doc scroll", id: "rp-doc" }))));
    repRefreshList().then(() => repSelect(REP.sel));
  },
  update() {
    fill($("rp-list"), REP.list.map((cp) => {
      const st = REP.cache[cp.id];
      return h("div", { class: "list-item" + (REP.sel === cp.id ? " sel" : ""), onclick: () => repSelect(cp.id) },
        h("span", { class: "rp-ico" }, cp.icon),
        h("div", { class: "li-main" }, h("div", { class: "li-title" }, cp.title),
          h("div", { class: "li-sub" }, REP.busy === cp.id ? "generating…" : st ? `${st.status}${st.score != null ? ` · ${st.score}/100` : ""} · ${ago(st.generatedAt)}` : "not generated yet")),
        st ? repStatusDot(st.status) : null);
    }));
    const r = REP.current;
    fill($("rp-toolbar"), r ? r.title : "Report", h("span", { class: "sub" }, REP.msg),
      h("div", { class: "right" },
        h("button", { class: "btn sm", disabled: !!REP.busy, onclick: () => repSelect(REP.sel, true) }, REP.busy ? "Working…" : "↻ Regenerate"),
        h("select", { disabled: !r || !!REP.busy, onchange: (e) => { REP.fmt = e.target.value; } },
          [["pdf", "PDF document"], ["docx", "Word document"], ["xlsx", "Excel workbook"], ["csv", "CSV findings register"], ["md", "Markdown"], ["html", "Web page (HTML)"], ["json", "JSON data"], ["all", "All formats"]]
            .map(([v, t]) => h("option", { value: v, selected: (REP.fmt || "pdf") === v }, t))),
        h("button", { class: "btn sm primary", disabled: !r || !!REP.busy, onclick: () => repExport(REP.fmt || "pdf") }, "Export")));
    if (REP.busy === REP.sel) renderReportDoc();
  },
};
