import { useMemo, useState } from "react";
import DayTooltip from "./DayTooltip";
import { useLanguage } from "../../context/LanguageContext";

/**
 * Annual heatmap (GitHub contributions style).
 *
 * - One square per day of the selected year: columns are weeks, rows are
 *   weekdays (Sun → Sat), month names on top.
 * - Color = day P/L: 4 shades of green for profit, 4 of red for loss, from
 *   the CSS variables --hm-win-1..4 / --hm-loss-1..4 (defined per theme in
 *   index.css). Shades use a square-root scale of |P/L| / biggest day of the
 *   year, so small days are still visible and big ones stand out.
 * - Hover: day stats. Click: `onSelectDay(dateKey)` (the dashboard opens that
 *   day and moves the calendar to that month).
 */

const pad = (n) => String(n).padStart(2, "0");
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function level(total, maxAbs) {
  if (!total) return 0;
  const t = Math.sqrt(Math.min(Math.abs(total) / maxAbs, 1));
  return Math.min(4, Math.max(1, Math.ceil(t * 4)));
}

function cellColor(stats, maxAbs) {
  if (!stats) return "var(--color-zinc-800)";
  if (!stats.total) return "var(--hm-even)";
  const l = level(stats.total, maxAbs);
  return stats.total > 0 ? `var(--hm-win-${l})` : `var(--hm-loss-${l})`;
}

