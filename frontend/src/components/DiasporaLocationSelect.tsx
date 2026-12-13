import { useMemo, useState } from "react";
import { COUNTRIES, COUNTRY_REGIONS, countriesByRegion, findCountry, searchCountries } from "../data/countries";
import { DISTRICTS, regionOfDistrict } from "../data/uganda";
import { ChevronRight, ChevronLeft, MapPin, Check, Search, Globe, User } from "lucide-react";

export interface DiasporaLocation {
  countryCode: string;
  city: string;
  regionState: string;
  postalCode: string;
  streetAddress: string;
  originDistrict: string;
  emergencyName: string;
  emergencyPhone: string;
}

interface Props {
  value: DiasporaLocation;
  onChange: (v: DiasporaLocation) => void;
  errors?: Partial<Record<keyof DiasporaLocation, string>>;
}

type Step = "country" | "address" | "origin" | "emergency";

export default function DiasporaLocationSelect({ value, onChange, errors = {} }: Props) {
  const [step, setStep] = useState<Step>(
    !value.countryCode ? "country" : !value.city ? "address" : !value.originDistrict ? "origin" : "emergency"
  );
  const [q, setQ] = useState("");

  const country = useMemo(() => findCountry(value.countryCode), [value.countryCode]);
  const filtered = useMemo(() => searchCountries(q), [q]);

  function set<K extends keyof DiasporaLocation>(k: K, v: DiasporaLocation[K]) {
    const next = { ...value, [k]: v };
    if (k === "countryCode") { next.city = ""; next.regionState = ""; next.postalCode = ""; next.streetAddress = ""; }
    onChange(next);
  }

  const card = "w-full flex items-center justify-between gap-2 px-4 py-3.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-plu-yellow/40 transition text-left";
  const input = "w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-plu-yellow";
  const label = "block text-[10px] font-bold text-white/50 uppercase tracking-widest mb-1.5";
  const err = "text-[10px] text-plu-red/90 mt-1";

  const header = (
    <div className="flex items-center justify-between mb-3">
      <div className="flex items-center gap-2">
        <Globe className="w-4 h-4 text-plu-yellow" />
        <p className="text-xs font-black text-white/80 uppercase tracking-wider">Diaspora details</p>
      </div>
      <p className="text-[10px] text-white/40">
        {country ? country.name : "Country"}{value.city ? " > " + value.city : ""}
      </p>
    </div>
  );

  if (step === "country") {
    return (
      <div>
        {header}
        <p className="text-[10px] font-black text-plu-yellow uppercase tracking-[0.2em] mb-2">Country of residence *</p>
        <div className="relative mb-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
          <input aria-label="Search country of residence" value={q} onChange={e => setQ(e.target.value)} placeholder="Search country" className={input + " pl-9"} />
        </div>
        <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
          {COUNTRY_REGIONS.map(region => {
            const list = filtered.filter(c => c.region === region);
            if (list.length === 0) return null;
            return (
              <div key={region}>
                <p className="text-[9px] font-black text-white/30 uppercase tracking-[0.2em] px-1 py-1.5">{region}</p>
                {list.map(c => (
                  <button key={c.code} type="button" onClick={() => { set("countryCode", c.code); setStep("address"); }} className={card}>
                    <div>
                      <p className="text-sm font-bold text-white">{c.name}</p>
                      <p className="text-[10px] text-white/40">{c.dial} · {c.postal}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-white/40" />
                  </button>
                ))}
              </div>
            );
          })}
          {filtered.length === 0 && <p className="text-xs text-white/40 text-center py-4">No country matches "{q}"</p>}
        </div>
        {errors.countryCode && <p className={err}>{errors.countryCode}</p>}
      </div>
    );
  }

  if (step === "address") {
    return (
      <div>
        {header}
        <button type="button" onClick={() => setStep("country")} className="text-[10px] text-white/60 hover:text-white mb-2 inline-flex items-center gap-1">
          <ChevronLeft className="w-3 h-3" /> Change country
        </button>
        <p className="text-[10px] font-black text-plu-yellow uppercase tracking-[0.2em] mb-2">Address in {country?.name}</p>
        <div className="space-y-2.5">
          <div>
            <label className={label}>City / Town *</label>
            <input aria-label="City / Town" className={input} placeholder="e.g. London" value={value.city} onChange={e => set("city", e.target.value)} />
            {errors.city && <p className={err}>{errors.city}</p>}
          </div>
          <div>
            <label className={label}>Region / State / Province</label>
            <input aria-label="Region / State / Province" className={input} placeholder="e.g. Greater London" value={value.regionState} onChange={e => set("regionState", e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={label}>{country?.postal || "Postal code"}</label>
              <input aria-label={country?.postal || "Postal code"} className={input} placeholder="e.g. E1 6AN" value={value.postalCode} onChange={e => set("postalCode", e.target.value)} />
            </div>
            <div>
              <label className={label}>Street address</label>
              <input aria-label="Street address" className={input} placeholder="Optional" value={value.streetAddress} onChange={e => set("streetAddress", e.target.value)} />
            </div>
          </div>
        </div>
        <button type="button" onClick={() => setStep("origin")} disabled={!value.city.trim()} className="mt-3 w-full py-2.5 bg-plu-yellow text-ink-900 font-bold text-sm rounded-xl disabled:opacity-40">
          Continue
        </button>
      </div>
    );
  }

  if (step === "origin") {
    const districts = DISTRICTS.map(d => d.name).sort();
    return (
      <div>
        {header}
        <button type="button" onClick={() => setStep("address")} className="text-[10px] text-white/60 hover:text-white mb-2 inline-flex items-center gap-1">
          <ChevronLeft className="w-3 h-3" /> Change address
        </button>
        <p className="text-[10px] font-black text-plu-yellow uppercase tracking-[0.2em] mb-1">Origin district in Uganda *</p>
        <p className="text-[10px] text-white/40 mb-2">Where you come from in Uganda (your home constituency)</p>
        <select aria-label="Origin district in Uganda" className={input} value={value.originDistrict} onChange={e => set("originDistrict", e.target.value)}>
          <option value="">Select district</option>
          {districts.map(d => <option key={d} value={d} className="bg-ink-900">{d}</option>)}
        </select>
        {errors.originDistrict && <p className={err}>{errors.originDistrict}</p>}
        <button type="button" onClick={() => setStep("emergency")} disabled={!value.originDistrict} className="mt-3 w-full py-2.5 bg-plu-yellow text-ink-900 font-bold text-sm rounded-xl disabled:opacity-40">
          Continue
        </button>
      </div>
    );
  }

  // emergency + summary
  return (
    <div>
      {header}
      <button type="button" onClick={() => setStep("origin")} className="text-[10px] text-white/60 hover:text-white mb-2 inline-flex items-center gap-1">
        <ChevronLeft className="w-3 h-3" /> Change origin district
      </button>

      <div className="bg-emerald-500/10 border border-emerald-400/30 rounded-xl p-3 mb-3 flex items-start gap-2">
        <Check className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
        <div className="text-[11px] text-emerald-200 leading-snug">
          <p className="font-bold">{country?.name} · {value.city}</p>
          <p className="text-emerald-300/80">Origin: {value.originDistrict} ({regionOfDistrict(value.originDistrict) || "-"})</p>
        </div>
      </div>

      <div className="space-y-2.5">
        <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em]">Emergency contact (optional)</p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={label}>Full name</label>
            <input aria-label="Full name" className={input} placeholder="Contact name" value={value.emergencyName} onChange={e => set("emergencyName", e.target.value)} />
          </div>
          <div>
            <label className={label}>Phone</label>
            <input aria-label="Phone" className={input} placeholder="+256 ..." value={value.emergencyPhone} onChange={e => set("emergencyPhone", e.target.value)} />
          </div>
        </div>
      </div>
    </div>
  );
}
