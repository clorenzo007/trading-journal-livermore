import { rMultiple, biasAlignment, EXECUTION_MISTAKES } from "./model";
import { isFilled } from "./livermore";

/**
 * Emotional analysis of a trader's journal.
 *
 * Emotions are free text (presets in Spanish or English, or typed by hand), so
 * each one is mapped to a family by keyword. Order matters: more specific
 * families ("sobreconfiado") come before broader ones ("confiado").
 *
 * valence: "good" (regulated state), "bad" (state that tends to distort
 * decisions), "neutral".
 */
export const EMOTION_FAMILIES = [
  { key: "revenge", label: "Revancha", valence: "bad", match: ["revenge", "revancha", "venganza", "recuperar"] },
  { key: "overconfident", label: "Sobreconfianza", valence: "bad", match: ["overconf", "sobreconf", "euforia", "euphor", "eufori", "eufóri", "greed", "codicia", "invencible"] },
  { key: "fear", label: "Miedo", valence: "bad", match: ["fear", "miedo", "temor", "asustad", "panic", "pánico", "panico"] },
  { key: "anxious", label: "Ansiedad", valence: "bad", match: ["anxi", "ansi", "nervio", "stress", "estrés", "estres", "tens"] },
  { key: "impatient", label: "Impaciencia", valence: "bad", match: ["impaci", "impatien", "fomo", "apurad", "ansias"] },
  { key: "doubt", label: "Duda", valence: "bad", match: ["duda", "doubt", "insegur", "indecis", "confundid"] },
  { key: "tired", label: "Cansancio", valence: "bad", match: ["tired", "cansad", "fatig", "sueño", "agotad", "aburrid", "bored"] },
  { key: "frustrated", label: "Frustración", valence: "bad", match: ["frustr", "angry", "enojad", "bronca", "enfad", "irrit", "descontent", "disappoint", "decepcion", "decepción"] },
  { key: "calm", label: "Calma", valence: "good", match: ["calm", "tranquil", "seren", "relaj", "paz"] },
  { key: "focused", label: "Concentración", valence: "good", match: ["focus", "concentr", "enfoc", "atent", "presente"] },
  { key: "confident", label: "Confianza", valence: "good", match: ["confident", "confiad", "confianza", "segur", "decidid"] },
  { key: "satisfied", label: "Satisfacción", valence: "good", match: ["satisf", "relieved", "aliviad", "content", "orgull", "feliz", "happy"] },
  { key: "neutral", label: "Neutral", valence: "neutral", match: ["neutral", "normal", "indiferente"] },
];

/** Maps an emotion text to its family, or null when empty. */
export function classifyEmotion(text) {
  if (!isFilled(text)) return null;
  const s = String(text).trim().toLowerCase();
  const fam = EMOTION_FAMILIES.find((f) => f.match.some((m) => s.includes(m)));
  if (fam) return fam;
  const label = String(text).trim();
  return { key: `other:${s}`, label: label.charAt(0).toUpperCase() + label.slice(1), valence: "neutral", other: true };
}

/** Execution mistakes whose root is usually emotional, and the emotion behind them. */
export const EMOTIONAL_MISTAKES = {
  moved_sl: "fear",
  early_exit: "fear",
  oversized: "overconfident",
  early_entry: "impatient",
  no_confirmation: "impatient",
  against_bias: "overconfident",
};

const pl = (tr) => Number(tr.profit_loss);
const isClosed = (tr) => tr.profit_loss !== null && tr.profit_loss !== undefined && tr.profit_loss !== "" && !isNaN(Number(tr.profit_loss));

