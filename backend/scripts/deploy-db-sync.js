/**
 * Runs before the server starts on Render (see render.yaml startCommand):
 *   1. prisma db push   — creates new tables/columns from prisma/schema.prisma.
 *                         First previews the SQL (prisma migrate diff). If any statement
 *                         would delete data (DROP COLUMN / DROP TABLE / column type
 *                         change), nothing is applied and the rest is skipped.
 *                         Otherwise it applies the change. (Prisma also flags adding a
 *                         unique constraint as "data loss"; that never deletes rows —
 *                         it simply fails if duplicates exist.)
 *   2. prisma/seed-rbac — idempotent roles/permissions seed.
 *
 * It ALWAYS exits 0 so a failure here can never stop the API from starting;
 * problems are printed loudly to the Render logs instead.
 * Set SKIP_DB_SYNC=true to turn it off.
 */
import { spawnSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PRISMA = "prisma@5.22.0"; // must match @prisma/client in package.json

// Use the locally installed CLI when present (dev / full installs); otherwise
// (NODE_ENV=production skips devDependencies) fetch the pinned version with npx.
function prismaCommand(args) {
  try {
    const pkg = createRequire(path.join(backendDir, "package.json")).resolve("prisma/package.json");
    return [process.execPath, [path.join(path.dirname(pkg), "build", "index.js"), ...args]];
  } catch {
    return ["npx", ["--yes", PRISMA, ...args]];
  }
}

function run(label, cmd, args) {
  console.log(`[db-sync] ${label}…`);
  const r = spawnSync(cmd, args, { cwd: backendDir, stdio: "inherit", env: process.env });
  if (r.status !== 0) {
    console.error(`\n[db-sync] !!! ${label} FAILED (exit ${r.status}). The server will start anyway.`);
    console.error("[db-sync] !!! Fix the problem above, then redeploy (or run it from the Render Shell).\n");
    return false;
  }
  return true;
}

if (process.env.SKIP_DB_SYNC === "true") {
  console.log("[db-sync] skipped (SKIP_DB_SYNC=true)");
} else if (!process.env.DATABASE_URL) {
  console.error("[db-sync] DATABASE_URL is not set; skipping");
} else {
  const [cmd, args] = prismaCommand([
    "migrate", "diff", "--from-url", process.env.DATABASE_URL,
    "--to-schema-datamodel", "prisma/schema.prisma", "--script",
  ]);
  console.log("[db-sync] previewing schema changes…");
  const diff = spawnSync(cmd, args, { cwd: backendDir, env: process.env, encoding: "utf8" });
  if (diff.status !== 0) {
    console.error(diff.stderr || diff.stdout);
    console.error("[db-sync] !!! could not preview schema changes. The server will start anyway.");
  } else {
    const sql = diff.stdout || "";
    const destructive = sql.split("\n").filter(l => /\bDROP\s+(COLUMN|TABLE)\b|\bALTER\s+COLUMN\s+"[^"]+"\s+(SET\s+DATA\s+)?TYPE\b/i.test(l));
    if (destructive.length) {
      console.error("\n[db-sync] !!! NOT applying schema changes: they would delete or convert existing data:");
      for (const l of destructive) console.error("[db-sync] !!!   " + l.trim());
      console.error("[db-sync] !!! Back up / migrate that data, then run `npx prisma db push --accept-data-loss` from the Render Shell.");
      console.error("[db-sync] !!! The server will start anyway.\n");
    } else {
      const pushArgs = ["db", "push", "--skip-generate"];
      if (/^\s*(ALTER|CREATE|DROP)\b/im.test(sql)) pushArgs.push("--accept-data-loss"); // only non-destructive changes remain
      if (run("prisma db push", ...prismaCommand(pushArgs))) {
        run("seed roles & permissions", process.execPath, ["prisma/seed-rbac.js"]);
      }
    }
  }
}
process.exit(0);
