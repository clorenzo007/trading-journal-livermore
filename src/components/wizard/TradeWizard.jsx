import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  createTrade,
  getTradeById,
  updateTrade,
  uploadEntryImage,
  uploadReviewImage,
  uploadContextImage,
} from "../../api/trades";
import { getStrategies, getPatterns } from "../../api/admin";

import StepIdentity from "./StepIdentity";
import StepEntry from "./StepEntry";
import StepRisk from "./StepRisk";
import StepExit from "./StepExit";
import StepPsychologyPre from "./StepPsychologyPre";
import StepPsychologyPost from "./StepPsychologyPost";
import StepImages from "./StepImages";
import StepConfirm from "./StepConfirm";
import StepFinish from "./StepFinish";
import StepModel from "./StepModel";
import StepExecutionReview from "./StepExecutionReview";
import ProgressBar from "./ProgressBar";
import LivermorePanel from "./LivermorePanel";
import { useLanguage } from "../../context/LanguageContext";

const EMPTY_TRADE = {
  symbol: "",
  strategy_type: "",
  pattern: "",
  direction: "Long", // ✅ NEW
  entry_date: "",
  entry_price: "",
  position_size: "",
  stop_loss: "",
  take_profit: "", // ✅ NEW
  rr_ratio: "", // ✅ NEW
  risk_percent: "",
  highest_lowest_price: "", // ✅ NEW
  exit_date: "",
  exit_price: "",
  profit_loss: "",
  outcome: "",
  emotional_state_pre: "",
  reason_for_entry: "",
  emotional_state_post: "",
  reason_for_exit: "",
  review_notes: "",
};


// 👉 Fecha y hora LOCAL en formato datetime-local
function nowLocalDatetime() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

/**
 * Trade Entry/Edit Wizard.
 * A multi-step form for creating or editing trades.
 * 
 * Features:
 * - Manages global state of the trade form.
 * - Handles navigation between steps.
 * - Validates required fields before submission.
 * - Handles file uploads (images) separately.
 * - Supports both Create and Edit modes.
 */