function groupStats(list) {
  const closed = list.filter(isClosed);
  const rs = list.map(rMultiple).filter((r) => r !== null);
  const total = closed.reduce((a, tr) => a + pl(tr), 0);
  const wins = closed.filter((tr) => pl(tr) > 0).length;
  const reviewed = list.filter((tr) => typeof tr.review?.followedPlan === "boolean");
  return {
    n: list.length,
    closed: closed.length,
    pl: total,
    avgPl: closed.length ? total / closed.length : null,
    winRate: closed.length ? wins / closed.length : null,
    avgR: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null,
    followedRate: reviewed.length ? reviewed.filter((tr) => tr.review.followedPlan).length / reviewed.length : null,
  };
}

function groupBy(trades, field) {
  const map = new Map();
  trades.forEach((tr) => {
    const fam = classifyEmotion(tr[field]);
    if (!fam) return;
    if (!map.has(fam.key)) map.set(fam.key, { ...fam, trades: [] });
    map.get(fam.key).trades.push(tr);
  });
  return [...map.values()]
    .map((g) => ({ key: g.key, label: g.label, valence: g.valence, other: g.other, ...groupStats(g.trades) }))
    .sort((a, b) => b.n - a.n);
}

const dayOf = (d) => new Date(d).toISOString().slice(0, 10);

