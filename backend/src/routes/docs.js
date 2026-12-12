/**
 * API documentation endpoint â€” returns the list of routes and their access rules.
 * Not a full OpenAPI spec, but a machine-readable index for onboarding.
 */
import { Router } from "express";

const router = Router();

const ROUTES = [
  { method: "GET",  path: "/api/health",       auth, note: "Server health check" },
  { method: "POST", path: "/api/auth/register", auth, note: "Register a new member" },
  { method: "POST", path: "/api/auth/login",    auth, note: "PIN login" },
  { method: "POST", path: "/api/auth/forgot",   auth, note: "Request PIN reset" },
  { method: "POST", path: "/api/auth/reset",    auth, note: "Reset PIN with token" },
  { method: "GET",  path: "/api/verify/:id",    auth, note: "Verify by PC/PO only (no NIN/phone/email)" },
  { method: "POST", path: "/api/endorsements",  auth, note: "Submit endorsement (shared WEB/MOBILE)" },
  { method: "GET",  path: "/api/endorsements/stats", auth, note: "Aggregate endorsement counts" },
  { method: "GET",  path: "/api/stats",         auth, note: "Live platform statistics" },
  { method: "GET",  path: "/api/stats/districts", auth, note: "Per-district counts" },
  { method: "GET",  path: "/api/stats/regions", auth, note: "Per-region counts" },
  { method: "GET",  path: "/api/stats/gender",  auth, note: "Per-gender counts" },
  { method: "GET",  path: "/api/stats/summary", auth, note: "Everything at once" },
  { method: "GET",  path: "/api/officers",      auth, note: "Officer register (paginated)" },
  { method: "GET",  path: "/api/members/me",    auth,  note: "Own profile" },
  { method: "PATCH", path: "/api/members/me",   auth,  note: "Update own profile" },
  { method: "GET",  path: "/api/me/photo",      auth,  note: "Own profile photo" },
  { method: "POST", path: "/api/me/photo",      auth,  note: "Upload profile photo" },
  { method: "GET",  path: "/api/cases",         auth,  note: "Cases visible to your role" },
  { method: "GET",  path: "/api/cases/:id",     auth,  note: "Case details + allowed transitions" },
  { method: "POST", path: "/api/cases/:id/advance", auth, perm: "case:advance", note: "Role-gated stage transition" },
  { method: "POST", path: "/api/cases/:id/assign", auth, perm: "case:advance", note: "Assign case to member" },
  { method: "GET",  path: "/api/dashboard/member", auth, note: "Member dashboard" },
  { method: "GET",  path: "/api/dashboard/officer", auth, roles: ["OFFICER","ADMIN","SUPER_ADMIN"], note: "Officer dashboard" },
  { method: "GET",  path: "/api/dashboard/admin", auth, perm: "member:read", note: "Admin dashboard" },
  { method: "GET",  path: "/api/dashboard/reviewer", auth, perm: "review:read", note: "Reviewer dashboard" },
  { method: "GET",  path: "/api/dashboard/legal", auth, perm: "legal:read", note: "Legal dashboard" },
  { method: "GET",  path: "/api/dashboard/investigation", auth, perm: "investigation:read", note: "Investigation dashboard" },
  { method: "GET",  path: "/api/dashboard/prosecution", auth, perm: "prosecution:read", note: "Prosecution dashboard" },
  { method: "GET",  path: "/api/dashboard/court", auth, perm: "court:read", note: "Court dashboard" },
  { method: "GET",  path: "/api/dashboard/superadmin", auth, roles: ["SUPER_ADMIN"], note: "Super admin dashboard" },
];

router.get("/", function(_req, res) {
  res.json({
    version: "1.0",
    total: ROUTES.length,
    routes,
    conventions: {
      auth: "Bearer JWT in Authorization header",
      errors: "{ error, details?: any }",
      success: "{ ok, ...data } or plain data object",
      pagination: "List endpoints accept ?page=N&limit=N (max 100) and return meta: { total, page, limit, pages }",
    },
  });
});

export default router;
