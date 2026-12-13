import { useLocation, useNavigate } from "react-router-dom";
import { Home, Settings as SettingsIcon, Shield, Users, AlertTriangle, Moon, Sun } from "lucide-react";
import { useRole } from "../lib/useRole";
import { useEffect, useState } from "react";

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAdmin } = useRole();
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    if (localStorage.getItem("theme") === "dark") {
      document.documentElement.classList.add("dark");
      setIsDark(true);
    }
  }, []);

  const toggleDarkMode = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isDark) {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
      setIsDark(false);
    } else {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
      setIsDark(true);
    }
  };

  if (location.pathname === "/" || location.pathname === "/login" || location.pathname === "/splash" || location.pathname === "/register") return null;

  const tabs = [
    { label: "Home", path: "/dashboard", icon: Home },
    { label: "Members", path: "/members", icon: Users, adminOnly: true },
    { label: "Admin", path: "/admin", icon: Shield, adminOnly: true },
    { label: "Report", path: "/corruption/report", icon: AlertTriangle, isRed: true },
    { label: "Settings", path: "/settings", icon: SettingsIcon },
    { label: "Theme", path: "action", icon: isDark ? Sun : Moon, isAction: true }
  ].filter(tab => !tab.adminOnly || isAdmin);

  return (
    <nav
      aria-label="Main"
      className="fixed bottom-0 left-0 right-0 z-[99999] bg-white border-t border-gray-200 flex justify-around items-center print:hidden"
      style={{ height: "64px", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      {tabs.map((tab) => {
        const isActive = !tab.isAction && location.pathname === tab.path;
        const Icon = tab.icon;

        return (
          <button
            type="button"
            key={tab.label}
            aria-current={isActive ? "page" : undefined}
            aria-label={tab.isAction ? (isDark ? "Switch to light mode" : "Switch to dark mode") : undefined}
            className={`flex flex-col items-center justify-center w-full h-full space-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-plu-ink ${
              tab.isRed && !isActive ? "text-red-700" :
              isActive ? "text-black" : "text-gray-600"
            }`}
            onClick={(e) => {
              if (tab.isAction) toggleDarkMode(e);
              else navigate(tab.path);
            }}
          >
            <Icon aria-hidden="true" className={`w-5 h-5 ${isActive ? "stroke-[2.5px]" : "stroke-[2px]"}`} />
            <span className={`text-[10px] ${isActive ? "font-bold" : "font-medium"}`}>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
