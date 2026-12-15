import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { useAuth } from "../lib/auth";
import { getUserRole } from "../components/RoleGuard";

type Item = { label: string; path: string; desc: string };
type Section = { title: string; items: Item[]; roles?: string[] };

const ADMIN = ["SUPER_ADMIN", "PARTY_ADMIN"];
const STAFF = ["SUPER_ADMIN", "PARTY_ADMIN", "REVIEWER"];

// Only pages that exist and work. Each section lists who may see it.
const SECTIONS: Section[] = [
  { title: "My PLU", items: [
    { label: "Dashboard", path: "/dashboard", desc: "Your card and quick actions" },
    { label: "Action Centre", path: "/actions", desc: "Earn points, leaderboards, invite friends, prizes" },
    { label: "My card & profile", path: "/settings", desc: "View, print or update your PLU card" },
    { label: "Notifications", path: "/notifications", desc: "Messages from the party" },
    { label: "Verify a member", path: "/verify", desc: "Check a PC number or scan a card" },
  ] },
  { title: "Fight corruption", items: [
    { label: "Report corruption", path: "/corruption/report", desc: "Report safely, anonymously if you choose" },
    { label: "Track a report", path: "/corruption/track", desc: "Follow up with your tracking code" },
    { label: "Wall of Justice", path: "/corruption/wall", desc: "Cases PLU has acted on" },
  ] },
  { title: "About PLU", items: [
    { label: "Manifesto", path: "/manifesto", desc: "What the party stands for" },
    { label: "Leadership", path: "/leadership", desc: "Chairman, Central Committee and teams" },
    { label: "Officers directory", path: "/officers", desc: "Officers and PO numbers" },
    { label: "Documents", path: "/docs", desc: "Official party documents" },
    { label: "Questions & answers", path: "/faq", desc: "Help with the app and membership" },
  ] },
  { title: "Administration", roles: ADMIN, items: [
    { label: "Admin home", path: "/admin", desc: "Members register" },
    { label: "Members", path: "/members", desc: "Search all members" },
    { label: "Approvals", path: "/admin/approvals", desc: "Approve new members and ID photos" },
    { label: "Analytics", path: "/admin/analytics", desc: "Live membership numbers" },
    { label: "System activity", path: "/admin/alerts", desc: "Audit log of recent actions" },
    { label: "Officers", path: "/admin/officers", desc: "Add and edit party officers" },
    { label: "Events", path: "/admin/events", desc: "Create rallies and meetings" },
    { label: "ID photos", path: "/admin/photos", desc: "Review member photos" },
    { label: "Award points", path: "/admin/points", desc: "Reward member activity" },
    { label: "Bulk import", path: "/admin/bulk-import", desc: "Add members from a spreadsheet" },
  ] },
  { title: "Staff", roles: STAFF, items: [
    { label: "Review queue", path: "/staff/review-queue", desc: "New member applications" },
    { label: "Staff dashboard", path: "/staff/dash", desc: "Your assigned cases" },
  ] },
];

/** Index of every page the signed-in member is allowed to open. */
export default function More() {
  const member = useAuth((s: any) => s.member);
  const role = getUserRole(member);
  const visible = SECTIONS.filter(s => !s.roles || s.roles.includes(role));

  return (
    <div className="animate-page-in max-w-md mx-auto px-4 pt-4 pb-28">
      <PageHeader title="All pages" description="Everything you can do in PLU Mobi" />
      <div className="space-y-6">
        {visible.map(section => (
          <nav key={section.title} aria-labelledby={"sec-" + section.title}>
            <h2 id={"sec-" + section.title} className="text-xs font-black uppercase tracking-widest text-muted mb-2 px-1">{section.title}</h2>
            <ul className="bg-surface border border-border rounded-card overflow-hidden divide-y divide-border">
              {section.items.map(item => (
                <li key={item.path + item.label}>
                  <Link to={item.path} className="flex items-center justify-between gap-3 px-4 py-3 min-h-[56px] hover:bg-surface-alt focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-plu-ink dark:focus-visible:ring-plu-yellow">
                    <span>
                      <span className="block text-sm font-semibold text-text">{item.label}</span>
                      <span className="block text-xs text-muted">{item.desc}</span>
                    </span>
                    <ChevronRight aria-hidden="true" className="w-4 h-4 text-subtle shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
    </div>
  );
}
