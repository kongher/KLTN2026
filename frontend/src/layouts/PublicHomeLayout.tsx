import { Outlet, useLocation } from "react-router-dom";
import CustomerFooter from "../components/customer/CustomerFooter";
import SiteHeader from "../components/SiteHeader";

export default function PublicHomeLayout() {
  const location = useLocation();
  const isHome = location.pathname === "/home";

  return (
    <div className="flex min-h-screen flex-col bg-spa-bg text-spa-text">
      <SiteHeader />

      {isHome ? (
        <div className="flex-1">
          <Outlet />
        </div>
      ) : (
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
          <Outlet />
        </main>
      )}

      <CustomerFooter />
    </div>
  );
}
