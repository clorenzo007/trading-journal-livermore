import WizardCard from "./WizardCard";
import { useLanguage } from "../../context/LanguageContext";
import { MODEL_CHECKLIST, DAILY_BIAS, biasAlignment } from "../../utils/model";

/**
 * Wizard Step: Entry model checklist.
 * Captures the daily bias and which confluences of the model were present.
 * Used later by the dashboard to measure which confluences actually pay.
 */
export default function StepModel({ trade, setTrade, onNext, onBack }) {
  const { t } = useLanguage();
  const selected = trade.confluences || [];
  const align = biasAlignment(trade);

  const toggle = (key) => {
    const next = selected.includes(key)
      ? selected.filter((k) => k !== key)
      : [...selected, key];
    setTrade({ confluences: next });
  };

  return (
    <WizardCard title="Modelo de entrada">
      <div className="space-y-6">
        {/* DAILY BIAS */}
        <div>
          <label className="block text-sm text-zinc-400 mb-2">
            {t("Sesgo del diario")}
          </label>
          <div className="flex gap-2">
            {DAILY_BIAS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() =>
                  setTrade({ daily_bias: trade.daily_bias === b ? undefined : b })
                }
                className={`flex-1 py-2 rounded-lg text-sm font-medium border ${
                  trade.daily_bias === b
                    ? "bg-indigo-600 border-indigo-500 text-white"
                    : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:bg-zinc-900"
                }`}
              >
                {t(b)}
              </button>
            ))}
          </div>
          {align && (
            <div
              className={`mt-2 text-sm ${
                align === "with"
                  ? "text-emerald-400"
                  : align === "against"
                    ? "text-amber-400"
                    : "text-zinc-400"
              }`}
            >
              {align === "with" && t("A favor del sesgo")}
              {align === "against" && t("⚠ Contra el sesgo del diario")}
              {align === "neutral" && t("Sin sesgo claro")}
            </div>
          )}
        </div>

        {/* CONFLUENCES */}
        <div>
          <label className="block text-sm text-zinc-400 mb-2">
            {t("Confluencias presentes")} ({selected.length}/{MODEL_CHECKLIST.length})
          </label>
          <div className="space-y-2">
            {MODEL_CHECKLIST.map((c) => {
              const on = selected.includes(c.key);
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => toggle(c.key)}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg border text-left text-sm ${
                    on
                      ? "bg-emerald-950/40 border-emerald-700 text-white"
                      : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:bg-zinc-900"
                  }`}
                >
                  <span
                    className={`w-5 h-5 shrink-0 rounded border flex items-center justify-center ${
                      on ? "bg-emerald-600 border-emerald-500" : "border-zinc-600"
                    }`}
                  >
                    {on ? "✓" : ""}
                  </span>
                  {t(c.label)}
                </button>
              );
            })}
          </div>
        </div>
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
          className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-medium transition"
        >
          {t("Next")}
        </button>
      </div>
    </WizardCard>
  );
}
