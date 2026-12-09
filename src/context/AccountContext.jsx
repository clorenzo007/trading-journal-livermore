import { createContext, useContext, useEffect, useState } from "react";
import {
  getAccounts,
  activateAccount as activateAccountApi,
  deactivateAccount as deactivateAccountApi,
  archiveAccount as archiveAccountApi,
} from "../services/accounts";
import { useAuth } from "./AuthContext";

const AccountContext = createContext();

export const AccountProvider = ({ children }) => {
  const { token, loading: authLoading } = useAuth();

  const [accounts, setAccounts] = useState([]);
  const [activeAccount, setActiveAccount] = useState(null);
  const [loading, setLoading] = useState(true);

  // ✅ Normaliza cualquier formato de respuesta
  const normalizeList = (res) => {
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.data)) return res.data;
    if (Array.isArray(res?.accounts)) return res.accounts;
    if (Array.isArray(res?.result)) return res.result;
    return [];
  };

  /**
   * Refreshes the list of accounts from the backend.
   *
   * Un usuario puede tener varias cuentas con estado "active" a la vez
   * (demo, real, fondeada, backtesting...). `activeAccount` es la cuenta EN USO
   * (la del selector): la guardada en localStorage si sigue activa; si no, la
   * primera cuenta activa.
   */
  const refreshAccounts = async () => {
    const res = await getAccounts();
    const list = normalizeList(res);

    setAccounts(list);

    const savedId = localStorage.getItem("activeAccountId");
    const active = list.filter((a) => a?.status === "active");
    const chosen = active.find((a) => a._id === savedId) || active[0] || null;

    setActiveAccount(chosen);

    if (chosen?._id) {
      localStorage.setItem("activeAccountId", chosen._id);
    } else {
      localStorage.removeItem("activeAccountId");
    }
  };

  useEffect(() => {
    if (authLoading) return;

    if (!token) {
      setAccounts([]);
      setActiveAccount(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    refreshAccounts()
      .catch((err) => console.error("REFRESH ACCOUNTS ERROR:", err))
      .finally(() => setLoading(false));
  }, [token, authLoading]);

  // Elegir la cuenta EN USO. Si no estaba activa, la activa (sin tocar las demás).
  const changeAccount = async (id) => {
    const acc = accounts.find((a) => a._id === id);
    if (!acc) return;
    try {
      if (acc.status !== "active") await activateAccountApi(id);
      localStorage.setItem("activeAccountId", id);
      await refreshAccounts();
    } catch (err) {
      console.error("CHANGE ACCOUNT ERROR:", err);
      alert("Error al cambiar de cuenta");
    }
  };

  // Cambiar el estado de una cuenta sin tocar las demás.
  const setAccountStatus = async (id, status) => {
    const fn = { active: activateAccountApi, inactive: deactivateAccountApi, archived: archiveAccountApi }[status];
    if (!fn) return;
    await fn(id);
    await refreshAccounts();
  };

  return (
    <AccountContext.Provider
      value={{
        accounts,
        setAccounts,
        activeAccount,
        changeAccount,
        setAccountStatus,
        refreshAccounts,
        loading,
      }}
    >
      {children}
    </AccountContext.Provider>
  );
};

export const useAccount = () => useContext(AccountContext);
