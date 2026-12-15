import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { RoleGuard, ROLE_HIERARCHY } from "./components/RoleGuard";
import BottomNav from "./components/BottomNav";
import { ServerStatus } from "./components/ServerStatus";
import { Toaster } from "sonner";
import { SignatureSync } from "./components/SignRequired";
import { AnimatedRoutes } from "./components/PageTransition";
import Dashboard from "./pages/Dashboard";
import Settings from "./pages/Settings";
import Members from "./pages/Members";
import Splash from "./pages/Splash";
const NotFound = lazy(() => import("./pages/NotFound"));
const Report = lazy(() => import("./pages/corruption/Report"));
const Track = lazy(() => import("./pages/corruption/Track"));
const Wall = lazy(() => import("./pages/corruption/Wall"));
const Notifications = lazy(() => import("./pages/Notifications"));
const Manifesto = lazy(() => import("./pages/Manifesto"));
const FAQ = lazy(() => import("./pages/FAQ"));
const Docs = lazy(() => import("./pages/Docs"));
const Officers = lazy(() => import("./pages/Officers"));
const Leadership = lazy(() => import("./pages/Leadership"));
const Actions = lazy(() => import("./pages/Actions"));
const Verify = lazy(() => import("./pages/Verify"));
const More = lazy(() => import("./pages/More"));
const ConflictOfInterest = lazy(() => import("./pages/ConflictOfInterest"));
const StaffDash = lazy(() => import("./pages/staff/StaffDash"));
const ReviewQueue = lazy(() => import("./pages/staff/ReviewQueue"));
const STAFF = ["SUPER_ADMIN", "PARTY_ADMIN", "REVIEWER"];
const SIGNED_IN = Object.keys(ROLE_HIERARCHY);
const Admin = lazy(() => import("./pages/Admin"));
const AdminApprovals = lazy(() => import("./pages/AdminApprovals"));
const AdminAnalytics = lazy(() => import("./pages/AdminAnalytics"));
const AdminAlerts = lazy(() => import("./pages/AdminAlerts"));
const AdminOfficers = lazy(() => import("./pages/AdminOfficers"));
const AdminEvents = lazy(() => import("./pages/AdminEvents"));
const AdminPhotos = lazy(() => import("./pages/AdminPhotos"));
const AdminPoints = lazy(() => import("./pages/AdminPointsAward"));
const AdminBulkImport = lazy(() => import("./pages/AdminBulkImport"));
const AdminContentStudio = lazy(() => import("./pages/ContentStudio"));
const AdminRetention = lazy(() => import("./pages/RetentionDashboard"));

