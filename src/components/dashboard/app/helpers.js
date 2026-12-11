import { useLanguage } from "../../../context/LanguageContext";

export function useMoney() {
  const { locale } = useLanguage();
  return (v, { sign = true, decimals = 0 } = {}) => {
    if (v === null || v === undefined || isNaN(v)) return "—";
    const abs = Math.abs(v).toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    if (v < 0) return `−$${abs}`;
    return `${sign && v > 0 ? "+" : ""}$${abs}`;
  };
}

export const toneClass = (v) => (v > 0 ? "app-win" : v < 0 ? "app-loss" : "");


export const MARKETS = [
  { name: "Nueva York", tz: "America/New_York", open: "09:30", close: "16:00" },
  { name: "Londres", tz: "Europe/London", open: "08:00", close: "16:30" },
  { name: "Tokio", tz: "Asia/Tokyo", open: "09:00", close: "15:00" },
  { name: "Sídney", tz: "Australia/Sydney", open: "10:00", close: "16:00" },
];

function wallClock(tz, date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(date).map((x) => [x.type, x.value]),
  );
  return { mins: Number(p.hour) * 60 + Number(p.minute), weekday: p.weekday };
}
const toMin = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
export const dur = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);

export function marketStatus(m, now) {
  const { mins, weekday } = wallClock(m.tz, now);
  const o = toMin(m.open);
  const c = toMin(m.close);
  const weekend = weekday === "Sat" || weekday === "Sun";
  if (!weekend && mins >= o && mins < c) return { open: true, left: c - mins };
  if (weekend || (weekday === "Fri" && mins >= c)) return { open: false, weekend: true };
  return { open: false, inMins: mins < o ? o - mins : 24 * 60 - mins + o };
}


/** "abre en 2h 19m" for New York, for the greeting line. */
export function nyStatusText(t, now = new Date()) {
  const st = marketStatus(MARKETS[0], now);
  if (st.open) return t("NY abierto · quedan {d}", { d: dur(st.left) });
  if (st.weekend) return t("NY cerrado · fin de semana");
  return t("NY abre en {d}", { d: dur(st.inMins) });
}

