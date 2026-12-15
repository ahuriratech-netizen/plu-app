// PLU Monitor: formal document generator.
// Turns a report (from reports.js) into a structured, PLU-branded document and writes it
// as PDF, Word (.docx), Excel (.xlsx), CSV, Markdown, HTML and JSON.
//
// Document structure follows common international practice:
//  - Quality assessment against the ISO/IEC 25010 product quality model (8 characteristics)
//  - Report content items in the spirit of ISO/IEC/IEEE 15289 (identification, document control,
//    scope, method, results, findings register, recommendations, approval)
//  - Severity / priority scale P1–P3 with target resolution times
"use strict";
const fs = require("fs");
const path = require("path");

const BRAND = {
  org: "Patriotic League of Uganda",
  system: "PLU Mobi",
  yellow: "#FFD400", yellowDark: "#EBC300", red: "#E60012", ink: "#0B0B0B", paper: "#E9E4DA", gold: "#D4AF37",
  grey: "#565D6B", line: "#D5D7DC", soft: "#F7F7F8",
};
const LOGO_PATH = path.join(__dirname, "renderer", "assets", "plu-logo.png");
const logoBuffer = () => { try { return fs.readFileSync(LOGO_PATH); } catch { return null; } };

const SEVERITY = {
  critical: { label: "Critical", priority: "P1", due: "Immediately (within 24 hours)", color: "E60012" },
  warning: { label: "Medium", priority: "P2", due: "Within 7 days", color: "B98900" },
  info: { label: "Low", priority: "P3", due: "Next release / backlog", color: "1F6FEB" },
  ok: { label: "Pass", priority: "—", due: "—", color: "1A7F37" },
};
const STATUS_LABEL = { healthy: "Healthy", warning: "Needs attention", critical: "Critical" };

const ISO = [
  { id: "functional", name: "Functional suitability", desc: "The system provides the functions users need, correctly and completely." },
  { id: "performance", name: "Performance efficiency", desc: "Response times, resource use and capacity under the current load." },
  { id: "compatibility", name: "Compatibility", desc: "Parts of the system work together (frontend, API, database schema)." },
  { id: "usability", name: "Usability", desc: "Users can use the system effectively, including in their own language." },
  { id: "reliability", name: "Reliability", desc: "Availability, fault tolerance and recovery of services." },
  { id: "security", name: "Security", desc: "Access control, protection of data and of administrative functions." },
  { id: "maintainability", name: "Maintainability", desc: "How easily the code can be understood, changed and tested." },
  { id: "portability", name: "Portability", desc: "How easily the system can be built, deployed and moved between environments." },
];
function isoOf(f, comp) {
  const t = `${f.title} ${f.detail || ""}`;
  if (/auth|roleguard|security|secret|password|permission/i.test(t)) return "security";
  if (/not responding|crash|server errors|unreachable|offline|not running|errors in the last|\bdown\b|×/i.test(t)) return "reliability";
  if (/slow|cpu|memory|bundle|disk|large tables|database is getting large/i.test(t)) return "performance";
  if (/translation|language/i.test(t)) return "usability";
  if (/schema|out of sync|missing or unreadable|not mounted|tables are empty/i.test(t)) return "compatibility";
  if (/production build|rebuild|deploy/i.test(t)) return "portability";
  if (/backup|duplicate|todo|large source|debug scripts|fix|uncommitted|placeholder author|working tree|not pushed/i.test(t)) return "maintainability";
  if (comp === "code" || comp === "git") return "maintainability";
  if (comp === "runtime") return "performance";
  return "functional";
}

// ------------------------------------------------------------------ document model
function pad2(n) { return String(n).padStart(2, "0"); }
function buildModel(r, opts = {}) {
  const d = new Date(r.generatedAt || Date.now());
  const stamp = `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}`;
  const parts = r.parts || [r];
  const docId = `PLU-RPT-${(r.id || "x").toUpperCase()}-${stamp}`;

  let n = 0;
  const findings = [];
  for (const p of parts) {
    const fs_ = ((p.sections || []).find((s) => s.type === "findings") || {}).items || [];
    for (const f of fs_) {
      const sev = SEVERITY[f.severity] || SEVERITY.info;
      findings.push({
        id: `F-${String(++n).padStart(3, "0")}`, component: p.title.replace(/ Report$/, ""), componentId: p.id,
        iso: isoOf(f, p.id), severity: f.severity, sevLabel: sev.label, priority: sev.priority, due: sev.due,
        title: f.title.replace(/^\[[^\]]+\]\s*/, ""), detail: f.detail || "", fix: f.fix || "", state: f.severity === "ok" ? "Passed" : "Open",
      });
    }
  }
  const order = { critical: 0, warning: 1, info: 2, ok: 3 };
  findings.sort((a, b) => order[a.severity] - order[b.severity] || a.id.localeCompare(b.id));

  const quality = ISO.map((q) => {
    const fx = findings.filter((f) => f.iso === q.id);
    const c = fx.filter((f) => f.severity === "critical").length, w = fx.filter((f) => f.severity === "warning").length, i = fx.filter((f) => f.severity === "info").length;
    const score = Math.max(0, 100 - 40 * c - 15 * w - 3 * i);
    return { ...q, score, rating: score >= 85 ? "Good" : score >= 60 ? "Fair" : "Poor", critical: c, warning: w, info: i, evidence: fx.filter((f) => f.severity !== "ok").map((f) => `${f.id} ${f.title}`) };
  });
  const overallScore = r.score != null ? r.score : Math.round(quality.reduce((s, q) => s + q.score, 0) / quality.length);
  const open = findings.filter((f) => f.severity !== "ok");
  const counts = { critical: open.filter((f) => f.severity === "critical").length, warning: open.filter((f) => f.severity === "warning").length, info: open.filter((f) => f.severity === "info").length, passed: findings.length - open.length };

  return {
    docId, version: "1.0", classification: opts.classification || "Internal — Restricted",
    title: r.id === "system" ? "System Health & Quality Assessment Report" : `${r.title.replace(/ Report$/, "")} Assessment Report`,
    scopeTitle: r.id === "system" ? "Whole system (all components)" : r.title.replace(/ Report$/, ""),
    date: d, periodFrom: new Date(opts.periodFrom || d), periodTo: d,
    environment: opts.environment || "Development workstation", host: opts.host || "",
    preparedBy: "PLU Monitor — automated assessment", status: r.status, statusLabel: STATUS_LABEL[r.status] || r.status,
    score: overallScore, summary: r.summary, parts, findings, open, counts, quality,
    components: parts.map((p) => ({ id: p.id, title: p.title.replace(/ Report$/, ""), status: p.status, statusLabel: STATUS_LABEL[p.status] || p.status, summary: p.summary })),
  };
}

