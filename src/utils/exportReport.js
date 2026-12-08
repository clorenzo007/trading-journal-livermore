/**
 * Trade report export: filters, summary metrics and file builders
 * (Excel .xlsx, PDF and Word .docx).
 *
 * The PDF and Word libraries are imported on demand so they only load
 * when someone actually exports in that format.
 */
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { rMultiple, biasAlignment } from "./model";
import { translate as t, getLocale } from "../context/LanguageContext";

// ==========================
// FILTERS
// ==========================

export const EMPTY_FILTERS = {
  from: "", // "YYYY-MM-DD" (entry date, inclusive)
  to: "", // "YYYY-MM-DD" (entry date, inclusive)
  strategies: [], // [] = all
  patterns: [],
  symbols: [],
  stages: [],
  directions: [],
  outcomes: [],
  closeTypes: [],
  bias: "", // "" | "with" | "against" | "neutral"
  reviewed: "", // "" | "yes" | "no"
};

/** Distinct, sorted values of a field, used to fill the filter options. */
export function distinctValues(trades, field) {
  const set = new Set();
  trades.forEach((tr) => {
    const v = tr?.[field];
    if (v !== undefined && v !== null && v !== "") set.add(String(v));
  });
  return [...set].sort((a, b) => a.localeCompare(b));
}

const inList = (list, value) => !list?.length || list.includes(String(value ?? ""));

export function filterTrades(trades, f = EMPTY_FILTERS) {
  return trades.filter((tr) => {
    const day = (tr.entry_date || "").slice(0, 10);
    if (f.from && (!day || day < f.from)) return false;
    if (f.to && (!day || day > f.to)) return false;
    if (!inList(f.strategies, tr.strategy_type)) return false;
    if (!inList(f.patterns, tr.pattern)) return false;
    if (!inList(f.symbols, tr.symbol)) return false;
    if (!inList(f.stages, tr.stage)) return false;
    if (!inList(f.directions, tr.direction || "Long")) return false;
    if (!inList(f.outcomes, tr.outcome)) return false;
    if (!inList(f.closeTypes, tr.close_type)) return false;
    if (f.bias && biasAlignment(tr) !== f.bias) return false;
    if (f.reviewed === "yes" && typeof tr?.review?.followedPlan !== "boolean") return false;
    if (f.reviewed === "no" && typeof tr?.review?.followedPlan === "boolean") return false;
    return true;
  });
}

// ==========================
// DATE PRESETS
// ==========================

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Date range presets. Backtests live in the past, so presets are relative to
 * the most recent trade in the account (`anchor`), not to today.
 */
export function presetRange(key, anchor = new Date()) {
  const end = new Date(anchor);
  const start = new Date(anchor);
  switch (key) {
    case "week": {
      const dow = (end.getDay() + 6) % 7; // Monday = 0
      start.setDate(end.getDate() - dow);
      return { from: iso(start), to: iso(end) };
    }
    case "month":
      start.setDate(1);
      return { from: iso(start), to: iso(end) };
    case "30d":
      start.setDate(end.getDate() - 29);
      return { from: iso(start), to: iso(end) };
    case "quarter":
      start.setMonth(Math.floor(end.getMonth() / 3) * 3, 1);
      return { from: iso(start), to: iso(end) };
    case "year":
      start.setMonth(0, 1);
      return { from: iso(start), to: iso(end) };
    default:
      return { from: "", to: "" };
  }
}

/** Latest entry date among the trades, as a Date (or today when there are none). */
export function latestTradeDate(trades) {
  const days = trades.map((tr) => (tr.entry_date || "").slice(0, 10)).filter(Boolean).sort();
  if (!days.length) return new Date();
  const [y, m, d] = days[days.length - 1].split("-").map(Number);
  return new Date(y, m - 1, d);
}

// ==========================
// METRICS
// ==========================

const num = (v) => (v === "" || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));

