import { useMemo, useState } from "react";
import { REGIONS, districtsOf, countiesOf, subcountiesOf, districtCount } from "../data/uganda";
import { ChevronRight, ChevronLeft, MapPin, Check, Search } from "lucide-react";

export interface UgandaLocation {
  region: string;
  district: string;
  county: string;
  subCounty: string;
  parish: string;
  village: string;
  country?: string;
}

interface Props {
  value: UgandaLocation;
  onChange: (v: UgandaLocation) => void;
  errors?: Partial<Record<keyof UgandaLocation, string>>;
}

type Step = "region" | "district" | "county" | "subcounty" | "details";

export default function UgandaLocationSelect({ value, onChange, errors = {} }: Props) {
  const [step, setStep] = useState<Step>(value.region ? (value.district ? (value.subCounty ? "details" : "subcounty") : "district") : "region");
  const [q, setQ] = useState("");

  const districts = useMemo(() => (value.region ? districtsOf(value.region) : []), [value.region]);
  const counties = useMemo(() => (value.district ? countiesOf(value.district) : []), [value.district]);
  const subs = useMemo(() => (value.county ? subcountiesOf(value.county) : []), [value.county]);

  function set<K extends keyof UgandaLocation>(k: K, v: UgandaLocation[K]) {
    const next = { ...value, [k]: v };
    if (k === "region") { next.district = ""; next.county = ""; next.subCounty = ""; next.parish = ""; next.village = ""; }
    if (k === "district") { next.county = ""; next.subCounty = ""; next.parish = ""; next.village = ""; }
    if (k === "county") { next.subCounty = ""; next.parish = ""; next.village = ""; }
    onChange(next);
  }

  const card = "w-full flex items-center justify-between gap-2 px-4 py-3.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-plu-yellow/40 transition text-left";
  const title = "text-[10px] font-black text-plu-yellow uppercase tracking-[0.2em] mb-2";

  const header = (
    <div className="flex items-center justify-between mb-3">
      <div className="flex items-center gap-2">
        <MapPin className="w-4 h-4 text-plu-yellow" />
        <p className="text-xs font-black text-white/80 uppercase tracking-wider">Your location</p>
      </div>
      <p className="text-[10px] text-white/40">
        {value.region ? value.region : "Region"} {value.district ? " > " + value.district : ""} {value.subCounty ? " > " + value.subCounty : ""}
      </p>
    </div>
  );

  // REGION STEP
  if (step === "region") {
    return (
      <div>
        {header}
        <p className={title}>Select your region</p>
        <div className="grid grid-cols-2 gap-2">
          {REGIONS.map(r => (
            <button key={r} type="button" onClick={() => { set("region", r); setStep("district"); }} className={card}>
              <div>
                <p className="text-sm font-bold text-white">{r}</p>
                <p className="text-[10px] text-white/40">{districtCount(r)} districts</p>
              </div>
              <ChevronRight className="w-4 h-4 text-white/40" />
            </button>
          ))}
        </div>
        {errors.region && <p className="text-[10px] text-plu-red/90 mt-2">{errors.region}</p>}
      </div>
    );
  }

  // DISTRICT STEP
  if (step === "district") {
    const filtered = districts.filter(d => d.toLowerCase().includes(q.toLowerCase()));
    return (
      <div>
        {header}
        <button type="button" onClick={() => { setStep("region"); set("region", ""); }} className="text-[10px] text-white/60 hover:text-white mb-2 inline-flex items-center gap-1">
          <ChevronLeft className="w-3 h-3" /> Change region
        </button>
        <p className={title}>District in {value.region}</p>
        <div className="relative mb-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
          <input aria-label={"Search district in " + value.region} value={q} onChange={e => setQ(e.target.value)} placeholder="Search district" className="w-full pl-9 pr-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder:text-white/25" />
        </div>
        <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
          {filtered.map(d => (
            <button key={d} type="button" onClick={() => { set("district", d); setStep("county"); }} className={card}>
              <p className="text-sm font-bold text-white">{d}</p>
              <ChevronRight className="w-4 h-4 text-white/40" />
            </button>
          ))}
          {filtered.length === 0 && <p className="text-xs text-white/40 text-center py-4">No district matches "{q}"</p>}
        </div>
        {errors.district && <p className="text-[10px] text-plu-red/90 mt-2">{errors.district}</p>}
      </div>
    );
  }

  // COUNTY STEP
  if (step === "county") {
    const hasCounties = counties.length > 0;
    return (
      <div>
        {header}
        <button type="button" onClick={() => setStep("district")} className="text-[10px] text-white/60 hover:text-white mb-2 inline-flex items-center gap-1">
          <ChevronLeft className="w-3 h-3" /> Change district
        </button>
        <p className={title}>County in {value.district}</p>
        {hasCounties ? (
          <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
            {counties.map(c => (
              <button key={c} type="button" onClick={() => { set("county", c); setStep("subcounty"); }} className={card}>
                <p className="text-sm font-bold text-white">{c}</p>
                <ChevronRight className="w-4 h-4 text-white/40" />
              </button>
            ))}
          </div>
        ) : (
          <div>
            <input aria-label="County"
              className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-plu-yellow"
              placeholder="Type your county"
              value={value.county}
              onChange={e => set("county", e.target.value)}
            />
            <button type="button" onClick={() => setStep("subcounty")} className="mt-2 w-full py-2.5 bg-plu-yellow text-ink-900 font-bold text-sm rounded-xl">
              Continue
            </button>
          </div>
        )}
      </div>
    );
  }

  // SUBCOUNTY STEP
  if (step === "subcounty") {
    const hasSubs = subs.length > 0;
    return (
      <div>
        {header}
        <button type="button" onClick={() => setStep("county")} className="text-[10px] text-white/60 hover:text-white mb-2 inline-flex items-center gap-1">
          <ChevronLeft className="w-3 h-3" /> Change county
        </button>
        <p className={title}>Sub-county {value.county ? "in " + value.county : ""}</p>
        {hasSubs ? (
          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 mb-3">
            {subs.map(s => (
              <button key={s} type="button" onClick={() => { set("subCounty", s); setStep("details"); }} className={card}>
                <p className="text-sm font-bold text-white">{s}</p>
                <ChevronRight className="w-4 h-4 text-white/40" />
              </button>
            ))}
          </div>
        ) : null}
        <div>
          <label className="block text-[10px] font-bold text-white/50 uppercase tracking-widest mb-1.5">Sub-county *</label>
          <input aria-label="Sub-county"
            className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-plu-yellow"
            placeholder="Type your sub-county"
            value={value.subCounty}
            onChange={e => set("subCounty", e.target.value)}
          />
          {errors.subCounty && <p className="text-[10px] text-plu-red/90 mt-1">{errors.subCounty}</p>}
        </div>
        <button type="button" onClick={() => setStep("details")} disabled={!value.subCounty.trim()} className="mt-3 w-full py-2.5 bg-plu-yellow text-ink-900 font-bold text-sm rounded-xl disabled:opacity-40">
          Continue
        </button>
      </div>
    );
  }

  // DETAILS STEP (parish + village) + summary
  return (
    <div>
      {header}
      <button type="button" onClick={() => setStep("subcounty")} className="text-[10px] text-white/60 hover:text-white mb-2 inline-flex items-center gap-1">
        <ChevronLeft className="w-3 h-3" /> Change sub-county
      </button>

      <div className="bg-emerald-500/10 border border-emerald-400/30 rounded-xl p-3 mb-3 flex items-start gap-2">
        <Check className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
        <div className="text-[11px] text-emerald-200 leading-snug">
          <p className="font-bold">{value.region} &gt; {value.district}</p>
          <p className="text-emerald-300/80">{value.county ? value.county + " > " : ""}{value.subCounty}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[10px] font-bold text-white/50 uppercase tracking-widest mb-1.5">Parish</label>
          <input aria-label="Parish" className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder:text-white/25" placeholder="Optional" value={value.parish} onChange={e => set("parish", e.target.value)} />
        </div>
        <div>
          <label className="block text-[10px] font-bold text-white/50 uppercase tracking-widest mb-1.5">Village *</label>
          <input aria-label="Village" className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder:text-white/25" placeholder="Type village" value={value.village} onChange={e => set("village", e.target.value)} />
          {errors.village && <p className="text-[10px] text-plu-red/90 mt-1">{errors.village}</p>}
        </div>
      </div>
    </div>
  );
}