/** Builds the whole emotional report. `t` translates the texts. */
export function analyzeEmotions(trades, t = (s, v) => (v ? s.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m) : s)) {
  const all = trades.filter((tr) => tr.entry_date).sort((a, b) => new Date(a.entry_date) - new Date(b.entry_date));
  const base = groupStats(all);
  const n = all.length;

  const coverage = {
    pre: n ? all.filter((tr) => isFilled(tr.emotional_state_pre)).length / n : 0,
    during: n ? all.filter((tr) => isFilled(tr.emotional_state_during)).length / n : 0,
    post: n ? all.filter((tr) => isFilled(tr.emotional_state_post)).length / n : 0,
    intensity: n ? all.filter((tr) => Number(tr.emotional_intensity) > 0).length / n : 0,
  };

  const byPre = groupBy(all, "emotional_state_pre");
  const byDuring = groupBy(all, "emotional_state_during");
  const byPost = groupBy(all, "emotional_state_post");

  const byIntensity = [1, 2, 3, 4, 5].map((lvl) => ({
    level: lvl,
    ...groupStats(all.filter((tr) => Number(tr.emotional_intensity) === lvl)),
  }));

  const preGood = all.filter((tr) => classifyEmotion(tr.emotional_state_pre)?.valence === "good");
  const preBad = all.filter((tr) => classifyEmotion(tr.emotional_state_pre)?.valence === "bad");
  const valence = { good: groupStats(preGood), bad: groupStats(preBad) };

  const reviewed = all.filter((tr) => typeof tr.review?.followedPlan === "boolean");
  const plan = {
    reviewed: reviewed.length,
    followed: reviewed.filter((tr) => tr.review.followedPlan).length,
    yes: groupStats(reviewed.filter((tr) => tr.review.followedPlan)),
    no: groupStats(reviewed.filter((tr) => !tr.review.followedPlan)),
  };

  const mistakes = EXECUTION_MISTAKES.map((m) => {
    const list = all.filter((tr) => (tr.review?.mistakes || []).includes(m.key));
    return { key: m.key, label: m.label, emotion: EMOTIONAL_MISTAKES[m.key] || null, ...groupStats(list) };
  }).filter((m) => m.n > 0);

  // After a loss: next trade of the same day
  const afterLoss = [];
  let quickReentries = 0;
  for (let i = 1; i < all.length; i++) {
    const prev = all[i - 1];
    const cur = all[i];
    if (!isClosed(prev) || pl(prev) >= 0) continue;
    if (dayOf(prev.entry_date) !== dayOf(cur.entry_date)) continue;
    afterLoss.push(cur);
    const ref = prev.exit_date || prev.entry_date;
    if ((new Date(cur.entry_date) - new Date(ref)) / 60000 < 30) quickReentries++;
  }
  const afterLossStats = { ...groupStats(afterLoss), quick: quickReentries };

  // After two wins in a row
  const afterStreak = [];
  for (let i = 2; i < all.length; i++) {
    if ([all[i - 1], all[i - 2]].every((tr) => isClosed(tr) && pl(tr) > 0)) afterStreak.push(all[i]);
  }
  const afterStreakStats = groupStats(afterStreak);

  // Busy days
  const perDay = {};
  all.forEach((tr) => {
    const k = dayOf(tr.entry_date);
    (perDay[k] = perDay[k] || []).push(tr);
  });
  const days = Object.values(perDay);
  const busyDays = days.filter((d) => d.length >= 3);
  const busy = { days: busyDays.length, totalDays: days.length, ...groupStats(busyDays.flat()) };

  // How the trader feels after losses (tilt risk)
  const lossPosts = all.filter((tr) => isClosed(tr) && pl(tr) < 0 && isFilled(tr.emotional_state_post));
  const tiltPosts = lossPosts.filter((tr) => ["frustrated", "revenge", "anxious"].includes(classifyEmotion(tr.emotional_state_post)?.key));

  const withBias = all.map(biasAlignment).filter((b) => b === "with" || b === "against");

  const lessons = [...all]
    .reverse()
    .filter((tr) => isFilled(tr.review_notes))
    .slice(0, 5)
    .map((tr) => ({ id: tr._id, date: tr.entry_date, symbol: tr.symbol, text: String(tr.review_notes).trim(), pl: isClosed(tr) ? pl(tr) : null }));

  // ---------- Emotional score (0–100) ----------
  // Per trade with a recorded emotion: 40% regulated state before entering,
  // 30% plan followed (unknown counts half), 30% no emotion-driven mistake.
  const scored = all.filter((tr) => isFilled(tr.emotional_state_pre));
  const score = scored.length
    ? Math.round(
        (scored.reduce((acc, tr) => {
          const v = classifyEmotion(tr.emotional_state_pre).valence;
          const s1 = v === "bad" ? 0 : 1;
          const fp = tr.review?.followedPlan;
          const s2 = fp === true ? 1 : fp === false ? 0 : 0.5;
          const s3 = (tr.review?.mistakes || []).some((m) => EMOTIONAL_MISTAKES[m]) ? 0 : 1;
          return acc + 0.4 * s1 + 0.3 * s2 + 0.3 * s3;
        }, 0) / scored.length) * 100,
      )
    : null;

  const emotionalCost = all
    .filter((tr) => isClosed(tr) && pl(tr) < 0)
    .filter((tr) => classifyEmotion(tr.emotional_state_pre)?.valence === "bad" || (tr.review?.mistakes || []).some((m) => EMOTIONAL_MISTAKES[m]))
    .reduce((a, tr) => a + pl(tr), 0);

  const data = {
    n, base, coverage, byPre, byDuring, byPost, byIntensity, valence, plan, mistakes,
    afterLoss: afterLossStats, afterStreak: afterStreakStats, busy,
    lossPosts: lossPosts.length, tiltPosts: tiltPosts.length,
    bias: { n: withBias.length, with: withBias.filter((b) => b === "with").length },
    lessons, score, emotionalCost,
  };
  return { ...data, strengths: buildStrengths(data, t), plan_actions: buildPlan(data, t) };
}

/* ====================================================================== */
/* What you do well                                                        */
/* ====================================================================== */
const pct = (v) => `${Math.round(v * 100)}%`;
const usd = (v) => `${v < 0 ? "−" : "+"}$${Math.abs(Math.round(v)).toLocaleString("es-AR")}`;
const MIN = 3;

