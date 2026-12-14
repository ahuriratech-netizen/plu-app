import { Navigate } from "react-router-dom";

/** Member approvals are handled by the real review queue (tentative members + ID photos). */
export default function AdminApprovals() {
  return <Navigate to="/staff/review-queue" replace />;
}
