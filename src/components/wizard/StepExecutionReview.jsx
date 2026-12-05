import WizardCard from "./WizardCard";
import { useLanguage } from "../../context/LanguageContext";
import { EXECUTION_MISTAKES } from "../../utils/model";

/**
 * Wizard Step: Execution review.
 * Judges the execution separately from the result: did I follow the plan,
 * which mistakes did I make, a 1-5 score and the lesson.
 * Can be left empty while the trade is open and completed later.
 */
export default function StepExecutionReview({ trade, setTrade, onNext, onBack }) {
  const { t } = useLanguage();
  const review = trade.review || {};
  const mistakes = review.mistakes || [];

  const setReview = (patch) => {
    const next = { ...review, ...patch };
    const filled = typeof next.followedPlan === "boolean";
    setTrade({
      review: { ...next, createdAt: next.createdAt || (filled ? new Date().toISOString() : undefined) },
      reviewed: filled ? true : trade.reviewed,
    });
  };

  const toggleMistake = (key) =>
    setReview({
      mistakes: mistakes.includes(key)
        ? mistakes.filter((k) => k !== key)
        : [...mistakes, key],
    });

  const choice = (active) =>
    `flex-1 py-2 rounded-lg text-sm font-medium border ${
      active
        ? "bg-indigo-600 border-indigo-500 text-white"
        : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:bg-zinc-900"
    }`;

  return (
    <WizardCard title="Revisión de ejecución">
      <div className="space-y-6">
        <p className="text-sm text-zinc-500">
          {t("Juzgá la ejecución, no el resultado: un trade perdedor puede estar bien hecho y uno ganador mal hecho.")}
        </p>

        {/* FOLLOWED PLAN */}
        <div>
          <label className="block text-sm text-zinc-400 mb-2">
            {t("¿Seguiste tu plan?")}
          </label>
          <div className="flex gap-2">
            <button type="button" className={choice(review.followedPlan === true)}
              onClick={() => setReview({ followedPlan: true })}>
              {t("Sí")}
            </button>
            <button type="button" className={choice(review.followedPlan === false)}
              onClick={() => setReview({ followedPlan: false })}>
              {t("No")}
            </button>
          </div>
        </div>

        {/* MISTAKES */}
        <div>
          <label className="block text-sm text-zinc-400 mb-2">
            {t("Errores de ejecución")}
          </label>
          <div className="flex flex-wrap gap-2">
            {EXECUTION_MISTAKES.map((m) => {
              const on = mistakes.includes(m.key);
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => toggleMistake(m.key)}
                  className={`px-3 py-1.5 rounded-full text-sm border ${
                    on
                      ? "bg-red-900/50 border-red-700 text-red-200"
                      : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:bg-zinc-900"
                  }`}
                >
                  {t(m.label)}
                </button>
              );
            })}
          </div>
          <input
            className="mt-3 w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm"
            value={review.ruleBroken || ""}
            onChange={(e) => setReview({ ruleBroken: e.target.value })}
            placeholder={t("Otra regla que rompiste (opcional)")}
          />
        </div>

        {/* SCORE */}
        <div>
          <label className="block text-sm text-zinc-400 mb-2">
            {t("Calidad de ejecución (1 a 5)")}
          </label>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((s) => (
              <button key={s} type="button" className={choice(review.score === s)}
                onClick={() => setReview({ score: review.score === s ? undefined : s })}>
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* WOULD REPEAT */}
        <div>
          <label className="block text-sm text-zinc-400 mb-2">
            {t("¿Volverías a tomar este trade?")}
          </label>
          <div className="flex gap-2">
            <button type="button" className={choice(review.wouldRepeat === true)}
              onClick={() => setReview({ wouldRepeat: true })}>
              {t("Sí")}
            </button>
            <button type="button" className={choice(review.wouldRepeat === false)}
              onClick={() => setReview({ wouldRepeat: false })}>
              {t("No")}
            </button>
          </div>
        </div>

        {/* LESSON */}
        <div>
          <label className="block text-sm text-zinc-400 mb-1">{t("Lección")}</label>
          <textarea
            rows={3}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2"
            value={review.lesson || ""}
            onChange={(e) => setReview({ lesson: e.target.value })}
            placeholder={t("¿Qué te llevás de este trade?")}
          />
        </div>
      </div>

      <div className="flex justify-between pt-6">
        <button onClick={onBack} className="px-5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700">
          {t("Back")}
        </button>
        <button onClick={onNext}
          className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-medium transition">
          {t("Next")}
        </button>
      </div>
    </WizardCard>
  );
}
