import { Navigate, Outlet, useLocation } from "react-router-dom";
import CustomerFooter from "../components/customer/CustomerFooter";
import SiteHeader from "../components/SiteHeader";
import { useAuth } from "../contexts/AuthContext";

export default function CustomerLayout() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const isHome = location.pathname === "/customer/dashboard";

  if (!loading && user?.role === "CUSTOMER" && user.mustChangePassword) {
    return <Navigate to="/customer/first-login-password" replace />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-spa-bg text-spa-text">
      <SiteHeader />

      {isHome ? (
        <div className="flex-1">
          <Outlet />
        </div>
      ) : (
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
          <p className="mb-6 text-sm text-spa-muted">Xin chào, {user?.name}</p>
          <Outlet />
        </main>
      )}

      <CustomerFooter />
    </div>
  );
}