export default function Heatmap({ trades, onSelectDay }) {
  const { t: tr, locale } = useLanguage();
  const currentYear = new Date().getFullYear();

  const [hoveredDay, setHoveredDay] = useState(null);
  const [hoverPos, setHoverPos] = useState({ x: 0, y: 0 });

  // Day stats for every day with trades (all years)
  const statsMap = useMemo(() => {
    const map = {};
    (trades || []).forEach((t) => {
      if (!t.entry_date) return;
      const d = new Date(t.entry_date);
      if (isNaN(d)) return;
      // Same day convention as the calendar and the trades filter (UTC date)
      const key = d.toISOString().slice(0, 10);
      if (!map[key]) map[key] = { total: 0, count: 0, wins: 0, losses: 0, be: 0 };
      const p = Number(t.profit_loss || 0);
      map[key].total += p;
      map[key].count++;
      if (p > 0) map[key].wins++;
      else if (p < 0) map[key].losses++;
      else map[key].be++;
    });
    return map;
  }, [trades]);

  // Years with trades (+ current), newest first. Default: latest year with trades.
  const years = useMemo(() => {
    const set = new Set([currentYear]);
    Object.keys(statsMap).forEach((k) => set.add(Number(k.slice(0, 4))));
    return [...set].sort((a, b) => b - a);
  }, [statsMap, currentYear]);
  const latestWithTrades = useMemo(() => {
    const ys = Object.keys(statsMap).map((k) => Number(k.slice(0, 4)));
    return ys.length ? Math.max(...ys) : currentYear;
  }, [statsMap, currentYear]);
  const [pickedYear, setPickedYear] = useState(null);
  const year = pickedYear ?? latestWithTrades;

  // Weeks grid: from the Sunday on/before Jan 1 to the Saturday on/after Dec 31
  const weeks = useMemo(() => {
    const first = new Date(year, 0, 1);
    const start = new Date(year, 0, 1 - first.getDay());
    const last = new Date(year, 11, 31);
    const end = new Date(year, 11, 31 + (6 - last.getDay()));
    const out = [];
    for (let d = new Date(start); d <= end; ) {
      const week = [];
      for (let i = 0; i < 7; i++) {
        week.push(d.getFullYear() === year ? new Date(d) : null);
        d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
      }
      out.push(week);
    }
    return out;
  }, [year]);

  // Year summary + scale
  const summary = useMemo(() => {
    let maxAbs = 0;
    let pl = 0;
    let green = 0;
    let red = 0;
    let days = 0;
    Object.entries(statsMap).forEach(([k, s]) => {
      if (Number(k.slice(0, 4)) !== year) return;
      days++;
      pl += s.total;
      if (s.total > 0) green++;
      else if (s.total < 0) red++;
      maxAbs = Math.max(maxAbs, Math.abs(s.total));
    });
    return { maxAbs: maxAbs || 1, pl, green, red, days };
  }, [statsMap, year]);

  // Month label above the first week that contains the 1st of each month
  const monthLabels = weeks.map((week) => {
    const firstOfMonth = week.find((d) => d && d.getDate() === 1);
    if (!firstOfMonth) return "";
    const name = firstOfMonth.toLocaleString(locale, { month: "short" }).replace(".", "");
    return name.charAt(0).toUpperCase() + name.slice(1);
  });

  const weekdayLabels = [1, 3, 5].map((wd) => {
    const name = new Date(2023, 0, 1 + wd).toLocaleString(locale, { weekday: "short" }).replace(".", "");
    return [wd, name.charAt(0).toUpperCase() + name.slice(1)];
  });

  const money = (v) =>
    `${v < 0 ? "-" : "+"}$${Math.abs(v).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const CELL = 14; // px
  const GAP = 3; // px

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 relative h-full">
      {/* Header: summary + year */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <span className="text-zinc-400">
            {tr("Resultado del año")}:{" "}
            <strong className={summary.pl > 0 ? "text-emerald-400" : summary.pl < 0 ? "text-red-400" : "text-white"}>
              {money(summary.pl)}
            </strong>
          </span>
          <span className="text-zinc-400">
            {tr("Días operados")}: <strong className="text-white">{summary.days}</strong>
          </span>
          <span className="text-zinc-400">
            {tr("Días verdes")}: <strong className="text-emerald-400">{summary.green}</strong>
            {" · "}
            {tr("Días rojos")}: <strong className="text-red-400">{summary.red}</strong>
          </span>
        </div>
        <select
          value={year}
          onChange={(e) => setPickedYear(Number(e.target.value))}
          className="bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-sm font-semibold cursor-pointer"
          aria-label={tr("Año")}
        >
          {years.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </div>

      {/* Grid */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex flex-col" style={{ gap: GAP }}>
          {/* month labels */}
          <div className="flex" style={{ gap: GAP, marginLeft: 32 }}>
            {monthLabels.map((m, i) => (
              <div key={i} className="text-[11px] text-zinc-500 overflow-visible whitespace-nowrap" style={{ width: CELL }}>
                {m}
              </div>
            ))}
          </div>

          <div className="flex" style={{ gap: GAP }}>
            {/* weekday labels */}
            <div className="flex flex-col" style={{ gap: GAP, width: 32 - GAP }}>
              {[0, 1, 2, 3, 4, 5, 6].map((wd) => (
                <div key={wd} className="text-[10px] text-zinc-500 leading-none flex items-center" style={{ height: CELL }}>
                  {weekdayLabels.find(([w]) => w === wd)?.[1] || ""}
                </div>
              ))}
            </div>

            {weeks.map((week, wi) => (
              <div key={wi} className="flex flex-col" style={{ gap: GAP }}>
                {week.map((d, di) => {
                  if (!d) return <div key={di} style={{ width: CELL, height: CELL }} />;
                  const key = dayKey(d);
                  const stats = statsMap[key];
                  return (
                    <div
                      key={di}
                      onMouseEnter={(e) => {
                        setHoveredDay(key);
                        setHoverPos({ x: e.clientX, y: e.clientY });
                      }}
                      onMouseLeave={() => setHoveredDay(null)}
                      onClick={() => stats && onSelectDay && onSelectDay(key)}
                      className={`rounded-[3px] ${stats ? "cursor-pointer hover:outline hover:outline-1 hover:outline-zinc-400" : ""}`}
                      style={{ width: CELL, height: CELL, background: cellColor(stats, summary.maxAbs) }}
                      title={stats ? undefined : d.toLocaleDateString(locale)}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-1.5 mt-3 text-xs text-zinc-400">
        <span className="me-1">{tr("Pérdida")}</span>
        {[4, 3, 2, 1].map((l) => (
          <div key={`l${l}`} className="rounded-[3px]" style={{ width: CELL, height: CELL, background: `var(--hm-loss-${l})` }} />
        ))}
        <div className="rounded-[3px] mx-1" style={{ width: CELL, height: CELL, background: "var(--color-zinc-800)" }} title={tr("Sin trades")} />
        {[1, 2, 3, 4].map((l) => (
          <div key={`w${l}`} className="rounded-[3px]" style={{ width: CELL, height: CELL, background: `var(--hm-win-${l})` }} />
        ))}
        <span className="ms-1">{tr("Ganancia")}</span>
        <span className="ms-3 text-zinc-500">{tr("Más intenso = día más grande. Clic en un día para ver sus trades.")}</span>
      </div>

      {hoveredDay && statsMap[hoveredDay] && (
        <div style={{ position: "fixed", left: hoverPos.x + 10, top: hoverPos.y + 10, zIndex: 50 }}>
          <DayTooltip day={hoveredDay} stats={statsMap[hoveredDay]} />
        </div>
      )}
    </div>
  );
}