function buildStrengths(d, t) {
  const out = [];
  const wr = d.base.winRate;

  const goodGroups = d.byPre.filter((g) => g.valence === "good" && g.closed >= MIN && g.pl > 0);
  if (goodGroups.length) {
    const best = [...goodGroups].sort((a, b) => b.pl - a.pl)[0];
    out.push({
      title: t("Rendís mejor cuando entrás con {e}", { e: t(best.label).toLowerCase() }),
      detail: t("En {n} trades con ese estado ganaste el {wr} y sumaste {pl}. Ese es tu estado de referencia: buscalo antes de cada entrada.", { n: best.closed, wr: pct(best.winRate), pl: usd(best.pl) }),
      metric: pct(best.winRate),
    });
  }

  if (d.plan.reviewed >= MIN && d.plan.followed / d.plan.reviewed >= 0.7) {
    out.push({
      title: t("Respetás tu plan"),
      detail: t("Seguiste el plan en {a} de {b} trades revisados. La consistencia es la base de todo lo demás.", { a: d.plan.followed, b: d.plan.reviewed }),
      metric: pct(d.plan.followed / d.plan.reviewed),
    });
  }

  if (d.plan.yes.closed >= 2 && d.plan.no.closed >= 1 && (d.plan.yes.avgPl ?? 0) > (d.plan.no.avgPl ?? 0)) {
    out.push({
      title: t("Tus números confirman que el plan funciona"),
      detail: t("Siguiendo el plan promediás {a} por trade; cuando no lo seguís, {b}.", { a: usd(d.plan.yes.avgPl), b: usd(d.plan.no.avgPl) }),
      metric: usd(d.plan.yes.avgPl),
    });
  }

  if (d.n >= MIN && d.coverage.pre >= 0.8) {
    out.push({
      title: t("Registrás tus emociones"),
      detail: t("Anotaste cómo te sentías antes de entrar en el {p} de los trades. Sin ese registro este análisis no sería posible.", { p: pct(d.coverage.pre) }),
      metric: pct(d.coverage.pre),
    });
  }

  const movedSl = d.mistakes.find((m) => m.key === "moved_sl");
  if (d.plan.reviewed >= 5 && !movedSl) {
    out.push({
      title: t("No movés el stop"),
      detail: t("En ninguno de los {n} trades revisados marcaste que moviste el SL. Aceptar la pérdida definida es una señal de madurez emocional.", { n: d.plan.reviewed }),
      metric: "0",
    });
  }

  if (d.afterLoss.n >= 2 && d.afterLoss.quick === 0) {
    out.push({
      title: t("Sabés frenar después de una pérdida"),
      detail: t("En {n} ocasiones volviste a operar el mismo día después de perder, y nunca en menos de 30 minutos.", { n: d.afterLoss.n }),
      metric: t("0 rápidas"),
    });
  }

  const low = d.byIntensity.filter((x) => x.level <= 2).reduce((acc, x) => acc.concat(x), []);
  const lowClosed = low.reduce((a, x) => a + x.closed, 0);
  const lowWins = low.reduce((a, x) => a + (x.winRate ?? 0) * x.closed, 0);
  if (lowClosed >= MIN && wr !== null && lowWins / lowClosed >= wr) {
    out.push({
      title: t("Con la emoción baja, decidís mejor"),
      detail: t("Cuando la intensidad emocional durante el trade fue 1 o 2, tu win rate fue {a} (contra {b} en general).", { a: pct(lowWins / lowClosed), b: pct(wr) }),
      metric: pct(lowWins / lowClosed),
    });
  }

  if (d.bias.n >= MIN && d.bias.with / d.bias.n >= 0.8) {
    out.push({
      title: t("Operás a favor del sesgo"),
      detail: t("{a} de {b} trades fueron a favor del sesgo diario: no te dejás llevar por el impulso de ir contra el mercado.", { a: d.bias.with, b: d.bias.n }),
      metric: pct(d.bias.with / d.bias.n),
    });
  }

  if (d.lossPosts >= MIN && d.tiltPosts === 0) {
    out.push({
      title: t("Procesás bien las pérdidas"),
      detail: t("Después de {n} pérdidas registradas no anotaste frustración, enojo ni ganas de revancha.", { n: d.lossPosts }),
      metric: "0",
    });
  }
  return out;
}

