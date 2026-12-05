import { useLanguage } from "../../context/LanguageContext";
import {
  MODEL_CHECKLIST,
  EXECUTION_MISTAKES,
  biasAlignment,
  rMultiple,
  hasExecutionReview,
} from "../../utils/model";

function Row({ label, value, className = "" }) {
  return (
    <div className="flex justify-between gap-4 border-b border-zinc-800 py-2 text-sm">
      <span className="text-zinc-400 shrink-0">{label}</span>
      <span className={`text-right whitespace-pre-line ${className}`}>{value || "—"}</span>
    </div>
  );
}

const labelOf = (list, key) => list.find((x) => x.key === key)?.label || key;

/**
 * Model checklist + execution review of a trade, as read-only rows.
 * Used in the trade overview and in the wizard confirmation step.
 */
export default function TradeModelSummary({ trade }) {
  const { t } = useLanguage();
  const align = biasAlignment(trade);
  const r = rMultiple(trade);
  const review = trade.review || {};
  const conf = trade.confluences || [];

  const alignText = {
    with: t("a favor"),
    against: t("en contra"),
    neutral: "",
  }[align];

  const yesNo = (v) => (v === true ? t("Sí") : v === false ? t("No") : "");

  return (
    <div className="space-y-1">
      <Row label={t("R logrado")} value={r === null ? "" : `${r >= 0 ? "+" : ""}${r.toFixed(2)}R`}
        className={r > 0 ? "text-emerald-400" : r < 0 ? "text-red-400" : ""} />
      <Row label={t("Sesgo del diario")}
        value={trade.daily_bias ? `${t(trade.daily_bias)}${alignText ? ` (${alignText})` : ""}` : ""}
        className={align === "against" ? "text-amber-400" : ""} />
      <Row label={`${t("Confluencias")} (${conf.length}/${MODEL_CHECKLIST.length})`}
        value={conf.map((k) => "✓ " + t(labelOf(MODEL_CHECKLIST, k))).join("\n")} />
      <Row label={t("¿Seguiste tu plan?")} value={yesNo(review.followedPlan)}
        className={review.followedPlan === false ? "text-red-400" : review.followedPlan ? "text-emerald-400" : ""} />
      {hasExecutionReview(trade) && (
        <>
          <Row label={t("Errores de ejecución")}
            value={[...(review.mistakes || []).map((k) => t(labelOf(EXECUTION_MISTAKES, k))), review.ruleBroken]
              .filter(Boolean).join("\n")} />
          <Row label={t("Calidad de ejecución (1 a 5)")} value={review.score ? String(review.score) : ""} />
          <Row label={t("¿Volverías a tomar este trade?")} value={yesNo(review.wouldRepeat)} />
          <Row label={t("Lección")} value={review.lesson} />
        </>
      )}
    </div>
  );
}
