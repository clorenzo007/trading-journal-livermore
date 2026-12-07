/**
 * Trading model checklist + execution review helpers.
 *
 * MODEL_CHECKLIST: confluences of the entry model. Each trade stores the keys
 * that were present in `trade.confluences`. To change the model, edit this list:
 * keys already saved in old trades keep working as long as the key is kept.
 *
 * EXECUTION_MISTAKES: execution errors marked during the review (`trade.review.mistakes`).
 */
export const MODEL_CHECKLIST = [
  { key: "liquidity_taken", label: "Toma de liquidez (alto/bajo diario o HTF)" },
  { key: "htf_fvg", label: "FVG en 4h / 1h" },
  { key: "first_fvg", label: "1er FVG de la sesión identificado" },
  { key: "ifvg_1m", label: "iFVG en 1m" },
  { key: "cisd", label: "CISD confirmado" },
];

export const DAILY_BIAS = ["Up", "Down", "Neutral"];

// ======================
// No-trade days
// ======================
// Why a watched session ended without a trade. Keys are stored in the DB.
export const NO_TRADE_REASONS = [
  { key: "no_conditions", label: "No se dieron las condiciones del modelo" },
  { key: "against_bias", label: "El setup se dio solo en contra del sesgo" },
  { key: "rr_below_min", label: "Setup válido pero el R:R no llegaba a 1" },
  { key: "small_first_fvg", label: "El 1er FVG no llegó al tamaño mínimo" },
  { key: "outside_window", label: "El setup llegó fuera del horario (9:30–11:00)" },
  { key: "news", label: "Noticia / evento de alto impacto" },
  { key: "other", label: "Otro motivo" },
];

export const BIAS_SOURCES = [
  { key: "crt", label: "CRT" },
  { key: "trend", label: "Tendencia diaria" },
  { key: "none", label: "Sin sesgo" },
];

export const BIAS_PLAYED_OUT = [
  { key: "yes", label: "Sí" },
  { key: "partial", label: "Parcialmente" },
  { key: "no", label: "No" },
];

export const EXECUTION_MISTAKES = [
  { key: "no_confirmation", label: "Entré sin confirmación" },
  { key: "against_bias", label: "Entré contra el sesgo" },
  { key: "wrong_direction", label: "Entré al revés" },
  { key: "early_entry", label: "Entré antes de tiempo" },
  { key: "moved_sl", label: "Moví el SL" },
  { key: "early_exit", label: "Cerré antes del TP" },
  { key: "oversized", label: "Arriesgué de más" },
  { key: "missed_htf", label: "No vi un nivel de HTF" },
];

/** "with" | "against" | "neutral" | null (no bias set) */
export function biasAlignment(trade) {
  const b = trade?.daily_bias;
  if (!b) return null;
  if (b === "Neutral") return "neutral";
  const long = trade.direction !== "Short";
  return (b === "Up") === long ? "with" : "against";
}

/**
 * R multiple from prices: (exit - entry) / (entry - stop), direction-aware.
 * Returns null when it can't be computed (no stop, no exit, zero risk).
 */
export function rMultiple(trade) {
  const e = Number(trade?.entry_price);
  const sl = Number(trade?.stop_loss);
  const x = Number(trade?.exit_price);
  if (!e || !sl || !x || trade?.exit_price === "" || trade?.exit_price == null) return null;
  const long = trade.direction !== "Short";
  const risk = long ? e - sl : sl - e;
  if (!(risk > 0)) return null;
  const res = long ? x - e : e - x;
  return res / risk;
}

/** Aggregate stats in R for a group of trades (only those with a computable R). */
export function statsR(trades) {
  const rs = trades.map(rMultiple).filter((r) => r !== null);
  const n = rs.length;
  if (!n) return { n: 0, winRate: null, totalR: 0, expectancy: null };
  const wins = rs.filter((r) => r > 0.01).length;
  const totalR = rs.reduce((s, r) => s + r, 0);
  return { n, winRate: wins / n, totalR, expectancy: totalR / n };
}

/** True when the execution review has been filled. */
export function hasExecutionReview(trade) {
  return typeof trade?.review?.followedPlan === "boolean";
}

// ======================
// Trade sheet ("ficha") fields
// ======================
export const TIMEFRAMES = ["15s", "30s", "1m", "2m", "3m", "5m", "15m", "1h"];
export const STAGES = ["Evaluación", "Express", "Fondeada", "Personal", "Backtest"];
export const CLOSE_TYPES = ["TP", "SL", "BE", "BE positivo", "Parcial", "Manual"];