/* ====================================================================== */
/* Action plan                                                             */
/* ====================================================================== */
const PLAYBOOK = {
  fear: {
    rule: "Si sentís miedo antes o durante el trade, entonces reducí el tamaño a la mitad y no toques el stop: la pérdida ya está aceptada al entrar.",
    actions: [
      "Antes de entrar, escribí en una línea cuánto podés perder y aceptalo.",
      "Una vez colocado, el SL sólo se mueve a break even según una regla escrita (por ejemplo, al llegar a 1R).",
      "Si la intensidad emocional es 4 o 5, operá con la mitad del tamaño o pasá el trade.",
    ],
    goal: "Cero stops movidos en las próximas 2 semanas.",
  },
  anxious: {
    rule: "Si estás ansioso antes de entrar, entonces hacé una pausa de 2 minutos, respirá y releé el checklist completo antes de hacer clic.",
    actions: [
      "Tres respiraciones lentas (4 segundos inhalar, 6 exhalar) antes de cada entrada.",
      "Releé las confluencias del modelo en voz alta: si falta una, no hay trade.",
      "Definí la salida antes de entrar para no decidir bajo presión.",
    ],
    goal: "Bajar a la mitad los trades tomados con ansiedad.",
  },
  impatient: {
    rule: "Si sentís que se te escapa el movimiento, entonces esperá el cierre de la vela de confirmación: si se fue, no era tu trade.",
    actions: [
      "Poné alertas en tus niveles en lugar de mirar el gráfico todo el tiempo.",
      "Operá sólo dentro de tu ventana horaria (por ejemplo 9:30–11:00 de NY).",
      "Anotá los trades que dejaste pasar: vas a ver que no perderte nada es parte del método.",
    ],
    goal: "Ninguna entrada sin confirmación durante las próximas 10 operaciones.",
  },
  doubt: {
    rule: "Si dudás, entonces no entres: la duda significa que falta una confluencia.",
    actions: [
      "Usá el checklist del modelo como filtro: todas las casillas o nada.",
      "Guardá capturas de tus mejores setups y comparalas antes de entrar.",
      "Revisá los trades con duda al final del día para entender qué faltaba.",
    ],
    goal: "Que cada trade tenga todas las confluencias marcadas.",
  },
  overconfident: {
    rule: "Si venís ganando o te sentís invencible, entonces mantené el mismo tamaño y revisá el checklist completo: el mercado no sabe de tus rachas.",
    actions: [
      "Riesgo fijo por trade, calculado antes de entrar (por ejemplo, 1% de la cuenta).",
      "Después de 2 ganadoras seguidas, el siguiente trade exige todas las confluencias.",
      "Al alcanzar tu objetivo diario, cerrá la plataforma.",
    ],
    goal: "Mismo riesgo en el 100% de los trades del próximo mes.",
  },
  revenge: {
    rule: "Si perdiste y querés recuperarlo ya, entonces pausa obligatoria de 30 minutos fuera de la pantalla.",
    actions: [
      "Después de una pérdida, levantate y hacé otra cosa al menos 30 minutos.",
      "Máximo 2 pérdidas por día: al llegar a ese límite, terminás la sesión.",
      "Antes de volver a operar, escribí qué aprendiste de la pérdida.",
    ],
    goal: "Ninguna entrada en los 30 minutos posteriores a una pérdida.",
  },
  frustrated: {
    rule: "Si terminás un trade con frustración o enojo, entonces no operes el siguiente hasta escribir la lección y respirar.",
    actions: [
      "Separá el resultado de la ejecución: un trade bien hecho puede perder.",
      "Escribí la lección del trade antes de abrir otro.",
      "Si la frustración aparece dos veces en el día, cerrá la sesión.",
    ],
    goal: "Que la frustración no aparezca en dos trades seguidos.",
  },
  tired: {
    rule: "Si estás cansado o aburrido, entonces ese día no operás o lo hacés con tamaño mínimo.",
    actions: [
      "No operes si dormiste menos de 6 horas.",
      "Fijá un horario de corte y respetalo.",
      "Usá los días de cansancio para revisar trades en lugar de operar.",
    ],
    goal: "Cero trades registrados con cansancio el próximo mes.",
  },
};

