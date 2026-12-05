import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useMemo } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { useAccount } from "../../context/AccountContext";

/**
 * Equity Curve Chart.
 * Visualizes the cumulative portfolio growth over time based on trade results.
 * 
 * Logic:
 * - Sorts trades by entry date.
 * - Accumulates P/L (in account currency) and expresses it as % of the
 *   account's initial balance. Without an initial balance it plots P/L in $.
 */
export default function EquityCurve({ trades }) {
  const { t } = useLanguage();
  const { activeAccount } = useAccount();
  const balance = Number(activeAccount?.initialBalance) || 0;
  const asPercent = balance > 0;

  const data = useMemo(() => {
    if (!Array.isArray(trades) || trades.length === 0) return [];

    // ordenar por fecha de entrada
    const sorted = [...trades]
      .filter((t) => t.profit_loss !== null && t.profit_loss !== undefined && !isNaN(Number(t.profit_loss)))
      .sort((a, b) => new Date(a.entry_date) - new Date(b.entry_date));

    let cum = 0;
    return sorted.map((t, i) => {
      cum += Number(t.profit_loss);
      return {
        index: i + 1,
        equity: Number((asPercent ? (cum / balance) * 100 : cum).toFixed(2)),
      };
    });
  }, [trades, asPercent, balance]);

  const unit = (v) => (asPercent ? `${v}%` : `$${v}`);

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
      <div className="text-sm text-zinc-400 mb-2">{asPercent ? t("Equity Curve (%)") : t("Equity Curve ($)")}</div>

      {data.length === 0 ? (
        <div className="text-zinc-500 text-sm">{t("No equity data")}</div>
      ) : (
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={data}>
            <XAxis dataKey="index" tick={{ fill: "#a1a1aa", fontSize: 12 }} />
            <YAxis
              tick={{ fill: "#a1a1aa", fontSize: 12 }}
              domain={["auto", "auto"]}
            />
            <Tooltip
              contentStyle={{
                background: "#18181b",
                border: "1px solid #27272a",
              }}
              labelFormatter={(v) => `${t("Trade")} ${v}`}
              formatter={(v) => [unit(v), t("Equity")]}
            />
            <Line
              type="monotone"
              dataKey="equity"
              stroke="#6366f1"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
