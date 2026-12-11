import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, List, HeartPulse, CalendarX, Crosshair, BookOpen, Upload,
  Wallet, Settings, CircleHelp, Plus, LogOut, MoreHorizontal, X,
} from "lucide-react";
import LoadingBar from "./LoadingBar";
import Watermark from "./Watermark";
import { useAuth } from "../../context/AuthContext";
import { useAccount } from "../../context/AccountContext";
import { useLanguage, LanguageSwitcher } from "../../context/LanguageContext";
import { ThemeSwitcher } from "../../context/ThemeContext";
import mikiLogo from "../../assets/mikiLogo";

/** Every section of the app, in menu order. */
const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/trades", label: "Operaciones", icon: List },
  { to: "/emotional-analysis", label: "Análisis emocional", icon: HeartPulse },
  { to: "/no-trade-days", label: "Días sin trade", icon: CalendarX },
  { to: "/entries", label: "Entry Setups", icon: Crosshair },
  { to: "/concepts", label: "Concepts", icon: BookOpen },
  { to: "/import", label: "Import Trades", icon: Upload },
  { to: "/accounts", label: "Accounts", icon: Wallet },
  { to: "/setup", label: "Setup", icon: Settings },
  { to: "/help", label: "Ayuda", icon: CircleHelp },
];

function AccountSelect({ className = "app-select" }) {
  const { accounts, activeAccount, changeAccount, loading } = useAccount();
  const { t } = useLanguage();
  const active = accounts.filter((a) => a.status === "active");
  if (loading || active.length === 0) return null;
  return (
    <select
      aria-label={t("Cuenta")}
      value={activeAccount?._id || ""}
      onChange={(e) => changeAccount(e.target.value)}
      className={className}
    >
      {active.map((a) => (
        <option key={a._id} value={a._id}>{a.name}</option>
      ))}
    </select>
  );
}

function NavList({ onPick }) {
  const { t } = useLanguage();
  return (
    <nav className="app-nav" aria-label={t("Menú")}>
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink key={item.to} to={item.to} onClick={onPick} className={({ isActive }) => (isActive ? "active" : "")}>
            <Icon size={18} strokeWidth={2} aria-hidden="true" />
            {t(item.label)}
          </NavLink>
        );
      })}
    </nav>
  );
}

/**
 * Layout for authenticated routes.
 * Desktop: fixed side menu + content. Phone (< 900px): top bar with the account,
 * bottom tab bar with the main sections, and a "Más" sheet with the full menu.
 */
export default function ProtectedLayout() {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [moreOpen, setMoreOpen] = useState(false);

  const doLogout = () => {
    logout();
    navigate("/login");
  };

  const userTools = (
    <div className="app-side-tools">
      <LanguageSwitcher />
      <ThemeSwitcher t={t} />
      <button
        type="button"
        onClick={doLogout}
        className="app-btn app-btn-icon"
        title={user?.email ? `${t("Logout")} (${user.email})` : t("Logout")}
        aria-label={t("Logout")}
      >
        <LogOut size={16} />
      </button>
    </div>
  );

  return (
    <div className="app-shell">
      <Watermark />
      <LoadingBar />

      {/* ===== Phone: top bar ===== */}
      <header className="app-top">
        <NavLink to="/dashboard" className="app-brand">
          <img src={mikiLogo} alt="" />
          <span>Miki Trading</span>
        </NavLink>
        <div className="app-spacer" />
        <AccountSelect />
      </header>

      {/* ===== Desktop: side menu ===== */}
      <aside className="app-side">
        <NavLink to="/dashboard" className="app-brand">
          <img src={mikiLogo} alt="" />
          <span>Miki Trading</span>
        </NavLink>
        <NavLink to="/new-trade" className="app-btn app-btn-primary">
          <Plus size={16} strokeWidth={2.6} /> {t("Nuevo trade")}
        </NavLink>
        <NavList />
        <div className="app-side-foot">
          <div className="app-account">
            <label>{t("Cuenta")}</label>
            <AccountSelect />
          </div>
          {userTools}
        </div>
      </aside>

      <main className="app-main relative z-10">
        <Outlet />
      </main>

      {/* ===== Phone: bottom tab bar ===== */}
      <nav className="app-bottom" aria-label={t("Menú")}>
        <NavLink to="/dashboard" className={({ isActive }) => (isActive ? "active" : "")}>
          <LayoutDashboard size={21} />{t("Inicio")}
        </NavLink>
        <NavLink to="/trades" className={({ isActive }) => (isActive ? "active" : "")}>
          <List size={21} />{t("Trades")}
        </NavLink>
        <NavLink to="/new-trade" aria-label={t("Nuevo trade")}>
          <span className="plus"><Plus size={22} strokeWidth={2.6} /></span>
        </NavLink>
        <NavLink to="/emotional-analysis" className={({ isActive }) => (isActive ? "active" : "")}>
          <HeartPulse size={21} />{t("Emocional")}
        </NavLink>
        <button type="button" onClick={() => setMoreOpen(true)} aria-expanded={moreOpen}>
          <MoreHorizontal size={21} />{t("Más")}
        </button>
      </nav>

      {moreOpen && (
        <>
          <div className="app-sheet-back" onClick={() => setMoreOpen(false)} />
          <div className="app-sheet" role="dialog" aria-label={t("Menú")}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <strong style={{ fontSize: 16 }}>{t("Menú")}</strong>
              <button type="button" className="app-btn app-btn-icon" onClick={() => setMoreOpen(false)} aria-label={t("Cerrar")}>
                <X size={18} />
              </button>
            </div>
            <NavList onPick={() => setMoreOpen(false)} />
            {userTools}
            {user?.email && <div className="app-small">{user.email}</div>}
          </div>
        </>
      )}
    </div>
  );
}
