import { useEffect, useMemo, useState } from "react";
import { useAccount } from "../context/AccountContext";
import { useLanguage } from "../context/LanguageContext";
import {
  getNoTradeDays,
  createNoTradeDay,
  updateNoTradeDay,
  deleteNoTradeDay,
} from "../api/noTradeDays";
import {
  MODEL_CHECKLIST,
  DAILY_BIAS,
  STAGES,
  NO_TRADE_REASONS,
  BIAS_SOURCES,
  BIAS_PLAYED_OUT,
} from "../utils/model";

// Local calendar date (toISOString would give the UTC day, which can be tomorrow at night)
const today = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const EMPTY = {
  date: today(),
  symbol: "",
  stage: "",
  daily_bias: "",
  bias_source: "",
  reason: "no_conditions",
  confluences: [],
  bias_played_out: "",
  notes: "",
};

const labelOf = (list, key) => list.find((x) => x.key === key)?.label || key || "—";

const inputCls = "form-control bg-zinc-800 border-zinc-700 text-white shadow-none";
const selectCls = "form-select bg-zinc-800 border-zinc-700 text-white shadow-none";

/**
 * No-trade days.
 * Sessions that were watched but not traded, with the reason and context.
 * Logging them shows how often the model gives no entry and whether the bias
 * played out anyway.
 */
