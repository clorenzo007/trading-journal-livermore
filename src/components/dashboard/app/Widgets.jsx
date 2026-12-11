import { useEffect, useId, useState } from "react";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import { dayKey } from "../../../utils/dashboardStats";
import { rMultiple } from "../../../utils/model";
import { useMoney, toneClass, MARKETS, marketStatus, dur } from "./helpers";

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */
/** Simple line (and optional area) chart over a list of numbers. */
export function LineChart({ values, height = 220, area = true, color = "var(--app-win)", showAxis = true, label }) {
  const { locale } = useLanguage();
  const id = `g${useId().replace(/:/g, "")}`;
  if (!values.length) return null;
  const pts = values.length === 1 ? [0, values[0]] : [0, ...values];
  const min = Math.min(0, ...pts);
  const max = Math.max(0, ...pts);
  const span = max - min || 1;
  const W = 700;
  const H = 220;
  const pad = 8;
  const x = (i) => (i / (pts.length - 1)) * W;
  const y = (v) => pad + (1 - (v - min) / span) * (H - pad * 2);
  const line = pts.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const fmt = (v) => `$${Math.round(v).toLocaleString(locale)}`;
  return (
    <div style={{ position: "relative" }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: "100%", height, display: "block" }} role="img" aria-label={label}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: color, stopOpacity: 0.28 }} />
            <stop offset="1" style={{ stopColor: color, stopOpacity: 0 }} />
          </linearGradient>
        </defs>
        {showAxis && (
          <line x1="0" x2={W} y1={y(0)} y2={y(0)} style={{ stroke: "var(--app-line-2)" }} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        )}
        {area && <polygon points={`0,${y(0)} ${line} ${W},${y(0)}`} fill={`url(#${id})`} />}
        <polyline points={line} fill="none" style={{ stroke: color }} strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {showAxis && (
        <>
          <div className="app-small num" style={{ position: "absolute", left: 0, top: 0 }}>{fmt(max)}</div>
          {min < 0 && <div className="app-small num" style={{ position: "absolute", left: 0, bottom: 0 }}>{fmt(min)}</div>}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stat cards                                                          */
/* ------------------------------------------------------------------ */
export function StatCards({ s, series }) {
  const { t } = useLanguage();
  const money = useMoney();
  const wr = s.winRate;
  const arc = 94.2; // length of the half circle below
  const pf = s.profitFactor;
  const ring = 113.1; // circumference r=18
  const pfShare = pf === null ? (s.grossWin > 0 ? 1 : 0) : pf / (pf + 1);
  const winShare = s.avgWin !== null && s.avgLoss !== null ? s.avgWin / (s.avgWin + Math.abs(s.avgLoss)) : null;
  return (
    <div className="app-kpis">
      <div className="app-card">
        <div className="app-label">{t("Resultado neto")}</div>
        <div className={`app-big num ${toneClass(s.pl)}`}>{money(s.pl, { decimals: 2 })}</div>
        <div className="app-small">
          {s.ret === null ? t("{n} trades cerrados", { n: s.closed }) : `${s.ret >= 0 ? "+" : ""}${s.ret.toFixed(2)}% · ${t("{n} trades cerrados", { n: s.closed })}`}
        </div>
        {series.length > 1 && (
          <div style={{ marginTop: 8 }}>
            <LineChart values={series.map((p) => p.value)} height={30} area={false} showAxis={false}
              color={s.pl >= 0 ? "var(--app-win)" : "var(--app-loss)"} label={t("Resultado acumulado")} />
          </div>
        )}
      </div>

      <div className="app-card">
        <div className="app-label">{t("Win rate")}</div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 8 }}>
          <div className="app-big num">{wr === null ? "—" : `${Math.round(wr * 100)}%`}</div>
          <svg width="72" height="40" viewBox="0 0 72 40" aria-hidden="true">
            <path d="M6 36 A30 30 0 0 1 66 36" fill="none" style={{ stroke: wr === null ? "var(--app-line)" : "var(--app-loss)" }} strokeWidth="7" strokeLinecap="round" />
            {wr !== null && wr > 0 && (
              <path d="M6 36 A30 30 0 0 1 66 36" fill="none" style={{ stroke: "var(--app-win)" }} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(arc * wr).toFixed(1)} 200`} />
            )}
          </svg>
        </div>
        <div className="app-small" style={{ marginTop: 6 }}>
          <span className="app-win">{t("{n} ganadas", { n: s.wins })}</span> · <span className="app-loss">{t("{n} perdidas", { n: s.losses })}</span>
        </div>
      </div>

      <div className="app-card">
        <div className="app-label">{t("Profit factor")}</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <div className="app-big num">{pf === null ? (s.grossWin > 0 ? "∞" : "—") : pf.toFixed(2)}</div>
          <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true">
            <circle cx="23" cy="23" r="18" fill="none" style={{ stroke: s.closed ? "var(--app-loss)" : "var(--app-line)" }} strokeWidth="6" />
            {pfShare > 0 && (
              <circle cx="23" cy="23" r="18" fill="none" style={{ stroke: "var(--app-win)" }} strokeWidth="6" strokeDasharray={`${(ring * pfShare).toFixed(1)} ${ring}`} transform="rotate(-90 23 23)" />
            )}
          </svg>
        </div>
        <div className="app-small" style={{ marginTop: 6 }}>{t("ganancia bruta / pérdida bruta")}</div>
      </div>

      <div className="app-card">
        <div className="app-label">{t("Expectativa")}</div>
        <div className={`app-big num ${toneClass(s.expectancy)}`}>
          {s.expectancy === null ? "—" : `${s.expectancy >= 0 ? "+" : ""}${s.expectancy.toFixed(2)}R`}
        </div>
        <div className="app-small" style={{ marginTop: 10 }}>
          {t("R total")} <b style={{ color: "var(--app-text)" }}>{s.totalR >= 0 ? "+" : ""}{s.totalR.toFixed(1)}R</b> · {t("{n} trades con SL", { n: s.rCount })}
        </div>
      </div>

      <div className="app-card">
        <div className="app-label">{t("Gan. prom. / pérd. prom.")}</div>
        <div className="app-big num">{s.payoff === null ? "—" : s.payoff.toFixed(2)}</div>
        {winShare !== null && (
          <div style={{ display: "flex", gap: 4, marginTop: 10, height: 8 }}>
            <div style={{ flex: winShare, background: "var(--app-win)", borderRadius: 4 }} />
            <div style={{ flex: 1 - winShare, background: "var(--app-loss)", borderRadius: 4 }} />
          </div>
        )}
        <div className="num" style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginTop: 6 }}>
          <span className="app-win">{money(s.avgWin, { sign: false })}</span>
          <span className="app-loss">{money(s.avgLoss)}</span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Discipline                                                          */
/* ------------------------------------------------------------------ */
export function DisciplineCard({ d }) {
  const { t } = useLanguage();
  if (!d) {
    return (
      <div className="app-card app-col-1">
        <h3 className="app-card-title">{t("Disciplina")}</h3>
        <p className="app-small" style={{ marginTop: 10 }}>{t("Cargá trades para ver cuánto respetás tu protocolo.")}</p>
      </div>
    );
  }
  const C = 251.3;
  const rows = [
    { label: t("Antes de entrar"), v: `${d.preAvg.toFixed(1)}/10`, w: d.preAvg / 10 },
    { label: t("Cierre y revisión"), v: `${d.postAvg.toFixed(1)}/6`, w: d.postAvg / 6 },
    { label: t("Con stop definido"), v: `${d.withStop}/${d.n}`, w: d.withStop / d.n },
  ];
  if (d.biasN) rows.push({ label: t("A favor del sesgo"), v: `${d.withBias}/${d.biasN}`, w: d.withBias / d.biasN });
  if (d.reviewedN) rows.push({ label: t("Seguí el plan"), v: `${d.followed}/${d.reviewedN}`, w: d.followed / d.reviewedN });
  return (
    <div className="app-card app-col-1" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <h3 className="app-card-title">{t("Disciplina")}</h3>
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <svg width="92" height="92" viewBox="0 0 96 96" aria-hidden="true" style={{ flex: "0 0 auto" }}>
          <circle cx="48" cy="48" r="40" fill="none" style={{ stroke: "var(--app-line)" }} strokeWidth="10" />
          <circle cx="48" cy="48" r="40" fill="none" style={{ stroke: "var(--app-accent)" }} strokeWidth="10" strokeLinecap="round"
            strokeDasharray={`${((C * d.score) / 100).toFixed(1)} ${C}`} transform="rotate(-90 48 48)" />
          <text x="48" y="55" textAnchor="middle" style={{ fill: "var(--app-text)", fontSize: 21, fontWeight: 800 }}>{d.score}</text>
        </svg>
        <div className="app-small" style={{ fontSize: 13, lineHeight: 1.5 }}>
          {t("Cumplimiento promedio del protocolo en los trades del período.")}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {rows.map((r) => (
          <div key={r.label}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
              <span>{r.label}</span><span className="num app-muted">{r.v}</span>
            </div>
            <div className="app-bar" style={{ height: 6, marginTop: 5 }}>
              <div style={{ width: `${Math.round(r.w * 100)}%`, background: "var(--app-accent)" }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* P/L calendar                                                        */
/* ------------------------------------------------------------------ */
export function PnlCalendar({ totals, year, month, onMonthChange, onSelectDay }) {
  const { t, locale } = useLanguage();
  const money = useMoney();
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < first.getDay(); i++) cells.push(null);
  for (let d = 1; d <= last; d++) cells.push(new Date(year, month, d));
  const todayKey = dayKey(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()));
  const titleRaw = first.toLocaleDateString(locale, { month: "long", year: "numeric" });
  const title = titleRaw.charAt(0).toUpperCase() + titleRaw.slice(1);
  const weekdays = [0, 1, 2, 3, 4, 5, 6].map((i) =>
    new Date(2023, 0, 1 + i).toLocaleDateString(locale, { weekday: "short" }).replace(".", ""),
  );
  const monthTotal = Object.entries(totals)
    .filter(([k]) => k.startsWith(`${year}-${String(month + 1).padStart(2, "0")}`))
    .reduce((a, [, v]) => a + v.pl, 0);
  const move = (delta) => {
    const d = new Date(year, month + delta, 1);
    onMonthChange(d.getFullYear(), d.getMonth());
  };
  return (
    <div className="app-card app-col-2">
      <div className="app-card-head">
        <div>
          <h3 className="app-card-title">{title}</h3>
          <div className={`app-small num ${toneClass(monthTotal)}`} style={{ marginTop: 2 }}>{t("Mes")}: {money(monthTotal, { decimals: 2 })}</div>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button type="button" className="app-btn app-btn-icon" onClick={() => move(-1)} aria-label={t("Mes anterior")}><ChevronLeft size={16} /></button>
          <button type="button" className="app-btn app-btn-icon" onClick={() => move(1)} aria-label={t("Mes siguiente")}><ChevronRight size={16} /></button>
        </div>
      </div>
      <div className="app-cal">
        {weekdays.map((w) => <div key={w} className="wd" style={{ textTransform: "capitalize" }}>{w}</div>)}
        {cells.map((d, i) => {
          if (!d) return <div key={`e${i}`} className="app-cell empty" />;
          const k = dayKey(d);
          const v = totals[k];
          const cls = ["app-cell", v ? "has" : "", v ? (v.pl > 0 ? "win" : v.pl < 0 ? "loss" : "") : "", k === todayKey ? "today" : ""].join(" ");
          const content = (
            <>
              <span className="d">{d.getDate()}</span>
              {v && <span className={`pl num ${toneClass(v.pl)}`}>{money(v.pl)}</span>}
              {v && <span className="ct">{v.n === 1 ? t("1 trade") : t("{n} trades", { n: v.n })}</span>}
            </>
          );
          return v ? (
            <button key={k} type="button" className={cls} onClick={() => onSelectDay(k)} aria-label={`${d.getDate()}: ${money(v.pl)}`}>{content}</button>
          ) : (
            <div key={k} className={cls}>{content}</div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* By session                                                          */
/* ------------------------------------------------------------------ */
export function SessionCard({ rows, active }) {
  const { t } = useLanguage();
  const money = useMoney();
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.pl)));
  const shown = rows.filter((r) => r.n > 0 || ["NY", "London", "Asia"].includes(r.key));
  return (
    <div className="app-card">
      <h3 className="app-card-title" style={{ marginBottom: 8 }}>{t("Por sesión")}</h3>
      {shown.map((r) => {
        const color = r.pl > 0 ? "var(--app-win)" : r.pl < 0 ? "var(--app-loss)" : "var(--app-muted)";
        return (
          <div key={r.key} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 0", borderTop: "1px solid var(--app-line)", opacity: active === "All" || active === r.key ? 1 : 0.55 }}>
            <div style={{ width: 74, fontWeight: 700 }}>{t(r.key)}</div>
            <div className="app-bar" style={{ flex: 1 }}>
              <div style={{ width: `${Math.max(2, (Math.abs(r.pl) / max) * 100)}%`, background: color }} />
            </div>
            <div className="num app-small" style={{ width: 54, textAlign: "right" }}>
              {r.n} · {r.winRate === null ? "—" : `${Math.round(r.winRate * 100)}%`}
            </div>
            <div className="num" style={{ width: 74, textAlign: "right", fontWeight: 800, color }}>{money(r.pl)}</div>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Market today                                                        */
/* ------------------------------------------------------------------ */
export function MarketTodayCard({ onOpenCalendar }) {
  const { t } = useLanguage();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);
  const ny = new Intl.DateTimeFormat("es-AR", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  return (
    <div className="app-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <h3 className="app-card-title">{t("Mercado hoy")}</h3>
        <div className="num" style={{ fontWeight: 800, fontSize: 18 }}>{ny} <span className="app-small" style={{ fontWeight: 600 }}>NY</span></div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8, marginTop: 12 }}>
        {MARKETS.map((m) => {
          const st = marketStatus(m, now);
          const sub = st.open
            ? t("abierto · quedan {d}", { d: dur(st.left) })
            : st.weekend ? t("cerrado · fin de semana") : t("abre en {d}", { d: dur(st.inMins) });
          return (
            <div key={m.name} style={{ background: st.open ? "var(--app-win-bg)" : "var(--app-card-2)", borderRadius: 10, padding: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: 13 }}>
                <span style={{ width: 7, height: 7, borderRadius: "50%", background: st.open ? "var(--app-win)" : "var(--app-muted)" }} />
                {t(m.name)}
              </div>
              <div className="app-small" style={{ marginTop: 3 }}>{sub}</div>
            </div>
          );
        })}
      </div>
      <button type="button" onClick={onOpenCalendar} className="app-btn" style={{ marginTop: 12, width: "100%", color: "var(--app-accent)" }}>
        {t("Ver calendario económico")} <ArrowRight size={15} />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Recent trades                                                       */
/* ------------------------------------------------------------------ */
export function RecentTrades({ trades, onOpen, onSeeAll }) {
  const { t, locale } = useLanguage();
  const money = useMoney();
  const fmt = (d) => (d ? new Date(d).toLocaleString(locale, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
  const rTxt = (tr) => {
    const r = rMultiple(tr);
    return r === null ? "—" : `${r > 0 ? "+" : ""}${r.toFixed(1)}R`;
  };
  const side = (tr) => (tr.direction === "Short" ? "short" : "long");
  return (
    <div className="app-card">
      <div className="app-card-head">
        <h3 className="app-card-title">{t("Últimas operaciones")}</h3>
        <button type="button" className="app-btn" onClick={onSeeAll} style={{ padding: "6px 10px", fontSize: 13 }}>
          {t("Ver todas")} <ArrowRight size={14} />
        </button>
      </div>
      {trades.length === 0 ? (
        <p className="app-small">{t("No hay trades que coincidan con los filtros.")}</p>
      ) : (
        <>
          <div className="app-table-wrap" style={{ overflowX: "auto" }}>
            <table className="app-table" style={{ minWidth: 640 }}>
              <thead>
                <tr><th>{t("Fecha")}</th><th>{t("Símbolo")}</th><th>{t("Lado")}</th><th>{t("Sesión")}</th><th>{t("Patrón")}</th><th className="r">R</th><th className="r">P/L</th></tr>
              </thead>
              <tbody>
                {trades.map((tr) => {
                  const pl = tr.profit_loss === null || tr.profit_loss === undefined || tr.profit_loss === "" ? null : Number(tr.profit_loss);
                  return (
                    <tr key={tr._id} className="click" onClick={() => onOpen(tr)}>
                      <td className="num app-muted">{fmt(tr.entry_date)}</td>
                      <td style={{ fontWeight: 800 }}>{tr.symbol || "—"}</td>
                      <td><span className={`app-chip ${side(tr)}`}>{tr.direction || "Long"}</span></td>
                      <td>{tr._session ? t(tr._session) : "—"}</td>
                      <td style={{ color: "var(--app-soft)" }}>{tr.pattern || "—"}</td>
                      <td className="r num">{rTxt(tr)}</td>
                      <td className={`r num ${toneClass(pl)}`} style={{ fontWeight: 800 }}>{pl === null ? t("Abierta") : money(pl, { decimals: 2 })}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="app-trade-cards">
            {trades.map((tr) => {
              const pl = tr.profit_loss === null || tr.profit_loss === undefined || tr.profit_loss === "" ? null : Number(tr.profit_loss);
              return (
                <button key={tr._id} type="button" className="app-trade-card" onClick={() => onOpen(tr)}>
                  <span className={`app-chip ${side(tr)}`}>{tr.direction === "Short" ? "S" : "L"}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontWeight: 800 }}>{tr.symbol || "—"} <span className="app-small" style={{ fontWeight: 600 }}>· {tr._session ? t(tr._session) : "—"}</span></span>
                    <span className="app-small num">{fmt(tr.entry_date)} · {rTxt(tr)}</span>
                  </span>
                  <span className={`num ${toneClass(pl)}`} style={{ fontWeight: 800 }}>{pl === null ? t("Abierta") : money(pl)}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
