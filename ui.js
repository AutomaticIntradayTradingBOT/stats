(() => {
  const EN = window.EN && !/^it\b/i.test(navigator.language || 'it') ? window.EN : null;
  const fill = (s, v) => s.replace(/\{(\d+)\}/g, (x, n) => (n in v ? String(v[n]) : x));
  const one = (s) => s.replace(/(?<![\d.,])1 ((?:session |trading )?(?:micro|mini|trade|contract|day|call|rate limit|timeout))s\b/g, '1 $1'); // "1 micro", non "1 micros"
  window.uiEn = !!EN;
  window.uiLoc = EN ? 'en-US' : 'it-IT';
  window.T = (s, ...v) => { const k = s.map((p, i) => (i < v.length ? `${p}{${i}}` : p)).join(''); return EN ? one(fill(EN.ui[k] ?? EN.srv[k] ?? k, v)) : fill(k, v); };
  window.uiMoney = (x, c, { sign = '', min = 2, max = 2 } = {}) => {
    const cur = !c || c === 'USD' ? '$' : c === 'EUR' ? '€' : c, n = Math.abs(x).toLocaleString(window.uiLoc, { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: EN ? true : min ? 'auto' : 'always' }), s = sign || (x < 0 ? '-' : '');
    return EN ? `${s}${cur.length > 1 ? `${cur} ` : cur}${n}` : `${s}${n} ${cur}`;
  };
  let pats = null;
  const seen = new Map();
  const lit = (k) => k.replace(/\{\d+\}/g, '');
  const find = (s, deep) => {
    const hit = EN.srv[s] ?? EN.ui[s];
    if (hit != null) return hit;
    if (deep > 6) return s;
    pats ||= Object.keys(EN.srv).filter((k) => /\{\d+\}/.test(k) && /\p{L}{3}/u.test(lit(k))).sort((a, b) => lit(b).length - lit(a).length)
      .map((k) => [new RegExp(`^${k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d+\}/g, '([\\s\\S]*?)')}$`), EN.srv[k]]);
    for (const [re, en] of pats) { const m = re.exec(s); if (m) return one(fill(en, m.slice(1).map((x) => say(x, deep + 1)))); }
    for (const sep of [' · ', ' — ', '; ', ': ', ', ']) if (s.includes(sep)) return s.split(sep).map((x) => say(x, deep + 1)).join(sep);
    const p = /^(.+?) \((.+)\)$/.exec(s);
    return p ? `${say(p[1], deep + 1)} (${say(p[2], deep + 1)})` : s;
  };
  const say = (s, deep) => { const t = s.trim(); return t ? s.replace(t, () => find(t, deep)) : s; };
  const cash = (s) => s.replace(/([−-]?)(?<![\d.,])(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))? ([$€])(?!\w)/g, (_, m, n, d, c) => `${m}${c}${Number(n.replace(/\./g, '')).toLocaleString('en-US')}${d ? `.${d}` : ''}`);
  window.uiS = (x) => {
    const s = String(x ?? '');
    if (!EN || !s) return s;
    if (!seen.has(s)) { if (seen.size > 500) seen.clear(); seen.set(s, cash(say(s, 0))); }
    return seen.get(s);
  };
  const ATTRS = ['title', 'placeholder', 'aria-label', 'data-tip', 'data-tip-label', 'label', 'alt'];
  const tr = (el) => {
    if (/^(script|style|template)$/i.test(el.tagName)) return;
    for (const a of ATTRS) { const en = el.hasAttribute(a) && EN.ui[el.getAttribute(a)]; if (en) el.setAttribute(a, en); }
    const kids = [...el.children]; let n = 0;
    const raw = [...el.childNodes].map((x) => (x.nodeType === 3 ? x.data : x.nodeType === 1 ? `{${n++}}` : '')).join('');
    const en = EN.ui[raw.replace(/\s+/g, ' ').trim()];
    if (en != null) {
      const parts = en.split(/\{(\d+)\}/).map((p, i) => (i % 2 ? kids[p] : p)).filter((p) => p !== '');
      el.replaceChildren(/^\s/.test(raw) ? ' ' : '', ...parts, /\s$/.test(raw) ? ' ' : '');
    }
    kids.forEach(tr);
  };
  const html = document.documentElement;
  window.uiPage = () => { if (!EN) return; html.lang = 'en'; tr(html); html.classList.remove('tr'); };
  if (EN) { html.classList.add('tr'); document.addEventListener('DOMContentLoaded', () => { if (html.classList.contains('tr')) window.uiPage(); }); }
})();

