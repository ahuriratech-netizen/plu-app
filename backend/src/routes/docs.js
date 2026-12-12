/**
 * API documentation endpoint — returns the list of routes and their access rules.
 * Not a full OpenAPI spec, but a machine-readable index for onboarding.
 */
import { Router } from "express";

const router = Router();

const ROUTES = [
  { method: "GET",  path: "/api/health",       auth: false, note: "Server health check" },
  { method: "POST", path: "/api/auth/register", auth: false, note: "Register a new member" },
  { method: "POST", path: "/api/auth/login",    auth: false, note: "PIN login" },
  { method: "POST", path: "/api/auth/forgot",   auth: false, note: "Request PIN reset" },
  { method: "POST", path: "/api/auth/reset",    auth: false, note: "Reset PIN with token" },
  { method: "GET",  path: "/api/verify/:id",    auth: false, note: "Verify by PC/PO only (no NIN/phone/email)" },
  { method: "POST", path: "/api/endorsements",  auth: false, note: "Submit endorsement (shared WEB/MOBILE)" },
  { method: "GET",  path: "/api/endorsements/stats", auth: false, note: "Aggregate endorsement counts" },
  { method: "GET",  path: "/api/stats",         auth: false, note: "Live platform statistics" },
  { method: "GET",  path: "/api/stats/districts", auth: false, note: "Per-district counts" },
  { method: "GET",  path: "/api/stats/regions", auth: false, note: "Per-region counts" },
  { method: "GET",  path: "/api/stats/gender",  auth: false, note: "Per-gender counts" },
  { method: "GET",  path: "/api/stats/summary", auth: false, note: "Everything at once" },
  { method: "GET",  path: "/api/officers",      auth: false, note: "Officer register (paginated)" },
  { method: "GET",  path: "/api/members/me",    auth: true,  note: "Own profile" },
  { method: "PATCH", path: "/api/members/me",   auth: true,  note: "Update own profile" },
  { method: "GET",  path: "/api/me/photo",      auth: true,  note: "Own profile photo" },
  { method: "POST", path: "/api/me/photo",      auth: true,  note: "Upload profile photo" },
  { method: "GET",  path: "/api/cases",         auth: true,  note: "Cases visible to your role" },
  { method: "GET",  path: "/api/cases/:id",     auth: true,  note: "Case details + allowed transitions" },
  { method: "POST", path: "/api/cases/:id/advance", auth: true, perm: "case:advance", note: "Role-gated stage transition" },
  { method: "POST", path: "/api/cases/:id/assign", auth: true, perm: "case:advance", note: "Assign case to member" },
  { method: "GET",  path: "/api/dashboard/member", auth: true, note: "Member dashboard" },
  { method: "GET",  path: "/api/dashboard/officer", auth: true, roles: ["OFFICER","ADMIN","SUPER_ADMIN"], note: "Officer dashboard" },
  { method: "GET",  path: "/api/dashboard/admin", auth: true, perm: "member:read", note: "Admin dashboard" },
  { method: "GET",  path: "/api/dashboard/reviewer", auth: true, perm: "review:read", note: "Reviewer dashboard" },
  { method: "GET",  path: "/api/dashboard/legal", auth: true, perm: "legal:read", note: "Legal dashboard" },
  { method: "GET",  path: "/api/dashboard/investigation", auth: true, perm: "investigation:read", note: "Investigation dashboard" },
  { method: "GET",  path: "/api/dashboard/prosecution", auth: true, perm: "prosecution:read", note: "Prosecution dashboard" },
  { method: "GET",  path: "/api/dashboard/court", auth: true, perm: "court:read", note: "Court dashboard" },
  { method: "GET",  path: "/api/dashboard/superadmin", auth: true, roles: ["SUPER_ADMIN"], note: "Super admin dashboard" },
];

router.get("/", function(_req, res) {
  res.json({
    version: "1.0",
    total: ROUTES.length,
    routes: ROUTES,
    conventions: {
      auth: "Bearer JWT in Authorization header",
      errors: "{ error: string, details?: any }",
      success: "{ ok: true, ...data } or plain data object",
      pagination: "List endpoints accept ?page=N&limit=N (max 100) and return meta: { total, page, limit, pages }",
    },
  });
});

export default router;