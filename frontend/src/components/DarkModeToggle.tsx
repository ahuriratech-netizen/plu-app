import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

/** Light/dark switch. The choice is saved and applied on every page. */
export default function DarkModeToggle({ className = "" }: { className?: string }) {
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);
  return (
    <button type="button" onClick={() => setDark(d => !d)} aria-pressed={dark}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} className={className}>
      {dark ? <Sun className="w-5 h-5" aria-hidden="true" /> : <Moon className="w-5 h-5" aria-hidden="true" />}
    </button>
  );
}
