import { statsR, biasAlignment, rMultiple } from "./model";
import { evaluateRules, isFilled } from "./livermore";

/** Trades with a numeric P/L. */
export function closedTrades(trades) {
  return trades.filter(
    (tr) => tr.profit_loss !== null && tr.profit_loss !== undefined && tr.profit_loss !== "" && !isNaN(Number(tr.profit_loss)),
  );
}

/** Same day key the calendar and the day drawer use. */
export function dayKey(date) {
  return new Date(date).toISOString().slice(0, 10);
}

/** Headline numbers for the stat cards. */
export function summaryStats(trades, initialBalance) {
  const closed = closedTrades(trades);
  const pls = closed.map((tr) => Number(tr.profit_loss));
  const wins = pls.filter((v) => v > 0);
  const losses = pls.filter((v) => v < 0);
  const pl = pls.reduce((a, b) => a + b, 0);
  const grossWin = wins.reduce((a, b) => a + b, 0);
  const grossLoss = losses.reduce((a, b) => a + b, 0);
  const r = statsR(trades);
  const balance = Number(initialBalance) || 0;
  const avgWin = wins.length ? grossWin / wins.length : null;
  const avgLoss = losses.length ? grossLoss / losses.length : null;
  return {
    n: trades.length,
    closed: closed.length,
    pl,
    ret: balance > 0 ? (pl / balance) * 100 : null,
    wins: wins.length,
    losses: losses.length,
    winRate: closed.length ? wins.length / closed.length : null,
    grossWin,
    grossLoss,
    profitFactor: grossLoss < 0 ? grossWin / Math.abs(grossLoss) : null,
    avgWin,
    avgLoss,
    payoff: avgWin !== null && avgLoss !== null ? avgWin / Math.abs(avgLoss) : null,
    expectancy: r.expectancy,
    totalR: r.totalR,
    rCount: r.n,
  };
}

/** Running P/L after each closed trade, oldest first. */
export function cumulativeSeries(trades) {
  const closed = closedTrades(trades)
    .filter((tr) => tr.entry_date)
    .sort((a, b) => new Date(a.entry_date) - new Date(b.entry_date));
  let acc = 0;
  return closed.map((tr, i) => {
    acc += Number(tr.profit_loss);
    return { i: i + 1, date: tr.entry_date, value: Math.round(acc * 100) / 100 };
  });
}

/** Discipline: how complete the protocol is and how often the plan was respected. */
export function disciplineStats(trades) {
  const n = trades.length;
  if (!n) return null;
  let pre = 0;
  let post = 0;
  trades.forEach((tr) => {
    const rules = evaluateRules(tr);
    pre += rules.filter((r) => r.group === "pre" && r.ok).length;
    post += rules.filter((r) => r.group === "post" && r.ok).length;
  });
  const preAvg = pre / n;
  const postAvg = post / n;
  const withStop = trades.filter((tr) => isFilled(tr.stop_loss)).length;
  const biased = trades.map(biasAlignment).filter((b) => b === "with" || b === "against");
  const withBias = biased.filter((b) => b === "with").length;
  const reviewed = trades.filter((tr) => typeof tr.review?.followedPlan === "boolean");
  const followed = reviewed.filter((tr) => tr.review.followedPlan).length;
  return {
    score: Math.round(((preAvg + postAvg) / 16) * 100),
    preAvg,
    postAvg,
    withStop,
    n,
    withBias,
    biasN: biased.length,
    followed,
    reviewedN: reviewed.length,
  };
}

/** P/L, trade count and win rate per session (uses `_session` from withSession). */
export function sessionStats(trades) {
  const keys = ["NY", "London", "Asia", "Europe", "Other"];
  return keys.map((key) => {
    const list = closedTrades(trades.filter((tr) => tr._session === key));
    const pl = list.reduce((a, tr) => a + Number(tr.profit_loss), 0);
    const wins = list.filter((tr) => Number(tr.profit_loss) > 0).length;
    return { key, n: list.length, pl, winRate: list.length ? wins / list.length : null };
  });
}

/** Per-day totals for the P/L calendar. */
export function dailyTotals(trades) {
  const map = {};
  closedTrades(trades).forEach((tr) => {
    if (!tr.entry_date) return;
    const k = dayKey(tr.entry_date);
    if (!map[k]) map[k] = { pl: 0, n: 0 };
    map[k].pl += Number(tr.profit_loss);
    map[k].n += 1;
  });
  return map;
}

export { rMultiple };
