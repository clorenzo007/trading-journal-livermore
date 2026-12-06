import WizardCard from "./WizardCard";
import SearchSelect from "../ui/SearchSelect";
import { TIMEFRAMES, STAGES } from "../../utils/model";
import { useLanguage } from "../../context/LanguageContext";

/**
 * Wizard Step: Identity.
 * Captures basic trade info: Symbol, Strategy, and Pattern.
 */
export default function StepIdentity({ trade, setTrade, onNext, strategies = [], patterns = [], onCancel }) {
  const { t } = useLanguage();
  const isValid =
    trade.symbol?.trim() &&
    trade.strategy_type?.trim() &&
    trade.pattern?.trim();

  return (
    <WizardCard title="Trade identity" onCancel={onCancel}>
      <div className="space-y-4">
        <div>
          <label className="block text-sm text-zinc-400 mb-1">{t("Symbol")}</label>
          <input
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2"
            value={trade.symbol || ""}
            onChange={(e) => setTrade({ symbol: e.target.value })}
            placeholder="EURUSD, XAUUSD, NDX100…"
          />
        </div>

        <SearchSelect
          label={t("Strategy")}
          value={trade.strategy_type || ""}
          onChange={(val) => setTrade({ strategy_type: val })}
          placeholder={t("Select or type strategy...")}
          options={strategies}
        />

        <SearchSelect
          label={t("Pattern")}
          value={trade.pattern || ""}
          onChange={(val) => setTrade({ pattern: val })}
          placeholder={t("Select or type pattern...")}
          options={patterns}
        />

        {/* FICHA: timeframe, stage, copied accounts (optional) */}
        <div className="row g-3">
          <div className="col-12 col-md-6">
            <label className="block text-sm text-zinc-400 mb-1">{t("Timeframe de entrada")}</label>
            <input
              list="timeframe-options"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2"
              value={trade.timeframe || ""}
              onChange={(e) => setTrade({ timeframe: e.target.value })}
              placeholder="30s, 1m, 5m…"
            />
            <datalist id="timeframe-options">
              {TIMEFRAMES.map((tf) => <option key={tf} value={tf} />)}
            </datalist>
          </div>
          <div className="col-12 col-md-6">
            <label className="block text-sm text-zinc-400 mb-1">{t("Etapa")}</label>
            <select
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2"
              value={trade.stage || ""}
              onChange={(e) => setTrade({ stage: e.target.value })}
            >
              <option value="">—</option>
              {STAGES.map((s) => <option key={s} value={s}>{t(s)}</option>)}
            </select>
          </div>
          <div className="col-12">
            <label className="block text-sm text-zinc-400 mb-1">{t("Cuentas donde se copió (opcional)")}</label>
            <input
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2"
              value={(trade.copied_accounts || []).join(", ")}
              onChange={(e) => setTrade({ copied_accounts: e.target.value.split(/\s*,\s*/) })}
              placeholder={t("Ej.: 100K · 1234, 100K · 5678")}
            />
            <div className="text-xs text-zinc-600 mt-1">{t("Separalas con coma. Por privacidad, poné solo los últimos dígitos.")}</div>
          </div>
        </div>

        {!isValid && (
          <div className="text-sm text-red-400">
            {t("Please complete all fields to continue.")}
          </div>
        )}
      </div>

      <div className="flex justify-end pt-6">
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
