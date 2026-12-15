import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth, requestReset, confirmReset, register as apiRegister } from "../lib/auth";
import { api as apiUrl } from "../lib/apiBase";
import { useTranslation } from "react-i18next";
import { PLU } from "../data/plu";
import UgandaLocationSelect, { type UgandaLocation } from "../components/UgandaLocationSelect";
import DiasporaLocationSelect, { type DiasporaLocation } from "../components/DiasporaLocationSelect";
import {
  LogIn, Loader2, Eye, EyeOff, ShieldCheck, User, Lock, Mail, Phone,
  ArrowLeft, ArrowRight, CheckCircle2, AlertCircle, Globe, ChevronDown, X,
} from "lucide-react";

const COUNTRY_CODES = [
  { code: "+256", label: "UG +256" },
  { code: "+254", label: "KE +254" },
  { code: "+255", label: "TZ +255" },
  { code: "+250", label: "RW +250" },
  { code: "+211", label: "SS +211" },
  { code: "+44",  label: "UK +44"  },
  { code: "+1",   label: "US +1"   },
];

export default function Splash() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // /register (shareable link / QR code) opens the signup form directly
  const loc = useLocation();
  const isRegisterLink = loc.pathname === "/register";
  const sessionExpired = new URLSearchParams(loc.search).has("expired");
  // Invite links: /register?ref=CODE. Remember the code until the person registers.
  useEffect(() => {
    const ref = new URLSearchParams(loc.search).get("ref");
    if (ref && /^[A-Za-z0-9]{4,20}$/.test(ref)) { try { localStorage.setItem("plu_ref", ref.toUpperCase()); } catch { /* ignore */ } }
  }, [loc.search]);
  const login = useAuth((s: any) => s.login);
  const verifyMfa = useAuth((s: any) => s.verifyMfa);
  const signedInMember = useAuth((s: any) => s.member);

  const [exiting, setExiting] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [view, setView] = useState<"login"|"mfa"|"forgot"|"reset"|"register"|"success">(isRegisterLink ? "register" : "login");
  const [modal, setModal] = useState<null|"privacy"|"terms"|"support">(null);
    const [identifier, setIdentifier] = useState("");
  const [countryCode, setCountryCode] = useState("+256");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [consent, setConsent] = useState(false);

  const [error, setError] = useState(sessionExpired ? "Your session has expired. Please sign in again." : "");
  const [fieldError, setFieldError] = useState<{ [k: string]: string }>({});
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPin, setRegPin] = useState("");
  const [regShowPin, setRegShowPin] = useState(false);
  const [regSex, setRegSex] = useState<"MALE"|"FEMALE"|"">("");
  const [regAge, setRegAge] = useState("");
  const [regPathway, setRegPathway] = useState<"UGANDA"|"DIASPORA">("UGANDA");
  const [regLocationObj, setRegLocationObj] = useState<UgandaLocation>({ region: "", district: "", county: "", subCounty: "", parish: "", village: "" });  const [regDiaspora, setRegDiaspora] = useState<DiasporaLocation>({ countryCode: "", city: "", regionState: "", postalCode: "", streetAddress: "", originDistrict: "", emergencyName: "", emergencyPhone: "" });
  const [regIdentity, setRegIdentity] = useState("");
  const [regPhoto, setRegPhoto] = useState<File | null>(null);
  const [regPhotoPreview, setRegPhotoPreview] = useState<string>("");
  const [regPhotoError, setRegPhotoError] = useState<string>("");
  const [regConsent, setRegConsent] = useState(false);
  const [regSuccessPc, setRegSuccessPc] = useState("");

  const [mfaToken, setMfaToken] = useState("");
  const [mfaCode, setMfaCode] = useState("");

  const [resetToken, setResetToken] = useState("");
  const [newPin, setNewPin] = useState("");
  const [showNewPin, setShowNewPin] = useState(false);

  const firstRef = useRef<HTMLInputElement>(null);
  const mfaRef = useRef<HTMLInputElement>(null);
  const filePickerRef = useRef<HTMLInputElement>(null);
  const selfieRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isRegisterLink || sessionExpired || sessionStorage.getItem("plu_splash_seen") || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setShowLogin(true); return; }
    const t = setTimeout(() => {
      setExiting(true);
      setTimeout(() => {
        setShowLogin(true);
        sessionStorage.setItem("plu_splash_seen", "1");
      }, 900);
    }, 10000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!showLogin) return;
    if (view === "login") firstRef.current?.focus();
    if (view === "mfa")   mfaRef.current?.focus();
  }, [showLogin, view]);

  // Already signed in: go straight to the dashboard (except on the public signup link).
  useEffect(() => {
    if (signedInMember && !isRegisterLink && view !== "success") navigate("/dashboard", { replace: true });
  }, []);

  function explainError(err: any): string {
    const status = err?.response?.status;
    const msg = err?.response?.data?.error || err?.response?.data?.message;
    if (msg) return msg;
    if (!err?.response || err?.code === "ERR_NETWORK")
      return navigator.onLine === false
        ? "You are offline. Connect to the internet and try again."
        : "Could not reach the PLU server. Please wait a moment and try again.";
    if ([502, 503, 504].includes(status)) return "The PLU server is starting up. Please try again in a few seconds.";
    if (status === 429) return t("auth.errors.rateLimit");
    if (status === 401) return t("auth.errors.invalidCredentials");
    return "Something went wrong (" + (status || "network") + ").";
  }

  function validateLogin(): boolean {
    const fe: { [k: string]: string } = {};
    if (!identifier.trim()) fe.identifier = t("auth.errors.identifierRequired");
    else if (identifier.includes("@") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier))
      fe.identifier = t("auth.errors.invalidEmail");
    else if (/^\+?\d+$/.test(identifier.replace(/\s/g, "")) && identifier.replace(/\D/g, "").length < 9)
      fe.identifier = t("auth.errors.phoneTooShort");
    if (!pin) fe.pin = t("auth.errors.pinRequired");
    else if (!/^\d{6}$/.test(pin)) fe.pin = t("auth.errors.pinFormat");
    if (!consent) fe.consent = t("auth.errors.consentRequired");
    setFieldError(fe);
    return Object.keys(fe).length === 0;
  }

  async function submitLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setSuccess("");
    if (!validateLogin()) return;
    setBusy(true);
    try {
      // Build final identifier: if user typed digits only and didn't include +, prepend country code
      let finalId = identifier.trim();
      if (/^\d+$/.test(finalId.replace(/\s/g, "")) && !finalId.startsWith("+")) {
        finalId = countryCode + finalId.replace(/\s/g, "");
      }
      const r = await login(finalId, pin, rememberMe);
      if (r.mfaRequired) { setMfaToken(r.mfaToken!); setView("mfa"); }
      else routeAfterLogin(r.member);
    } catch (err: any) { setError(explainError(err)); }
    finally { setBusy(false); }
  }

  async function submitMfa(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      const r = await verifyMfa(mfaToken, mfaCode, rememberMe);
      routeAfterLogin(r.member);
    } catch (err: any) { setError(explainError(err)); }
    finally { setBusy(false); }
  }

  function routeAfterLogin(member: any) {
    if (member?.isAdmin) {
      navigate("/admin");
      return;
    }
    if (member?.isReviewer) {
      navigate("/review");
      return;
    }
    navigate("/dashboard");
  }

  async function submitForgot(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setSuccess(""); setBusy(true);
    try {
      await requestReset(identifier);
      setSuccess("If that account exists, a reset code was sent. Check your email.");
      setView("reset");
    } catch (err: any) { setError(explainError(err)); }
    finally { setBusy(false); }
  }

  async function submitReset(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setSuccess(""); setBusy(true);
    try {
      await confirmReset(resetToken, newPin);
      setSuccess("PIN updated. Sign in with your new PIN.");
      setView("login");
      setNewPin(""); setResetToken("");
    } catch (err: any) { setError(explainError(err)); }
    finally { setBusy(false); }
  }

    function PolicyModal() {
    if (!modal) return null;
    const content = {
      privacy: {
        title: "Privacy Policy",
        body: "The Patriotic League of Uganda (PLU) collects your name, phone, email, and location to maintain the membership register. Your data is stored securely and used only for membership verification, communication, and official PLU activities. You may request access, correction, or deletion of your data at any time by emailing support@plu-mobi.test. We do not sell or share your data with third parties. This is a prototype system; official PLU privacy policy applies in production.",
      },
      terms: {
        title: "Terms of Service",
        body: "By joining PLU Mobi you agree to: (1) provide accurate information; (2) maintain the confidentiality of your 6-digit PIN; (3) use the platform only for legitimate PLU activities; (4) not impersonate other members, officers, or staff; (5) comply with all applicable Ugandan laws. PLU reserves the right to suspend or revoke membership for violations. This is a prototype system; official PLU terms apply in production.",
      },
      support: {
        title: "Support",
        body: "For help with registration, PIN reset, or membership verification:\n\nEmail: support@plu-mobi.test\nHours: Mon-Fri, 08:00-18:00 EAT\nEmergency: Contact your District Patriotic Officer\n\nFor corruption reports, use the Report Corruption feature in the main menu.\nFor account security issues, use Forgot PIN.",
      },
    }[modal];
    return (
      <div role="dialog" aria-modal="true" aria-labelledby="modal-title" className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={() => setModal(null)}>
        <div onClick={e => e.stopPropagation()} className="bg-ink-900 border border-white/20 rounded-2xl max-w-md w-full max-h-[80vh] overflow-y-auto shadow-2xl">
          <div className="sticky top-0 bg-ink-900 border-b border-white/10 px-5 py-3 flex items-center justify-between">
            <h2 id="modal-title" className="text-base font-bold text-white">{content.title}</h2>
            <button aria-label="Close" onClick={() => setModal(null)} className="p-2 hover:bg-transparent/10 rounded-full transition">
              <svg className="w-4 h-4 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          <p className="px-5 py-4 text-sm text-white/70 leading-relaxed whitespace-pre-line">{content.body}</p>
          <div className="px-5 py-3 border-t border-white/10">
            <button onClick={() => setModal(null)} className="w-full py-2.5 bg-plu-yellow text-ink-900 font-bold text-sm rounded-lg hover:bg-yellow-300 transition min-h-[44px]">Close</button>
          </div>
        </div>
      </div>
    );
  }

  function handlePhotoFile(file: File | null) {
    setRegPhotoError("");
    if (!file) { setRegPhoto(null); setRegPhotoPreview(""); return; }
    if (file.size > 2 * 1024 * 1024) {
      setRegPhotoError("Photo must be under 2MB");
      return;
    }
    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowed.includes(file.type.toLowerCase())) {
      setRegPhotoError("Only JPG, PNG, or WEBP allowed");
      return;
    }    setRegPhoto(file);
    const reader = new FileReader();
    reader.onload = () => setRegPhotoPreview(String(reader.result || ""));
    reader.readAsDataURL(file);
  }

  function removePhoto() {
    setRegPhoto(null);
    setRegPhotoPreview("");
    setRegPhotoError("");
    if (filePickerRef.current) filePickerRef.current.value = "";
    if (selfieRef.current) selfieRef.current.value = "";
  }

  async function submitRegister(e: React.FormEvent) {
    e.preventDefault();    setError(""); setSuccess("");
    const fe: { [k: string]: string } = {};
    if (!regName.trim() || regName.trim().length < 2) fe.regName = "Enter your full name";
    else if (regName.trim().length > 80) fe.regName = "Name is too long";
    const phoneDigits = regPhone.replace(/\D/g, "");
    if (!regPhone.trim()) fe.regPhone = "Enter your phone number";
    else if (phoneDigits.length < 9) fe.regPhone = "Phone must be at least 9 digits";
    else if (phoneDigits.length > 12) fe.regPhone = "Phone is too long";
    if (!regPin || !/^\d{6}$/.test(regPin)) fe.regPin = "PIN must be exactly 6 digits";
    if (!regSex) fe.regSex = "Select your sex";
    if (!regAge || Number(regAge) < 16) fe.regAge = "You must be 16 or older";
    // Validate the values the location picker actually fills in
    if (regPathway === "UGANDA") {
      if (!regLocationObj.district.trim()) fe.regLocation = "District is required";
      if (!regLocationObj.subCounty.trim()) fe.regSubCounty = "Sub-county is required";
      if (!regLocationObj.village.trim()) fe.regVillage = "Village is required";
    }
    if (regPathway === "DIASPORA" && !regDiaspora.countryCode.trim()) fe.regCountry = "Country required";
    if (regIdentity && regIdentity.trim() !== "") {
      if (regIdentity.length > 14) fe.regIdentity = "ID number is too long (max 14)";
      const normalized = regIdentity.trim().toUpperCase();
      const ninRegex = /^[A-Z]{2}\d{8,11}[A-Z0-9]{1,3}$/;
      const passportRegex = /^(?=.*\d)[A-Z0-9-]{6,20}$/;
      if (!ninRegex.test(normalized) && !passportRegex.test(normalized)) {
        fe.regIdentity = "Enter a valid NIN (e.g. CM91041234567AB) or passport number";
      }
    }
    // Photo check moved to backend — server rejects if missing
    if (!regConsent) fe.regConsent = "Please accept Terms and Privacy";
    setFieldError(fe);
    if (Object.keys(fe).length) return;

    setBusy(true);
    try {
      let phone = regPhone.trim();
      if (!phone.startsWith("+")) phone = "+256" + phone.replace(/\s/g, "");
      const fd = new FormData();
      fd.append("name", regName.trim());
      fd.append("phone", phone);
      if (regEmail.trim()) fd.append("email", regEmail.trim());
      fd.append("pin", regPin);
      fd.append("pathway", regPathway);
  if (regLocationObj.region) fd.append("region", regLocationObj.region);
  if (regLocationObj.county) fd.append("county", regLocationObj.county);
  if (regLocationObj.parish) fd.append("parish", regLocationObj.parish);
      if (regLocationObj.district.trim()) fd.append("location", regLocationObj.district);
      if (regLocationObj.subCounty.trim()) fd.append("subCounty", regLocationObj.subCounty.trim());
      if (regLocationObj.village.trim()) fd.append("village", regLocationObj.village.trim());
      if (regDiaspora.countryCode) fd.append("country", regDiaspora.countryCode);
  if (regDiaspora.city) fd.append("location", regDiaspora.city);
  if (regDiaspora.regionState) fd.append("regionState", regDiaspora.regionState);
  if (regDiaspora.postalCode) fd.append("postalCode", regDiaspora.postalCode);
  if (regDiaspora.streetAddress) fd.append("streetAddress", regDiaspora.streetAddress);
  if (regDiaspora.originDistrict) fd.append("originDistrict", regDiaspora.originDistrict);
  if (regDiaspora.emergencyName) fd.append("emergencyName", regDiaspora.emergencyName);
  if (regDiaspora.emergencyPhone) fd.append("emergencyPhone", regDiaspora.emergencyPhone);
      if (regSex) fd.append("sex", regSex);
      fd.append("age", String(Number(regAge)));
      if (regIdentity.trim()) fd.append("identityNumber", regIdentity.trim());
      fd.append("consent", "true");
      if (regPhoto) fd.append("photo", regPhoto);
      try { const ref = localStorage.getItem("plu_ref"); if (ref) fd.append("referralCode", ref); } catch { /* ignore */ }

      const r = await fetch(apiUrl("/auth/register"), {
        method: "POST",
        body: fd,
      });
      const body = await r.json();
      if (!r.ok) throw { response: { status: r.status, data: body } };
      if (body.token) {
        localStorage.setItem("plu_token", body.token);
        localStorage.setItem("plu_member", JSON.stringify(body.member));
        // Update the live session too, otherwise "Continue to Dashboard" bounces back here
        useAuth.setState({ token: body.token, member: body.member });
        setRegSuccessPc(body.member?.pcNumber || "");
        try { localStorage.removeItem("plu_ref"); } catch { /* ignore */ }
      }
      setView("success");
    } catch (err: any) { setError(explainError(err)); }
    finally { setBusy(false); }
  }
  return (<div className="plu-splash fixed inset-0 z-50 overflow-hidden bg-ink-900 font-sans">
      {showLogin && (
        <div className="absolute inset-0 z-50 flex flex-col overflow-y-auto" style={{ animation: "loginFadeIn 1s ease-out" }}>
          <div className="absolute inset-0 z-0 overflow-hidden">
            <div className="absolute inset-0 w-full h-full" style={{ animation: "kenBurns 25s ease-in-out infinite alternate" }}>
              <img src="/splash/mk-portrait.jpg" alt="" className="w-full h-full object-cover object-top" />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/85 to-ink-900/30"></div>
            <div className="absolute inset-0 bg-gradient-to-br from-plu-red/10 via-transparent to-plu-yellow/10"></div>
          </div>

          <div className="relative z-10 flex flex-col min-h-screen">
            <h2 className="sr-only">Sign in to PLU Mobi</h2>

            <header className="flex items-center justify-between px-6 pt-6 pb-4">
              <div className="flex items-center gap-2">
                <img src="/plu-lion-logo.png" alt="PLU" className="w-8 h-8 rounded-full ring-2 ring-plu-yellow/40" />
                <div>
                  <p className="text-[10px] font-bold text-plu-yellow tracking-[0.25em] uppercase">PLU Mobi</p>
                  <p className="text-[9px] text-white/50 font-medium">v3.0 · Secure</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 bg-green-500/20 border border-green-400/30 rounded-full px-2.5 py-1">
                  <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></span>
                  <span className="text-[9px] text-green-300 font-bold uppercase tracking-wider">Online</span>
                </div>
              </div>
            </header>

            <div className="flex-1"></div>

            <div className="px-8 mb-6" style={{ animation: "slideUp 0.8s ease-out 0.2s both" }}>
              <p className="text-sm font-bold text-plu-yellow uppercase tracking-[0.3em] mb-3">Welcome to</p>
              <h1 className="text-4xl font-black text-white leading-[1.1] tracking-tight mb-3">
                Patriotic<br />League of<br /><span className="text-plu-yellow">Uganda</span>
              </h1>
              <p className="text-sm text-white/60 leading-relaxed max-w-xs">
                Sign in to manage your membership, verify cadres, and stay connected with the movement.
              </p>
              <div className="mt-4 max-w-xs rounded-2xl border border-plu-yellow/40 bg-black/40 backdrop-blur-md p-4">
                <p className="text-xs font-black text-plu-yellow uppercase tracking-wider">{PLU.motto}</p>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <dt className="sr-only">Registered Patriotic Cadres</dt>
                    <dd className="text-base font-black text-white">{PLU.stats.cadres.toLocaleString("en-US")}+</dd>
                    <dd className="text-[9px] text-white/60 uppercase tracking-wide">Cadres</dd>
                  </div>
                  <div>
                    <dt className="sr-only">Endorsement signatures</dt>
                    <dd className="text-base font-black text-white">{(PLU.stats.endorsements / 1_000_000).toFixed(1)}M</dd>
                    <dd className="text-[9px] text-white/60 uppercase tracking-wide">Endorsements</dd>
                  </div>
                  <div>
                    <dt className="sr-only">Membership fee</dt>
                    <dd className="text-base font-black text-white">Free</dd>
                    <dd className="text-[9px] text-white/60 uppercase tracking-wide">Membership</dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="px-6 pb-8" style={{ animation: "slideUp 0.8s ease-out 0.4s both" }}>
              <div className="bg-transparent/[0.08] backdrop-blur-2xl border border-white/15 rounded-3xl p-6 shadow-2xl">

                {error && (
                  <div role="alert" className="mb-4 p-3 bg-plu-red/90 text-white rounded-xl text-xs font-medium flex items-start gap-2 animate-[shake_0.5s_ease-in-out]">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}
                {success && (
                  <div role="status" aria-live="polite" className="mb-4 p-3 bg-green-500/90 text-white rounded-xl text-xs font-medium flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <span>{success}</span>
                  </div>
                )}

                {view === "login" && (
                  <form onSubmit={submitLogin} className="space-y-4" noValidate>
                    <div>
                      <label htmlFor="identifier" className="block text-[10px] font-bold text-white/90 uppercase tracking-widest mb-2">
                        PC Number or Phone
                      </label>
                      <div className="relative">
                        <input
                          id="identifier"
                          ref={firstRef}
                          type="text"
                          inputMode="email"
                          autoComplete="username"
                          autoCapitalize="none"
                          spellCheck={false}
                          value={identifier}
                          onChange={e => { setIdentifier(e.target.value); setFieldError(f => ({ ...f, identifier: "" })); }}
                          aria-invalid={!!fieldError.identifier}
                          aria-describedby={fieldError.identifier ? "identifier-error" : undefined}
                          placeholder={t("auth.identifierPlaceholder")}
                          className={`w-full pl-11 pr-10 py-3.5 bg-black/40 border border-white/20 rounded-xl text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-plu-yellow focus:border-transparent focus:bg-transparent/10 transition-all text-sm ${fieldError.identifier ? "border-plu-red/60" : "border-white/10"}`}
                        />
                        <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                        {identifier && (
                          <button type="button" aria-label="Clear identifier" onClick={() => setIdentifier("")}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white p-1">
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      {fieldError.identifier && (
                        <p id="identifier-error" className="text-[11px] text-plu-red/90 mt-1.5">{fieldError.identifier}</p>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label htmlFor="pin" className="text-[10px] font-bold text-white/90 uppercase tracking-widest">6-Digit PIN</label>
                        <button type="button" onClick={() => { setView("forgot"); setError(""); setSuccess(""); setFieldError({}); }} className="text-[10px] text-plu-yellow/80 hover:text-plu-yellow font-semibold">
                          Forgot PIN?
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          id="pin"
                          type={showPin ? "text" : "password"}
                          inputMode="numeric"
                          autoComplete="current-password"
                          maxLength={6}
                          value={pin}
                          onChange={e => { setPin(e.target.value.replace(/\D/g, "").slice(0, 6)); setFieldError(f => ({ ...f, pin: "" })); }}
                          aria-invalid={!!fieldError.pin}
                          aria-describedby={fieldError.pin ? "pin-error" : undefined}
                          placeholder={t("auth.pinPlaceholder")}
                          className={`w-full pl-11 pr-11 py-3.5 bg-black/40 border border-white/20 rounded-xl text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-plu-yellow focus:border-transparent focus:bg-transparent/10 transition-all text-sm tracking-widest ${fieldError.pin ? "border-plu-red/60" : "border-white/10"}`}
                        />
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                        <button type="button" onClick={() => setShowPin(!showPin)} aria-label={showPin ? "Hide PIN" : "Show PIN"}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-plu-yellow transition p-1">
                          {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {fieldError.pin && (
                        <p id="pin-error" className="text-[11px] text-plu-red/90 mt-1.5">{fieldError.pin}</p>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input type="checkbox" checked={rememberMe} onChange={e => setRememberMe(e.target.checked)}
                          className="w-4 h-4 rounded border-white/20 bg-black/40 accent-plu-yellow" />
                        <span className="text-xs text-white/60">Keep me signed in for 30 days</span>
                      </label>

                      <label className="flex items-start gap-2 cursor-pointer select-none">
                        <input type="checkbox" checked={consent} onChange={e => { setConsent(e.target.checked); setFieldError(f => ({ ...f, consent: "" })); }}
                          aria-invalid={!!fieldError.consent}
                          className="w-4 h-4 mt-0.5 rounded border-white/20 bg-black/40 accent-plu-yellow" />
                        <span className="text-xs text-white/60 leading-snug">
                          I agree to the{" "}
                          <button type="button" onClick={() => setModal("terms")} className="hover:text-plu-yellow transition py-2 px-1">Terms</button>{" "}
                          and{" "}
                          <button type="button" onClick={() => setModal("privacy")} className="text-plu-yellow/90 hover:text-plu-yellow underline">Privacy Policy</button>
                        </span>
                      </label>
                      {fieldError.consent && (
                        <p className="text-[11px] text-plu-red/90">{fieldError.consent}</p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      aria-busy={busy}
                      className="w-full mt-2 py-3.5 bg-plu-yellow text-ink-900 font-black text-sm uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 hover:bg-yellow-300 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-[0_8px_24px_rgba(255,255,1,0.25)] min-h-[48px]"
                    >
                      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                      {busy ? t("auth.signingIn") : t("auth.signIn")}
                    </button>

                    <div className="text-center pt-2">
                      <p className="text-xs text-white/60">
                        New to PLU?{" "}
                        <button type="button" onClick={() => { setView("register"); setError(""); setSuccess(""); setFieldError({}); }} className="text-plu-yellow font-bold hover:text-yellow-300 inline-flex items-center gap-1">{t("auth.createAccount")} <ArrowRight className="w-3 h-3" /></button>
                      </p>
                    </div>
                  </form>
                )}                {view === "register" && (
                  <form onSubmit={submitRegister} className="space-y-3" noValidate>
                    <div className="flex items-center justify-between mb-1">
                      <h2 className="text-lg font-bold text-white">Create account</h2>
                      <button type="button" onClick={() => { setView("login"); setError(""); setSuccess(""); setFieldError({}); }} className="text-xs text-white/60 hover:text-white flex items-center gap-1">
                        <ArrowLeft className="w-3 h-3" /> Back
                      </button>
                    </div>
                    <p className="text-xs text-white/60 mb-3">Join PLU Mobi. Your PC number is issued immediately.</p>

                    <div>
                      <label className="block text-[10px] font-bold text-white/90 uppercase tracking-widest mb-1.5">Full Name</label>
                      <input aria-label="Full Name" type="text" value={regName} onChange={e => setRegName(e.target.value)} maxLength={80} placeholder="Your full name" required
                        className={"w-full px-4 py-3 bg-black/40 border border-white/20 rounded-xl text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-plu-yellow text-sm " + (fieldError.regName ? "border-plu-red/60" : "border-white/10")} />
                      {fieldError.regName && <p className="text-[11px] text-plu-red/90 mt-1">{fieldError.regName}</p>}
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-white/90 uppercase tracking-widest mb-1.5">ID Photo (required)</label>
                      <input
                        type="file"
                        aria-label="ID photo"
                        accept="image/jpeg,image/jpg,image/png,image/webp"
                        capture="user"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          setRegPhoto(f || null);
                          setRegPhotoPreview(f ? URL.createObjectURL(f) : "");
                          setRegPhotoError("");
                        }}
                        className="block w-full text-xs text-white/70 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-plu-yellow file:text-ink-900 file:font-bold file:text-xs hover:file:bg-yellow-300 cursor-pointer"
                      />
                      {regPhotoPreview && (
                        <div className="mt-2 flex items-center gap-3 p-2 bg-black/40 border border-white/20 border-white/10 rounded-xl">
                          <img src={regPhotoPreview} alt="ID preview" className="w-14 h-14 rounded-full object-cover ring-2 ring-plu-yellow/40" />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-white/80 truncate">{regPhoto?.name || "Photo"}</p>
                            <p className="text-[10px] text-white/40">{regPhoto ? (regPhoto.size / 1024).toFixed(0) : 0} KB</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => { setRegPhoto(null); setRegPhotoPreview(""); setRegPhotoError(""); }}
                            className="text-white/40 hover:text-plu-red p-1"
                            aria-label="Remove"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                      {regPhotoError && <p className="text-[11px] text-plu-red/90 mt-1.5">{regPhotoError}</p>}
                      {fieldError.regPhoto && <p className="text-[11px] text-plu-red/90 mt-1.5">{fieldError.regPhoto}</p>}
                      <p className="text-[10px] text-white/40 mt-1">JPG / PNG / WEBP · max 2MB</p>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-white/90 uppercase tracking-widest mb-1.5">Phone Number</label>
                      <input aria-label="Phone Number" type="tel" inputMode="tel" maxLength={15} value={regPhone} onChange={e => setRegPhone(e.target.value)} placeholder="+256 779 100 099" required
                        className={"w-full px-4 py-3 bg-black/40 border border-white/20 rounded-xl text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-plu-yellow text-sm " + (fieldError.regPhone ? "border-plu-red/60" : "border-white/10")} />
                      {fieldError.regPhone && <p className="text-[11px] text-plu-red/90 mt-1">{fieldError.regPhone}</p>}
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-white/90 uppercase tracking-widest mb-1.5">Email (optional)</label>
                      <input aria-label="Email (optional)" type="email" inputMode="email" maxLength={120} value={regEmail} onChange={e => setRegEmail(e.target.value)} placeholder="you@example.com"
                        className="w-full px-4 py-3 bg-black/40 border border-white/20 border-white/10 rounded-xl text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-plu-yellow text-sm" />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-white/90 uppercase tracking-widest mb-1.5">6-Digit PIN</label>
                      <div className="relative">
                        <input aria-label="6-Digit PIN" type={regShowPin ? "text" : "password"} inputMode="numeric" maxLength={6} value={regPin}
                          onChange={e => setRegPin(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="Choose a 6-digit PIN" required
                          className={"w-full px-4 pr-11 py-3 bg-black/40 border border-white/20 rounded-xl text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-plu-yellow text-sm tracking-widest " + (fieldError.regPin ? "border-plu-red/60" : "border-white/10")} />
                        <button type="button" onClick={() => setRegShowPin(!regShowPin)} aria-label="Toggle PIN"
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-plu-yellow p-1">
                          {regShowPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {fieldError.regPin && <p className="text-[11px] text-plu-red/90 mt-1">{fieldError.regPin}</p>}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-white/90 uppercase tracking-widest mb-1.5">Sex</label>
                        <select aria-label="Sex" value={regSex} onChange={e => setRegSex(e.target.value as "MALE"|"FEMALE"|"")}
                          className={"w-full px-3 py-3 bg-black/40 border border-white/20 rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-plu-yellow " + (fieldError.regSex ? "border-plu-red/60" : "border-white/10")}>
                          <option value="" className="bg-ink-900">Select</option>
                          <option value="MALE" className="bg-ink-900">Male</option>
                          <option value="FEMALE" className="bg-ink-900">Female</option>
                        </select>
                        {fieldError.regSex && <p className="text-[11px] text-plu-red/90 mt-1">{fieldError.regSex}</p>}
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-white/90 uppercase tracking-widest mb-1.5">Age</label>
                        <input aria-label="Age" type="number" inputMode="numeric" maxLength={3} value={regAge} onChange={e => setRegAge(e.target.value)} placeholder="18" min="16" max="120"
                          className={"w-full px-3 py-3 bg-black/40 border border-white/20 rounded-xl text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-plu-yellow text-sm " + (fieldError.regAge ? "border-plu-red/60" : "border-white/10")} />
                        {fieldError.regAge && <p className="text-[11px] text-plu-red/90 mt-1">{fieldError.regAge}</p>}
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-white/90 uppercase tracking-widest mb-1.5">National ID / Passport</label>
                      <input aria-label="National ID / Passport" type="text" value={regIdentity} onChange={e => setRegIdentity(e.target.value.toUpperCase())} maxLength={14}
                        placeholder="CM91041234567AB or Passport"
                        autoCapitalize="characters" spellCheck={false}
                        className={"w-full px-4 py-3 bg-black/40 border border-white/20 rounded-xl text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-plu-yellow text-sm font-mono uppercase " + (fieldError.regIdentity ? "border-plu-red/60" : "border-white/10")} />
                      {fieldError.regIdentity && <p className="text-[11px] text-plu-red/90 mt-1">{fieldError.regIdentity}</p>}
                      <p className="text-[10px] text-white/40 mt-1">Optional. Used for identity verification.</p>
                    </div>


                    <div>
                      <label className="block text-[10px] font-bold text-white/90 uppercase tracking-widest mb-1.5">Pathway</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" onClick={() => setRegPathway("UGANDA")} className={"py-2.5 rounded-xl text-sm font-bold transition " + (regPathway === "UGANDA" ? "bg-plu-yellow text-ink-900" : "bg-black/40 text-white/70 border border-white/10")}>Uganda</button>
                        <button type="button" onClick={() => setRegPathway("DIASPORA")} className={"py-2.5 rounded-xl text-sm font-bold transition " + (regPathway === "DIASPORA" ? "bg-plu-yellow text-ink-900" : "bg-black/40 text-white/70 border border-white/10")}>Diaspora</button>
                      </div>
                    </div>

                    {regPathway === "UGANDA" ? (
                      <>
                        <UgandaLocationSelect
                          value={regLocationObj}
                          onChange={setRegLocationObj}
                          errors={{
                            region: fieldError.regLocation,
                            district: fieldError.regLocation,
                            subCounty: fieldError.regSubCounty,
                            village: fieldError.regVillage,
                          }}
                        />
                      </>
                    ) : (
                      <>
                      <DiasporaLocationSelect
                        value={regDiaspora}
                        onChange={setRegDiaspora}
                      />
                      {fieldError.regCountry && <p role="alert" className="text-[11px] text-plu-red/90">{fieldError.regCountry}</p>}
                      </>
                    )}

                    <label className="flex items-start gap-2 cursor-pointer select-none pt-1">
                      <input type="checkbox" checked={regConsent} onChange={e => setRegConsent(e.target.checked)}
                        className="w-4 h-4 mt-0.5 rounded border-white/20 bg-black/40 accent-plu-yellow" />
                      <span className="text-xs text-white/60 leading-snug">
                        I agree to the <button type="button" onClick={() => setModal("terms")} className="text-plu-yellow/90 hover:text-plu-yellow underline">Terms</button> and <button type="button" onClick={() => setModal("privacy")} className="text-plu-yellow/90 hover:text-plu-yellow underline">Privacy Policy</button>
                      </span>
                    </label>
                    {fieldError.regConsent && <p className="text-[11px] text-plu-red/90">{fieldError.regConsent}</p>}

                    <button type="submit" disabled={busy}
                      className="w-full py-3.5 bg-plu-yellow text-ink-900 font-black text-sm uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 hover:bg-yellow-300 active:scale-[0.98] disabled:opacity-50 transition-all min-h-[48px]">
                      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <User className="w-4 h-4" />}
                      {busy ? "Creating..." : "Create Account"}
                    </button>
                  </form>
                )}


                {view === "success" && (
                  <div className="space-y-4">
                    <div className="text-center pt-2">
                      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-500/20 border-2 border-green-400/40 mb-3">
                        <CheckCircle2 className="w-8 h-8 text-green-400" />
                      </div>
                      <h2 className="text-xl font-black text-white mb-1">Account Created</h2>
                      <p className="text-sm text-white/60">Welcome to PLU Mobi</p>
                    </div>

                    {regSuccessPc && (
                      <div className="p-4 bg-plu-yellow/10 border border-plu-yellow/40 rounded-xl text-center">
                        <p className="text-[10px] text-plu-yellow uppercase tracking-widest font-bold mb-1">Your PC Number</p>
                        <p className="text-2xl font-black text-plu-yellow font-mono tracking-wider">{regSuccessPc}</p>
                        <p className="text-[10px] text-white/40 mt-1">Save this - it is your permanent member ID</p>
                      </div>
                    )}

                    <div className="bg-black/40 border border-white/20 border-white/10 rounded-xl p-4">
                      <p className="text-xs font-bold text-white uppercase tracking-wider mb-2">What happens next</p>
                      <ul className="space-y-2 text-xs text-white/70">
                        <li className="flex items-start gap-2">
                          <span className="text-plu-yellow mt-0.5">●</span>
                          <span>Your ID photo is under review. Approval typically takes up to 24 hours.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="text-plu-yellow mt-0.5">●</span>
                          <span>Write down your PC number and PIN. You need them to sign in.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="text-plu-yellow mt-0.5">●</span>
                          <span>Once your photo is approved, your PLU card will be issued.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="text-plu-yellow mt-0.5">●</span>
                          <span>You can access your dashboard right now to see your card status.</span>
                        </li>
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate("/dashboard")}
                      className="w-full py-3.5 bg-plu-yellow text-ink-900 font-black text-sm uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 hover:bg-yellow-300 active:scale-[0.98] transition-all min-h-[48px]"
                    >
                      Continue to Dashboard
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
                {view === "mfa" && (
                  <form onSubmit={submitMfa} className="space-y-4" noValidate>
                    <div>
                      <h2 className="text-lg font-bold text-white mb-1">Two-factor verification</h2>
                      <p className="text-xs text-white/60 mb-4">Enter the 6-digit code from your authenticator app, or a backup code.</p>
                      <input
                        ref={mfaRef} aria-label="Two-factor code or backup code" type="text" inputMode="numeric" autoComplete="one-time-code"
                        maxLength={8} value={mfaCode}
                        onChange={e => setMfaCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8))}
                        placeholder="000000"
                        className="w-full px-4 py-3.5 bg-black/40 border border-white/20 border-white/10 rounded-xl text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-plu-yellow text-center text-2xl tracking-[0.5em] font-mono"
                        required
                      />
                    </div>
                    <button type="submit" disabled={busy || mfaCode.length < 6}
                      className="w-full py-3.5 bg-plu-yellow text-ink-900 font-black text-sm uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 hover:bg-yellow-300 active:scale-[0.98] disabled:opacity-50 transition-all min-h-[48px]">
                      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                      {busy ? "Verifying..." : "Verify"}
                    </button>
                    <button type="button" onClick={() => { setView("login"); setMfaCode(""); setMfaToken(""); setError(""); }}
                      className="w-full text-xs text-white/60 hover:text-white transition flex items-center justify-center gap-1">
                      <ArrowLeft className="w-3 h-3" /> Back to sign in
                    </button>
                  </form>
                )}

                {view === "forgot" && (
                  <form onSubmit={submitForgot} className="space-y-4" noValidate>
                    <div>
                      <h2 className="text-lg font-bold text-white mb-1">Reset your PIN</h2>
                      <p className="text-xs text-white/60 mb-4">Enter the phone number or email on your account. We will send a reset code.</p>
                      <input type="text" aria-label="Phone number or email on your account" value={identifier} onChange={e => setIdentifier(e.target.value)} placeholder="Phone or email" maxLength={50} required
                        className="w-full px-4 py-3.5 bg-black/40 border border-white/20 border-white/10 rounded-xl text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-plu-yellow text-sm" />
                    </div>
                    <button type="submit" disabled={busy}
                      className="w-full py-3.5 bg-plu-yellow text-ink-900 font-black text-sm uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 hover:bg-yellow-300 active:scale-[0.98] disabled:opacity-50 transition-all min-h-[48px]">
                      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                      {busy ? "Sending..." : "Send Reset Code"}
                    </button>
                    <button type="button" onClick={() => { setView("login"); setError(""); setSuccess(""); }}
                      className="w-full text-xs text-white/60 hover:text-white transition flex items-center justify-center gap-1">
                      <ArrowLeft className="w-3 h-3" /> Back to sign in
                    </button>
                  </form>
                )}

                {view === "reset" && (
                  <form onSubmit={submitReset} className="space-y-4" noValidate>
                    <div>
                      <h2 className="text-lg font-bold text-white mb-1">Enter reset code</h2>
                      <p className="text-xs text-white/60 mb-4">Paste the code from your email, then choose a new 6-digit PIN.</p>
                      <input type="text" aria-label="Reset code" value={resetToken} onChange={e => setResetToken(e.target.value.trim())} placeholder="Reset code" required
                        className="w-full mb-3 px-4 py-3.5 bg-black/40 border border-white/20 border-white/10 rounded-xl text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-plu-yellow text-sm font-mono" />
                      <div className="relative">
                        <input type={showNewPin ? "text" : "password"} aria-label="New 6-digit PIN" inputMode="numeric" maxLength={6}
                          value={newPin} onChange={e => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                          placeholder="New 6-digit PIN" required
                          className="w-full px-4 pr-11 py-3.5 bg-black/40 border border-white/20 border-white/10 rounded-xl text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-plu-yellow text-sm tracking-widest" />
                        <button type="button" onClick={() => setShowNewPin(!showNewPin)} aria-label="Toggle PIN visibility"
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-plu-yellow transition p-1">
                          {showNewPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <button type="submit" disabled={busy || newPin.length !== 6 || !resetToken}
                      className="w-full py-3.5 bg-plu-yellow text-ink-900 font-black text-sm uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 hover:bg-yellow-300 active:scale-[0.98] disabled:opacity-50 transition-all min-h-[48px]">
                      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                      {busy ? "Updating..." : "Set New PIN"}
                    </button>
                    <button type="button" onClick={() => { setView("login"); setError(""); setSuccess(""); }}
                      className="w-full text-xs text-white/60 hover:text-white transition flex items-center justify-center gap-1">
                      <ArrowLeft className="w-3 h-3" /> Back to sign in
                    </button>
                  </form>
                )}
              </div>

              {view === "login" && (
                <>
                  <div className="mt-4 flex items-center justify-center gap-4 text-[10px] text-white/40">
                    <button type="button" onClick={() => setModal("privacy")} className="hover:text-plu-yellow transition py-2 px-1">Privacy</button>
                    <span className="w-0.5 h-0.5 bg-transparent/30 rounded-full"></span>
                    <button type="button" onClick={() => setModal("terms")} className="hover:text-plu-yellow transition py-2 px-1">Terms</button>
                    <span className="w-0.5 h-0.5 bg-transparent/30 rounded-full"></span>
                    <button type="button" onClick={() => setModal("support")} className="hover:text-plu-yellow transition py-2 px-1">Support</button>
                  </div>
                  <p className="text-center text-[9px] text-white/25 mt-4 tracking-[0.2em] uppercase">
                    © 2026 Patriotic League of Uganda
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {!showLogin && (
        <>
          <button type="button" onClick={() => { sessionStorage.setItem("plu_splash_seen", "1"); setShowLogin(true); }}
            className="absolute top-4 right-4 z-[60] px-4 py-2 min-h-[44px] rounded-full bg-black/70 text-white text-sm font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-yellow">
            Skip intro
          </button>
          <div className={"absolute top-0 left-0 right-0 h-1/2 bg-[#e9e4da] overflow-hidden transition-transform duration-1000 ease-in-out z-40 " + (exiting ? "-translate-y-full" : "translate-y-0")}>
            <div className="absolute inset-0" style={{ animation: "pluPush 10s ease-out forwards" }}>
              <img src="/splash/mk-portrait.jpg" alt="Gen. Muhoozi" className="w-full h-full object-cover object-top" />
            </div>
          </div>
          <div className={"absolute bottom-0 left-0 right-0 h-1/2 bg-[#ffff01] flex items-center justify-center overflow-hidden transition-transform duration-1000 ease-in-out z-40 " + (exiting ? "translate-y-full" : "translate-y-0")}>
            <div className="relative w-[70%] max-w-[300px] aspect-[382/523]" style={{ animation: "pluDrift 10s ease-out forwards" }}>
              <img src="/splash/layers/ribbon.png" alt="" className="absolute top-[10%] left-[15%] w-[72%]" style={{ animation: "pluWipeX 1s ease-out 0.5s both" }} />
              <img src="/splash/layers/lion.png" alt="" className="absolute top-[27%] left-[20%] w-[62%]" style={{ animation: "pluLionIn 1.5s ease-out 1s both" }} />
              <img src="/splash/layers/line1.png" alt="" className="absolute top-[59%] left-[10%] w-[79%]" style={{ animation: "pluUp 1s ease-out 2.5s both" }} />
              <img src="/splash/layers/line2.png" alt="" className="absolute top-[71%] left-[18%] w-[65%]" style={{ animation: "pluUp 1s ease-out 3s both" }} />
              <img src="/splash/layers/line3.png" alt="" className="absolute top-[86%] left-[25%] w-[54%]" style={{ animation: "pluUp 1s ease-out 3.5s both" }} />
            </div>
          </div>
          <div className={"absolute top-1/2 left-0 right-0 h-2 -mt-1 bg-black/10 transition-opacity duration-500 z-50 " + (exiting ? "opacity-0" : "opacity-100")}>
            <div className="h-full bg-gradient-to-r from-black via-yellow-400 to-red-600" style={{ animation: "loadBar 10s linear forwards" }}></div>
          </div>
        </>
      )}

            {PolicyModal()}
      <style>{`
        .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
        @keyframes pluPush { to { transform: scale(1.22); } }
        @keyframes pluDrift { to { transform: scale(1.07); } }
        @keyframes pluWipeX { 0% { clip-path: inset(0 100% 0 0); } 100% { clip-path: inset(0 0 0 0); } }
        @keyframes pluLionIn { 0% { clip-path: inset(100% 0 0); transform: translateY(14px) scale(1.05); } 100% { clip-path: inset(0 0 0 0); transform: translateY(0) scale(1); } }
        @keyframes pluUp { 0% { transform: translateY(100%); opacity: 0; } 100% { transform: translateY(0); opacity: 1; } }
        @keyframes loadBar { 0% { width: 0%; } 100% { width: 100%; } }
        @keyframes loginFadeIn { 0% { opacity: 0; } 100% { opacity: 1; } }
        @keyframes slideUp { 0% { opacity: 0; transform: translateY(30px); } 100% { opacity: 1; transform: translateY(0); } }
        @keyframes kenBurns { 0% { transform: scale(1) translate(0, 0); } 100% { transform: scale(1.15) translate(-2%, -1%); } }
        @media (prefers-reduced-motion: reduce) { .plu-splash *, .plu-splash { animation: none !important; transition: none !important; } }
        @keyframes shake { 0%,100%{transform:translateX(0)} 10%,30%,50%,70%,90%{transform:translateX(-5px)} 20%,40%,60%,80%{transform:translateX(5px)} }
      `}</style>
    </div>
  );
}


