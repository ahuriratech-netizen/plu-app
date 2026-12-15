import { useLocation, useNavigate } from "react-router-dom";
import { Home, Settings as SettingsIcon, Shield, Users, AlertTriangle, LayoutGrid, Zap } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "../lib/auth";
import { useReducedMotion } from "../lib/useReducedMotion";
import { useRole } from "../lib/useRole";
import { useIsSigned } from "../lib/signature";

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAdmin } = useRole();
  const member = useAuth((st: any) => st.member);
  const signed = useIsSigned(member);
  const reduced = useReducedMotion();
  // Hidden while the compulsory card signing screen is shown.
  if (member && !signed) return null;
  if (location.pathname === "/" || location.pathname === "/login" || location.pathname === "/splash" || location.pathname === "/register") return null;

  const signedIn = !!member;
  const tabs = [
    { label: signedIn ? "Home" : "Sign in", path: signedIn ? "/dashboard" : "/", icon: Home },
    { label: "Members", path: "/members", icon: Users, adminOnly: true },
    { label: "Admin", path: "/admin", icon: Shield, adminOnly: true },
    { label: "Actions", path: "/actions", icon: Zap, authOnly: true },
    { label: "Report", path: "/corruption/report", icon: AlertTriangle, isRed: true },
    // Admins reach Settings from More, to keep the bar at six tabs.
    { label: "Settings", path: "/settings", icon: SettingsIcon, authOnly: true, memberOnly: true },
    { label: "More", path: "/more", icon: LayoutGrid, authOnly: true },
  ].filter(tab => (!tab.adminOnly || isAdmin) && (!tab.authOnly || signedIn) && !((tab as any).memberOnly && isAdmin));

  return (
    <nav
      aria-label="Main"
      className="fixed bottom-0 left-0 right-0 z-[99999] bg-plu-ink text-white border-t-2 border-plu-yellow flex justify-around items-center print:hidden"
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
            className={`relative flex flex-col items-center justify-center w-full h-full gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-plu-yellow ${
              isActive ? "text-plu-ink" : tab.isRed ? "text-[#FF5A5F]" : "text-white/75 hover:text-white"
            }`}
            onClick={() => navigate(tab.path)}
          >
            {isActive && (
              <motion.span layoutId="bottomnav-pill" aria-hidden="true"
                transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 38 }}
                className="absolute inset-x-1.5 inset-y-1.5 rounded-2xl bg-plu-yellow" />
            )}
            <Icon aria-hidden="true" className={`relative w-5 h-5 ${isActive ? "stroke-[2.5px]" : "stroke-[2px]"}`} />
            <span className={`relative text-[10px] ${isActive ? "font-black" : "font-semibold"}`}>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
