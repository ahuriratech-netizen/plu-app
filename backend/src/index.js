import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import liveVideoRoutes from "./routes/liveVideo.js";
import sewaSelfieRoutes from "./routes/sewaSelfie.js";
import delegatesRoutes from "./routes/delegates.js";
import leaderboardRoutes from "./routes/leaderboard.js";
import retentionRoutes from "./routes/retention.js";
import eballotRoutes from "./routes/eballot.js";
import coiRoutes from "./routes/coi.js";
import contentStudioRoutes from "./routes/contentStudio.js";
import rewardsRoutes from "./routes/rewards.js";
import electionsRoutes from "./routes/elections.js";
import referralsRoutes from "./routes/referrals.js";
import pollsRoutes from "./routes/polls.js";
import socialRoutes from "./routes/social.js";
import photosRoutes from "./routes/photos.js";
import donationsRoutes from "./routes/donations.js";
import storiesRoutes from "./routes/stories.js";
import policyVotingRoutes from "./routes/policyVoting.js";
import whatsappRoutes from "./routes/whatsapp.js";
import fieldOpsRoutes from "./routes/fieldOps.js";
import nominationsRoutes from "./routes/nominations.js";
import passkeyRoutes from "./routes/passkey.js";
import canvassingRoutes from "./routes/canvassing.js";
import ussdRoutes from "./routes/ussd.js";
import phoneBankRoutes from "./routes/phoneBank.js";
import smsRoutes from "./routes/sms.js";
import rateLimit from "express-rate-limit";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
dotenv.config();

// ============ BOOT GUARDRAILS (fail fast, fail loud) ============
const isProd = process.env.NODE_ENV === "production";

if (!process.env.JWT_SECRET) {
 console.error("FATAL: JWT_SECRET is not set. Refusing to start.");
 process.exit(1);
}
if (isProd && process.env.JWT_SECRET.length < 32) {
 console.error(
 "FATAL: JWT_SECRET must be at least 32 characters in production (current: " +
 process.env.JWT_SECRET.length +
 "). Refusing to start."
);
 process.exit(1);
}
if (isProd && process.env.PROTOTYPE_MODE === "true") {
 console.warn(
 "WARNING: PROTOTYPE_MODE=true in production. This should only be enabled for demos."
);
}

// ============ PRODUCTION CONFIG VALIDATION ============
if (isProd) {
 const required = ["CLIENT_URL", "NIN_HASH_SECRET"];
 const missing = required.filter(function(k) { return!process.env[k]; });
 if (missing.length) {
 console.error("FATAL: production missing required env: " + missing.join(", "));
 process.exit(1);
 }
 if (process.env.NIN_HASH_SECRET.length < 32) {
 console.error("FATAL: NIN_HASH_SECRET must be >= 32 chars in production.");
 process.exit(1);
 }
 if (process.env.PROTOTYPE_MODE === "true") {
 console.error("FATAL: PROTOTYPE_MODE=true not allowed in production.");
 process.exit(1);
 }
 console.log("[startup] production config validated");
}
// =======================================================
const saltRounds = Number(process.env.PIN_SALT_ROUNDS || 10);
if (saltRounds < 12) {
  console.warn("WARNING: PIN_SALT_ROUNDS=" + saltRounds + " is below OWASP 2024 recommendation (12). Existing PINs will be transparently upgraded on next login once you raise it.");
}
// ================================================================

import authRoutes from "./routes/auth.js";
import memberRoutes from "./routes/members.js";
import verifyRoutes from "./routes/verify.js";
import endorsementRoutes from "./routes/endorsements.js";
import officerRoutes from "./routes/officers.js";
import auditRoutes from "./routes/audit.js";
import adminRoutes from "./routes/admin.js";
import reviewRoutes from "./routes/review.js";
import corruptionRoutes from "./routes/corruption.js";
import eventsRoutes from "./routes/events.js";
import pushRoutes from "./routes/push.js";
import reportingRoutes from "./routes/reporting.js";
import privacyRoutes from "./routes/privacy.js";
import statsRoutes from "./routes/stats.js";
import meRoutes from "./routes/me.js";
import memberDash from './routes/dashboard/member.js';
import officerDash from './routes/dashboard/officer.js';
import adminDash from './routes/dashboard/admin.js';
import reviewerDash from './routes/dashboard/reviewer.js';
import legalDash from './routes/dashboard/legal.js';
import investigationDash from './routes/dashboard/investigation.js';
import prosecutionDash from './routes/dashboard/prosecution.js';
import courtDash from './routes/dashboard/court.js';
import superadminDash from './routes/dashboard/superadmin.js';
import casesRoutes from "./routes/cases.js";
import { cleanupExpired } from "./lib/idempotency.js";
import docsRoutes from "./routes/docs.js";
import notificationsRoutes from "./routes/notifications.js";
import pointsRoutes from "./routes/points.js";
import trainingRoutes from "./routes/training.js";
import searchRoutes from "./routes/search.js";
import { startPointsWorker } from "./workers/pointsWorker.js";

const app = express();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIST = path.resolve(__dirname, "../../frontend/dist");

// Serve uploaded files (photos live in uploads/photos/)
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

// Trust the first proxy hop (Render / nginx / Cloudflare).
// Without this, req.ip is the proxy IP and rate limiting is useless in prod.
// Behind Cloudflare Pages -> Render there are 2 proxy hops: set TRUST_PROXY_HOPS=2 there.
app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS || 1));

// Security headers (CSP off for now SPA needs to be re-verified before we enable it)

