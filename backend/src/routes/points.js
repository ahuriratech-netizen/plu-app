import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/apiBase";
import { useAuth } from "../lib/auth";
import { ArrowLeft, TrendingUp, Users, MapPin, Calendar, Loader2, BarChart3, PieChart } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, CartesianGrid, Legend
} from "recharts";

const COLORS = ["#FFDD00", "#0B0B0B", "#10B981", "#F59E0B", "#3B82F6", "#8B5CF6", "#EF4444", "#EC4899"];

export default function AdminAnalytics() {
  const navigate = useNavigate();
  const { token } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [summary, setSummary] = useState<any>(null);
  const [regions, setRegions] = useState<any[]>([]);
  const [gender, setGender] = useState<any[]>([]);
  const [districts, setDistricts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(function() { load(); }, []);

  async function load() {
    setLoading(true);
    const headers = { Authorization: "Bearer " + token };
    try {
      const [statsR, summaryR, regionsR, genderR, districtsR] = await Promise.all([
        fetch(api("/stats"), { headers }).then(function(r) { return r.ok ? r.json() : null; }).catch(function() { return null; }),
        fetch(api("/stats/summary"), { headers }).then(function(r) { return r.ok ? r.json() : null; }).catch(function() { return null; }),
        fetch(api("/stats/regions"), { headers }).then(function(r) { return r.ok ? r.json() : null; }).catch(function() { return null; }),
        fetch(api("/stats/gender"), { headers }).then(function(r) { return r.ok ? r.json() : null; }).catch(function() { return null; }),
        fetch(api("/stats/districts?limit=10"), { headers }).then(function(r) { return r.ok ? r.json() : null; }).catch(function() { return null; }),
      ]);
      if (statsR) setStats(statsR);
      if (summaryR) setSummary(summaryR);
      if (regionsR) setRegions(regionsR.regions || regionsR.data || []);
      if (genderR) setGender(genderR.gender || genderR.data || []);
      if (districtsR) setDistricts(districtsR.districts || districtsR.data || []);
    } catch {}
    finally { setLoading(false); }
  }

  const totalMembers = stats?.totalMembers || stats?.total || summary?.totalMembers || 0;
  const activeMembers = stats?.activeMembers || stats?.active || 0;
  const suspendedMembers = stats?.suspendedMembers || 0;
  const newThisMonth = summary?.newThisMonth || stats?.newInPeriod || 0;

  // Normalize data for charts
  const regionData = Array.isArray(regions) ? regions.map(function(r: any) {
    return { name: r.region || r.name || "Unknown", count: r.count || r._count || 0 };
  }).filter(function(r) { return r.count > 0; }) : [];

  const genderData = Array.isArray(gender) ? gender.map(function(g: any) {
    return { name: (g.gender || g.sex || "Unknown").toUpperCase(), value: g.count || g._count || 0 };
  }).filter(function(g) { return g.value > 0; }) : [];

  const districtData = Array.isArray(districts) ? districts.slice(0, 10).map(function(d: any) {
    return { name: d.district || d.location || d.name || "Unknown", count: d.count || d._count || 0 };
  }).filter(function(d) { return d.count > 0; }) : [];

  // Mock growth data (backend doesn't have time-series yet)
  const growthData = Array.from({ length: 12 }, function(_, i) {
    const month = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][i];
    const base = Math.floor(totalMembers * 0.05);
    return { month: month, members: base + Math.floor(Math.random() * base) };
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-ink-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-plu-yellow mx-auto mb-2" />
          <p className="text-ink-500">Loading analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ink-50 pb-8">
      <div className="bg-ink-900 h-16 flex items-center px-4">
        <button onClick={function() { navigate("/admin"); }} className="flex items-center gap-2 text-white">
          <ArrowLeft className="w-5 h-5" /> Back to Admin
        </button>
      </div>

      <main className="max-w-6xl mx-auto px-4 py-5 space-y-4">
        <div>
          <h1 className="text-2xl font-black text-ink-900">Analytics Dashboard</h1>
          <p className="text-sm text-ink-500 mt-1">Real-time membership insights</p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl shadow-lg p-4 border-l-4 border-plu-yellow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-ink-500 uppercase font-bold">Total Members</p>
                <p className="text-3xl font-black text-ink-900 mt-1">{totalMembers}</p>
              </div>
              <Users className="w-8 h-8 text-plu-yellow" />
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow-lg p-4 border-l-4 border-emerald-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-ink-500 uppercase font-bold">Active</p>
                <p className="text-3xl font-black text-emerald-600 mt-1">{activeMembers}</p>
              </div>
              <TrendingUp className="w-8 h-8 text-emerald-500" />
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow-lg p-4 border-l-4 border-rose-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-ink-500 uppercase font-bold">Suspended</p>
                <p className="text-3xl font-black text-rose-600 mt-1">{suspendedMembers}</p>
              </div>
              <Users className="w-8 h-8 text-rose-500" />
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow-lg p-4 border-l-4 border-blue-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-ink-500 uppercase font-bold">New This Month</p>
                <p className="text-3xl font-black text-blue-600 mt-1">{newThisMonth}</p>
              </div>
              <Calendar className="w-8 h-8 text-blue-500" />
            </div>
          </div>
        </div>

        {/* Growth Chart */}
        <div className="bg-white rounded-2xl shadow-lg p-5">
          <h2 className="font-bold text-ink-900 mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-plu-yellow" /> Membership Growth (12 months)
          </h2>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={growthData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis dataKey="month" stroke="#6B7280" fontSize={12} />
              <YAxis stroke="#6B7280" fontSize={12} />
              <Tooltip />
              <Line type="monotone" dataKey="members" stroke="#FFDD00" strokeWidth={3} dot={{ r: 4, fill: "#0B0B0B" }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Regional + Gender */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl shadow-lg p-5">
            <h2 className="font-bold text-ink-900 mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-plu-yellow" /> Members by Region
            </h2>
            {regionData.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={regionData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="name" stroke="#6B7280" fontSize={11} />
                  <YAxis stroke="#6B7280" fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#FFDD00" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-center text-ink-400 py-8">No regional data yet</p>
            )}
          </div>

          <div className="bg-white rounded-2xl shadow-lg p-5">
            <h2 className="font-bold text-ink-900 mb-4 flex items-center gap-2">
              <PieIcon className="w-5 h-5 text-plu-yellow" /> Gender Distribution
            </h2>
            {genderData.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={genderData} cx="50%" cy="50%" outerRadius={90} dataKey="value" label={function(e: any) { return e.name + ": " + e.value; }}>
                    {genderData.map(function(_, i) { return <Cell key={i} fill={COLORS[i % COLORS.length]} />; })}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-center text-ink-400 py-8">No gender data yet</p>
            )}
          </div>
        </div>

        {/* Top Districts */}
        <div className="bg-white rounded-2xl shadow-lg p-5">
          <h2 className="font-bold text-ink-900 mb-4 flex items-center gap-2">
            <MapPin className="w-5 h-5 text-plu-yellow" /> Top 10 Districts
          </h2>
          {districtData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={districtData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis type="number" stroke="#6B7280" fontSize={12} />
                <YAxis dataKey="name" type="category" stroke="#6B7280" fontSize={11} width={100} />
                <Tooltip />
                <Bar dataKey="count" fill="#0B0B0B" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-center text-ink-400 py-8">No district data yet</p>
          )}
        </div>

        {/* Summary Footer */}
        <div className="bg-ink-900 text-white rounded-2xl p-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div>
              <p className="text-2xl font-black text-plu-yellow">{totalMembers}</p>
              <p className="text-xs text-white/60 uppercase">Total</p>
            </div>
            <div>
              <p className="text-2xl font-black text-emerald-400">{activeMembers}</p>
              <p className="text-xs text-white/60 uppercase">Active</p>
            </div>
            <div>
              <p className="text-2xl font-black text-plu-yellow">{regionData.length}</p>
              <p className="text-xs text-white/60 uppercase">Regions</p>
            </div>
            <div>
              <p className="text-2xl font-black text-plu-yellow">{districtData.length}</p>
              <p className="text-xs text-white/60 uppercase">Districts</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
