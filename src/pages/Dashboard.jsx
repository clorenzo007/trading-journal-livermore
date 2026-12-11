import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Download } from "lucide-react";
import { getTrades } from "../api/trades";
import { useAccount } from "../context/AccountContext";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";

import ModelInsights from "../components/dashboard/ModelInsights";
import Heatmap from "../components/dashboard/Heatmap";
import DayDrawer from "../components/dashboard/DayDrawer";
import EconomicCalendarFullscreen from "../components/dashboard/EconomicCalendarFullscreen";
import ExportTradesModal from "../components/export/ExportTradesModal";
import {
  StatCards, DisciplineCard, PnlCalendar, SessionCard, MarketTodayCard, RecentTrades, LineChart,
} from "../components/dashboard/app/Widgets";
import { nyStatusText } from "../components/dashboard/app/helpers";

import { withSession } from "../utils/sessions";
import {
  summaryStats, cumulativeSeries, disciplineStats, sessionStats, dailyTotals, dayKey,
} from "../utils/dashboardStats";

const SESSIONS = ["All", "Asia", "London", "NY", "Europe", "Other"];

/**
 * Main Dashboard Page ("C · App" design).
 * Stat cards, cumulative P/L, discipline, P/L calendar, results by session,
 * market hours and the latest trades. Filters everything by session.
 */
export default function Dashboard() {
  const navigate = useNavigate();
  const { t, locale } = useLanguage();
  const { user } = useAuth();
  const { activeAccount, loading: accountLoading } = useAccount();

  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState("All");
  const [exportOpen, setExportOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAccount?._id, accountLoading]);

  const filtered = useMemo(
    () => (session === "All" ? trades : trades.filter((tr) => tr._session === session)),
    [trades, session],
  );
  const dayTrades = useMemo(
    () => (selectedDay ? filtered.filter((tr) => tr.entry_date && dayKey(tr.entry_date) === selectedDay) : []),
    [filtered, selectedDay],
  );

  const s = useMemo(() => summaryStats(filtered, activeAccount?.initialBalance), [filtered, activeAccount?.initialBalance]);
  const series = useMemo(() => cumulativeSeries(filtered), [filtered]);
  const discipline = useMemo(() => disciplineStats(filtered), [filtered]);
  const bySession = useMemo(() => sessionStats(trades), [trades]);
  const totals = useMemo(() => dailyTotals(filtered), [filtered]);
  const recent = useMemo(
    () => [...filtered].sort((a, b) => new Date(b.entry_date || 0) - new Date(a.entry_date || 0)).slice(0, 8),
    [filtered],
  );

  if (accountLoading || loading) {
    return <div className="app-muted" style={{ padding: 24 }}>{t("Loading dashboard…")}</div>;
  }

  if (!activeAccount?._id) {
    return (
      <div className="app-card" style={{ maxWidth: 640 }}>
        <h2 className="app-card-title" style={{ fontSize: 20 }}>{t("No hay una cuenta activa")}</h2>
        <p className="app-muted" style={{ margin: "8px 0 16px" }}>
          {t("Activá una cuenta desde")} <b>{t("Cuentas")}</b> {t("para poder ver el dashboard y cargar trades.")}
        </p>
        <a href="/accounts" className="app-btn app-btn-primary">{t("Ir a Cuentas")}</a>
      </div>
    );
  }

  const hour = new Date().getHours();
  const greet = hour < 12 ? t("Buen día") : hour < 20 ? t("Buenas tardes") : t("Buenas noches");
  const name = user?.name || user?.username || (user?.email ? user.email.split("@")[0] : "");
  const todayRaw = new Date().toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
  const today = todayRaw.charAt(0).toUpperCase() + todayRaw.slice(1);

  return (
    <div className="app-page" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* HEADER */}
      <div className="app-head">
        <div>
          <h1>{greet}{name ? `, ${name}` : ""}</h1>
          <div className="sub" style={{ textTransform: "none" }}>
            <span>{today}</span> · {nyStatusText(t)} · {activeAccount.name}
          </div>
        </div>
        <div className="app-spacer" />
        <div className="app-tabs" role="tablist" aria-label={t("Filtrar por sesión")}>
          {SESSIONS.map((k) => (
            <button key={k} type="button" role="tab" aria-selected={session === k} className={session === k ? "on" : ""} onClick={() => setSession(k)}>
              {t(k)}
            </button>
          ))}
        </div>
        <button type="button" className="app-btn app-hide-sm" onClick={() => setExportOpen(true)}>
          <Download size={15} /> {t("Exportar")}
        </button>
      </div>

      {/* STAT CARDS */}
      <StatCards s={s} series={series} />

      {/* CUMULATIVE + DISCIPLINE */}
      <div className="app-row">
        <div className="app-card app-col-2" style={{ display: "flex", flexDirection: "column" }}>
          <div className="app-card-head">
            <h3 className="app-card-title">{t("Resultado acumulado")}</h3>
            <div className="app-small">{t("sesión")}: <b style={{ color: "var(--app-accent)" }}>{t(session)}</b></div>
          </div>
          {series.length ? (
            <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
              <div style={{ width: "100%" }}>
                <LineChart values={series.map((p) => p.value)} height={240}
                  color={s.pl >= 0 ? "var(--app-win)" : "var(--app-loss)"} label={t("Resultado acumulado")} />
              </div>
            </div>
          ) : (
            <p className="app-small">{t("Sin datos de capital")}</p>
          )}
        </div>
        <DisciplineCard d={discipline} />
      </div>

      {/* CALENDAR + SESSIONS / MARKET */}
      <div className="app-row">
        <PnlCalendar
          totals={totals}
          year={calendarMonth.year}
          month={calendarMonth.month}
          onMonthChange={(year, month) => setCalendarMonth({ year, month })}
          onSelectDay={setSelectedDay}
        />
        <div className="app-col-1 app-stack">
          <SessionCard rows={bySession} active={session} />
          <MarketTodayCard onOpenCalendar={() => setCalendarOpen(true)} />
        </div>
      </div>

      {/* LATEST TRADES */}
      <RecentTrades trades={recent} onOpen={(tr) => navigate(`/trades/${tr._id}`)} onSeeAll={() => navigate("/trades")} />

      {/* MORE ANALYSIS */}
      <details className="app-card">
        <summary className="app-card-title" style={{ cursor: "pointer" }}>{t("Más análisis: modelo, ejecución y heatmap anual")}</summary>
        <div style={{ display: "flex", flexDirection: "column", gap: 20, marginTop: 16 }}>
          <ModelInsights trades={filtered} />
          <Heatmap
            trades={filtered}
            onSelectDay={(key) => {
              setSelectedDay(key);
              setCalendarMonth({ year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)) - 1 });
            }}
          />
        </div>
      </details>

      {selectedDay && (
        <DayDrawer day={selectedDay} trades={dayTrades} onClose={() => setSelectedDay(null)} onRefresh={load} />
      )}
      {calendarOpen && <EconomicCalendarFullscreen onClose={() => setCalendarOpen(false)} />}
      <ExportTradesModal open={exportOpen} onClose={() => setExportOpen(false)} trades={trades} accountName={activeAccount?.name || ""} />
    </div>
  );
}
