const round2 = (x) => Math.round(x * 100) / 100;
export const weekStart = (day) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
export const monthStart = (now = Date.now()) => `${new Date(now).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }).slice(0, 7)}-01`;
function group(list, key) {
  const m = new Map();
  for (const r of list) {
    const k = key(r);
    const g = m.get(k) || { key: k, trades: 0, wins: 0, pnl: 0, fees: 0 };
    g.trades++; if ((r.pnl ?? 0) > 0) g.wins++; g.pnl = round2(g.pnl + (r.pnl ?? 0)); g.fees = round2(g.fees + (r.fees ?? 0));
    m.set(k, g);
  }
  return [...m.values()].sort((a, b) => a.key.localeCompare(b.key));
}
export function withHistory(data, history) {
  if (!history) return data;
  const old = history.trades.map((r) => Object.fromEntries(history.fields.map((f, i) => [f, r[i]]))).filter((t) => t.day <= history.to);
  return { ...data, days: [...history.days.filter((d) => d <= history.to).map((day) => ({ day, signals: true })), ...data.days.filter((d) => d.day > history.to)], trades: [...old, ...data.trades.filter((t) => t.day > history.to)] };
}
export function filterTrades(trades, { from = '', to = '' } = {}) {
  return trades.filter((r) => (!from || r.day >= from) && (!to || r.day <= to));
}
export function computeStats(list) {
  const priced = list.filter((r) => r.pnl != null);
  const wins = priced.filter((r) => r.pnl > 0);
  const losses = priced.filter((r) => r.pnl < 0);
  const gross = (xs) => round2(xs.reduce((s, r) => s + r.pnl, 0));
  let eq = 0, peak = 0, maxDd = 0;
  for (const r of priced) { eq = round2(eq + r.pnl); peak = Math.max(peak, eq); maxDd = Math.max(maxDd, round2(peak - eq)); }
  const days = group(priced, (r) => r.day);
  const best = priced.reduce((b, r) => (!b || r.pnl > b.pnl ? r : b), null);
  const worst = priced.reduce((b, r) => (!b || r.pnl < b.pnl ? r : b), null);
  return {
    trades: list.length,
    netPnl: gross(priced),
    fees: round2(priced.reduce((s, r) => s + (r.fees ?? 0), 0)),
    points: round2(priced.reduce((s, r) => s + (r.points ?? 0), 0)),
    winRate: priced.length ? round2((wins.length / priced.length) * 100) : null,
    profitFactor: losses.length ? round2(gross(wins) / Math.abs(gross(losses))) : null,
    avgWin: wins.length ? round2(gross(wins) / wins.length) : null,
    avgLoss: losses.length ? round2(gross(losses) / losses.length) : null,
    best: best && { pnl: best.pnl, day: best.day },
    worst: worst && { pnl: worst.pnl, day: worst.day },
    maxDrawdown: maxDd,
    days: days.length,
    winningDays: days.filter((d) => d.pnl > 0).length,
    byDay: days,
    byWeek: group(priced, (r) => weekStart(r.day)),
    byMonth: group(priced, (r) => r.day.slice(0, 7)),
  };
}
