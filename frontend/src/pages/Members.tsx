import { PageHeader } from "../components/ui/PageHeader";
import { PLUCard } from "../components/PLUCard";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonList } from "../components/ui/Skeleton";
import { Search, UserCheck, MapPin, Phone, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch } from "../lib/apiBase";

interface MemberRow {
  id: string;
  name: string;
  pcNumber: string;
  phone: string | null;
  location: string;
  status: string;
  isAdmin: boolean;
}

export default function Members() {
  const [search, setSearch] = useState("");
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch("/admin/users?limit=100");
        if (res.status === 401 || res.status === 403) throw new Error("Only administrators can view the member directory.");
        if (!res.ok) throw new Error(`Could not load members (${res.status}).`);
        const data = await res.json();
        if (!cancelled) setMembers(Array.isArray(data.users) ? data.users : []);
      } catch (err: any) {
        if (!cancelled) setError(err?.name === "AbortError" ? "The server took too long to respond." : err?.message || "Could not load members.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const q = search.toLowerCase();
  const filtered = members.filter(m =>
    m.name.toLowerCase().includes(q) ||
    m.pcNumber.toLowerCase().includes(q)
  );

  return (
    <PageHeader title="Members" description="PLU Directory">
      <div className="w-full max-w-md mx-auto px-4 pt-4 pb-32">

        {/* Search Bar */}
        <div className="relative mb-6">
          <Search aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
          <input
            aria-label="Search members by name or PC number"
            type="text"
            placeholder="Search by name or PC Number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-12 pr-4 py-3.5 bg-white border border-gray-300 rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-yellow shadow-sm"
          />
        </div>

        {loading && <SkeletonList rows={5} label="Loading members" />}
        {!loading && error && (
          <p role="alert" className="text-sm text-center text-error bg-error/10 border border-error/30 rounded-xl p-4">{error}</p>
        )}
        {!loading && !error && filtered.length === 0 && (
          <EmptyState title={search ? "No matching members" : "No members yet"} description={search ? "Try a different name or PC number." : undefined} />
        )}

        {/* Directory List */}
        <div className="flex flex-col gap-3">
          {filtered.map((m) => (
            <PLUCard key={m.id} member={m} variant="compact" />
          ))}
        </div>
      </div>
    </PageHeader>
  );
}
