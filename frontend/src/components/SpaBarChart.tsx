import { useState } from "react";
import { formatPrice } from "../utils/format";
import type { StatsPoint } from "../services/statsService";

export default function SpaBarChart({ points }: { points: StatsPoint[] }) {
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(1, ...points.map((point) => point.amount));
  const current = points.find((point) => point.key === active);

  if (points.length === 0) {
    return <p className="py-8 text-center text-sm text-spa-muted">Chưa có doanh thu trong khoảng này.</p>;
  }

  return (
    <div>
      <div className="mb-2 min-h-5 text-sm text-spa-dark">
        {current ? (
          <span>
            {current.label}: <span className="font-semibold text-[#8a6b3c]">{formatPrice(current.amount)}</span>
          </span>
        ) : (
          <span className="text-spa-muted">Chạm hoặc di chuột vào cột để xem số tiền</span>
        )}
      </div>
      <div className="overflow-x-auto">
        <div className="flex h-48 min-w-full items-end gap-1" style={{ minWidth: Math.max(points.length * 28, 280) }}>
          {points.map((point) => {
            const height = point.amount <= 0 ? 2 : Math.max(8, Math.round((point.amount / max) * 160));
            const selected = point.key === active;
            return (
              <button
                key={point.key}
                type="button"
                title={`${point.label}: ${formatPrice(point.amount)}`}
                onMouseEnter={() => setActive(point.key)}
                onFocus={() => setActive(point.key)}
                onClick={() => setActive(point.key)}
                className="flex min-w-6 flex-1 flex-col items-center justify-end"
              >
                <span
                  className={`w-full max-w-8 rounded-t-md ${selected ? "bg-spa-primary" : "bg-[#C9A46C]"}`}
                  style={{ height }}
                />
                <span className="mt-1 w-full truncate text-center text-[10px] text-spa-muted">{point.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
