import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getTradeById, deleteTrade } from "../api/trades";
import FullscreenViewer from "../components/FullscreenViewer";
import ConfirmModal from "../components/ui/ConfirmModal";
import TradeModelSummary from "../components/trades/TradeModelSummary";
import { useLanguage } from "../context/LanguageContext";

function Row({ label, value }) {
  const { t } = useLanguage();
  return (
    <div className="flex justify-between gap-4 border-b border-zinc-800 py-2 text-sm">
      <span className="text-zinc-400 shrink-0">{t(label)}</span>
      <span className="text-right whitespace-pre-line">{value || "—"}</span>
    </div>
  );
}

/**
 * Trade Review Page.
 * Detailed view of a single trade, including all fields and attached images.
 * Accessed by clicking a trade in the list.
 */
export default function Review() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [trade, setTrade] = useState(null);
  const [viewer, setViewer] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const { t } = useLanguage();

  async function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteTrade(id);
      navigate("/trades", { replace: true });
    } catch (err) {
      console.error("DELETE TRADE ERROR:", err);
      setDeleteError(t("No se pudo eliminar el trade"));
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  useEffect(() => {
    async function load() {
      try {
        const data = await getTradeById(id);
        setTrade(data);
      } catch (err) {
        console.error("LOAD TRADE ERROR:", err);
      }
    }
    load();
  }, [id]);

  if (!trade) return <div className="p-6 text-zinc-400">{t("Loading trade...")}</div>;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <h1 className="text-2xl font-semibold">{t("Trade Overview")}</h1>

      {/* DATA CARD */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-1">
        <Row label="Symbol" value={trade.symbol} />
        <Row label="Strategy" value={trade.strategy_type} />
        <Row label="Pattern" value={trade.pattern} />
        <Row label="Timeframe de entrada" value={trade.timeframe} />
        <Row label="Etapa" value={trade.stage ? t(trade.stage) : ""} />
        <Row label="Cuentas" value={(trade.copied_accounts || []).join(" · ")} />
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
        <Row label="Emotion (pre)" value={trade.emotional_state_pre} />
        <Row label="Reason entry" value={trade.reason_for_entry} />
        <Row label="Emoción (durante)" value={[trade.emotional_state_during, trade.emotional_intensity ? `${t("Intensidad")} ${trade.emotional_intensity}/5` : ""].filter(Boolean).join(" · ")} />
        <Row label="Emotion (post)" value={trade.emotional_state_post} />
        <Row label="Reason exit" value={trade.reason_for_exit} />
        <Row label="Review notes" value={trade.review_notes} />
      </div>

      {/* MODEL + EXECUTION REVIEW */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
        <div className="text-sm font-semibold text-zinc-300 mb-2">{t("Modelo y ejecución")}</div>
        <TradeModelSummary trade={trade} />
      </div>

      {/* IMAGES: context, entry, close */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          ["contextImage", "Contexto (HTF)"],
          ["entryImage", "Entrada"],
          ["reviewImage", "Cierre"],
        ].map(([key, label]) => (
          <div key={key} className="ficha-panel p-3">
            <div className="text-sm font-semibold mb-2" style={{ color: "var(--brand-title)" }}>{t(label)}</div>
            {trade[key]?.url ? (
              <img
                src={trade[key].url}
                alt={t(label)}
                className="rounded-lg border border-zinc-800 cursor-zoom-in hover:opacity-80 transition-opacity w-full"
                onClick={() => setViewer(trade[key].url)}
              />
            ) : (
              <div className="text-zinc-600 text-sm py-4">{t("Sin captura")}</div>
            )}
          </div>
        ))}
      </div>

      {/* ACTIONS */}
      {deleteError && <div className="text-sm text-rose-400">{deleteError}</div>}
      <div className="flex justify-between gap-3">
        <button
          onClick={() => navigate(-1)}
          className="bg-zinc-700 px-4 py-2 rounded"
        >
          {t("Exit")}
        </button>

        <div className="flex gap-3">
          <button
            onClick={() => setConfirmDelete(true)}
            disabled={deleting}
            className="bg-rose-700 hover:bg-rose-600 disabled:opacity-50 px-4 py-2 rounded"
          >
            {deleting ? t("Eliminando...") : t("Eliminar trade")}
          </button>

          <button
            onClick={() => navigate(`/edit/${trade._id}`)}
            className="bg-indigo-600 px-4 py-2 rounded"
          >
            {t("Edit Trade")}
          </button>
        </div>
      </div>

      <ConfirmModal
        open={confirmDelete}
        onClose={() => !deleting && setConfirmDelete(false)}
        onConfirm={handleDelete}
        title={t("¿Eliminar este trade?")}
        message={t("Se borra el trade de {symbol} del {date}. No se puede deshacer.", {
          symbol: trade.symbol || "",
          date: (trade.entry_date || "").replace("T", " "),
        })}
      />

      {/* FULLSCREEN VIEWER */}
      {viewer && (
        <FullscreenViewer src={viewer} onClose={() => setViewer(null)} />
      )}
    </div>
  );
}
