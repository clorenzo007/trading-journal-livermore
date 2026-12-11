// Define sessions by base TZ and hours (local to that TZ).
// Order matters when sessions overlap: the first match wins.
// NY goes first so the London/NY overlap (09:30–11:30 NY) counts as NY.
export const SESSIONS = [
  { key: "NY", tz: "America/New_York", open: "09:30", close: "16:00" },
  { key: "London", tz: "Europe/London", open: "08:00", close: "16:30" },
  { key: "Europe", tz: "Europe/Berlin", open: "09:00", close: "17:30" },
  { key: "Asia", tz: "Asia/Tokyo", open: "09:00", close: "15:00" },
];

function toMinutes(time) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

// Wall-clock minutes since midnight of an instant, as seen in a given TZ.
function minutesInTZ(date, tz) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const h = Number(parts.find((p) => p.type === "hour").value);
  const m = Number(parts.find((p) => p.type === "minute").value);
  return h * 60 + m;
}

// Entry dates are typed in New York time (the market's clock) and stored
// without a time zone, e.g. "2024-03-28T09:45". Such a value is read as New
// York wall-clock time, not as the browser's local time.
const NAIVE_DATETIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;

function offsetMinutes(tz, date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(date).map((x) => [x.type, x.value]),
  );
  return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - date.getTime()) / 60000;
}

/** The real instant of a trade's entry (naive values are New York time). */
export function entryInstant(entryDate) {
  if (entryDate instanceof Date) return entryDate;
  const m = typeof entryDate === "string" ? entryDate.trim().match(NAIVE_DATETIME) : null;
  if (!m) return new Date(entryDate);
  const naive = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
  const first = naive - offsetMinutes("America/New_York", new Date(naive)) * 60000;
  return new Date(naive - offsetMinutes("America/New_York", new Date(first)) * 60000);
}

export function getSessionByEntryDate(entryDate) {
  if (!entryDate) return null;
  const date = entryInstant(entryDate);
  if (Number.isNaN(date.getTime())) return null;

  for (const s of SESSIONS) {
    const now = minutesInTZ(date, s.tz);
    const open = toMinutes(s.open);
    const close = toMinutes(s.close);
    const inside =
      close > open
        ? now >= open && now < close
        : now >= open || now < close; // overnight session
    if (inside) return s.key;
  }
  return "Other";
}

export function withSession(trades) {
  if (!Array.isArray(trades)) return [];

  return trades.map((t) => {
    const session = getSessionByEntryDate(t.entry_date);

    return {
      ...t,
      _session: session,
    };
  });
}
