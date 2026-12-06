import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import AppShell from "./AppShell";

export default function StaffLayout() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (!loading && user?.role === "STAFF" && user.mustChangePassword) {
    return (
      <Navigate to="/staff/first-login-password" replace state={{ from: location.pathname }} />
    );
  }

  return <AppShell role="STAFF" basePath="/staff" />;
}
