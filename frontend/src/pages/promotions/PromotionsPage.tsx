import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useHomeContent } from "../../contexts/HomeContentContext";
import { useSpaPaths } from "../../hooks/useSpaPaths";
import { fetchPublicPromotions, type PublicPromotion } from "../../services/couponService";
import { formatPrice } from "../../utils/format";

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  return date.toLocaleDateString("vi-VN");
}

export default function PromotionsPage() {
  const { settings } = useHomeContent();
  const paths = useSpaPaths();
  const [programs, setPrograms] = useState<PublicPromotion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void fetchPublicPromotions()
      .then(setPrograms)
      .catch(() => setPrograms([]))
      .finally(() => setLoading(false));
  }, []);

  const stories = useMemo(
    () =>
      settings.promotions.filter((item) => item.title?.trim() || item.description?.trim()),
    [settings.promotions]
  );

  const empty = !loading && programs.length === 0 && stories.length === 0;

  return (
    <section>
      <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Ưu đãi</p>
      <h2 className="mt-2 text-3xl font-semibold text-spa-dark">Chương trình dành cho bạn</h2>
      <p className="mt-3 max-w-2xl leading-7 text-spa-muted">
        Xem các ưu đãi đang diễn ra tại Lumina Spa. Đăng nhập để nhận mã giảm giá vào tài khoản và
        dùng khi đặt lịch.
      </p>

      {loading ? <p className="mt-8 text-spa-muted">Đang tải ưu đãi...</p> : null}

      {empty ? (
        <p className="mt-8 rounded-2xl border border-dashed border-black/10 bg-spa-white p-8 text-center text-sm text-spa-muted">
          Hiện chưa có chương trình ưu đãi. Hãy theo dõi Lumina Spa để nhận ưu đãi mới.
        </p>
      ) : null}

      {stories.length > 0 ? (
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {stories.map((item) => (
            <article key={item.id} className="rounded-2xl bg-spa-white p-6 shadow-sm">
              {item.badge ? (
                <p className="text-xs uppercase tracking-[0.2em] text-spa-accent">{item.badge}</p>
              ) : null}
              <h3 className="mt-2 text-xl font-semibold text-spa-dark">{item.title}</h3>
              {item.description ? (
                <p className="mt-3 leading-7 text-spa-muted">{item.description}</p>
              ) : null}
              {item.highlight ? (
                <p className="mt-3 text-sm font-medium text-spa-primary">{item.highlight}</p>
              ) : null}
              {item.code ? (
                <p className="mt-3 text-sm tracking-wide text-spa-dark">Mã: {item.code}</p>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}

      {programs.length > 0 ? (
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {programs.map((program) => (
            <article key={program.id} className="rounded-2xl border border-black/5 bg-spa-white p-6 shadow-sm">
              <p className="text-xs uppercase tracking-[0.2em] text-spa-accent">Đang diễn ra</p>
              <h3 className="mt-2 text-xl font-semibold text-spa-dark">{program.name}</h3>
              <p className="mt-2 text-sm font-medium text-spa-primary">{program.discountLabel}</p>
              {program.description ? (
                <p className="mt-3 leading-7 text-spa-muted">{program.description}</p>
              ) : null}
              <p className="mt-4 text-xs text-spa-muted">
                {formatDate(program.startDate)} – {formatDate(program.endDate)}
                {program.minOrderAmount != null
                  ? ` · Đơn tối thiểu ${formatPrice(program.minOrderAmount)}`
                  : ""}
              </p>
            </article>
          ))}
        </div>
      ) : null}

      <Link
        to={paths.bookingsNew}
        className="mt-8 inline-flex rounded-full bg-spa-accent px-5 py-2.5 text-sm font-semibold text-spa-dark hover:opacity-90"
      >
        Đặt lịch ngay
      </Link>
    </section>
  );
}
