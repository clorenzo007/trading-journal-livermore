import { useEffect, useState } from "react";
import { getTrades, deleteTrade } from "../api/trades";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import { useAccount } from "../context/AccountContext";
import ConfirmModal from "../components/ui/ConfirmModal";
import ExportTradesModal from "../components/export/ExportTradesModal";

/**
 * Trades List Page.
 * Displays a simple, full-page list of all trades, with export and delete.
 * (Note: Simple alternative to the Dashboard's featured table).
 */
export default function Trades() {
  const [trades, setTrades] = useState([]);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);
  const [exportOpen, setExportOpen] = useState(false);
  const navigate = useNavigate();
  const { t: tr } = useLanguage();
  const { activeAccount } = useAccount();

  useEffect(() => {
    getTrades().then(setTrades);
  }, []);

  async function confirmDelete() {
    if (!toDelete || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteTrade(toDelete._id);
      setTrades((list) => list.filter((x) => x._id !== toDelete._id));
    } catch (err) {
      console.error("DELETE TRADE ERROR:", err);
      setError(tr("No se pudo eliminar el trade"));
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{tr("Trades")}</h1>
        <button
          onClick={() => setExportOpen(true)}
          disabled={!trades.length}
          className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-medium"
        >
          {tr("Exportar")}
        </button>
      </div>

      {error && <div className="text-sm text-rose-400">{error}</div>}

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-zinc-800 text-zinc-400">
            <tr>
              <th className="p-2 text-left">{tr("Symbol")}</th>
              <th className="p-2 text-left">{tr("Entry")}</th>
              <th className="p-2 text-left">{tr("Estrategia")}</th>
              <th className="p-2 text-left">{tr("Outcome")}</th>
              <th className="p-2 text-right">P/L</th>
              <th className="p-2 w-10" aria-label={tr("Eliminar trade")}></th>
            </tr>
          </thead>

          <tbody>
            {trades.map((t) => (
              <tr
                key={t._id}
                onClick={() => navigate(`/trades/${t._id}`)}
                className="border-t border-zinc-800 hover:bg-zinc-800 cursor-pointer"
              >
                <td className="p-2">{t.symbol}</td>
                <td className="p-2">{t.entry_date?.slice(0, 16)}</td>
                <td className="p-2 text-zinc-400">{t.strategy_type || "—"}</td>
                <td className="p-2">{t.outcome ? tr(t.outcome) : "—"}</td>
                <td
                  className={`p-2 text-right ${t.profit_loss >= 0 ? "text-emerald-400" : "text-rose-400"}`}
                >
                  {t.profit_loss}
                </td>
                <td className="p-2 text-right">
                  <button
                    onClick={(e) => {
                      e.stopPropagation(); // don't open the trade
                      setToDelete(t);
                    }}
                    title={tr("Eliminar trade")}
                    className="px-2 py-0.5 rounded text-zinc-500 hover:text-rose-400 hover:bg-zinc-700"
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmModal
        open={!!toDelete}
        onClose={() => !deleting && setToDelete(null)}
        onConfirm={confirmDelete}
        title={tr("¿Eliminar este trade?")}
        message={tr("Se borra el trade de {symbol} del {date}. No se puede deshacer.", {
          symbol: toDelete?.symbol || "",
          date: (toDelete?.entry_date || "").replace("T", " "),
        })}
      />

      <ExportTradesModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        trades={trades}
        accountName={activeAccount?.name || ""}
      />
    </div>
  );
}
