import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getTrades } from "../api/trades";
import { useAccount } from "../context/AccountContext";

import LocalTimeCard from "../components/dashboard/LocalTimeCard";
import MarketTimesCard from "../components/dashboard/MarketTimesCard";
import EconomicCalendarCard from "../components/dashboard/EconomicCalendarCard";

import WinLossBar from "../components/dashboard/WinLossBar";
import WinLossPie from "../components/dashboard/WinLossPie";
import EquityCurve from "../components/dashboard/EquityCurve";
import ModelInsights from "../components/dashboard/ModelInsights";
import SessionFilter from "../components/dashboard/SessionFilter";
import TradesTable from "../components/dashboard/TradesTable";
import Calendar from "../components/dashboard/Calendar";
import Heatmap from "../components/dashboard/Heatmap";
import DayDrawer from "../components/dashboard/DayDrawer";

import { withSession } from "../utils/sessions";
import LivermorePanel from "../components/wizard/LivermorePanel";
import ExportTradesModal from "../components/export/ExportTradesModal";
import { useLanguage } from "../context/LanguageContext";
import { statsR, hasExecutionReview, rMultiple } from "../utils/model";

/**
 * Main Dashboard Page.
 * The central hub of the application, displaying high-level metrics, charts, and recent activity.
 * 
 * Features:
 * - Loads trades for the active account.
 * - Aggregates data for charts (Equity, Win/Loss, Heatmap).
 * - Provides global filtering by Session.
 * - Allows drilling down into specific days via the Calendar/Heatmap.
 * - Exports data to Excel.
 */
