import { useEffect } from "react";
import WizardCard from "./WizardCard";
import { CLOSE_TYPES } from "../../utils/model";
import { useLanguage } from "../../context/LanguageContext";

// 👉 Fecha y hora LOCAL compatible con datetime-local
function nowLocalDatetime() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

/**
 * Wizard Step: Exit Details.
 * Captures Exit Date, Price, P/L, and Outcome.
 * (Optional for open trades).
 */
export default function StepExit({
  trade,
  setTrade,
  onNext,
  onBack,
  onCancel,
}) {
  const { t } = useLanguage();
  const exitPrice = Number(trade.exit_price);
  const profit = trade.profit_loss !== "" ? Number(trade.profit_loss) : null;

  const handleExitPriceBlur = () => {
    if (!trade.entry_price || !trade.position_size || !trade.exit_price) return;

    const entry = Number(trade.entry_price);
    const exit = Number(trade.exit_price);
    const size = Number(trade.position_size);
    const stop = Number(trade.stop_loss);

    let pl = 0;
    
    // Determine direction based on Entry vs Stop Loss
    // If Entry > Stop => LONG
    // If Entry < Stop => SHORT
    // If no stop loss, assume LONG (default)
    const isLong = !stop || entry > stop;

    if (isLong) {
      pl = (exit - entry) * size;
    } else {
      pl = (entry - exit) * size;
    }

    setTrade({ 
      profit_loss: pl.toFixed(2),
      outcome: pl > 0 ? "Win" : pl < 0 ? "Loss" : "Break-even" 
    });
  };

  // 🔥 Default exit date on mount if empty
  useEffect(() => {
    if (!trade.exit_date) {
      setTrade({ exit_date: nowLocalDatetime() });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const errors = [];

  if (exitPrice && !trade.exit_date) {
    errors.push(t("Exit date is required when exit price is set."));
  }

  if (exitPrice && !trade.outcome) {
    errors.push(t("Outcome is required for a closed trade."));
  }

  if (profit !== null && isNaN(profit)) {
    errors.push(t("Profit / Loss must be a valid number."));
  }

  const isValid = errors.length === 0;

  return (
    <WizardCard title="Exit" onCancel={onCancel}>
      <div className="space-y-4">
        {/* EXIT DATE */}
        <div>
          <label className="block text-sm text-zinc-400 mb-1">{t("Exit date")}</label>
          <input
            type="datetime-local"
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2"
            value={trade.exit_date || ""}
            onChange={(e) => setTrade({ exit_date: e.target.value })}
          />
        </div>

        {/* EXIT PRICE */}
        <div>
          <label className="block text-sm text-zinc-400 mb-1">{t("Exit price")}</label>
          <input
            type="number"
            step="any"
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2"
            value={trade.exit_price ?? ""}
            onChange={(e) => setTrade({ exit_price: e.target.value })}
            onBlur={handleExitPriceBlur}
            placeholder="0.00"
          />
        </div>

        {/* HIGHEST / LOWEST PRICE REACHED */}
        <div>
          <label className="block text-sm text-zinc-400 mb-1">
            {t("Highest / Lowest Price Reached (Max Excursion)")}
          </label>
          <input
            type="number"
            step="any"
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2"
            value={trade.highest_lowest_price ?? ""}
            onChange={(e) => setTrade({ highest_lowest_price: e.target.value })}
            placeholder={t("Furthest price reached")}
          />
          {/* Metrics Display */}
          {trade.entry_price && trade.stop_loss && trade.highest_lowest_price && (
             <div className="mt-2 p-3 bg-zinc-900 border border-zinc-800 rounded text-sm space-y-1">
                {(() => {
                   const entry = Number(trade.entry_price);
                   const sl = Number(trade.stop_loss);
                   const reached = Number(trade.highest_lowest_price);
                   const tp = trade.take_profit ? Number(trade.take_profit) : null;
                   
                   const riskPerShare = Math.abs(entry - sl);
                   const isLong = entry > sl; // Assuming Stop is below entry for Long

                   // Calculate Max Potential Profit (Distance from Entry to Best Price)
                   const maxPotentialProfit = isLong ? (reached - entry) : (entry - reached);
                   
                   // Calculate Max R:R
                   const maxRR = riskPerShare > 0 ? (maxPotentialProfit / riskPerShare).toFixed(2) : "0";
                   
                   // Calculate Missed Pips (Distance from TP to Best Price, if TP defined)
                   let missedPips = "N/A";
                   if (tp) {
                      // If Long: TP - Reached (if Reached < TP)
                      // If Short: Reached - TP (if Reached > TP) ??
                      // User example: Short @ 2046, TP @ 2044, Reached @ 2036. 
                      // Diff: |2044 - 2036| = 8.
                      // Logic: Just distance between TP and Reached?
                      missedPips = Math.abs(tp - reached).toFixed(2);
                   }

                   return (
                      <>
                        <div className="flex justify-between">
                            <span className="text-zinc-400">{t("Max Potential R:R:")}</span>
                            <span className="text-white font-mono">{maxRR}R</span>
                        </div>
                        {tp && (
                            <div className="flex justify-between">
                                <span className="text-zinc-400">{t("Distance from TP:")}</span>
                                <span className="text-amber-400 font-mono">{missedPips} {t("pts")}</span>
                            </div>
                        )}
                        <div className="text-xs text-zinc-500 pt-1 border-t border-zinc-800 mt-1">
                           {maxPotentialProfit > 0 
                             ? t("Trade went in your favor at some point.")
                             : t("Trade went immediately against you.")}
                        </div>
                      </>
                   );
                })()}
             </div>
          )}
        </div>

        {/* PROFIT / LOSS */}
        <div>
          <label className="block text-sm text-zinc-400 mb-1">
            {t("Profit / Loss")}
          </label>
          <input
            type="number"
            step="any"
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2"
            value={trade.profit_loss ?? ""}
            onChange={(e) => setTrade({ profit_loss: e.target.value })}
            placeholder={t("Positive or negative value")}
          />
        </div>

        {/* OUTCOME */}
        <div>
          <label className="block text-sm text-zinc-400 mb-1">{t("Outcome")}</label>
          <select
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2"
            value={trade.outcome || ""}
            onChange={(e) => setTrade({ outcome: e.target.value })}
          >
            <option value="">—</option>
            <option value="Win">{t("Win")}</option>
            <option value="Loss">{t("Loss")}</option>
            <option value="Break-even">{t("Break-even")}</option>
          </select>
        </div>

        {/* CLOSE TYPE */}
        <div>
          <label className="block text-sm text-zinc-400 mb-1">{t("Tipo de cierre")}</label>
          <div className="flex flex-wrap gap-2">
            {CLOSE_TYPES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setTrade({ close_type: trade.close_type === c ? "" : c })}
                className={`px-3 py-1.5 rounded-lg text-sm border ${
                  trade.close_type === c
                    ? "bg-indigo-600 border-indigo-500 text-white"
                    : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:bg-zinc-900"
                }`}
              >
                {t(c)}
              </button>
            ))}
          </div>
        </div>

        {/* ERRORS */}
        {!isValid && (
          <div className="bg-red-900/20 border border-red-800 text-red-300 text-sm rounded p-3 space-y-1">
            {errors.map((e, i) => (
              <div key={i}>• {e}</div>
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-between pt-6">
        <button
          onClick={onBack}
          className="px-5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700"
        >
          {t("Back")}
        </button>

        <button
          onClick={onNext}
          disabled={!isValid}
          className={`px-5 py-2 rounded-lg font-medium transition ${
            isValid
              ? "bg-indigo-600 hover:bg-indigo-500"
              : "bg-zinc-700 text-zinc-400 cursor-not-allowed"
          }`}
        >
          {t("Next")}
        </button>
      </div>
    </WizardCard>
  );
}