function playbookFor(key, t) {
  const p = PLAYBOOK[key] || PLAYBOOK.anxious;
  return { rule: t(p.rule), actions: p.actions.map((a) => t(a)), goal: t(p.goal) };
}

function buildPlan(d, t) {
  const items = [];
  const wr = d.base.winRate ?? 0;

  // Items that share an emotional root are merged into one, with every piece of evidence.
  const addFamily = (fam, title, evidence, cost) => {
    const key = `fam-${fam}`;
    const it = items.find((x) => x.key === key);
    if (it) {
      it.evidence.push(evidence);
      it.cost += cost;
      return;
    }
    items.push({ key, title, evidence: [evidence], cost, ...playbookFor(fam, t) });
  };

  // 1) Emotions before entering that cost money
  d.byPre
    .filter((g) => g.valence === "bad" && !g.other && g.closed >= 2 && (g.pl < 0 || (g.winRate ?? 0) < wr - 0.1))
    .forEach((g) => {
      addFamily(
        g.key,
        t("Entrar con {e}", { e: t(g.label).toLowerCase() }),
        t("{n} trades · win rate {wr} (tu promedio: {avg}) · resultado {pl}", { n: g.closed, wr: pct(g.winRate ?? 0), avg: pct(wr), pl: usd(g.pl) }),
        Math.min(0, g.pl),
      );
    });

  // 2) Emotion-driven execution mistakes
  d.mistakes
    .filter((m) => m.emotion)
    .forEach((m) => {
      addFamily(
        m.emotion,
        t(m.label),
        t("«{m}» en {n} trades · resultado {pl}", { m: t(m.label), n: m.n, pl: usd(m.pl) }),
        Math.min(0, m.pl),
      );
    });

  // 3) Revenge after losses
  if (d.afterLoss.n >= 2 && (d.afterLoss.quick >= 2 || (d.afterLoss.winRate ?? 1) < wr - 0.1)) {
    addFamily(
      "revenge",
      t("Volver a entrar después de perder"),
      t("{n} trades el mismo día después de una pérdida · win rate {wr} · {q} en menos de 30 minutos · resultado {pl}", { n: d.afterLoss.n, wr: pct(d.afterLoss.winRate ?? 0), q: d.afterLoss.quick, pl: usd(d.afterLoss.pl) }),
      Math.min(0, d.afterLoss.pl),
    );
  }

  // 4) Overconfidence after streaks
  if (d.afterStreak.closed >= 2 && (d.afterStreak.winRate ?? 1) < wr - 0.15) {
    addFamily(
      "overconfident",
      t("Bajar la guardia después de una racha"),
      t("Después de 2 ganadoras seguidas, tu win rate cae a {wr} ({n} trades, {pl}).", { wr: pct(d.afterStreak.winRate ?? 0), n: d.afterStreak.closed, pl: usd(d.afterStreak.pl) }),
      Math.min(0, d.afterStreak.pl),
    );
  }

  // Tilt after losses
  if (d.lossPosts >= 2 && d.tiltPosts / d.lossPosts >= 0.5) {
    addFamily(
      "frustrated",
      t("Frustración después de perder"),
      t("En {a} de {b} pérdidas terminaste frustrado, enojado o con ganas de revancha.", { a: d.tiltPosts, b: d.lossPosts }),
      0,
    );
  }

  // 5) High intensity
  const hi = d.byIntensity.filter((x) => x.level >= 4);
  const hiClosed = hi.reduce((a, x) => a + x.closed, 0);
  const hiPl = hi.reduce((a, x) => a + x.pl, 0);
  const hiWins = hi.reduce((a, x) => a + (x.winRate ?? 0) * x.closed, 0);
  if (hiClosed >= 2 && (hiPl < 0 || hiWins / hiClosed < wr - 0.1)) {
    items.push({
      key: "intensity",
      title: t("Operar con la emoción muy alta (4–5)"),
      evidence: [t("{n} trades con intensidad 4 o 5 · win rate {wr} · resultado {pl}", { n: hiClosed, wr: pct(hiWins / hiClosed), pl: usd(hiPl) })],
      cost: Math.min(0, hiPl),
      rule: t("Si la intensidad emocional pasa de 3, entonces cerrás parcial o salís a break even y no abrís otra posición hasta que baje."),
      actions: [
        t("Puntuá tu intensidad de 1 a 5 antes de entrar, no sólo durante."),
        t("Con 4 o 5: mitad de tamaño o no hay trade."),
        t("Tené a mano una rutina de 2 minutos para bajar la intensidad (respiración, caminar, agua)."),
      ],
      goal: t("Ningún trade abierto con intensidad 5."),
    });
  }

  // 6) Overtrading days
  if (d.busy.days >= 2 && d.busy.pl < 0) {
    items.push({
      key: "overtrading",
      title: t("Operar de más en un mismo día"),
      evidence: [t("{a} días con 3 o más trades · resultado {pl} en esos días", { a: d.busy.days, pl: usd(d.busy.pl) })],
      cost: Math.min(0, d.busy.pl),
      rule: t("Si ya hiciste 2 trades en el día, entonces el tercero sólo se toma si es un setup A+ y a favor del sesgo."),
      actions: [
        t("Máximo 2 trades por sesión."),
        t("Antes del tercer trade, revisá si el impulso es del setup o de la emoción."),
        t("Cerrá la sesión al llegar al objetivo o al límite de pérdida diaria."),
      ],
      goal: t("Ningún día con más de 3 trades."),
    });
  }

  // 8) Plan not followed
  if (d.plan.reviewed >= MIN && d.plan.followed / d.plan.reviewed < 0.7) {
    items.push({
      key: "plan",
      title: t("No seguir el plan"),
      evidence: [t("Seguiste el plan en {a} de {b} trades revisados · sin plan: {pl}", { a: d.plan.followed, b: d.plan.reviewed, pl: usd(d.plan.no.pl) })],
      cost: Math.min(0, d.plan.no.pl),
      rule: t("Si el trade no cumple el plan escrito, entonces no existe: lo anotás como 'pasado' y esperás el próximo."),
      actions: [
        t("Tené el plan impreso o a la vista mientras operás."),
        t("Revisá cada trade al cerrarlo y marcá si seguiste el plan."),
        t("Una semana entera operando sólo trades que cumplen el plan."),
      ],
      goal: t("Seguir el plan en al menos 8 de cada 10 trades."),
    });
  }

  // 9) Not enough emotional data
  if (d.n >= 1 && d.coverage.pre < 0.6) {
    items.push({
      key: "coverage",
      title: t("Registrar cómo te sentís"),
      evidence: [t("Sólo el {p} de tus trades tiene la emoción previa cargada; sin ese dato el análisis se queda corto.", { p: pct(d.coverage.pre) })],
      cost: 0,
      rule: t("Si vas a entrar, entonces primero anotás tu emoción y su intensidad: toma 10 segundos."),
      actions: [
        t("Cargá la emoción antes, durante (con intensidad) y después de cada trade."),
        t("Usá siempre las mismas palabras para que se puedan comparar."),
        t("Completá la revisión de ejecución al cerrar el trade."),
      ],
      goal: t("Emoción registrada en el 100% de los trades."),
    });
  }

  // priority: biggest cost first; data-only items last
  items.sort((a, b) => a.cost - b.cost);
  return items.map((it, i) => ({ ...it, priority: it.cost < 0 ? (i < 2 ? "alta" : "media") : "media" }));
}
