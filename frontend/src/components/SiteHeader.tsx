import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/useAuth";
import { useHomeContent } from "../contexts/useHomeContent";
import { scrollToSection } from "../utils/scrollToSection";
import NotificationBell from "./NotificationBell";
import CustomerServicesNavMenu from "./customer/CustomerServicesNavMenu";

function navClass(isActive: boolean) {
  return `rounded-full px-4 py-2 text-sm transition ${
    isActive
      ? "bg-spa-primary text-white"
      : "text-spa-muted hover:bg-spa-primary/10 hover:text-spa-dark"
  }`;
}

export default function SiteHeader() {
  const { user, logout } = useAuth();
  const { settings } = useHomeContent();
  const navigate = useNavigate();
  const location = useLocation();
  const brand = settings.name?.trim() || "Lumina Spa";
  const isCustomer = user?.role === "CUSTOMER";
  const homePath = isCustomer ? "/customer/dashboard" : "/home";
  const servicesBase = isCustomer ? "/customer/services" : "/services";
  const offersTo = isCustomer ? "/customer/coupons" : "/promotions";
  const onHome = location.pathname === homePath;
  const introActive = onHome && location.hash === "#about-us";
  const homeActive = onHome && !introActive;

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  function handleIntroClick() {
    if (onHome) {
      scrollToSection("about-us");
    }
    navigate(`${homePath}#about-us`);
  }

  function handleHomeClick() {
    if (!onHome) return;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-spa-primary/15 bg-spa-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
        <NavLink to={homePath} className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.28em] text-spa-accent">{brand}</p>
          <p className="text-xl font-semibold tracking-tight text-spa-dark">{brand}</p>
        </NavLink>

        {user?.role === "ADMIN" ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleIntroClick}
              className={navClass(introActive)}
            >
              Giới thiệu
            </button>
            <Link
              to="/admin/dashboard"
              className="rounded-full bg-spa-primary px-5 py-2.5 text-sm font-medium text-white hover:bg-spa-dark"
            >
              Quay lại Admin
            </Link>
          </div>
        ) : (
          <nav className="flex flex-wrap items-center gap-1 sm:gap-2">
            <NavLink to={homePath} end onClick={handleHomeClick} className={() => navClass(homeActive)}>
              Trang chủ
            </NavLink>
            <button type="button" onClick={handleIntroClick} className={navClass(introActive)}>
              Giới thiệu
            </button>
            <CustomerServicesNavMenu basePath={servicesBase} />
            {isCustomer ? (
              <NavLink
                to="/customer/bookings"
                className={({ isActive }) => navClass(isActive)}
              >
                Lịch hẹn
              </NavLink>
            ) : null}
            <NavLink to={offersTo} className={({ isActive }) => navClass(isActive)}>
              Ưu đãi
            </NavLink>
            {isCustomer ? (
              <NavLink to="/customer/profile" className={({ isActive }) => navClass(isActive)}>
                Hồ sơ
              </NavLink>
            ) : null}
            {isCustomer ? <NotificationBell inboxBasePath="/customer/inbox" /> : null}
            {user?.role === "STAFF" ? (
              <Link to="/staff/dashboard" className={navClass(false)}>
                Trang nhân viên
              </Link>
            ) : null}
            {user ? (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="rounded-full border border-spa-primary/20 px-4 py-2 text-sm text-spa-dark hover:bg-spa-primary hover:text-white"
              >
                Đăng xuất
              </button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-full px-3 py-2 text-sm text-spa-dark/80 transition hover:text-spa-dark"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  className="rounded-full border border-spa-primary/30 px-4 py-2 text-sm text-spa-dark transition hover:border-spa-primary/50 hover:bg-spa-primary/5"
                >
                  Đăng ký
                </Link>
              </>
            )}
          </nav>
        )}
      </div>
    </header>
  );
}
