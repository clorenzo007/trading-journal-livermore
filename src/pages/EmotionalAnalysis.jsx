import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Target, Lightbulb, ArrowRight, Printer, HeartPulse } from "lucide-react";
import { getTrades } from "../api/trades";
import { useAccount } from "../context/AccountContext";
import { useLanguage } from "../context/LanguageContext";
import { analyzeEmotions } from "../utils/emotions";
import { toneClass, useMoney } from "../components/dashboard/app/helpers";

const PERIODS = [
  { key: "30", label: "30 días", days: 30 },
  { key: "90", label: "90 días", days: 90 },
  { key: "all", label: "Todo", days: null },
];

const VALENCE_COLOR = { good: "var(--app-win)", bad: "var(--app-loss)", neutral: "var(--app-muted)" };

/** Commitments ticked this week, kept per browser (light convenience only). */
function useWeeklyChecks(accountId) {
  const week = (() => {
    const d = new Date();
    const onejan = new Date(d.getFullYear(), 0, 1);
    return `${d.getFullYear()}-${Math.ceil(((d - onejan) / 86400000 + onejan.getDay() + 1) / 7)}`;
  })();
  const key = `emo-plan:${accountId || "none"}:${week}`;
  const [checks, setChecks] = useState(() => {
    try { return JSON.parse(localStorage.getItem(key) || "{}"); } catch { return {}; }
  });
  const toggle = (id) => {
    setChecks((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage unavailable */ }
      return next;
    });
  };
  return [checks, toggle];
}

function Kpi({ label, value, sub, tone }) {
  return (
    <div className="app-card">
      <div className="app-label">{label}</div>
      <div className="app-big num" style={tone ? { color: tone } : undefined}>{value}</div>
      {sub && <div className="app-small" style={{ marginTop: 6 }}>{sub}</div>}
    </div>
  );
}

