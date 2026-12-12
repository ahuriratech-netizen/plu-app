import { useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { PageHeader } from "../components/ui/PageHeader";
import { AlertTriangle, ShieldCheck, User, Activity, Award, MapPin, ChevronRight, FileWarning } from "lucide-react";

export default function Dashboard() {
  const navigate = useNavigate();
  const user = useAuth((state: any) => state.member);

  return (
    <PageHeader title="Home" description="PLU Dashboard">
      <div className="w-full max-w-md mx-auto px-4 pt-4 pb-28 animate-page-in">
        
        {/* HERO SECTION */}
        <div className="relative w-full h-[400px] rounded-3xl overflow-hidden mb-6 shadow-xl border border-gray-200/20">
          <img 
            src="/splash/mk-portrait.jpg" 
            alt="Gen. Muhoozi" 
            className="absolute inset-0 w-full h-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent" />
          
          <div className="absolute inset-0 flex flex-col justify-end p-6">
            <div className="flex items-center gap-2 mb-3">
              <img src="/plu-lion-logo.png" alt="PLU" className="w-8 h-8 rounded-full border border-[#E5B800]" />
              <div>
                <p className="text-[10px] font-bold text-[#E5B800] tracking-widest uppercase">Patriotic League</p>
                <p className="text-[9px] text-white/80 font-bold">One God · One People · One Army</p>
              </div>
            </div>
            
            <h1 className="text-3xl font-black text-white mb-2 drop-shadow-lg">
              Welcome back, {user?.name?.split(" ")[0] || "PLU Member"}
            </h1>
            <p className="text-sm text-gray-100 mb-6 drop-shadow-md font-medium leading-relaxed">
              To mobilise Ugandans to fulfil their civic duties as citizens of this land, for the benefit of society as a whole.
            </p>

            <button
              onClick={() => navigate("/corruption/report")}
              className="w-full flex items-center justify-center gap-3 py-4 bg-red-600 text-white font-bold text-sm rounded-xl shadow-lg mb-3"
            >
              <AlertTriangle size={20} />
              REPORT CORRUPTION
            </button>

            <button
              onClick={() => navigate("/verify")}
              className="w-full flex items-center justify-center gap-2 py-3 bg-white text-black font-bold text-sm rounded-xl shadow-lg"
            >
              <ShieldCheck size={18} />
              Verify Member
            </button>
          </div>
        </div>

        {/* STATS */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="flex flex-col items-start p-4 bg-white border border-gray-200 rounded-xl">
            <Activity className="w-5 h-5 text-[#E5B800] mb-2" />
            <span className="text-lg font-black text-gray-900">4</span>
            <span className="text-xs text-gray-500">Active Reports</span>
          </div>
          <div className="flex flex-col items-start p-4 bg-white border border-gray-200 rounded-xl">
            <User className="w-5 h-5 text-[#E5B800] mb-2" />
            <span className="text-lg font-black text-gray-900">Profile</span>
            <span className="text-xs text-gray-500">Manage Account</span>
          </div>
        </div>

        {/* RECENT ACTIVITY */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-gray-900">Recent Activity</h3>
            <span className="text-xs text-[#E5B800] font-bold">View All</span>
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-green-50 flex items-center justify-center shrink-0"><ShieldCheck size={14} className="text-green-600" /></div>
              <div><p className="text-sm font-medium text-gray-900">You verified 3 members today</p><p className="text-xs text-gray-500">2 hours ago</p></div>
            </div>
          </div>
        </div>
      </div>
    </PageHeader>
  );
}
