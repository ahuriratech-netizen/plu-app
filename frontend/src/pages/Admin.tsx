import { useState, useEffect } from "react";
import { PLUCard } from "../components/PLUCard";
import { apiFetch } from "../lib/apiBase";
import { useNavigate } from "react-router-dom";
import {
  Users, Clock, MapPin, AlertCircle, CheckCircle2, FileWarning,
  BarChart3, Bell, UserCog, Search, X, CalendarDays, Upload
} from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { Card, CardBody } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Alert } from "../components/ui/Alert";
import { SkeletonList } from "../components/ui/Skeleton";

interface Stats {
  totalMembers: number;
  pendingReviews: number;
  activeRegions: number;
  recentlyActive: { active: number; inactive: number };
}

interface MemberRow {
  id: string;
  pcNumber: string;
  name: string;
  phone: string | null;
  location: string;
  status: string;
  isAdmin: boolean;
  createdAt: string;
}

export default function Admin() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  const quickLinks = [
    { label: "Officers", path: "/admin/officers", icon: UserCog, color: "bg-blue-50 text-blue-600" },
    { label: "Approvals", path: "/admin/approvals", icon: CheckCircle2, color: "bg-green-50 text-green-600" },
    { label: "Analytics", path: "/admin/analytics", icon: BarChart3, color: "bg-purple-50 text-purple-600" },
    { label: "Activity", path: "/admin/alerts", icon: Bell, color: "bg-red-50 text-red-600" },
    { label: "Events", path: "/admin/events", icon: CalendarDays, color: "bg-amber-50 text-amber-700" },
    { label: "Bulk import", path: "/admin/bulk-import", icon: Upload, color: "bg-slate-100 text-slate-700" },
  ];

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        setError(null);

        const [statsRes, usersRes] = await Promise.all([
          apiFetch("/admin/stats"),
          apiFetch("/admin/users?limit=100"),
        ]);
        if (!statsRes.ok || !usersRes.ok) {
          const failed = !statsRes.ok ? statsRes : usersRes;
          const body = await failed.json().catch(() => ({}));
          throw new Error(body.error || `Request failed (${failed.status})`);
        }
        setStats(await statsRes.json());
        const usersData = await usersRes.json();
        setMembers(Array.isArray(usersData.users) ? usersData.users : []);

      } catch (err: any) {
        setError(err.message || "Failed to load admin data");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const filteredMembers = members.filter(m => 
    m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.pcNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (m.phone && m.phone.includes(searchQuery))
  );

  return (
    <PageHeader title="Admin Dashboard" description="Manage system and members" variant="admin">
      <div className="w-full max-w-md mx-auto px-4 pt-4 pb-28 animate-page-in">
        
        {/* Quick Links Grid */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          {quickLinks.map((ql, i) => (
            <button
              key={ql.label}
              onClick={() => navigate(ql.path)}
              className={`animate-fade-in-up animate-stagger-${i + 1} flex items-center gap-3 p-4 bg-surface border border-border rounded-xl hover:border-accent/40 hover:shadow-lg hover:-translate-y-1 transition-all duration-200 text-left group`}
            >
              <div className={`p-2.5 rounded-control ${ql.color} group-hover:scale-110 transition-transform duration-200`}>
                <ql.icon className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-text truncate">{ql.label}</p>
                <p className="text-xs text-muted mt-0.5">Manage</p>
              </div>
            </button>
          ))}
        </div>

        {error && <div className="mb-4"><Alert tone="error" title="Could not load admin data">{error}</Alert><div className="mt-2"><Button variant="secondary" size="sm" onClick={() => window.location.reload()}>Try again</Button></div></div>}

        {/* Stats Grid */}
        {stats && (
          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="animate-fade-in-up animate-stagger-5 flex flex-col p-4 bg-gradient-to-br from-surface to-surface-alt border border-border rounded-xl hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-2">
                <Users className="w-5 h-5 text-accent" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Total</span>
              </div>
              <p className="text-3xl font-black text-text">{stats.totalMembers}</p>
              <p className="text-xs text-muted mt-1">members</p>
            </div>
            
            <div className="animate-fade-in-up animate-stagger-6 flex flex-col p-4 bg-gradient-to-br from-surface to-surface-alt border border-border rounded-xl hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-2">
                <Clock className="w-5 h-5 text-warning" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Pending</span>
              </div>
              <p className="text-3xl font-black text-text">{stats.pendingReviews}</p>
              <p className="text-xs text-muted mt-1">photos</p>
            </div>

            <div className="animate-fade-in-up animate-stagger-6 flex flex-col p-4 bg-gradient-to-br from-surface to-surface-alt border border-border rounded-xl hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-2">
                <Users className="w-5 h-5 text-success" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Active</span>
              </div>
              <p className="text-3xl font-black text-text">{stats.recentlyActive.active}</p>
              <p className="text-xs text-muted mt-1">members</p>
            </div>

            <div className="animate-fade-in-up animate-stagger-6 flex flex-col p-4 bg-gradient-to-br from-surface to-surface-alt border border-border rounded-xl hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-2">
                <MapPin className="w-5 h-5 text-red-500" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Regions</span>
              </div>
              <p className="text-3xl font-black text-text">{stats.activeRegions}</p>
              <p className="text-xs text-muted mt-1">covered</p>
            </div>
          </div>
        )}

        {/* Pending Action Banner */}
        {stats && stats.pendingReviews > 0 && (
          <button
            onClick={() => navigate("/staff/review-queue")}
            className="w-full flex items-center justify-between p-4 bg-warning-light border border-warning/30 rounded-xl mb-6 hover:bg-warning/10 hover:shadow-sm transition-all animate-fade-in-up animate-stagger-6 group"
          >
            <div className="flex items-center gap-3 text-left">
              <div className="w-10 h-10 rounded-full bg-warning/20 flex items-center justify-center shrink-0">
                <FileWarning className="w-5 h-5 text-warning" />
              </div>
              <div>
                <p className="text-sm font-bold text-text">{stats.pendingReviews} photos awaiting review</p>
                <p className="text-xs text-muted mt-0.5">Tap to open the review queue and approve submissions.</p>
              </div>
            </div>
            <span className="text-warning font-bold text-sm whitespace-nowrap group-hover:translate-x-1 transition-transform">Open →</span>
          </button>
        )}

        {/* Members Directory */}
        <Card className="animate-fade-in-up animate-stagger-6 overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b border-border bg-surface-alt/50">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-muted" />
              <h3 className="text-sm font-bold text-text">Members Directory</h3>
            </div>
            <Badge tone="neutral">{stats ? `${stats.totalMembers.toLocaleString("en-US")} total` : `${members.length} shown`}</Badge>
          </div>
          
          <div className="p-4 border-b border-border">
            <div className="relative w-full">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-muted" />
              </div>
              <input aria-label="Search by name, PC number, or phone"
                type="text"
                placeholder="Search by name, PC number, or phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-9 py-2.5 bg-surface border border-border rounded-xl text-sm text-text placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/50 focus:border-accent transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted hover:text-text transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="divide-y divide-border">
            {loading ? (
              <div className="p-4"><SkeletonList rows={4} label="Loading members" /></div>
            ) : error ? (
              <div className="p-8 text-center text-muted text-sm">Members could not be loaded.</div>
            ) : filteredMembers.length === 0 ? (
              <div className="p-8 text-center text-muted text-sm">
                {searchQuery ? `No members found matching "${searchQuery}"` : "No members registered yet."}
              </div>
            ) : (
              filteredMembers.map((member) => (
                <div key={member.id} className="p-2">
                  <PLUCard member={member} variant="compact" />
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </PageHeader>
  );
}