export default function NoTradeDays() {
  const { activeAccount } = useAccount();
  const { t } = useLanguage();
  const [days, setDays] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!activeAccount?._id) return;
    getNoTradeDays()
      .then(setDays)
      .catch(() => setDays([]));
  }, [activeAccount?._id]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const toggleConfluence = (key) =>
    set({
      confluences: form.confluences.includes(key)
        ? form.confluences.filter((k) => k !== key)
        : [...form.confluences, key],
    });

  const reset = () => {
    setEditingId(null);
    setForm({ ...EMPTY, date: today() });
  };

  const startEdit = (d) => {
    setEditingId(d._id);
    setForm({
      ...EMPTY,
      ...d,
      symbol: d.symbol || "",
      stage: d.stage || "",
      daily_bias: d.daily_bias || "",
      bias_source: d.bias_source || "",
      bias_played_out: d.bias_played_out || "",
      notes: d.notes || "",
      confluences: d.confluences || [],
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async () => {
    if (!form.date || !form.reason) {
      alert(t("La fecha y el motivo son obligatorios."));
      return;
    }
    const payload = {
      date: form.date,
      symbol: form.symbol,
      stage: form.stage,
      daily_bias: form.daily_bias,
      bias_source: form.bias_source,
      reason: form.reason,
      confluences: form.confluences,
      bias_played_out: form.bias_played_out,
      notes: form.notes,
    };
    try {
      setSaving(true);
      if (editingId) {
        const updated = await updateNoTradeDay(editingId, payload);
        setDays((prev) => prev.map((d) => (d._id === updated._id ? updated : d)));
      } else {
        const created = await createNoTradeDay(payload);
        setDays((prev) => [created, ...prev].sort((a, b) => b.date.localeCompare(a.date)));
      }
      reset();
    } catch (err) {
      alert(t(err.message || "Error guardando el día"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!confirm(t("¿Eliminar este día sin trade?"))) return;
    try {
      await deleteNoTradeDay(id);
      setDays((prev) => prev.filter((d) => d._id !== id));
      if (editingId === id) reset();
    } catch {
      alert(t("Error eliminando el día"));
    }
  };

  const summary = useMemo(() => {
    const byReason = {};
    let played = 0;
    let withAnswer = 0;
    for (const d of days) {
      byReason[d.reason] = (byReason[d.reason] || 0) + 1;
      if (d.bias_played_out) {
        withAnswer += 1;
        if (d.bias_played_out === "yes") played += 1;
      }
    }
    return { byReason, played, withAnswer };
  }, [days]);

  return (
    <div className="container py-4">
      <h1 className="h3 fw-bold mb-1">{t("Días sin trade")}</h1>
      <p className="text-zinc-400 text-sm mb-4">
        {t("Registrá las sesiones que miraste y no operaste, y por qué. También son datos.")}
      </p>

      {/* SUMMARY */}
      {days.length > 0 && (
        <div className="card bg-zinc-900 border-zinc-800 rounded-3 p-3 mb-4">
          <div className="d-flex flex-wrap gap-4 text-sm">
            <div>
              <div className="text-zinc-400">{t("Días sin trade")}</div>
              <div className="text-white text-xl fw-bold">{days.length}</div>
            </div>
            {summary.withAnswer > 0 && (
              <div>
                <div className="text-zinc-400">{t("El sesgo se cumplió")}</div>
                <div className="text-white text-xl fw-bold">
                  {summary.played}/{summary.withAnswer}
                </div>
              </div>
            )}
            <div className="flex-grow-1">
              <div className="text-zinc-400 mb-1">{t("Por motivo")}</div>
              <div className="d-flex flex-wrap gap-2">
                {NO_TRADE_REASONS.filter((r) => summary.byReason[r.key]).map((r) => (
                  <span
                    key={r.key}
                    className="badge bg-zinc-800 border border-zinc-700 text-zinc-200 fw-normal"
                  >
                    {t(r.label)}: {summary.byReason[r.key]}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FORM */}
      <div className="card bg-zinc-900 border-zinc-800 rounded-3 p-4 mb-5 shadow-sm">
        <div className="text-secondary small mb-3 uppercase tracking-wider font-semibold">
          {editingId ? t("Editar día sin trade") : t("Nuevo día sin trade")}
        </div>

        <div className="row g-3">
          <div className="col-12 col-md-4">
            <Field label="Fecha">
              <input
                type="date"
                className={inputCls}
                value={form.date}
                onChange={(e) => set({ date: e.target.value })}
              />
            </Field>
          </div>
          <div className="col-12 col-md-4">
            <Field label="Símbolo">
              <input
                className={inputCls}
                placeholder="MNQ"
                value={form.symbol}
                onChange={(e) => set({ symbol: e.target.value })}
              />
            </Field>
          </div>
          <div className="col-12 col-md-4">
            <Field label="Etapa">
              <select
                className={selectCls}
                value={form.stage}
                onChange={(e) => set({ stage: e.target.value })}
              >
                <option value="">—</option>
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {t(s)}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="col-12 col-md-6">
            <Field label="Sesgo del diario">
              <div className="d-flex gap-2">
                {DAILY_BIAS.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => set({ daily_bias: form.daily_bias === b ? "" : b })}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium border ${
                      form.daily_bias === b
                        ? "bg-indigo-600 border-indigo-500 text-white"
                        : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:bg-zinc-900"
                    }`}
                  >
                    {t(b)}
                  </button>
                ))}
              </div>
            </Field>
          </div>
          <div className="col-12 col-md-6">
            <Field label="Origen del sesgo">
              <select
                className={selectCls}
                value={form.bias_source}
                onChange={(e) => set({ bias_source: e.target.value })}
              >
                <option value="">—</option>
                {BIAS_SOURCES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {t(s.label)}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="col-12 col-md-6">
            <Field label="Motivo">
              <select
                className={selectCls}
                value={form.reason}
                onChange={(e) => set({ reason: e.target.value })}
              >
                {NO_TRADE_REASONS.map((r) => (
                  <option key={r.key} value={r.key}>
                    {t(r.label)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="col-12 col-md-6">
            <Field label="¿El sesgo se cumplió igual?">
              <select
                className={selectCls}
                value={form.bias_played_out}
                onChange={(e) => set({ bias_played_out: e.target.value })}
              >
                <option value="">—</option>
                {BIAS_PLAYED_OUT.map((o) => (
                  <option key={o.key} value={o.key}>
                    {t(o.label)}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="col-12">
            <Field label="Confluencias que sí aparecieron">
              <div className="d-flex flex-wrap gap-2">
                {MODEL_CHECKLIST.map((c) => {
                  const on = form.confluences.includes(c.key);
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => toggleConfluence(c.key)}
                      className={`px-3 py-1.5 rounded-lg border text-sm ${
                        on
                          ? "bg-emerald-950/40 border-emerald-700 text-white"
                          : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:bg-zinc-900"
                      }`}
                    >
                      {on ? "✓ " : ""}
                      {t(c.label)}
                    </button>
                  );
                })}
              </div>
            </Field>
          </div>

          <div className="col-12">
            <Field label="Notas">
              <textarea
                rows={3}
                className={inputCls}
                placeholder={t("Qué viste, qué faltó, qué hizo el precio...")}
                value={form.notes}
                onChange={(e) => set({ notes: e.target.value })}
              />
            </Field>
          </div>
        </div>

        <div className="d-flex gap-2 justify-content-end mt-3">
          {editingId && (
            <button onClick={reset} className="btn btn-secondary px-4">
              {t("Cancelar")}
            </button>
          )}
          <button onClick={save} disabled={saving} className="btn btn-primary px-4 shadow-sm">
            {saving ? t("Guardando…") : t("Guardar")}
          </button>
        </div>
      </div>

      {/* LIST */}
      <h2 className="h5 fw-bold mb-3">{t("Historial")}</h2>
      {days.length === 0 ? (
        <div className="text-zinc-500 text-sm">{t("Todavía no registraste días sin trade.")}</div>
      ) : (
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
          <div className="table-responsive">
            <table className="w-full text-sm">
              <thead className="bg-zinc-800 text-zinc-400">
                <tr>
                  <th className="p-2 text-left">{t("Fecha")}</th>
                  <th className="p-2 text-left">{t("Símbolo")}</th>
                  <th className="p-2 text-left">{t("Sesgo")}</th>
                  <th className="p-2 text-left">{t("Motivo")}</th>
                  <th className="p-2 text-left">{t("¿Se cumplió?")}</th>
                  <th className="p-2 text-left">{t("Notas")}</th>
                  <th className="p-2"></th>
                </tr>
              </thead>
              <tbody>
                {days.map((d) => (
                  <tr key={d._id} className="border-t border-zinc-800 align-top">
                    <td className="p-2 text-nowrap">{d.date}</td>
                    <td className="p-2">{d.symbol || "—"}</td>
                    <td className="p-2 text-nowrap">
                      {d.daily_bias ? t(d.daily_bias) : "—"}
                      {d.bias_source && (
                        <span className="text-zinc-500"> · {t(labelOf(BIAS_SOURCES, d.bias_source))}</span>
                      )}
                    </td>
                    <td className="p-2">{t(labelOf(NO_TRADE_REASONS, d.reason))}</td>
                    <td className="p-2">
                      {d.bias_played_out ? t(labelOf(BIAS_PLAYED_OUT, d.bias_played_out)) : "—"}
                    </td>
                    <td className="p-2 text-zinc-300" style={{ whiteSpace: "pre-wrap", maxWidth: 360 }}>
                      {d.notes || "—"}
                    </td>
                    <td className="p-2 text-nowrap text-end">
                      <button
                        onClick={() => startEdit(d)}
                        className="btn btn-sm btn-outline-light border-zinc-800 py-1 px-2 text-xs me-2"
                      >
                        {t("Editar")}
                      </button>
                      <button
                        onClick={() => remove(d._id)}
                        className="btn btn-sm btn-outline-danger border-danger border-opacity-20 py-1 px-2 text-xs"
                      >
                        {t("Eliminar")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }) {
  const { t } = useLanguage();
  return (
    <div className="mb-2">
      <label className="form-label small text-secondary fw-semibold mb-1">{t(label)}</label>
      {children}
    </div>
  );
}
