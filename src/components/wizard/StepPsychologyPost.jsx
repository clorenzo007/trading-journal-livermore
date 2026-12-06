import WizardCard from "./WizardCard";
import SearchSelect from "../ui/SearchSelect";
import { useLanguage } from "../../context/LanguageContext";

/**
 * Wizard Step: Post-Trade Psychology.
 * Captures emotional state after the trade, reason for exit, and review notes.
 */
export default function StepPsychologyPost({
  trade,
  setTrade,
  onNext,
  onBack,
  onCancel,
}) {
  const { t } = useLanguage();
  const presets = [
    "Satisfied",
    "Frustrated",
    "Neutral",
    "Angry",
    "Disappointed",
    "Confident",
    "Relieved",
  ].map((p) => t(p));

  return (
    <WizardCard title="Psychology (After)" onCancel={onCancel}>
      <div className="space-y-4">
        {/* DURING THE TRADE */}
        <div className="ficha-panel p-3 space-y-3">
          <div className="ficha-label">{t("Durante la operación")}</div>
          <SearchSelect
            label={t("¿Cómo te sentiste durante el trade?")}
            value={trade.emotional_state_during || ""}
            onChange={(val) => setTrade({ emotional_state_during: val })}
            placeholder={t("Select or type…")}
            options={["Calma", "Ansiedad", "Miedo", "Euforia", "Impaciencia", "Duda"].map((p) => t(p))}
          />
          <div>
            <label className="block text-sm text-zinc-400 mb-1">{t("Intensidad emocional (1 a 5)")}</label>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setTrade({ emotional_intensity: trade.emotional_intensity === n ? null : n })}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium border ${
                    trade.emotional_intensity === n
                      ? "bg-indigo-600 border-indigo-500 text-white"
                      : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:bg-zinc-900"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="ficha-label pt-1">{t("Después del cierre")}</div>
        <SearchSelect
          label={t("Emotional state")}
          value={trade.emotional_state_post || ""}
          onChange={(val) => setTrade({ emotional_state_post: val })}
          placeholder={t("Select or type…")}
          options={presets}
        />

        <div>
          <label className="block text-sm text-zinc-400 mb-1">
            {t("Reason for exit")}
          </label>
          <textarea
            rows={4}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2"
            value={trade.reason_for_exit || ""}
            onChange={(e) =>
              setTrade({ reason_for_exit: e.target.value })
            }
            placeholder={t("Why did you exit this trade?")}
          />
        </div>

        <div>
          <label className="block text-sm text-zinc-400 mb-1">
            {t("Review notes")}
          </label>
          <textarea
            rows={3}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2"
            value={trade.review_notes || ""}
            onChange={(e) =>
              setTrade({ review_notes: e.target.value })
            }
            placeholder={t("Any other thoughts?")}
          />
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