(() => {
  const label = (table) => {
    const heads = [...table.querySelectorAll('thead th')].flatMap((th) => { const l = th.textContent.replace(/[▲▼]/g, '').trim(); return Array(th.colSpan).fill(l); });
    if (!heads.length) return;
    for (const body of table.tBodies) {
      for (const tr of body.rows) {
        let col = 0;
        for (const td of tr.cells) {
          const l = heads.slice(col, col + td.colSpan).every((h) => h === heads[col]) ? heads[col] || '' : ''; // larga su più colonne: solo se il titolo è uno
          if (td.dataset.l !== l) td.dataset.l = l;
          col += td.colSpan || 1;
        }
      }
    }
  };
  const all = () => document.querySelectorAll('table.cards').forEach(label);
  new MutationObserver(all).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', all);
  all();
})();

(() => {
  const DELAY = 150;
  const touch = () => matchMedia('(hover: none)').matches;
  let box = null, cur = null, timer = null;
  const interactive = (el) => el.matches('button, a, input, select, textarea, label');
  const addI = (el) => {
    if (!el.classList.contains('tip') && (!interactive(el) || el.matches('input, select, textarea, label') || el.classList.contains('tip-i'))) return;
    const host = el.parentElement?.classList.contains('tip') ? el.parentElement : el;
    if (host.nextElementSibling?.classList.contains('tip-i') || host.querySelector(':scope > .tip-i')) return;
    const i = document.createElement('button');
    i.type = 'button'; i.className = 'tip-i'; i.textContent = 'i'; i.setAttribute('aria-label', el.dataset.tipLabel || T`Cosa fa`);
    i._tipFor = el.dataset.tip ? el : host; // chi ha il testo (il pulsante, anche dentro un .tip senza testo suo)
    if (host === el && !el.classList.contains('tip')) el.after(i); else host.append(i);
  };
  const conv = (el) => {
    const t = el.getAttribute('title');
    if (t != null) { if (t) el.dataset.tip = t; el.removeAttribute('title'); }
    if (el.dataset?.tip) addI(el);
  };
  const scan = (root) => { if (root.nodeType !== 1) return; if (root.hasAttribute('title') || root.dataset.tip) conv(root); root.querySelectorAll('[title], [data-tip]').forEach(conv); };
  const place = (el) => {
    const r = el.getBoundingClientRect(), m = 8;
    box.style.left = '0px'; box.style.top = '0px';
    const w = box.offsetWidth, h = box.offsetHeight;
    const left = Math.min(Math.max(m, r.left + r.width / 2 - w / 2), innerWidth - w - m);
    const top = r.bottom + 6 + h > innerHeight - m && r.top - 6 - h > m ? r.top - 6 - h : r.bottom + 6;
    box.style.left = `${left}px`; box.style.top = `${top}px`;
  };
  const show = (el) => {
    const text = el?.dataset.tip;
    if (!text) return hide();
    box.textContent = text; cur = el; box.classList.add('on'); place(el);
  };
  const hide = () => { clearTimeout(timer); cur = null; box?.classList.remove('on'); };
  window.uiTip = { show, hide };
  const start = () => {
    box = document.createElement('div'); box.className = 'wtip'; box.setAttribute('role', 'tooltip'); document.body.append(box);
    scan(document.body);
    new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.target === box || box.contains(m.target)) continue;
        if (m.type === 'attributes') { conv(m.target); if (m.target === cur && cur.dataset.tip && box.textContent !== cur.dataset.tip) box.textContent = cur.dataset.tip; } else m.addedNodes.forEach(scan);
      }
      if (cur && !document.contains(cur)) hide();
    })
      .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['title', 'data-tip'] });
    document.addEventListener('mouseover', (e) => {
      if (touch()) return;
      const el = e.target.closest?.('[data-tip]');
      if (el === cur) return;
      clearTimeout(timer);
      if (!el) return hide();
      timer = setTimeout(() => show(el), DELAY);
    });
    document.addEventListener('click', (e) => {
      const i = e.target.closest?.('.tip-i');
      if (i) { e.preventDefault(); e.stopPropagation(); return cur === i._tipFor && touch() ? hide() : show(i._tipFor); }
      const k = e.target.closest?.('.tip-click'); // icona che si tocca o si clicca per leggere il testo
      if (k) return cur === k && touch() ? hide() : show(k);
      const el = touch() ? e.target.closest?.('[data-tip]') : null;
      if (el && !interactive(el) && !e.target.closest('button, a, input, select, label')) return cur === el ? hide() : show(el);
      hide();
    }, true);
    document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.tip-click')) { e.preventDefault(); show(e.target); } });
    addEventListener('scroll', hide, { passive: true }); addEventListener('resize', hide);
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