export default function App() {
  return (
    <BrowserRouter>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100000] focus:px-4 focus:py-3 focus:rounded-xl focus:bg-plu-yellow focus:text-black focus:font-black focus:outline-none focus:ring-2 focus:ring-black">Skip to main content</a>
      <main id="main-content" tabIndex={-1} className="outline-none">
      <Suspense fallback={<div role="status" aria-live="polite" className="min-h-screen flex items-center justify-center bg-gray-50 text-gray-700">Loading…</div>}>
        <AnimatedRoutes>
          <Route path="/" element={<Splash />} />
          <Route path="/register" element={<Splash />} />
          <Route path="/dashboard" element={<RoleGuard allowedRoles={SIGNED_IN}><Dashboard /></RoleGuard>} />
          <Route path="/settings" element={<RoleGuard allowedRoles={SIGNED_IN}><Settings /></RoleGuard>} />
          <Route path="/members" element={<RoleGuard allowedRoles={["SUPER_ADMIN", "PARTY_ADMIN"]}><Members /></RoleGuard>} />
          <Route path="/corruption/report" element={<Report />} />
          <Route path="/corruption/track" element={<Track />} />
          <Route path="/corruption/wall" element={<Wall />} />
          <Route path="/notifications" element={<RoleGuard allowedRoles={SIGNED_IN}><Notifications /></RoleGuard>} />
          <Route path="/manifesto" element={<Manifesto />} />
          <Route path="/faq" element={<FAQ />} />
          <Route path="/docs" element={<Docs />} />
          <Route path="/officers" element={<Officers />} />
          <Route path="/leadership" element={<Leadership />} />
          <Route path="/actions" element={<RoleGuard allowedRoles={SIGNED_IN}><Actions /></RoleGuard>} />
          <Route path="/verify" element={<Verify />} />
          <Route path="/verify/:code" element={<Verify />} />
          <Route path="/more" element={<RoleGuard allowedRoles={SIGNED_IN}><More /></RoleGuard>} />
          <Route path="/conflict-of-interest" element={<ConflictOfInterest />} />
          <Route path="/review" element={<Navigate to="/staff/review-queue" replace />} />
          <Route path="/staff/review-queue" element={<RoleGuard allowedRoles={STAFF}><ReviewQueue /></RoleGuard>} />
          <Route path="/staff/dash" element={<RoleGuard allowedRoles={STAFF}><StaffDash role="officer" title="Staff Dashboard" color="legal" /></RoleGuard>} />
          {(["legal", "investigation", "prosecution", "court"] as const).map(r => (
            <Route key={r} path={"/staff/" + r} element={<RoleGuard allowedRoles={STAFF}><StaffDash role={r} title={r[0].toUpperCase() + r.slice(1)} color={r} /></RoleGuard>} />
          ))}
          <Route path="/staff/superadmin" element={<RoleGuard allowedRoles={["SUPER_ADMIN"]}><StaffDash role="superadmin" title="Super Admin" color="superadmin" /></RoleGuard>} />
          <Route path="/admin" element={<RoleGuard allowedRoles={["SUPER_ADMIN", "PARTY_ADMIN"]}><Admin /></RoleGuard>} />
          <Route path="/admin/approvals" element={<RoleGuard allowedRoles={["SUPER_ADMIN", "PARTY_ADMIN"]}><AdminApprovals /></RoleGuard>} />
          <Route path="/admin/analytics" element={<RoleGuard allowedRoles={["SUPER_ADMIN", "PARTY_ADMIN"]}><AdminAnalytics /></RoleGuard>} />
          <Route path="/admin/alerts" element={<RoleGuard allowedRoles={["SUPER_ADMIN", "PARTY_ADMIN"]}><AdminAlerts /></RoleGuard>} />
          <Route path="/admin/officers" element={<RoleGuard allowedRoles={["SUPER_ADMIN", "PARTY_ADMIN"]}><AdminOfficers /></RoleGuard>} />
          <Route path="/admin/events" element={<RoleGuard allowedRoles={["SUPER_ADMIN", "PARTY_ADMIN"]}><AdminEvents /></RoleGuard>} />
          <Route path="/admin/photos" element={<RoleGuard allowedRoles={["SUPER_ADMIN", "PARTY_ADMIN"]}><AdminPhotos /></RoleGuard>} />
          <Route path="/admin/points" element={<RoleGuard allowedRoles={["SUPER_ADMIN", "PARTY_ADMIN"]}><AdminPoints /></RoleGuard>} />
          <Route path="/admin/bulk-import" element={<RoleGuard allowedRoles={["SUPER_ADMIN", "PARTY_ADMIN"]}><AdminBulkImport /></RoleGuard>} />
          <Route path="/admin/content-studio" element={<RoleGuard allowedRoles={["SUPER_ADMIN", "PARTY_ADMIN"]}><AdminContentStudio /></RoleGuard>} />
          <Route path="/admin/retention" element={<RoleGuard allowedRoles={["SUPER_ADMIN", "PARTY_ADMIN"]}><AdminRetention /></RoleGuard>} />
          <Route path="*" element={<NotFound />} />
        </AnimatedRoutes>
      </Suspense>
      </main>
      <ServerStatus />
      <SignatureSync />
      <Toaster position="top-center" richColors closeButton toastOptions={{ style: { borderRadius: 14 } }} />
      <BottomNav />
    </BrowserRouter>
  );
}