export default function Dashboard() {
  const navigate = useNavigate();
  const { t, locale } = useLanguage();
  const { activeAccount, loading: accountLoading } = useAccount();

  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState("All");
  const [exportOpen, setExportOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState(null);
  // Month shown by the calendar and the heatmap (kept in sync)
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const calYear = calendarMonth.year;
  const calMonth = calendarMonth.month;
  const setCalMonth = (year, month) => setCalendarMonth({ year, month });

  // ==========================
  // LOAD TRADES
  // ==========================
  async function load() {
    if (!activeAccount?._id) return;
    
    setLoading(true);
    setTrades([]);
    setSelectedDay(null);

    try {
      const data = await getTrades(); 
      setTrades(withSession(Array.isArray(data) ? data : []));
    } catch (e) {
      console.error("Error loading trades", e);
      setTrades([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (accountLoading) return;

    if (!activeAccount?._id) {
      setTrades([]);
      setSelectedDay(null);
      setLoading(false);
      return;
    }

    load();
  }, [activeAccount?._id, accountLoading]);

  // ==========================
  // FILTERS
  // ==========================
  const filtered = useMemo(() => {
    if (session === "All") return trades;
    return trades.filter((t) => t._session === session);
  }, [trades, session]);

  const dayFiltered = useMemo(() => {
    if (!selectedDay) return filtered;

    return filtered.filter((t) => {
      if (!t.entry_date) return false;
      const d = new Date(t.entry_date).toISOString().slice(0, 10);
      return d === selectedDay;
    });
  }, [filtered, selectedDay]);

  // ==========================
  // SUMMARY (top strip)
  // ==========================
  const summary = useMemo(() => {
    const closed = filtered.filter(
      (tr) => tr.profit_loss !== null && tr.profit_loss !== undefined && !isNaN(Number(tr.profit_loss)),
    );
    const pl = closed.reduce((acc, tr) => acc + Number(tr.profit_loss), 0);
    const wins = closed.filter((tr) => Number(tr.profit_loss) > 0).length;
    const r = statsR(filtered);
    const balance = Number(activeAccount?.initialBalance) || 0;
    return {
      pl,
      ret: balance > 0 ? (pl / balance) * 100 : null,
      winRate: closed.length ? wins / closed.length : null,
      expectancy: r.expectancy,
      totalR: r.totalR,
      n: filtered.length,
      pending: filtered.filter((tr) => rMultiple(tr) !== null && !hasExecutionReview(tr)).length,
    };
  }, [filtered, activeAccount?.initialBalance]);

  // ==========================
  // STATES
  // ==========================
  if (accountLoading || loading) {
    return <div className="p-6 text-zinc-400">{t("Loading dashboard…")}</div>;
  }

  // 🔥 Estado vacío: no hay cuenta activa real (en DB)
  if (!activeAccount?._id) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
          <h2 className="text-xl font-bold text-white mb-2">
            {t("No hay una cuenta activa")}
          </h2>
          <p className="text-sm text-zinc-400 mb-4">
            {t("Activá una cuenta desde")} <b>{t("Cuentas")}</b> {t("para poder ver el dashboard y cargar trades.")}
          </p>
          <a
            href="/accounts"
            className="inline-block px-4 py-2 rounded bg-indigo-600 hover:bg-indigo-500"
          >
            {t("Ir a Cuentas")}
          </a>
        </div>
      </div>
    );
  }


  const money = (v) =>
    `${v < 0 ? "-" : ""}$${Math.abs(v).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const tone = (v) => (v > 0 ? "text-emerald-400" : v < 0 ? "text-red-400" : "text-white");
  const accountTypeLabel = { real: t("Real"), evaluacion: t("Evaluación"), demo: t("Demo"), fondeo: t("Fondeo") }[activeAccount?.accountType] || "";

  // ==========================
  // RENDER
  // ==========================
  return (
    <div className="space-y-6">
      {/* ======================= HEADER BAND ======================= */}
      <div className="ficha-band px-4 px-md-5 py-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div className="text-3xl font-extrabold tracking-tight">MIKI TRADING</div>
        <div className="d-flex flex-wrap align-items-center gap-3">
          <div className="text-end">
            <div className="text-lg font-bold uppercase tracking-wide">{t("Dashboard de trading")}</div>
            <div className="text-sm opacity-75">
              {activeAccount.name}
              {accountTypeLabel && ` · ${accountTypeLabel}`}
            </div>
          </div>
          <button onClick={() => navigate("/new-trade")} className="btn btn-light btn-sm fw-semibold">
            {t("New Trade")}
          </button>
          <button onClick={() => setExportOpen(true)} className="btn btn-outline-light btn-sm">
            {t("Exportar")}
          </button>
        </div>
      </div>

      {/* ======================= SUMMARY STRIP ======================= */}
      <div className="ficha-panel px-4 py-3">
        <div className="row g-3">
          <div className="col-6 col-md">
            <div className="ficha-label">{t("Resultado")}</div>
            <div className={`text-3xl font-bold ${tone(summary.pl)}`}>{money(summary.pl)}</div>
          </div>
          <div className="col-6 col-md">
            <div className="ficha-label">{t("Retorno")}</div>
            <div className={`text-3xl font-bold ${tone(summary.ret)}`}>
              {summary.ret === null ? "—" : `${summary.ret >= 0 ? "+" : ""}${summary.ret.toFixed(2)}%`}
            </div>
          </div>
          <div className="col-6 col-md">
            <div className="ficha-label">{t("Win rate")}</div>
            <div className="text-3xl font-bold text-white">
              {summary.winRate === null ? "—" : `${Math.round(summary.winRate * 100)}%`}
            </div>
          </div>
          <div className="col-6 col-md">
            <div className="ficha-label">{t("Expectativa")}</div>
            <div className={`text-3xl font-bold ${tone(summary.expectancy)}`}>
              {summary.expectancy === null
                ? "—"
                : `${summary.expectancy >= 0 ? "+" : ""}${summary.expectancy.toFixed(2)}R`}
            </div>
            <div className="text-xs text-zinc-500">
              {t("R total")}: {summary.totalR >= 0 ? "+" : ""}{summary.totalR.toFixed(2)}R
            </div>
          </div>
          <div className="col-6 col-md">
            <div className="ficha-label">{t("Operaciones")}</div>
            <div className="text-3xl font-bold text-white">{summary.n}</div>
            {summary.pending > 0 && (
              <div className="text-xs text-amber-400">{summary.pending} {t("sin revisar")}</div>
            )}
          </div>
        </div>
      </div>

      <div className="row g-4">
        {/* ======================= SIDEBAR: PROTOCOL ======================= */}
        <div className="col-12 col-xl-3 order-2 order-xl-1">
          <div className="sticky-top" style={{ top: "1rem" }}>
            <div className="ficha-section-title">{t("Protocolo")}</div>
            <LivermorePanel form={{}} isSidebar={true} />
          </div>
        </div>

        {/* ======================= MAIN ======================= */}
        <div className="col-12 col-xl-9 order-1 order-xl-2 space-y-8">
          {/* MARKET */}
          <section>
            <div className="ficha-section-title">{t("Mercado hoy")}</div>
            <div className="row g-4">
              <div className="col-12 col-md-4 flex flex-col"><LocalTimeCard /></div>
              <div className="col-12 col-md-4 flex flex-col"><MarketTimesCard /></div>
              <div className="col-12 col-md-4 flex flex-col"><EconomicCalendarCard /></div>
            </div>
          </section>

          {/* PERFORMANCE */}
          <section>
            <div className="ficha-section-title d-flex flex-wrap align-items-end justify-content-between gap-2">
              <span>{t("Rendimiento")}</span>
              <div className="text-sm normal-case font-normal tracking-normal">
                <SessionFilter value={session} onChange={setSession} />
              </div>
            </div>
            <div className="row g-4">
              <div className="col-12 col-lg-6 flex flex-col"><WinLossBar trades={filtered} /></div>
              <div className="col-12 col-lg-6 flex flex-col"><WinLossPie trades={filtered} /></div>
              <div className="col-12"><EquityCurve trades={filtered} /></div>
            </div>
          </section>

          {/* MODEL & EXECUTION */}
          <section>
            <div className="ficha-section-title">{t("Modelo y ejecución")}</div>
            <ModelInsights trades={filtered} />
          </section>

          {/* CALENDAR */}
          <section>
            <div className="ficha-section-title">{t("Calendario")}</div>
            <Calendar trades={filtered} onSelectDay={setSelectedDay} year={calYear} month={calMonth} onMonthChange={setCalMonth} />
          </section>

          {/* ANNUAL HEATMAP */}
          <section>
            <div className="ficha-section-title">{t("Heatmap anual")}</div>
            <Heatmap
              trades={filtered}
              onSelectDay={(key) => {
                // open that day and move the calendar to its month
                setSelectedDay(key);
                setCalMonth(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1);
              }}
            />
          </section>

          {/* TRADES */}
          <section>
            <div className="ficha-section-title d-flex flex-wrap align-items-end justify-content-between gap-2">
              <span>{t("Operaciones")}</span>
              {selectedDay && (
                <span className="text-sm normal-case font-normal tracking-normal text-zinc-400">
                  {t("Showing trades for:")} <strong className="text-white">{selectedDay}</strong>{" "}
                  <button
                    onClick={() => setSelectedDay(null)}
                    className="btn btn-sm btn-link text-indigo-400 text-decoration-none p-0 ms-2"
                  >
                    {t("Clear")}
                  </button>
                </span>
              )}
            </div>
            <TradesTable trades={dayFiltered} onRefresh={load} />
          </section>
        </div>
      </div>

      {/* DRAWER: DAY DETAIL */}
      {selectedDay && (
        <DayDrawer
          day={selectedDay}
          trades={dayFiltered}
          onClose={() => setSelectedDay(null)}
          onRefresh={load}
        />
      )}

      {/* EXPORT DIALOG: all trades of the account, filtered inside the dialog */}
      <ExportTradesModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        trades={trades}
        accountName={activeAccount?.name || ""}
      />
    </div>
  );
}
