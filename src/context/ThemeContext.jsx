/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useState } from "react";
import { Moon, Sun } from "lucide-react";

/**
 * Theme (dark / light) for the whole site.
 *
 * The theme is applied as `data-theme` (and Bootstrap's `data-bs-theme`) on <html>.
 * The light theme remaps Tailwind's zinc palette and a few accent shades in
 * index.css, so components keep using the same classes in both themes.
 * index.html applies the stored theme before React loads, so there is no flash.
 */
const STORAGE_KEY = "theme";

function readStoredTheme() {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === "light" || v === "dark") return v;
  } catch {
    /* storage unavailable */
  }
  return "dark";
}

export function applyTheme(theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.bsTheme = theme;
}

const ThemeContext = createContext({ theme: "dark", setTheme: () => {}, toggle: () => {} });

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    const th = readStoredTheme();
    applyTheme(th);
    return th;
  });

  const setTheme = useCallback((th) => {
    setThemeState(th);
    applyTheme(th);
    try {
      localStorage.setItem(STORAGE_KEY, th);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const toggle = useCallback(
    () => setTheme(theme === "dark" ? "light" : "dark"),
    [theme, setTheme],
  );

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

/** Small button for the navbar that switches between dark and light. */
export function ThemeSwitcher({ t = (s) => s }) {
  const { theme, toggle } = useTheme();
  const isDark = theme === "dark";
  const label = isDark ? t("Tema claro") : t("Tema oscuro");
  return (
    <button
      type="button"
      onClick={toggle}
      title={label}
      aria-label={label}
      className="btn btn-sm border border-zinc-700 text-zinc-300 hover:text-white d-inline-flex align-items-center gap-2 text-nowrap"
    >
      {isDark ? <Sun size={14} /> : <Moon size={14} />}
      <span className="d-xxl-none">{label}</span>
    </button>
  );
}
