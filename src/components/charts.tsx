// Dashboard charts. Colours were checked for colour-blind separation; labels always carry the meaning too.
import { useState, type KeyboardEvent, type PointerEvent } from "react";
import type { SalesDay } from "@/lib/api";
import { day, money } from "@/components/screens/shared";

const DAY_MS = 86_400_000;

/** Every date from `from` to `to`; days without sales count as zero. */
function fillDays(days: SalesDay[], from: string, to: string) {
  const byDay = new Map(days.map((item) => [item.day, item]));
  const count = Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.parse(from) + index * DAY_MS).toISOString().slice(0, 10);
    return { date, revenue: byDay.get(date)?.revenue ?? 0, orders: byDay.get(date)?.orders ?? 0 };
  });
}

function niceTop(peak: number) {
  const unit = 10 ** Math.floor(Math.log10(Math.max(peak, 10)));
  return ([1, 2, 4, 6, 8].find((step) => step * unit >= peak) ?? 10) * unit;
}

const shortDay = (date: string) =>
  new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export function SalesChart({ days, from, to }: { days: SalesDay[]; from: string; to: string }) {
  const [active, setActive] = useState<number | null>(null);
  const rows = fillDays(days, from, to);
  const last = rows.length - 1;
  if (!rows.some((row) => row.revenue > 0)) {
    return <div className="empty-state">No sales in this period.</div>;
  }
  const top = niceTop(Math.max(...rows.map((row) => row.revenue)));
  const points = rows.map(
    (row, index) => [(index / last) * 100, 100 - (row.revenue / top) * 100] as const,
  );
  // Horizontal control points keep the curve from overshooting the real values.
  const line = points
    .map(([x, y], index) => {
      const previous = points[index - 1];
      if (!previous) return `M${x} ${y}`;
      const middle = (previous[0] + x) / 2;
      return `C${middle} ${previous[1]} ${middle} ${y} ${x} ${y}`;
    })
    .join(" ");
  const ticks = last > 6 ? 3 : last;
  const labels = Array.from({ length: ticks + 1 }, (_, i) => Math.round((i / ticks) * last));

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.round(((event.clientX - box.left) / box.width) * last);
    setActive(Math.max(0, Math.min(last, index)));
  };
  const step = (event: KeyboardEvent) => {
    const move = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (!move) return;
    event.preventDefault();
    setActive((current) => Math.max(0, Math.min(last, (current ?? last) + move)));
  };
  const shown = active === null ? undefined : rows[active];
  const point = active === null ? undefined : points[active];

  return (
    <div className="sales-chart">
      <div className="chart-scale" aria-hidden>
        {[top, top / 2, 0].map((value) => (
          <span key={value}>{money(value)}</span>
        ))}
      </div>
      <div
        className="chart-plot"
        role="group"
        tabIndex={0}
        aria-label="Daily sales chart. Use the left and right arrow keys to read each day."
        onPointerMove={follow}
        onPointerDown={follow}
        onPointerLeave={() => setActive(null)}
        onFocus={() => setActive((current) => current ?? last)}
        onBlur={() => setActive(null)}
        onKeyDown={step}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="sales-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity=".2" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 50, 100].map((y) => (
            <line key={y} className="chart-grid-line" x1="0" x2="100" y1={y} y2={y} />
          ))}
          <path d={`${line} L100 100 L0 100 Z`} fill="url(#sales-fill)" />
          <path className="chart-line" d={line} />
        </svg>
        {shown && point && (
          <>
            <span className="chart-crosshair" style={{ left: `${point[0]}%` }} />
            <span className="chart-dot" style={{ left: `${point[0]}%`, top: `${point[1]}%` }} />
            <div
              className="chart-tooltip"
              role="status"
              style={{ left: `${point[0]}%`, translate: `${-point[0]}% 0` }}
            >
              <strong>{money(shown.revenue)}</strong>
              <span>
                {day(shown.date)}, {shown.orders} {shown.orders === 1 ? "order" : "orders"}
              </span>
            </div>
          </>
        )}
      </div>
      <div className="chart-days" aria-hidden>
        {labels.map((index) => (
          <span key={index}>{shortDay(rows[index]?.date ?? to)}</span>
        ))}
      </div>
    </div>
  );
}

/** Tiny columns for a stat tile; the last day is highlighted. */
export function MiniBars({ days, from, to }: { days: SalesDay[]; from: string; to: string }) {
  const rows = fillDays(days, from, to);
  const peak = Math.max(...rows.map((row) => row.revenue), 1);
  return (
    <span className="mini-bars" aria-hidden>
      {rows.map((row) => (
        <span
          key={row.date}
          title={`${day(row.date)}: ${money(row.revenue)}`}
          style={{ height: `${Math.max((row.revenue / peak) * 100, 10)}%` }}
        />
      ))}
    </span>
  );
}

export function Meter({
  value,
  total,
  tone = "",
}: {
  value: number;
  total: number;
  tone?: string;
}) {
  const share = total ? Math.min((value / total) * 100, 100) : 0;
  return (
    <span className={`meter ${tone}`} aria-hidden>
      <span style={{ width: `${share}%` }} />
    </span>
  );
}

export type Slice = { label: string; value: number; color: string; onClick: () => void };

export function Donut({ slices, unit }: { slices: Slice[]; unit: string }) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const visible = slices.filter((slice) => slice.value > 0);
  const gap = visible.length > 1 ? 1.2 : 0;
  const before = (index: number) =>
    visible.slice(0, index).reduce((sum, slice) => sum + (slice.value / total) * 100, 0);
  return (
    <div className="donut">
      <div className="donut-ring">
        <svg viewBox="0 0 120 120" aria-hidden>
          <circle className="donut-track" cx="60" cy="60" r="50" />
          {visible.map((slice, index) => (
            <circle
              key={slice.label}
              cx="60"
              cy="60"
              r="50"
              pathLength="100"
              stroke={slice.color}
              strokeDasharray={`${Math.max((slice.value / total) * 100 - gap, 0.6)} 100`}
              strokeDashoffset={-before(index)}
            >
              <title>{`${slice.label}: ${slice.value}`}</title>
            </circle>
          ))}
        </svg>
        <p>
          <strong>{total}</strong>
          {unit}
        </p>
      </div>
      <div className="donut-legend">
        {slices.map((slice) => (
          <button key={slice.label} onClick={slice.onClick}>
            <span className="donut-key" style={{ background: slice.color }} />
            {slice.label}
            <strong>{slice.value}</strong>
          </button>
        ))}
      </div>
    </div>
  );
}
