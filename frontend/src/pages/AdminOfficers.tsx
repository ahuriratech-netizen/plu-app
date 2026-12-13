import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Search, UserCog, Plus } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { Card, CardBody } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";

const OFFICERS = [
  { id: 1, poNumber: "PLU-NAT-001", name: "Kainerugaba Muhoozi", role: "National Chairman", level: "National", district: "Kampala", status: "ACTIVE" },
  { id: 2, poNumber: "PLU-NAT-002", name: "Justine Lumumba", role: "Secretary General", level: "National", district: "Kampala", status: "ACTIVE" },
  { id: 3, poNumber: "PLU-NAT-003", name: "Balaam Barugahara", role: "Youth Coordinator", level: "National", district: "Kampala", status: "ACTIVE" },
  { id: 4, poNumber: "PLU-NAT-004", name: "Sarah Nanyondo", role: "Women's League Chair", level: "National", district: "Wakiso", status: "ACTIVE" },
  { id: 5, poNumber: "PLU-REG-001", name: "Okot Michael", role: "Northern Coordinator", level: "Regional", district: "Gulu", status: "ACTIVE" },
  { id: 6, poNumber: "PLU-REG-002", name: "Nakato Sarah", role: "Central Coordinator", level: "Regional", district: "Kampala", status: "ACTIVE" },
  { id: 7, poNumber: "PLU-REG-003", name: "Wanyama Peter", role: "Eastern Coordinator", level: "Regional", district: "Mbale", status: "RETIRED" },
  { id: 8, poNumber: "PLU-DIS-001", name: "Ssekandi Joseph", role: "Kampala District Chair", level: "District", district: "Kampala", status: "ACTIVE" },
  { id: 9, poNumber: "PLU-DIS-002", name: "Nabukeera Aisha", role: "Wakiso District Chair", level: "District", district: "Wakiso", status: "ACTIVE" },
  { id: 10, poNumber: "PLU-DIS-003", name: "Odongo Patrick", role: "Gulu District Chair", level: "District", district: "Gulu", status: "ACTIVE" },
];

export default function AdminOfficers() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("all");

  const filtered = OFFICERS.filter(o => {
    if (level !== "all" && o.level.toLowerCase() !== level) return false;
    if (search && !(o.name + o.poNumber + o.role + o.district).toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const statusTone = (s: string) => s === "ACTIVE" ? "success" as const : s === "RETIRED" ? "neutral" as const : "warning" as const;
  const levelTone = (l: string) => l === "National" ? "error" as const : l === "Regional" ? "warning" as const : "neutral" as const;

  return (
    <div className="animate-page-in max-w-md mx-auto px-4 pt-4 pb-28">
      <PageHeader
        icon={<UserCog className="w-6 h-6" />}
        title="Officers Management"
        description="Manage national, regional and district leadership"
        actions={
          <>
            <Button variant="secondary" size="md" onClick={() => navigate("/admin")}>
              <ArrowLeft className="w-4 h-4" /> Back to Admin
            </Button>
            <Button size="md">
              <Plus className="w-4 h-4" /> Add Officer
            </Button>
          </>
        }
      />

      <Card className="mb-4">
        <CardBody>
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-subtle pointer-events-none" />
            <input aria-label="Search officers"
              placeholder="Search officers..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full h-11 pl-10 pr-3 bg-surface border border-border rounded-control text-sm text-text placeholder:text-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {["all", "national", "regional", "district"].map(lv => (
              <button
                key={lv}
                onClick={() => setLevel(lv)}
                className={"px-3 py-1.5 rounded-full text-xs font-bold capitalize transition " +
                  (level === lv ? "bg-[var(--plu-accent)] text-[var(--plu-accent-contrast)] shadow-sm" : "bg-surface-alt text-muted hover:bg-border")}
              >
                {lv === "all" ? "All Levels" : lv}
              </button>
            ))}
          </div>
        </CardBody>
      </Card>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt">
              <tr>
                <th className="text-left p-3 font-bold text-muted">PO #</th>
                <th className="text-left p-3 font-bold text-muted">Name</th>
                <th className="text-left p-3 font-bold text-muted">Role</th>
                <th className="text-left p-3 font-bold text-muted">Level</th>
                <th className="text-left p-3 font-bold text-muted">District</th>
                <th className="text-left p-3 font-bold text-muted">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(o => (
                <tr key={o.id} className="border-t border-border hover:bg-surface-alt/50 transition-colors">
                  <td className="p-3 font-mono text-xs text-muted">{o.poNumber}</td>
                  <td className="p-3 font-bold text-text">{o.name}</td>
                  <td className="p-3 text-muted">{o.role}</td>
                  <td className="p-3"><Badge tone={levelTone(o.level)}>{o.level}</Badge></td>
                  <td className="p-3 text-muted">{o.district}</td>
                  <td className="p-3"><Badge tone={statusTone(o.status)}>{o.status}</Badge></td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={6} className="p-8 text-center text-muted">No officers match your filters</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