/** Summary metrics for the exported trades (P/L in account currency, R from prices). */
export function computeSummary(trades) {
  const sorted = [...trades].sort((a, b) => (a.entry_date || "").localeCompare(b.entry_date || ""));
  const pls = sorted.map((tr) => num(tr.profit_loss) ?? 0);
  const rs = sorted.map(rMultiple).filter((r) => r !== null);

  const wins = sorted.filter((tr) => tr.outcome === "Win").length;
  const losses = sorted.filter((tr) => tr.outcome === "Loss").length;
  const be = sorted.filter((tr) => tr.outcome === "Break-even").length;
  const decided = wins + losses;

  const totalPL = pls.reduce((s, v) => s + v, 0);
  const grossWin = pls.filter((v) => v > 0).reduce((s, v) => s + v, 0);
  const grossLoss = Math.abs(pls.filter((v) => v < 0).reduce((s, v) => s + v, 0));
  const totalR = rs.reduce((s, v) => s + v, 0);

  // Max drawdown in R (peak to trough of the cumulative R curve)
  let peak = 0;
  let cum = 0;
  let maxDD = 0;
  rs.forEach((r) => {
    cum += r;
    peak = Math.max(peak, cum);
    maxDD = Math.max(maxDD, peak - cum);
  });

  // Longest losing streak (by outcome)
  let streak = 0;
  let maxStreak = 0;
  sorted.forEach((tr) => {
    if (tr.outcome === "Loss") {
      streak += 1;
      maxStreak = Math.max(maxStreak, streak);
    } else if (tr.outcome) {
      streak = 0;
    }
  });

  const first = sorted[0]?.entry_date?.slice(0, 10) || "";
  const last = sorted[sorted.length - 1]?.entry_date?.slice(0, 10) || "";

  return {
    count: sorted.length,
    wins,
    losses,
    be,
    winRate: decided ? wins / decided : null,
    totalPL,
    profitFactor: grossLoss ? grossWin / grossLoss : null,
    avgPL: sorted.length ? totalPL / sorted.length : null,
    best: pls.length ? Math.max(...pls) : null,
    worst: pls.length ? Math.min(...pls) : null,
    rCount: rs.length,
    totalR,
    avgR: rs.length ? totalR / rs.length : null,
    maxDrawdownR: rs.length ? maxDD : null,
    longestLosingStreak: maxStreak,
    first,
    last,
  };
}

// ==========================
// ROWS
// ==========================

const fmtR = (r) => (r === null ? "" : Math.round(r * 100) / 100);

/** Column definitions. `detail` columns only go out when notes are included. */
function columns(includeNotes) {
  const base = [
    { key: "entry_date", label: t("Fecha de entrada"), get: (tr) => (tr.entry_date || "").replace("T", " ") },
    { key: "symbol", label: t("Símbolo"), get: (tr) => tr.symbol || "" },
    { key: "strategy", label: t("Estrategia"), get: (tr) => tr.strategy_type || "" },
    { key: "pattern", label: t("Patrón"), get: (tr) => tr.pattern || "" },
    { key: "stage", label: t("Etapa"), get: (tr) => (tr.stage ? t(tr.stage) : "") },
    { key: "direction", label: t("Dirección"), get: (tr) => t(tr.direction || "Long") },
    { key: "entry_price", label: t("Entrada"), get: (tr) => num(tr.entry_price) ?? "" },
    { key: "stop_loss", label: "SL", get: (tr) => num(tr.stop_loss) ?? "" },
    { key: "take_profit", label: "TP", get: (tr) => num(tr.take_profit) ?? "" },
    { key: "exit_price", label: t("Salida"), get: (tr) => num(tr.exit_price) ?? "" },
    { key: "exit_date", label: t("Fecha de salida"), get: (tr) => (tr.exit_date || "").replace("T", " ") },
    { key: "size", label: t("Tamaño"), get: (tr) => num(tr.position_size) ?? "" },
    { key: "risk", label: t("Riesgo %"), get: (tr) => num(tr.risk_percent) ?? "" },
    { key: "pl", label: "P/L", get: (tr) => num(tr.profit_loss) ?? "" },
    { key: "r", label: "R", get: (tr) => fmtR(rMultiple(tr)) },
    { key: "outcome", label: t("Resultado"), get: (tr) => (tr.outcome ? t(tr.outcome) : "") },
    { key: "close_type", label: t("Tipo de cierre"), get: (tr) => (tr.close_type ? t(tr.close_type) : "") },
  ];
  if (!includeNotes) return base;
  return [
    ...base,
    { key: "bias", label: t("Sesgo"), get: (tr) => (tr.daily_bias ? t(tr.daily_bias) : ""), detail: true },
    { key: "reason_entry", label: t("Motivo de entrada"), get: (tr) => tr.reason_for_entry || "", detail: true },
    { key: "reason_exit", label: t("Motivo de salida"), get: (tr) => tr.reason_for_exit || "", detail: true },
    { key: "notes", label: t("Notas de revisión"), get: (tr) => tr.review_notes || "", detail: true },
    { key: "lesson", label: t("Lección"), get: (tr) => tr?.review?.lesson || "", detail: true },
    {
      key: "followed",
      label: t("¿Seguiste el plan?"),
      get: (tr) =>
        typeof tr?.review?.followedPlan === "boolean" ? (tr.review.followedPlan ? t("Sí") : t("No")) : "",
      detail: true,
    },
  ];
}

