import { Navigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { useIsSigned } from "../lib/signature";
import { SignRequired } from "./SignRequired";

/**
 * PLU Role Hierarchy (International Standard)
 * Higher number = higher privilege
 */
export const ROLE_HIERARCHY: Record<string, number> = {
  "SUPER_ADMIN":    100,
  "PARTY_ADMIN":     80,
  "CANDIDATE":       60,
  "FIELD_LEADER":    40,
  "POLLING_AGENT":   20,
  "REVIEWER":        30,
  "MEMBER":          10,
  "CADRE":           10,
};

/**
 * Determine user's effective role from member object
 */
export function getUserRole(member: any): string {
  if (!member) return "MEMBER";
  // Capability flags win: every member has a base role (usually "CADRE"),
  // so checking member.role first would hide admin/reviewer access.
  if (member.isAdmin) return "SUPER_ADMIN";
  if (member.isReviewer && !(ROLE_HIERARCHY[member.role] > ROLE_HIERARCHY.REVIEWER)) return "REVIEWER";
  if (member.role && ROLE_HIERARCHY[member.role]) return member.role;
  return "MEMBER";
}

interface RoleGuardProps {
  children: React.ReactNode;
  allowedRoles: string[];
  requiredRegion?: string;
}

export function RoleGuard({ children, allowedRoles, requiredRegion }: RoleGuardProps) {
  const { member } = useAuth() as any;
  const signed = useIsSigned(member);

  if (!member) return <Navigate to="/" replace />;
  // Signing the card is compulsory before any signed-in page.
  if (!signed) return <SignRequired member={member} />;

  const userRole = getUserRole(member);
  const hasRole = allowedRoles.includes(userRole);

  // Geographic check — SUPER_ADMIN bypasses
  const hasRegionAccess =
    !requiredRegion ||
    userRole === "SUPER_ADMIN" ||
    !member.region ||
    member.region === requiredRegion;

  if (!hasRole || !hasRegionAccess) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
