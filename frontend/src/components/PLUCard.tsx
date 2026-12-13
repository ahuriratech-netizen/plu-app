import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, ShieldCheck } from "lucide-react";
import { getUserRole } from "./RoleGuard";

/**
 * PLUCard — the single, reusable PLU member identity card.
 * Takes any member-like object and reads every field defensively, so it works
 * with the auth store member, /api/verify results and admin list rows alike.
 */

export const VERIFY_BASE_URL = "https://plu-app-ten.vercel.app/verify/";
export const NOT_PROVIDED = "Not provided";

type Variant = "compact" | "standard" | "hero";

const ROLE_STYLES: Record<string, { label: string; className: string }> = {
  SUPER_ADMIN: { label: "Super Admin", className: "bg-plu-gold text-black" },
  PARTY_ADMIN: { label: "Party Admin", className: "bg-plu-red text-white" },
  REVIEWER: { label: "Reviewer", className: "bg-blue-600 text-white" },
  MEMBER: { label: "Member", className: "bg-green-600 text-white" },
};

const STATUS_STYLES: Record<string, { label: string; className: string }> = {
  ACTIVE: { label: "Active", className: "bg-green-100 text-green-800 border-green-300" },
  PENDING: { label: "Pending", className: "bg-amber-100 text-amber-800 border-amber-300" },
  SUSPENDED: { label: "Suspended", className: "bg-red-100 text-red-800 border-red-300" },
};

const text = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null;

/** "+256772123456" -> "+256 772 *** 456". Never reveals the middle digits. */
export function maskPhone(raw: unknown): string | null {
  const s = text(raw);
  if (!s) return null;
  const digits = s.replace(/\D/g, "");
  if (digits.length < 7) return "***";
  const cc = s.trim().startsWith("+") && digits.length > 10 ? digits.slice(0, digits.length - 9) : "";
  const rest = cc ? digits.slice(cc.length) : digits;
  return (cc ? "+" + cc + " " : "") + rest.slice(0, 3) + " *** " + rest.slice(-3);
}

function formatDate(v: unknown): string | null {
  const s = text(v);
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Photo URL from photoUrl / photoPath; uploads are served beside the API origin. */
export function photoSrc(member: any): string | null {
  const direct = text(member?.photoUrl);
  if (direct) return direct;
  const path = text(member?.photoPath);
  if (!path) return null;
  if (/^(https?:|data:|blob:)/.test(path)) return path;
  const origin = String(import.meta.env.VITE_API_URL || "").replace(/\/api\/?$/, "");
  return origin + "/uploads/photos/" + path.replace(/^\/?(uploads\/)?(photos\/)?/, "");
}

/** Normalise any member-like object into the 12 card fields. */
export function readMember(member: any) {
  const m = member || {};
  const role = getUserRole(m);
  const pcNumber = text(m.pcNumber) || text(m.memberNumber);
  const name = text(m.name) || text(m.fullName) || [text(m.firstName), text(m.lastName)].filter(Boolean).join(" ") || null;
  const status = (text(m.status) || "").toUpperCase();
  return {
    name,
    pcNumber,
    photo: photoSrc(m),
    role: ROLE_STYLES[role] ? role : "MEMBER",
    status: STATUS_STYLES[status] ? status : status || null,
    region: text(m.region) || text(m.regionState),
    district: text(m.district) || text(m.location),
    subCounty: text(m.subCounty),
    village: [text(m.village), text(m.parish)].filter(Boolean).join(" / ") || null,
    phone: maskPhone(m.phone),
    joined: formatDate(m.createdAt ?? m.joinedAt ?? m.memberSince),
    expires: formatDate(m.expiresAt ?? m.expiryDate ?? m.cardExpiry),
    verifyUrl: pcNumber ? VERIFY_BASE_URL + encodeURIComponent(pcNumber) : null,
  };
}

function initials(name: string | null): string {
  if (!name) return "?";
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join("");
}

function Avatar({ name, photo, size }: { name: string | null; photo: string | null; size: string }) {
  const [failed, setFailed] = useState(false);
  const base = `${size} rounded-full ring-2 ring-plu-yellow shrink-0 print:ring-black`;
  if (photo && !failed) {
    return <img src={photo} alt={name ? `Photo of ${name}` : "Member photo"} onError={() => setFailed(true)} className={`${base} object-cover`} />;
  }
  return (
    <div role="img" aria-label={name ? `Initials of ${name}` : "No photo"} className={`${base} bg-plu-ink text-plu-yellow font-black flex items-center justify-center`}>
      {initials(name)}
    </div>
  );
}

function RoleBadge({ role }: { role: string }) {
  const r = ROLE_STYLES[role] ?? ROLE_STYLES.MEMBER!;
  return <span aria-label={`Role: ${r.label}`} className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider print:border print:border-black print:bg-white print:text-black ${r.className}`}>{r.label}</span>;
}

function StatusBadge({ status }: { status: string | null }) {
  const s = (status && STATUS_STYLES[status]) || { label: status ? status[0] + status.slice(1).toLowerCase() : NOT_PROVIDED, className: "bg-gray-100 text-gray-700 border-gray-300" };
  return <span aria-label={`Membership status: ${s.label}`} className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${s.className}`}>{s.label}</span>;
}

