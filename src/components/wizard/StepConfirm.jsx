import { useLanguage } from "../../context/LanguageContext";
import TradeModelSummary from "../trades/TradeModelSummary";
function Row({ label, value }) {
  const { t } = useLanguage();
  return (
    <div className="flex justify-between border-b border-zinc-800 py-1">
      <span className="text-zinc-400">{t(label)}</span>
      <span className="font-medium">{value || "—"}</span>
    </div>
  );
}

/**
 * Wizard Step: Confirmation.
 * Displays a summary of the trade details for final review.
 * 
 * Features:
 * - Shows all entered fields.
 * - Validates data and displays blocking Errors.
 * - Checks for best practices and displays Warnings.
 * - Shows image previews.
 */
export default function StepConfirm({ trade, onNext, onBack }) {
  // ======================
  // VALIDATIONS
  // ======================
  const { t } = useLanguage();
  const errors = [];
  const warnings = [];

  const num = (v) => (v === "" || v === null ? null : Number(v));

  // 🔴 REQUIRED TEXT FIELDS
  if (!trade.symbol?.trim()) errors.push("Symbol is required.");
  if (!trade.strategy_type?.trim()) errors.push("Strategy is required.");
  if (!trade.pattern?.trim()) errors.push("Pattern is required.");
  if (!trade.emotional_state_pre?.trim())
    errors.push("Emotional state (before) is required.");
  if (!trade.reason_for_entry?.trim())
    errors.push("Reason for entry is required.");

  // 🔴 REQUIRED NUMERIC FIELDS
  if (!trade.entry_date) errors.push("Entry date is required.");
  if (num(trade.entry_price) === null || num(trade.entry_price) <= 0)
    errors.push("Entry price must be greater than 0.");
  if (num(trade.position_size) === null || num(trade.position_size) <= 0)
    errors.push("Position size must be greater than 0.");
  if (num(trade.stop_loss) === null) errors.push("Stop loss is required.");
  if (num(trade.risk_percent) === null) errors.push("Risk % is required.");

  // 🔴 EXIT LOGIC
  if (trade.exit_date && num(trade.exit_price) === null) {
    errors.push("Exit price is required when exit date is set.");
  }

  if (num(trade.exit_price) !== null && !trade.outcome) {
    errors.push("Outcome is required when exit price is set.");
  }

  if (
    trade.exit_date &&
    trade.entry_date &&
    new Date(trade.exit_date) < new Date(trade.entry_date)
  ) {
    errors.push("Exit date cannot be before entry date.");
  }

  // 🟡 WARNINGS (NON BLOCKING)
  if (num(trade.exit_price) !== null && num(trade.profit_loss) === null) {
    warnings.push("Profit / Loss is empty for a closed trade.");
  }

  if (!trade.entryImage?.url) {
    warnings.push("No entry image attached.");
  }

  if (!trade.reviewImage?.url) {
    warnings.push("No review image attached.");
  }

  const canConfirm = errors.length === 0;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">{t("Confirm trade")}</h2>

      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 space-y-2 text-sm">
        <Row label="Symbol" value={trade.symbol} />
        <Row label="Strategy" value={trade.strategy_type} />
        <Row label="Pattern" value={trade.pattern} />
        <Row label="Timeframe de entrada" value={trade.timeframe} />
        <Row label="Etapa" value={trade.stage ? t(trade.stage) : ""} />
        <Row label="Cuentas" value={(trade.copied_accounts || []).map((a) => a.trim()).filter(Boolean).join(" · ")} />
        <Row label="Entry date" value={trade.entry_date} />
        <Row label="Entry price" value={trade.entry_price} />
        <Row label="Position size" value={trade.position_size} />
        <Row label="Stop loss" value={trade.stop_loss} />
        <Row label="Risk %" value={trade.risk_percent} />
        <Row label="Exit date" value={trade.exit_date} />
        <Row label="Exit price" value={trade.exit_price} />
        <Row label="P/L" value={trade.profit_loss} />
        <Row label="Outcome" value={trade.outcome ? t(trade.outcome) : ""} />
        <Row label="Tipo de cierre" value={trade.close_type ? t(trade.close_type) : ""} />
        <Row label="Emoción (durante)" value={[trade.emotional_state_during, trade.emotional_intensity ? `${t("Intensidad")} ${trade.emotional_intensity}/5` : ""].filter(Boolean).join(" · ")} />
        <TradeModelSummary trade={trade} />
      </div>

      {/* ERRORS */}
      {errors.length > 0 && (
        <div className="bg-red-900/30 border border-red-800 text-red-300 text-sm rounded p-3 space-y-1">
          {errors.map((e, i) => (
            <div key={i}>❌ {t(e)}</div>
          ))}
        </div>
      )}

      {/* WARNINGS */}
      {warnings.length > 0 && (
        <div className="bg-yellow-900/20 border border-yellow-700 text-yellow-300 text-sm rounded p-3 space-y-1">
          {warnings.map((w, i) => (
            <div key={i}>⚠ {t(w)}</div>
          ))}
        </div>
      )}

      {/* IMAGES PREVIEW: context, entry, close */}
      <div className="grid grid-cols-3 gap-4">
        {["contextImage", "entryImage", "reviewImage"].map((k) =>
          trade[k]?.url ? (
            <img
              key={k}
              src={trade[k].url}
              alt={t({ contextImage: "Contexto (HTF)", entryImage: "Entrada", reviewImage: "Cierre" }[k])}
              className="h-32 w-full object-cover rounded border border-zinc-800"
            />
          ) : (
            <div key={k} />
          ),
        )}
      </div>

      <div className="flex justify-between pt-4">
        <button
          onClick={onBack}
          className="px-4 py-2 rounded bg-zinc-800 hover:bg-zinc-700"
        >
          {t("Back")}
        </button>

        <button
          onClick={onNext}
          disabled={!canConfirm}
          className={`px-4 py-2 rounded font-medium transition ${
            canConfirm
              ? "bg-emerald-600 hover:bg-emerald-500"
              : "bg-zinc-700 text-zinc-400 cursor-not-allowed"
          }`}
        >
          {t("Confirm")}
        </button>
      </div>
    </div>
  );
}