export default function TradeWizard() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { t } = useLanguage();

  const [step, setStep] = useState(0);
  const [trade, setTrade] = useState(() => {
    if (id) return { ...EMPTY_TRADE };
    return { ...EMPTY_TRADE, entry_date: nowLocalDatetime() };
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState(null);

  const TOTAL_STEPS = 11;

  // ======================
  // LOAD EXISTING TRADE
  // ======================
  const [strategies, setStrategies] = useState([]);
  const [patterns, setPatterns] = useState([]);

  // ======================
  // LOAD METADATA & TRADE
  // ======================
  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [stratData, pattData] = await Promise.all([
          getStrategies(),
          getPatterns(),
        ]);
        setStrategies(stratData);
        setPatterns(pattData);

        if (id) {
          const data = await getTradeById(id);
          setTrade(data);
        }
      } catch {
        setError(t("Failed to load data"));
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [id]);

  // ======================
  // VALIDATION
  // ======================
  const validateTrade = () => {
    const required = [
      ["symbol", "Symbol"],
      ["strategy_type", "Strategy"],
      ["pattern", "Pattern"],
      ["entry_date", "Entry date"],
      ["entry_price", "Entry price"],
      ["position_size", "Position size"],
      ["stop_loss", "Stop loss"],
      ["risk_percent", "Risk percent"],
      ["emotional_state_pre", "Emotional state (pre)"],
      ["reason_for_entry", "Reason for entry"],
    ];

    for (const [key, label] of required) {
      if (!trade[key] && trade[key] !== 0) {
        return t("Missing required field: {label}", { label: t(label) });
      }
    }

    if (trade.exit_date && !trade.exit_price) {
      return t("Exit price is required when exit date is set");
    }

    if (trade.exit_price && !trade.outcome) {
      return t("Outcome is required when exit price is set");
    }

    return null;
  };

  // ======================
  // NAV
  // ======================
  const next = () => setStep((s) => Math.min(s + 1, TOTAL_STEPS - 1));
  const back = () => setStep((s) => Math.max(s - 1, 0));
  const cancel = () => navigate("/dashboard");

  const update = (patch) => setTrade((prev) => ({ ...prev, ...patch }));

  // ======================
  // SAVE (ONLY HERE)
  // ======================
  async function saveTrade() {
    // Ignore repeated clicks while a save is in flight (avoids duplicate trades)
    if (savingRef.current) return;
    const validationError = validateTrade();
    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      savingRef.current = true;
      setSaving(true);
      setError(null);

      const payload = {
        ...trade,
        entry_price: Number(trade.entry_price),
        position_size: Number(trade.position_size),
        stop_loss: Number(trade.stop_loss),
        take_profit: trade.take_profit ? Number(trade.take_profit) : undefined, // ✅ NEW
        rr_ratio: trade.rr_ratio ? Number(trade.rr_ratio) : undefined, // ✅ NEW
        risk_percent: Number(trade.risk_percent),
        highest_lowest_price: trade.highest_lowest_price ? Number(trade.highest_lowest_price) : undefined, // ✅ NEW
        exit_date: trade.exit_date || undefined, // ✅ FIX: Avoid empty string for Date
        exit_price: trade.exit_price ? Number(trade.exit_price) : undefined,
        profit_loss: trade.profit_loss ? Number(trade.profit_loss) : undefined,
        outcome: trade.outcome || undefined, // ✅ FIX: Avoid empty string for Enum
        daily_bias: trade.daily_bias || null, // null clears it when editing
        confluences: trade.confluences || [],
        // Ficha fields: null clears them when editing (and avoids empty enums)
        timeframe: trade.timeframe || null,
        stage: trade.stage || null,
        close_type: trade.close_type || null,
        copied_accounts: (trade.copied_accounts || []).map((a) => a.trim()).filter(Boolean),
        emotional_state_during: trade.emotional_state_during || null,
        emotional_intensity: trade.emotional_intensity ? Number(trade.emotional_intensity) : null,
      };

      let savedTrade;
      if (isEdit) {
        savedTrade = await updateTrade(trade._id, payload);
      } else {
        savedTrade = await createTrade(payload);
      }

      // ==========================
      // HANDLE DEFERRED UPLOADS
      // ==========================
      if (trade._entryImageFile) {
        await uploadEntryImage(savedTrade._id, trade._entryImageFile);
      }

      if (trade._contextImageFile) {
        await uploadContextImage(savedTrade._id, trade._contextImageFile);
      }

      if (trade._reviewImageFile) {
        await uploadReviewImage(savedTrade._id, trade._reviewImageFile);
      }

      navigate("/dashboard");
    } catch (err) {
      console.error(err);
      setError(t("Failed to save trade"));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center text-zinc-400">
        {t("Loading trade...")}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black text-zinc-100 flex flex-col">
      {/* HEADER */}
      <div className="border-b border-zinc-800 px-6 py-4 flex justify-between">
        <div className="font-semibold">
          {isEdit ? t("Edit trade") : t("New trade")}
        </div>
        <button
          onClick={cancel}
          className="text-sm text-zinc-400 hover:text-white"
        >
          {t("Cancel")}
        </button>
      </div>

      {/* BODY */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Sidebar Livermore Panel */}
        <div className="hidden lg:block w-[400px] border-r border-zinc-800 bg-zinc-950/50 p-6 overflow-y-auto shrink-0">
          <LivermorePanel form={trade} isSidebar={true} />
        </div>

        {/* Center/Right: Main Flow */}
        <div className="flex-1 overflow-y-auto px-6 py-10 max-w-3xl mx-auto w-full">
          <ProgressBar step={step + 1} totalSteps={TOTAL_STEPS} />

        {error && (
          <div className="bg-red-900/30 border border-red-800 text-red-300 p-3 rounded mb-4">
            {error}
          </div>
        )}

        {step === 0 && (
          <StepIdentity
            trade={trade}
            setTrade={update}
            onNext={next}
            strategies={strategies}
            patterns={patterns}
          />
        )}
        {step === 1 && (
          <StepModel
            trade={trade}
            setTrade={update}
            onNext={next}
            onBack={back}
          />
        )}
        {step === 2 && (
          <StepEntry
            trade={trade}
            setTrade={update}
            onNext={next}
            onBack={back}
          />
        )}
        {step === 3 && (
          <StepRisk
            trade={trade}
            setTrade={update}
            onNext={next}
            onBack={back}
          />
        )}
        {step === 4 && (
          <StepExit
            trade={trade}
            setTrade={update}
            onNext={next}
            onBack={back}
          />
        )}
        {step === 5 && (
          <StepPsychologyPre
            trade={trade}
            setTrade={update}
            onNext={next}
            onBack={back}
          />
        )}
        {step === 6 && (
          <StepPsychologyPost
            trade={trade}
            setTrade={update}
            onNext={next}
            onBack={back}
          />
        )}
        {step === 7 && (
          <StepExecutionReview
            trade={trade}
            setTrade={update}
            onNext={next}
            onBack={back}
          />
        )}
        {step === 8 && (
          <StepImages
            trade={trade}
            setTrade={update}
            onNext={next}
            onBack={back}
          />
        )}
        {step === 9 && (
          <StepConfirm trade={trade} onNext={next} onBack={back} />
        )}
        {step === 10 && (
          <StepFinish
            trade={trade}
            onBack={back}
            onFinish={saveTrade}
            saving={saving}
          />
        )}
        </div>

      </div>
    </div>
  );
}