// ------------------------------------------------------------------ HTML (also used for PDF)
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function htmlSection(s) {
  switch (s.type) {
    case "kpis": return `<div class="kpis">${s.items.map((k) => `<div class="kpi ${esc(k.tone || "")}"><div class="kl">${esc(k.label)}</div><div class="kv">${esc(k.value)}</div>${k.hint ? `<div class="kh">${esc(k.hint)}</div>` : ""}</div>`).join("")}</div>`;
    case "table": return `<h4>${esc(s.title)}</h4>${s.rows.length ? `<table><thead><tr>${s.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${s.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p class="muted">${esc(s.empty || "No data.")}</p>`}`;
    case "bars": {
      const max = Math.max(1, ...s.items.map((i) => i.value));
      return `<h4>${esc(s.title)}</h4>${s.items.length ? `<div class="bars">${s.items.map((i) => `<div class="br"><span class="bl">${esc(i.label)}</span><span class="bt"><span class="bf" style="width:${((i.value / max) * 100).toFixed(1)}%"></span></span><span class="bv">${esc(i.display || i.value)}</span></div>`).join("")}</div>` : `<p class="muted">No data.</p>`}`;
    }
    case "text": return `<h4>${esc(s.title)}</h4><p>${esc(s.body)}</p>`;
  }
  return "";
}
function sevChip(sev) { const s = SEVERITY[sev] || SEVERITY.info; return `<span class="sev s-${esc(sev)}">${esc(s.priority === "—" ? s.label : `${s.priority} · ${s.label}`)}</span>`; }

function toHtml(m) {
  const logo = logoBuffer();
  const logoSrc = logo ? `data:image/png;base64,${logo.toString("base64")}` : "";
  const fmt = (d) => d.toLocaleString("en-GB", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const toc = [
    ["s1", "1. Executive summary"], ["s2", "2. Scope and methodology"], ["s3", "3. Quality assessment (ISO/IEC 25010)"],
    ["s4", "4. Component assessments"], ...m.parts.map((p, i) => [`c-${p.id}`, `   4.${i + 1} ${p.title.replace(/ Report$/, "")}`]),
    ["s5", "5. Findings register"], ["s6", "6. Recommendations and action plan"], ["s7", "7. Approval and sign-off"], ["s8", "Appendix A. Rating definitions"],
  ];
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(m.docId)} — ${esc(m.title)}</title><style>
@page{size:A4;margin:16mm 14mm 18mm}
*{box-sizing:border-box}
body{font:10.5pt/1.5 "Segoe UI",Calibri,Arial,sans-serif;color:${BRAND.ink};margin:0;background:#fff}
.page{max-width:900px;margin:0 auto;padding:28px 34px}
.cover{min-height:257mm;background:${BRAND.yellow};display:flex;flex-direction:column;padding:42px 46px;page-break-after:always;position:relative;overflow:hidden}
.cover .band{position:absolute;left:0;right:0;bottom:0;height:22mm;background:${BRAND.ink}}
.cover .band:before{content:"";position:absolute;left:0;right:0;top:-5mm;height:5mm;background:${BRAND.red}}
.cover img{width:150px;height:150px;border-radius:18px}
.cover .org{font-size:13pt;font-weight:700;letter-spacing:.12em;text-transform:uppercase;margin-top:26px}
.cover h1{font-size:30pt;line-height:1.1;margin:18px 0 8px;font-weight:800}
.cover .sub{font-size:14pt;font-weight:600}
.cover .meta{margin-top:auto;margin-bottom:34mm;display:grid;grid-template-columns:150px 1fr;gap:4px 14px;font-size:10.5pt}
.cover .meta b{font-weight:700}
.cover .cls{display:inline-block;background:${BRAND.ink};color:${BRAND.yellow};padding:4px 12px;border-radius:4px;font-weight:700;font-size:9.5pt;letter-spacing:.08em;text-transform:uppercase;margin-top:14px}
.runhead{display:flex;align-items:center;gap:10px;border-bottom:3px solid ${BRAND.yellow};padding-bottom:8px;margin-bottom:18px}
.runhead img{width:34px;height:34px;border-radius:6px}.runhead .t{font-weight:700}.runhead .d{margin-left:auto;color:${BRAND.grey};font-size:9pt}
h2{font-size:16pt;margin:30px 0 10px;padding:6px 0 6px 12px;border-left:6px solid ${BRAND.yellow};background:${BRAND.soft};page-break-after:avoid}
h3{font-size:13pt;margin:24px 0 8px;padding-bottom:4px;border-bottom:2px solid ${BRAND.red};page-break-after:avoid}
h4{font-size:10.5pt;margin:16px 0 6px;color:${BRAND.ink};page-break-after:avoid}
.newpage{page-break-before:always}
table{width:100%;border-collapse:collapse;font-size:9pt;margin:4px 0 10px}
th{background:${BRAND.ink};color:${BRAND.yellow};text-align:left;padding:5px 7px;font-weight:600}
td{padding:4px 7px;border-bottom:1px solid ${BRAND.line};vertical-align:top;word-break:break-word}
tr:nth-child(even) td{background:#FBFBFC} tr{page-break-inside:avoid}
table.ctl td:first-child{width:200px;font-weight:600;background:${BRAND.soft}}
.toc a{color:${BRAND.ink};text-decoration:none;display:block;padding:3px 0;border-bottom:1px dotted ${BRAND.line};white-space:pre}
.exec{display:grid;grid-template-columns:170px 1fr;gap:18px;align-items:center;border:2px solid ${BRAND.ink};border-radius:10px;padding:16px;margin:10px 0}
.score{border-radius:10px;text-align:center;padding:14px 6px}
.score .n{font-size:34pt;font-weight:800;line-height:1}.score .l{font-size:8.5pt;text-transform:uppercase;letter-spacing:.08em;margin-top:4px}
.st-healthy{background:#DAFBE1;color:#116329}.st-warning{background:#FFF4B8;color:#6B4E00}.st-critical{background:#FFE1E3;color:#A0000D}
.pill{display:inline-block;padding:2px 9px;border-radius:10px;font-weight:700;font-size:8.5pt;text-transform:uppercase}
.counts{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:10px 0}
.counts div{border:1px solid ${BRAND.line};border-radius:8px;padding:8px 10px;text-align:center}.counts b{display:block;font-size:18pt}
.c-crit b{color:${BRAND.red}}.c-warn b{color:#9A6700}.c-low b{color:#1F6FEB}.c-pass b{color:#1A7F37}
.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:8px 0 12px}
.kpi{border:1px solid ${BRAND.line};border-top:3px solid ${BRAND.yellow};border-radius:6px;padding:7px 10px;page-break-inside:avoid}
.kl{color:${BRAND.grey};font-size:8.5pt}.kv{font-size:13pt;font-weight:700}.kh{color:#7C8290;font-size:8pt}
.kpi.ok .kv{color:#1A7F37}.kpi.warn .kv{color:#9A6700}.kpi.bad .kv{color:${BRAND.red}}
.sev{display:inline-block;padding:1px 7px;border-radius:4px;font-size:8pt;font-weight:700;white-space:nowrap}
.s-critical{background:${BRAND.red};color:#fff}.s-warning{background:${BRAND.yellow};color:${BRAND.ink}}.s-info{background:#DDEBFF;color:#0B4FB3}.s-ok{background:#DAFBE1;color:#116329}
.fd{border:1px solid ${BRAND.line};border-left:5px solid ${BRAND.grey};border-radius:6px;padding:8px 12px;margin:7px 0;page-break-inside:avoid}
.fd.critical{border-left-color:${BRAND.red}}.fd.warning{border-left-color:${BRAND.yellow}}.fd.info{border-left-color:#1F6FEB}.fd.ok{border-left-color:#1A7F37}
.fd .h{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.fd .id{font-weight:700;color:${BRAND.grey}}.fd .det{color:${BRAND.grey};margin-top:3px}.fd .fix{margin-top:3px}.fd .fix b{color:${BRAND.red}}
.bars{display:flex;flex-direction:column;gap:3px}.br{display:grid;grid-template-columns:200px 1fr 70px;gap:8px;align-items:center;font-size:9pt}
.bl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bt{background:${BRAND.soft};border:1px solid ${BRAND.line};height:11px;border-radius:3px;overflow:hidden}.bf{display:block;height:100%;background:${BRAND.yellow};border-right:2px solid ${BRAND.ink}}.bv{text-align:right}
.rating{font-weight:700}.r-Good{color:#1A7F37}.r-Fair{color:#9A6700}.r-Poor{color:${BRAND.red}}
.qbar{height:8px;background:${BRAND.soft};border-radius:4px;overflow:hidden;min-width:90px}.qbar span{display:block;height:100%}
.sign{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:14px}.sign div{border:1px solid ${BRAND.line};border-radius:8px;padding:10px 12px;min-height:110px}
.sign .line{border-bottom:1px solid ${BRAND.ink};height:34px;margin:8px 0 4px}
.muted{color:#7C8290}.note{font-size:9pt;color:${BRAND.grey}}
.foot{margin-top:30px;border-top:3px solid ${BRAND.ink};padding-top:6px;font-size:8.5pt;color:${BRAND.grey};display:flex;justify-content:space-between}
@media screen{body{background:#ECECEC}.page,.cover{background-clip:padding-box;box-shadow:0 2px 12px rgba(0,0,0,.12);margin:18px auto;max-width:900px}.page{background:#fff}.cover{background:${BRAND.yellow}}}
@media print{.page{max-width:none;padding:0}.cover{margin:-16mm -14mm 0;min-height:297mm}}
</style></head><body>

<section class="cover">
  ${logoSrc ? `<img src="${logoSrc}" alt="PLU logo">` : ""}
  <div class="org">${esc(BRAND.org)}</div>
  <h1>${esc(m.title)}</h1>
  <div class="sub">${esc(BRAND.system)} · ${esc(m.scopeTitle)}</div>
  <div><span class="cls">${esc(m.classification)}</span></div>
  <div class="meta">
    <b>Document ID</b><span>${esc(m.docId)}</span>
    <b>Version</b><span>${esc(m.version)}</span>
    <b>Date of issue</b><span>${esc(fmt(m.date))}</span>
    <b>Overall rating</b><span>${esc(m.statusLabel)} — ${esc(m.score)}/100</span>
    <b>Prepared by</b><span>${esc(m.preparedBy)}</span>
  </div>
  <div class="band"></div>
</section>

<div class="page">
<div class="runhead">${logoSrc ? `<img src="${logoSrc}" alt="">` : ""}<span class="t">${esc(BRAND.system)} — ${esc(m.title)}</span><span class="d">${esc(m.docId)} · v${esc(m.version)}</span></div>

<h2>Document control</h2>
<table class="ctl"><tbody>
<tr><td>Document ID</td><td>${esc(m.docId)}</td></tr>
<tr><td>Title</td><td>${esc(m.title)}</td></tr>
<tr><td>Organisation</td><td>${esc(BRAND.org)}</td></tr>
<tr><td>System</td><td>${esc(BRAND.system)} (frontend web app, backend API, PostgreSQL database)</td></tr>
<tr><td>Scope</td><td>${esc(m.scopeTitle)}</td></tr>
<tr><td>Version / status</td><td>${esc(m.version)} — Issued (automatically generated)</td></tr>
<tr><td>Classification</td><td>${esc(m.classification)}</td></tr>
<tr><td>Assessment period</td><td>${esc(fmt(m.periodFrom))} to ${esc(fmt(m.periodTo))}</td></tr>
<tr><td>Environment</td><td>${esc(m.environment)}${m.host ? ` (${esc(m.host)})` : ""}</td></tr>
<tr><td>Prepared by</td><td>${esc(m.preparedBy)}</td></tr>
<tr><td>Reference standards</td><td>ISO/IEC 25010 (product quality model); ISO/IEC/IEEE 15289 (content of life-cycle information items)</td></tr>
</tbody></table>
<h4>Revision history</h4>
<table><thead><tr><th>Version</th><th>Date</th><th>Author</th><th>Description</th></tr></thead><tbody>
<tr><td>${esc(m.version)}</td><td>${esc(m.date.toLocaleDateString("en-GB"))}</td><td>PLU Monitor</td><td>Initial automated issue</td></tr></tbody></table>

<h2>Contents</h2>
<div class="toc">${toc.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join("")}</div>

<h2 id="s1" class="newpage">1. Executive summary</h2>
<div class="exec"><div class="score st-${esc(m.status)}"><div class="n">${esc(m.score)}</div><div class="l">Health score / 100</div></div>
<div><div><span class="pill st-${esc(m.status)}">${esc(m.statusLabel)}</span></div><p>${esc(m.summary)}</p>
<p class="note">The score combines the status of each component (Healthy = 100, Needs attention = 60, Critical = 15).</p></div></div>
<div class="counts"><div class="c-crit"><b>${m.counts.critical}</b>Critical (P1)</div><div class="c-warn"><b>${m.counts.warning}</b>Medium (P2)</div><div class="c-low"><b>${m.counts.info}</b>Low (P3)</div><div class="c-pass"><b>${m.counts.passed}</b>Checks passed</div></div>
<h4>Component status</h4>
<table><thead><tr><th>Component</th><th>Status</th><th>Summary</th></tr></thead><tbody>
${m.components.map((c) => `<tr><td><b>${esc(c.title)}</b></td><td><span class="pill st-${esc(c.status)}">${esc(c.statusLabel)}</span></td><td>${esc(c.summary)}</td></tr>`).join("")}</tbody></table>
${m.open.filter((f) => f.severity === "critical").length ? `<h4>Priority risks requiring immediate action</h4><ul>${m.open.filter((f) => f.severity === "critical").map((f) => `<li><b>${esc(f.id)}</b> ${esc(f.title)} <span class="muted">(${esc(f.component)})</span></li>`).join("")}</ul>` : ""}

<h2 id="s2">2. Scope and methodology</h2>
<p>This report assesses <b>${esc(m.scopeTitle)}</b> of ${esc(BRAND.system)}. Data was collected automatically by PLU Monitor from the following sources:</p>
<table><thead><tr><th>Source</th><th>What is measured</th></tr></thead><tbody>
<tr><td>Backend API traffic</td><td>Every HTTP request handled by the API while it runs under the monitor: method, path, status code and response time.</td></tr>
<tr><td>Backend source code</td><td>Endpoint inventory, route mounting and access-control middleware.</td></tr>
<tr><td>Frontend source and build</td><td>Routes, pages, components, translations, production bundle sizes.</td></tr>
<tr><td>PostgreSQL database</td><td>Table row counts, growth over 24 hours and 7 days, schema alignment, size, connections.</td></tr>
<tr><td>Git repository</td><td>Commit history, change volume, uncommitted work.</td></tr>
<tr><td>Process and machine telemetry</td><td>Service health checks, process crashes, CPU, memory and disk.</td></tr></tbody></table>
<p>Each observation is recorded as a <b>finding</b>, given a severity and priority (Appendix A) and mapped to one of the eight ISO/IEC 25010 product quality characteristics. Traffic and error figures cover only the period the monitor was running.</p>

<h2 id="s3" class="newpage">3. Quality assessment (ISO/IEC 25010)</h2>
<table><thead><tr><th>Characteristic</th><th>Definition</th><th>Score</th><th>Rating</th><th>Open findings</th></tr></thead><tbody>
${m.quality.map((q) => `<tr><td><b>${esc(q.name)}</b></td><td>${esc(q.desc)}</td><td><div class="qbar"><span style="width:${q.score}%;background:${q.score >= 85 ? "#1A7F37" : q.score >= 60 ? BRAND.yellow : BRAND.red}"></span></div>${q.score}/100</td><td class="rating r-${q.rating}">${q.rating}</td><td>${q.evidence.length ? esc(q.evidence.join("; ")) : '<span class="muted">None</span>'}</td></tr>`).join("")}
</tbody></table>

<h2 id="s4" class="newpage">4. Component assessments</h2>
${m.parts.map((p, i) => `
<h3 id="c-${esc(p.id)}">4.${i + 1} ${esc(p.title.replace(/ Report$/, ""))} <span class="pill st-${esc(p.status)}">${esc(STATUS_LABEL[p.status] || p.status)}</span></h3>
<p>${esc(p.summary)}</p>
${(p.sections || []).filter((s) => s.type !== "findings" && s.type !== "heading").map(htmlSection).join("")}
<h4>Findings for this component</h4>
${m.findings.filter((f) => f.componentId === p.id).map((f) => `<div class="fd ${esc(f.severity)}"><div class="h"><span class="id">${esc(f.id)}</span>${sevChip(f.severity)}<b>${esc(f.title)}</b></div>${f.detail ? `<div class="det">${esc(f.detail)}</div>` : ""}${f.fix ? `<div class="fix"><b>Recommendation:</b> ${esc(f.fix)}</div>` : ""}</div>`).join("") || '<p class="muted">No findings.</p>'}
`).join("")}

<h2 id="s5" class="newpage">5. Findings register</h2>
<table><thead><tr><th>ID</th><th>Component</th><th>ISO/IEC 25010</th><th>Severity</th><th>Finding</th><th>Status</th></tr></thead><tbody>
${m.findings.map((f) => `<tr><td><b>${esc(f.id)}</b></td><td>${esc(f.component)}</td><td>${esc((ISO.find((q) => q.id === f.iso) || {}).name)}</td><td>${sevChip(f.severity)}</td><td><b>${esc(f.title)}</b>${f.detail ? `<div class="muted">${esc(f.detail)}</div>` : ""}</td><td>${esc(f.state)}</td></tr>`).join("")}
</tbody></table>

<h2 id="s6">6. Recommendations and action plan</h2>
${m.open.length ? `<table><thead><tr><th>Priority</th><th>Ref.</th><th>Action</th><th>Component</th><th>Target</th><th>Owner</th></tr></thead><tbody>
${m.open.map((f) => `<tr><td>${sevChip(f.severity)}</td><td>${esc(f.id)}</td><td>${esc(f.fix || "Investigate and resolve: " + f.title)}</td><td>${esc(f.component)}</td><td>${esc(f.due)}</td><td>&nbsp;</td></tr>`).join("")}
</tbody></table>` : '<p>No open actions. All checks passed.</p>'}

<h2 id="s7">7. Approval and sign-off</h2>
<div class="sign">${["Prepared by", "Reviewed by", "Approved by"].map((r) => `<div><b>${r}</b><div class="line"></div><div class="note">Name and signature</div><div class="line"></div><div class="note">Date</div></div>`).join("")}</div>

<h2 id="s8" class="newpage">Appendix A. Rating definitions</h2>
<table><thead><tr><th>Severity</th><th>Priority</th><th>Meaning</th><th>Target resolution</th></tr></thead><tbody>
<tr><td>${sevChip("critical")}</td><td>P1</td><td>Service unavailable, data at risk or a security exposure. Blocks normal use.</td><td>${SEVERITY.critical.due}</td></tr>
<tr><td>${sevChip("warning")}</td><td>P2</td><td>Degrades quality, performance or maintainability; will cause problems if left.</td><td>${SEVERITY.warning.due}</td></tr>
<tr><td>${sevChip("info")}</td><td>P3</td><td>Improvement opportunity or housekeeping.</td><td>${SEVERITY.info.due}</td></tr>
<tr><td>${sevChip("ok")}</td><td>—</td><td>Check performed and passed.</td><td>—</td></tr></tbody></table>
<table><thead><tr><th>Status</th><th>Meaning</th></tr></thead><tbody>
<tr><td><span class="pill st-healthy">Healthy</span></td><td>No critical or medium findings.</td></tr>
<tr><td><span class="pill st-warning">Needs attention</span></td><td>At least one medium (P2) finding.</td></tr>
<tr><td><span class="pill st-critical">Critical</span></td><td>At least one critical (P1) finding.</td></tr>
<tr><td>ISO/IEC 25010 score</td><td>100 minus 40 per critical, 15 per medium and 3 per low finding. Good ≥ 85, Fair ≥ 60, Poor &lt; 60.</td></tr></tbody></table>

<div class="foot"><span>${esc(BRAND.org)} · ${esc(BRAND.system)}</span><span>${esc(m.docId)} · ${esc(m.classification)}</span></div>
</div></body></html>`;
}

// ------------------------------------------------------------------ Markdown
function toMarkdown(m) {
  const cell = (s) => String(s == null ? "" : s).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
  const table = (cols, rows) => `| ${cols.map(cell).join(" | ")} |\n|${cols.map(() => "---").join("|")}|\n${rows.map((r) => `| ${r.map(cell).join(" | ")} |`).join("\n")}\n`;
  let md = `# ${m.title}\n\n**${BRAND.org} — ${BRAND.system}**  \n**Document ID:** ${m.docId} · **Version:** ${m.version} · **Classification:** ${m.classification}  \n**Date:** ${m.date.toLocaleString("en-GB")} · **Overall:** ${m.statusLabel} (${m.score}/100)\n\n`;
  md += `## 1. Executive summary\n\n${m.summary}\n\n- Critical (P1): ${m.counts.critical}\n- Medium (P2): ${m.counts.warning}\n- Low (P3): ${m.counts.info}\n- Checks passed: ${m.counts.passed}\n\n`;
  md += table(["Component", "Status", "Summary"], m.components.map((c) => [c.title, c.statusLabel, c.summary])) + "\n";
  md += `## 2. Scope and methodology\n\nScope: ${m.scopeTitle}. Findings are rated P1–P3 and mapped to the ISO/IEC 25010 quality characteristics. Traffic and error figures cover the period the monitor was running.\n\n`;
  md += `## 3. Quality assessment (ISO/IEC 25010)\n\n` + table(["Characteristic", "Score", "Rating", "Open findings"], m.quality.map((q) => [q.name, `${q.score}/100`, q.rating, q.evidence.join("; ") || "None"])) + "\n";
  md += `## 4. Component assessments\n\n`;
  m.parts.forEach((p, i) => {
    md += `### 4.${i + 1} ${p.title.replace(/ Report$/, "")} — ${STATUS_LABEL[p.status] || p.status}\n\n${p.summary}\n\n`;
    for (const s of p.sections || []) {
      if (s.type === "kpis") md += s.items.map((k) => `- **${k.label}:** ${k.value}${k.hint ? ` (${k.hint})` : ""}`).join("\n") + "\n\n";
      else if (s.type === "table") md += `#### ${s.title}\n\n` + (s.rows.length ? table(s.columns, s.rows) : `_${s.empty || "No data."}_\n`) + "\n";
      else if (s.type === "bars") md += `#### ${s.title}\n\n` + (s.items.length ? table(["Item", "Value"], s.items.map((x) => [x.label, x.display || x.value])) : "_No data._\n") + "\n";
    }
  });
  md += `## 5. Findings register\n\n` + table(["ID", "Component", "ISO/IEC 25010", "Severity", "Finding", "Detail", "Status"], m.findings.map((f) => [f.id, f.component, (ISO.find((q) => q.id === f.iso) || {}).name, `${f.priority} ${f.sevLabel}`, f.title, f.detail, f.state])) + "\n";
  md += `## 6. Recommendations and action plan\n\n` + (m.open.length ? table(["Priority", "Ref.", "Action", "Component", "Target"], m.open.map((f) => [`${f.priority} ${f.sevLabel}`, f.id, f.fix || `Investigate: ${f.title}`, f.component, f.due])) : "No open actions.\n") + "\n";
  md += `## 7. Approval\n\n| Role | Name | Signature | Date |\n|---|---|---|---|\n| Prepared by | | | |\n| Reviewed by | | | |\n| Approved by | | | |\n`;
  return md;
}

// ------------------------------------------------------------------ CSV (findings register)
function toCsv(m) {
  const q = (s) => `"${String(s == null ? "" : s).replace(/"/g, '""')}"`;
  const head = ["Document ID", "Finding ID", "Component", "ISO/IEC 25010 characteristic", "Severity", "Priority", "Title", "Detail", "Recommendation", "Target resolution", "Status", "Report date"];
  const rows = m.findings.map((f) => [m.docId, f.id, f.component, (ISO.find((x) => x.id === f.iso) || {}).name, f.sevLabel, f.priority, f.title, f.detail, f.fix, f.due, f.state, m.date.toISOString()]);
  return "﻿" + [head, ...rows].map((r) => r.map(q).join(",")).join("\r\n") + "\r\n";
}

// ------------------------------------------------------------------ Word (.docx)
async function toDocx(m) {
  const D = require("docx");
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, ShadingType, ImageRun, AlignmentType, Header, Footer, PageNumber, TableOfContents, PageBreak, BorderStyle } = D;
  const Y = "FFD400", R = "E60012", K = "0B0B0B", G = "565D6B";
  const logo = logoBuffer();
  const txt = (t, o = {}) => new TextRun({ text: String(t == null ? "" : t), ...o });
  const para = (t, o = {}) => new Paragraph({ children: Array.isArray(t) ? t : [txt(t, o.run || {})], spacing: { after: 100 }, ...o.p });
  const cellBorders = { top: { style: BorderStyle.SINGLE, size: 2, color: "D5D7DC" }, bottom: { style: BorderStyle.SINGLE, size: 2, color: "D5D7DC" }, left: { style: BorderStyle.SINGLE, size: 2, color: "D5D7DC" }, right: { style: BorderStyle.SINGLE, size: 2, color: "D5D7DC" } };
  const tcell = (t, o = {}) => new TableCell({
    borders: cellBorders,
    shading: o.fill ? { type: ShadingType.CLEAR, color: "auto", fill: o.fill } : undefined,
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    children: [new Paragraph({ children: [txt(t, { bold: !!o.bold, color: o.color, size: o.size || 17 })] })],
  });
  const table = (cols, rows, widths) => new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: cols.map((c) => tcell(c, { fill: K, color: Y, bold: true })) }),
      ...rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c, i) => (c && typeof c === "object" && c.t !== undefined ? tcell(c.t, c) : tcell(c, { size: 17 }))) })),
    ],
    columnWidths: widths,
  });
  const sevCell = (sev) => { const s = SEVERITY[sev] || SEVERITY.info; return { t: s.priority === "—" ? s.label : `${s.priority} ${s.label}`, bold: true, color: sev === "warning" ? K : "FFFFFF", fill: sev === "critical" ? R : sev === "warning" ? Y : sev === "info" ? "1F6FEB" : "1A7F37" }; };
  const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [txt(t)] });
  const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [txt(t)] });
  const H3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [txt(t)] });

  const cover = [
    ...(logo ? [new Paragraph({ alignment: AlignmentType.LEFT, children: [new ImageRun({ type: "png", data: logo, transformation: { width: 130, height: 130 } })] })] : []),
    new Paragraph({ spacing: { before: 400 }, children: [txt(BRAND.org.toUpperCase(), { bold: true, size: 26, color: K, characterSpacing: 40 })] }),
    new Paragraph({ spacing: { before: 300, after: 120 }, children: [txt(m.title, { bold: true, size: 56, color: K })] }),
    new Paragraph({ children: [txt(`${BRAND.system} · ${m.scopeTitle}`, { size: 28, bold: true, color: K })] }),
    new Paragraph({ spacing: { before: 200 }, shading: { type: ShadingType.CLEAR, color: "auto", fill: K }, children: [txt(` ${m.classification.toUpperCase()} `, { bold: true, color: Y, size: 18 })] }),
    new Paragraph({ spacing: { before: 1600 }, children: [] }),
    table(["Item", "Value"], [["Document ID", m.docId], ["Version", m.version], ["Date of issue", m.date.toLocaleString("en-GB")], ["Overall rating", `${m.statusLabel} — ${m.score}/100`], ["Prepared by", m.preparedBy]], [3000, 6000]),
  ];

  const body = [
    H1("Document control"),
    table(["Field", "Value"], [["Document ID", m.docId], ["Title", m.title], ["Organisation", BRAND.org], ["System", `${BRAND.system} (frontend, backend API, PostgreSQL)`], ["Scope", m.scopeTitle], ["Version / status", `${m.version} — Issued (automated)`], ["Classification", m.classification], ["Assessment period", `${m.periodFrom.toLocaleString("en-GB")} to ${m.periodTo.toLocaleString("en-GB")}`], ["Environment", m.environment + (m.host ? ` (${m.host})` : "")], ["Reference standards", "ISO/IEC 25010; ISO/IEC/IEEE 15289"]], [3000, 6000]),
    H3("Revision history"),
    table(["Version", "Date", "Author", "Description"], [[m.version, m.date.toLocaleDateString("en-GB"), "PLU Monitor", "Initial automated issue"]]),
    new Paragraph({ children: [new PageBreak()] }),
    new TableOfContents("Contents", { hyperlink: true, headingStyleRange: "1-2" }),
    para("Right-click the contents and choose “Update field” if page numbers are missing.", { run: { italics: true, color: G, size: 16 } }),
    new Paragraph({ children: [new PageBreak()] }),

    H1("1. Executive summary"),
    new Paragraph({ shading: { type: ShadingType.CLEAR, color: "auto", fill: m.status === "healthy" ? "DAFBE1" : m.status === "warning" ? "FFF4B8" : "FFE1E3" }, spacing: { after: 120 }, children: [txt(`Overall: ${m.statusLabel} — health score ${m.score}/100`, { bold: true, size: 26 })] }),
    para(m.summary),
    table(["Critical (P1)", "Medium (P2)", "Low (P3)", "Checks passed"], [[{ t: m.counts.critical, bold: true, color: R, size: 28 }, { t: m.counts.warning, bold: true, color: "9A6700", size: 28 }, { t: m.counts.info, bold: true, color: "1F6FEB", size: 28 }, { t: m.counts.passed, bold: true, color: "1A7F37", size: 28 }]]),
    H3("Component status"),
    table(["Component", "Status", "Summary"], m.components.map((c) => [{ t: c.title, bold: true }, { t: c.statusLabel, bold: true, fill: c.status === "healthy" ? "DAFBE1" : c.status === "warning" ? "FFF4B8" : "FFE1E3" }, c.summary]), [2200, 1600, 5200]),

    H1("2. Scope and methodology"),
    para(`This report assesses ${m.scopeTitle} of ${BRAND.system}. Data was collected automatically by PLU Monitor from API traffic, source code, the frontend build, the PostgreSQL database, the Git repository and process and machine telemetry. Each observation is recorded as a finding, rated P1–P3 (Appendix A) and mapped to an ISO/IEC 25010 quality characteristic. Traffic and error figures cover only the period the monitor was running.`),

    H1("3. Quality assessment (ISO/IEC 25010)"),
    table(["Characteristic", "Definition", "Score", "Rating", "Open findings"], m.quality.map((q) => [{ t: q.name, bold: true }, q.desc, `${q.score}/100`, { t: q.rating, bold: true, color: q.rating === "Good" ? "1A7F37" : q.rating === "Fair" ? "9A6700" : R }, q.evidence.join("; ") || "None"]), [1800, 2800, 900, 900, 2600]),

    H1("4. Component assessments"),
  ];
  m.parts.forEach((p, i) => {
    body.push(H2(`4.${i + 1} ${p.title.replace(/ Report$/, "")} — ${STATUS_LABEL[p.status] || p.status}`), para(p.summary));
    for (const s of p.sections || []) {
      if (s.type === "kpis") body.push(table(["Measure", "Value", "Note"], s.items.map((k) => [{ t: k.label, bold: true }, { t: k.value, bold: true, color: k.tone === "bad" ? R : k.tone === "warn" ? "9A6700" : k.tone === "ok" ? "1A7F37" : K }, k.hint || ""]), [3000, 2500, 3500]));
      else if (s.type === "table") { body.push(H3(s.title)); body.push(s.rows.length ? table(s.columns, s.rows.slice(0, 300).map((r) => r.map((c) => String(c ?? "")))) : para(s.empty || "No data.", { run: { italics: true, color: G } })); }
      else if (s.type === "bars") { body.push(H3(s.title)); body.push(s.items.length ? table(["Item", "Value"], s.items.map((x) => [x.label, String(x.display || x.value)])) : para("No data.", { run: { italics: true, color: G } })); }
    }
    const pf = m.findings.filter((f) => f.componentId === p.id);
    body.push(H3("Findings for this component"));
    body.push(pf.length ? table(["ID", "Severity", "Finding", "Recommendation"], pf.map((f) => [{ t: f.id, bold: true }, sevCell(f.severity), `${f.title}${f.detail ? " — " + f.detail : ""}`, f.fix || "—"]), [800, 1300, 4300, 2600]) : para("No findings."));
  });
  body.push(
    H1("5. Findings register"),
    table(["ID", "Component", "ISO/IEC 25010", "Severity", "Finding", "Status"], m.findings.map((f) => [{ t: f.id, bold: true }, f.component, (ISO.find((q) => q.id === f.iso) || {}).name, sevCell(f.severity), `${f.title}${f.detail ? " — " + f.detail : ""}`, f.state]), [700, 1300, 1500, 1200, 3600, 700]),
    H1("6. Recommendations and action plan"),
    m.open.length ? table(["Priority", "Ref.", "Action", "Component", "Target", "Owner"], m.open.map((f) => [sevCell(f.severity), f.id, f.fix || `Investigate and resolve: ${f.title}`, f.component, f.due, ""]), [1200, 700, 3400, 1300, 1600, 800]) : para("No open actions. All checks passed."),
    H1("7. Approval and sign-off"),
    table(["Role", "Name", "Signature", "Date"], [["Prepared by", "", "", ""], ["Reviewed by", "", "", ""], ["Approved by", "", "", ""]].map((r) => r.map((c, i) => (i === 0 ? { t: c, bold: true } : { t: " \n " })))),
    H1("Appendix A. Rating definitions"),
    table(["Severity", "Priority", "Meaning", "Target resolution"], [
      [sevCell("critical"), "P1", "Service unavailable, data at risk or a security exposure.", SEVERITY.critical.due],
      [sevCell("warning"), "P2", "Degrades quality, performance or maintainability.", SEVERITY.warning.due],
      [sevCell("info"), "P3", "Improvement opportunity or housekeeping.", SEVERITY.info.due],
      [sevCell("ok"), "—", "Check performed and passed.", "—"]]),
    para("ISO/IEC 25010 score: 100 minus 40 per critical, 15 per medium and 3 per low finding. Good ≥ 85, Fair ≥ 60, Poor < 60.", { run: { size: 18, color: G } }),
  );

  const header = new Header({ children: [new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: Y, space: 4 } }, children: [
    ...(logo ? [new ImageRun({ type: "png", data: logo, transformation: { width: 22, height: 22 } })] : []),
    txt(`  ${BRAND.system} — ${m.title}`, { bold: true, size: 17 }), txt(`    ${m.docId} · v${m.version}`, { size: 15, color: G })] })] });
  const footer = new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, border: { top: { style: BorderStyle.SINGLE, size: 12, color: K, space: 4 } }, children: [
    txt(`${BRAND.org} · ${m.classification} · Page `, { size: 15, color: G }), new TextRun({ children: [PageNumber.CURRENT], size: 15, color: G }), txt(" of ", { size: 15, color: G }), new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 15, color: G })] })] });

  const doc = new Document({
    creator: "PLU Monitor", title: `${m.docId} — ${m.title}`, description: m.summary, subject: `${BRAND.system} assessment`, keywords: "PLU, ISO/IEC 25010, assessment",
    features: { updateFields: true },
    styles: {
      default: { document: { run: { font: "Calibri", size: 20, color: K } } },
      paragraphStyles: [
        { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { size: 32, bold: true, color: K }, paragraph: { spacing: { before: 360, after: 140 }, border: { left: { style: BorderStyle.SINGLE, size: 36, color: Y, space: 8 } }, keepNext: true } },
        { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { size: 26, bold: true, color: K }, paragraph: { spacing: { before: 280, after: 100 }, border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: R, space: 2 } }, keepNext: true } },
        { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true, run: { size: 21, bold: true, color: K }, paragraph: { spacing: { before: 200, after: 80 }, keepNext: true } },
      ],
    },
    sections: [
      { properties: { page: { margin: { top: 1000, bottom: 1000, left: 1000, right: 1000 } } }, children: cover },
      { properties: { page: { margin: { top: 1100, bottom: 1000, left: 1000, right: 1000 } } }, headers: { default: header }, footers: { default: footer }, children: body },
    ],
  });
  return Packer.toBuffer(doc);
}