function CopyablePc({ pc, large }: { pc: string | null; large?: boolean }) {
  const [copied, setCopied] = useState(false);
  if (!pc) return <span className="font-mono text-sm opacity-70">{NOT_PROVIDED}</span>;
  async function copy() {
    try { await navigator.clipboard.writeText(pc!); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
  }
  return (
    <button type="button" onClick={copy} aria-label={copied ? `PC number ${pc} copied` : `Copy PC number ${pc}`}
      className={`inline-flex items-center gap-2 font-mono font-black tracking-wider rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-yellow ${large ? "text-2xl sm:text-3xl" : "text-base"}`}>
      {pc}
      <span className="print:hidden" aria-hidden="true">{copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4 opacity-60" />}</span>
    </button>
  );
}

function Fields({ d, dark }: { d: ReturnType<typeof readMember>; dark: boolean }) {
  const rows: [string, string | null][] = [
    ["Full name", d.name], ["Region", d.region], ["District", d.district], ["Sub-county", d.subCounty],
    ["Village / Parish", d.village], ["Phone", d.phone], ["Date joined", d.joined], ["Expires", d.expires],
  ];
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
      {rows.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className={`text-[10px] uppercase tracking-widest font-bold ${dark ? "text-white/60" : "text-gray-500"} print:text-gray-600`}>{k}</dt>
          <dd className={`text-sm font-semibold truncate ${v ? "" : "italic opacity-60"}`}>{v || NOT_PROVIDED}</dd>
        </div>
      ))}
    </dl>
  );
}

function Verification({ url, pc, dark }: { url: string | null; pc: string | null; dark: boolean }) {
  if (!url) return <p className="text-xs italic opacity-60">Verification: {NOT_PROVIDED}</p>;
  return (
    <div className="flex items-center gap-3" aria-label={`Verification QR code for ${pc}`}>
      <div className="bg-white p-1.5 rounded-lg shrink-0">
        <QRCodeSVG value={url} size={72} level="M" data-testid="plu-card-qr" data-url={url} />
      </div>
      <div className="min-w-0">
        <p className={`flex items-center gap-1 text-[10px] uppercase tracking-widest font-bold ${dark ? "text-plu-yellow" : "text-gray-600"} print:text-black`}>
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> Scan to verify
        </p>
        <a href={url} className="text-xs font-mono underline break-all focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-yellow rounded">
          {url.replace(/^https?:\/\//, "")}
        </a>
      </div>
    </div>
  );
}

export function PLUCard({ member, variant = "standard" }: { member: any; variant?: Variant }) {
  const d = readMember(member);
  const label = `PLU membership card for ${d.name || "unnamed member"}`;

  if (variant === "compact") {
    return (
      <article aria-label={label} data-variant="compact" className="flex items-center gap-3 p-3 max-h-[96px] bg-white border border-gray-200 rounded-xl print:border-black">
        <Avatar name={d.name} photo={d.photo} size="w-12 h-12 text-sm" />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-gray-900 truncate">{d.name || NOT_PROVIDED}</p>
          <p className="text-xs font-mono text-gray-600 truncate">{d.pcNumber || NOT_PROVIDED}</p>
          <p className="text-xs text-gray-500 truncate">{[d.district, d.region].filter(Boolean).join(", ") || NOT_PROVIDED}</p>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0"><RoleBadge role={d.role} /><StatusBadge status={d.status} /></div>
      </article>
    );
  }

  const dark = variant === "hero";
  return (
    <article aria-label={label} data-variant={variant}
      className={`relative overflow-hidden rounded-3xl p-5 sm:p-6 space-y-5 print:bg-white print:text-black print:shadow-none print:border print:border-black print:break-inside-avoid
        ${dark ? "bg-plu-ink text-white shadow-2xl border-t-4 border-plu-yellow" : "bg-white text-gray-900 border border-gray-200 shadow-sm"}`}>
      {dark && <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-plu-yellow via-plu-red to-plu-ink print:hidden" />}
      <header className="flex items-center justify-between gap-2">
        <p className={`text-[10px] font-black uppercase tracking-[0.25em] ${dark ? "text-plu-yellow" : "text-gray-700"} print:text-black`}>Patriotic League of Uganda</p>
        <div className="flex gap-1.5 flex-wrap justify-end"><RoleBadge role={d.role} /><StatusBadge status={d.status} /></div>
      </header>
      <div className="flex items-center gap-4">
        <Avatar name={d.name} photo={d.photo} size={dark ? "w-20 h-20 sm:w-24 sm:h-24 text-2xl" : "w-16 h-16 text-xl"} />
        <div className="min-w-0">
          <h2 className={`font-black truncate ${dark ? "text-xl sm:text-2xl" : "text-lg"}`}>{d.name || NOT_PROVIDED}</h2>
          <p className={`text-[10px] uppercase tracking-widest font-bold ${dark ? "text-white/60" : "text-gray-500"} print:text-gray-600`}>PC Number</p>
          <CopyablePc pc={d.pcNumber} large={dark} />
        </div>
      </div>
      <Fields d={d} dark={dark} />
      <Verification url={d.verifyUrl} pc={d.pcNumber} dark={dark} />
    </article>
  );
}

export default PLUCard;
