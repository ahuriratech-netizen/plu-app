import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Bell, User, ChevronLeft, Menu } from "lucide-react";
import MoreDrawer from "../MoreDrawer";
import DarkModeToggle from "../DarkModeToggle";
import { useAuth } from "../../lib/auth";
import { apiFetch } from "../../lib/apiBase";

interface Props {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  /** Kept for compatibility with existing callers; styling no longer differs. */
  variant?: "user" | "admin";
}

const ICON_BTN =
  "relative inline-flex items-center justify-center w-11 h-11 rounded-full text-text hover:bg-ink-100 dark:hover:bg-ink-800 " +
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-yellow";

/** Live unread count for the signed-in member; 0 when signed out or offline. */
function useUnreadCount() {
  const token = useAuth((s: any) => s.token);
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!token) { setCount(0); return; }
    let cancelled = false;
    apiFetch("/notifications/unread-count")
      .then(r => (r.ok ? r.json() : { count: 0 }))
      .then(d => { if (!cancelled) setCount(Number(d.count) || 0); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [token]);
  return count;
}

/**
 * Page chrome. With children it is a full page shell (top bar + content);
 * without children it renders just the page heading, so pages that place
 * their own content after it don't get an empty full-height block.
 */
export function PageHeader({ icon, title, description, actions, children }: Props) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const unread = useUnreadCount();

  // Other components can open the site menu with: window.dispatchEvent(new Event("open-more-drawer"))
  useEffect(() => {
    const open = () => setDrawerOpen(true);
    window.addEventListener("open-more-drawer", open);
    return () => window.removeEventListener("open-more-drawer", open);
  }, []);

  if (children === undefined) {
    return (
      <>
      <div className="flex items-center justify-between -mx-2 pt-1 print:hidden">
        {pathname !== "/dashboard" ? (
          <button type="button" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/dashboard"))} aria-label="Go back" className={ICON_BTN}>
            <ChevronLeft size={24} aria-hidden="true" />
          </button>
        ) : <span />}
        <button type="button" onClick={() => setDrawerOpen(true)} aria-label="Open menu: all pages"
          aria-haspopup="dialog" aria-expanded={drawerOpen} className={ICON_BTN}>
          <Menu size={20} aria-hidden="true" />
        </button>
      </div>
      <header className="flex flex-wrap items-start justify-between gap-3 pb-4 sm:pb-6">
        <div className="flex items-center gap-3 min-w-0">
          {icon && <span aria-hidden="true" className="shrink-0">{icon}</span>}
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black text-text">{title}</h1>
            {description && <p className="text-sm text-muted mt-0.5">{description}</p>}
          </div>
        </div>
        {actions && <div className="flex gap-2 shrink-0">{actions}</div>}
      </header>
      <MoreDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-ink-50 dark:bg-plu-ink">
      <header className="print:hidden sticky top-0 z-40 bg-surface/90 backdrop-blur-md px-2 sm:px-4 h-16 flex items-center justify-between gap-2 shadow-sm">
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 flex h-[3px]"><span className="flex-1 bg-plu-ink dark:bg-white/80" /><span className="flex-1 bg-plu-yellow" /><span className="flex-1 bg-plu-red" /></div>
        <div className="flex items-center gap-1 sm:gap-2 min-w-0">
          {pathname !== "/dashboard" && (
            <button type="button" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/dashboard"))} aria-label="Go back" className={ICON_BTN}>
              <ChevronLeft size={24} aria-hidden="true" />
            </button>
          )}
          {icon && <span aria-hidden="true" className="shrink-0 hidden sm:inline-flex">{icon}</span>}
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-black text-text leading-tight truncate">{title}</h1>
            {description && <p className="text-[11px] sm:text-xs text-muted font-medium truncate">{description}</p>}
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {actions}
          <button type="button" onClick={() => navigate("/notifications")} className={ICON_BTN}
            aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
            <Bell className="w-5 h-5" aria-hidden="true" />
            {unread > 0 && (
              <span aria-hidden="true" className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-plu-red text-white text-[10px] font-black leading-[18px] text-center border-2 border-surface">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </button>
          <DarkModeToggle className={ICON_BTN} />
          <button type="button" onClick={() => navigate("/settings")} aria-label="Your profile" className={ICON_BTN}>
            <User size={20} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => setDrawerOpen(true)} aria-label="Open menu: all pages"
            aria-haspopup="dialog" aria-expanded={drawerOpen} className={ICON_BTN}>
            <Menu size={20} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div key={pathname} className="flex-1 w-full animate-page-in">{children}</div>

      <MoreDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  );
}
