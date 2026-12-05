import { useMemo } from "react";
import { useLanguage } from "../../context/LanguageContext";
import {
  MODEL_CHECKLIST,
  EXECUTION_MISTAKES,
  biasAlignment,
  statsR,
  rMultiple,
  hasExecutionReview,
} from "../../utils/model";

const MIN_SAMPLE = 10;

function fmtR(v) {
  if (v === null || v === undefined) return "—";
  return `${v >= 0 ? "+" : ""}${v.toFixed(2)}R`;
}

function StatRow({ label, s }) {
  const { t } = useLanguage();
  const small = s.n > 0 && s.n < MIN_SAMPLE;
  const color = (v) => (v > 0 ? "text-emerald-400" : v < 0 ? "text-red-400" : "text-zinc-300");
  return (
    <tr className={`border-b border-zinc-800/70 ${s.n === 0 ? "opacity-40" : ""}`}>
      <td className="py-1.5 pr-3 text-zinc-300">
        {label}
        {small && <span className="ml-2 text-[10px] text-zinc-500" title={t("Muestra chica: menos de 10 trades")}>({t("muestra chica")})</span>}
      </td>
      <td className="py-1.5 px-2 text-right text-zinc-400">{s.n}</td>
      <td className="py-1.5 px-2 text-right text-zinc-300">
        {s.winRate === null ? "—" : `${Math.round(s.winRate * 100)}%`}
      </td>
      <td className={`py-1.5 px-2 text-right font-medium ${color(s.totalR)}`}>{s.n ? fmtR(s.totalR) : "—"}</td>
      <td className={`py-1.5 pl-2 text-right ${color(s.expectancy)}`}>{fmtR(s.expectancy)}</td>
    </tr>
  );
}

function Section({ title, hint, rows }) {
  const { t } = useLanguage();
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-zinc-500 font-semibold mt-4 mb-1">{title}</div>
      {hint && <div className="text-xs text-zinc-600 mb-1">{hint}</div>}
      <table className="w-full text-sm">
        <thead>
          <tr className="text-[11px] text-zinc-500 border-b border-zinc-800 whitespace-nowrap">
            <th className="text-left font-normal py-1"></th>
            <th className="text-right font-normal px-2">{t("Trades")}</th>
            <th className="text-right font-normal px-2">{t("Win %")}</th>
            <th className="text-right font-normal px-2">{t("R total")}</th>
            <th className="text-right font-normal pl-2">{t("R/trade")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, list]) => (
            <StatRow key={label} label={label} s={statsR(list)} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Model & execution insights.
 * Results in R (from prices, so it works the same for any account size) split by:
 * execution (followed the plan or not), daily bias alignment, each confluence of
 * the model, and the execution mistakes that cost the most.
 */
export default function ModelInsights({ trades }) {
  const { t } = useLanguage();

  const data = useMemo(() => {
    const list = (Array.isArray(trades) ? trades : []).filter((tr) => rMultiple(tr) !== null);
    const withChecklist = list.filter((tr) => (tr.confluences || []).length > 0);
    const align = (a) => list.filter((tr) => biasAlignment(tr) === a);

    const mistakes = EXECUTION_MISTAKES.map((m) => [
      t(m.label),
      list.filter((tr) => (tr.review?.mistakes || []).includes(m.key)),
    ])
      .filter(([, l]) => l.length > 0)
      .sort((a, b) => statsR(a[1]).totalR - statsR(b[1]).totalR);

    return {
      total: statsR(list),
      pending: list.filter((tr) => !hasExecutionReview(tr)).length,
      execution: [
        [t("Seguí el plan"), list.filter((tr) => tr.review?.followedPlan === true)],
        [t("No seguí el plan"), list.filter((tr) => tr.review?.followedPlan === false)],
        [t("Sin revisar"), list.filter((tr) => !hasExecutionReview(tr))],
      ],
      bias: [
        [t("A favor del sesgo"), align("with")],
        [t("Contra el sesgo"), align("against")],
        [t("Sesgo neutral"), align("neutral")],
        [t("Sin sesgo marcado"), list.filter((tr) => !tr.daily_bias)],
      ],
      confluences: MODEL_CHECKLIST.flatMap((c) => [
        [`✓ ${t(c.label)}`, withChecklist.filter((tr) => tr.confluences.includes(c.key))],
        [`✗ ${t("Sin")}: ${t(c.label)}`, withChecklist.filter((tr) => !tr.confluences.includes(c.key))],
      ]),
      count: [
        [t("Modelo completo ({n}/{n})", { n: MODEL_CHECKLIST.length }), withChecklist.filter((tr) => tr.confluences.length >= MODEL_CHECKLIST.length)],
        [t("Le faltaba 1 confluencia"), withChecklist.filter((tr) => tr.confluences.length === MODEL_CHECKLIST.length - 1)],
        [t("Le faltaban 2 o más"), withChecklist.filter((tr) => tr.confluences.length <= MODEL_CHECKLIST.length - 2)],
      ],
      mistakes,
    };
  }, [trades, t]);

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 h-full">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-sm text-zinc-400">{t("Modelo y ejecución (en R)")}</div>
        <div className="text-xs text-zinc-500">
          {data.total.n} {t("trades con SL")} · {t("Expectativa")}{" "}
          <span className={data.total.expectancy > 0 ? "text-emerald-400" : "text-red-400"}>
            {fmtR(data.total.expectancy)}
          </span>
          {data.pending > 0 && (
            <span className="ml-2 text-amber-400">· {data.pending} {t("sin revisar")}</span>
          )}
        </div>
      </div>

      {data.total.n === 0 ? (
        <div className="text-zinc-500 text-sm mt-3">{t("No data")}</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8">
          <div>
            <Section title={t("Ejecución")} rows={data.execution} />
            <Section title={t("Sesgo del diario")} rows={data.bias} />
            {data.mistakes.length > 0 && (
              <Section title={t("Errores que más te cuestan")} rows={data.mistakes} />
            )}
          </div>
          <div>
            <Section title={t("Completitud del modelo")} rows={data.count}
              hint={t("Solo trades con el checklist cargado")} />
            <Section title={t("Por confluencia")} rows={data.confluences} />
          </div>
        </div>
      )}
    </div>
  );
}
