import { useLocation, useNavigate } from "react-router-dom";
import { Home, Settings as SettingsIcon, Shield, Users, AlertTriangle, LayoutGrid } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useRole } from "../lib/useRole";

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAdmin } = useRole();
  const member = useAuth((st: any) => st.member);
  if (location.pathname === "/" || location.pathname === "/login" || location.pathname === "/splash" || location.pathname === "/register") return null;

  const signedIn = !!member;
  const tabs = [
    { label: signedIn ? "Home" : "Sign in", path: signedIn ? "/dashboard" : "/", icon: Home },
    { label: "Members", path: "/members", icon: Users, adminOnly: true },
    { label: "Admin", path: "/admin", icon: Shield, adminOnly: true },
    { label: "Report", path: "/corruption/report", icon: AlertTriangle, isRed: true },
    { label: "Settings", path: "/settings", icon: SettingsIcon, authOnly: true },
    { label: "More", path: "/more", icon: LayoutGrid, authOnly: true },
  ].filter(tab => (!tab.adminOnly || isAdmin) && (!tab.authOnly || signedIn));

  return (
    <nav
      aria-label="Main"
      className="fixed bottom-0 left-0 right-0 z-[99999] bg-white border-t border-gray-200 flex justify-around items-center print:hidden"
      style={{ height: "64px", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      {tabs.map((tab) => {
        const isActive = location.pathname === tab.path || (tab.path !== "/" && location.pathname.startsWith(tab.path + "/"));
        const Icon = tab.icon;

        return (
          <button
            type="button"
            key={tab.label}
            aria-current={isActive ? "page" : undefined}
            className={`flex flex-col items-center justify-center w-full h-full space-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-plu-ink ${
              tab.isRed && !isActive ? "text-red-700" :
              isActive ? "text-black" : "text-gray-600"
            }`}
            onClick={() => navigate(tab.path)}
          >
            <Icon aria-hidden="true" className={`w-5 h-5 ${isActive ? "stroke-[2.5px]" : "stroke-[2px]"}`} />
            <span className={`text-[10px] ${isActive ? "font-bold" : "font-medium"}`}>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
