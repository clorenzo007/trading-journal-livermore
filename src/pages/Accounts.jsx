import { useMemo, useState } from "react";
import { useAccount } from "../context/AccountContext";
import {
  createAccount,
  updateAccount,
  deleteAccounts,
} from "../services/accounts";
import ConfirmModal from "../components/ui/ConfirmModal";
import { formatNYSEDate } from "../utils/formatDate";
import { useLanguage, getLocale } from "../context/LanguageContext";

const EMPTY = {
  name: "",
  provider: "",
  accountType: "real",
  accountNumber: "",
  currency: "USD",
  initialBalance: 0,
  creationDate: "",
  meltingDate: "",
};

/**
 * Trading Accounts Management Page.
 * Allows users to create and manage multiple trading portfolios (Real, Demo, Funded).
 * 
 * Features:
 * - List active accounts.
 * - Create new accounts.
 * - Edit existing account details.
 * - Archive/Delete accounts.
 * - Switch the "Active" account context for the entire app.
 */
export default function Accounts() {
  const { accounts, setAccounts, activeAccount, changeAccount, setAccountStatus, refreshAccounts } = useAccount();
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState("all"); // all, active, archived
  const { t } = useLanguage();
  const [selected, setSelected] = useState(() => new Set());
  const [toDelete, setToDelete] = useState(null); // array de cuentas a borrar
  const [deleting, setDeleting] = useState(false);

  const visible = useMemo(
    () =>
      accounts.filter((a) => {
        if (filter === "all") return a.status !== "archived"; // Show active/inactive by default
        if (filter === "active") return a.status === "active";
        if (filter === "inactive") return a.status === "inactive";
        if (filter === "archived") return a.status === "archived";
        return true;
      }),
    [accounts, filter],
  );

  const toggleSelected = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const allVisibleSelected = visible.length > 0 && visible.every((a) => selected.has(a._id));
  const toggleAllVisible = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      visible.forEach((a) => (allVisibleSelected ? next.delete(a._id) : next.add(a._id)));
      return next;
    });

  const startEdit = (acc) => {
    setEditingId(acc._id);
    setForm({
      name: acc.name,
      provider: acc.provider || "",
      accountType: acc.accountType || "real",
      accountNumber: acc.accountNumber || "",
      currency: acc.currency || "USD",
      initialBalance: acc.initialBalance || 0,
      creationDate: acc.creationDate ? acc.creationDate.split("T")[0] : "",
      meltingDate: acc.meltingDate ? acc.meltingDate.split("T")[0] : "",
    });
  };

  const reset = () => {
    setEditingId(null);
    setForm(EMPTY);
  };

  const save = async () => {
    try {
      setSaving(true);
      if (editingId) {
        const updated = await updateAccount(editingId, form);
        setAccounts((prev) =>
          prev.map((a) => (a._id === updated._id ? updated : a)),
        );
      } else {
        await createAccount(form);
        await refreshAccounts(); // las nuevas arrancan activas; si no había ninguna en uso, queda en uso
      }
      reset();
    } catch (err) {
      alert(t(err.message || "Error guardando cuenta"));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    const ids = toDelete.map((a) => a._id);
    setToDelete(null);
    setDeleting(true);
    try {
      const res = await deleteAccounts(ids);
      setSelected((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
      if (ids.includes(editingId)) reset();
      await refreshAccounts();
      alert(
        t("Se eliminaron {count} cuenta(s) y {trades} trade(s).", {
          count: res.deleted,
          trades: res.trades,
        }),
      );
    } catch (err) {
      alert(t(err.message || "Error eliminando cuentas"));
      await refreshAccounts().catch(() => {});
    } finally {
      setDeleting(false);
    }
  };

  const changeStatus = async (acc, status) => {
    if (status === "archived" && !confirm(t("¿Archivar esta cuenta?"))) return;
    try {
      await setAccountStatus(acc._id, status);
    } catch (err) {
      alert(t(err.message || "Error cambiando el estado de la cuenta"));
    }
  };

  return (
    <div className="container py-4">
      <h1 className="h3 fw-bold mb-4">{t("Cuentas")}</h1>

      {/* Form */}
      <div className="card bg-zinc-900 border-zinc-800 rounded-3 p-4 mb-5 shadow-sm">
        <div className="text-secondary small mb-3 uppercase tracking-wider font-semibold">
          {editingId ? t("Editar cuenta") : t("Nueva cuenta")}
        </div>

        <div className="row g-3">
          <div className="col-12 col-md-6">
            <Field label="Nombre">
              <input
                className="form-control bg-zinc-800 border-zinc-700 text-white shadow-none"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
          </div>

          <div className="col-12 col-md-6">
            <Field label="Proveedor">
              <input
                className="form-control bg-zinc-800 border-zinc-700 text-white shadow-none"
                value={form.provider}
                onChange={(e) => setForm({ ...form, provider: e.target.value })}
              />
            </Field>
          </div>

          <div className="col-12 col-md-4">
            <Field label="Tipo">
              <select
                className="form-select bg-zinc-800 border-zinc-700 text-white shadow-none"
                value={form.accountType}
                onChange={(e) =>
                  setForm({ ...form, accountType: e.target.value })
                }
              >
                <option value="real">{t("Real")}</option>
                <option value="evaluacion">{t("Evaluación")}</option>
                <option value="fondeo">{t("Fondeo")}</option>
                <option value="demo">{t("Demo")}</option>
              </select>
            </Field>
          </div>

          <div className="col-12 col-md-4">
            <Field label="Número de cuenta">
              <input
                className="form-control bg-zinc-800 border-zinc-700 text-white shadow-none"
                value={form.accountNumber}
                onChange={(e) =>
                  setForm({ ...form, accountNumber: e.target.value })
                }
              />
            </Field>
          </div>

          <div className="col-12 col-md-4">
            <Field label="Moneda">
              <input
                className="form-control bg-zinc-800 border-zinc-700 text-white shadow-none"
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
              />
            </Field>
          </div>

          <div className="col-12 col-md-4">
            <Field label="Balance inicial">
              <input
                type="number"
                className="form-control bg-zinc-800 border-zinc-700 text-white shadow-none"
                value={form.initialBalance}
                onChange={(e) =>
                  setForm({ ...form, initialBalance: Number(e.target.value) })
                }
              />
            </Field>
          </div>

          <div className="col-12 col-md-4">
            <Field label="Fecha Creación">
              <input
                type="date"
                className="form-control bg-zinc-800 border-zinc-700 text-white shadow-none"
                value={form.creationDate}
                onChange={(e) => setForm({ ...form, creationDate: e.target.value })}
              />
            </Field>
          </div>

          <div className="col-12 col-md-4">
            <Field label="Fecha Fondeo/Melting (opcional)">
              <input
                type="date"
                className="form-control bg-zinc-800 border-zinc-700 text-white shadow-none"
                value={form.meltingDate}
                onChange={(e) => setForm({ ...form, meltingDate: e.target.value })}
              />
            </Field>
          </div>
        </div>

        <div className="d-flex gap-2 justify-content-end mt-4">
          {editingId && (
            <button onClick={reset} className="btn btn-secondary px-4">
              {t("Cancelar")}
            </button>
          )}
          <button
            onClick={save}
            disabled={saving}
            className="btn btn-primary px-4 shadow-sm"
          >
            {saving ? t("Guardando…") : t("Guardar")}
          </button>
        </div>
      </div>

      {/* List */}
      <h2 className="h5 fw-bold mb-3">{t("Tus Cuentas")}</h2>

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-4">
        {["all", "active", "inactive", "archived"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${filter === f
              ? "bg-zinc-800 text-white border border-zinc-700"
              : "text-zinc-500 hover:text-zinc-300"
              }`}
          >
            {t({ all: "Todas", active: "Activas", inactive: "Inactivas", archived: "Archivadas" }[f])}
          </button>
        ))}
      </div>

      {/* Selección y borrado */}
      {visible.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 mb-3 text-sm">
          <label className="flex items-center gap-2 text-zinc-400 cursor-pointer select-none m-0">
            <input type="checkbox" checked={allVisibleSelected} onChange={toggleAllVisible} />
            {t("Seleccionar todas")}
          </label>
          {selected.size > 0 && (
            <>
              <button
                onClick={() => setToDelete(accounts.filter((a) => selected.has(a._id)))}
                disabled={deleting}
                className="btn btn-sm btn-danger py-1 px-3 text-xs"
              >
                {deleting ? t("Eliminando...") : t("Eliminar seleccionadas ({count})", { count: selected.size })}
              </button>
              <button
                onClick={() => setSelected(new Set())}
                className="btn btn-sm btn-outline-light border-zinc-800 py-1 px-2 text-xs"
              >
                {t("Limpiar selección")}
              </button>
            </>
          )}
        </div>
      )}

      <div className="row g-3">
        {visible
          .map((a) => (
            <div key={a._id} className="col-12 col-lg-6">
              <div
                className={`card h-100 !bg-zinc-900 !text-white border-zinc-800 rounded-3 p-3 shadow-none transition-all ${activeAccount?._id === a._id ? 'border-primary border-opacity-50 ring-1 ring-primary ring-opacity-10' : ''}`}
              >
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <div className="fw-bold d-flex align-items-center gap-2 text-lg">
                    <input
                      type="checkbox"
                      checked={selected.has(a._id)}
                      onChange={() => toggleSelected(a._id)}
                      aria-label={t("Seleccionar {name}", { name: a.name })}
                    />
                    {a.name}
                    <StatusBadge status={a.status} />
                    {activeAccount?._id === a._id && (
                      <span className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 fw-medium text-xs">{t("En uso")}</span>
                    )}
                  </div>
                  <div className="d-flex flex-wrap justify-content-end gap-2">
                    {a.status === "active" && activeAccount?._id !== a._id && (
                      <button
                        onClick={() => changeAccount(a._id)}
                        className="btn btn-sm btn-outline-light border-zinc-800 py-1 px-2 text-xs"
                      >
                        {t("Usar")}
                      </button>
                    )}
                    {a.status === "active" && (
                      <button
                        onClick={() => changeStatus(a, "inactive")}
                        className="btn btn-sm btn-outline-light border-zinc-800 py-1 px-2 text-xs"
                      >
                        {t("Desactivar")}
                      </button>
                    )}
                    {a.status === "inactive" && (
                      <button
                        onClick={() => changeStatus(a, "active")}
                        className="btn btn-sm btn-outline-light border-zinc-800 py-1 px-2 text-xs"
                      >
                        {t("Activar")}
                      </button>
                    )}
                    {a.status === "archived" ? (
                      <button
                        onClick={() => changeStatus(a, "inactive")}
                        className="btn btn-sm btn-outline-light border-zinc-800 py-1 px-2 text-xs"
                      >
                        {t("Desarchivar")}
                      </button>
                    ) : (
                      <button
                        onClick={() => changeStatus(a, "archived")}
                        className="btn btn-sm btn-outline-danger border-danger border-opacity-20 py-1 px-2 text-xs"
                      >
                        {t("Archivar")}
                      </button>
                    )}
                    <button
                      onClick={() => startEdit(a)}
                      className="btn btn-sm btn-outline-light border-zinc-800 py-1 px-2 text-xs"
                    >
                      {t("Editar")}
                    </button>
                    <button
                      onClick={() => setToDelete([a])}
                      disabled={deleting}
                      className="btn btn-sm btn-danger py-1 px-2 text-xs"
                    >
                      {t("Eliminar")}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-zinc-400">
                  <div>{t("Provider")}: <span className="text-zinc-200">{a.provider || "-"}</span></div>
                  <div>{t("Type")}: <span className="text-zinc-200 capitalize">{t({ real: "Real", evaluacion: "Evaluación", fondeo: "Fondeo", demo: "Demo" }[a.accountType] || a.accountType)}</span></div>
                  <div>{t("Number")}: <span className="text-zinc-200">{a.accountNumber || "-"}</span></div>
                  <div>{t("Currency")}: <span className="text-zinc-200">{a.currency}</span></div>
                  <div>{t("Balance")}: <span className="text-zinc-200">{a.initialBalance?.toLocaleString(getLocale())}</span></div>
                  <div>{t("Created")}: <span className="text-zinc-200">{a.creationDate ? formatNYSEDate(a.creationDate) : "-"}</span></div>
                  <div>{t("Melting")}: <span className="text-zinc-200">{a.meltingDate ? formatNYSEDate(a.meltingDate) : "-"}</span></div>
                </div>
              </div>
            </div>
          ))}
      </div>

      <ConfirmModal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        title={toDelete?.length > 1 ? t("¿Eliminar {count} cuentas?", { count: toDelete.length }) : t("¿Eliminar cuenta?")}
        message={
          toDelete
            ? t("Se borran para siempre {names}, con todos sus trades, imágenes y días sin trade. No se puede deshacer.", {
                names: toDelete.map((a) => a.name).join(", "),
              })
            : ""
        }
      />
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

function StatusBadge({ status }) {
  const { t } = useLanguage();
  const map = {
    active: ["Activa", "bg-success text-success border-success"],
    inactive: ["Inactiva", "bg-secondary text-secondary border-secondary"],
    archived: ["Archivada", "bg-secondary text-secondary border-secondary"],
  };
  const [label, cls] = map[status] || map.inactive;
  return (
    <span className={`badge bg-opacity-10 border border-opacity-25 fw-medium text-xs ${cls}`}>{t(label)}</span>
  );
}
