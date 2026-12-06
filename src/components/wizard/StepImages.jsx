import { useState } from "react";
import FullscreenViewer from "../FullscreenViewer";
import {
  uploadEntryImage,
  uploadReviewImage,
  uploadContextImage,
  deleteEntryImage,
  deleteReviewImage,
  deleteContextImage,
} from "../../api/trades";
import { useLanguage } from "../../context/LanguageContext";

/**
 * The three screenshots of the trade sheet ("ficha"):
 * context (higher timeframe), entry and close.
 * `close` keeps the historical field name `reviewImage`.
 */
const IMAGE_SLOTS = [
  { key: "contextImage", fileKey: "_contextImageFile", label: "Contexto (HTF)", upload: uploadContextImage, remove: deleteContextImage },
  { key: "entryImage", fileKey: "_entryImageFile", label: "Entrada", upload: uploadEntryImage, remove: deleteEntryImage },
  { key: "reviewImage", fileKey: "_reviewImageFile", label: "Cierre", upload: uploadReviewImage, remove: deleteReviewImage },
];

function ImageSlot({ slot, trade, setTrade, onView }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const img = trade[slot.key];

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Existing trade: upload right away. New trade: preview now, upload on save.
    if (trade._id) {
      try {
        setBusy(true);
        const updated = await slot.upload(trade._id, file);
        setTrade({ [slot.key]: updated[slot.key] });
      } catch {
        alert(t("Error subiendo imagen"));
      } finally {
        setBusy(false);
      }
      return;
    }
    setTrade({ [slot.key]: { url: URL.createObjectURL(file) }, [slot.fileKey]: file });
  };

  const onDelete = async () => {
    if (!trade._id) {
      setTrade({ [slot.key]: null, [slot.fileKey]: null });
      return;
    }
    try {
      setBusy(true);
      await slot.remove(trade._id);
      setTrade({ [slot.key]: null });
    } catch {
      alert(t("Error eliminando imagen"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="text-xs font-bold uppercase tracking-widest text-zinc-500">{t(slot.label)}</div>
      {img?.url ? (
        <div className="relative group">
          <img
            src={img.url}
            alt={t(slot.label)}
            className="w-full h-48 object-cover rounded-xl cursor-zoom-in border border-zinc-800"
            onClick={() => onView(img.url)}
          />
          <button
            type="button"
            onClick={onDelete}
            disabled={busy}
            className="absolute top-2 right-2 p-2 bg-rose-600 rounded-lg text-white text-xs shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
          >
            {t("Eliminar")}
          </button>
        </div>
      ) : (
        <label className="h-48 border-2 border-dashed border-zinc-800 rounded-xl hover:border-zinc-600 transition-colors d-flex flex-column align-items-center justify-content-center gap-1 cursor-pointer text-center px-3">
          <span className="text-sm text-zinc-400">{busy ? t("Subiendo…") : t("Elegí una imagen")}</span>
          <span className="text-xs text-zinc-600">PNG / JPG</span>
          <input type="file" accept="image/*" className="d-none" onChange={onFile} disabled={busy} />
        </label>
      )}
    </div>
  );
}

/**
 * Wizard Step: Images (context, entry, close).
 */
export default function StepImages({ trade, setTrade, onNext, onBack }) {
  const [view, setView] = useState(null);
  const { t } = useLanguage();

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">{t("Trade images")}</h2>

      <div className="text-sm text-zinc-500">
        {t("You can upload or change images here. Changes are saved immediately for existing trades.")}
      </div>

      <div className="row g-4">
        {IMAGE_SLOTS.map((slot) => (
          <div key={slot.key} className="col-12 col-md-4">
            <ImageSlot slot={slot} trade={trade} setTrade={setTrade} onView={setView} />
          </div>
        ))}
      </div>

      {view && <FullscreenViewer src={view} onClose={() => setView(null)} />}

      <div className="flex justify-between pt-6 border-t border-zinc-800">
        <button
          onClick={onBack}
          className="px-6 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 transition-colors font-medium"
        >
          {t("Back")}
        </button>

        <button
          onClick={onNext}
          className="px-6 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 transition-all font-bold shadow-lg shadow-indigo-500/20"
        >
          {t("Next")}
        </button>
      </div>
    </div>
  );
}