app.use(
 helmet({
 contentSecurityPolicy: isProd? {
 directives: {
 defaultSrc: ["'self'"],
 scriptSrc: ["'self'"],
 styleSrc: ["'self'", "'unsafe-inline'"],
 imgSrc: ["'self'", "data:", "https:"],
 connectSrc: ["'self'", process.env.CLIENT_URL || "https://plu.org.ug"],
 fontSrc: ["'self'", "data:"],
 objectSrc: ["'none'"],
 frameAncestors: ["'none'"],
 baseUri: ["'self'"],
 formAction: ["'self'"],
 upgradeInsecureRequests: [],
 },
 }: false,
 crossOriginResourcePolicy: { policy: "cross-origin" },
 hsts: isProd? { maxAge: 31536000, includeSubDomains: true, preload: true }: false,
 })
);


app.use(
 cors({
 origin: (origin, callback) => {
 if (!origin) return callback(null, true);
 if (!isProd && (origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:"))) {
 return callback(null, true);
 }
 const allowed = [process.env.CLIENT_URL,...(process.env.ADDITIONAL_ORIGINS || "").split(",").filter(Boolean)];
 if (allowed.indexOf(origin)!== -1) return callback(null, true);
 callback(new Error("Not allowed by CORS"));
 },
 credentials: true,
 })
);

// Increased from 100kb to 10mb to support base64 signature uploads

app.use(express.json({ limit: "10mb" }));


// Rate limiting (15 Security) 200 requests per 15 minutes per IP

const limiter = rateLimit({
 windowMs: 15 * 60 * 1000,
 max: 200,
 standardHeaders: true,
 legacyHeaders: false,
});

app.use("/api", limiter);

app.get("/api/health", (_req, res) =>
 res.json({
 ok: true,
 prototype: process.env.PROTOTYPE_MODE === "true",
 env: process.env.NODE_ENV || "development",
 })
);


app.use("/api/auth", authRoutes);

app.use("/api/members", memberRoutes);

app.use("/api/verify", verifyRoutes);

app.use("/api/endorsements", endorsementRoutes);

app.use("/api/officers", officerRoutes);

app.use("/api/audit", auditRoutes);

app.use("/api/admin", adminRoutes);

app.use("/api/review", reviewRoutes);

app.use("/api/corruption", corruptionRoutes);

app.use("/api/events", eventsRoutes);

app.use("/api/push", pushRoutes);

app.use("/api/reporting", reportingRoutes);

app.use("/api/privacy", privacyRoutes);

app.use("/api/stats", statsRoutes);

app.use("/api/me", meRoutes);

app.use("/api/dashboard/member", memberDash);

app.use("/api/dashboard/officer", officerDash);

app.use("/api/dashboard/admin", adminDash);

app.use("/api/dashboard/reviewer", reviewerDash);

app.use("/api/dashboard/legal", legalDash);

app.use("/api/dashboard/investigation", investigationDash);

app.use("/api/dashboard/prosecution", prosecutionDash);

app.use("/api/dashboard/court", courtDash);

app.use("/api/dashboard/superadmin", superadminDash);

app.use("/api/cases", casesRoutes);

app.use("/api/notifications", notificationsRoutes);

app.use("/api/docs", docsRoutes);

app.use("/api/points", pointsRoutes);

app.use("/api/training", trainingRoutes);

app.use("/api/search", searchRoutes);

// Feature modules — mounted AFTER helmet/cors/json/rate-limit so they get body parsing and protection
app.use("/api/sms", smsRoutes);
app.use("/api/phoneBank", phoneBankRoutes);
app.use("/api/ussd", ussdRoutes);
app.use("/api/canvassing", canvassingRoutes);
app.use("/api/passkey", passkeyRoutes);
app.use("/api/nominations", nominationsRoutes);
app.use("/api/fieldOps", fieldOpsRoutes);
app.use("/api/whatsapp", whatsappRoutes);
app.use("/api/policyVoting", policyVotingRoutes);
app.use("/api/stories", storiesRoutes);
app.use("/api/donations", donationsRoutes);
app.use("/api/photos", photosRoutes);
app.use("/api/social", socialRoutes);
app.use("/api/polls", pollsRoutes);
app.use("/api/referrals", referralsRoutes);
app.use("/api/elections", electionsRoutes);
app.use("/api/rewards", rewardsRoutes);
app.use("/api/contentStudio", contentStudioRoutes);
app.use("/api/coi", coiRoutes);
app.use("/api/eballot", eballotRoutes);
app.use("/api/retention", retentionRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/delegates", delegatesRoutes);
app.use("/api/sewaSelfie", sewaSelfieRoutes);
app.use("/api/liveVideo", liveVideoRoutes);


startPointsWorker();



// ---- Serve built frontend (SPA) ----
app.use(express.static(FRONTEND_DIST));
app.get(/^(?!\/api|\/uploads).*/, (_req, res) => {
  res.sendFile(path.join(FRONTEND_DIST, "index.html"));
});
// ---- End SPA block ----

// Global error handler
app.use((err, _req, res, _next) => {
 if (err?.name === "ZodError") {
 return res.status(400).json({ error: "Validation failed", details: err.issues });
 }
 if (err?.message === "Not allowed by CORS") {
 return res.status(403).json({ error: "Origin not allowed" });
 }
 console.error(err);
 res.status(500).json({ error: "Server error" });
});

const PORT = process.env.PORT || 4000;

// One-time cleanup of expired idempotency records at startup
cleanupExpired().then(function(n) { console.log('[startup] cleaned ' + n + ' expired idempotency records'); }).catch(function(e) { console.error('[startup] idempotency cleanup failed:', e.message); });
app.listen(PORT, function() {
  console.log("PLU Mobi API running on http://localhost:" + PORT + " (env=" + (process.env.NODE_ENV || "development") + ")");
});