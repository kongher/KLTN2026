import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { fetchCategories } from "../../services/catalogService";
import type { ServiceCategory } from "../../types/service";

type CustomerServicesNavMenuProps = {
  basePath?: string;
};

export default function CustomerServicesNavMenu({
  basePath = "/customer/services",
}: CustomerServicesNavMenuProps) {
  const location = useLocation();
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<number | null>(null);

  const servicesActive =
    location.pathname === basePath || location.pathname.startsWith(`${basePath}/`);

  useEffect(() => {
    void fetchCategories()
      .then((items) => setCategories(items.filter((c) => c.status === "ACTIVE")))
      .catch(() => setCategories([]));
  }, []);

  function clearCloseTimer() {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }

  function openMenu() {
    clearCloseTimer();
    setOpen(true);
  }

  function scheduleClose() {
    clearCloseTimer();
    closeTimer.current = window.setTimeout(() => setOpen(false), 120);
  }

  return (
    <div
      className="relative"
      onMouseEnter={openMenu}
      onMouseLeave={scheduleClose}
    >
      <NavLink
        to={basePath}
        className={() =>
          `rounded-full px-4 py-2 text-sm transition ${
            servicesActive
              ? "bg-spa-primary text-white"
              : "text-spa-muted hover:bg-spa-primary/10 hover:text-spa-dark"
          }`
        }
      >
        Dịch vụ
      </NavLink>

      {open ? (
        <div
          className="absolute left-0 top-full z-50 pt-2"
          onMouseEnter={openMenu}
          onMouseLeave={scheduleClose}
        >
          <div className="min-w-[220px] rounded-2xl border border-black/5 bg-spa-white py-2 shadow-lg">
            <Link
              to={basePath}
              onClick={() => setOpen(false)}
              className="block px-4 py-2.5 text-sm font-medium text-spa-dark hover:bg-spa-primary/10"
            >
              Tất cả dịch vụ
            </Link>
            {categories.map((category) => (
              <Link
                key={category.id}
                to={`${basePath}?categoryId=${encodeURIComponent(category.id)}`}
                onClick={() => setOpen(false)}
                className="block px-4 py-2 text-sm text-spa-dark hover:bg-spa-primary/10 hover:text-spa-primary"
              >
                {category.name}
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}