// ------------------------------------------------------------------ Excel (.xlsx)
async function toXlsx(m) {
  const ExcelJS = require("exceljs");
  const wb = new ExcelJS.Workbook();
  wb.creator = "PLU Monitor"; wb.company = BRAND.org; wb.title = `${m.docId} — ${m.title}`; wb.created = m.date;
  const Y = "FFFFD400", K = "FF0B0B0B", R = "FFE60012";
  const used = new Set();
  const sheetName = (s) => {
    let n = String(s).replace(/[\[\]:*?/\\]/g, " ").slice(0, 31).trim() || "Sheet";
    let i = 2; while (used.has(n.toLowerCase())) n = `${n.slice(0, 28)} ${i++}`;
    used.add(n.toLowerCase()); return n;
  };
  const styleHeader = (row) => { row.eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: K } }; c.font = { bold: true, color: { argb: Y } }; c.alignment = { vertical: "middle", wrapText: true }; }); row.height = 20; };
  const sevFill = { critical: R, warning: Y, info: "FFDDEBFF", ok: "FFDAFBE1" };
  const addTable = (name, cols, rows, widths) => {
    const ws = wb.addWorksheet(sheetName(name), { views: [{ state: "frozen", ySplit: 1 }], properties: { tabColor: { argb: Y } } });
    ws.columns = cols.map((c, i) => ({ header: c, width: (widths && widths[i]) || Math.min(60, Math.max(12, String(c).length + 4)) }));
    styleHeader(ws.getRow(1));
    for (const r of rows) { const row = ws.addRow(r.map((c) => (typeof c === "number" ? c : c == null ? "" : /^-?\d+(\.\d+)?$/.test(String(c)) && String(c).length < 15 ? Number(c) : String(c)))); row.alignment = { vertical: "top", wrapText: true }; }
    if (rows.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
    if (!widths) ws.columns.forEach((col, i) => { let w = String(cols[i]).length; for (const r of rows.slice(0, 200)) w = Math.max(w, String(r[i] ?? "").length); col.width = Math.min(70, Math.max(10, w + 2)); });
    return ws;
  };

  // Summary sheet
  const ws = wb.addWorksheet(sheetName("Summary"), { properties: { tabColor: { argb: K } }, views: [{ showGridLines: false }] });
  ws.columns = [{ width: 4 }, { width: 30 }, { width: 70 }];
  const logo = logoBuffer();
  if (logo) ws.addImage(wb.addImage({ buffer: logo, extension: "png" }), { tl: { col: 1, row: 0.2 }, ext: { width: 90, height: 90 } });
  ws.getRow(1).height = 24; ws.getRow(2).height = 24; ws.getRow(3).height = 24; ws.getRow(4).height = 10;
  ws.mergeCells("C1:C1"); ws.getCell("C1").value = BRAND.org.toUpperCase(); ws.getCell("C1").font = { bold: true, size: 12 };
  ws.getCell("C2").value = m.title; ws.getCell("C2").font = { bold: true, size: 16 };
  ws.getCell("C3").value = `${BRAND.system} · ${m.scopeTitle}`; ws.getCell("C3").font = { size: 11, color: { argb: "FF565D6B" } };
  for (let r = 1; r <= 3; r++) for (const c of ["A", "B", "C"]) ws.getCell(`${c}${r}`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: Y } };
  for (const c of ["A", "B", "C"]) ws.getCell(`${c}4`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: R } };
  const kv = [["Document ID", m.docId], ["Version", m.version], ["Date of issue", m.date.toLocaleString("en-GB")], ["Classification", m.classification], ["Scope", m.scopeTitle],
    ["Overall status", m.statusLabel], ["Health score", `${m.score}/100`], ["Critical (P1)", m.counts.critical], ["Medium (P2)", m.counts.warning], ["Low (P3)", m.counts.info], ["Checks passed", m.counts.passed],
    ["Summary", m.summary], ["Reference standards", "ISO/IEC 25010; ISO/IEC/IEEE 15289"], ["Prepared by", m.preparedBy]];
  let rowNo = 6;
  for (const [k, v] of kv) { ws.getCell(`B${rowNo}`).value = k; ws.getCell(`B${rowNo}`).font = { bold: true }; ws.getCell(`C${rowNo}`).value = v; ws.getCell(`C${rowNo}`).alignment = { wrapText: true, vertical: "top" }; rowNo++; }
  rowNo++;
  ws.getCell(`B${rowNo}`).value = "Component"; ws.getCell(`C${rowNo}`).value = "Status — summary"; styleHeader(ws.getRow(rowNo)); ws.getCell(`A${rowNo}`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFFFF" } };
  for (const c of m.components) {
    rowNo++;
    ws.getCell(`B${rowNo}`).value = c.title; ws.getCell(`B${rowNo}`).font = { bold: true };
    ws.getCell(`C${rowNo}`).value = `${c.statusLabel} — ${c.summary}`; ws.getCell(`C${rowNo}`).alignment = { wrapText: true, vertical: "top" };
    ws.getCell(`A${rowNo}`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: c.status === "healthy" ? "FF1A7F37" : c.status === "warning" ? Y : R } };
  }

  // Findings register
  const fr = addTable("Findings Register", ["ID", "Component", "ISO/IEC 25010", "Severity", "Priority", "Title", "Detail", "Recommendation", "Target", "Status"],
    m.findings.map((f) => [f.id, f.component, (ISO.find((q) => q.id === f.iso) || {}).name, f.sevLabel, f.priority, f.title, f.detail, f.fix, f.due, f.state]),
    [8, 16, 22, 11, 9, 45, 55, 50, 24, 9]);
  fr.eachRow((row, i) => { if (i === 1) return; const f = m.findings[i - 2]; const c = row.getCell(4); c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: sevFill[f.severity] } }; c.font = { bold: true, color: { argb: f.severity === "critical" ? "FFFFFFFF" : "FF0B0B0B" } }; });
  addTable("ISO 25010", ["Characteristic", "Definition", "Score", "Rating", "Critical", "Medium", "Low", "Open findings"],
    m.quality.map((q) => [q.name, q.desc, q.score, q.rating, q.critical, q.warning, q.info, q.evidence.join("; ")]), [24, 50, 8, 9, 9, 9, 7, 70]);
  addTable("Action Plan", ["Priority", "Ref.", "Action", "Component", "Target", "Owner", "Done"],
    m.open.map((f) => [`${f.priority} ${f.sevLabel}`, f.id, f.fix || `Investigate and resolve: ${f.title}`, f.component, f.due, "", ""]), [14, 8, 70, 18, 26, 16, 8]);

  // every data table of every component
  for (const p of m.parts) {
    const short = p.title.replace(/ Report$/, "").replace(/ & .*/, "").split(" ")[0];
    const kp = (p.sections || []).find((s) => s.type === "kpis");
    if (kp) addTable(`${short} KPIs`, ["Measure", "Value", "Note"], kp.items.map((k) => [k.label, k.value, k.hint || ""]), [28, 30, 50]);
    for (const s of p.sections || []) {
      if (s.type === "table" && s.rows.length) addTable(`${short} ${s.title.replace(/\(.*?\)/g, "")}`, s.columns, s.rows);
      if (s.type === "bars" && s.items.length) addTable(`${short} ${s.title.replace(/\(.*?\)/g, "")}`, ["Item", "Value"], s.items.map((x) => [x.label, x.display || x.value]));
    }
  }
  return wb.xlsx.writeBuffer();
}

