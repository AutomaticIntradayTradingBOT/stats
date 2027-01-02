import { computeStats, filterTrades, monthStart, withHistory } from './compute.js?v=d85ede9133';
window.uiPage?.(); // prima i testi fissi della pagina, nella lingua del browser (ui.js, inglese in stats-i18n.js)
const T = window.T ?? ((s, ...v) => String.raw({ raw: s }, ...v)), LOC = window.uiLoc ?? 'it-IT';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const usd = (x) => x == null ? '-' : `<span class="${x > 0 ? 'pos' : x < 0 ? 'neg' : ''}">${x > 0 ? '+' : ''}${x.toLocaleString(LOC, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>`;
const num = (x, d = 2) => x == null ? '-' : x.toLocaleString(LOC, { maximumFractionDigits: d });
const NYF = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour12: false, timeZoneName: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); // uno solo: le righe sono migliaia
const nyFmt = (iso) => { const p = NYF.formatToParts(new Date(iso)); const g = (k) => (p.find((x) => x.type === k) || {}).value || ''; const z = g('timeZoneName').replace(/^GMT-5$/, 'EST').replace(/^GMT-4$/, 'EDT'); return { g, z, h: g('hour').replace(/^24$/, '00') }; };
const MONTHS = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
const date = (k) => { const [y, m, d] = String(k).split('-'); if (LOC === 'en-US' && MONTHS[m - 1]) return window.uiDate(k); return MONTHS[m - 1] ? `${d ? `${Number(d)} ` : ''}${MONTHS[m - 1]} ${y}` : String(k); };
const friday = (k) => { const d = new Date(`${k}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 4); return d.toISOString().slice(0, 10); };
const range = (k, e) => { if (k === e) return date(k); const a = date(k).split(' '); if (LOC === 'en-US') return `${k.slice(0, 4) === e.slice(0, 4) ? a.slice(0, 2).join(' ').replace(',', '') : date(k)} – ${k.slice(0, 7) === e.slice(0, 7) ? date(e).replace(/^\w+ /, '') : date(e)}`; return `${a.slice(0, k.slice(0, 7) === e.slice(0, 7) ? 1 : k.slice(0, 4) === e.slice(0, 4) ? 2 : 3).join(' ')} – ${date(e)}`; };
const week = (k) => range(k, friday(k));
const ny = (iso) => { if (!iso) return '-'; const { g, z, h } = nyFmt(iso); return `${date(`${g('year')}-${g('month')}-${g('day')}`)} ${h}:${g('minute')} ${z}`; };
const sum = (xs, k) => Math.round(xs.reduce((s, x) => s + (x[k] ?? 0), 0) * 100) / 100;
let D = null, H = null, hist = null, raw = '', seq = 0;
const X = window.statsX; // aggiunte della pagina sul Mac (public/stats-local.js): online non c'è
const tag = (a, b = a) => { const from = $('fFrom').value > a ? $('fFrom').value : a; return !H || from > H.to ? '' : ` <span class="bt">${b <= H.to ? T`Backtest` : T`in parte Backtest`}</span>`; };
const LONG = { weeks: 26, days: 60, tTrades: 100 }, opened = new Set();
const fill = (id, rows, end, none) => {
  const cut = !opened.has(id) && rows.length > LONG[id], more = $(`${id}More`);
  $(id).innerHTML = ((cut ? rows.slice(0, LONG[id]) : rows).join('') + end) || none;
  more.hidden = !cut; more.textContent = T`Mostra tutto (${num(rows.length, 0)} righe)`;
};
for (const id of Object.keys(LONG)) $(`${id}More`).onclick = () => { opened.add(id); render(); };
function render() {
  const from = $('fFrom').value, to = $('fTo').value;
  const trades = filterTrades(D.trades, { from, to });
  const sessions = D.days.filter((d) => (!from || d.day >= from) && (!to || d.day <= to));
  const s = computeStats(trades);
  const past = H ? trades.filter((t) => t.day <= H.to) : [], live = trades.slice(past.length);
  const part = (xs) => T`${num(xs.length, 0)} trade, ${usd(sum(xs, 'pnl'))} $`;
  $('btNote').hidden = !past.length;
  $('btNote').innerHTML = past.length ? `<span class="bt">${T`Backtest`}</span> ${T`Simulazione sui prezzi passati, fino al ${date(to && to < H.to ? to : H.to)}: ${part(past)}.`}${live.length ? ` ${T`Dal ${date(from > H.next ? from : H.next)}: ${part(live)}.`}` : ''}` : '';
  $('tKpis').innerHTML = [[T`Trade`, num(s.trades, 0)], [T`P&L netto $`, usd(s.netPnl)], [T`Commissioni $`, s.fees ? usd(-s.fees) : '-'],
    ['Win rate', s.winRate == null ? '-' : num(s.winRate, 1) + '%'], ['Profit factor', s.profitFactor == null ? '-' : num(s.profitFactor)],
    [T`Media vincenti $`, usd(s.avgWin)], [T`Media perdenti $`, usd(s.avgLoss)],
    [T`Migliore $`, s.best ? `${usd(s.best.pnl)} <span class="sub">${esc(date(s.best.day))}</span>` : '-'], [T`Peggiore $`, s.worst ? `${usd(s.worst.pnl)} <span class="sub">${esc(date(s.worst.day))}</span>` : '-'],
    ['Max drawdown $', s.maxDrawdown ? usd(-s.maxDrawdown) : '0'], [T`Giorni vincenti`, `${s.winningDays} / ${s.days}`],
    [T`Giorni`, `${sessions.length || s.days} <span class="sub">${T`${s.days} con trade`}</span>`]].map(([a, b]) => `<div class="kpi"><span>${a}</span><b>${b}</b></div>`).join('');
  const bare = !trades.length && D.trades.length > 0;
  $('tKpis').hidden = bare; $('noTrades').hidden = !bare;
  $('noTrades').textContent = from === monthStart() && !to ? T`${date(from.slice(0, 7))}: ancora nessun trade. Per vedere i mesi precedenti premi Tutto.` : T`Nessun trade nel periodo scelto. Cambia le date in alto.`;
  const row = (g, name = date, mark = tag(g.key)) => `<tr><td>${esc(name(g.key))}${mark}${name === date ? X?.day(g.key) ?? '' : ''}</td><td class="n">${g.trades}</td><td class="n">${usd(g.pnl)}</td><td class="n">${g.fees ? usd(-g.fees) : '-'}</td><td class="n">${g.wins} / ${g.trades}</td></tr>`;
  const tot = (gs) => gs.length ? `<tr class="tot"><td><b>${T`Totale`}</b></td><td class="n"><b>${sum(gs, 'trades')}</b></td><td class="n"><b>${usd(sum(gs, 'pnl'))}</b></td><td class="n"><b>${usd(-sum(gs, 'fees'))}</b></td><td class="n"><b>${sum(gs, 'wins')} / ${sum(gs, 'trades')}</b></td></tr>` : '';
  const none = `<tr><td class="mut" colspan="5">${T`nessun trade`}</td></tr>`;
  const byKey = new Map(s.byDay.map((g) => [g.key, g]));
  const sess = new Map(sessions.map((d) => [d.day, d]));
  const keys = [...new Set([...sess.keys(), ...byKey.keys()])].sort();
  const empty = (k) => `<tr class="mut"><td>${esc(date(k))}${tag(k)}${sess.get(k)?.signals === false ? ` <span class="warn nosig">${T`nessun segnale ricevuto`}</span>` : ''}</td><td class="n">0</td><td class="n">${usd(0).replace(/<[^>]+>/g, '')}</td><td class="n">-</td><td class="n">-</td></tr>`;
  $('daysNote').textContent = keys.length ? T`${keys.length} giorni di sessione, ${s.byDay.length} con trade` : '';
  fill('days', keys.slice().reverse().map((k) => byKey.has(k) ? row(byKey.get(k)) : empty(k)), tot(s.byDay), none);
  const cut = (k) => { const a = from > k ? from : k, e = to && to < friday(k) ? to : friday(k); return a <= e ? range(a, e) : week(k); };
  fill('weeks', s.byWeek.slice().reverse().map((g) => row(g, cut, tag(g.key, friday(g.key)))), tot(s.byWeek), none);
  $('months').innerHTML = (s.byMonth.slice().reverse().map((g) => row(g, date, tag(`${g.key}-01`, `${g.key}-31`))).join('') + tot(s.byMonth)) || none;
  const sg = (x) => x == null ? '-' : `<span class="${x > 0 ? 'pos' : x < 0 ? 'neg' : ''}">${x > 0 ? '+' : ''}${num(x)}</span>`;
  fill('tTrades', trades.slice().reverse().map((t) => `<tr><td>${ny(t.openedAt)}${tag(t.day)}${X?.mark(t) ?? ''}</td><td>${ny(t.closedAt)}</td><td>${esc(t.side)}</td><td>${esc(t.contract)}</td><td class="n">${t.micro}${t.adds ? ` <span class="sub mut">${T`(${t.adds} agg.)`}</span>` : ''}</td><td class="n">${num(t.entry)}</td><td class="n">${num(t.exit)}</td><td>${esc(window.uiS?.(t.reason) ?? t.reason)}</td><td class="n">${sg(t.points)}</td><td class="n">${sg(t.r)}</td><td class="n">${usd(t.pnl)}</td></tr>`), '', `<tr><td class="mut" colspan="11">${T`nessun trade`}</td></tr>`);
  X?.after({ D, H, s, trades, sessions, from, to });
}
let live = null;
async function load() {
  const me = ++seq, own = X?.load; // own: sul Mac si guardano altri dati al posto di questi
  const old = hist || own ? null : fetch('backtest.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  try {
    const got = own ? await own() : await (await fetch('stats.json', { cache: 'no-store' })).json(), past = await old;
    if (me !== seq) return; // nel frattempo è partita un'altra lettura
    live = got; hist ??= past; H = own ? null : hist;
  } catch { if (me === seq) $('updated').textContent = T`dati non disponibili`; return; }
  $('updated').textContent = T`aggiornato ${ny(live.generatedAt)}`;
  const sig = JSON.stringify([!!H, live.today, live.days, live.trades, live.extra]);
  if (sig === raw) return; // niente di nuovo: con migliaia di trade la pagina non si ridisegna ogni minuto
  raw = sig; D = withHistory(live, H);
  const last = D.today > monthStart() ? D.today : monthStart(); // dati fermi al mese prima: il primo del mese resta una data valida
  $('fTo').max = last; $('fFrom').max = last;
  render();
}
$('fFrom').value = document.documentElement.dataset.start ?? ''; $('fTo').value = '';
let kept = [$('fFrom').value || monthStart(), ''];
const labels = [];
const changed = () => {
  const now = [$('fFrom').value, $('fTo').value], all = !now[0] && !now[1];
  if (!all) kept = now;
  $('fAll').setAttribute('aria-pressed', String(all));
  labels.forEach((show) => show());
  if (D) render();
};
$('fAll').onclick = () => { const [from, to] = $('fAll').getAttribute('aria-pressed') === 'true' ? kept : ['', '']; $('fFrom').value = from; $('fTo').value = to; changed(); };
for (const id of ['fFrom', 'fTo']) {
  const el = $(id), box = document.createElement('span'), label = document.createElement('span');
  const show = () => { label.textContent = el.value ? date(el.value) : id === 'fFrom' ? T`dall'inizio` : T`a oggi`; };
  box.className = 'dt'; label.className = 'dt-l'; label.setAttribute('aria-hidden', 'true');
  el.replaceWith(box); box.append(el, label); labels.push(show);
  el.onclick = () => { try { el.showPicker(); } catch {} };
  el.onkeydown = (e) => { if (/^(\d|Arrow|Backspace|Delete)/.test(e.key)) box.classList.add('typing'); };
  el.onblur = () => box.classList.remove('typing');
  el.onchange = changed;
}
if (X) X.reload = () => { raw = ''; D = null; opened.clear(); return load(); };
changed();
load(); setInterval(load, 60000);
