import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, RotateCw, ShieldCheck } from "lucide-react";
import { getUserRole } from "./RoleGuard";
import { PLU } from "../data/plu";

/**
 * PLUCard: the PLU membership identity card.
 * Standard ID-1 card proportions (85.6 x 54 mm), front and back, flips in 3D,
 * and prints both faces at true card size in PLU colours.
 * Reads every field defensively so it works with the signed-in member,
 * /api/verify results and admin list rows alike. Private details (phone,
 * national ID, emergency contact) appear only when the object carries them,
 * so the public verification view never shows empty private rows.
 */

export const VERIFY_BASE_URL = "https://plu-app-efn.pages.dev/verify/";
export const NOT_PROVIDED = "Not provided";

type Variant = "compact" | "standard" | "hero";

const ROLE_STYLES: Record<string, { label: string; className: string }> = {
  SUPER_ADMIN: { label: "Super Admin", className: "bg-plu-gold text-plu-ink" },
  PARTY_ADMIN: { label: "Party Admin", className: "bg-plu-red text-white" },
  REVIEWER: { label: "Reviewer", className: "bg-white text-plu-ink" },
  MEMBER: { label: "Member", className: "bg-plu-yellow text-plu-ink" },
};

const STATUS_STYLES: Record<string, { label: string; className: string }> = {
  ACTIVE: { label: "Active", className: "bg-green-100 text-green-800 border-green-300" },
  PENDING: { label: "Pending", className: "bg-amber-100 text-amber-800 border-amber-300" },
  TENTATIVE: { label: "Under review", className: "bg-amber-100 text-amber-800 border-amber-300" },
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

/** "CM90012345ABCD" -> "CM•••••••••BCD". */
export function maskId(raw: unknown): string | null {
  const s = text(raw);
  if (!s) return null;
  if (s.length <= 5) return "•••" + s.slice(-1);
  return s.slice(0, 2) + "•".repeat(Math.min(9, s.length - 5)) + s.slice(-3);
}

function formatDate(v: unknown): string | null {
  const s = text(v);
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

const title = (v: string | null) => (v ? v.charAt(0).toUpperCase() + v.slice(1).toLowerCase() : null);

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

/** Normalise any member-like object into the card fields. */
export function readMember(member: any) {
  const m = member || {};
  const role = getUserRole(m);
  const pcNumber = text(m.pcNumber) || text(m.memberNumber);
  const name = text(m.name) || text(m.fullName) || [text(m.firstName), text(m.lastName)].filter(Boolean).join(" ") || null;
  const status = (text(m.status) || "").toUpperCase();
  const diaspora = text(m.pathway)?.toUpperCase() === "DIASPORA";
  return {
    name,
    pcNumber,
    photo: photoSrc(m),
    role: ROLE_STYLES[role] ? role : "MEMBER",
    status: STATUS_STYLES[status] ? status : status || null,
    sex: title(text(m.sex)),
    region: text(m.region) || text(m.regionState),
    district: text(m.district) || text(m.location) || text(m.originDistrict),
    subCounty: text(m.subCounty),
    village: [text(m.village), text(m.parish)].filter(Boolean).join(" / ") || null,
    country: diaspora ? text(m.country) : null,
    phone: maskPhone(m.phone),
    nationalId: maskId(m.identityNumber),
    emergency: [text(m.emergencyName), maskPhone(m.emergencyPhone)].filter(Boolean).join(" · ") || null,
    hasPrivate: ["phone", "identityNumber", "emergencyName"].some(k => k in m),
    joined: formatDate(m.createdAt ?? m.joinedAt ?? m.memberSince),
    expires: formatDate(m.expiresAt ?? m.expiryDate ?? m.cardExpiry),
    verifyUrl: pcNumber ? VERIFY_BASE_URL + encodeURIComponent(pcNumber) : null,
  };
}

function initials(name: string | null): string {
  if (!name) return "?";
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join("");
}

function Avatar({ name, photo, className }: { name: string | null; photo: string | null; className: string }) {
  const [failed, setFailed] = useState(false);
  if (photo && !failed) {
    return <img src={photo} alt={name ? `Photo of ${name}` : "Member photo"} onError={() => setFailed(true)} className={`${className} object-cover object-top`} />;
  }
  return (
    <div role="img" aria-label={name ? `Initials of ${name}` : "No photo"} className={`${className} bg-plu-ink text-plu-yellow font-black flex items-center justify-center`}>
      {initials(name)}
    </div>
  );
}

function RoleBadge({ role, className = "" }: { role: string; className?: string }) {
  const r = ROLE_STYLES[role] ?? ROLE_STYLES.MEMBER!;
  return <span aria-label={`Role: ${r.label}`} className={`inline-flex rounded-full font-black uppercase tracking-wider ${r.className} ${className}`}>{r.label}</span>;
}

function StatusBadge({ status, className = "" }: { status: string | null; className?: string }) {
  const s = (status && STATUS_STYLES[status]) || { label: status ? status[0] + status.slice(1).toLowerCase() : NOT_PROVIDED, className: "bg-gray-100 text-gray-700 border-gray-300" };
  return <span aria-label={`Membership status: ${s.label}`} className={`inline-flex justify-center rounded-full border font-bold uppercase tracking-wider ${s.className} ${className}`}>{s.label}</span>;
}

function CopyablePc({ pc }: { pc: string | null }) {
  const [copied, setCopied] = useState(false);
  if (!pc) return <span className="font-mono opacity-70">{NOT_PROVIDED}</span>;
  async function copy(e: React.MouseEvent) {
    e.stopPropagation();
    try { await navigator.clipboard.writeText(pc!); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
  }
  return (
    <button type="button" onClick={copy} aria-label={copied ? `PC number ${pc} copied` : `Copy PC number ${pc}`}
      className="inline-flex items-center gap-[1cqw] font-mono font-black tracking-wider text-plu-red rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-red">
      {pc}
      <span className="print:hidden" aria-hidden="true">{copied ? <Check className="w-[3.4cqw] h-[3.4cqw] text-green-600" /> : <Copy className="w-[3cqw] h-[3cqw] opacity-50" />}</span>
    </button>
  );
}

function Field({ k, v, wide }: { k: string; v: string | null; wide?: boolean }) {
  return (
    <div className={`min-w-0 ${wide ? "col-span-2" : ""}`}>
      <dt className="text-[2.1cqw] leading-tight uppercase tracking-[0.12em] font-bold text-gray-500">{k}</dt>
      <dd className={`text-[3cqw] leading-tight font-bold text-plu-ink truncate ${v ? "" : "italic font-medium opacity-60"}`}>{v || NOT_PROVIDED}</dd>
    </div>
  );
}

/** Uganda/PLU tricolour stripe: black, yellow, red. */
const Stripe = ({ className = "" }: { className?: string }) => (
  <div aria-hidden="true" className={`flex shrink-0 ${className}`}>
    <span className="flex-1 bg-plu-ink" /><span className="flex-1 bg-plu-yellow" /><span className="flex-1 bg-plu-red" />
  </div>
);

/** Fine security pattern and lion watermark shared by both faces. */
const Security = () => (
  <>
    <div aria-hidden="true" className="absolute inset-0 opacity-[0.07]"
      style={{ backgroundImage: "repeating-radial-gradient(circle at 70% 60%, #0B0B0B 0 0.5px, transparent 0.5px 6px), repeating-linear-gradient(115deg, #E60012 0 0.5px, transparent 0.5px 9px)" }} />
    <img aria-hidden="true" alt="" src="/plu-lion-logo.png" className="absolute right-[3cqw] bottom-[6cqw] w-[30cqw] opacity-[0.07] grayscale pointer-events-none" />
  </>
);

const FACE = "absolute inset-0 overflow-hidden rounded-[3.6cqw] bg-[#FBF8EF] text-plu-ink shadow-xl ring-1 ring-black/10 [backface-visibility:hidden] [-webkit-backface-visibility:hidden] flex flex-col " +
  "print:relative print:shadow-none print:ring-black print:w-[85.6mm] print:h-[53.98mm] print:rounded-[3mm] print:[transform:none] print:[container-type:inline-size] print:break-inside-avoid";

function Front({ d, hidden }: { d: ReturnType<typeof readMember>; hidden: boolean }) {
  return (
    <section aria-label="Card front" aria-hidden={hidden || undefined} inert={hidden} className={FACE + " group/front"}>
      <Security />
      <header className="relative flex items-center gap-[2cqw] h-[13.5cqw] px-[3.5cqw] bg-plu-ink text-white shrink-0">
        <img src="/plu-lion-logo.png" alt="" className="w-[9.5cqw] h-[9.5cqw] rounded-full ring-[0.5cqw] ring-plu-yellow bg-plu-ink" />
        <div className="min-w-0 flex-1 leading-none">
          <p className="text-[3.3cqw] font-black uppercase tracking-[0.08em] text-plu-yellow truncate">Patriotic League of Uganda</p>
          <p className="text-[2.1cqw] font-bold uppercase tracking-[0.25em] text-white/80 mt-[0.9cqw]">Membership identity card</p>
        </div>
        <RoleBadge role={d.role} className="text-[2cqw] px-[1.8cqw] py-[0.6cqw] shrink-0" />
      </header>
      <Stripe className="h-[1.2cqw]" />
      <div className="relative flex-1 flex gap-[3.5cqw] px-[3.5cqw] pt-[2.6cqw] min-h-0">
        <div className="flex flex-col items-center gap-[1.4cqw] w-[24cqw] shrink-0">
          <Avatar name={d.name} photo={d.photo} className="w-[24cqw] h-[29cqw] rounded-[1.8cqw] ring-[0.6cqw] ring-plu-yellow text-[7cqw]" />
          <StatusBadge status={d.status} className="w-full text-[1.9cqw] py-[0.5cqw]" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-[4.4cqw] font-black leading-[1.05] line-clamp-2 uppercase">{d.name || NOT_PROVIDED}</h2>
          <p className="mt-[1cqw] text-[2.1cqw] uppercase tracking-[0.12em] font-bold text-gray-500">PC Number</p>
          <div className="text-[4.2cqw] leading-tight"><CopyablePc pc={d.pcNumber} /></div>
          <dl className="mt-[1.4cqw] grid grid-cols-3 gap-x-[2cqw] gap-y-[1.2cqw]">
            <Field k="Sex" v={d.sex} />
            <Field k="District" v={d.district} />
            <Field k="Region" v={d.country || d.region} />
            <Field k="Issued" v={d.joined} />
            <Field k="Expires" v={d.expires} />
          </dl>
        </div>
      </div>
      <footer className="relative h-[5cqw] bg-plu-yellow text-plu-ink flex items-center justify-between px-[3.5cqw] shrink-0">
        <span className="text-[2.1cqw] font-black uppercase tracking-[0.18em]">{PLU.motto}</span>
        <ShieldCheck className="w-[3cqw] h-[3cqw]" aria-hidden="true" />
      </footer>
      {/* Holographic sheen, decorative */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -translate-x-full motion-safe:group-hover/front:translate-x-full motion-safe:transition-transform motion-safe:duration-1000 bg-gradient-to-r from-transparent via-white/40 to-transparent print:hidden" />
    </section>
  );
}

function Back({ d, hidden }: { d: ReturnType<typeof readMember>; hidden: boolean }) {
  return (
    <section aria-label="Card back" aria-hidden={hidden || undefined} inert={hidden}
      className={FACE + " [transform:rotateY(180deg)] print:[transform:none]"}>
      <Security />
      <div aria-hidden="true" className="relative mt-[4.5cqw] h-[9cqw] bg-plu-ink shrink-0" />
      <div className="relative flex-1 flex gap-[3.5cqw] px-[3.5cqw] pt-[2.8cqw] min-h-0">
        <div className="shrink-0 flex flex-col items-center gap-[1cqw]">
          {d.verifyUrl ? (
            <div className="bg-white p-[1.2cqw] rounded-[1.2cqw] ring-1 ring-black/10" aria-label={`Verification QR code for ${d.pcNumber}`}>
              <QRCodeSVG value={d.verifyUrl} size={256} level="M" className="w-[20cqw] h-[20cqw]" data-testid="plu-card-qr" data-url={d.verifyUrl} />
            </div>
          ) : (
            <p className="w-[22cqw] text-[2.3cqw] italic opacity-60">Verification: {NOT_PROVIDED}</p>
          )}
          <p className="text-[1.9cqw] font-black uppercase tracking-[0.14em] text-plu-red">Scan to verify</p>
        </div>
        <dl className="min-w-0 flex-1 grid grid-cols-2 gap-x-[2.5cqw] gap-y-[1.3cqw] content-start">
          <Field k="Sub-county" v={d.subCounty} />
          <Field k="Village / Parish" v={d.village} />
          {d.hasPrivate && <Field k="Phone" v={d.phone} />}
          {d.hasPrivate && <Field k="National ID" v={d.nationalId} />}
          {d.hasPrivate && <Field k="Emergency contact" v={d.emergency} wide />}
          {!d.hasPrivate && d.verifyUrl && (
            <div className="col-span-2 min-w-0">
              <dt className="text-[2.1cqw] uppercase tracking-[0.12em] font-bold text-gray-500">Verify online</dt>
              <dd className="text-[2.5cqw] font-mono font-bold truncate">{d.verifyUrl.replace(/^https?:\/\//, "")}</dd>
            </div>
          )}
        </dl>
      </div>
      <p className="relative px-[3.5cqw] pb-[1.6cqw] text-[1.85cqw] leading-snug text-gray-600">
        This card remains the property of the Patriotic League of Uganda. If found, please return it to PLU Head Office,
        {" "}{PLU.headOffice}, or verify it at {PLU.website.replace(/^https?:\/\//, "")}.
      </p>
      <Stripe className="h-[1.6cqw]" />
    </section>
  );
}

export function PLUCard({ member, variant = "standard" }: { member: any; variant?: Variant }) {
  const d = readMember(member);
  const [flipped, setFlipped] = useState(false);
  const label = `PLU membership card for ${d.name || "unnamed member"}`;

  if (variant === "compact") {
    return (
      <article aria-label={label} data-variant="compact" className="flex items-center gap-3 p-3 max-h-[96px] bg-surface border border-border rounded-card border-l-4 border-l-plu-yellow print:border-black">
        <Avatar name={d.name} photo={d.photo} className="w-12 h-12 rounded-full ring-2 ring-plu-yellow shrink-0 text-sm" />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-text truncate">{d.name || NOT_PROVIDED}</p>
          <p className="text-xs font-mono font-bold text-plu-red truncate">{d.pcNumber || NOT_PROVIDED}</p>
          <p className="text-xs text-muted truncate">{[d.district, d.region].filter(Boolean).join(", ") || NOT_PROVIDED}</p>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <RoleBadge role={d.role} className="px-2 py-0.5 text-[10px]" />
          <StatusBadge status={d.status} className="px-2 py-0.5 text-[10px]" />
        </div>
      </article>
    );
  }

  return (
    <article aria-label={label} data-variant={variant} className="w-full max-w-[460px] mx-auto print:max-w-none">
      {/* The card keeps ID-1 proportions; all sizes scale with its width (cqw). */}
      <div className="relative w-full aspect-[85.6/53.98] [perspective:1400px] [container-type:inline-size] [print-color-adjust:exact] [-webkit-print-color-adjust:exact] print:aspect-auto"
        onClick={() => setFlipped(f => !f)}>
        <div className={"relative w-full h-full [transform-style:preserve-3d] motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-[cubic-bezier(.2,.7,.2,1)] " +
            "print:flex print:flex-wrap print:gap-[6mm] print:h-auto print:[transform:none] " + (variant === "hero" ? "drop-shadow-2xl " : "") + (flipped ? "[transform:rotateY(180deg)]" : "")}>
          <Front d={d} hidden={flipped} />
          <Back d={d} hidden={!flipped} />
        </div>
      </div>
      <div className="mt-3 flex justify-center print:hidden">
        <button type="button" onClick={() => setFlipped(f => !f)} aria-pressed={flipped}
          className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-full bg-plu-ink text-plu-yellow text-sm font-bold shadow motion-safe:transition-transform motion-safe:active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-plu-red dark:bg-plu-yellow dark:text-plu-ink">
          <RotateCw className={"w-4 h-4 motion-safe:transition-transform motion-safe:duration-500 " + (flipped ? "rotate-180" : "")} aria-hidden="true" />
          {flipped ? "Show front" : "Show back"}
        </button>
      </div>
    </article>
  );
}

export default PLUCard;
