import { Navigate } from "react-router-dom";

/** ID photo approval lives in the review queue (GET /review/photos/queue). */
export default function AdminPhotos() {
  return <Navigate to="/staff/review-queue" replace />;
}
