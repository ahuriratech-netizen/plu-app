/**
 * RBAC seed — populates roles, permissions, role-permission mappings,
 * and migrates existing isAdmin/isReviewer flags into role assignments.
 * Idempotent: safe to run multiple times.
 */
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

const ROLES = [
  { name: "SUPER_ADMIN",   description: "Full system administration" },
  { name: "ADMIN",         description: "General administration" },
  { name: "REVIEWER",      description: "Registration review queue" },
  { name: "LEGAL",         description: "Legal review of corruption cases" },
  { name: "INVESTIGATION", description: "Case investigation" },
  { name: "PROSECUTION",   description: "Prosecution referral and tracking" },
  { name: "COURT",         description: "Court records management" },
  { name: "OFFICER",       description: "Patriotic Officer" },
  { name: "MEMBER",        description: "Ordinary member" },
];

const PERMISSIONS = [
  { resource: "member",        action: "read",     description: "View member records" },
  { resource: "member",        action: "suspend",  description: "Suspend members" },
  { resource: "member",        action: "activate", description: "Activate members" },
  { resource: "member",        action: "role",     description: "Assign roles to members" },
  { resource: "endorsement",   action: "read",     description: "View endorsement stats" },
  { resource: "endorsement",   action: "export",   description: "Export endorsement data" },
  { resource: "review",        action: "read",     description: "View review queue" },
  { resource: "review",        action: "decide",   description: "Approve/reject registrations" },
  { resource: "case",          action: "create",   description: "Create corruption case" },
  { resource: "case",          action: "read",     description: "Read case details" },
  { resource: "case",          action: "advance",  description: "Advance case stage" },
  { resource: "case",          action: "evidence", description: "Upload/view case evidence" },
  { resource: "legal",         action: "read",     description: "Read legal review cases" },
  { resource: "legal",         action: "decide",   description: "Rule on legal review" },
  { resource: "investigation", action: "read",     description: "Read investigation cases" },
  { resource: "investigation", action: "update",   description: "Update investigation notes" },
  { resource: "prosecution",   action: "read",     description: "Read prosecution cases" },
  { resource: "prosecution",   action: "refer",    description: "Refer case to court" },
  { resource: "court",         action: "read",     description: "Read court records" },
  { resource: "court",         action: "write",    description: "Write court verdicts" },
  { resource: "audit",         action: "read",     description: "Read audit logs" },
  { resource: "system",        action: "config",   description: "System configuration" },
];

const ROLE_PERMISSIONS = {
  SUPER_ADMIN: ["*"],
  ADMIN: [
    "member:read","member:suspend","member:activate","member:role",
    "endorsement:read","endorsement:export",
    "review:read","review:decide",
    "case:read","audit:read",
  ],
  REVIEWER: ["member:read","review:read","review:decide","endorsement:read"],
  LEGAL: ["case:read","case:advance","legal:read","legal:decide"],
  INVESTIGATION: ["case:read","case:advance","case:evidence","investigation:read","investigation:update"],
  PROSECUTION: ["case:read","prosecution:read","prosecution:refer"],
  COURT: ["case:read","court:read","court:write"],
  OFFICER: ["member:read","endorsement:read"],
  MEMBER: ["endorsement:read"],
};

async function main() {
  console.log("Seeding RBAC…");

  const roleMap = {};
  for (const r of ROLES) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description, isSystem: true },
      create: { name: r.name, description: r.description, isSystem: true },
    });
    roleMap[r.name] = role;
  }
  console.log("  " + ROLES.length + " roles");

  const permMap = {};
  for (const p of PERMISSIONS) {
    const perm = await prisma.permission.upsert({
      where: { name: p.resource + ":" + p.action },
      update: { description: p.description, resource: p.resource, action: p.action },
      create: { name: p.resource + ":" + p.action, description: p.description, resource: p.resource, action: p.action },
    });
    permMap[p.resource + ":" + p.action] = perm;
  }
  console.log("  " + PERMISSIONS.length + " permissions");

  for (const roleName of Object.keys(ROLE_PERMISSIONS)) {
    const role = roleMap[roleName];
    const permNames = ROLE_PERMISSIONS[roleName];
    const targets = permNames[0] === "*" ? Object.values(permMap) : permNames.map(function(n) { return permMap[n]; });
    for (const perm of targets) {
      if (!perm) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
        update: {},
        create: { roleId: role.id, permissionId: perm.id },
      });
    }
  }
  console.log("  role→permission links created");

  // Bulk inserts with skipDuplicates: a few queries no matter how many members exist,
  // so this is cheap enough to run on every deploy.
  async function grant(memberIds, roleName) {
    if (!memberIds.length) return 0;
    const r = await prisma.userRole.createMany({
      data: memberIds.map(function(id) { return { memberId: id, roleId: roleMap[roleName].id }; }),
      skipDuplicates: true,
    });
    return r.count;
  }

  const admins = await prisma.member.findMany({ where: { isAdmin: true }, select: { id: true } });
  const reviewers = await prisma.member.findMany({ where: { isReviewer: true }, select: { id: true } });
  await grant(admins.map(function(m) { return m.id; }), "ADMIN");
  await grant(reviewers.map(function(m) { return m.id; }), "REVIEWER");
  console.log("  migrated " + admins.length + " isAdmin, " + reviewers.length + " isReviewer");

  const allMembers = await prisma.member.findMany({ select: { id: true } });
  const added = await grant(allMembers.map(function(m) { return m.id; }), "MEMBER");
  console.log("  " + allMembers.length + " members have MEMBER (" + added + " new)");

  // SUPER_ADMIN: PC-100006 is the demo seed admin. In production that PC number may
  // belong to a real person, so there it is only granted when RBAC_SUPER_ADMIN_PC is set.
  const superPc = process.env.RBAC_SUPER_ADMIN_PC ||
    (process.env.NODE_ENV === "production" ? null : "PC-100006");
  if (superPc) {
    const superAdmin = await prisma.member.findUnique({ where: { pcNumber: superPc } });
    if (superAdmin) {
      await grant([superAdmin.id], "SUPER_ADMIN");
      console.log("  " + superAdmin.pcNumber + " → SUPER_ADMIN");
    } else {
      console.log("  RBAC_SUPER_ADMIN_PC " + superPc + " not found; no SUPER_ADMIN granted");
    }
  } else {
    console.log("  no SUPER_ADMIN granted (set RBAC_SUPER_ADMIN_PC to choose one)");
  }

  const roles = await prisma.role.count();
  const perms = await prisma.permission.count();
  const userRoles = await prisma.userRole.count();
  const rolePerms = await prisma.rolePermission.count();
  console.log("\nDone. Roles: " + roles + ", Permissions: " + perms + ", UserRoles: " + userRoles + ", RolePerms: " + rolePerms);
}

main().catch(function(e) { console.error(e); process.exit(1); }).finally(function() { prisma.$disconnect(); });