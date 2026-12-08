import { useMemo, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import {
  EMPTY_FILTERS,
  distinctValues,
  filterTrades,
  presetRange,
  latestTradeDate,
  computeSummary,
  exportTradesReport,
} from "../../utils/exportReport";

const STAGES = ["Evaluación", "Express", "Fondeada", "Personal", "Backtest"];
const DIRECTIONS = ["Long", "Short"];
const OUTCOMES = ["Win", "Loss", "Break-even"];
const CLOSE_TYPES = ["TP", "SL", "BE", "BE positivo", "Parcial", "Manual"];
const PRESETS = [
  ["all", "Todo"],
  ["week", "Última semana"],
  ["month", "Último mes"],
  ["30d", "Últimos 30 días"],
  ["quarter", "Último trimestre"],
  ["year", "Último año"],
];
const FORMATS = [
  ["xlsx", "Excel (.xlsx)"],
  ["pdf", "PDF"],
  ["docx", "Word (.docx)"],
];

/** Toggle chips for a multi-select filter. Nothing selected = no filter. */
function Chips({ label, options, selected, onChange, translateOptions = false }) {
  const { t } = useLanguage();
  if (!options.length) return null;
  const toggle = (v) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-zinc-500 mb-1">
        {t(label)} {selected.length ? <span className="text-indigo-400">({selected.length})</span> : <span>· {t("todas")}</span>}
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => toggle(o)}
            className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
              selected.includes(o)
                ? "bg-indigo-600 border-indigo-500 text-white"
                : "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-600"
            }`}
          >
            {translateOptions ? t(o) : o}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Export dialog: pick the trades (dates, strategy, pattern, symbol, stage,
 * direction, outcome, close type, bias, review status) and the format
 * (Excel, PDF or Word). Shows how many trades will go out before exporting.
 *
 * Props:
 * - open, onClose
 * - trades: all trades of the active account
 * - accountName: shown in the report header and file name
 */
export default function ExportTradesModal({ open, onClose, trades = [], accountName = "" }) {
  const { t } = useLanguage();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [preset, setPreset] = useState("all");
  const [format, setFormat] = useState("xlsx");
  const [includeNotes, setIncludeNotes] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const options = useMemo(
    () => ({
      strategies: distinctValues(trades, "strategy_type"),
      patterns: distinctValues(trades, "pattern"),
      symbols: distinctValues(trades, "symbol"),
      stages: STAGES.filter((s) => trades.some((tr) => tr.stage === s)),
      closeTypes: CLOSE_TYPES.filter((c) => trades.some((tr) => tr.close_type === c)),
    }),
    [trades],
  );

  const selected = useMemo(() => filterTrades(trades, filters), [trades, filters]);
  const summary = useMemo(() => computeSummary(selected), [selected]);

  if (!open) return null;

  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));

  function applyPreset(key) {
    setPreset(key);
    set(presetRange(key, latestTradeDate(trades)));
  }

  function reset() {
    setFilters(EMPTY_FILTERS);
    setPreset("all");
  }

  async function handleExport() {
    if (!selected.length || busy) return;
    setBusy(true);
    setError(null);
    try {
      await exportTradesReport(selected, format, { accountName, filters, includeNotes });
      onClose?.();
    } catch (err) {
      console.error("EXPORT ERROR:", err);
      setError(t("No se pudo generar el archivo"));
    } finally {
      setBusy(false);
    }
  }

  const money = (v) => `${v < 0 ? "-" : ""}$${Math.abs(v || 0).toFixed(2)}`;

  return (
    <div className="fixed inset-0 z-[1050] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl">
        {/* HEADER */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-zinc-800">
          <div>
            <h2 className="text-xl font-bold text-white">{t("Exportar trades")}</h2>
            <p className="text-xs text-zinc-500">{accountName}</p>
          </div>
          <button
            onClick={onClose}
            aria-label={t("Close")}
            className="p-2 bg-zinc-800/50 hover:bg-zinc-700 rounded-full text-zinc-400 hover:text-white"
          >
            ✕
          </button>
        </div>

        {/* BODY */}
        <div className="overflow-y-auto px-6 py-4 space-y-5">
          {/* Dates */}
          <div>
            <div className="text-xs uppercase tracking-wide text-zinc-500 mb-1">{t("Período")}</div>
            <div className="flex flex-wrap gap-2 mb-2">
              {PRESETS.map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => applyPreset(k)}
                  className={`px-2.5 py-1 rounded-lg text-xs border ${
                    preset === k ? "bg-indigo-600 border-indigo-500 text-white" : "bg-zinc-950 border-zinc-800 text-zinc-300"
                  }`}
                >
                  {t(label)}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <label className="text-zinc-400">{t("Desde")}</label>
              <input
                type="date"
                value={filters.from}
                onChange={(e) => {
                  setPreset("");
                  set({ from: e.target.value });
                }}
                className="bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1"
              />
              <label className="text-zinc-400">{t("Hasta")}</label>
              <input
                type="date"
                value={filters.to}
                onChange={(e) => {
                  setPreset("");
                  set({ to: e.target.value });
                }}
                className="bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1"
              />
              <span className="text-xs text-zinc-500">{t("Los períodos se cuentan desde el último trade de la cuenta.")}</span>
            </div>
          </div>

          <Chips label="Estrategia" options={options.strategies} selected={filters.strategies} onChange={(v) => set({ strategies: v })} />
          <Chips label="Patrón" options={options.patterns} selected={filters.patterns} onChange={(v) => set({ patterns: v })} />
          <Chips label="Símbolo" options={options.symbols} selected={filters.symbols} onChange={(v) => set({ symbols: v })} />
          <Chips label="Etapa" options={options.stages} selected={filters.stages} onChange={(v) => set({ stages: v })} translateOptions />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Chips label="Dirección" options={DIRECTIONS} selected={filters.directions} onChange={(v) => set({ directions: v })} translateOptions />
            <Chips label="Resultado" options={OUTCOMES} selected={filters.outcomes} onChange={(v) => set({ outcomes: v })} translateOptions />
          </div>
          <Chips label="Tipo de cierre" options={options.closeTypes} selected={filters.closeTypes} onChange={(v) => set({ closeTypes: v })} translateOptions />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <label className="flex flex-col gap-1">
              <span className="text-xs uppercase tracking-wide text-zinc-500">{t("Sesgo")}</span>
              <select
                value={filters.bias}
                onChange={(e) => set({ bias: e.target.value })}
                className="bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5"
              >
                <option value="">{t("Todos")}</option>
                <option value="with">{t("A favor del sesgo")}</option>
                <option value="against">{t("En contra del sesgo")}</option>
                <option value="neutral">{t("Sesgo neutral")}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs uppercase tracking-wide text-zinc-500">{t("Revisión")}</span>
              <select
                value={filters.reviewed}
                onChange={(e) => set({ reviewed: e.target.value })}
                className="bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5"
              >
                <option value="">{t("Todos")}</option>
                <option value="yes">{t("Solo revisados")}</option>
                <option value="no">{t("Solo sin revisar")}</option>
              </select>
            </label>
          </div>

          {/* Format */}
          <div className="border-t border-zinc-800 pt-4 space-y-3">
            <div className="text-xs uppercase tracking-wide text-zinc-500">{t("Formato")}</div>
            <div className="flex flex-wrap gap-2">
              {FORMATS.map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFormat(k)}
                  className={`px-3 py-1.5 rounded-lg text-sm border ${
                    format === k ? "bg-indigo-600 border-indigo-500 text-white" : "bg-zinc-950 border-zinc-800 text-zinc-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm text-zinc-300">
              <input type="checkbox" checked={includeNotes} onChange={(e) => setIncludeNotes(e.target.checked)} />
              {t("Incluir notas (motivos, revisión, lección)")}
            </label>
          </div>
        </div>

        {/* FOOTER: preview of what goes out */}
        <div className="px-6 py-4 border-t border-zinc-800 space-y-3">
          <div className="text-sm text-zinc-300">
            {selected.length ? (
              <>
                <b>{selected.length}</b> {t("de")} {trades.length} {t("trades")} · {summary.first} {t("a")} {summary.last} · P/L{" "}
                <span className={summary.totalPL < 0 ? "text-rose-400" : "text-emerald-400"}>{money(summary.totalPL)}</span>
                {summary.rCount ? (
                  <>
                    {" "}
                    · {summary.totalR >= 0 ? "+" : ""}
                    {summary.totalR.toFixed(2)}R
                  </>
                ) : null}
              </>
            ) : (
              <span className="text-amber-400">{t("Ningún trade coincide con los filtros.")}</span>
            )}
          </div>
          {error && <div className="text-sm text-rose-400">{error}</div>}
          <div className="flex justify-between gap-3">
            <button onClick={reset} className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-sm">
              {t("Limpiar filtros")}
            </button>
            <button
              onClick={handleExport}
              disabled={!selected.length || busy}
              className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 font-medium text-sm"
            >
              {busy ? t("Generando...") : t("Exportar {n} trades", { n: selected.length })}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