// ------------------------------------------------------------------ export
const FORMATS = {
  pdf: { ext: "pdf", label: "PDF document" },
  docx: { ext: "docx", label: "Word document" },
  xlsx: { ext: "xlsx", label: "Excel workbook" },
  csv: { ext: "csv", label: "CSV findings register" },
  md: { ext: "md", label: "Markdown" },
  html: { ext: "html", label: "Web page (HTML)" },
  json: { ext: "json", label: "JSON data" },
};

async function exportDocument(report, formats, outDir, { printPdf, opts }) {
  const m = buildModel(report, opts);
  fs.mkdirSync(outDir, { recursive: true });
  const base = path.join(outDir, m.docId);
  const files = [];
  const errors = [];
  const html = toHtml(m);
  for (const f of formats) {
    if (!FORMATS[f]) continue;
    const file = `${base}.${FORMATS[f].ext}`;
    try {
    if (f === "html") fs.writeFileSync(file, html);
    else if (f === "md") fs.writeFileSync(file, toMarkdown(m));
    else if (f === "csv") fs.writeFileSync(file, toCsv(m));
    else if (f === "json") fs.writeFileSync(file, JSON.stringify({ document: { ...m, parts: undefined }, report }, null, 2));
    else if (f === "docx") fs.writeFileSync(file, await toDocx(m));
    else if (f === "xlsx") fs.writeFileSync(file, Buffer.from(await toXlsx(m)));
    else if (f === "pdf") {
      const tmp = `${base}.print.html`;
      fs.writeFileSync(tmp, html);
      try { fs.writeFileSync(file, await printPdf(tmp, m)); } finally { try { fs.unlinkSync(tmp); } catch {} }
    }
    files.push(file);
    } catch (e) { errors.push(`${FORMATS[f].label}: ${e.message || e}`); }
  }
  if (!files.length && errors.length) throw new Error(errors.join("; "));
  return { docId: m.docId, files, errors };
}

module.exports = { FORMATS, exportDocument, buildModel, BRAND };