function sortedForReport(trades) {
  return [...trades].sort((a, b) => (a.entry_date || "").localeCompare(b.entry_date || ""));
}

// ==========================
// TEXT HELPERS
// ==========================

function money(v) {
  if (v === null || v === undefined) return "—";
  const s = Math.abs(v).toLocaleString(getLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${v < 0 ? "-" : ""}$${s}`;
}
const pct = (v) => (v === null ? "—" : `${Math.round(v * 1000) / 10}%`);
const rTxt = (v) => (v === null || v === undefined ? "—" : `${v >= 0 ? "+" : ""}${(Math.round(v * 100) / 100).toFixed(2)}R`);
const dec = (v) => (v === null ? "—" : (Math.round(v * 100) / 100).toFixed(2));

/** Summary as label/value pairs, shared by every format. */
function summaryRows(s) {
  return [
    [t("Trades"), String(s.count)],
    [t("Ganados / perdidos / BE"), `${s.wins} / ${s.losses} / ${s.be}`],
    [t("Winrate (sin BE)"), pct(s.winRate)],
    [t("P/L total"), money(s.totalPL)],
    [t("P/L promedio"), money(s.avgPL)],
    [t("Profit factor"), dec(s.profitFactor)],
    [t("Mejor trade"), money(s.best)],
    [t("Peor trade"), money(s.worst)],
    [t("R total"), s.rCount ? rTxt(s.totalR) : "—"],
    [t("Expectativa (R promedio)"), rTxt(s.avgR)],
    [t("Drawdown máximo"), s.maxDrawdownR === null ? "—" : `${dec(s.maxDrawdownR)}R`],
    [t("Racha perdedora más larga"), String(s.longestLosingStreak)],
  ];
}

/** Human-readable description of the active filters, for the report header. */
export function describeFilters(f) {
  const parts = [];
  if (f.from || f.to) parts.push(`${t("Fechas")}: ${f.from || t("inicio")} ${t("a")} ${f.to || t("hoy")}`);
  const list = (label, arr, tr = (x) => x) => arr?.length && parts.push(`${label}: ${arr.map(tr).join(", ")}`);
  list(t("Estrategia"), f.strategies);
  list(t("Patrón"), f.patterns);
  list(t("Símbolo"), f.symbols);
  list(t("Etapa"), f.stages, (x) => t(x));
  list(t("Dirección"), f.directions, (x) => t(x));
  list(t("Resultado"), f.outcomes, (x) => t(x));
  list(t("Tipo de cierre"), f.closeTypes, (x) => t(x));
  if (f.bias) parts.push(`${t("Sesgo")}: ${t({ with: "A favor", against: "En contra", neutral: "Neutral" }[f.bias])}`);
  if (f.reviewed) parts.push(`${t("Revisión")}: ${f.reviewed === "yes" ? t("Revisados") : t("Sin revisar")}`);
  return parts.length ? parts.join(" · ") : t("Sin filtros (todos los trades)");
}

function fileBase(accountName, s) {
  const clean = (x) => String(x || "").replace(/[^\p{L}\p{N} _.-]/gu, "").trim();
  const range = s.first ? (s.first === s.last ? s.first : `${s.first} a ${s.last}`) : "";
  return [clean(accountName) || "Trading journal", range].filter(Boolean).join(" ");
}

// ==========================
// EXCEL
// ==========================

function exportExcel(trades, { accountName, filters, includeNotes }) {
  const s = computeSummary(trades);
  const cols = columns(includeNotes);
  const rows = sortedForReport(trades).map((tr) => Object.fromEntries(cols.map((c) => [c.label, c.get(tr)])));

  const wb = XLSX.utils.book_new();

  const ws = XLSX.utils.json_to_sheet(rows, { header: cols.map((c) => c.label) });
  ws["!cols"] = cols.map((c) => ({ wch: c.detail ? 50 : Math.max(10, c.label.length + 2) }));
  ws["!autofilter"] = { ref: ws["!ref"] };
  XLSX.utils.book_append_sheet(wb, ws, t("Trades"));

  const summaryAoa = [
    [t("Reporte de trades"), accountName || ""],
    [t("Filtros"), describeFilters(filters)],
    [t("Generado"), new Date().toLocaleString(getLocale())],
    [],
    ...summaryRows(s),
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(summaryAoa);
  ws2["!cols"] = [{ wch: 28 }, { wch: 60 }];
  XLSX.utils.book_append_sheet(wb, ws2, t("Resumen"));

  const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  saveAs(
    new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    `${fileBase(accountName, s)}.xlsx`,
  );
}

// ==========================
// PDF
// ==========================

async function exportPdf(trades, { accountName, filters, includeNotes }) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const s = computeSummary(trades);
  const cols = columns(false); // the table keeps the short columns; notes go below
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const margin = 36;

  doc.setFontSize(16);
  doc.text(`${t("Reporte de trades")}${accountName ? ` · ${accountName}` : ""}`, margin, 44);
  doc.setFontSize(9);
  doc.setTextColor(90);
  doc.text(doc.splitTextToSize(describeFilters(filters), 770), margin, 62);
  doc.text(`${t("Generado")}: ${new Date().toLocaleString(getLocale())}`, margin, 76);
  doc.setTextColor(0);

  autoTable(doc, {
    startY: 88,
    margin: { left: margin, right: margin },
    head: [[t("Resumen"), ""]],
    body: summaryRows(s),
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [79, 70, 229] },
    tableWidth: 320,
  });

  const sorted = sortedForReport(trades);
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 16,
    margin: { left: margin, right: margin },
    head: [cols.map((c) => c.label)],
    body: sorted.map((tr) => cols.map((c) => String(c.get(tr) ?? ""))),
    theme: "striped",
    styles: { fontSize: 7, cellPadding: 2, overflow: "linebreak" },
    headStyles: { fillColor: [39, 39, 42], fontSize: 7 },
    didParseCell: (data) => {
      // Color P/L and R by sign
      if (data.section !== "body") return;
      const key = cols[data.column.index]?.key;
      if (key === "pl" || key === "r") {
        const v = Number(data.cell.raw);
        if (v > 0) data.cell.styles.textColor = [5, 150, 105];
        if (v < 0) data.cell.styles.textColor = [225, 29, 72];
      }
    },
  });

  if (includeNotes) {
    const detail = columns(true).filter((c) => c.detail);
    const body = [];
    sorted.forEach((tr) => {
      const lines = detail.map((c) => [c.label, String(c.get(tr) || "")]).filter(([, v]) => v);
      if (!lines.length) return;
      body.push([
        {
          content: `${(tr.entry_date || "").replace("T", " ")} · ${tr.symbol || ""} · ${t(tr.direction || "Long")} · ${rTxt(rMultiple(tr))}`,
          colSpan: 2,
          styles: { fontStyle: "bold", fillColor: [244, 244, 245] },
        },
      ]);
      lines.forEach((l) => body.push(l));
    });
    if (body.length) {
      doc.addPage();
      doc.setFontSize(13);
      doc.text(t("Notas por trade"), margin, 44);
      autoTable(doc, {
        startY: 56,
        margin: { left: margin, right: margin },
        body,
        theme: "plain",
        styles: { fontSize: 8, cellPadding: 3, overflow: "linebreak" },
        columnStyles: { 0: { cellWidth: 130, fontStyle: "bold", textColor: [90, 90, 90] } },
      });
    }
  }

  // Page numbers
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(`${i} / ${pages}`, doc.internal.pageSize.getWidth() - margin, doc.internal.pageSize.getHeight() - 18, {
      align: "right",
    });
  }

  doc.save(`${fileBase(accountName, s)}.pdf`);
}

// ==========================
// WORD (.docx)
// ==========================

async function exportWord(trades, { accountName, filters, includeNotes }) {
  const d = await import("docx");
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, HeadingLevel, PageOrientation } = d;
  const s = computeSummary(trades);
  const cols = columns(false);
  const sorted = sortedForReport(trades);

  const cell = (text, opts = {}) =>
    new TableCell({
      children: [new Paragraph({ children: [new TextRun({ text: String(text ?? ""), size: 16, ...opts })] })],
    });

  const summaryTable = new Table({
    width: { size: 50, type: WidthType.PERCENTAGE },
    rows: summaryRows(s).map(([k, v]) => new TableRow({ children: [cell(k, { bold: true }), cell(v)] })),
  });

  const tradesTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: cols.map((c) => cell(c.label, { bold: true })) }),
      ...sorted.map(
        (tr) =>
          new TableRow({
            children: cols.map((c) => {
              const v = c.get(tr);
              const color = (c.key === "pl" || c.key === "r") && Number(v) ? (Number(v) > 0 ? "059669" : "E11D48") : undefined;
              return cell(v, color ? { color } : {});
            }),
          }),
      ),
    ],
  });

  const children = [
    new Paragraph({ heading: HeadingLevel.HEADING_1, text: `${t("Reporte de trades")}${accountName ? ` · ${accountName}` : ""}` }),
    new Paragraph({ children: [new TextRun({ text: describeFilters(filters), size: 18, color: "555555" })] }),
    new Paragraph({
      children: [new TextRun({ text: `${t("Generado")}: ${new Date().toLocaleString(getLocale())}`, size: 18, color: "555555" })],
    }),
    new Paragraph({ heading: HeadingLevel.HEADING_2, text: t("Resumen") }),
    summaryTable,
    new Paragraph({ heading: HeadingLevel.HEADING_2, text: t("Trades") }),
    tradesTable,
  ];

  if (includeNotes) {
    const detail = columns(true).filter((c) => c.detail);
    const blocks = [];
    sorted.forEach((tr) => {
      const lines = detail.map((c) => [c.label, String(c.get(tr) || "")]).filter(([, v]) => v);
      if (!lines.length) return;
      blocks.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          text: `${(tr.entry_date || "").replace("T", " ")} · ${tr.symbol || ""} · ${t(tr.direction || "Long")} · ${rTxt(rMultiple(tr))}`,
        }),
      );
      lines.forEach(([label, value]) => {
        blocks.push(new Paragraph({ children: [new TextRun({ text: `${label}: `, bold: true, size: 18 })] }));
        // Keep the line breaks of multi-line notes
        value.split("\n").forEach((ln) => blocks.push(new Paragraph({ children: [new TextRun({ text: ln, size: 18 })] })));
      });
    });
    if (blocks.length) {
      children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, text: t("Notas por trade") }), ...blocks);
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: { page: { size: { orientation: PageOrientation.LANDSCAPE } } },
        children,
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  saveAs(blob, `${fileBase(accountName, s)}.docx`);
}

// ==========================
// ENTRY POINT
// ==========================

/**
 * Export the given (already filtered) trades.
 * @param {"xlsx"|"pdf"|"docx"} format
 * @param {{accountName?: string, filters?: object, includeNotes?: boolean}} opts
 */
export async function exportTradesReport(trades, format, opts = {}) {
  const o = { accountName: "", filters: EMPTY_FILTERS, includeNotes: false, ...opts };
  if (!trades?.length) return;
  if (format === "pdf") return exportPdf(trades, o);
  if (format === "docx") return exportWord(trades, o);
  return exportExcel(trades, o);
}
