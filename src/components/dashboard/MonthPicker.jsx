import { useLanguage } from "../../context/LanguageContext";

/**
 * Month navigation for the calendar and heatmap:
 * ← [month] [year] →  +  "Today"  (compact: only the two selects).
 * The year list goes from the oldest trade to the current year, so any month
 * with trades is one or two clicks away.
 */
export default function MonthPicker({ year, month, onChange, trades = [], compact = false }) {
  const { t, locale } = useLanguage();
  const today = new Date();

  const currentYear = today.getFullYear();
  // Years from the oldest trade to the current one (newest first)
  let min = currentYear;
  let max = currentYear;
  trades.forEach((tr) => {
    const y = new Date(tr.entry_date).getFullYear();
    if (!isNaN(y)) {
      min = Math.min(min, y);
      max = Math.max(max, y);
    }
  });
  min = Math.min(min, year);
  max = Math.max(max, year);
  const years = Array.from({ length: max - min + 1 }, (_, i) => max - i);


  const months = Array.from({ length: 12 }, (_, m) => {
    const name = new Date(2000, m, 1).toLocaleString(locale, { month: compact ? "short" : "long" });
    return name.charAt(0).toUpperCase() + name.slice(1);
  });

  const shift = (delta) => {
    const d = new Date(year, month + delta, 1);
    onChange(d.getFullYear(), d.getMonth());
  };

  const isCurrent = year === today.getFullYear() && month === today.getMonth();
  const selectCls =
    "bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-sm font-semibold cursor-pointer";

  const monthSelect = (
    <select
      value={month}
      onChange={(e) => onChange(year, Number(e.target.value))}
      className={selectCls}
      aria-label={t("Mes")}
    >
      {months.map((name, m) => (
        <option key={m} value={m}>{name}</option>
      ))}
    </select>
  );
  const yearSelect = (
    <select
      value={year}
      onChange={(e) => onChange(Number(e.target.value), month)}
      className={selectCls}
      aria-label={t("Año")}
    >
      {years.map((y) => (
        <option key={y} value={y}>{y}</option>
      ))}
    </select>
  );

  // Compact (narrow cards such as the heatmap): just the two selects
  if (compact) {
    return (
      <div className="flex items-center justify-center gap-2 mb-3">
        {monthSelect}
        {yearSelect}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2 mb-3">
      <button
        type="button"
        onClick={() => shift(-1)}
        className="px-2 py-1 bg-zinc-800 rounded"
        aria-label={t("Mes anterior")}
      >
        ←
      </button>

      <div className="flex items-center gap-2 flex-wrap justify-center">
        {monthSelect}
        {yearSelect}
        {!isCurrent && (
          <button
            type="button"
            onClick={() => onChange(today.getFullYear(), today.getMonth())}
            className="px-2 py-1 text-xs rounded border border-zinc-700 text-zinc-400 hover:text-white"
          >
            {t("Hoy")}
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => shift(1)}
        className="px-2 py-1 bg-zinc-800 rounded"
        aria-label={t("Mes siguiente")}
      >
        →
      </button>
    </div>
  );
}