window.uiLocked = false;
window.uiLock = (() => {
  let focus = null;
  return (on) => {
    if (window.uiLocked === on) return;
    const boxes = [...document.querySelectorAll('main, .modal')];
    if (on) { const a = document.activeElement; focus = boxes.some((b) => b.contains(a)) ? a : null; window.uiTip?.hide(); }
    window.uiLocked = on; // prima di inert: l'uscita dal campo non deve salvare
    document.body.classList.toggle('locked', on);
    for (const b of boxes) b.inert = on;
    if (!on) { if (focus?.isConnected && (!document.activeElement || document.activeElement === document.body)) focus.focus({ preventScroll: true }); focus = null; }
  };
})();
document.addEventListener('keydown', (e) => { if (window.uiLocked && e.key === 'Escape' && document.querySelector('.modal:not([hidden])')) e.stopImmediatePropagation(); }, true);

(() => {
  const M = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
  const ME = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const WE = { lun: 'Mon', mar: 'Tue', mer: 'Wed', gio: 'Thu', ven: 'Fri', sab: 'Sat', dom: 'Sun' };
  const say = (y, m, d) => (!M[m - 1] ? null : window.uiEn ? `${ME[m - 1]} ${d ? `${Number(d)}, ` : ''}${y}` : `${d ? `${Number(d)} ` : ''}${M[m - 1]} ${y}`); // in inglese "December 13, 2026"
  const ny = (t) => { const o = {}; for (const p of new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour12: false, timeZoneName: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(t)) o[p.type] = p.value; return o; };
  window.uiDate = (x) => {
    const m = /^(\d{4})-(\d\d)(?:-(\d\d))?$/.exec(x);
    if (m) return say(m[1], m[2], m[3]) ?? String(x);
    const t = new Date(x ?? NaN);
    if (!Number.isFinite(t.getTime())) return '–';
    const p = ny(t);
    return say(p.year, p.month, p.day);
  };
  window.uiDates = (s) => (window.uiS?.(s) ?? String(s ?? ''))
    .replace(/\b\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?Z/g, (x) => {
      const t = new Date(x);
      if (!Number.isFinite(t.getTime())) return x;
      const p = ny(t), z = p.timeZoneName.replace(/^GMT-5$/, 'EST').replace(/^GMT-4$/, 'EDT');
      return `${say(p.year, p.month, p.day)} ${p.hour.replace(/^24$/, '00')}:${p.minute}:${p.second} ${z}`;
    })
    .replace(/(?<![\w/.-])(\d{4})-(\d\d)-(\d\d)(?![\w/-]|\.\w)/g, (x, y, m, d) => say(y, m, d) ?? x)
    .replace(/(?<![\w/.-])(\d{1,2})\/(\d{1,2})\/(\d{4}|\d\d)(?![\w/-]|\.\w)/g, (x, d, m, y) => say(y.length === 2 ? `20${y}` : y, m, d) ?? x)
    .replace(/\b(lun|mar|mer|gio|ven|sab|dom) (\d\d)\/(\d\d)(?![\w/-])/g, (x, w, d, m) => { const n = ny(Date.now()); return say(m + d < n.month + n.day ? Number(n.year) + 1 : n.year, m, d)?.replace(/^/, window.uiEn ? `${WE[w]}, ` : `${w} `) ?? x; });
})();

window.uiBusy = async (b, work) => {
  if (b.disabled || b.classList.contains('busy')) return undefined;
  const from = Date.now();
  b.disabled = true; b.classList.add('busy'); b.setAttribute('aria-busy', 'true');
  try { return await work(); } finally {
    await new Promise((r) => { setTimeout(r, Math.max(0, 400 - (Date.now() - from))); });
    b.disabled = false; b.classList.remove('busy'); b.removeAttribute('aria-busy');
  }
};
window.uiPost = async (p, body, { ms = 30000, lost = T`risposta non arrivata, riprova` } = {}) => {
  if (window.uiLocked) return { ok: false, reason: T`il bot si sta riavviando: riprova appena ha finito` };
  try {
    const r = await fetch(p, { method: 'POST', headers: { 'X-Trading-UI': '1', 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(ms) });
    const j = await r.json().catch((e) => { if (e.name === 'SyntaxError') return { ok: false, reason: T`risposta non valida dal bot (${r.status})` }; throw e; });
    if (window.uiEn && j) for (const k of ['reason', 'warning', 'busy']) if (typeof j[k] === 'string') j[k] = uiS(j[k]); // i testi del bot nella lingua della pagina
    return j;
  } catch { return { ok: false, reason: lost }; }
};

(() => {
  const $ = (id) => document.getElementById(id);
  const set = (on, focus = true) => {
    if (document.body.classList.contains('menu-open') === on) return;
    document.body.classList.toggle('menu-open', on);
    $('menuBtn').setAttribute('aria-expanded', String(on));
    if (focus) (on ? $('menu').querySelector('[aria-current]') || $('menu').querySelector('a') : $('menuBtn')).focus();
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest?.('#menuBtn')) return set(!document.body.classList.contains('menu-open'));
    if (e.target.closest?.('#menu a')) set(false, false);
    else if (e.target.id === 'menuBack') set(false);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu-open')) set(false); });
})();