function EmotionTable({ rows, title, hint }) {
  const { t } = useLanguage();
  const money = useMoney();
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="app-card">
      <div className="app-card-head">
        <div>
          <h3 className="app-card-title">{title}</h3>
          {hint && <div className="app-small" style={{ marginTop: 2 }}>{hint}</div>}
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="app-small">{t("Todavía no hay emociones registradas en este campo.")}</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="app-table" style={{ minWidth: 440 }}>
            <thead>
              <tr><th>{t("Emoción")}</th><th>{t("Trades")}</th><th className="r">{t("Win rate")}</th><th className="r">{t("R prom.")}</th><th className="r">P/L</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <td>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 700 }}>
                      <span style={{ width: 8, height: 8, borderRadius: "50%", background: VALENCE_COLOR[r.valence] }} />
                      {r.other ? r.label : t(r.label)}
                    </span>
                  </td>
                  <td style={{ minWidth: 110 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div className="app-bar" style={{ flex: 1, height: 6 }}><div style={{ width: `${(r.n / max) * 100}%`, background: VALENCE_COLOR[r.valence] }} /></div>
                      <span className="num app-small">{r.n}</span>
                    </div>
                  </td>
                  <td className="r num">{r.winRate === null ? "—" : `${Math.round(r.winRate * 100)}%`}</td>
                  <td className={`r num ${toneClass(r.avgR)}`}>{r.avgR === null ? "—" : `${r.avgR > 0 ? "+" : ""}${r.avgR.toFixed(2)}R`}</td>
                  <td className={`r num ${toneClass(r.pl)}`} style={{ fontWeight: 800 }}>{r.closed ? money(r.pl) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function IntensityCard({ rows }) {
  const { t } = useLanguage();
  const money = useMoney();
  const any = rows.some((r) => r.n > 0);
  return (
    <div className="app-card">
      <h3 className="app-card-title">{t("Intensidad emocional durante el trade")}</h3>
      <div className="app-small" style={{ marginTop: 2, marginBottom: 14 }}>{t("Win rate por nivel de 1 (tranquilo) a 5 (muy intenso)")}</div>
      {!any ? (
        <p className="app-small">{t("Puntuá la intensidad al cargar cada trade para ver esta relación.")}</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 10, alignItems: "end", height: 170 }}>
          {rows.map((r) => {
            const h = r.winRate === null ? 4 : Math.max(6, r.winRate * 120);
            const color = r.level >= 4 ? "var(--app-loss)" : r.level === 3 ? "var(--app-warn)" : "var(--app-win)";
            return (
              <div key={r.level} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                <div className="num app-small" style={{ fontWeight: 700, color: "var(--app-text)" }}>{r.winRate === null ? "—" : `${Math.round(r.winRate * 100)}%`}</div>
                <div style={{ width: "70%", height: h, borderRadius: 8, background: r.n ? color : "var(--app-line)", opacity: r.n ? 1 : 0.6 }} />
                <div style={{ fontWeight: 800 }}>{r.level}</div>
                <div className={`num app-small ${toneClass(r.pl)}`}>{r.closed ? money(r.pl) : t("{n} trades", { n: r.n })}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Emotional Analysis page.
 * A report of what the trader does well emotionally and an action plan for the
 * emotional decisions that cost money, built from the journal's emotion fields,
 * the execution review and the sequence of trades.
 */
export default function EmotionalAnalysis() {
  const { t, locale } = useLanguage();
  const navigate = useNavigate();
  const money = useMoney();
  const { activeAccount, loading: accountLoading } = useAccount();
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("90");
  const [now] = useState(() => Date.now());
  const [showAll, setShowAll] = useState(false);
  const [checks, toggleCheck] = useWeeklyChecks(activeAccount?._id);

  useEffect(() => {
    if (accountLoading) return;
    if (!activeAccount?._id) { setLoading(false); setTrades([]); return; }
    let alive = true;
    setLoading(true);
    getTrades()
      .then((data) => {
        if (!alive) return;
        const list = Array.isArray(data) ? data : [];
        setTrades(list);
        // Backtests usually hold old dates: show everything when the last 90 days are too few.
        const from = Date.now() - 90 * 86400000;
        const recent = list.filter((tr) => tr.entry_date && new Date(tr.entry_date).getTime() >= from).length;
        if (recent < 3 && list.length >= 3) setPeriod("all");
      })
      .catch(() => alive && setTrades([]))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [activeAccount?._id, accountLoading]);

  const inPeriod = useMemo(() => {
    const p = PERIODS.find((x) => x.key === period);
    if (!p.days) return trades;
    const from = now - p.days * 86400000;
    return trades.filter((tr) => tr.entry_date && new Date(tr.entry_date).getTime() >= from);
  }, [trades, period, now]);

  const report = useMemo(() => analyzeEmotions(inPeriod, t), [inPeriod, t]);

  if (accountLoading || loading) return <div className="app-muted" style={{ padding: 24 }}>{t("Cargando análisis…")}</div>;

  const scoreColor = report.score === null ? undefined : report.score >= 75 ? "var(--app-win)" : report.score >= 50 ? "var(--app-warn)" : "var(--app-loss)";
  const topPlan = report.plan_actions.slice(0, 3);

  return (
    <div className="app-page" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="app-head">
        <div>
          <h1 style={{ display: "flex", alignItems: "center", gap: 10 }}><HeartPulse size={24} style={{ color: "var(--app-accent)" }} /> {t("Análisis emocional")}</h1>
          <div className="sub">{t("Qué estás haciendo bien y qué decisiones emocionales conviene ajustar, según tu diario.")}</div>
        </div>
        <div className="app-spacer" />
        <div className="app-tabs" role="tablist" aria-label={t("Período")}>
          {PERIODS.map((p) => (
            <button key={p.key} type="button" role="tab" aria-selected={period === p.key} className={period === p.key ? "on" : ""} onClick={() => setPeriod(p.key)}>
              {t(p.label)}
            </button>
          ))}
        </div>
        <button type="button" className="app-btn app-hide-sm" onClick={() => window.print()}><Printer size={15} /> {t("Imprimir")}</button>
      </div>

      {report.n < 3 ? (
        <div className="app-card" style={{ maxWidth: 720 }}>
          <h3 className="app-card-title">{t("Todavía no hay suficientes trades")}</h3>
          <p className="app-muted" style={{ margin: "8px 0 16px", lineHeight: 1.6 }}>
            {t("Con al menos 3 trades en el período (y su emoción antes, durante y después) vas a ver acá qué estados te hacen ganar, cuáles te cuestan dinero y un plan de acción concreto.")}
          </p>
          <button type="button" className="app-btn app-btn-primary" onClick={() => navigate("/new-trade")}>{t("Cargar un trade")}</button>
        </div>
      ) : (
        <>
          <div className="app-kpis app-kpis-4">
            <Kpi label={t("Puntaje emocional")} value={report.score === null ? "—" : `${report.score}/100`} tone={scoreColor}
              sub={t("Estado previo, plan seguido y errores emocionales")} />
            <Kpi label={t("Registro emocional")} value={`${Math.round(report.coverage.pre * 100)}%`}
              sub={t("antes {a} · durante {b} · después {c}", { a: `${Math.round(report.coverage.pre * 100)}%`, b: `${Math.round(report.coverage.during * 100)}%`, c: `${Math.round(report.coverage.post * 100)}%` })} />
            <Kpi label={t("Plan seguido")} value={report.plan.reviewed ? `${report.plan.followed}/${report.plan.reviewed}` : "—"}
              sub={report.plan.reviewed ? t("trades revisados") : t("Completá la revisión de ejecución")} />
            <Kpi label={t("Costo emocional")} value={money(report.emotionalCost)} tone={report.emotionalCost < 0 ? "var(--app-loss)" : undefined}
              sub={t("Pérdidas con emoción negativa o error emocional")} />
          </div>

          <div className="app-row">
            <div className="app-col-2 app-stack">
              <EmotionTable rows={report.byPre} title={t("Antes de entrar")} hint={t("Cómo te sentías y cómo te fue")} />
              <EmotionTable rows={report.byDuring} title={t("Durante el trade")} />
            </div>
            <div className="app-col-1 app-stack">
              <IntensityCard rows={report.byIntensity} />
              <div className="app-card">
                <h3 className="app-card-title">{t("Estado regulado vs. alterado")}</h3>
                <div className="app-small" style={{ marginTop: 2, marginBottom: 12 }}>{t("Según la emoción antes de entrar")}</div>
                {[
                  { k: "good", label: t("Calma, concentración, confianza"), s: report.valence.good },
                  { k: "bad", label: t("Miedo, ansiedad, impaciencia, revancha…"), s: report.valence.bad },
                ].map((row) => (
                  <div key={row.k} style={{ padding: "10px 0", borderTop: "1px solid var(--app-line)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700 }}>
                      <span style={{ width: 8, height: 8, borderRadius: "50%", background: VALENCE_COLOR[row.k] }} />{row.label}
                    </div>
                    <div className="num app-small" style={{ marginTop: 4 }}>
                      {row.s.n} {t("trades")} · {t("win rate")} {row.s.winRate === null ? "—" : `${Math.round(row.s.winRate * 100)}%`} ·{" "}
                      <span className={toneClass(row.s.pl)} style={{ fontWeight: 800 }}>{row.s.closed ? money(row.s.pl) : "—"}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* WHAT YOU DO WELL */}
          <section className="app-card">
            <div className="app-card-head">
              <h3 className="app-card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <CheckCircle2 size={18} style={{ color: "var(--app-win)" }} /> {t("Lo que estás haciendo bien")}
              </h3>
            </div>
            {report.strengths.length === 0 ? (
              <p className="app-small">{t("Todavía no hay datos suficientes para marcar fortalezas claras. Seguí registrando emociones y revisando la ejecución.")}</p>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
                {report.strengths.map((s) => (
                  <div key={s.title} style={{ background: "var(--app-win-bg)", border: "1px solid var(--app-win-bd)", borderRadius: 14, padding: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
                      <div style={{ fontWeight: 800 }}>{s.title}</div>
                      <div className="num app-win" style={{ fontWeight: 800 }}>{s.metric}</div>
                    </div>
                    <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.55, color: "var(--app-soft)" }}>{s.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* ACTION PLAN */}
          <section className="app-card">
            <div className="app-card-head">
              <h3 className="app-card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Target size={18} style={{ color: "var(--app-accent)" }} /> {t("Plan de acción")}
              </h3>
              <span className="app-small">{t("Ordenado por lo que más te cuesta")}</span>
            </div>
            {report.plan_actions.length === 0 ? (
              <p className="app-small">{t("No encontramos decisiones emocionales que te estén costando dinero en este período. Mantené tu rutina.")}</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {report.plan_actions.slice(0, showAll ? undefined : 5).map((p, i) => (
                  <article key={p.key} style={{ border: "1px solid var(--app-line)", borderRadius: 14, padding: 16, background: "var(--app-card-2)" }}>
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
                      <span className="num" style={{ width: 28, height: 28, borderRadius: 9, background: "var(--app-line)", display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 800 }}>{i + 1}</span>
                      <strong style={{ fontSize: 16 }}>{p.title}</strong>
                      <span className="app-chip" style={{ background: p.priority === "alta" ? "var(--app-loss-bg)" : "var(--app-line)", color: p.priority === "alta" ? "var(--app-loss)" : "var(--app-soft)" }}>
                        {p.priority === "alta" ? t("Prioridad alta") : t("Prioridad media")}
                      </span>
                      <div className="app-spacer" />
                      {p.cost < 0 && <span className="num app-loss" style={{ fontWeight: 800 }}>{money(p.cost)}</span>}
                    </div>
                    <ul className="app-small" style={{ margin: "8px 0 0", paddingLeft: 18, display: "flex", flexDirection: "column", gap: 3 }}>
                      {p.evidence.map((e) => <li key={e}>{e}</li>)}
                    </ul>
                    <div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 10, background: "var(--app-card)", border: "1px dashed var(--app-line-2)", display: "flex", gap: 10 }}>
                      <Lightbulb size={18} style={{ color: "var(--app-warn)", flex: "0 0 auto", marginTop: 2 }} />
                      <div style={{ fontSize: 14, lineHeight: 1.5 }}><b>{t("Regla")}:</b> {p.rule}</div>
                    </div>
                    <ul style={{ margin: "12px 0 0", paddingLeft: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 }}>
                      {p.actions.map((a, j) => {
                        const id = `${p.key}:${j}`;
                        return (
                          <li key={id}>
                            <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 14, lineHeight: 1.5, cursor: "pointer" }}>
                              <input type="checkbox" checked={!!checks[id]} onChange={() => toggleCheck(id)} style={{ width: 18, height: 18, marginTop: 2, accentColor: "var(--app-accent)", flex: "0 0 auto" }} />
                              <span style={{ color: checks[id] ? "var(--app-muted)" : "var(--app-text)", textDecoration: checks[id] ? "line-through" : "none" }}>{a}</span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                    <div className="app-small" style={{ marginTop: 10 }}><b style={{ color: "var(--app-accent)" }}>{t("Meta")}:</b> {p.goal}</div>
                  </article>
                ))}
                {report.plan_actions.length > 5 && (
                  <button type="button" className="app-btn" onClick={() => setShowAll((v) => !v)} style={{ alignSelf: "flex-start" }}>
                    {showAll ? t("Ver menos") : t("Ver los otros {n} puntos", { n: report.plan_actions.length - 5 })}
                  </button>
                )}
              </div>
            )}
          </section>

          <div className="app-row">
            {/* THIS WEEK */}
            {topPlan.length > 0 && (
              <section className="app-card app-col-1">
                <h3 className="app-card-title">{t("Tus 3 reglas de esta semana")}</h3>
                <ol style={{ margin: "12px 0 0", paddingLeft: 18, display: "flex", flexDirection: "column", gap: 10, fontSize: 14, lineHeight: 1.5 }}>
                  {topPlan.map((p) => <li key={p.key}>{p.rule}</li>)}
                </ol>
              </section>
            )}
            {/* LESSONS */}
            <section className="app-card app-col-2">
              <div className="app-card-head">
                <h3 className="app-card-title">{t("Tus últimas lecciones")}</h3>
                <button type="button" className="app-btn" style={{ padding: "6px 10px", fontSize: 13 }} onClick={() => navigate("/trades")}>{t("Ver trades")} <ArrowRight size={14} /></button>
              </div>
              {report.lessons.length === 0 ? (
                <p className="app-small">{t("Escribí la lección de cada trade al cerrarlo: acá vas a ver las más recientes.")}</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {report.lessons.map((l) => (
                    <button key={l.id} type="button" onClick={() => navigate(`/trades/${l.id}`)} className="app-trade-card" style={{ display: "block" }}>
                      <div className="app-small num" style={{ display: "flex", justifyContent: "space-between" }}>
                        <span>{new Date(l.date).toLocaleDateString(locale, { day: "2-digit", month: "short" })} · {l.symbol || "—"}</span>
                        {l.pl !== null && <span className={toneClass(l.pl)} style={{ fontWeight: 800 }}>{money(l.pl)}</span>}
                      </div>
                      <div style={{ marginTop: 4, fontSize: 14, lineHeight: 1.5 }}>“{l.text}”</div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          <p className="app-small" style={{ margin: 0 }}>
            {t("Este informe se arma con lo que registrás en cada trade. No es un diagnóstico psicológico: usalo como guía para tu rutina.")}
          </p>
        </>
      )}
    </div>
  );
}
