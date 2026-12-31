{
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (x, d = 2, o) => x == null ? '–' : x.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always', ...o });
const eur = (x, d = 0) => x == null ? '–' : nf(x, d) + ' €';
const pct = (x, d = 1, sign = true) => x == null ? '–' : nf(x * 100, d, sign ? { signDisplay: 'exceptZero' } : {}) + '%';
const cl = x => x == null || Math.abs(x) < 5e-5 ? '' : x > 0 ? 'up' : 'dn';
const chg = (x, d = 1) => `<span class="${cl(x)}">${pct(x, d)}</span>`;
const dm = s => s ? s.slice(8) + '/' + s.slice(5, 7) : '–', dmy = s => s ? dm(s) + '/' + s.slice(0, 4) : '–';
const price = (x, c) => x == null ? '–' : nf(x, x >= 10000 ? 0 : 2) + ' ' + esc(c || '');
const avg = a => { a = a.filter(x => x != null); return a.length ? a.reduce((s, x) => s + x, 0) / a.length : null; };
const tile = (l, v, s = '') => `<div><span>${l}</span><b>${v}</b><span>${s}</span></div>`;
const seg = (id, opts, cur) => `<div class="seg" data-seg="${id}">${opts.map(o => `<button data-v="${esc(o[0])}" aria-pressed="${o[0] == cur}">${esc(o[1])}</button>`).join('')}</div>`;

const PAGES = [['cruscotto', 'Cruscotto'], ['rendimento', 'Rendimento'], ['simula', 'Simulazioni'], ['titoli', 'Titoli'], ['analisi', 'Analisi'], ['rischio', 'Rischio'], ['calendario', 'Calendario'], ['obbligazioni', 'Rotazione'], ['istituzioni', 'Istituzioni'], ['geopolitica', 'Geopolitica'], ['news', 'News'], ['legenda', 'Guida']];
// sottopagine di Analisi
const SUB = [['analisi', 'Analisi tecnica'], ['stato', 'Stato economico'], ['valore', 'Quanto vale'], ['doppio', 'Affiancate']];
let page = '';
// grandezza di tutto il sito: 80% di partenza, scelta ricordata su ogni dispositivo
let Z = .8; try { const v = +localStorage.getItem('pm-zoom'); if ([.8, .9, 1].includes(v)) Z = v; } catch { }
const setZ = () => { document.documentElement.style.setProperty('--z', Z); }; setZ();
const on = p => page === p || page === 'doppio' && (p === 'analisi' || p === 'stato'); // 'doppio' mostra le due pagine insieme
const PER = [[21, '1M'], [63, '3M'], [126, '6M'], [252, '1A']];
let D, st = { per: 126, aper: 63, set: 'all', view: 'all', sec: '', q: '', an: '', ts: {}, nset: 'all' };

/* ---------- grafici ---------- */
const charts = new Map();
// o: {d:[date], l:[{v,c,w,dash,n}], f:formato, h:altezza, refs:[..], bars:{v,sign}, band:[a,b]}
function chart(id, o) { charts.set(id, o); draw(id); }
function draw(id) {
  const el = $(id), o = charts.get(id); if (!el || !o) return;
  const W = el.clientWidth, H = o.h || 200; if (!W) return;
  const n = o.d.length, all = [...o.l.flatMap(s => s.v), ...(o.refs || []), ...(o.band ? o.band.flat() : []), ...(o.candle ? [...o.candle.h, ...o.candle.l] : []), ...(o.bars ? [...o.bars.v, 0] : [])].filter(x => x != null);
  if (!all.length) { el.innerHTML = '<p class="sm mut">Dati non disponibili.</p>'; return; }
  let lo = Math.min(...all), hi = Math.max(...all); if (lo === hi) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * .06; if (!(o.bars && lo === 0)) lo -= pad; hi += pad;
  if (o.lim) [lo, hi] = o.lim;
  const R = 58, B = 20, T = 6, x = i => n < 2 ? 0 : i / (n - 1) * (W - R - 4) + 2, y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  let s = '';
  if (o.grid) { const g0 = (hi - lo) / o.grid, m = 10 ** Math.floor(Math.log10(g0)), g = [1, 2, 2.5, 5, 10].map(k => k * m).find(k => k >= g0), dg = g >= 1 ? (g % 1 ? 1 : 0) : 2; for (let v = Math.ceil(lo / g) * g; v <= hi; v += g) { const Y = y(v); if (Y < T + 4 || Y > H - B - 2) continue; s += `<path d="M0 ${Y}H${W - R}" stroke="var(--line)"/><text x="${W - R + 6}" y="${Y + 4}">${nf(Math.abs(v) < 1e-9 ? 0 : v, dg)}</text>`; } s += `<clipPath id="k-${id}"><rect x="0" y="${T}" width="${W - R}" height="${H - T - B}"/></clipPath><g clip-path="url(#k-${id})">`; }
  else if (o.ax) o.ax.forEach(v => { s += `<text x="${W - R + 6}" y="${Math.max(T + 8, y(v) + 4)}">${esc(o.f(v))}</text>`; });
  else for (let i = 0; i < 3; i++) { const v = lo + (hi - lo) * (.12 + i * .38), Y = y(v); s += `<path d="M0 ${Y}H${W - R}" stroke="var(--line)"/><text x="${W - R + 6}" y="${Y + 4}">${esc(o.f(v))}</text>`; }
  if (o.mark >= 0) { const e = Math.min(n - 1, o.mark + (o.span || 0)); s += `<rect x="${x(o.mark)}" y="${T}" width="${x(e) - x(o.mark)}" height="${H - T - B}" fill="var(--ink)" opacity=".09"/>`; }
  if (o.vap) { const p = o.vap, m = Math.max(...p.v), w = (W - R) * .32, g = (p.hi - p.lo) / p.v.length; p.v.forEach((v, i) => { const a = y(p.lo + g * (i + 1)), b = y(p.lo + g * i), l = v / m * w; s += `<rect x="${W - R - l}" y="${a + .5}" width="${l}" height="${Math.max(.5, b - a - 1)}" fill="${i === p.k ? 'var(--ink)' : 'var(--mid)'}" opacity="${i === p.k ? .5 : i >= p.a && i <= p.z ? .42 : .2}"/>`; }); s += `<path d="M0 ${y(p.poc)}H${W - R}" stroke="var(--ink)" stroke-dasharray="5 4" opacity=".7"/>`; }
  for (const z of o.shade || []) { const g = (W - R) / n / 2, a = Math.max(0, x(z[0]) - g); s += `<rect x="${a}" y="${T}" width="${Math.min(W - R, x(z[1]) + g) - a}" height="${H - T - B}" fill="#ffc24b" opacity=".16"/>`; }
  for (const z of o.zone || []) s += `<rect x="0" y="${y(z[1])}" width="${W - R}" height="${y(z[0]) - y(z[1])}" fill="${z[2]}" opacity=".1"/>`;
  for (const r of o.refs || []) s += `<path d="M0 ${y(r)}H${W - R}" stroke="var(--mid)" stroke-dasharray="2 3"/>`;
  if (o.bars) { const w = Math.max(1, (W - R) / n * .7); o.bars.v.forEach((v, i) => { if (v == null) return; const a = y(Math.max(v, 0)), b = y(Math.min(v, 0)); s += `<rect x="${x(i) - w / 2}" y="${a}" width="${Math.min(w, W - R - x(i) + w / 2)}" height="${Math.max(.5, b - a)}" fill="${o.bars.c ? o.bars.c[i] : o.bars.sign ? (v > 0 ? 'var(--up)' : 'var(--dn)') : 'var(--mid)'}" opacity=".6"/>`; }); }
  if (o.band) { const p = [], q = []; o.band[0].forEach((v, i) => { if (v != null) { p.push(x(i) + ' ' + y(v)); q.unshift(x(i) + ' ' + y(o.band[1][i])); } }); if (p.length) s += `<path d="M${p.concat(q).join('L')}Z" fill="var(--mid)" opacity=".16"/>`; }
  if (o.candle) { const k = o.candle, w = Math.max(1, (W - R) / n * .62); k.c.forEach((c, i) => { if ([k.o[i], k.h[i], k.l[i], c].some(q => q == null)) return; const u = c >= k.o[i], g = u ? 'var(--up)' : 'var(--dn)', a = y(Math.max(c, k.o[i])), b = y(Math.min(c, k.o[i])); s += `<path d="M${x(i)} ${y(k.h[i])}V${y(k.l[i])}" stroke="${g}"/><rect x="${x(i) - w / 2}" y="${a}" width="${w}" height="${Math.max(1, b - a)}" fill="${g}"/>`; }); }
  for (const l of o.l) { let p = '', pen = 0; l.v.forEach((v, i) => { if (v == null) { pen = 0; return; } p += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); pen = 1; }); s += `<path d="${p}" fill="none" stroke="${l.c || 'var(--ink)'}" stroke-width="${l.w || 1.75}" ${l.dash ? `stroke-dasharray="${l.dash}"` : ''} stroke-linejoin="round"/>`; }
  for (const p of o.dots || []) s += `<circle cx="${x(p.i)}" cy="${y(p.v)}" r="5" fill="${p.c}" stroke="var(--bg)" stroke-width="1.5"/>`;
  if (o.grid) s += '</g>';
  if (o.mark >= 0) s += `<path d="M${x(o.mark)} ${T}V${H - B}" stroke="var(--ink)" stroke-width="2"/>` + o.l.map(l => l.v[o.mark] == null ? '' : `<circle cx="${x(o.mark)}" cy="${y(l.v[o.mark])}" r="4.5" fill="${l.c}" stroke="var(--bg)" stroke-width="1.5"/>`).join('');
  s += `<text x="0" y="${H - 4}">${(o.dl || dm)(o.d[0])}</text><text x="${(W - R) / 2}" y="${H - 4}" text-anchor="middle">${(o.dl || dm)(o.d[n >> 1])}</text><text x="${W - R}" y="${H - 4}" text-anchor="end">${(o.dl || dm)(o.d[n - 1])}</text>`;
  const say = i => { const a = o.l.filter(l => l.n).map(l => ({ n: l.n, v: (l.r || l.v)[i], g: l.g })); if (o.candle) a.push({ n: 'Ap.', v: o.candle.o[i] }, { n: 'Max', v: o.candle.h[i] }, { n: 'Min', v: o.candle.l[i] }, { n: 'Ch.', v: o.candle.c[i] }); if (o.bars && o.bars.n) a.push({ n: o.bars.n, v: o.bars.v[i] }); return `<b style="font-weight:500">${dmy(o.d[i])}</b> · ` + a.map(q => esc(q.n) + ' ' + esc(q.v == null ? '–' : (q.g || o.f)(q.v))).join(' · '); };
  el.innerHTML = `<div class="read">${say(o.mark >= 0 ? o.mark : n - 1)}</div><svg height="${H}" role="img" aria-label="${esc(o.t || '')}">${s}<path class="cur" stroke="var(--ink)" stroke-width="1" visibility="hidden"/></svg>`;
  const sv = el.querySelector('svg'), cur = el.querySelector('.cur'), rd = el.querySelector('.read');
  const at = e => { const b = sv.getBoundingClientRect(); return Math.round(((e.clientX - b.left) / b.width * W - 2) / (W - R - 4) * (n - 1)); }; // vale a qualsiasi ingrandimento
  sv.onpointermove = sv.onpointerdown = e => { const i = Math.max(0, Math.min(n - 1, at(e))); cur.setAttribute('d', `M${x(i)} ${T}V${H - B}`); cur.setAttribute('visibility', 'visible'); rd.innerHTML = say(i); };
  sv.onpointerleave = () => { cur.setAttribute('visibility', 'hidden'); rd.innerHTML = say(o.mark >= 0 ? o.mark : n - 1); };
  if (o.pick) { sv.style.cursor = 'pointer'; sv.onclick = e => o.pick(Math.max(0, Math.min(n - 1, at(e)))); }
}
const rng = s => s.lo != null && s.hi > s.lo && s.p != null ? `<div class="rng"><i style="left:${Math.max(0, Math.min(100, (s.p - s.lo) / (s.hi - s.lo) * 100))}%"></i></div>` : '–';
/* storico giornaliero dei titoli fuori da portafoglio e seguiti: parte da storico.json, si aggiorna da tre fogli Google di supporto */
const XID = ['1Rg6TI_gdSaoHlwXIL5dMBnSZdVKv2aVFfykcP21DzpA', '1C37LEXXm3hw_74127nVh2I_XfrlgNP0HnFBo1RtJSIk', '1VYH04V_yWgWL-RuCuIPTDXjpDKou4-EzUuGr4R2YWPE'];
let X = {}, xok = false, xv = 0; const isX = n => !!X[n] && D.hist[n] === X[n], last = h => h.d[h.d.length - 1];
const xin = o => { let k = 0; for (const n in o) if (!X[n] || last(o[n]) >= last(X[n])) { if (D && isX(n)) delete D.hist[n]; X[n] = o[n]; k++; } if (k) xv++; return k; };
const xmix = () => { if (D) for (const n in X) if (!D.hist[n]) D.hist[n] = X[n]; };
const slim = d => ({ ...d, hist: Object.fromEntries(Object.entries(d.hist).filter(([n, h]) => h !== X[n])) }); // la copia salvata resta leggera
const idb = f => new Promise((ok, no) => { const r = indexedDB.open('pm', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onerror = () => no(r.error); r.onsuccess = () => { const t = r.result.transaction('k', 'readwrite'), q = f(t.objectStore('k')); t.oncomplete = () => { ok(q.result); r.result.close(); }; t.onerror = () => no(t.error); }; });
async function xload() {
  try { const o = await (await fetch('storico.json')).json(), r = {}; for (const n in o) { const q = o[n], e = q.c.map(() => null); let t = q.b; r[n] = { d: [t, ...q.d.map(k => t += k)].map(k => new Date(k * 864e5).toISOString().slice(0, 10)), o: q.o || e, h: q.h || e, l: q.l || e, c: q.c, v: q.v || e }; } xin(r); } catch { }
  try { const o = await limit(idb(k => k.get('x')), 4000); if (o) xin(o); } catch { }
  xok = true; xshow();
}
function xshow() { xmix(); relive(); redraw(); if (page === 'simula') cvDraw(); if (page === 'istituzioni') istituzioni(); if (page === 'rotazione') rotazione(); }
async function xref(mcp, quiet) {
  let k = 0; for (let i = 0; i < XID.length; i++) {
    if (!quiet) status(`Aggiorno lo storico degli altri titoli… ${i + 1} di ${XID.length}`);
    try { const b = findB64(await mcp.callTool(S, 'download_file_content', { fileId: XID[i], exportMimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); await new Promise(q => setTimeout(q, 30)); k += xin(PM.parseHist(XLSX, XLSX.read(b, { type: 'base64', sheets: ['Dati'], cellFormula: false, cellHTML: false }), D.stocks)); } catch { }
  }
  if (k) { try { await limit(idb(q => q.put(X, 'x')), 4000); } catch { } xshow(); }
}
// elenco dei titoli per Analisi e Stato economico: prima il portafoglio, poi tutti gli altri per settore come in Titoli
function pickList(ok) {
  const o = s => `<option value="${esc(s.n)}" ${s.n === st.an ? 'selected' : ''} ${ok(s) ? '' : 'disabled'}>${s.star && !s.own ? '★ ' : ''}${esc(s.n)}${ok(s) ? '' : xok ? ' (dati non disponibili)' : ' (carico…)'}</option>`, g = (l, a) => a.length ? `<optgroup label="${esc(l)}">${a.map(o).join('')}</optgroup>` : '', rest = D.stocks.filter(s => !s.own);
  return g('In portafoglio', own().sort((a, b) => (b.val || 0) - (a.val || 0))) + [...new Set(rest.map(s => s.sec))].map(c => g(c, rest.filter(s => s.sec === c))).join('');
}
const mini = s => D.hist[s.n] && !(isX(s.n) && D.mini && D.mini[s.n]) ? D.hist[s.n].c.slice(-126) : D.mini && D.mini[s.n] || null, trend = s => { const v = mini(s); return v ? v[v.length - 1] / v[0] - 1 : null; };
const spark = s => {
  const v = mini(s); if (!v) return '–';
  const a = Math.min(...v), b = Math.max(...v);
  return `<svg viewBox="0 0 96 28" aria-hidden="true"><path fill="none" stroke="var(--${v[v.length - 1] >= v[0] ? 'up' : 'dn'})" stroke-width="1.5" d="M${v.map((c, i) => (i / (v.length - 1) * 96).toFixed(1) + ' ' + (26 - (c - a) / (b - a || 1) * 24).toFixed(1)).join('L')}"/></svg>`;
};

/* ---------- tabelle ---------- */
// colonna: [titolo, r => html, r => valore per ordinare (o null), classe]
const TB = new Map();
function tbl(id, cols, rows, o = {}) { TB.set(id, { cols, rows, o }); return `<div class="tw ${o.tall ? 'tall' : ''}" id="t-${id}" tabindex="0" role="region" aria-label="${esc(o.name || 'Tabella')}">${body(id)}</div>`; }
function body(id) {
  const { cols, rows, o } = TB.get(id), s = st.ts[id]; let a = rows;
  if (s && cols[s.c] && cols[s.c][2]) { const v = cols[s.c][2]; a = [...rows].sort((x, y) => { const p = v(x), q = v(y); if (p == null || p === '') return q == null || q === '' ? 0 : 1; if (q == null || q === '') return -1; return (typeof p === 'string' ? p.localeCompare(q, 'it') : p - q) * s.d; }); }
  let g = null;
  const tr = r => {
    let h = '';
    if (o.group && !s && r[o.group] !== g) { g = r[o.group]; h = `<tr class="g"><td><span>${esc(g)}</span></td><td colspan="${cols.length - 1}"></td></tr>`; }
    return h + `<tr ${o.attr ? o.attr(r) : ''}>${cols.map((c, i) => { const x = c[1](r); return `<td class="${c[3] || ''}">${i === 0 && o.attr ? `<button>${x}</button>` : x === '' || x == null ? '–' : x}</td>`; }).join('')}</tr>`;
  };
  return `<table><thead><tr>${cols.map((c, i) => `<th class="${c[3] || ''}" ${s && s.c === i ? `aria-sort="${s.d > 0 ? 'ascending' : 'descending'}"` : ''}>${c[2] && rows.length > 2 ? `<button data-sort="${id}" data-c="${i}">${c[0]}${s && s.c === i ? (s.d > 0 ? ' ▲' : ' ▼') : ''}</button>` : `<span>${c[0]}</span>`}</th>`).join('')}</tr></thead><tbody>${a.map(tr).join('')}${o.total ? `<tr class="tot">${o.total.map((x, i) => `<td class="${cols[i][3] || ''}">${x}</td>`).join('')}</tr>` : ''}</tbody></table>`;
}
function sortBy(id, c) {
  const s = st.ts[id], first = typeof TB.get(id).cols[c][2](TB.get(id).rows.find(r => TB.get(id).cols[c][2](r) != null) || {}) === 'string' ? 1 : -1;
  st.ts[id] = !s || s.c !== c ? { c, d: first } : s.d === first ? { c, d: -first } : null;
  const el = $('t-' + id), x = el.scrollLeft; el.innerHTML = body(id); el.scrollLeft = x; el.scrollTop = 0;
}
const S_ = s => `data-s="${esc(s.n)}"`;
const nm = s => (s.own ? '● ' : s.star ? '★ ' : '') + esc(s.n);
const num = (f, d = 2) => [r => nf(f(r), d), f, 'r'], per = (f, d = 1) => [r => chg(f(r), d), f, 'r'], str = f => [r => esc(f(r)), f];
const pctCol = per;
const h2 = (t, s = '') => `<div class="head"><h2>${t}</h2><span class="sm mut">${s}</span></div>`;

/* ---------- stato delle Borse: luna, alba, sole, tramonto accanto al nome ---------- */
// orari nell'ora locale della Borsa, in minuti: a preapertura, o apertura, c chiusura, z fine degli scambi dopo la chiusura; m mezza seduta; p pausa
const hm = t => { const [a, b] = t.split(':'); return a * 60 + +b; }, EUH = '2027-01-01 2027-03-26 2027-03-29 2026-12-25';
const BRS = {
  US: { n: 'Wall Street', tz: 'America/New_York', h: ['4:00', '9:30', '16:00', '20:00'], v: ['Premarket', 'Postmarket'], x: '2026-12-25 2027-01-01 2027-01-18 2027-02-15 2027-03-26 2027-05-31 2027-06-18 2027-07-05 2027-09-06 2027-11-25 2027-12-24', m: { '2026-12-24': ['13:00', '17:00'], '2027-11-26': ['13:00', '17:00'] } },
  IT: { n: 'Borsa Italiana', tz: 'Europe/Rome', h: ['8:00', '9:00', '17:30', '17:40'], x: EUH + ' 2026-12-24 2026-12-31', m: { '2027-12-24': ['14:00', '14:05'], '2027-12-31': ['14:00', '14:05'] } },
  EN: { n: 'Euronext', tz: 'Europe/Paris', h: ['7:15', '9:00', '17:30', '17:40'], x: EUH, m: Object.fromEntries(['2026-12-24', '2026-12-31', '2027-12-24', '2027-12-31'].map(d => [d, ['14:00', '14:05']])) },
  DE: { n: 'Xetra', tz: 'Europe/Berlin', h: ['8:50', '9:00', '17:30', '17:35'], x: EUH + ' 2026-12-24 2026-12-31 2027-12-24 2027-12-31', m: {} },
  ES: { n: 'Borsa di Madrid', tz: 'Europe/Madrid', h: ['8:30', '9:00', '17:30', '17:35'], x: EUH, m: Object.fromEntries(['2026-12-24', '2026-12-31', '2027-12-24', '2027-12-31'].map(d => [d, ['14:00', '14:05']])) },
  UK: { n: 'Borsa di Londra', tz: 'Europe/London', h: ['7:50', '8:00', '16:30', '16:40'], x: EUH + ' 2026-12-28 2027-05-03 2027-05-31 2027-08-30 2027-12-27 2027-12-28', m: Object.fromEntries(['2026-12-24', '2026-12-31', '2027-12-24', '2027-12-31'].map(d => [d, ['12:30', '12:40']])) },
  JP: { n: 'Borsa di Tokyo', tz: 'Asia/Tokyo', h: ['8:00', '9:00', '15:30', '15:30'], p: ['11:30', '12:30'], x: '2026-12-31 2027-01-01 2027-01-11 2027-02-11 2027-02-23 2027-03-22 2027-04-29 2027-05-03 2027-05-04 2027-05-05 2027-07-19 2027-08-11 2027-09-20 2027-09-23 2027-10-11 2027-11-03 2027-11-23 2027-12-31', m: {} },
  KR: { n: 'Borsa di Seul', tz: 'Asia/Seoul', h: ['8:30', '9:00', '15:30', '20:00'], v: ['Fase di apertura', 'Scambi dopo la chiusura'], x: '2026-12-25 2026-12-31 2027-01-01 2027-02-08 2027-02-09 2027-03-01 2027-05-03 2027-05-05 2027-05-13 2027-07-19 2027-08-16 2027-09-14 2027-09-15 2027-09-16 2027-10-04 2027-10-11 2027-12-27 2027-12-31', m: {} },
  AU: { n: 'Borsa australiana', tz: 'Australia/Sydney', h: ['7:00', '10:00', '16:00', '16:12'], x: '2026-12-25 2026-12-28 2027-01-01 2027-01-26 2027-03-26 2027-03-29 2027-06-14 2027-12-27 2027-12-28', m: Object.fromEntries(['2026-12-24', '2026-12-31', '2027-12-24', '2027-12-31'].map(d => [d, ['14:10', '14:22']])) },
  CA: { n: 'Borsa di Toronto', tz: 'America/Toronto', h: ['7:00', '9:30', '16:00', '17:00'], x: '2026-12-25 2026-12-28 2027-01-01 2027-02-15 2027-03-26 2027-05-24 2027-07-01 2027-08-02 2027-09-06 2027-10-11 2027-12-27 2027-12-28', m: { '2026-12-24': ['13:00', '13:00'], '2027-12-24': ['13:00', '13:00'] } }
};
const BRK = { NASDAQ: 'US', NYSE: 'US', NYSEARCA: 'US', NYSEAMERICAN: 'US', BIT: 'IT', EPA: 'EN', AMS: 'EN', EBR: 'EN', ELI: 'EN', ETR: 'DE', FRA: 'DE', BME: 'ES', LON: 'UK', TYO: 'JP', KRX: 'KR', KOSDAQ: 'KR', ASX: 'AU', TSE: 'CA', CURRENCY: '24' }, brOf = s => BRK[(s.tk || '').split(':')[0].toUpperCase()] || '', brF = {};
const brT = (tz, t) => { const f = brF[tz] || (brF[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })), p = Object.fromEntries(f.formatToParts(t).map(x => [x.type, x.value])); return { d: `${p.year}-${p.month}-${p.day}`, m: p.hour * 60 + +p.minute }; };
function brDay(b, d) { const w = new Date(d + 'T12:00Z').getUTCDay(); if (w === 0 || w === 6 || b.x.includes(d)) return null; const [a, o, c, z] = b.h.map(hm), m = b.m[d]; return { a, o, c: m ? hm(m[0]) : c, z: m ? hm(m[1]) : z, m: !!m }; }
// stato k: pre, on, post, off; txt = frase con l'ora di chi guarda
function brNow(k, t = Date.now()) {
  if (k === '24') return { k: 'on', txt: 'Sempre aperto, 24 ore su 24' }; const b = BRS[k]; if (!b) return null; t = Math.floor(t / 6e4) * 6e4; const n = brT(b.tz, t), g = brDay(b, n.d), [px, pz] = b.p ? b.p.map(hm) : [0, 0], v = b.v || ['Fase di apertura', 'Fase di chiusura'];
  const ora = (dd, m) => { const d = dAdd(n.d, dd); let q = t + (dd * 1440 + m - n.m) * 6e4; for (let i = 0; i < 2; i++) { const e = brT(b.tz, q); q += (m - e.m + (Date.parse(d) - Date.parse(e.d)) / 6e4) * 6e4; } const D1 = new Date(q), loc = x => x.toLocaleDateString('sv-SE'), h = D1.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }), f = Math.round((Date.parse(loc(D1)) - Date.parse(loc(new Date(t)))) / 864e5); return `${f === 0 ? '' : f === 1 ? 'domani ' : D1.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }) + ' '}alle ${h}`; };
  if (g && n.m >= g.a && n.m < g.o) return { k: 'pre', txt: `${b.n}: ${v[0].toLowerCase()}, apre ${ora(0, g.o)}` };
  if (g && b.p && n.m >= px && n.m < pz && n.m < g.c) return { k: 'off', txt: `${b.n}: pausa pranzo, riapre ${ora(0, pz)}` };
  if (g && n.m >= g.o && n.m < g.c) return { k: 'on', txt: `${b.n}: aperta, chiude ${ora(0, g.c)}${g.m ? ' (seduta corta)' : ''}` };
  if (g && n.m >= g.c && n.m < g.z) return { k: 'post', txt: `${b.n}: ${v[1].toLowerCase()} fino ${ora(0, g.z).replace(/^(?!alle)/, 'a ')}` };
  for (let i = g && n.m < g.a ? 0 : 1; i < 14; i++) { const q = brDay(b, dAdd(n.d, i)); if (q) return { k: 'off', txt: `${b.n}: chiusa, apre ${ora(i, q.o)}` }; } return { k: 'off', txt: `${b.n}: chiusa` };
}
const BRI = { on: '<circle cx="8" cy="8" r="3.4" fill="currentColor"/><path d="M8 .9v2M8 13.1v2M.9 8h2M13.1 8h2M3 3l1.4 1.4M11.6 11.6 13 13M13 3l-1.4 1.4M4.4 11.6 3 13"/>', off: '<path d="M13.4 9.9A6 6 0 0 1 6.1 2.6a6 6 0 1 0 7.3 7.3Z" fill="currentColor" stroke-linejoin="round"/>',
  pre: '<path d="M4.4 11.2a3.6 3.6 0 0 1 7.2 0Z" fill="currentColor"/><path d="M.9 13.9h14.2M1.4 11.2h.8M13.8 11.2h.8M3.2 6.6l.7.7M12.8 6.6l-.7.7M8 5.2V1.4M6.2 3 8 1.2 9.8 3"/>', post: '<path d="M4.4 11.2a3.6 3.6 0 0 1 7.2 0Z" fill="currentColor"/><path d="M.9 13.9h14.2M1.4 11.2h.8M13.8 11.2h.8M3.2 6.6l.7.7M12.8 6.6l-.7.7M8 1.2V5M6.2 3.4 8 5.2l1.8-1.8"/>' };
const BRL = { off: 'chiusa', pre: 'prima dell’apertura', on: 'aperta', post: 'dopo la chiusura' }, brSvg = k => `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true">${BRI[k]}</svg>`;
let brC = {}, brM = 0; const brGet = k => { const m = Math.floor(Date.now() / 6e4); if (m !== brM) { brM = m; brC = {}; } return k in brC ? brC[k] : (brC[k] = brNow(k)); };
const brIcon = s => { const k = brOf(s), x = k && brGet(k); return x ? `<span class="mk ${x.k}" data-mk="${k}" role="img" aria-label="${esc(x.txt)}" title="${esc(x.txt)}">${brSvg(x.k)}</span>` : ''; };
const nmk = s => { const i = brIcon(s), t = nm(s), k = t.lastIndexOf(' ') + 1; return i ? `${t.slice(0, k)}<span class="mkw">${t.slice(k)}${i}</span>` : t; }, brLeg = () => `<p class="xs mut mkl">Borsa: ${['pre', 'on', 'post', 'off'].map(k => `<span><span class="mk ${k}">${brSvg(k)}</span>${BRL[k]}</span>`).join('')}</p>`;
const brLine = s => { const k = brOf(s), x = k && brGet(k); return x ? `<p class="sm mkd">${brIcon(s)}<span data-mkt="${k}">${esc(x.txt)}</span></p>` : ''; };
function brTick() { document.querySelectorAll('[data-mk]').forEach(e => { const x = brGet(e.dataset.mk); if (!x || e.title === x.txt) return; e.title = x.txt; e.setAttribute('aria-label', x.txt); if (!e.classList.contains(x.k)) { e.className = 'mk ' + x.k; e.innerHTML = brSvg(x.k); } }); document.querySelectorAll('[data-mkt]').forEach(e => { const x = brGet(e.dataset.mkt); if (x && e.textContent !== x.txt) e.textContent = x.txt; }); }
setInterval(brTick, 1e4); document.addEventListener('visibilitychange', () => { if (!document.hidden) brTick(); });

/* ---------- fair value e target price calcolati dall'app ---------- */
// Fino a cinque metodi indipendenti sugli stessi conti. Si lavora per rapporti (utile, cassa e debiti divisi per il valore di Borsa), così valuta e numero di azioni non creano errori.
let fvS = {}, fvM = 'val'; try { fvS = JSON.parse(localStorage.getItem('pm-fv')) || {}; } catch { }
const fvCl = (x, a, b) => Math.max(a, Math.min(b, x)), FVSC = { pru: ['Prudente', .6, .015, .85], cen: ['Centrale', 1, 0, 1], ott: ['Ottimista', 1.25, -.01, 1.12] };
const FVN = { dcf: ['Cassa futura', 'la cassa dei prossimi 10 anni e oltre, riportata a oggi'], sto: ['Il suo P/E abituale', 'utile atteso per il P/E che ha avuto di solito'], set: ['P/E del settore', 'utile atteso per il P/E tipico dei concorrenti nella tua lista'], ebi: ['EV/EBITDA del settore', 'guadagni lordi per il multiplo tipico, tolti i debiti'], pat: ['Patrimonio e redditività', 'capitale dei soci, che vale di più se rende di più'], div: ['Dividendi futuri', 'i dividendi attesi, riportati a oggi'], ric: ['Ricavi del settore', 'ricavi per il multiplo tipico: l’unico possibile senza utili'] };
// flusso f (per 1 di valore di Borsa) che cresce di g per 5 anni, poi rallenta fino a gl al decimo anno
function fvFlow(f, g, k, gl) { let v = 0, x = f, d = 1; for (let i = 1; i <= 10; i++) { x *= 1 + (i <= 5 ? g : g + (gl - g) * (i - 5) / 5); d /= 1 + k; v += x * d; } return v + x * (1 + gl) / (k - gl) * d; }
function fvIn(s) { // dati di partenza, prima delle ipotesi
  const c = coV(s); if (s.type !== 'Azione') return { na: 'Fondi, metalli e criptovalute non hanno utili né cassa propri: un fair value di questo tipo non si può calcolare.' };
  if (!c || !(c.mc > 0) || !MOD) return { na: 'I conti di questo titolo non sono ancora arrivati: si caricano da soli mentre l’app è aperta.' };
  const p0 = c.pe > 0 && c.te > 0 ? c.pe * c.te : c.fpe > 0 && c.fe > 0 ? c.fpe * c.fe : s.p; if (!(p0 > 0) || !(s.p > 0)) return { na: 'Manca il prezzo.' }; if (Math.max(p0 / s.p, s.p / p0) > 1.6) return { na: 'Il prezzo è cambiato troppo rispetto a quando sono stati letti i conti (forse un frazionamento o uno scorporo): aspetto i conti aggiornati per non darti un numero sbagliato.' };
  const bank = isBank(s) && c.fcf == null || /banc|assicur/i.test(s.ind || ''), cyc = /^(Energia|Materiali)/.test(s.sec) || /memori/i.test(s.ind || ''), pmS = secMed(s, 'pm'), peak = cyc && (/memori/i.test(s.ind || '') || c.pe > 0 && c.hm > 0 && c.pe < .7 * c.hm); // utili probabilmente al massimo
  const norm = peak && c.pm > 0 && pmS > 0 && c.pm > pmS ? pmS / c.pm : 1; // al massimo del ciclo: utili riportati al margine tipico
  const b = c.beta > 0 ? fvCl(.33 + .67 * c.beta, .7, 1.8) : 1, gs = [c.g, c.eg].filter(x => x != null).map(x => fvCl(x, -.05, .35));
  const g1 = gs.length ? avg(gs) : .03; return { c, p0, bank, cyc, peak, norm, beta: b, g0: peak ? Math.min(g1, .05) : g1, gc: peak && g1 > .05, k0: MOD.rf + b * MOD.erp, gl0: MOD.g };
}
function fvCalc(s, sc = 'cen', own = fvS[s.tk] || {}, I = fvIn(s), set) {
  if (I.na) return I; const { c, p0, bank, cyc, peak, norm } = I, S = FVSC[sc], g = (own.g ?? I.g0) > 0 ? (own.g ?? I.g0) * S[1] : (own.g ?? I.g0) / S[1], k = Math.max((own.k ?? I.k0) + S[2], .055), gl = Math.min(own.gl ?? I.gl0, k - .03), M = {}, no = [];
  const mc = c.mc, ni = c.ni > 0 ? c.ni / mc * norm : null, fc = c.fcf != null ? c.fcf / mc * (c.fcf > 0 ? norm : 1) : null, nd = !bank && c.ev != null ? (c.ev - mc) / mc : 0, eb = c.ebitda > 0 ? c.ebitda / mc * norm : null;
  const fe = peak && c.fe > 0 && c.te > 0 ? Math.min(c.fe, c.te) * norm : c.fe > 0 ? c.fe * norm : c.te > 0 && !(c.fe <= 0) ? c.te * norm : null, sg = secMed(s, 'g'), ad = sg != null && c.g != null ? fvCl(1 + 1.5 * (fvCl(c.g, -.1, .5) - sg), .7, 1.4) : 1;
  const roe = c.roic > 0 && !bank ? Math.min(c.roic, 1) : c.roe > 0 ? Math.min(c.roe, 1) : .12, free = ni != null ? ni * (1 - fvCl(Math.max((g + gl) / 2, 0) / Math.max(roe, .05), 0, .7)) : null; // utile che resta dopo aver finanziato la crescita
  const base = bank ? free : fc > 0 ? free != null ? (fc + free) / 2 : fc : free;
  if (base > 0) M.dcf = p0 * (fvFlow(base, g, k, gl) + Math.max(0, -nd)); else no.push(['dcf', 'oggi non genera né utili né cassa']);
  if (fe > 0 && c.hm > 0) M.sto = fe * fvCl(c.hm, 6, peak ? 15 : 40) * S[3] / (1 + k); else no.push(['sto', fe > 0 ? 'manca il P/E degli anni passati' : 'non ha utili attesi']);
  const m1 = secMed(s, 'fpe'); if (fe > 0 && m1) M.set = fe * fvCl(m1 * ad, 6, 40) * S[3]; else no.push(['set', fe > 0 ? 'troppo pochi concorrenti in lista' : 'non ha utili attesi']);
  if (!bank) { const m2 = secMed(s, 'eveb'); if (eb > 0 && m2) { const v = p0 * (eb * fvCl(m2 * ad, 4, 28) * S[3] - nd); if (v > 0) M.ebi = v; else no.push(['ebi', 'i debiti superano il valore stimato']); } else no.push(['ebi', 'non ha guadagni lordi']); }
  if (bank && c.pb > 0 && c.roe > 0 && c.roe < .3) M.pat = p0 / c.pb * fvCl((c.roe - gl) / (k - gl), .3, 4) * S[3];
  if (c.dy > .02 && c.pay > 0 && c.pay < 1 && (s.sec === 'Utility' || !(fc > 0))) M.div = p0 * fvFlow(c.dy, Math.min(Math.max(c.eg ?? g, 0), .08) * S[1], k, gl);
  if (!Object.keys(M).length || !(fe > 0) && !(base > 0) && !M.ebi) { const m3 = secMed(s, 'evs'); if (m3 && c.rev > 0) { const v = p0 * (c.rev / mc * fvCl(m3 * ad, .5, 12) * S[3] - nd); if (v > 0) M.ric = v; } }
  const W = { dcf: bank ? .2 : .4, sto: .25, set: .15, ebi: .2, pat: .3, div: .25, ric: .3 }, ks = Object.keys(M); if (!ks.length && !set) return { ...I, na: 'Con i conti attuali nessun metodo dà un risultato sensato: l’azienda non ha utili né ricavi confrontabili.' };
  if (set) set.forEach(x => { if (!(M[x] > 0)) M[x] = p0 * .05; }); // stessi metodi in tutti gli scenari
  const mid = med0(ks.map(x => M[x])), out = set ? ks.filter(x => !set.includes(x)) : ks.length >= 3 ? ks.filter(x => M[x] > mid * 3 || M[x] < mid / 3) : [], ok = set || ks.filter(x => !out.includes(x)), sw = ok.reduce((a, x) => a + W[x], 0);
  const f = Math.exp(ok.reduce((a, x) => a + W[x] * Math.log(M[x]), 0) / sw), lo = Math.min(...ok.map(x => M[x])), hi = Math.max(...ok.map(x => M[x])), dy = Math.min(c.dy || 0, .08), q = own.q ?? .5;
  const f12 = f * (1 + k - dy), tp = s.p * Math.pow(f12 / s.p, q); // fra 12 mesi il prezzo ha percorso una parte q della strada verso il valore
  const why = []; let z = 0; if (ok.length >= 3) z++; else why.push(`solo ${ok.length === 1 ? 'un metodo utilizzabile' : ok.length + ' metodi utilizzabili'}`); if (hi / lo <= 2) z++; else why.push('i metodi danno valori lontani tra loro'); if (c.te > 0) z++; else why.push('negli ultimi 12 mesi non ha fatto utili'); if (!cyc) z++; else why.push('i suoi utili salgono e scendono molto con il ciclo'); if (!(c.fe > 2 * c.te)) z++; else if (c.te > 0) why.push('conta su utili attesi più che doppi'); if (!(c.na < 5)) z++; else why.push('pochi analisti la seguono');
  const xx = f / s.p > 2 || f / s.p < .4; if (xx) why.push('il risultato è molto lontano dal prezzo: spesso vuol dire che i conti di oggi non raccontano tutto');
  const cf = M.ric || z <= 3 ? 0 : z <= 4 ? 1 : 2;
  return { ...I, s, M, W, ok, out, no, f, lo, hi, tp, f12, g, k, gl, q, up: f / s.p - 1, tu: tp / s.p - 1, cf: xx ? 0 : cyc ? Math.min(cf, 1) : cf, xx, why, sw, tan: s.t || c.t || null, dy };
}
// quale crescita spiegherebbe da sola il prezzo di oggi
function fvImp(s, I) { const o = fvS[s.tk] || {}, f = g => { const r = fvCalc(s, 'cen', { ...o, g }, I); return r.M && r.M.dcf ? r.M.dcf : null; }; if (f(0) == null) return null; let a = -.2, b = .6; if (f(a) > s.p) return [-1, a]; if (f(b) < s.p) return [1, b]; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; f(m) < s.p ? a = m : b = m; } return [0, (a + b) / 2]; }
const fvKeep = () => { try { localStorage.setItem('pm-fv', JSON.stringify(fvS)); } catch { } }, FVC = [['bassa', 'dn'], ['media', ''], ['discreta', 'up']];
const fvPos = u => Math.abs(u) < .1 ? 'vicino al' : u > 0 ? 'sotto il' : 'sopra il';
function fvField(s, r, sc) { // ogni metodo su una riga, con il prezzo di oggi come linea
  const ks = Object.keys(FVN).filter(k => r.M[k]), mx = Math.max(s.p, r.f, sc.ott.f, ...r.ok.map(k => r.M[k])) * 1.08, X = v => fvCl(v / mx * 100, 0, 100), row = (t, sub, a, b, m, v, c, off) => `<div class="fvr${off ? ' off' : ''}${c ? ' tot' : ''}"><span><b>${t}</b><span class="xs mut">${sub}</span></span><span class="fvt" aria-hidden="true"><i class="px" style="left:${X(s.p)}%"></i>${a != null ? `<i class="ra" style="left:${X(a)}%;width:${X(b) - X(a)}%"></i>` : ''}<i class="mk1" style="left:${X(m)}%"></i></span><span class="r"><b>${price(v, s.cur)}</b><span class="xs">${off ? 'escluso' : chg(v / s.p - 1, 0)}</span></span></div>`;
  return `<div class="fvf"><div class="fvr h"><span></span><span class="fvt h"><i style="left:${innerWidth < 760 ? fvCl(X(s.p), 26, 74) : fvCl(X(s.p), 10, 90)}%">prezzo di oggi ${price(s.p, s.cur)}</i></span><span></span></div>${ks.map(k => row(FVN[k][0], `${FVN[k][1]}${r.out.includes(k) ? '. Troppo lontano dagli altri' : `. Pesa il ${nf(r.W[k] / r.sw * 100, 0)}%`}`, null, 0, r.M[k], r.M[k], 0, r.out.includes(k))).join('')}${row('Fair value', 'la barra va dallo scenario prudente all’ottimista', sc.pru.f, sc.ott.f, r.f, r.f, 1)}</div>`;
}
let fvT = null, fvK = '';
function fvAll() { const k = D.at + '|' + Object.keys(CO.t).length + JSON.stringify(fvS) + (CO.t[st.an] || {}).at; if (fvT && fvK === k) return fvT; fvK = k; return fvT = D.stocks.map(s => ({ s, r: fvCalc(s) })).filter(x => !x.r.na); }
function valore(force) {
  const el = $('p-valore'); if (!force && el.contains(document.activeElement) && document.activeElement.dataset.fv) return; if (!MOD || !D) { el.innerHTML = '<p>Carico i conti…</p>'; return; }
  const op = [...el.querySelectorAll('details')].map(x => x.open); if (!byN(st.an)) st.an = (D.stocks.find(s => s.own && s.type === 'Azione') || D.stocks[0]).n;
  const s = byN(st.an), I = fvIn(s), r = fvCalc(s), top = `<div class="aw"><select class="fld" id="asel" aria-label="Titolo">${pickList(() => true)}</select><button class="btn" data-ai="${esc(st.an)}">Analisi di Claude</button></div>`;
  let h = `<div>${top}</div>`;
  if (r.na) h += `<div>${h2('Fair value e target price', esc(s.n))}<p style="max-width:75ch">${r.na}</p></div>`;
  else {
    const c = r.c, sc = { pru: fvCalc(s, 'pru', undefined, I, r.ok), cen: r, ott: fvCalc(s, 'ott', undefined, I, r.ok) }, o = fvS[s.tk] || {}, eu = s.pe && s.p && s.cur !== 'EUR' ? v => ` · ${eur(v * s.pe / s.p, 2)}` : () => '', imp = fvImp(s, I), my = Object.keys(o).length;
    h += `<div>${h2('Fair value e target price', `${esc(s.n)} · conti del ${dmy(c.d)}`)}<div class="tiles fvh">${tile('Prezzo di oggi', price(s.p, s.cur), eu(s.p).slice(3))}${tile('Fair value, quanto vale oggi', price(r.f, s.cur), `${chg(r.up, 0)} dal prezzo${eu(r.f)}`)}${tile('Target price a 12 mesi', price(r.tp, s.cur), `${chg(r.tu, 0)} dal prezzo${eu(r.tp)}`)}${tile('Target degli analisti', price(r.tan, s.cur), r.tan ? `${chg(r.tan / s.p - 1, 0)} dal prezzo` : 'non disponibile')}${tile('Affidabilità del calcolo', `<span class="${FVC[r.cf][1]}" style="text-transform:capitalize">${FVC[r.cf][0]}</span>`, `${r.ok.length} ${r.ok.length === 1 ? 'metodo' : 'metodi'} su ${Object.keys(r.M).length} usati`)}</div>
    <p style="max-width:80ch;margin-top:12px">Il prezzo è <b>${fvPos(r.up)} fair value</b>${Math.abs(r.up) < .1 ? '' : ` (${pct(Math.abs(r.up), 0, false)} di differenza)`}. ${s.p < sc.pru.f ? 'È sotto anche allo scenario prudente.' : s.p > sc.ott.f ? 'È sopra anche allo scenario ottimista: per giustificarlo serve più di quanto ipotizzato qui.' : 'È dentro la fascia tra scenario prudente e ottimista.'}${r.tan ? ` ${Math.sign(r.tan / s.p - 1) === Math.sign(r.tu) || Math.abs(r.tu) < .03 ? '' : 'Gli analisti la vedono in modo opposto.'}` : ''}</p>${r.why.length ? `<p class="sm mut" style="max-width:80ch;margin-top:6px">Attenzione: ${r.why.join('; ')}.</p>` : ''}${r.peak ? `<p class="sm mut" style="max-width:80ch;margin-top:6px">È un’azienda ciclica con utili probabilmente vicini al massimo: ${r.norm < 1 ? `ne conto solo il ${pct(r.norm, 0, false)}, per riportarli a un anno normale` : 'uso multipli più bassi'}${r.gc ? ', e non ipotizzo una crescita sopra il 5%' : ''}.</p>` : ''}</div>
    <div>${h2('Come ci arrivo', 'ogni metodo da solo')}${fvField(s, r, sc)}${r.no.length ? `<p class="xs mut" style="margin-top:8px">Non usati: ${r.no.map(x => `${FVN[x[0]][0].toLowerCase()} (${x[1]})`).join('; ')}.</p>` : ''}</div>
    <div class="two"><div>${h2('Tre scenari')}<div class="tw"><table><thead><tr><th><span>Scenario</span></th><th class="r"><span>Crescita</span></th><th class="r"><span>Rendimento chiesto</span></th><th class="r"><span>Fair value</span></th><th class="r"><span>Target 12 mesi</span></th></tr></thead><tbody>${Object.keys(FVSC).map(k => `<tr><td>${FVSC[k][0]}</td><td class="r">${pct(sc[k].g, 1)}</td><td class="r">${P1(sc[k].k)}</td><td class="r">${price(sc[k].f, s.cur)} ${chg(sc[k].up, 0)}</td><td class="r">${price(sc[k].tp, s.cur)} ${chg(sc[k].tu, 0)}</td></tr>`).join('')}</tbody></table></div></div>
    <div>${h2('Cosa si aspetta il prezzo di oggi')}<p>${!imp ? 'Senza utili né cassa non si può ricavare la crescita che il prezzo dà per scontata.' : imp[0] === 1 ? 'Per giustificare il prezzo con la sola cassa futura non basterebbe una crescita del <b>60%</b> l’anno per 5 anni: il mercato scommette su utili molto più alti di quelli di oggi.' : imp[0] === -1 ? 'Il prezzo sarebbe giustificato anche con cassa in calo del <b>20%</b> l’anno per 5 anni: il mercato teme un forte peggioramento, oppure i conti di oggi sono eccezionali.' : `Il prezzo sconta una crescita del <b>${pct(imp[1], 0)}</b> l’anno per 5 anni. Io ne ipotizzo ${pct(r.g, 0)}${c.g != null ? `; gli analisti vedono i ricavi a ${pct(c.g, 0)}${c.eg != null ? ` e gli utili a ${pct(c.eg, 0)}` : ''}` : ''}.`}</p>${imp && !imp[0] ? `<p class="sm mut" style="margin-top:6px">${imp[1] > r.g + .03 ? 'Il mercato è più ottimista del calcolo.' : imp[1] < r.g - .03 ? 'Il mercato è più prudente del calcolo.' : 'Mercato e calcolo la pensano allo stesso modo.'} Conta solo il metodo della cassa.</p>` : ''}</div></div>
    <div>${h2('Prova con le tue ipotesi', my ? 'stai usando ipotesi tue per questo titolo' : 'valori di partenza')}<div class="par">${[['g', 'Crescita per 5 anni, % l’anno', r.g], ['k', 'Rendimento chiesto, % l’anno', r.k], ['gl', 'Crescita per sempre, % l’anno', r.gl]].map(([k, l, v]) => `<label>${l}<input class="fld" inputmode="decimal" data-fv="${k}" value="${nf(v * 100, 1)}"></label>`).join('')}</div>
      <p class="sm" style="margin-bottom:6px">In 12 mesi il prezzo si avvicina al fair value:</p>${seg('fv-q', [[.25, 'poco'], [.5, 'a metà strada'], [1, 'del tutto']], r.q)}<p class="xs mut" id="fvmsg" role="status" style="margin-top:8px;max-width:80ch">La crescita cambia la cassa futura. Il rendimento chiesto è quanto pretendi per correre il rischio: più è alto, meno vale l’azienda oggi.</p>${my ? '<button class="btn ghost" id="fvre" style="margin-top:8px">Torna ai valori di partenza</button>' : ''}
      <h3 style="margin-top:18px">Fair value se cambi crescita e rendimento chiesto</h3><div class="tw"><table class="fvg"><thead><tr><th><span>Crescita</span></th>${[-.02, -.01, 0, .01, .02].map(d => `<th class="r"><span>${P1(Math.max(r.k + d, .055))}</span></th>`).join('')}</tr></thead><tbody>${[-.1, -.05, 0, .05, .1].map(a => `<tr><td>${pct(r.g + a, 0)}</td>${[-.02, -.01, 0, .01, .02].map(d => { const q = fvCalc(s, 'cen', { ...o, g: r.g + a, k: r.k + d }, I, r.ok); return `<td class="r${!a && !d ? ' me' : ''}"><span class="${cl(q.up)}">${nf(q.f, q.f >= 1000 ? 0 : 2)}</span></td>`; }).join('')}</tr>`).join('')}</tbody></table></div><p class="xs mut" style="margin-top:6px">In verde i valori sopra il prezzo di oggi, in rosso quelli sotto. Al centro l’ipotesi attuale.</p></div>`;
  }
  const A = fvAll();
  h += `<div>${h2('Tutti i titoli', `${A.length} azioni, premi una colonna per ordinare`)}${tbl('fvt', [['Titolo', q => nm(q.s), q => q.s.n], ['Prezzo', q => price(q.s.p, q.s.cur), null, 'r'], ['Fair value', q => price(q.r.f, q.s.cur), null, 'r'], ['Differenza', q => chg(q.r.up, 0), q => q.r.up, 'r'], ['Target 12 mesi', q => price(q.r.tp, q.s.cur), null, 'r'], ['Target %', q => chg(q.r.tu, 0), q => q.r.tu, 'r'], ['Analisti %', q => q.r.tan ? chg(q.r.tan / q.s.p - 1, 0) : '–', q => q.r.tan ? q.r.tan / q.s.p - 1 : null, 'r'], ['Affidabilità', q => `<span class="${FVC[q.r.cf][1]}">${FVC[q.r.cf][0]}</span>`, q => q.r.cf], ['Crescita usata', q => pct(q.r.g, 0), q => q.r.g, 'r'], ['Rendimento chiesto', q => P1(q.r.k), q => q.r.k, 'r']], [...A].sort((a, b) => (b.s.own ? 1 : 0) - (a.s.own ? 1 : 0) || b.r.cf - a.r.cf || b.r.up - a.r.up), { tall: 1, name: 'Fair value di tutti i titoli', attr: q => `data-fs="${esc(q.s.n)}"` })}</div>
  <div><details><summary>Come funziona il calcolo</summary><p><b>Fair value.</b> È una stima di quanto vale l’azienda oggi, media di più metodi: la cassa futura (peso maggiore), il P/E che il titolo ha avuto di solito, il P/E e l’EV/EBITDA dei concorrenti nella tua lista. Per banche e assicurazioni conta il patrimonio, per chi vive di dividendi anche quelli. Un metodo che dà oltre il triplo o meno di un terzo degli altri viene escluso.</p><p><b>Target price.</b> Porto il fair value avanti di 12 mesi, poi ipotizzo che il prezzo percorra solo metà della distanza: il mercato raramente corregge tutto in un anno.</p><p><b>Rendimento chiesto.</b> Tasso del decennale USA (${P1(MOD.rf)}) più un premio del ${P1(MOD.erp)}, maggiore per i titoli che oscillano di più. Vale anche per i titoli europei, ed è una scelta prudente.</p><p><b>Limiti.</b> Piccole differenze di crescita o di tasso spostano molto il risultato. Aziende in perdita, molto giovani o cicliche escono spesso con numeri estremi: guarda l’affidabilità. Non conosce prodotti nuovi, cause legali o fusioni. Non ho verificato su dati passati se questi target si avverano: è un punto di partenza per ragionare, non un consiglio.</p></details></div>`;
  el.innerHTML = h; $('asel').value = st.an; el.querySelectorAll('details').forEach((x, i) => { if (op[i]) x.open = true; });
}
function fvSet(k, v) { const s = byN(st.an); fvS[s.tk] = { ...(fvS[s.tk] || {}), [k]: v }; fvKeep(); const y = scrollY; valore(1); scrollTo(0, y); }
document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.fv; if (!k) return; const v = pnum(e.target.value), [a, b] = { g: [-30, 80], k: [5.5, 30], gl: [0, 4] }[k]; if (!(v >= a && v <= b)) { e.target.setAttribute('aria-invalid', 'true'); $('fvmsg').innerHTML = `<span class="dn">Scrivi un numero tra ${nf(a, a % 1 ? 1 : 0)} e ${nf(b, 0)}.</span>`; return; } fvSet(k, v / 100); });
document.addEventListener('click', e => { if (e.target.id === 'fvre') { delete fvS[byN(st.an).tk]; fvKeep(); const y = scrollY; valore(1); return scrollTo(0, y); } const t = e.target.closest('[data-fs]'); if (t) { setAn(t.dataset.fs); scrollTo(0, 0); } });
/* ---------- cruscotto ---------- */
const own = () => D.stocks.filter(s => s.own).sort((a, b) => (b.val || 0) - (a.val || 0));
// costo e guadagno in euro: se il prezzo medio è in valuta estera si usa il cambio di oggi
const costOf = (s, q = s.q, pm = s.pm, pc = s.pc) => q && pm && s.pe && (pc === 'EUR' || s.p) ? q * pm * (pc === 'EUR' ? 1 : s.pe / s.p) : null, plOf = s => { const c = s.own ? costOf(s) : null; return c && s.val != null ? s.val - c : null; }, plpOf = s => { const c = s.own ? costOf(s) : null; return c && s.val != null ? s.val / c - 1 : null; };
const eurS = x => x == null ? '–' : nf(x, 0, { signDisplay: 'exceptZero' }) + ' €';
const gain = s => s.val == null || s.d == null ? null : s.val * s.d / (1 + s.d);
function secStats() {
  const m = new Map(); D.stocks.forEach(s => { if (!m.has(s.sec)) m.set(s.sec, []); m.get(s.sec).push(s); });
  return [...m].map(([n, a]) => ({ n, a, d: avg(a.map(s => s.d)), off: avg(a.map(s => s.off)), pot: avg(a.map(s => s.pot)), m1: avg(a.map(s => s.m1)), val: a.reduce((t, s) => t + (s.own ? s.val || 0 : 0), 0) }));
}
const cnt = (a, k, v) => a.filter(s => s[k] === v).length;
function secTable(id) {
  const x = secStats(), mx = Math.max(...x.map(s => Math.abs(s.d || 0)), .001), V = own().reduce((a, s) => a + (s.val || 0), 0);
  return tbl(id, [
    ['Settore', r => esc(r.n), r => r.n], ['Titoli', r => r.a.length, r => r.a.length, 'r'], ['Oggi', ...per(r => r.d, 2)],
    ['Ribasso ◄ ► Rialzo', r => `<span class="div" style="display:block"><i style="${r.d >= 0 ? 'left:50%' : 'right:50%'};width:${Math.abs(r.d || 0) / mx * 50}%;background:var(--${r.d >= 0 ? 'up' : 'dn'})"></i></span>`, null],
    ['1 mese', ...per(r => r.m1)], ['Dal max', ...per(r => r.off)], ['Potenziale', ...per(r => r.pot)], ['Con target', r => r.a.filter(s => s.t != null).length, r => r.a.filter(s => s.t != null).length, 'r'],
    ['Nel tuo portafoglio', r => r.val ? eur(r.val) : '–', r => r.val, 'r'], ['Peso', r => r.val ? pct(r.val / V, 1, false) : '–', r => r.val, 'r']
  ], x, { attr: r => `data-sec="${esc(r.n)}"`, name: 'Settori' });
}
const vuoto = () => `<div style="max-width:60ch;padding:8px 0 28px"><p class="big" style="font-size:34px">Aggiungi i tuoi titoli</p><p style="margin:10px 0 16px">Apri un titolo e segnalo come «In portafoglio», poi scrivi quante quote hai. Da lì l’app calcola valore, rischio e scenari.</p><button class="btn" data-p="titoli">Vai ai titoli</button></div>`;
function cruscotto() {
  const o = own(), V = o.reduce((a, s) => a + (s.val || 0), 0), G = o.reduce((a, s) => a + (gain(s) || 0), 0), pz = o.filter(s => plOf(s) != null), PL = pz.reduce((a, s) => a + plOf(s), 0), PC = pz.reduce((a, s) => a + costOf(s), 0);
  const fol = D.stocks.filter(s => s.star && !s.own).sort((a, b) => (b.pot ?? -9) - (a.pot ?? -9));
  const mine = [...o, ...fol].filter(s => s.d != null).sort((a, b) => b.d - a.d), best = mine[0], worst = mine[mine.length - 1];
  const base = [['Titolo', nmk, r => r.n], ['Prezzo €', ...num(r => r.pe)], ['Oggi', ...per(r => r.d, 2)]];
  const rest = [['1 mese', ...per(r => r.m1)], ['6 mesi', ...per(r => r.m6)]], end = [['Range 52 sett.', rng, r => r.hi > r.lo ? (r.p - r.lo) / (r.hi - r.lo) : null], ['Dal max', ...per(r => r.off)], ['Target', r => price(r.t, r.cur), null, 'r'], ['Potenziale', ...per(r => r.pot)], ['Consenso', ...str(r => r.cons)], ['Rischio geo.', ...str(r => r.risk)]];
  $('p-cruscotto').innerHTML = (o.length ? '' : vuoto()) + `
  <div class="tiles">${tile('Valore portafoglio', eur(V), '')}${tile('Portafoglio oggi', chg(V - G ? G / (V - G) : null, 2), nf(G, 0, { signDisplay: 'exceptZero' }) + ' €, sul peso reale')}${pz.length ? tile('Guadagno totale', `<span class="${cl(PL)}">${eurS(PL)}</span>`, `${pct(PL / PC)} su ${eur(PC)} pagati${pz.length < o.length ? `, mancano ${o.length - pz.length} prezzi medi su ${o.length}` : ''}`) : o.length ? tile('Guadagno totale', '–', 'inserisci i prezzi medi') : ''}${tile('Media dei tuoi titoli', chg(avg(o.map(s => s.d)), 2), 'ognuno pesa uguale')}${tile('Seguiti oggi', chg(avg(D.stocks.filter(s => s.star).map(s => s.d)), 2), 'media')}${tile('Mercato oggi', chg(avg(D.stocks.map(s => s.d)), 2), D.stocks.length + ' titoli')}${tile('1 € in dollari', nf(D.fx, 4), '')}${best ? tile('▲ Il migliore', chg(best.d, 2), esc(best.n)) + tile('▼ Il peggiore', chg(worst.d, 2), esc(worst.n)) : ''}</div>
  <div class="cp"><div><div class="head"><h2>Valore del portafoglio</h2>${seg('per', PER, st.per)}</div><p class="xs mut">In euro, con le quantità di oggi.</p>${selNote()}${adesso()}<div class="chart" id="c-port"></div></div><div id="evp">${evPort()}</div></div>
  <div><div class="head"><h2>● In portafoglio</h2><span class="sm mut" style="margin-right:auto">${o.length} titoli</span><button class="btn ghost" id="po-open">Quantità e prezzi medi</button></div>${brLeg()}${tbl('own', [...base, ['Valore €', ...num(r => r.val, 0)], ['Peso', r => pct((r.val || 0) / V, 1, false), r => r.val, 'r'], ['Oggi in €', r => { const g = gain(r); return `<span class="${cl(g)}">${nf(g, 0, { signDisplay: 'exceptZero' })}</span>`; }, gain, 'r'], ['Prezzo medio', r => r.pm ? price(r.pm, r.pc) : '<span class="mut">manca</span>', null, 'r'], ['Guadagno €', r => { const g = plOf(r); return g == null ? '–' : `<span class="${cl(g)}">${nf(g, 0, { signDisplay: 'exceptZero' })}</span>`; }, plOf, 'r'], ['Guadagno %', ...per(plpOf)], ...rest, ['Grafico 6 mesi', spark, null], ...end, ['Quantità', r => nf(r.q, 0, { maximumFractionDigits: 4 }), r => r.q, 'r']], o, { attr: S_, name: 'Titoli in portafoglio', total: ['Totale', '', chg(V - G ? G / (V - G) : null, 2), nf(V, 0), '100%', nf(G, 0, { signDisplay: 'exceptZero' }), '', pz.length ? nf(PL, 0, { signDisplay: 'exceptZero' }) : '', pz.length ? chg(PL / PC) : '', '', '', '', '', '', '', '', '', '', ''] })}</div>
  <div>${h2('★ Titoli che segui', fol.length + ' titoli')}${tbl('fol', [...base, ...rest, ['Grafico 6 mesi', spark, null], ...end], fol, { attr: S_, name: 'Titoli seguiti' })}</div>
  <div>${h2('Settori oggi', 'media dei titoli in lista')}${secTable('sec1')}</div>`;
  portChart(); simDraw();
}
function portChart() { const S = D.series; chart('c-port', { t: 'Valore del portafoglio', d: S.date.slice(-st.per), l: [{ v: S.port.slice(-st.per), n: 'Valore' }], f: v => eur(v), h: 240 }); }

/* ---------- titoli ---------- */
const SETS = { all: ['Tutti', () => 1], own: ['● Portafoglio', s => s.own], star: ['★ Seguiti', s => s.star] };
const COL = {
  fav: ['★', r => `<button class="pk ${r.star ? 'on' : ''}" data-fav="${esc(r.n)}" aria-pressed="${!!r.star}" aria-label="Segui ${esc(r.n)}">${r.star ? '★' : '☆'}</button>`, r => r.star ? 1 : 0, 'pkc'], mine: ['●', r => `<button class="pk ${r.own ? 'on' : ''}" data-mine="${esc(r.n)}" aria-pressed="${!!r.own}" aria-label="${esc(r.n)} nel portafoglio">${r.own ? '●' : '○'}</button>`, r => r.own ? 1 : 0, 'pkc'],
  p: ['Prezzo', r => nf(r.p, r.p >= 10000 ? 0 : 2), null, 'r'], cur: ['Valuta', ...str(r => r.cur)], d: ['Oggi', ...per(r => r.d, 2)], g: ['Grafico 6 mesi', spark, trend], pe: ['Prezzo €', ...num(r => r.pe)], m1: ['1 mese', ...per(r => r.m1)],
  lo: ['Min 52 sett.', r => nf(r.lo, r.lo >= 10000 ? 0 : 2), null, 'r'], hi: ['Max 52 sett.', r => nf(r.hi, r.hi >= 10000 ? 0 : 2), null, 'r'], rng: ['Range 52 sett.', rng, r => r.hi > r.lo ? (r.p - r.lo) / (r.hi - r.lo) : null], off: ['Dal max', ...per(r => r.off)],
  ratio: ['P/E', ...num(r => r.ratio, 1)], cap: ['Capitalizz. mld $', ...num(r => r.cap, 1)], size: ['Dimensione', ...str(r => r.size)],
  t: ['Target medio', r => nf(r.t, r.t >= 10000 ? 0 : 2), null, 'r'], tlo: ['Target min', r => nf(r.tlo, r.tlo >= 10000 ? 0 : 2), null, 'r'], thi: ['Target max', r => nf(r.thi, r.thi >= 10000 ? 0 : 2), null, 'r'], pot: ['Potenziale', ...per(r => r.pot)], cons: ['Consenso', ...str(r => r.cons)], na: ['Analisti', ...num(r => r.na, 0)], td: ['Data target', r => dmy(r.td), r => r.td],
  risk: ['Rischio geo.', r => esc(r.risk), r => ({ Basso: 1, Medio: 2, Alto: 3 }[r.risk] ?? null)], wind: ['Vento geo.', ...str(r => r.wind)], q: ['Quantità', r => nf(r.q, 0, { maximumFractionDigits: 4 }), r => r.q, 'r'], val: ['Valore €', ...num(r => r.val, 0)],
  type: ['Tipo', ...str(r => r.type)], ind: ['Industria', r => `<span>${esc(r.ind)}</span>`, r => r.ind, 'c s'], country: ['Paese', ...str(r => r.country)], why: ['Perché (1° sem. 2027)', r => r.why ? `<span>${esc(r.why)}</span>` : '–', null, 'c'], note: ['Note', r => r.note ? `<span>${esc(r.note)}</span>` : '–', null, 'c']
};
const VIEWS = { all: ['Vista completa', Object.keys(COL).filter(k => !['country', 'why', 'note'].includes(k))], price: ['Solo prezzi', ['fav', 'mine', 'p', 'cur', 'd', 'g', 'pe', 'm1', 'lo', 'hi', 'rng', 'off', 'cap', 'size', 'ratio']], tgt: ['Solo analisti', ['fav', 'mine', 'p', 'cur', 'g', 't', 'tlo', 'thi', 'pot', 'cons', 'na', 'td', 'note']], geo: ['Solo geopolitica', ['fav', 'mine', 'd', 'g', 'risk', 'wind', 'country', 'why']] };
/* ---------- Big movers: titoli che nell'ultima seduta si sono mossi molto più del solito ---------- */
const SUBT = [['titoli', 'Tutti i titoli'], ['movers', 'Big movers']], MVS = [['u', 'insolito'], ['3', 'oltre 3%'], ['5', 'oltre 5%'], ['10', 'oltre 10%']]; let mvS = 'u'; try { const v = localStorage.getItem('pm-mv'); if (MVS.some(x => x[0] === v)) mvS = v; } catch { }
const mvC = new Map(); // oscillazione normale di una seduta, senza contare l'ultima
function mvSd(s) { const h = D.hist[s.n]; if (!h || h.c.length < 40) return null; const k = s.n + h.c.length + h.d[h.d.length - 1]; if (!mvC.has(k)) mvC.set(k, cvSd(h.c, h.c.length - 2, Math.min(60, h.c.length - 3)) || null); return mvC.get(k); }
const mvX = s => { const q = mvSd(s); return q && s.d != null ? Math.abs(s.d) / q : null; };
const mvIs = s => { if (s.d == null || !isFinite(s.d)) return 0; const a = Math.abs(s.d), x = mvX(s), ok = mvS === 'u' ? a >= .07 || (x == null ? a >= .03 : x >= 1.5 && a >= .015) : a >= +mvS / 100; return ok ? Math.sign(s.d) : 0; };
const mvA = s => `${S_(s)} class="${{ 1: 'mu', '-1': 'md' }[mvIs(s)] || ''}"`;
function mvDay(s) { const k = brOf(s), b = BRS[k]; const T = Date.parse(D.at) || Date.now(); if (!b) return new Date(T).toLocaleDateString('sv-SE'); const n = brT(b.tz, T) /* la seduta a cui si riferiscono i prezzi */; let d = n.d; for (let i = 0; i < 12; i++) { const g = brDay(b, d); if (g && (d < n.d || n.m >= g.o)) return d; d = dAdd(d, -1); } return n.d; }
function mvCtx(s) { const v = f => { const a = D.stocks.filter(q => q !== s && q.type === 'Azione' && q.d != null && f(q)).map(q => q.d); return a.length >= 4 ? med0(a) : null; }, d = mvDay(s), c = CL.t[s.n] || {}, e = [c.l, c.e].find(q => q && Math.abs(Date.parse(q) - Date.parse(d)) <= 4 * 864e5), h = D.hist[s.n], i = h && h.v ? h.d.indexOf(d) : -1, m = i > 50 ? med0(h.v.slice(i - 50, i).filter(x => x > 0)) : 0; return { d, set: v(q => q.sec === s.sec), tot: v(() => true), e, v: m && h.v[i] ? h.v[i] / m : null }; }
function mvHint(s, c) { const o = [], g = Math.sign(s.d); if (c.e) o.push(`trimestrale ${c.e > c.d ? 'in arrivo' : 'appena uscita'}, il ${dm(c.e)}`); if (c.set != null) o.push(Math.sign(c.set) === g && Math.abs(c.set) >= Math.abs(s.d) * .4 ? `si muove con tutto il settore (${pct(c.set, 1)})` : `il settore fa ${pct(c.set, 1)}: riguarda soprattutto lei`); if (c.v >= 1.8) o.push(`volumi ${nf(c.v, 1)} volte il normale`); return o.join('; ') || 'nessun indizio nei dati dell’app'; }
const mvRe = /^Perché si è mosso del ([+-−]?[\d,.]+)% \((\d\d\/\d\d\/\d{4})\)/, mvQ = (s, d) => `Perché si è mosso del ${nf(s.d * 100, 1, { signDisplay: 'exceptZero' })}% (${dmy(d)})?`;
const mvOld = (s, d) => { const v = cleanAi(AI[s.n]); return v && v.chat.find(c => { const m = mvRe.exec(c.q); return m && m[2] === dmy(d) && Math.abs(pnum(m[1].replace('−', '-').replace('+', '')) - s.d * 100) < 2; }); };
function mvWhy(n) {
  const s = byN(n); if (!s) return; if ($('dlg').open) $('dlg').close(); const c = mvCtx(s), q = mvQ(s, c.d), old = mvOld(s, c.d), x = mvX(s); aiOpen(n); const end = () => { const l = [...$('ai').querySelectorAll('.aq')].filter(a => mvRe.test(a.querySelector('.q').textContent)).pop(); if (l) l.scrollIntoView({ block: 'start' }); };
  if (old) return end(); if (aiRun) { if (aiRun.n !== n) { aiMsg = 'Sto finendo un’altra analisi: quando è pronta premi di nuovo il tasto.'; const p = $('aib'); if (p) p.insertAdjacentHTML('afterbegin', `<p class="note">${aiMsg}</p>`); } return; }
  const p = v => pct(v, 1);
  aiGo(q, `Oggi è il ${today()}. Sei l'analista dentro l'app personale di un investitore privato. ${s.n} (${s.tk}) si è mosso del ${p(s.d)} nella seduta del ${dmy(c.d)}. Devi capire perché.

Dati dell'app:
- ${aiData(s)}
- Movimento della seduta: ${p(s.d)}${x ? `, ${nf(x, 1)} volte la sua oscillazione normale di un giorno` : ''}
- Settore (${s.sec}) nella stessa seduta: ${c.set == null ? 'non disponibile' : p(c.set)}; tutti i titoli seguiti: ${c.tot == null ? 'non disponibile' : p(c.tot)}
- Volumi: ${c.v ? nf(c.v, 1) + ' volte il normale' : 'non disponibili'}; trimestrale vicina: ${c.e ? dmy(c.e) : 'nessuna'}

Cerca sul web le notizie del ${dmy(c.d)} e del giorno prima e dopo: conti, previsioni, giudizi degli analisti, contratti, cause, indagini, vendite dei dirigenti, aumenti di capitale, notizie di settore, tassi e materie prime. Una causa vale solo se la trovi in una fonte e la data coincide. Se non trovi una notizia, scrivilo chiaramente e non inventare una spiegazione.

Scrivi in italiano semplice, frasi brevi, circa 250 parole, senza premesse, con questi titoli "## ":
## In breve
## Che cosa è successo
(ogni causa con la data e, tra parentesi, "confermata" oppure "probabile")
## Colpa sua, del settore o del mercato?
## È un fatto che dura o una reazione del momento?
## Che cosa guardare adesso
Presenta sia la lettura positiva sia quella negativa. Non dire di comprare o vendere.`);
}
function movers() {
  const el = $('p-movers'), R = D.stocks.filter(s => mvIs(s)).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)), up = R.filter(s => s.d > 0), dn = R.filter(s => s.d < 0), my = R.filter(s => s.own), C = new Map(R.map(s => [s.n, mvCtx(s)])), days = [...new Set([...C.values()].map(c => c.d))].sort(), tot = mvCtx({ sec: '' }).tot;
  el.innerHTML = `<div><div class="head"><h2>Chi si è mosso di più</h2>${seg('mv-s', MVS, mvS)}</div><p class="big">${R.length ? `${R.length} ${R.length === 1 ? 'titolo' : 'titoli'}` : 'Nessun titolo'}</p><p style="max-width:80ch;margin-top:8px"><b class="up">${up.length} in rialzo</b>, <b class="dn">${dn.length} in calo</b>${my.length ? `. Nel tuo portafoglio: ${my.map(s => `${esc(s.n)} ${chg(s.d, 1)}`).join(', ')}` : '. Nessuno è nel tuo portafoglio'}.${tot != null ? ` Il titolo medio della lista ha fatto ${pct(tot, 1)}.` : ''}</p><p class="xs mut" style="margin-top:6px;max-width:85ch">${mvS === 'u' ? '«Insolito» vuol dire almeno una volta e mezza quanto quel titolo si muove di solito in un giorno, oppure oltre il 7%. Così un titolo tranquillo entra anche con un 2-3%, uno agitato solo con un movimento grande.' : `Tutti i titoli che si sono mossi oltre il ${mvS}%, in su o in giù.`} Ultima seduta di ogni Borsa${days.length ? `: ${days.map(dmy).join(' e ')}` : ''}.</p></div>
  <div>${R.length ? tbl('mov', [['Titolo', nmk, s => s.n], ['Movimento', s => `<b class="${cl(s.d)}">${pct(s.d, 1)}</b>`, s => s.d, 'r'], ['Analisi', s => `<button class="btn mvb" data-mv="${esc(s.n)}">${mvOld(s, C.get(s.n).d) ? 'Rivedi il perché' : 'Perché si è mosso?'}</button>`, null], ['Rispetto al solito', s => { const x = mvX(s); return x ? nf(x, 1) + ' volte' : '–'; }, mvX, 'r'], ['Prezzo', s => price(s.p, s.cur), null, 'r'], ['Settore', s => esc(s.sec), s => s.sec], ['Indizi', s => mvHint(s, C.get(s.n)), null, 'w']], R, { attr: mvA, tall: R.length > 12, name: 'Big movers' }) : `<p class="mut" style="padding:20px 0">Con questa soglia nessun titolo si è mosso abbastanza. Prova con «oltre 3%».</p>`}<p class="xs mut" style="margin-top:8px;max-width:85ch">Il tasto apre l’analisi: Claude cerca le notizie di quel giorno e distingue le cause confermate da quelle solo probabili. Conta nei tuoi limiti di utilizzo; la risposta resta salvata.</p></div>`;
}
function titoliInit() {
  const secs = [...new Set(D.stocks.map(s => s.sec))];
  $('fsec').innerHTML = '<option value="">Tutti i settori</option>' + secs.map(s => `<option>${esc(s)}</option>`).join('');
  if (!secs.includes(st.sec)) st.sec = '';
  $('fsec').value = st.sec; $('q').value = st.q;
  $('fview').innerHTML = Object.entries(VIEWS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join(''); $('fview').value = st.view;
  $('fset').outerHTML = `<div id="fset" style="margin-top:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:center">${seg('set', Object.entries(SETS).map(([k, v]) => [k, v[0]]), st.set).replace('● Portafoglio', '●<span class="tx"> Portafoglio</span>').replace('★ Seguiti', '★<span class="tx"> Seguiti</span>')}<button class="btn ghost" id="e-add">Aggiungi titolo</button></div>`;
  titoli();
}
function titoli() {
  if (!SETS[st.set]) st.set = 'all';
  const q = st.q.trim().toLowerCase(), a = D.stocks.filter(s => SETS[st.set][1](s) && (!st.sec || s.sec === st.sec) && (!q || [s.n, s.tk, s.ind, s.country].join(' ').toLowerCase().includes(q)));
  $('cnt').textContent = a.length + (a.length === 1 ? ' titolo' : ' titoli') + '. Tocca ☆ per seguire un titolo, ○ per metterlo in portafoglio, il nome per la scheda.';
  { const n = D.stocks.filter(s => mvIs(s)).length; $('cnt').insertAdjacentHTML('beforeend', ` Righe <span class="up">verdi</span> e <span class="dn">rosse</span>: movimento ${mvS === 'u' ? 'insolito' : `oltre il ${mvS}%`} nell’ultima seduta (${n}).`); }
  if (!$('mkleg')) $('cnt').insertAdjacentHTML('afterend', `<div id="mkleg">${brLeg()}</div>`);
  $('list').innerHTML = a.length ? tbl('tit-' + st.view, [['Nome', nmk, r => r.n], ...VIEWS[st.view][1].map(k => COL[k])], a, { attr: mvA, group: 'sec', tall: a.length > 12, name: 'Titoli' }) : `<div style="padding:24px 0"><p class="mut">Nessun titolo con questi filtri.</p>${q && !st.sec && st.set === 'all' ? `<button class="btn" id="e-add" style="margin-top:12px">Aggiungi «${esc(st.q.trim())}»</button>` : ''}</div>`;
  const nf0 = (st.sec ? 1 : 0) + (st.view !== 'all' ? 1 : 0); $('tfo').textContent = nf0 ? `Filtri (${nf0})` : 'Filtri';
  fitTitoli();
}
// Riduce i caratteri quanto basta per far stare le colonne nello schermo, senza scendere sotto 9 px
function fitTitoli() {
  const w = $('list').querySelector('.tw'); if (!w) return;
  for (let f = 13; f >= 9 / Z; f -= .25) { w.style.setProperty('--fs', f + 'px'); if (w.scrollWidth <= w.clientWidth) break; }
}
function settori() { $('p-settori').innerHTML = `<div>${h2('Settori', 'tocca un settore per vedere i suoi titoli')}${secTable('sec2')}</div>`; }
/* ---------- le tue liste: seguiti e portafoglio, scelti nell'app ---------- */
// SEL: { titolo: { star, own, q, pm: prezzo medio d'ingresso, pc: sua valuta, at } } vale sopra il foglio; s._b conserva i valori del foglio
let SEL = {}, selD = null; try { SEL = JSON.parse(localStorage.getItem('pm-sel')) || {}; } catch { }
const cleanSel = x => x && typeof x === 'object' && typeof x.at === 'string' ? { star: typeof x.star === 'boolean' ? x.star : null, own: typeof x.own === 'boolean' ? x.own : null, q: typeof x.q === 'number' && isFinite(x.q) && x.q > 0 && x.q < 1e9 ? x.q : null, ...(typeof x.pm === 'number' && isFinite(x.pm) && x.pm > 0 && x.pm < 1e9 && /^[A-Z]{3}$/.test(x.pc) ? { pm: x.pm, pc: x.pc } : { pm: null, pc: null }), at: x.at } : null;
function applySel() {
  for (const s of D.stocks) {
    if (!s._b) s._b = { star: !!s.star, own: !!s.own, q: s.q ?? null, val: s.val ?? null }; Object.assign(s, s._b, { pm: null, pc: null });
    const x = cleanSel(SEL[s.n]); if (!x) continue; if (x.star != null) s.star = x.star;
    if (x.own === false) Object.assign(s, { own: false, q: null, val: null }); else if (x.own && x.q) Object.assign(s, { own: true, q: x.q, val: s.pe != null ? x.q * s.pe : null });
    if (s.own && x.pm && (x.pc === 'EUR' || x.pc === s.cur)) Object.assign(s, { pm: x.pm, pc: x.pc });
  }
  selD = D; SK = ''; calcRisk();
}
/* ---------- prezzi quasi in tempo reale e rischio calcolato qui, con le formule del foglio ---------- */
const PROXY = { 'NYSEARCA:GLD': 1.048, 'NYSEARCA:SLV': 1.006 }; // stessi rapporti usati nel foglio: ETC al posto dell'ETF americano
const kOf = s => (PROXY[(s.tk || '').toUpperCase()] || 1) * (s.cur === 'GBX' ? .01 : 1), fxOf = s => ({ GBX: 'GBP' }[s.cur] || s.cur);
function applyLive() {
  const K = D.mkt; if (!K) return; const fx = c => c === 'EUR' ? 1 : (K.px[{ USD: 'CURRENCY:USDEUR', GBP: 'CURRENCY:GBPEUR', KRW: 'CURRENCY:KRWEUR', AUD: 'CURRENCY:AUDEUR', CAD: 'CURRENCY:CADEUR' }[c]] || [])[0] ?? (K.m[c] ? K.m[c].c[K.m[c].c.length - 1] : null);
  const eu = (K.px['CURRENCY:EURUSD'] || [])[0], tw = (K.px['CURRENCY:TWDUSD'] || [])[0], CC = { 'NYSE:TSM': 'TWD', 'NASDAQ:SKHY': 'KRW' }; // per questi ADR Google dà la capitalizzazione nella valuta di casa
  for (const s of D.stocks) {
    const q = K.px[(s.tk || '').toUpperCase()], f = fx(fxOf(s)); if (!q || f == null) continue; const pr = PROXY[(s.tk || '').toUpperCase()] || 1, p0 = s.p, p = q[0] * pr;
    if (p0 > 0 && (p / p0 > 3 || p / p0 < .33)) continue; // salto non credibile: tengo il dato del foglio
    s.p = p; if (q[1] != null) s.d = q[1]; s.pe = p * (s.cur === 'GBX' ? .01 : 1) * f;
    const g = (K.x || {})[(s.tk || '').toUpperCase()]; if (g) { if (g.lo > 0) s.lo = g.lo * pr; if (g.hi > 0) s.hi = g.hi * pr; if (g.pe > 0) s.eps = q[0] / g.pe; else if (g.eps != null) s.eps = g.eps * (s.cur === 'GBX' ? 100 : 1); } // utile nella stessa unità del prezzo (Londra: pence)
    if (s.hi != null && p > s.hi) s.hi = p; if (s.lo != null && p < s.lo) s.lo = p; if (s.hi) s.off = p / s.hi - 1; if (s.t) s.pot = s.t / p - 1;
    if (g) {
      s.ratio = g.pe > 0 ? g.pe : null; const c = CC[s.tk] || s.cur, u = c === 'USD' ? 1 : c === 'TWD' ? tw : c === 'GBX' ? fx('GBP') * eu : fx(c) * eu;
      if (g.cap > 0 && u > 0 && s.type === 'Azione') { let v = g.cap / 1e9; if (c === 'GBX' && v > 400) v /= 100; s.cap = v * u; s.size = (s.cap >= 200 ? 'Mega' : s.cap >= 10 ? 'Large' : s.cap >= 2 ? 'Mid' : s.cap >= .3 ? 'Small' : 'Micro') + (s.pe * eu < 5 && s.cap < 2 ? ' ⚠ penny' : ''); }
    } else if (p0 > 0) { if (s.ratio > 0) s.ratio *= p / p0; if (s.cap > 0) s.cap *= p / p0; }
    const h = D.hist[s.n]; if (h && h.c.length > 25) { const day = q[2] || K.at.slice(0, 10), bk = g => { const t = new Date(Date.parse(day) - g * 864e5).toISOString().slice(0, 10); let i = h.d.length - 1; while (i > 0 && h.d[i] > t) i--; return h.d[i] <= t ? q[0] / h.c[i] - 1 : null; }, a = bk(30), b = bk(182); if (a != null) s.m1 = a; if (b != null) s.m6 = b; }
    if (s._b) s._b.val = s._b.own && s._b.q ? s._b.q * s.pe : null; if (s.own && s.q) s.val = s.q * s.pe;
  }
  const e = K.px['CURRENCY:EURUSD']; if (e) D.fx = e[0]; D.at = K.at;
}
function calcRisk() {
  const K = D.mkt; if (!K || !window.RISK) return; const o = own(), P = [];
  for (const s of o) { const h = D.hist[s.n], f = fxOf(s); if (!s.q || !h || h.c.length < 100 || f !== 'EUR' && !K.m[f]) continue; P.push({ n: s.n, q: s.q, k: kOf(s), h, fx: f === 'EUR' ? null : K.m[f] }); }
  if (!P.length) return; const px = c => (K.px[c] || [])[0], m = {}; for (const c in PM.MK) m[PM.MK[c]] = px(c); m.gold = px('NYSEARCA:GLD');
  const g = D.hist['Invesco Physical Gold (Acc)'], M = { ...K.m, gold: g };
  // il punto di oggi c'è solo se lo S&P 500 o uno dei tuoi titoli ha già scambiato dopo l'ultima chiusura
  const ld = [K.px['NYSEARCA:SPY'], ...o.map(s => K.px[(s.tk || '').toUpperCase()])].map(x => x && x[2]).filter(Boolean).sort().pop(), val = Object.fromEntries(o.map(s => [s.n, s.val]));
  const x = RISK.run(M, P, { from: new Date(Date.parse(K.at) - 380 * 864e5).toISOString().slice(0, 10), val: o.reduce((t, s) => t + (s.val || 0), 0), vix: m.vix, tot: o.length, live: ld ? { date: ld, m, val } : null });
  if (!x) return; D.risk = { ...x.risk, guide: (D.risk && D.risk.guide) || [] }; D.series = x.series; D.histAt = K.at; D.calc = { live: x.live, closed: x.closed };
}
const relive = () => { if (D) { applyEd(); applyLive(); applySel(); } };
// ridisegna la pagina senza perdere posizione, tabelle scorse e riquadri aperti
function redraw() {
  if ($('dlg').open || /^(INPUT|SELECT)$/.test(document.activeElement && document.activeElement.tagName) && document.activeElement.closest('main')) return false;
  const y = scrollY, q = () => [...document.querySelectorAll('main .tw')], a = q().map(e => [e.scrollLeft, e.scrollTop]), o = [...document.querySelectorAll('main details')].map(e => e.open), c = [...document.querySelectorAll('main>section')].map(e => e.scrollTop);
  go(1); q().forEach((e, i) => { if (a[i]) { e.scrollLeft = a[i][0]; e.scrollTop = a[i][1]; } }); document.querySelectorAll('main details').forEach((e, i) => { if (o[i]) e.open = true; }); document.querySelectorAll('main>section').forEach((e, i) => { if (c[i]) e.scrollTop = c[i]; }); scrollTo(0, y); return true;
}
const selDiff = () => D.stocks.filter(s => s._b && (!!s.own !== s._b.own || s.own && Math.abs((s.q || 0) - (s._b.q || 0)) > 1e-6));
const selNote = () => { const a = D.calc ? [] : selDiff(); return a.length ? `<p class="note">Hai cambiato il portafoglio nell’app (${a.slice(0, 4).map(s => esc(s.n)).join(', ')}). Storico e rischio si aggiornano appena arrivano i prezzi da Google: premi Aggiorna.</p>` : ''; };
const selId = n => encodeURIComponent(n).replace(/[^A-Za-z0-9]/g, '_').slice(0, 120);
const selLocal = () => { try { localStorage.setItem('pm-sel', JSON.stringify(SEL)); } catch { } };
function selShow() { // ridisegna senza perdere la posizione
  if (!D) return; applySel(); const w = $('list').querySelector('.tw'), p = w ? [w.scrollLeft, w.scrollTop] : null, y = scrollY; go(1); const v = $('list').querySelector('.tw'); if (p && v) { v.scrollLeft = p[0]; v.scrollTop = p[1]; } scrollTo(0, y);
}
function selSet(n, x) { selMany([[n, x]]); }
function selMany(l) {
  for (const [n, x] of l) SEL[n] = { ...(cleanSel(SEL[n]) || { star: null, own: null, q: null, pm: null, pc: null }), ...x, at: new Date().toISOString() }; selLocal(); selShow(); say('sel');
  if (ndb) for (const [n] of l) ndb.collection('scelte').doc(selId(n)).set({ n, ...SEL[n] }).catch(() => status('Salvato solo su questo dispositivo: riprova più tardi per averlo anche sugli altri.'));
}
function selMerge(a) { let c = 0; for (const x of a) { const v = cleanSel(x); if (!v || typeof x.n !== 'string') continue; const o = SEL[x.n]; if (!o || o.at < v.at) { SEL[x.n] = v; c = 1; } } if (c) { selLocal(); selShow(); if ($('dlg').open && $('mybox') && !$('mybox').contains(document.activeElement)) myDraw($('mybox').dataset.n); } }
const inQ = v => v.toLocaleString('it-IT', { maximumFractionDigits: 6, useGrouping: false }), numQ = t => { t = String(t).replace(/\s/g, ''); return /^[\d.,]+$/.test(t) ? pnum(t) : NaN; };
let pcLast = 'EUR'; try { if (localStorage.getItem('pm-pc') === 'loc') pcLast = 'loc'; } catch { }
const curSel = (s, at) => { const c = s.pc || (pcLast === 'loc' && s.cur || 'EUR'), L = [...new Set(['EUR', s.cur || 'EUR'])]; return `<select class="fld" ${at} aria-label="Valuta del prezzo medio">${L.map(x => `<option ${x === c ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`; };
const pcSave = (s, c) => { if (s.cur === 'EUR') return; pcLast = c === 'EUR' ? 'EUR' : 'loc'; try { localStorage.setItem('pm-pc', pcLast); } catch { } };
// legge quantità e prezzo scritti: { q, pm, pc } oppure { err, k }
function posRead(s, qt, pt, pc) {
  const q = numQ(qt), v = String(pt).trim(), pm = v ? numQ(pt) : null; if (!(q > 0 && q < 1e9)) return { err: 'Scrivi quante azioni o quote hai, per esempio 12,5.', k: 'q' };
  if (v && !(pm > 0 && pm < 1e9)) return { err: 'Il prezzo medio deve essere un numero, oppure lascia vuoto.', k: 'pm' }; return { q, pm, pc: pm ? pc : null };
}
function posSay(s, r) {
  if (r.err || s.pe == null) return ''; const v = r.q * s.pe, c = r.pm ? costOf(s, r.q, r.pm, r.pc) : null, x = c ? v / c - 1 : null;
  return `Vale ${eur(v, 2)}${c ? `, pagato ${eur(c, 2)}: <b class="${cl(v - c)}">${eurS(v - c)} (${pct(x)})</b>${x > 4 || x < -.8 ? ' <span class="dn">Differenza molto grande: controlla prezzo e valuta.</span>' : ''}` : ''}`;
}
// tutte le posizioni in una volta
function posOpen() {
  const o = own(); dlgSet('Quantità e prezzi medi', 'Il prezzo medio lo trovi nell’app della tua banca o del broker', `<p class="sm mut">Scegli la valuta in cui lo leggi. In euro il guadagno comprende anche il cambio; in valuta estera uso il cambio di oggi. Senza prezzo medio l’app conosce il valore della posizione, ma non quanto guadagni o perdi.</p>
  <div id="pos">${o.map(s => `<div class="po" data-po="${esc(s.n)}"><p><b>${esc(s.n)}</b> <span class="xs mut">adesso ${price(s.p, s.cur)}${s.cur !== 'EUR' && s.pe != null ? ` · ${eur(s.pe, 2)}` : ''}</span></p><div class="pg"><label class="xs mut">Quantità<input class="fld" data-k="q" inputmode="decimal" autocomplete="off" value="${s.q ? inQ(s.q) : ''}"></label><label class="xs mut">Prezzo medio<input class="fld" data-k="pm" inputmode="decimal" autocomplete="off" value="${s.pm ? inQ(s.pm) : ''}"></label><label class="xs mut">Valuta${curSel(s, 'data-k="pc"')}</label></div><p class="xs mut posay" role="status"></p></div>`).join('') || '<p>Non hai ancora titoli in portafoglio. Toccali con ○ nella pagina Titoli.</p>'}</div>
  <div class="pf"><p class="sm" id="po-msg" role="status"></p><button class="btn" id="po-ok">Salva tutto</button></div>`); document.querySelectorAll('.po').forEach(posRow);
}
const poGet = e => { const f = k => e.querySelector(`[data-k=${k}]`); return posRead(byN(e.dataset.po), f('q').value, f('pm').value, f('pc').value); };
function posRow(e) { const s = byN(e.dataset.po); if (!s) return; const r = poGet(e); e.querySelector('.posay').innerHTML = r.err ? `<span class="dn">${r.err}</span>` : posSay(s, r); e.querySelectorAll('[data-k]').forEach(i => i.setAttribute('aria-invalid', r.k === i.dataset.k)); return r; }
function posSave() {
  const L = []; let bad = null; document.querySelectorAll('.po').forEach(e => { const s = byN(e.dataset.po); if (!s) return; const r = posRow(e); if (r.err) { bad = bad || e; return; } if (Math.abs(r.q - (s.q || 0)) > 1e-6 || r.pm !== s.pm || r.pc !== s.pc) L.push([s.n, { own: true, q: Math.abs(r.q - (s.q || 0)) > 1e-6 ? r.q : s.q, pm: r.pm, pc: r.pc }]); });
  if (bad) { $('po-msg').innerHTML = '<span class="dn">Controlla le caselle segnate in rosso.</span>'; bad.scrollIntoView({ block: 'center' }); return; }
  if (L.length) selMany(L); $('dlg').close(); status(L.length ? `Salvate ${L.length === 1 ? 'le modifiche a una posizione' : `le modifiche a ${L.length} posizioni`}.` : 'Nessuna modifica.'); setTimeout(() => status(), 5000);
}
document.addEventListener('input', e => { const p = e.target.closest && e.target.closest('.po'); if (p) { if (e.target.dataset.k === 'pc') pcSave(byN(p.dataset.po), e.target.value); posRow(p); } });
function myHtml(s) {
  const b = s._b || {}, diff = SEL[s.n] && (!!s.star !== b.star || !!s.own !== b.own || s.own && Math.abs((s.q || 0) - (b.q || 0)) > 1e-6), T = own().reduce((a, x) => a + (x.val || 0), 0);
  return `<h3>Le tue liste</h3><button class="btn ghost" data-fav="${esc(s.n)}" aria-pressed="${!!s.star}" style="margin-top:8px">${s.star ? '★ Lo segui · togli' : '☆ Segui'}</button>
  <p style="margin-top:14px">${s.own ? `● In portafoglio: <b>${eur(s.val, 2)}</b>, ${s.val && T ? pct(s.val / T, 1, false) + ' del totale' : 'peso non disponibile'}` : '○ Non è in portafoglio'}</p>
  ${s.own && plOf(s) != null ? `<p style="margin-top:4px">Guadagno: <b class="${cl(plOf(s))}">${eurS(plOf(s))} (${pct(plpOf(s))})</b> <span class="mut">dal prezzo medio di ${price(s.pm, s.pc)}</span></p>` : ''}
  <div class="qf"><label class="sm mut">Quante ne hai<input class="fld" id="qty" inputmode="decimal" autocomplete="off" placeholder="per esempio 12,5" value="${s.own && s.q ? inQ(s.q) : ''}"></label><label class="sm mut">Prezzo medio d’ingresso<input class="fld" id="qpm" inputmode="decimal" autocomplete="off" placeholder="serve per il guadagno" value="${s.pm ? inQ(s.pm) : ''}"></label><label class="sm mut" style="flex:0 1 90px">Valuta${curSel(s, 'id="qpc"')}</label></div>
  <div class="qf"><button class="btn" data-qs="${esc(s.n)}">${s.own ? 'Salva' : 'Metti in portafoglio'}</button>${s.own ? `<button class="btn ghost" data-qx="${esc(s.n)}">Togli</button>` : ''}</div>
  <p class="sm" id="qsay" role="status" style="min-height:21px;margin-top:6px"></p>${diff ? `<p class="xs mut">In origine: ${b.own ? `in portafoglio, ${nf(b.q, 0, { maximumFractionDigits: 4 })}` : 'non in portafoglio'}, ${b.star ? 'seguito' : 'non seguito'}. <button data-qr="${esc(s.n)}" style="text-decoration:underline;min-height:32px">Annulla le mie modifiche</button></p>` : ''}`;
}
const myDraw = n => { const s = D.stocks.find(x => x.n === n), e = $('mybox'); if (s && e) e.innerHTML = myHtml(s); };
document.addEventListener('input', e => { if (!['qty', 'qpm', 'qpc'].includes(e.target.id)) return; const s = byN($('mybox').dataset.n), r = posRead(s, $('qty').value, $('qpm').value, $('qpc').value); if (e.target.id === 'qpc') pcSave(s, e.target.value); $('qsay').className = 'sm mut'; $('qsay').innerHTML = posSay(s, r); });
function selClick(x) {
  const n = x.fav || x.mine || x.qs || x.qx || x.qr, s = D.stocks.find(q => q.n === n); if (!s) return;
  if (x.fav) selSet(n, { star: !s.star });
  else if (x.mine) { open(n); return setTimeout(() => { const q = $('qty'); if (q) { q.scrollIntoView({ block: 'center' }); q.focus(); } }, 50); }
  else if (x.qs) { const r = posRead(s, $('qty').value, $('qpm').value, $('qpc').value); if (r.err) { $('qsay').className = 'sm dn'; $('qsay').textContent = r.err; return $(r.k === 'q' ? 'qty' : 'qpm').focus(); } selSet(n, { own: true, q: r.q, pm: r.pm, pc: r.pc }); }
  else if (x.qx) selSet(n, { own: false, q: null, pm: null, pc: null });
  else selSet(n, { star: null, own: null, q: null, ...(s._b && s._b.own ? {} : { pm: null, pc: null }) });
  if ($('dlg').open) myDraw(n);
}
function open(n) {
  const s = D.stocks.find(x => x.n === n); if (!s) return;
  const kv = a => `<dl>${a.filter(x => x[1] != null && x[1] !== '' && x[1] !== '–').map(x => `<dt>${x[0]}</dt><dd>${x[1]}</dd>`).join('')}</dl>`, w = s.hi > s.lo ? Math.max(0, Math.min(100, (s.p - s.lo) / (s.hi - s.lo) * 100)) : null;
  $('dlg').innerHTML = `<div class="dh"><div><h2 id="dn">${esc(s.n)}</h2><p class="sm mut">${esc([s.tk, s.ind, s.country].filter(x => x && x !== '—').join(' · '))}</p>${brLine(s)}</div><button class="x" data-x aria-label="Chiudi">×</button></div><div class="db">
  <div class="tiles">${tile('Prezzo', price(s.p, s.cur), s.cur !== 'EUR' && s.pe != null ? eur(s.pe, 2) : '')}${tile('Ultima seduta', chg(s.d, 2), s.m1 != null ? '1 mese ' + chg(s.m1) + (s.m6 != null ? '<br>6 mesi ' + chg(s.m6) : '') : '')}${s.t != null ? tile('Target medio', price(s.t, s.cur), chg(s.pot) + ' · ' + esc(s.cons || '')) : ''}</div>
  ${w != null ? `<div><div class="rng"><i style="left:${w}%"></i></div><p class="xs mut" style="display:flex;justify-content:space-between;margin-top:8px"><span>Min 52 sett. ${price(s.lo, s.cur)}</span><span class="r">Max ${price(s.hi, s.cur)} (${pct(s.off, 0)})</span></p></div>` : ''}
  <div id="mybox" data-n="${esc(s.n)}">${myHtml(s)}</div>
  <div><h3>Analisti</h3>${s.t == null ? '<p class="sm mut">Nessun target.</p>' : kv([['Forbice', s.tlo != null && s.thi != null ? price(s.tlo, s.cur) + ' – ' + price(s.thi, s.cur) : null], ['Analisti', s.na], ['Data target', dmy(s.td)], ['Target prima', s.ot != null ? `${price(s.ot, s.cur)} (${dmy(s.od)})${s.tch != null ? ' · ' + chg(s.tch, 0) : ''}` : null]])}${s.note ? `<p class="xs mut" style="margin-top:8px">${esc(s.note)}</p>` : ''}</div>
  ${newsOf(s.n)}
  <div><h3>Geopolitica</h3>${kv([['Rischio', esc(s.risk)], ['Vento', esc(s.wind)], ['Perché', esc(s.why)]])}</div>
  <div><h3>Dati</h3>${kv([['Settore', esc(s.sec)], ['Capitalizz.', s.cap != null ? nf(s.cap, 1) + ' mld $' + (s.size && s.size !== '—' ? ' · ' + esc(s.size) : '') : null], ['P/E', s.ratio != null ? nf(s.ratio, 1) : null]])}</div>
  ${D.hist[s.n] ? `<button class="btn" data-an="${esc(s.n)}">Apri l'analisi tecnica</button> ` : ''}${s.p ? `<button class="btn ghost" data-ai="${esc(s.n)}">Analisi di Claude</button> ` : ''}<button class="btn ghost" data-ed="${esc(s.n)}">Modifica dati</button></div>`;
  if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0;
}


/* ---------- rischio ---------- */
const cov = (a, b) => { const x = avg(a), y = avg(b); return a.reduce((t, v, i) => t + (v - x) * (b[i] - y), 0) / a.length; };
// Beta verso S&P 500 sugli ultimi 60 giorni: di ogni titolo e quanto ciascuno contribuisce al beta del portafoglio
function betas() {
  const S = D.series, P = S.pos, m = S.spy; if (!P || !m || !m.length) return null;
  const N = m.length, ix = []; for (let i = Math.max(1, N - 60); i < N; i++) if (m[i] && m[i - 1] && S.port[i] != null && S.port[i - 1]) ix.push(i);
  if (ix.length < 40) return null;
  const mr = ix.map(i => m[i] / m[i - 1] - 1), v = cov(mr, mr);
  const rows = Object.keys(P).map(n => { const q = P[n], ok = i => q[i] != null && q[i - 1]; return { n, b: cov(ix.map(i => ok(i) ? q[i] / q[i - 1] - 1 : 0), mr) / v, c: cov(ix.map(i => ok(i) ? (q[i] - q[i - 1]) / S.port[i - 1] : 0), mr) / v }; });
  return { rows: rows.sort((a, b) => b.c - a.c), tot: rows.reduce((t, x) => t + x.c, 0), chk: cov(ix.map(i => S.port[i] / S.port[i - 1] - 1), mr) / v };
}
window.PMbeta = betas;
function anello(title, p, e, sub) {
  const C = 2 * Math.PI * 40, L = Math.max(0, Math.min(1, p || 0)) * C;
  return `<div class="an"><svg viewBox="0 0 120 120" role="img" aria-label="${title}: ${pct(p, 1, false)}"><circle cx="60" cy="60" r="40" fill="none" stroke="#303338" stroke-width="22"/><circle cx="60" cy="60" r="40" fill="none" stroke="var(--dn)" stroke-width="22" stroke-dasharray="${L} ${C}" transform="rotate(-90 60 60)"/><text x="60" y="65" text-anchor="middle">${pct(p, 1, false)}</text></svg><div><h3>${title}</h3><p class="eu">−${eur(e)}</p><p class="xs mut">${sub}</p></div></div>`;
}
function perdite(r) {
  if (!r.val || r.v95 == null) return '';
  return `<div>${h2('Quanto è a rischio, a confronto')}<p style="margin-bottom:12px;max-width:80ch">Più a lungo guardi avanti, più la perdita possibile cresce: da <b>${eur(r.v95)}</b> in un giorno a <b>${eur(r.m1 ?? r.v95w)}</b> in ${r.m1 != null ? 'un mese' : 'due settimane'}, su ${eur(r.val)} investiti.</p><div class="an3">${anello('Domani', r.v95p, r.v95, 'VaR 95%')}${anello('2 settimane', r.v95w / r.val, r.v95w, 'VaR 95%')}${r.m1 != null ? anello('1 mese', r.m1p, r.m1, 'VaR 95%, adattato al VIX') : ''}</div><p class="xs mut" style="margin-top:10px">In rosso la parte del portafoglio che puoi perdere. In 1 caso su 20 la perdita può essere maggiore.</p></div>`;
}
function scala(t, v, d, lo, hi, marks, read) {
  if (v == null) return ''; const x = q => Math.max(0, Math.min(100, (q - lo) / (hi - lo) * 100));
  return `<div><div class="head" style="margin:0"><h3>${t}</h3><b>${nf(v, d)}</b></div><div class="sc" aria-hidden="true">${marks.map(m => `<s style="left:${x(m[0])}%"></s>`).join('')}<b style="left:${x(v)}%"></b></div><div class="lab2">${marks.map(m => `<span style="left:${x(m[0])}%;transform:translateX(${x(m[0]) < 5 ? 0 : x(m[0]) > 95 ? -100 : -50}%)">${m[1]}</span>`).join('')}</div><p class="sm mut">${read}</p></div>`;
}
function scale(r) {
  const vx = D.series.vix.filter(x => x != null), a = Math.min(...vx, r.vix ?? 99), b = Math.max(...vx, r.vix ?? 0);
  return `<div class="two" style="margin-top:20px">${scala('VIX', r.vix, 1, a, b, [[a, 'min ' + nf(a, 0)], [b, 'max ' + nf(b, 0)]], `Più alto del ${pct(r.vixPct, 0, false)} dei giorni dell'anno.`)}${scala('Beta verso S&amp;P 500', r.beta, 2, 0, 3, [[0, 'fermo'], [1, '1 = come la Borsa'], [3, '3']], `Ti muovi circa ${nf(r.beta, 1)} volte la Borsa americana.`)}${scala('Correlazione con il VIX', r.corr, 2, -1, 1, [[-1, '−1 opposti'], [0, '0 nessun legame'], [1, '+1 insieme']], r.corr < -.3 ? 'Quando la paura sale, il tuo portafoglio di solito scende.' : 'Il legame con la paura dei mercati è debole.')}${scala('Indice di stress', r.stress, 1, -3, 3, [[-3, 'in calo'], [0, 'normale'], [3, 'in aumento']], esc(r.stressT || ''))}</div>`;
}
function betaBox(r) {
  if (r.beta == null) return '';
  const B = betas(), sc = [-.05, -.03, -.01, .03], mx = .05 * Math.max(1, r.beta), w = v => Math.abs(v) / mx * 100;
  let pie = '', tab = '';
  if (B && B.tot > 0) {
    const pos = B.rows.filter(x => x.c > 0), top = pos.slice(0, 5), rest = B.rows.filter(x => !top.includes(x)), rc = rest.reduce((t, x) => t + x.c, 0);
    pie = torta('Da dove viene il tuo beta', 'quanto ogni titolo contribuisce ai movimenti legati alla Borsa', [top[0].n.split(' ')[0], top[0].c / B.tot], [...top.map(x => [x.n, x.c / B.tot]), ...(rest.length ? [[`Altri ${rest.length} titoli`, rc / B.tot]] : [])]);
    const val = new Map(r.share.map(x => [x[0], x[2]]));
    tab = `<h3 style="margin:22px 0 8px">Beta di ogni titolo</h3>${tbl('beta', [['Titolo', x => esc(x.n), x => x.n], ['Beta', x => nf(x.b), x => x.b, 'r'], ['Se la Borsa fa −1%', x => chg(-.01 * x.b, 2), x => -x.b, 'r'], ['Peso', x => pct(val.get(x.n), 1, false), x => val.get(x.n), 'r'], ['Parte del beta', x => pct(x.c / B.tot, 1, false), x => x.c, 'r']], B.rows, { attr: S_, name: 'Beta dei titoli' })}<p class="xs mut" style="margin-top:8px">Sopra 1 il titolo si muove più della Borsa, sotto 1 meno. Vicino a 0 si muove per conto suo; sotto 0 tende ad andare al contrario.</p>`;
  }
  return `<div>${h2('Tu e la Borsa americana a confronto')}<p style="margin-bottom:14px;max-width:80ch">Quando l’S&amp;P 500 scende dell’1%, il tuo portafoglio in media scende del <b>${nf(r.beta, 1)}%</b>, circa <b>${eur(r.val * r.beta * .01)}</b>. Vale anche al rialzo.</p><div class="two">${pie}<div><h3>Se la Borsa si muove così…</h3><p class="xs mut">…tu in media ti muovi così</p><div class="bt">${sc.map(q => `<div><div><span class="mut">S&amp;P 500</span><span class="wb"><i style="width:${w(q)}%"></i></span><span class="r">${pct(q, 0)}</span></div><div><b>Tu</b><span class="wb"><i style="width:${w(q * r.beta)}%;background:var(--${q < 0 ? 'dn' : 'up'})"></i></span><span class="r"><b>${pct(q * r.beta, 1)}</b> · ${nf(q * r.beta * r.val, 0, { signDisplay: 'exceptZero' })} €</span></div></div>`).join('')}</div></div></div>${tab}<p class="xs mut" style="margin-top:8px">Calcolato sugli ultimi 60 giorni di Borsa, in euro. È una media: nella singola giornata puoi muoverti in modo diverso.</p></div>`;
}
const SH = ['#f4f4f4', '#b7b9bd', '#888b91', '#62656b', '#474a50', '#303338'];
function torta(title, sub, big, rows) {
  const C = 2 * Math.PI * 40; let off = 0;
  const arcs = rows.map((x, i) => { const L = Math.max(0, x[1]) * C, a = `<circle cx="60" cy="60" r="40" fill="none" stroke="${SH[i]}" stroke-width="26" stroke-dasharray="${Math.max(0, L - 1.2)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"><title>${esc(x[0])} ${pct(x[1], 1, false)}</title></circle>`; off += L; return a; }).join('');
  return `<div><h3>${title}</h3><p class="xs mut">${sub}</p><div class="pie"><svg viewBox="0 0 120 120" role="img" aria-label="${title}: ${rows.map(x => esc(x[0]) + ' ' + pct(x[1], 0, false)).join(', ')}">${arcs}<text x="60" y="59" text-anchor="middle">${pct(big[1], 0, false)}</text><text x="60" y="70" text-anchor="middle" class="s">${esc(big[0])}</text></svg><ul>${rows.map((x, i) => `<li><i style="background:${SH[i]}"></i><span>${esc(x[0])}</span><b>${pct(x[1], 1, false)}</b></li>`).join('')}</ul></div></div>`;
}
function torte(r) {
  const a = r.share.filter(x => x[3] != null).sort((x, y) => y[3] - x[3]); if (a.length < 2) return '';
  const top = a.slice(0, 5), rest = a.slice(5), sum = (q, k) => q.reduce((t, x) => t + x[k], 0), short = n => n.split(' ')[0];
  const mk = k => [...top.map(x => [x[0], x[k]]), ...(rest.length ? [[`Altri ${rest.length} titoli`, sum(rest, k)]] : [])];
  const t2 = top.slice(0, 2);
  return `<div>${h2('Peso e rischio a confronto')}<p style="margin-bottom:14px;max-width:80ch">${esc(t2[0][0])} e ${esc(t2[1][0])} insieme sono il <b>${pct(sum(t2, 2), 0, false)}</b> del valore, ma il <b>${pct(sum(t2, 3), 0, false)}</b> del rischio.</p><div class="two">${torta('Dove sono i tuoi soldi', 'quota del valore di ogni titolo', [short(top[0][0]), top[0][2]], mk(2))}${torta('Da dove arriva il rischio', 'quota delle perdite nei giorni brutti', [short(top[0][0]), top[0][3]], mk(3))}</div></div>`;
}
// Tre situazioni di mercato (VIX) e quanto è costato, in ciascuna, un giorno brutto
function clima(r) {
  if (r.climate.length < 3 || r.vix == null) return '';
  const nome = ['Borsa calma', 'Borsa normale', 'Borsa agitata'], vx = ['VIX sotto 15', 'VIX tra 15 e 25', 'VIX sopra 25'], now = r.vix < 15 ? 0 : r.vix <= 25 ? 1 : 2, tot = r.climate.reduce((t, c) => t + (c[1] || 0), 0), mx = Math.max(...r.climate.map(c => c[3] || 0), 1);
  const pos = Math.max(0, Math.min(100, (r.vix - 10) / 30 * 100)), up = r.climate[2][3] - r.climate[now][3], lv = D.series.var.filter(v => v != null).pop();
  return `<div>${h2('Quanto puoi perdere in una giornata brutta')}<p style="max-width:80ch">Dipende da quanto è nervosa la Borsa, che si misura con il VIX. <b>Oggi il VIX è ${nf(r.vix, 1)}: ${nome[now].toLowerCase()}.</b></p>
  <div class="vix" aria-hidden="true"><div class="bar3"><i style="width:16.7%"></i><i style="width:33.3%"></i><i style="width:50%"></i><b style="left:${pos}%"></b></div><div class="lab"><span style="left:0">10</span><span style="left:16.7%">15</span><span style="left:50%">25</span><span style="left:100%">40</span></div></div>
  <div class="cl3">${r.climate.slice(0, 3).map((c, i) => `<div class="${i === now ? 'on' : ''}"><h3>${nome[i]}${i === now ? ' <em>oggi</em>' : ''}</h3><p class="xs mut">${vx[i]}</p><p class="eu">${c[3] == null ? '–' : '−' + eur(c[3])}</p><div class="wb"><i class="k" style="width:${(c[3] || 0) / mx * 100}%"></i></div><p class="xs mut" style="margin-top:8px">${pct(c[2], 1, false)} del portafoglio<br>${nf(c[1], 0)} giorni su ${nf(tot, 0)} nell'ultimo anno</p></div>`).join('')}</div>
  <p class="sm" style="margin-top:12px;max-width:80ch"><b>Come si legge:</b> in 19 giorni su 20 la perdita resta entro la cifra indicata, in 1 giorno su 20 può superarla.${now < 2 && up > 0 ? ` Se la Borsa diventa agitata, la cifra sale di circa ${eur(up)}.` : ''}</p>
  ${lv != null && lv > r.climate[now][2] * 1.3 ? `<p class="sm" style="margin-top:8px;max-width:80ch"><b class="dn">Attenzione:</b> sono medie dell'anno. Nelle ultime 4 settimane il tuo portafoglio si è mosso più del solito: la stessa misura, calcolata solo su quei giorni, è ${pct(lv, 1, false)}, circa ${eur(lv * r.val)}.</p>` : ''}</div>`;
}
// spiega che cos'è l'ultimo punto dei grafici
const adesso = () => { const c = D.calc; return !c ? '' : `<p class="sm mut" style="margin-bottom:12px">${c.live ? `L’ultimo punto è di adesso, ${when(D.histAt)}: cambia finché le Borse sono aperte. L’ultima chiusura completa è del ${dmy(c.closed)}.` : `L’ultimo punto è la chiusura del ${dmy(c.closed)}. Quello di oggi compare con i primi scambi.`}</p>`; };
function rischio() {
  if (!own().some(s => s.val)) { $('p-rischio').innerHTML = vuoto(); return; }
  const r = D.risk, S = D.series, n = S.date.length;
  const mis = [['VaR 95% · domani', r.v95, r.v95p, 'perdita da non superare in 19 giorni su 20'], ['VaR 99% · domani', r.v99, r.v99p, 'perdita da non superare in 99 giorni su 100'], ['Perdita media nel 5% dei giorni peggiori', r.es, r.esp, 'quando il VaR viene superato'], ['VaR 95% · 2 settimane', r.v95w, r.val ? r.v95w / r.val : null, 'regola della radice di 10'], ['VaR 95% · 1 mese, adattato al VIX', r.m1, r.m1p, 'dalla volatilità del tuo portafoglio'], ['VaR 95% · 1 mese, dal mercato', r.m1b, r.m1bp, 'beta × VIX'], ["Giorno peggiore dell'anno", null, r.worst, dmy(r.worstDay)]];
  const ind = [['VIX', nf(r.vix), 'più alto del ' + pct(r.vixPct, 0, false) + " dei giorni dell'anno"], ['Beta verso S&P 500 · 60 giorni', nf(r.beta), r.betaT], ['Correlazione con il VIX', nf(r.corr), r.corrT], ['Indice di stress · 4 settimane', nf(r.stress), r.stressT]];
  const days = S.date.map((d, i) => ({ d, i })).slice(-60).reverse();
  $('p-rischio').innerHTML = `
  ${selNote()}
  <div>${h2('Rischio del portafoglio', 'calcolato il ' + when(D.histAt))}<p class="xs mut" style="margin-bottom:8px">${esc(r.sub)}</p>${tbl('mis', [['Misura', x => esc(x[0]), null], ['In euro', x => eur(x[1]), null, 'r'], ['% portafoglio', x => pct(x[2], 1, false), null, 'r'], ['Lettura', x => esc(x[3]), null, 'l']], mis, { name: 'Misure di rischio' })}</div>
  ${perdite(r)}
  <div>${h2('Indicatori')}${tbl('ind', [['Indicatore', x => esc(x[0]), null], ['Valore', x => x[1], null, 'r'], ['Lettura', x => esc(x[2]), null, 'l']], ind, { name: 'Indicatori' })}${scale(r)}</div>
  ${betaBox(r)}
  <div>${h2('Da dove viene il rischio')}${tbl('share', [['Titolo', x => esc(x[0]), x => x[0]], ['Valore €', x => nf(x[1], 0), x => x[1], 'r'], ['Peso', x => pct(x[2], 1, false), x => x[2], 'r'], ['Quota del rischio', x => pct(x[3], 1, false), x => x[3], 'r'], ['Rischio ÷ peso', x => nf(x[3] / x[2], 1) + '×', x => x[3] / x[2], 'r']], r.share, { attr: x => `data-s="${esc(x[0])}"`, name: 'Quota del rischio' })}<p class="xs mut" style="margin-top:8px">Sopra 1× il titolo pesa sul rischio più che sul valore. Sotto zero, nei giorni brutti ha attenuato le perdite.</p></div>
  ${torte(r)}
  ${clima(r)}
  <div>${h2('Segnali anticipatori')}${tbl('sig', [['Indicatore', x => esc(x.n), x => x.n], ['Oggi', x => nf(x.now), null, 'r'], ['20 giorni', x => /VIX/.test(x.n) ? nf(x.ch, 2, { signDisplay: 'exceptZero' }) : pct(x.ch), null, 'r'], ['Segnale', x => x.now == null ? '<span class="mut">nessun dato</span>' : `<span class="${/▲/.test(x.s) ? 'dn' : /▼/.test(x.s) ? 'up' : 'mut'}">${esc(x.s)}</span>`, null], ['Insieme al portafoglio', x => nf(x.c), x => x.c, 'r'], ['Ha anticipato?', x => nf(x.a), x => x.a, 'r']], r.signals, { name: 'Segnali' })}</div>
  <div><div class="head"><h2>Andamento</h2>${seg('per', PER, st.per)}</div>${adesso()}${mixBox()}<div class="two">${[['c-var', 'VaR 95% a 1 giorno', 'finestra di 20 giorni: reagisce più in fretta del VaR in tabella'], ['c-vix', 'VIX', 'sotto 15 calmo, sopra 25 teso'], ['c-str', 'Indice di stress', 'sopra zero le condizioni peggiorano'], ['c-cre', 'Credito ad alto rendimento', 'HYG ÷ IEF, base 100: se scende, lo stress sale'], ['c-eur', 'Euro / dollaro', 'se sale, i titoli USA valgono meno in euro'], ['c-ief', 'Treasury 7-10 anni', 'prezzo IEF: se scende, i tassi salgono']].map(c => `<div><h3>${c[1]}</h3><p class="xs mut">${c[2]}</p><div class="chart" id="${c[0]}"></div></div>`).join('')}</div></div>
  <div>${h2('Storico giornaliero', 'ultimi 60 giorni di Borsa')}${tbl('day', [['Data', x => dmy(x.d) + (D.calc && D.calc.live && x.i === n - 1 ? ' · adesso' : ''), x => x.d], ['Valore €', x => nf(S.port[x.i], 0), x => S.port[x.i], 'r'], ['Rendimento', ...per(x => x.i && S.port[x.i] != null && S.port[x.i - 1] ? S.port[x.i] / S.port[x.i - 1] - 1 : null, 2)], ['VaR 95%', x => pct(S.var[x.i], 1, false), x => S.var[x.i], 'r'], ['VIX', ...num(x => S.vix[x.i])], ['Stress', ...num(x => S.stress[x.i])], ['Credito', ...num(x => S.credit[x.i], 4)], ['IEF', ...num(x => S.ief[x.i])], ['Euro/dollaro', ...num(x => S.eur[x.i], 4)]], days, { tall: 1, name: 'Storico giornaliero' })}</div>
  ${r.guide.length ? `<details id="gr"><summary>Come leggere questi numeri</summary>${r.guide.map(g => `<p>${esc(g)}</p>`).join('')}</details>` : ''}`;
  riskCharts();
}
/* tutti gli indicatori di Andamento in un solo grafico: scale diverse riportate a una comune, valori veri nella lettura */
const MIX = [['stress', 'Stress', '#f4f4f4', '', v => nf(v, 2)], ['spy', 'S&P 500', '#b5e853', '', v => nf(v, 1)], ['vix', 'VIX', '#f2b84b', '', v => nf(v, 1)], ['var', 'VaR', '#c58af9', '', v => pct(v, 1, false)], ['credit', 'Credito', '#3fc1c9', '', v => nf(v, 3)], ['eur', 'Euro/dollaro', '#8ab4f8', '6 3', v => nf(v, 3)], ['ief', 'Treasury', '#f29ac0', '2 3', v => nf(v, 1)]];
const mixOn = k => !(st.mix || []).includes(k);
function mixBox() {
  return `<div style="margin-bottom:28px"><h3>Tutti insieme</h3><p class="xs mut" id="mixn"></p>${seg('mz', [[0, 'Da minimo a massimo'], [1, 'Distanza dalla media']], st.mz || 0)}
  <div class="chips" id="mixk">${MIX.map(m => `<button data-mix="${m[0]}" aria-pressed="${mixOn(m[0])}"><svg viewBox="0 0 22 8" aria-hidden="true"><path d="M0 4H22" stroke="${m[2]}" stroke-width="${m[0] === 'stress' || m[0] === 'spy' ? 4 : 2.5}" ${m[3] ? `stroke-dasharray="${m[3]}"` : ''}/></svg>${esc(m[1])}</button>`).join('')}</div><div class="chart" id="c-mix"></div><div id="mixp"></div></div>`;
}
function mixDraw() {
  if (!$('c-mix')) return; if (st.mp && !D.series.date.slice(-st.per).includes(st.mp)) st.mp = null; const S = D.series, z = st.mz || 0, n = -st.per;
  $('mixn').textContent = z ? 'Zero è la media del periodo scelto: +1 è un po’ sopra il solito, +2 è insolito.' : 'Per ogni linea 0 è il valore più basso del periodo scelto e 100 il più alto.';
  const l = MIX.filter(m => mixOn(m[0])).map(m => { const r = S[m[0]].slice(n), a = r.filter(x => x != null), lo = Math.min(...a), hi = Math.max(...a), q = avg(a), s = Math.sqrt(avg(a.map(x => (x - q) ** 2))) || 1; return { r, g: m[4], n: m[1], c: m[2], dash: m[3], w: m[0] === 'stress' || m[0] === 'spy' ? 3 : 1.6, v: r.map(x => x == null ? null : z ? (x - q) / s : (x - lo) / (hi - lo || 1) * 100) }; }).reverse();
  const dd = S.date.slice(n), mk = st.mp ? dd.indexOf(st.mp) : -1;
  chart('c-mix', { t: 'Indicatori di rischio insieme', d: dd, l, mark: mk, span: st.mh || 5, pick: i => { st.mp = dd[i]; mixDraw(); }, f: v => nf(v, z ? 1 : 0), refs: z ? [0] : [50], h: innerWidth > 900 ? 400 : 320 });
  mixPanel();
}
// cosa è successo dopo il giorno scelto. Tipo: '%' variazione, 'p' differenza; verso: 1 se salire è bene, -1 se è male, 0 neutro
const AFT = [['stress', 'Stress', 'p', -1, v => nf(v, 2)], ['vix', 'VIX', 'p', -1, v => nf(v, 1)], ['var', 'VaR', 'v', -1, v => pct(v, 1, false)], ['credit', 'Credito', '%', 1, v => nf(v, 3)], ['eur', 'Euro/dollaro', '%', 0, v => nf(v, 3)], ['ief', 'Treasury', '%', 0, v => nf(v, 1)], ['spy', 'S&P 500 (SPY)', '%', 1, v => nf(v, 1)], ['port', 'Il tuo portafoglio', '%', 1, v => eur(v)]];
function mixPanel() {
  const el = $('mixp'); if (!el) return; const S = D.series, N = S.date.length - 1, i = st.mp ? S.date.indexOf(st.mp) : -1, H = st.mh || 5, sg = { signDisplay: 'exceptZero' };
  const nav = `<div class="mixb"><button class="btn ghost" data-mp="-1" ${i <= 0 ? 'disabled' : ''} aria-label="Giorno prima">←</button><button class="btn ghost" data-mp="1" ${i < 0 || i >= N ? 'disabled' : ''} aria-label="Giorno dopo">→</button><button class="btn ghost" data-mp="max">Picco dello stress</button><button class="btn ghost" data-mp="min">Minimo dello stress</button>${i >= 0 ? '<button class="btn ghost" data-mp="x">Togli</button>' : ''}</div>`;
  if (i < 0) { el.innerHTML = nav + '<p class="sm mut">Tocca un punto del grafico per vedere cosa è successo nei giorni seguenti.</p>'; return; }
  const dif = (r, k) => { const a = S[r[0]][i], b = S[r[0]][k]; return k > N || a == null || b == null ? null : r[2] === '%' ? b / a - 1 : b - a; }, show = (r, k) => { const v = dif(r, k); if (v == null) return '<span class="mut">–</span>'; const t = r[2] === '%' ? pct(v) : r[2] === 'v' ? nf(v * 100, 1, sg) + ' pt' : nf(v, r[0] === 'vix' ? 1 : 2, sg); return `<span class="${r[3] && /[1-9]/.test(t) ? (v * r[3] > 0 ? 'up' : 'dn') : ''}">${t}</span>`; };
  const col = k => [`+${k} ${k === 1 ? 'giorno' : 'giorni'}`, r => show(r, i + k), null, 'r'], e = Math.min(N, i + H), left = N - i;
  const pos = Object.entries(S.pos).map(([n, v]) => [n, v[i] > 0 && v[e] > 0 ? v[e] / v[i] - 1 : null, v[e] - v[i]]).filter(x => x[1] != null).sort((a, b) => b[1] - a[1]);
  // momenti simili: stessa variazione dello stress in 5 giorni (±0,5 punti), distanti almeno 5 sedute tra loro e dal giorno scelto
  let sim = ''; const c5 = k => k >= 5 && S.stress[k] != null && S.stress[k - 5] != null ? S.stress[k] - S.stress[k - 5] : null, me = c5(i);
  if (me != null) { const q = []; for (let k = 5; k + 10 <= N; k++) { const v = c5(k); if (v != null && Math.abs(v - me) <= .5 && Math.abs(k - i) >= 5 && (!q.length || k - q[q.length - 1] >= 5)) q.push(k); }
    const f = a => { const r = q.map(k => S[a][k + 10] / S[a][k] - 1).filter(isFinite).sort((x, y) => x - y); return { n: r.length, up: r.filter(x => x > 0).length, m: r.length % 2 ? r[r.length >> 1] : (r[r.length / 2 - 1] + r[r.length / 2]) / 2 }; }, a = f('spy'), b = f('port');
    sim = `<div><h3>Altri momenti simili</h3><p style="max-width:80ch;margin-top:4px">Nei 5 giorni prima lo stress era ${me > .05 ? 'salito' : me < -.05 ? 'sceso' : 'rimasto fermo'}${Math.abs(me) > .05 ? ` di ${nf(Math.abs(me), 2)} punti` : ''}. ${a.n >= 3 ? `Nell’ultimo anno è successo qualcosa di simile altre ${a.n} volte. Dieci giorni dopo l’S&P 500 era più alto ${a.up} ${a.up === 1 ? 'volta' : 'volte'} su ${a.n} (valore centrale ${chg(a.m)}), il tuo portafoglio ${b.up} su ${b.n} (${chg(b.m)}).` : 'Nell’ultimo anno non ci sono abbastanza casi simili per un confronto.'}${a.n >= 3 ? ' <span class="mut">Sono pochi casi: è un’osservazione, non una previsione.</span>' : ''}</p></div>`; }
  el.innerHTML = nav + `<h3>Dopo il ${dmy(st.mp)}</h3><p class="xs mut" style="margin-bottom:8px">Variazione rispetto al giorno scelto, in giorni di Borsa. ${left < 20 ? `I dati arrivano al ${dmy(S.date[N])}: ${left ? `dopo questo giorno ce ${left === 1 ? 'n’è solo 1' : 'ne sono ' + left}` : 'dopo questo giorno non ce ne sono ancora'}.` : ''}</p>
  ${tbl('aft', [['Indicatore', r => r[1]], ['Quel giorno', r => S[r[0]][i] == null ? '–' : r[4](S[r[0]][i]), null, 'r'], col(1), col(5), col(10), col(20), ['Fino all’ultimo dato', r => show(r, N), null, 'r']], AFT, { name: 'Cosa è successo dopo' })}
  <p class="xs mut" style="margin:6px 0 20px">Verde: il rischio cala o il valore sale. Rosso: il contrario. Euro e Treasury senza colore, perché l’effetto dipende dai casi.</p>
  <div class="two"><div><div class="head"><h3>I tuoi titoli nei giorni seguenti</h3>${seg('mh', [[1, '1'], [5, '5'], [10, '10'], [20, '20']], H)}</div>${left ? `<p class="xs mut">dal ${dm(st.mp)} al ${dm(S.date[e])}, in euro e con le quantità di oggi</p>${barre(pos.map(x => [esc(x[0]), x[1], chg(x[1])]))}` : '<p class="sm mut">È l’ultimo giorno disponibile: scegli un giorno precedente.</p>'}</div>${sim}</div>`;
}
function mixMove(v) {
  const S = D.series, N = S.date.length; if (v === 'x') st.mp = null;
  else if (v === 'max' || v === 'min') { let b = -1; for (let k = Math.max(0, N - st.per); k < N; k++) if (S.stress[k] != null && (b < 0 || (v === 'max' ? S.stress[k] > S.stress[b] : S.stress[k] < S.stress[b]))) b = k; if (b >= 0) st.mp = S.date[b]; }
  else { const i = S.date.indexOf(st.mp) + +v; if (S.date[i]) { st.mp = S.date[i]; if (i < N - st.per) st.mp = S.date[N - st.per]; } }
  mixDraw();
}
function riskCharts() {
  mixDraw();
  const S = D.series, d = S.date.slice(-st.per), z = k => S[k].slice(-st.per), cr = z('credit'), b = cr.find(x => x != null);
  const p1 = v => pct(v, 1, false), n1 = v => nf(v, 1);
  chart('c-var', { t: 'VaR', d, l: [{ v: z('var'), n: 'VaR' }], f: p1, h: 170 });
  chart('c-vix', { t: 'VIX', d, l: [{ v: z('vix'), n: 'VIX' }], f: n1, refs: [15, 25], h: 170 });
  chart('c-str', { t: 'Indice di stress', d, l: [{ v: z('stress'), n: 'Stress' }], f: n1, refs: [0], h: 170 });
  chart('c-cre', { t: 'Credito', d, l: [{ v: cr.map(x => x == null ? null : x / b * 100), n: 'Credito' }], f: n1, h: 170 });
  chart('c-eur', { t: 'Euro dollaro', d, l: [{ v: z('eur'), n: 'Cambio' }], f: v => nf(v, 3), h: 170 });
  chart('c-ief', { t: 'IEF', d, l: [{ v: z('ief'), n: 'IEF' }], f: n1, h: 170 });
}

/* ---------- analisi ---------- */
const sma = (v, n) => { let s = 0; return v.map((x, i) => { s += x; if (i >= n) s -= v[i - n]; return i >= n - 1 ? s / n : null; }); };
const ema = (v, n) => { const k = 2 / (n + 1), o = []; let e = null, b = []; v.forEach(x => { if (x == null) return o.push(null); if (e == null) { b.push(x); if (b.length === n) e = avg(b); } else e = x * k + e * (1 - k); o.push(e); }); return o; };
const sd = (v, n) => v.map((_, i) => { if (i < n - 1) return null; const a = v.slice(i - n + 1, i + 1), m = avg(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / n); });
function rsi(v, n = 14) { let g = 0, l = 0; return v.map((x, i) => { if (!i) return null; const c = x - v[i - 1], u = Math.max(c, 0), w = Math.max(-c, 0); if (i <= n) { g += u / n; l += w / n; if (i < n) return null; } else { g = (g * (n - 1) + u) / n; l = (l * (n - 1) + w) / n; } return l === 0 ? 100 : 100 - 100 / (1 + g / l); }); }
function tech(h) {
  const c = h.c, m20 = sma(c, 20), m50 = sma(c, 50), m200 = sma(c, 200), s = sd(c, 20), e12 = ema(c, 12), e26 = ema(c, 26);
  const macd = c.map((_, i) => e12[i] != null && e26[i] != null ? e12[i] - e26[i] : null), sig = ema(macd, 9);
  return { m20, m50, m200, up: m20.map((m, i) => m == null ? null : m + 2 * s[i]), dw: m20.map((m, i) => m == null ? null : m - 2 * s[i]), rsi: rsi(c), macd, sig, hist: macd.map((m, i) => m != null && sig[i] != null ? m - sig[i] : null), s };
}
window.PMtech = tech;
const T3 = [['up', '▲', 'al rialzo'], ['mut', '=', 'neutro'], ['dn', '▼', 'al ribasso']];
/* ---------- P/E controllato ---------- */
let PE = { sp: null, items: {} }, pbusy = '', pmsg = '';
const med = a => { a = a.filter(x => x > 0).sort((x, y) => x - y); const n = a.length; return !n ? null : n % 2 ? a[n >> 1] : (a[n / 2 - 1] + a[n / 2]) / 2; };
const x1 = v => v == null ? '–' : v > 999 ? 'oltre 999' : nf(v, v >= 100 ? 0 : 1);
function peCalc(s) {
  if (s.type !== 'Azione' || s.p == null) return { na: 'Fondi, metalli e criptovalute non producono utili: il P/E non si applica.' };
  const w = PE.items[s.tk] || {}, te = s.eps ?? w.te ?? (s.ratio > 0 ? s.p / s.ratio : null), fe = w.fe ?? null, p = s.p;
  const src = []; // controlli sul dato
  if (s.ratio > 0) src.push(['Google Finance, valore pronto', s.ratio]);
  if (s.eps > 0) src.push(['Ricalcolo: prezzo ÷ utile Google', p / s.eps, nf(s.eps)]);
  if (w.te > 0) src.push([`Ricalcolo: prezzo ÷ utile ${w.src}`, p / w.te, nf(w.te)]);
  if (te == null) return { na: 'Utile per azione non disponibile. Premi il pulsante per cercarlo sul web.', w };
  const t = te > 0 ? med(src.map(x => x[1])) ?? p / te : null, f = fe > 0 ? p / fe : null, gv = s.eps > 0 ? p / s.eps : s.ratio > 0 ? s.ratio : null, wv = w.te > 0 ? p / w.te : null, spread = gv && wv ? Math.max(gv, wv) / Math.min(gv, wv) - 1 : null, intern = s.eps > 0 && s.ratio > 0 ? Math.abs(p / s.eps / s.ratio - 1) : null;
  const drop = te > 0 && fe > 0 && te > fe * 1.1, eff = drop ? f : t, gr = te > 0 && fe > 0 ? fe / te - 1 : null;
  const peers = D.stocks.filter(q => q.sec === s.sec && q.n !== s.n && q.type === 'Azione' && q.ratio > 0), sm = peers.length >= 4 ? med(peers.map(q => q.ratio)) : null;
  const cmp = (a, b) => a / b > 1.15 ? 2 : a / b < .85 ? 0 : 1, ck = [], bars = [];
  if (eff != null && w.hm) ck.push(['La sua storia', cmp(eff, w.hm), `${x1(eff)} contro ${x1(w.hm)}`]);
  else if (f != null && w.hf) ck.push(['La sua storia', cmp(f, w.hf), `atteso ${x1(f)} contro ${x1(w.hf)}`]);
  if (eff != null && sm) ck.push(['Il suo settore', cmp(eff, sm), `${x1(eff)} contro ${x1(sm)}`]);
  if (f != null && PE.sp) ck.push(['L’S&amp;P 500', cmp(f, PE.sp.f), `atteso ${x1(f)} contro ${x1(PE.sp.f)}`]);
  if (gr != null) { const g = t / (gr * 100); ck.push(['La crescita attesa', drop || gr <= 0 ? 2 : g < 1 ? 0 : g <= 2 ? 1 : 2, gr <= 0 ? `utili attesi ${pct(gr, 0)}` : `utili attesi ${pct(gr, 0)}`]); }
  const sc = ck.length ? avg(ck.map(x => x[1] - 1)) : null, cyc = /^(Energia|Materiali)/.test(s.sec) || /memori/i.test(s.ind || '');
  let v = te <= 0 ? 'Non valutabile con il P/E' : ck.length < 2 ? 'Dati insufficienti' : sc >= .6 ? 'Caro' : sc >= .25 ? 'Un po’ caro' : sc > -.25 ? 'Nella norma' : sc > -.6 ? 'Abbastanza conveniente' : 'A sconto';
  const dip = te > 0 && ck.length >= 2 && gr > 1.5; if (dip) v = 'Dipende dalle previsioni';
  if (cyc && !dip && te > 0 && ck.length >= 2 && sc <= -.25) v += ', ma con riserva';
  const col = te <= 0 || dip || ck.length < 2 ? 'mut' : sc >= .25 ? 'dn' : sc <= -.25 && !cyc ? 'up' : '';
  bars.push(['P/E ultimi 12 mesi', t, 1], ['P/E atteso', f, 1], ['Mediana storica', w.hm ?? w.hf, 0], ['Mediana del settore', sm, 0], ['S&amp;P 500, atteso', PE.sp && PE.sp.f, 0]);
  return { dip, intern, w, te, fe, t, f, eff, drop, gr, spread, src, ck, v, col, cyc, bars: bars.filter(x => x[1] != null), np: peers.length };
}
function peBox(s) {
  const q = peCalc(s), btn = `<button class="btn ghost" id="pref" ${pbusy ? 'disabled' : ''}>${pbusy ? 'Controllo…' : 'Ricontrolla sul web'}</button>`, st1 = `<p class="xs mut" role="status">${esc(pbusy || pmsg)}</p>`;
  const head = `<div class="head"><h2>È caro? Il P/E controllato</h2>${s.type === 'Azione' ? btn : ''}</div>${pbusy || pmsg ? st1 : ''}`;
  if (q.na) return `<div>${head}<p class="mut">${q.na}</p></div>`;
  const mx = Math.min(150, Math.max(...q.bars.map(x => x[1]))), dato = q.te <= 0 ? '' : q.spread == null ? (q.intern != null && q.intern < .05 ? 'Il conto torna con gli utili di Google, ma manca una seconda fonte.' : 'Una sola fonte: il dato non è ancora confermato.') : q.spread < .05 ? 'Due fonti indipendenti coincidono: il dato è affidabile.' : q.spread < .2 ? `Le fonti differiscono del ${pct(q.spread, 0, false)}: dato da prendere con margine.` : `Le fonti differiscono del ${pct(q.spread, 0, false)}: dato poco affidabile.`;
  const testo = q.te <= 0 ? `Negli ultimi 12 mesi la società è in perdita, quindi il P/E non esiste.${q.f ? ` Sugli utili attesi sarebbe <b>${x1(q.f)}</b>.` : ''}` : `Al prezzo di oggi paghi <b>${x1(q.eff)} volte</b> ${q.drop ? 'gli utili attesi' : 'gli utili di un anno'}${q.f && !q.drop ? `, <b>${x1(q.f)}</b> quelli attesi` : ''}. ${dato}`;
  const av = [];
  if (q.drop) av.push(`<b>Il P/E di Google inganna:</b> l’utile degli ultimi 12 mesi (${nf(q.te)}) è più alto di quello atteso (${nf(q.fe)}). Di solito c’è un guadagno straordinario o un calo in arrivo. Il valore più realistico è ${x1(q.f)}, non ${x1(q.t)}.`);
  if (q.dip) av.push(`<b>Giudizio sospeso:</b> gli analisti si aspettano utili ${nf(q.fe / q.te, 0)} volte più alti di oggi. Se le previsioni si avverano il titolo costa poco, altrimenti è molto caro.`);
  if (q.cyc && q.te > 0) av.push('<b>Azienda ciclica:</b> gli utili salgono e scendono molto. Un P/E basso può voler dire che gli utili sono al massimo, non che il titolo costa poco.');
  if (q.t > 150) av.push('<b>Utile quasi nullo:</b> con guadagni così piccoli il P/E sale a livelli poco significativi. Conta di più quello atteso.');
  if (!q.w.fe) av.push('<b>Mancano gli utili attesi:</b> premi “Ricontrolla sul web” per completare il giudizio.');
  const T = [['up', '▼', 'costa meno'], ['mut', '=', 'in linea'], ['dn', '▲', 'costa di più']];
  return `<div>${head}<p class="eu ${q.col}" style="margin-top:0">${q.v}</p><p style="max-width:80ch;margin:4px 0 14px">${testo}</p>
  <div class="two"><div><h3>P/E a confronto</h3><p class="xs mut">più è lungo, più costa ogni euro di utile</p><div class="pb">${q.bars.map(x => `<div><span>${x[0]}</span><span class="wb"><i class="${x[2] ? 'k' : ''}" style="width:${Math.min(100, x[1] / mx * 100)}%"></i></span><b class="r">${x1(x[1])}</b></div>`).join('')}</div></div>
  <div><h3>I controlli</h3><p class="xs mut">rispetto a ogni riferimento, con margine del 15%</p><div class="pie" style="margin-top:6px"><ul style="max-width:none">${q.ck.map(x => `<li><b class="${T[x[1]][0]}">${T[x[1]][1]}</b><span>${x[0]}</span><span class="mut" style="flex:none">${x[2]}</span><b class="${T[x[1]][0]}" style="flex:none;width:84px;text-align:right">${T[x[1]][2]}</b></li>`).join('') || '<li class="mut">Servono più dati.</li>'}</ul></div></div></div>
  ${av.map(x => `<p class="sm" style="margin-top:10px;max-width:90ch">${x}</p>`).join('')}
  <details style="margin-top:14px"><summary>Come è stato verificato</summary>${q.src.length ? tbl('pe', [['Fonte', x => esc(x[0]), null], ['Utile per azione', x => x[2] || '–', null, 'r'], ['P/E', x => x1(x[1]), null, 'r']], q.src, { name: 'Verifica del P/E' }) : ''}<p style="margin-top:10px">Il P/E è il prezzo diviso l’utile per azione. ${q.w.fe ? `Utile atteso ${nf(q.w.fe)}${q.w.hm || q.w.hf ? `, storia: ${esc(q.w.hn || 'mediana storica')}${q.w.lo ? ` (da ${x1(q.w.lo)} a ${x1(q.w.hi)})` : ''}` : ''}: ${okUrl(q.w.u) ? `<a href="${esc(q.w.u)}" target="_blank" rel="noopener" style="color:inherit">${esc(q.w.src)}</a>` : esc(q.w.src)}, dato del ${dmy(q.w.d)}. ` : ''}Settore: mediana dei ${q.np} titoli dello stesso settore nella tua lista. ${PE.sp ? `S&amp;P 500: ${esc(PE.sp.src)}, ${dmy(PE.sp.d)}.` : ''}</p></details>
  <p class="xs mut" style="margin-top:8px">Il P/E è un solo indizio: non considera debiti, cassa e qualità della società. Non è un consiglio di acquisto.</p></div>`;
}
const pshow = () => { if (on('analisi')) { const e = $('pebox'), s = D.stocks.find(x => x.n === st.an); if (e && s) e.innerHTML = peBox(s); } };
async function peRefresh() {
  const s = D && D.stocks.find(x => x.n === st.an); if (pbusy || !s) return;
  pbusy = 'Cerco utili e P/E su più fonti…'; pmsg = ''; pshow();
  try {
    const ask = window.claude && claude.use ? await limit(claude.use('sample'), 20000).catch(() => null) : null, lim = ask && ask.limits ? await ask.limits().catch(() => null) : null;
    if (!ask || !lim || !lim.webSearch) throw new Error('la ricerca sul web non è disponibile qui');
    const res = await ask(`Oggi è il ${new Date().toLocaleDateString('sv-SE')}. Cerca sul web i dati di valutazione più recenti di ${s.n} (${s.tk}), quotata in ${s.cur}. Confronta almeno due fonti e usa solo numeri trovati nelle pagine, nella valuta ${s.cur} e adeguati a eventuali frazionamenti. Prezzo attuale: ${s.p} ${s.cur}. Rispondi solo con un oggetto JSON, null dove non trovi il dato:\n{"te": utile per azione diluito ultimi 12 mesi, "fe": utile per azione atteso dagli analisti per i prossimi 12 mesi o il prossimo esercizio, "hm": P/E mediano o medio degli ultimi 5 anni, "lo": P/E minimo 5 anni, "hi": P/E massimo 5 anni, "src":"sito principale", "u":"https://... pagina principale", "d":"AAAA-MM-GG data del dato"}\nSe trovi il P/E atteso ma non l'utile atteso, calcola l'utile come prezzo della stessa pagina diviso il P/E atteso.`, { webSearch: true });
    const tx = res.text || '', o = JSON.parse(tx.slice(tx.indexOf('{'), tx.lastIndexOf('}') + 1)), n = (v, a, b) => typeof v === 'number' && isFinite(v) && v > a && v < b ? v : null;
    const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } }, hosts = new Set((res.sources || []).map(x => host(x.url)));
    if (!okUrl(o.u) || !hosts.has(host(o.u))) throw new Error('le fonti trovate non sono verificabili');
    const old = PE.items[s.tk] || {}, w = { te: n(o.te, -s.p * 5, s.p), fe: n(o.fe, -s.p * 5, s.p), hm: n(o.hm, 0, 1000), lo: n(o.lo, 0, 1000), hi: n(o.hi, 0, 1e4), src: String(o.src || host(o.u)).slice(0, 60), u: o.u, d: /^\d{4}-\d\d-\d\d$/.test(o.d) ? o.d : new Date().toLocaleDateString('sv-SE') };
    if (w.fe == null && w.te == null) throw new Error('nessun utile per azione trovato');
    if (w.te && s.eps && Math.sign(w.te) === Math.sign(s.eps) && (w.te / s.eps > 4 || w.te / s.eps < .25)) throw new Error('i numeri trovati non tornano con quelli di Google, li ho scartati');
    if (w.fe == null) w.fe = old.fe ?? null;
    if (w.hm == null) { w.hm = old.hm ?? null; w.hf = old.hf ?? null; w.lo = old.lo ?? null; w.hi = old.hi ?? null; w.hn = old.hn ?? null; } else w.hn = 'valore tipico di 5 anni';
    w.at = new Date().toISOString(); PE.items[s.tk] = w; pmsg = 'Controllato adesso.';
    const mine = Object.fromEntries(Object.entries(PE.items).filter(x => x[1].at)); try { localStorage.setItem('pm-pe', JSON.stringify(mine)); } catch { }
    if (ndb) await ndb.doc('pe/latest').set({ json: JSON.stringify(mine) }).catch(() => { });
  } catch (e) { const m = { not_granted: 'serve il tuo permesso', rate_limited: 'hai raggiunto il limite di utilizzo, riprova più tardi', timeout: 'Claude non risponde' }; pmsg = 'Controllo non riuscito: ' + (m[e && e.code] || (e instanceof SyntaxError ? 'risposta non leggibile, riprova' : e && e.message) || 'errore') + '.'; }
  pbusy = ''; pshow();
}
function peMerge(m) { for (const k in m || {}) { const a = PE.items[k], b = m[k]; if (b && typeof b === 'object' && b.at && (!a || !a.at || a.at < b.at)) PE.items[k] = b; } }
fetch('pe.json').then(r => r.json()).then(v => { PE = { sp: v.sp, items: { ...PE.items, ...v.items } }; try { peMerge(JSON.parse(localStorage.getItem('pm-pe'))); } catch { } coFill(); pshow(); }).catch(() => { });

function anello2(title, p, big, sub, col) {
  const C = 2 * Math.PI * 40, L = Math.max(0, Math.min(1, p || 0)) * C;
  return `<div class="an"><svg viewBox="0 0 120 120" role="img" aria-label="${title}: ${pct(p, 1, false)}"><circle cx="60" cy="60" r="40" fill="none" stroke="#303338" stroke-width="22"/><circle cx="60" cy="60" r="40" fill="none" stroke="${col}" stroke-width="22" stroke-dasharray="${L} ${C}" transform="rotate(-90 60 60)"/><text x="60" y="65" text-anchor="middle">${pct(p, 1, false)}</text></svg><div><h3>${title}</h3><p class="eu">${big}</p><p class="xs mut">${sub}</p></div></div>`;
}
// barre che partono dal centro: [nome, valore %, testo a destra]
function barre(rows, cls) {
  const mx = Math.max(...rows.map(x => Math.abs(x[1] || 0)), .001);
  return `<div class="dv">${rows.map(x => `<div><span>${x[0]}</span><span class="div"><i style="${x[1] >= 0 ? 'left:50%' : 'right:50%'};width:${Math.abs(x[1] || 0) / mx * 50}%;background:${cls || `var(--${x[1] >= 0 ? 'up' : 'dn'})`}"></i></span><span class="r">${x[2]}</span></div>`).join('')}</div>`;
}
let SZ = {}; try { SZ = JSON.parse(localStorage.getItem('pm-sz')) || {}; } catch { }
const sez = (k, t, s, h) => `<details class="sez" data-sz="${k}" ${SZ[k] ? 'open' : ''}><summary><span><b>${t}</b><span class="sm mut">${s}</span></span></summary><div>${h}</div></details>`;
document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.sz; if (!k) return; SZ[k] = e.target.open ? 1 : 0; try { localStorage.setItem('pm-sz', JSON.stringify(SZ)); } catch { } if (e.target.open) for (const id of charts.keys()) if (e.target.querySelector('#' + id)) draw(id); }, true);
function analisi() {
  const st0 = n => D.stocks.find(s => s.n === n) || {}, names = Object.keys(D.hist).sort((a, b) => (st0(b).own ? 1 : 0) - (st0(a).own ? 1 : 0) || (st0(b).val || 0) - (st0(a).val || 0) || a.localeCompare(b, 'it'));
  if (!names.length) { $('p-analisi').innerHTML = '<p>Non ci sono serie storiche. Premi Aggiorna.</p>'; return; }
  if (!D.hist[st.an]) { if (!xok && st0(st.an).n) { $('p-analisi').innerHTML = `<p>Carico lo storico di ${esc(st.an)}…</p>`; return; } st.an = names[0]; }
  const h = D.hist[st.an], s = st0(st.an), t = tech(h), L = a => a[a.length - 1], P = a => a[a.length - 2], N = h.c.length;
  const proxy = /^NYSEARCA:(GLD|SLV)/.test(s.tk || ''), live = s.p != null && !proxy && D.at.slice(0, 10) >= L(h.d), c = live ? s.p : L(h.c), cur = proxy ? 'USD' : s.cur || '';
  const YD = /^CURRENCY/.test(s.tk || '') ? 365 : 252, R = L(t.rsi), m20 = L(t.m20), m50 = L(t.m50), m200 = L(t.m200), b = (c - L(t.dw)) / (L(t.up) - L(t.dw)), full = !!(h.h && L(h.h) != null);
  const lst = (a, f, k) => a.slice(-k).map((x, i, q) => x ?? h.c[N - q.length + i]).reduce((x, y) => f(x, y)), top = k => lst(full ? h.h : h.c, Math.max, k), bot = k => lst(full ? h.l : h.c, Math.min, k), pos = k => Math.max(0, Math.min(1, (c - bot(k)) / (top(k) - bot(k) || 1)));
  const back = g => { const d0 = new Date(Date.parse(L(h.d)) - g * 864e5).toISOString().slice(0, 10); let i = N - 1; while (i > 0 && h.d[i] > d0) i--; return h.d[i] <= d0 ? c / h.c[i] - 1 : null; };
  const rr = h.c.slice(1).map((x, i) => x / h.c[i] - 1).slice(-YD), srt = [...rr].sort((x, y) => x - y), i5 = .05 * (srt.length - 1), v5 = -(srt[Math.floor(i5)] + (srt[Math.ceil(i5)] - srt[Math.floor(i5)]) * (i5 % 1));
  const volat = Math.sqrt(cov(rr, rr)) * Math.sqrt(YD), yr = h.c.slice(-YD); let pk = -1, dd = 0; yr.forEach(x => { pk = Math.max(pk, x); dd = Math.min(dd, x / pk - 1); });
  const volOk = full && h.v && L(h.v), va = volOk ? sma(h.v.map(x => x || 0), 20) : null, z = (L(h.c) - m20) / L(t.s);
  const VP = volOk ? vap(h, st.aper) : null;
  const pickBox = `<div class="aw"><select class="fld" id="asel" aria-label="Titolo">${pickList(s => D.hist[s.n])}</select><button class="btn" data-ai="${esc(st.an)}">Analisi di Claude</button></div>`;
  if (st.ap && st.ap !== 'quadro') return indPage({ h, s, t, c, cur, volOk, va, pick: pickBox });
  // segnali
  const side = m => m == null ? null : c / m - 1 > .005 ? 0 : c / m - 1 < -.005 ? 2 : 1, q3 = back(91), sg = [];
  const vsm = (n, m) => { const k = side(m); if (k != null) sg.push([`Prezzo e media ${n}`, k, `${pct(c / m - 1)} ${k === 1 ? 'praticamente sulla media' : ''}`]); };
  vsm('20 giorni', m20); vsm('50 giorni', m50); vsm('200 giorni', m200);
  sg.push(['MACD', L(t.hist) > 0 ? 0 : 2, L(t.hist) > 0 ? 'sopra il segnale' : 'sotto il segnale'], ['RSI', R > 70 || R < 30 ? 1 : R >= 50 ? 0 : 2, nf(R, 0) + (R > 70 ? ', ipercomprato' : R < 30 ? ', ipervenduto' : '')]);
  if (q3 != null) sg.push(['Ultimi 3 mesi', q3 > .03 ? 0 : q3 < -.03 ? 2 : 1, pct(q3)]);
  const n3 = [0, 1, 2].map(k => sg.filter(x => x[1] === k).length), tot = sg.length, quadro = n3[0] >= tot - 1 ? 'nettamente al rialzo' : n3[2] >= tot - 1 ? 'nettamente al ribasso' : n3[0] > n3[2] ? 'più al rialzo che al ribasso' : n3[2] > n3[0] ? 'più al ribasso che al rialzo' : 'incerto';
  const ab = [['20', m20], ['50', m50], ['200', m200]].filter(x => x[1] != null), su = ab.filter(x => c > x[1]).map(x => x[0]), giu = ab.filter(x => c <= x[1]).map(x => x[0]);
  const medie = !giu.length ? 'Il prezzo è sopra tutte le medie mobili.' : !su.length ? 'Il prezzo è sotto tutte le medie mobili.' : `Il prezzo è sopra la media a ${su.join(' e ')} giorni, sotto quella a ${giu.join(' e ')}.`;
  const C = 2 * Math.PI * 40, col = ['var(--up)', '#888b91', 'var(--dn)']; let off = 0;
  const arcs = n3.map((k, i) => { const l = k / tot * C, a = l ? `<circle cx="60" cy="60" r="40" fill="none" stroke="${col[i]}" stroke-width="26" stroke-dasharray="${Math.max(0, l - (k < tot ? 1.2 : 0))} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"/>` : ''; off += l; return a; }).join('');
  const lv = [['Resistenza 20 giorni', top(20)], ['Supporto 20 giorni', bot(20)], ['Media 20', m20], ['Media 50', m50], ['Media 200', m200], ...(!proxy ? [['Il tuo prezzo medio', s.pm && s.pe ? s.pc === s.cur ? s.pm : s.pm * s.p / s.pe : null], ['Target analisti', s.t], ['Massimo 52 sett.', s.hi], ['Minimo 52 sett.', s.lo]] : [])].filter(x => x[1] != null).sort((x, y) => y[1] - x[1]);
  const per = [['1 settimana', back(7)], ['1 mese', back(30)], ['3 mesi', q3], ['6 mesi', back(182)], ['1 anno', back(365)]].filter(x => x[1] != null);
  const off52 = !proxy && s.off != null ? -s.off : 1 - c / Math.max(...yr);
  // indicatori in dettaglio
  const rows = [['Prezzo', price(c, cur), live ? chg(s.d, 2) + ' nell’ultima seduta' : 'chiusura del ' + dmy(L(h.d)), 'ultimo prezzo ricevuto da Google']];
  if (proxy) rows.push(['Serie usata', /GLD/.test(s.tk) ? 'SPDR Gold (GLD)' : 'iShares Silver (SLV)', 'al posto dell’ETC', 'Google non quota l’ETC: l’andamento è quasi identico, il prezzo no']);
  else rows.push(['Target medio analisti', price(s.t, cur), s.pot != null ? chg(s.pot) + ' · ' + esc(s.cons || '') : '', 'media degli obiettivi a circa 12 mesi']);
  const ds = m => m == null ? '' : chg(c / m - 1);
  rows.push(['Media 20', nf(m20), ds(m20), 'direzione di breve, circa un mese'], ['Media 50', nf(m50), ds(m50), 'direzione di medio periodo'], ['Media 200', nf(m200), ds(m200), 'direzione di fondo'],
    ['RSI (14)', nf(R, 1), R > 70 ? 'ipercomprato' : R < 30 ? 'ipervenduto' : R >= 50 ? 'forza positiva' : 'forza negativa', 'forza dei rialzi rispetto ai ribassi, da 0 a 100'],
    ['MACD (12, 26, 9)', nf(L(t.macd)), `segnale ${nf(L(t.sig))}, slancio ${Math.abs(L(t.hist)) > Math.abs(P(t.hist)) ? 'in aumento' : 'in calo'}`, 'accelerazione: sopra il segnale spinge al rialzo'],
    ['Bollinger · %B', pct(b, 0, false), `da ${nf(L(t.dw))} a ${nf(L(t.up))}`, 'posizione tra la banda bassa (0%) e quella alta (100%)']);
  let K = null;
  if (full && h.h.slice(-16).every(x => x != null)) {
    const k = i => { const a = Math.max(...h.h.slice(i - 13, i + 1)), d = Math.min(...h.l.slice(i - 13, i + 1)); return (h.c[i] - d) / (a - d || 1) * 100; }; K = k(N - 1); const DD = (K + k(N - 2) + k(N - 3)) / 3;
    const st1 = h.h.findIndex(x => x != null), tr = h.c.slice(st1).map((x, j) => { const i = j + st1; return j ? Math.max(h.h[i] - h.l[i], Math.abs(h.h[i] - h.c[i - 1]), Math.abs(h.l[i] - h.c[i - 1])) : 0; }), atr = wilder(tr.slice(1), 14);
    rows.push(['Stocastico (14, 3)', nf(K, 1), `%D ${nf(DD, 1)}, ${K > 80 ? 'ipercomprato' : K < 20 ? 'ipervenduto' : 'zona neutra'}`, 'dove chiude nel range degli ultimi 14 giorni'], ['ATR (14)', nf(atr), pct(atr / c, 1, false) + ' del prezzo', 'quanto si muove di solito in un giorno']);
  }
  rows.push(['Z-score · 20 giorni', nf(z), Math.abs(z) > 2 ? 'molto lontano dalla media' : Math.abs(z) > 1 ? 'lontano dalla media' : 'vicino alla media', 'distanza dalla media 20, in deviazioni standard'], ['Volatilità annua', pct(volat, 0, false), volat > .6 ? 'molto alta' : volat > .35 ? 'alta' : volat > .2 ? 'media' : 'bassa', 'ampiezza tipica dei movimenti in un anno'],
    ['Calo massimo in un anno', pct(dd, 0), '', 'peggior discesa dal punto più alto al più basso successivo'], ['Giorni in rialzo', pct(rr.filter(x => x > 0).length / rr.length, 0, false), `su ${rr.length} giorni`, 'quante sedute hanno chiuso in positivo'], ['Giorno migliore e peggiore', pct(srt[srt.length - 1], 1), chg(srt[0]), 'estremi dell’ultimo anno']);
  const Z = sqz(h), zr = Z && Z.runs[Z.runs.length - 1]; if (Z) rows.push(['Squeeze', zr && zr.open ? 'attivo' : 'assente', zr ? zr.open ? 'da ' + gg(zr.g) : 'ultimo finito il ' + dmy(h.d[zr.z]) : '', 'fase in cui il prezzo si muove pochissimo']);
  if (volOk) rows.push(['Volume · ultimo giorno', nf(L(h.v) / 1e6, 1) + ' mln', nf(L(h.v) / L(va), 1) + '× la media a 20 giorni', 'un movimento con volumi alti è più affidabile']);
  const days = h.d.map((d, i) => ({ d, i })).slice(-60).reverse(), c1 = (l, a, d = 2) => [l, ...num(x => a[x.i], d)];
  $('p-analisi').innerHTML = `
  ${pickBox}${indNav()}
  <div>${h2(esc(st.an), 'dati fino al ' + dmy(L(h.d)))}<p class="big">${price(c, cur)}</p>${live && s.d != null ? `<p style="margin-top:6px">${chg(s.d, 2)} nell’ultima seduta</p>` : ''}<div id="expr" class="ex"></div><p style="margin:12px 0 16px;max-width:80ch"><b>Prezzo ${quadro}:</b> su ${tot} segnali, al rialzo ${n3[0]}, al ribasso ${n3[2]}${n3[1] ? `, neutri ${n3[1]}` : ''}. ${medie}</p>
  <div id="duebox">${proxy ? '' : dueBox(s)}</div>
  <div class="two"><div><h3>I segnali, a colpo d’occhio</h3><p class="xs mut">verde al rialzo, grigio neutro, rosso al ribasso: è la direzione del prezzo, non un voto all’azienda</p><div class="pie"><svg viewBox="0 0 120 120" role="img" aria-label="Segnali: ${n3[0]} al rialzo, ${n3[1]} neutri, ${n3[2]} al ribasso">${arcs}<text x="60" y="59" text-anchor="middle">${n3[0]} su ${tot}</text><text x="60" y="70" text-anchor="middle" class="s">al rialzo</text></svg><ul>${sg.map(x => `<li><b class="${T3[x[1]][0]}" title="${T3[x[1]][2]}">${T3[x[1]][1]}</b><span>${x[0]}</span><span class="r mut" style="flex:none;max-width:52%">${x[2]}</span></li>`).join('')}</ul></div></div>
  <div><h3>Quanto si è mosso</h3><p class="xs mut">variazione del prezzo per periodo</p>${barre(per.map(x => [x[0], x[1], chg(x[1])]))}</div></div></div>
  <div><div class="head"><h2>Grafici</h2>${seg('aper', PER, st.aper)}</div>${full ? `<h3>Candele${VP ? ' e volumi per prezzo (VAP)' : ''}</h3><div class="chart" id="a-c" style="margin-bottom:${VP ? 8 : 24}px"></div>${VP ? vapBox(VP, c, cur) : ''}` : ''}${bollBox()}</div>
  <div>${h2('Livelli da tenere d’occhio')}<p class="sm mut" style="margin-bottom:8px">Quanto dista ogni livello dal prezzo di adesso, ${price(c, cur)}. A destra i livelli sopra, a sinistra quelli sotto.</p>${barre(lv.map(x => [x[0], x[1] / c - 1, `<b>${nf(x[1], x[1] >= 10000 ? 0 : 2)}</b> <span class="mut">${pct(x[1] / c - 1, 0)}</span>`]), '#b7b9bd')}</div>
  ${newsOf(st.an)}${s.why ? `<div><h3>Contesto geopolitico</h3><p style="max-width:80ch;margin-top:4px">Rischio ${esc((s.risk || '–').toLowerCase())}, vento ${esc((s.wind || '–').toLowerCase())}. ${esc(s.why)}.</p></div>` : ''}
  <div class="szs">${sez('due', 'Ogni segnale, visto dai due lati', 'rialzo e possibile sconto', `${dueSeg(sg, t, c)}`)}${sez('dove', 'Dove si trova adesso', 'RSI, bande, massimi e minimi del mese', `<div>${h2('Dove si trova adesso')}<div class="two">${scala('RSI', R, 0, 0, 100, [[0, '0'], [30, '30'], [70, '70'], [100, '100']], R > 70 ? 'Ipercomprato: è salito molto e in fretta.' : R < 30 ? 'Ipervenduto: è sceso molto e in fretta.' : R >= 50 ? 'Zona normale, prevalgono i rialzi.' : 'Zona normale, prevalgono i ribassi.')}${scala('Bande di Bollinger (%)', b * 100, 0, -20, 120, [[0, 'banda bassa'], [100, 'banda alta']], b > 1 ? 'Sopra la banda alta: movimento insolito al rialzo.' : b < 0 ? 'Sotto la banda bassa: movimento insolito al ribasso.' : 'Dentro le bande: movimento nella norma.')}${scala('Range 20 giorni (%)', pos(20) * 100, 0, 0, 100, [[0, 'minimo ' + nf(bot(20))], [100, 'massimo ' + nf(top(20))]], pos(20) > .8 ? 'Vicino al massimo del mese.' : pos(20) < .2 ? 'Vicino al minimo del mese.' : 'Nella parte centrale del mese.')}${scala('Distanza dalla media 20 (z-score)', z, 1, -3, 3, [[-3, 'molto sotto'], [0, 'sulla media'], [3, 'molto sopra']], Math.abs(z) > 2 ? 'Molto lontano dalla media: distanza rara.' : Math.abs(z) > 1 ? 'Lontano dalla media, ma ancora nella norma.' : 'Vicino alla media.')}</div></div>`)}${sez('costa', 'Quanto può costarti', 'giornata brutta, distanza dal massimo, peso', `<div>${h2('Quanto può costarti')}<div class="an3">${anello2('Giornata brutta', v5, s.val ? '−' + eur(s.val * v5) : '−' + nf(c * v5) + ' ' + esc(cur), s.val ? 'sulla tua posizione, 1 giorno su 20 può andare peggio' : 'per azione, 1 giorno su 20 può andare peggio', 'var(--dn)')}${anello2('Dal massimo dell’anno', off52, pct(-off52, 0), 'quanto è sotto il punto più alto', '#b7b9bd')}${s.val ? anello2('Peso in portafoglio', s.val / own().reduce((a, x) => a + (x.val || 0), 0), eur(s.val), nf(s.q, 0, { maximumFractionDigits: 4 }) + ' quote', '#f4f4f4') : anello2('Volatilità annua', volat, pct(volat, 0, false), 'ampiezza tipica dei movimenti in un anno', '#b7b9bd')}</div></div>`)}${sez('ev', 'Valore atteso', 'i tuoi tre scenari, con probabilità', `<div id="evb">${evBox(s)}</div>`)}${sez('pe', 'È caro? Il P/E', 'confronto con il passato e i concorrenti', `<div id="pebox">${peBox(s)}</div>`)}${sez('det', 'Tutti gli indicatori', 'valore e lettura di ognuno', `<div>${h2('Nel dettaglio')}${tbl('an', [['Indicatore', x => x[0], null], ['Valore', x => x[1], null, 'r'], ['Lettura', x => x[2], null, 'l'], ['Cosa misura', x => `<span class="mut">${x[3]}</span>`, null, 'l']], rows, { name: 'Indicatori tecnici' })}</div>`)}${sez('sto', 'Storico giornaliero', 'ultimi 60 giorni di Borsa', `<div>${h2('Storico giornaliero', 'ultimi 60 giorni di Borsa')}${tbl('ad', [['Data', x => dmy(x.d), x => x.d], ...(full ? [c1('Apertura', h.o), c1('Massimo', h.h), c1('Minimo', h.l)] : []), c1('Chiusura', h.c), ['Variazione', ...pctCol(x => x.i ? h.c[x.i] / h.c[x.i - 1] - 1 : null, 2)], ...(volOk ? [['Volume mln', ...num(x => h.v[x.i] == null ? null : h.v[x.i] / 1e6, 1)]] : []), c1('Media 20', t.m20), c1('Media 50', t.m50), c1('Media 200', t.m200), c1('RSI', t.rsi, 1), c1('MACD', t.macd), c1('Segnale', t.sig)], days, { tall: 1, name: 'Storico del titolo' })}</div>`)}</div>
  <p class="sm mut">Gli indicatori descrivono il passato, non prevedono il prezzo e non sono un consiglio di acquisto o vendita.</p>`;
  const n = -st.aper, d = h.d.slice(n), q = a => a.slice(n), pf = v => nf(v, v >= 1000 ? 0 : 2);
  exDraw(); exAsk();
  if (full) chart('a-c', { t: 'Candele', d, l: [], candle: { o: q(h.o), h: q(h.h), l: q(h.l), c: q(h.c) }, vap: VP, f: pf, h: innerWidth > 900 ? 400 : 320 });
  bollDraw();
}
// VAP (Volume at Price): il volume di ogni giorno distribuito in parti uguali tra minimo e massimo, in 24 fasce di prezzo
function vap(h, n, k = 24) {
  const H = h.h.slice(-n), Lo = h.l.slice(-n), V = h.v.slice(-n), lo = Math.min(...Lo.filter(x => x != null)), hi = Math.max(...H.filter(x => x != null)), g = (hi - lo) / k, v = Array(k).fill(0); if (!(g > 0)) return null;
  V.forEach((q, i) => { const a = Lo[i], b = H[i]; if (!q || a == null || b == null) return; if (b - a < g * 1e-6) { v[Math.min(k - 1, Math.floor((a - lo) / g))] += q; return; } for (let j = 0; j < k; j++) { const o = Math.min(b, lo + g * (j + 1)) - Math.max(a, lo + g * j); if (o > 0) v[j] += q * o / (b - a); } });
  const T = v.reduce((a, b) => a + b, 0); if (!T) return null; const K = v.indexOf(Math.max(...v)); let a = K, z = K, s = v[K];
  while (s < .7 * T && (a > 0 || z < k - 1)) { if (z === k - 1 || a > 0 && v[a - 1] >= v[z + 1]) s += v[--a]; else s += v[++z]; } // zona che contiene il 70% degli scambi
  return { v, lo, hi, g, T, k: K, a, z, poc: lo + g * (K + .5), va: [lo + g * a, lo + g * (z + 1)] };
}
function vapBox(p, c, cur) {
  const mid = i => p.lo + p.g * (i + .5), big = p.v.map((x, i) => ({ x, i, m: mid(i) })).filter(q => q.x >= p.v[p.k] * .5 && q.x >= (p.v[q.i - 1] || 0) && q.x >= (p.v[q.i + 1] || 0) && Math.abs(q.m / c - 1) > .01), sopra = big.filter(q => q.m > c).sort((a, b) => a.m - b.m)[0], sotto = big.filter(q => q.m < c).sort((a, b) => b.m - a.m)[0], dove = c > p.va[1] ? 2 : c < p.va[0] ? 0 : 1, su = p.v.reduce((t, x, i) => t + (mid(i) > c ? x : 0), 0) / p.T;
  return `<p class="sm key"><span><i style="border-top-style:dashed"></i>prezzo più scambiato</span></p><p class="xs mut">Barre a destra: quanto si è scambiato a ogni prezzo. Le più chiare contengono il 70% degli scambi.</p>
  <div class="tiles" style="margin:12px 0">${tile('Prezzo più scambiato', price(p.poc, cur), pct(p.poc / c - 1) + ' dal prezzo di adesso')}${tile('70% degli scambi', nf(p.va[0]) + ' – ' + nf(p.va[1]), 'la zona di maggiore accordo')}${tile('Zona sopra', sopra ? price(sopra.m, cur) : 'nessuna', sopra ? pct(sopra.m / c - 1) + ', possibile resistenza' : 'pochi scambi più in alto')}${tile('Zona sotto', sotto ? price(sotto.m, cur) : 'nessuna', sotto ? pct(sotto.m / c - 1) + ', possibile supporto' : 'pochi scambi più in basso')}</div>
  <p style="max-width:80ch;margin-bottom:24px">${['Oggi il prezzo è <b>sotto la zona di accordo</b>: si paga meno di quanto si è pagato quasi sempre nel periodo.', 'Oggi il prezzo è <b>dentro la zona di accordo</b>: si muove dove si è scambiato di più nel periodo.', 'Oggi il prezzo è <b>sopra la zona di accordo</b>: si paga più di quanto si è pagato quasi sempre nel periodo.'][dove]} Il ${pct(su, 0, false)} degli scambi è avvenuto a prezzi più alti di adesso. <span class="mut">Stima dai dati giornalieri: cambia con il periodo scelto e non dice se il titolo è caro.</span></p>`;
}
/* prezzo e bande di Bollinger, con periodo, giorni della banda e scala dei prezzi regolabili */
const BPER = [...PER, [9999, 'Tutto']], pnum = t => { t = String(t).trim(); if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); return parseFloat(t); };
function bdata() {
  const h = D.hist[st.an], n = -(st.bper || 63), k = st.bn || 20, m = sma(h.c, k), s = sd(h.c, k), q = a => a.slice(n), up = m.map((x, i) => x == null ? null : x + 2 * s[i]), dw = m.map((x, i) => x == null ? null : x - 2 * s[i]);
  const a = [...q(h.c), ...q(up), ...q(dw), ...q(sma(h.c, 50)), ...q(sma(h.c, 200))].filter(x => x != null), lo = Math.min(...a), hi = Math.max(...a), p = (hi - lo) * .05 || 1, L = [Math.max(0, lo - p), hi + p], key = [st.an, st.bper, st.bn, h.d[h.d.length - 1]].join('|');
  if (!st.bl || st.bl.key !== key) st.bl = { key, v: null };
  return { h, k, q, m, up, dw, L, v: st.bl.v || L };
}
function bollBox() {
  return `<h3>Prezzo e bande di Bollinger</h3><div class="ctl"><div><span class="sm mut">Periodo del grafico</span>${seg('bper', BPER, st.bper || 63)}</div><div><span class="sm mut">Giorni della banda</span>${seg('bn', [[10, '10'], [20, '20'], [50, '50']], st.bn || 20)}</div></div>
  <p class="sm key"><span><i></i>prezzo</span><span style="color:#8ab4f8"><i></i>banda alta e bassa</span><span style="color:#8ab4f8"><i style="border-top-style:dashed"></i>centro</span><span style="color:var(--mut)"><i style="border-top-style:dotted"></i>media 50</span><span style="color:var(--mid)"><i></i>media 200</span></p>
  <div class="chart" id="a-p"></div>
  <div class="ran"><div class="rg"><i id="b-fill"></i><input type="range" id="b-lo" min="0" max="1000" aria-label="Prezzo minimo del grafico"><input type="range" id="b-hi" min="0" max="1000" aria-label="Prezzo massimo del grafico"></div>
  <div class="rf"><label class="sm mut">Da<input class="fld" id="b-a" inputmode="decimal"></label><label class="sm mut">A<input class="fld" id="b-z" inputmode="decimal"></label><button class="btn ghost" id="b-zoom">Zoom sul prezzo</button><button class="btn ghost" id="b-auto">Automatico</button></div></div><p class="sm" id="b-say" style="margin-top:8px;max-width:80ch"></p>`;
}
function bollDraw(keep) {
  if (!$('a-p') || !on('analisi')) return; const b = bdata(), { h, q, L, v, k } = b, d2 = v[1] >= 1000 ? 0 : 2, pf = x => nf(x, x >= 10000 ? 0 : 2);
  chart('a-p', { t: 'Prezzo e bande di Bollinger', d: q(h.d), lim: v, grid: innerWidth > 900 ? 8 : 6, band: [q(b.up), q(b.dw)], l: [{ v: q(sma(h.c, 200)), n: 'M200', c: 'var(--mid)', w: 1.5 }, { v: q(sma(h.c, 50)), n: 'M50', c: 'var(--mut)', dash: '1.5 3', w: 1.5 }, { v: q(b.m), n: 'Centro', c: '#8ab4f8', dash: '5 3', w: 1.25 }, { v: q(b.up), n: 'Alta', c: '#8ab4f8', w: 1.5 }, { v: q(b.dw), n: 'Bassa', c: '#8ab4f8', w: 1.5 }, { v: q(h.c), n: 'Prezzo', w: 2 }], f: pf, h: innerWidth > 900 ? 420 : 340 });
  const f = x => Math.round((x - L[0]) / (L[1] - L[0]) * 1000), a = f(v[0]), z = f(v[1]); $('b-lo').value = a; $('b-hi').value = z; $('b-fill').style.cssText = `left:${Math.max(0, a) / 10}%;right:${100 - Math.min(1000, z) / 10}%`;
  if (keep !== 'txt') { $('b-a').value = nf(v[0], d2); $('b-z').value = nf(v[1], d2); }
  const N = h.c.length - 1, c = h.c[N], u = b.up[N], w = b.dw[N], cp = q(h.c), U = q(b.up), W = q(b.dw), ok = U.filter(x => x != null).length, out = cp.filter((x, i) => U[i] != null && (x > U[i] || x < W[i])).length, hid = cp.filter(x => x < v[0] || x > v[1]).length;
  $('b-say').innerHTML = u == null ? 'Lo storico è troppo corto per questa banda.' : `Al ${dmy(h.d[N])}: banda alta <b>${pf(u)}</b>, centro <b>${pf(b.m[N])}</b>, banda bassa <b>${pf(w)}</b>. Il prezzo (${pf(c)}) è ${c > u ? 'sopra la banda alta' : c < w ? 'sotto la banda bassa' : `al ${pct((c - w) / (u - w), 0, false)} della banda, da 0% in basso a 100% in alto`}. Nel periodo ha chiuso fuori dalle bande ${out} ${out === 1 ? 'volta' : 'volte'} su ${ok}.${hid ? ` <span class="mut">Con questa scala ${hid} ${hid === 1 ? 'chiusura resta' : 'chiusure restano'} fuori dal grafico.</span>` : ''}`;
}
function bollSet(a, z, keep) { const { L } = bdata(), g = (L[1] - L[0]) * .02; if (!isFinite(a) || !isFinite(z) || a < 0) return bollDraw(); if (z < a) [a, z] = [z, a]; if (z - a < g) z = a + g; st.bl.v = [a, z]; bollDraw(keep); }
document.addEventListener('input', e => { const i = e.target.id; if (i !== 'b-lo' && i !== 'b-hi') return; const { L } = bdata(), f = x => L[0] + (L[1] - L[0]) * x / 1000; let a = +$('b-lo').value, z = +$('b-hi').value; if (z - a < 20) { if (i === 'b-lo') a = Math.max(0, z - 20); else z = Math.min(1000, a + 20); if (z - a < 20) { a = Math.min(a, 980); z = a + 20; } } bollSet(f(a), f(z)); });
document.addEventListener('change', e => { if (e.target.id === 'b-a' || e.target.id === 'b-z') bollSet(pnum($('b-a').value), pnum($('b-z').value)); });
function bollBtn(id) { const b = bdata(); if (id === 'b-auto') st.bl.v = null; else { const x = b.q(b.h.c).slice(-21), u = [...x, ...b.up.slice(-21), ...b.dw.slice(-21)].filter(y => y != null), lo = Math.min(...u), hi = Math.max(...u), p = (hi - lo) * .08; st.bl.v = [Math.max(0, lo - p), hi + p]; } bollDraw(); }
function wilder(v, n) { let a = avg(v.slice(0, n)); for (let i = n; i < v.length; i++) a = (a * (n - 1) + v[i]) / n; return a; }

/* ---------- conti: circa 60 dati di bilancio per ogni azione (StockAnalysis, tramite il foglio di supporto) e incroci ---------- */
// CO.t[ticker] = { at, d, …valori }: importi nella valuta del titolo, percentuali in decimali; te e fe = utile per azione passato e atteso
let CO = { t: {} }, coRun = false, coNext = 0;
const COLB = {"Market Cap": "mc", "Enterprise Value": "ev", "PE Ratio": "pe", "Forward PE": "fpe", "PS Ratio": "ps", "PB Ratio": "pb", "P/FCF Ratio": "pfcf", "PEG Ratio": "peg", "EV / EBITDA": "eveb", "Current Ratio": "cr", "Quick Ratio": "qr", "Debt / Equity": "de", "Debt / EBITDA": "deb", "Debt / FCF": "dfcf", "Interest Coverage": "ic", "Return on Equity (ROE)": "roe", "Return on Assets (ROA)": "roa", "Return on Invested Capital (ROIC)": "roic", "Weighted Average Cost of Capital (WACC)": "wacc", "Beta (5Y)": "beta", "52-Week Price Change": "p52", "50-Day Moving Average": "m50", "200-Day Moving Average": "m200", "Relative Strength Index (RSI)": "rsi", "Short % of Float": "sh", "Short Ratio (days to cover)": "shd", "Owned by Insiders (%)": "ins", "Owned by Institutions (%)": "ist", "Shares Change (YoY)": "dil", "Revenue": "rev", "Gross Profit": "gp", "Operating Income": "op", "Net Income": "ni", "EBITDA": "ebitda", "Earnings Per Share (EPS)": "eps", "Cash & Investments": "cash", "Total Debt": "debt", "Net Cash": "ncash", "Operating Cash Flow": "ocf", "Capital Expenditures": "capex", "Free Cash Flow": "fcf", "Gross Margin": "gm", "Operating Margin": "om", "Profit Margin": "pm", "FCF Margin": "fm", "Dividend Yield": "dy", "Dividend Growth (YoY)": "dg", "Years of Dividend Growth": "dgy", "Payout Ratio": "pay", "Buyback Yield": "bb", "FCF Yield": "fy", "Price Target": "t", "Analyst Consensus": "cons", "Analyst Count": "na", "Altman Z-Score": "z", "Piotroski F-Score": "f", "EV / Sales": "evs"};
const coOk = x => x && typeof x === 'object' && typeof x.at === 'string', coV = s => s && CO.t[s.tk] || null;
function coMerge(m) { let k = 0; for (const t in m || {}) { const a = CO.t[t], b = m[t]; if (coOk(b) && (!a || a.at < b.at)) { CO.t[t] = b; k++; } } if (k) coFill(); return k; }
// completa P/E e bilanci dove mancano o dove la lettura nuova è più recente
function coFill() {
  for (const tk in CO.t) { const c = CO.t[tk], w = PE.items[tk];
    if (!w || w.co || !w.at || w.at < c.at) { const o = w && !w.co ? w : {}; PE.items[tk] = { ...o, ...(c.te != null ? { te: c.te } : {}), ...(c.fe != null ? { fe: c.fe } : {}), hm: o.hm ?? c.hm ?? null, hn: o.hm ? o.hn : c.hn, src: 'StockAnalysis', u: coUrl(tk), d: c.d, at: w && w.at, co: 1 }; }
    if (MOD) { const b = MOD.bal[tk]; if (!b || b.co || !b.at || b.at < c.at) { const G = x => x == null ? null : x / 1e9; if (c.debt != null || c.z != null || c.rev != null) MOD.bal[tk] = { debt: G(c.debt ?? 0), cash: G(c.cash), rev: G(c.rev), fcf: G(c.fcf), z: c.z ?? null, g: c.g ?? null, d: c.d, src: 'StockAnalysis', u: coUrl(tk), at: b && b.at, co: 1 }; } }
  } SK = '';
}
const coUrl = tk => { const [e, t] = tk.split(':'); return 'https://stockanalysis.com/' + (e === 'NYSE' || e === 'NASDAQ' ? 'stocks/' + t.toLowerCase() : 'quote/' + (e === 'TSE' ? 'tsx' : e.toLowerCase()) + '/' + t) + '/statistics/'; };
fetch('conti.json').then(r => r.json()).then(v => { try { coMerge(JSON.parse(localStorage.getItem('pm-co'))); } catch { } coMerge(v.t); coDone(); }).catch(() => { });
function coDone() { if (!D) return; if (page === 'valore') valore(); dueShow(); pshow(); if (on('stato')) sperimentale(true); }
const secMed = (s, k) => { const v = D.stocks.filter(q => q.sec === s.sec && q.type === 'Azione').map(q => coV(q)).filter(q => q && q[k] != null && (!/^(pe|fpe|eveb|pfcf|ps|pb|peg)$/.test(k) || q[k] > 0)).map(q => q[k]); return v.length >= 4 ? med0(v) : null; };
const P1 = v => pct(v, 1, false), xf = v => nf(v, v >= 100 ? 0 : 1) + '×';
// voce: [nome, chiave, formato, voto(v, c) → 1|0|-1|null, spiegazione]
const up3 = (a, b) => v => v >= a ? 1 : v < b ? -1 : 0, dn3 = (a, b) => v => v <= a ? 1 : v > b ? -1 : 0;
const COG = bank => [
  ['Redditività', 'quanto guadagna', [
    ...(bank ? [] : [['Margine lordo', 'gm', P1, null, 'resta dopo il costo dei prodotti'], ['Margine operativo', 'om', P1, up3(.15, .05), 'resta dopo tutte le spese di gestione']]), ['Margine netto', 'pm', P1, up3(.1, 0), 'utile finale su 100 di ricavi'], ['ROE', 'roe', P1, bank ? up3(.12, .06) : up3(.15, .05), 'guadagno sul capitale dei soci'], ...(bank ? [] : [['ROIC', 'roic', P1, up3(.12, .05), 'guadagno su tutto il capitale investito']]), ['Qualità dei conti (Piotroski)', 'f', v => nf(v, 0) + ' su 9', up3(7, 4), '9 controlli su utili, debito ed efficienza']]],
  ['Crescita', 'secondo gli analisti, all’anno', [['Ricavi attesi', 'g', v => pct(v, 1), up3(.08, 0), 'crescita media prevista'], ['Utili attesi', 'eg', v => pct(v, 1), up3(.1, 0), 'crescita media prevista per azione'], ['Numero di azioni', 'dil', v => pct(v, 1), dn3(0, .03), 'se aumenta, la tua fetta si riduce']]],
  ...(bank ? [] : [['Solidità', 'se regge i momenti difficili', [['Debito su EBITDA', 'deb', xf, dn3(2.5, 4.5), 'anni di guadagni lordi per ripagarlo'], ['Copertura degli interessi', 'ic', xf, up3(6, 2), 'quante volte l’utile paga gli interessi'], ['Liquidità corrente', 'cr', v => nf(v, 1), up3(1.2, .8), 'crediti e cassa contro debiti a breve'], ['Indice di Altman', 'z', v => nf(v, 1), up3(3, 1.8), 'sotto 1,8 rischio di crisi']]]]),
  ['Prezzo', 'quanto lo paghi', [['P/E ultimi 12 mesi', 'pe', xf, null, 'prezzo su utili passati'], ['P/E atteso', 'fpe', xf, 'sec', 'prezzo su utili futuri'], ['PEG', 'peg', v => nf(v, 2), dn3(1, 2.5), 'P/E diviso crescita: sotto 1 è basso'], ...(bank ? [['Prezzo su patrimonio', 'pb', xf, 'sec', 'prezzo su capitale dei soci']] : [['EV/EBITDA', 'eveb', xf, 'sec', 'valore dell’azienda, debiti inclusi, su guadagni lordi'], ['Prezzo su cassa', 'pfcf', xf, 'sec', 'prezzo su cassa generata']])]],
  ['Azionisti', 'cosa torna a chi possiede il titolo', [['Dividendo', 'dy', P1, null, 'rendimento annuo'], ['Quota di utili distribuita', 'pay', v => pct(v, 0, false), v => v <= 0 ? null : v <= .7 ? 1 : v > 1 ? -1 : 0, 'sopra il 100% non è sostenibile'], ['Anni di dividendo in crescita', 'dgy', v => nf(v, 0), null, 'consecutivi'], ['Vendite allo scoperto', 'sh', P1, dn3(.05, .1), 'quota di azioni di chi scommette al ribasso']]]];
const isBank = s => s.sec === 'Finanza & Fintech';
function coRate(s) {
  const c = coV(s); if (!c) return null; const G = COG(isBank(s)).map(([t, sub, L]) => { const R = L.filter(x => c[x[1]] != null).map(([n, k, f, v, w]) => { const m = secMed(s, k), z = v === 'sec' ? c[k] > 0 && m ? c[k] < m * .85 ? 1 : c[k] > m * 1.15 ? -1 : 0 : null : v ? v(c[k]) : null; return { n, k, t: f(c[k]), m: m == null ? null : f(m), z, w }; }), q = R.filter(x => x.z != null); return { t, sub, R, v: q.length ? avg(q.map(x => x.z)) : null }; });
  const g = G.filter(x => x.v != null); return { c, G, v: g.length ? avg(g.map(x => x.v)) : null, n: G.reduce((a, x) => a + x.R.length, 0) };
}
// incroci: due dati che da soli dicono poco e insieme dicono di più
function coCross(s) {
  const c = coV(s), o = [], bank = isBank(s), add = (z, t, x) => o.push([z, t, x]); if (!c) return o; const off = s.off != null ? -s.off : 0, rf = MOD ? MOD.rf : .05;
  if (off >= .2 && c.g != null) add(c.g > .05 && (bank || c.fcf > 0) ? 1 : c.g < 0 ? -1 : 0, 'Prezzo e crescita', c.g > .05 ? `il titolo ha perso il ${pct(off, 0, false)}, ma i ricavi sono attesi in crescita del ${P1(c.g)} l’anno${bank ? '' : c.fcf > 0 ? ' e l’azienda genera cassa' : ', anche se brucia cassa'}` : `il titolo ha perso il ${pct(off, 0, false)} e i ricavi attesi ${c.g < 0 ? 'calano' : 'crescono poco'} (${pct(c.g, 1)} l’anno)`);
  if (!bank && c.roic != null && c.wacc != null) { const d = c.roic - c.wacc; add(d > .02 ? 1 : d < -.02 ? -1 : 0, 'Rendimento e costo del capitale', `guadagna il ${P1(c.roic)} sul capitale, che le costa il ${P1(c.wacc)}: ${d > .02 ? 'crea valore' : d < -.02 ? 'distrugge valore' : 'va in pari'}`); }
  if (!bank && c.ni > 0 && c.fcf != null) { const r = c.fcf / c.ni; add(r >= .8 ? 1 : r < .4 ? -1 : 0, 'Utili e cassa', r <= 0 ? 'dichiara utili ma brucia cassa: controlla gli investimenti in corso' : `ogni 100 di utile entrano ${nf(r * 100, 0)} di cassa: ${r >= .8 ? 'utili di buona qualità' : r < .4 ? 'gran parte non diventa cassa' : 'una parte è assorbita dagli investimenti'}`); }
  if (c.fpe > 0 && c.eg != null) { const p = c.eg > 0 ? c.fpe / (c.eg * 100) : null; add(p == null ? -1 : p < 1 ? 1 : p > 2.5 ? -1 : 0, 'Prezzo e crescita degli utili', p == null ? `paghi ${xf(c.fpe)} gli utili attesi, che però sono previsti in calo` : `paghi ${xf(c.fpe)} gli utili attesi, con una crescita prevista del ${P1(c.eg)} l’anno: ${p < 1 ? 'la crescita vale il prezzo' : p > 2.5 ? 'il prezzo corre più della crescita' : 'rapporto normale'}`); }
  if (c.pe > 0 && c.hm > 0) { const r = c.pe / c.hm; add(r < .85 ? 1 : r > 1.15 ? -1 : 0, 'P/E di oggi e del passato', `oggi ${xf(c.pe)}, di solito ${xf(c.hm)}${c.pe > 100 ? ' (utile piccolo: dato poco significativo)' : ''}`); }
  if (!bank && c.fy != null && c.fcf != null) add(c.fy > rf ? 1 : c.fy < .01 ? -1 : 0, 'Cassa e titoli di Stato', c.fcf <= 0 ? 'non genera cassa, mentre un titolo di Stato USA a 10 anni rende il ' + P1(rf) : `la cassa generata vale il ${P1(c.fy)} del prezzo, un titolo di Stato USA a 10 anni rende il ${P1(rf)}`);
  if (c.dil != null && Math.abs(c.dil) > .01) add(c.dil > .03 ? -1 : c.dil < 0 ? 1 : 0, 'Azioni in circolazione', c.dil > 0 ? `aumentate del ${P1(c.dil)} in un anno${c.g != null ? `, contro ricavi attesi a ${pct(c.g, 1)}` : ''}: ${c.dil > .03 ? 'la tua fetta si riduce' : 'effetto piccolo'}` : `diminuite del ${P1(-c.dil)}: l’azienda ricompra le sue azioni`);
  if (c.dy > .005 && c.pay != null) add(c.pay > 1 || c.pay < 0 ? -1 : c.pay <= .7 ? 1 : 0, 'Dividendo e utili', c.pay < 0 ? `paga il ${P1(c.dy)} pur essendo in perdita` : `rende il ${P1(c.dy)} e distribuisce il ${pct(c.pay, 0, false)} degli utili: ${c.pay > 1 ? 'paga più di quanto guadagna' : c.pay <= .7 ? 'sostenibile' : 'margine ridotto'}`);
  if (c.sh != null && (c.sh > .08 || off >= .2)) add(c.sh > .1 ? -1 : c.sh < .04 ? 1 : 0, 'Calo e scommesse al ribasso', `il ${P1(c.sh)} delle azioni è venduto allo scoperto: ${c.sh > .1 ? 'in molti puntano sul calo, ma un rialzo li costringerebbe a ricomprare' : c.sh < .04 ? 'pochi investitori puntano su altri cali' : 'livello medio'}`);
  if (s.t && c.t && s.p) { const A = s.t / s.p - 1, B = c.t / s.p - 1, d = Math.abs(s.t / c.t - 1); if (d < 1) add(d <= .1 ? A > .1 && B > .1 ? 1 : A < 0 && B < 0 ? -1 : 0 : 0, 'Target da due fonti', `${pct(A, 0)} e ${pct(B, 0)} dal prezzo: ${d <= .1 ? 'le fonti concordano' : 'le fonti non concordano, prendi il più prudente'}${c.na ? `. ${nf(c.na, 0)} analist${c.na === 1 ? 'a' : 'i'}${c.na < 5 ? ', pochi' : ''}` : ''}`); }
  if (s.ratio > 0 && c.pe > 0) { const d = Math.max(s.ratio, c.pe) / Math.min(s.ratio, c.pe) - 1; if (d > .2) add(0, 'Controllo del dato', `il P/E è ${xf(s.ratio)} per Google e ${xf(c.pe)} per StockAnalysis: le fonti contano gli utili in modo diverso`); }
  return o;
}
const ZT = [['dn', '▼'], ['mut', '='], ['up', '▲']], coCap = v => v == null ? ['dati mancanti', 'mut'] : v >= .5 ? ['buona', 'up'] : v > -.25 ? ['nella media', ''] : ['debole', 'dn'];
function coBox(s) {
  const r = coRate(s); if (!r) return s.type === 'Azione' ? `<div>${h2('I conti nel dettaglio')}<p class="mut">Per questo titolo i conti non sono ancora arrivati: si caricano da soli mentre l’app è aperta.</p></div>` : '';
  const K = coCross(s), pro = K.filter(x => x[0] > 0).length, con = K.filter(x => x[0] < 0).length, lab = g => g.t === 'Prezzo' ? g.v == null ? ['dati mancanti', 'mut'] : g.v >= .34 ? ['conveniente', 'up'] : g.v > -.34 ? ['nella media', ''] : ['caro', 'dn'] : g.t === 'Azionisti' ? g.v == null ? ['nessun giudizio', 'mut'] : g.v >= .5 ? ['favorevoli', 'up'] : g.v > -.25 ? ['nella media', ''] : ['sfavorevoli', 'dn'] : coCap(g.v);
  return `<div>${h2('I dati incrociati', `${K.length} confronti: ${pro} a favore, ${con} contro`)}<p class="sm mut" style="max-width:80ch;margin-bottom:8px">Un dato da solo dice poco. Qui ne metto due a confronto per volta.</p><ul class="dck cx">${K.map(x => `<li><b class="${ZT[x[0] + 1][0]}">${ZT[x[0] + 1][1]}</b><span>${x[1]}</span><span>${x[2]}</span></li>`).join('')}</ul></div>
  <div>${h2('I conti nel dettaglio', `${r.n} dati, StockAnalysis del ${dmy(r.c.d)}`)}<p class="sm mut" style="max-width:80ch;margin-bottom:12px">In grigio il valore tipico del settore «${esc(s.sec)}», calcolato sui titoli della tua lista.</p><div class="cog">${r.G.map(g => { const l = lab(g); return `<div><div class="head"><h3>${g.t}</h3><b class="sm ${l[1]}">${l[0]}</b></div><p class="xs mut">${g.sub}</p>${g.R.length ? `<ul class="dck c4">${g.R.map(x => `<li title="${esc(x.w)}"><b class="${x.z == null ? 'mut' : ZT[x.z + 1][0]}">${x.z == null ? '·' : ZT[x.z + 1][1]}</b><span>${x.n}<br><span class="xs mut">${x.w}</span></span><b>${x.t}</b><span class="mut">${x.m ?? '–'}</span></li>`).join('')}</ul>` : '<p class="sm mut">Dati non disponibili.</p>'}</div>`; }).join('')}</div><p class="sm mut" style="margin-top:10px">Le soglie sono scelte ragionevoli, non regole ufficiali. Fonte: <a style="color:inherit" href="${coUrl(s.tk)}" target="_blank" rel="noopener">StockAnalysis</a>.</p></div>`;
}
function coTab() {
  const R = D.stocks.filter(s => s.type === 'Azione' && coV(s)).map(s => ({ s, c: coV(s), d: dueCalc(s), r: coRate(s), k: coCross(s) })), f = (l, k, g) => [l, q => q.c[k] == null ? '–' : g(q.c[k]), q => q.c[k], 'r']; if (!R.length) return '';
  return `<div>${h2('I conti di tutti i titoli', `${R.length} azioni, premi una colonna per ordinare`)}${tbl('cocmp', [['Titolo', q => esc(q.s.n), q => q.s.n], ['Prezzo e azienda', q => q.d ? `<span class="${q.d.k}">${q.d.v}</span>` : '–', q => q.d ? q.d.rank : -1], ['Incroci a favore', q => `${q.k.filter(x => x[0] > 0).length} su ${q.k.length}`, q => q.k.length ? q.k.reduce((a, x) => a + x[0], 0) / q.k.length : null, 'r'], ['Dal massimo', q => q.s.off == null ? '–' : pct(q.s.off, 0), q => q.s.off, 'r'], f('P/E atteso', 'fpe', xf), f('EV/EBITDA', 'eveb', xf), f('Ricavi attesi', 'g', v => pct(v, 0)), f('Utili attesi', 'eg', v => pct(v, 0)), f('Margine operativo', 'om', v => pct(v, 0, false)), f('ROIC', 'roic', v => pct(v, 0, false)), f('Cassa su prezzo', 'fy', P1), f('Debito su EBITDA', 'deb', xf), f('Altman', 'z', v => nf(v, 1)), f('Piotroski', 'f', v => nf(v, 0)), f('Azioni in più', 'dil', v => pct(v, 1)), f('Allo scoperto', 'sh', P1)], R.sort((a, b) => (b.d ? b.d.rank : 0) - (a.d ? a.d.rank : 0)), { name: 'Conti a confronto', tall: true, attr: q => `data-sp="${esc(q.s.n)}"` })}</div>`;
}
const coLine = s => { const c = coV(s); if (!c) return ''; const a = [['P/E', c.pe, xf], ['P/E atteso', c.fpe, xf], ['EV/EBITDA', c.eveb, xf], ['PEG', c.peg, v => nf(v, 2)], ['ricavi attesi l’anno', c.g, v => pct(v, 1)], ['utili attesi l’anno', c.eg, v => pct(v, 1)], ['margine operativo', c.om, P1], ['ROIC', c.roic, P1], ['costo del capitale', c.wacc, P1], ['rendimento della cassa', c.fy, P1], ['debito su EBITDA', c.deb, xf], ['Altman', c.z, v => nf(v, 1)], ['Piotroski', c.f, v => nf(v, 0)], ['azioni in circolazione in un anno', c.dil, v => pct(v, 1)], ['vendite allo scoperto', c.sh, P1]].filter(x => x[1] != null).map(x => `${x[0]} ${x[2](x[1])}`).join(', '); return `Conti (StockAnalysis, ${dmy(c.d)}): ${a}`; };

/* aggiornamento dei conti: 5 titoli alla volta dal foglio di supporto, solo quando sei in Analisi */
const COR = "'Conti'!", CON = 5;
function coNum(t) { const m = /^([-+]?)[^\d\-+]*([-+]?)([\d.,]+)\s*([KMBT]?)(%?)$/.exec(t.trim()); if (!m) return null; const x = m[3], v = m[4] ? +x.replace(/,/g, '') * { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[m[4]] : x.includes('.') && !x.includes(',') && !/^\d{1,3}(\.\d{3})+$/.test(x) ? +x : +x.replace(/\./g, '').replace(',', '.'); return (m[1] + m[2]).includes('-') ? -v / (m[5] ? 100 : 1) : v / (m[5] ? 100 : 1); }
function coParse(a, b, s) {
  const c = a.split('|').map(x => x.trim()), o = {}, bad = y => !y || /^[\[\]]/.test(y) || /^(-1|0|1)?\]$/.test(y) || y === '[-1'; if (!a.includes('Market Cap')) return null;
  c.forEach((x, i) => { const k = COLB[x] || (x.startsWith('Revenue Growth Forecast') ? 'g' : x.startsWith('EPS Growth Forecast') ? 'eg' : null); if (!k || k in o) return; for (const y of c.slice(i + 1, i + 8)) { if (bad(y)) continue; o[k] = k === 'cons' ? y : coNum(y); break; } });
  const H = b.includes('PE Ratio') ? b.split('|').map(x => x.trim()).slice(1).filter(x => !bad(x)).map(x => x === '-' ? null : coNum(x)) : []; return coDer(o, H, s.p);
}
function coDer(o, H, p) { // valori ricavati: cassa, utile per azione passato e atteso, P/E tipico
  const h = H.slice(1).filter(x => x > 0); if (o.ncash != null) o.cash = o.ncash + (o.debt || 0); if (p) { o.te = o.pe > 0 ? p / o.pe : o.ni < 0 && o.mc ? o.ni / o.mc * p : null; o.fe = o.fpe > 0 ? p / o.fpe : null; } if (h.length >= 3) { o.hm = med0(h); o.hn = `mediana delle ultime ${h.length} chiusure d’anno`; } for (const k in o) if (o[k] == null) delete o[k]; delete o.cons; delete o.rsi; return o;
}
async function coSync() {
  if (coRun || !D || document.hidden || !['analisi', 'stato', 'valore', 'doppio'].includes(page) || Date.now() < coNext) return; const age = s => { const c = coV(s); return c ? (Date.now() - Date.parse(c.at)) / 864e5 : 1e3; };
  const cur = byN(st.an), L = D.stocks.filter(s => s.type === 'Azione' && s.tk && s.p != null && age(s) > (s.own || s === cur ? 5 : 14)).sort((a, b) => (b === cur) - (a === cur) || age(b) - age(a)).slice(0, CON); coNext = Date.now() + 3e5; if (!L.length) return; coRun = true; let got = 0;
  try {
    const mcp = await limit(use, 20000).catch(() => null); if (!mcp) throw 0; const read = async () => rowsOf(await limit(mcp.callTool(GS, 'get_values', { spreadsheetId: EXID, range: COR + `A4:C${3 + CON}` }), 25000)) || [];
    const take = R => { let w = 0; for (const r of R) { const s = r && r[0] && D.stocks.find(q => q.tk === r[0]); if (!s) continue; const a = String(r[1] || ''), b = String(r[2] || ''); if (calWait(a) || calWait(b)) { w++; continue; } if (age(s) < 1) continue; const x = coParse(a, b, s); if (!x || !x.mc) continue; const o = CO.t[s.tk]; if (o && o.hm && !x.hm) { x.hm = o.hm; x.hn = o.hn; } CO.t[s.tk] = { ...x, at: new Date().toISOString(), d: today() }; got++; } return w; };
    let w = take(await read()); if (!w) { await limit(mcp.callTool(GS, 'update_values', { spreadsheetId: EXID, range: COR + `A4:A${3 + CON}`, values: Array.from({ length: CON }, (_, i) => [L[i] ? L[i].tk : '']) }), 20000); for (let i = 0; i < 10; i++) { await wait(9000); w = take(await read()); if (!w) break; } }
  } catch { }
  coRun = false; if (got) { coFill(); const mine = JSON.stringify(Object.fromEntries(Object.entries(CO.t).filter(x => x[1].at > '2026-12-24T10:30:00.000Z'))); try { localStorage.setItem('pm-co', mine); } catch { } if (ndb) ndb.doc('conti/latest').set({ json: mine }).catch(() => { }); coDone(); }
}
setInterval(coSync, 6e4);

/* ---------- le due facce: il prezzo da una parte, l'azienda dall'altra ---------- */
function dueCalc(s) {
  if (!s || s.type !== 'Azione' || s.p == null || s.off == null) return null;
  const off = Math.max(0, -s.off), h = D.hist[s.n], m2 = h && h.c.length >= 200 ? avg(h.c.slice(-200)) : null, sotto = m2 ? s.p < m2 : (s.m6 || 0) < 0, P = off >= .2 && sotto ? 'giu' : off < .1 && !sotto ? 'su' : 'medio';
  const q = peCalc(s), w = PE.items[s.tk] || {}, b = (MOD && MOD.bal[s.tk]) || {}, bank = s.sec === 'Finanza & Fintech', te = s.eps ?? w.te ?? (s.ratio > 0 ? s.p / s.ratio : null), fe = w.fe ?? null, A = [], add = (t, v, x) => A.push([t, v, x]);
  if (te != null && Math.abs(te) > 1e-9) add('Utili', te > 0 ? 1 : -1, te > 0 ? `${nf(te)} per azione in un anno` : 'è in perdita');
  if (te > 0 && fe != null) { const g = fe / te - 1; add('Utili attesi', g > .05 ? 1 : g < -.05 ? -1 : 0, `${pct(g, 0)} secondo gli analisti`); } else if (fe != null) add('Utili attesi', fe > 0 ? 0 : -1, fe > 0 ? 'previsti in attivo' : 'ancora in perdita');
  if (b.g != null) add('Crescita dei ricavi', b.g > .05 ? 1 : b.g < 0 ? -1 : 0, `${pct(b.g, 0)} attesa`);
  if (!bank) {
    if (b.fcf != null) add('Cassa generata', b.fcf > 0 ? 1 : -1, `${nf(b.fcf, 1)} miliardi in un anno`);
    if (b.debt != null && b.cash != null) { const n = b.debt - b.cash, y = b.fcf > 0 ? n / b.fcf : null; if (n <= 0) add('Debito', 1, 'ha più cassa che debiti'); else if (y != null) add('Debito', y <= 3 ? 1 : y <= 6 ? 0 : -1, `${nf(y, 1)} anni di cassa per ripagarlo`); else if (b.fcf != null) add('Debito', -1, 'più debiti che cassa, e brucia cassa'); }
    const k = coV(s); if (k && k.ic != null && k.ic < 6) add('Interessi sul debito', k.ic >= 2 ? 0 : -1, k.ic < 0 ? 'non coperti dagli utili' : `coperti ${nf(k.ic, 1)} volte dagli utili`);
    if (k && k.roic != null) add('Rendimento del capitale', k.roic >= .12 ? 1 : k.roic < .05 ? -1 : 0, `ROIC ${pct(k.roic, 0, false)}`);
    if (b.z != null) add('Solidità finanziaria', b.z > 3 ? 1 : b.z >= 1.8 ? 0 : -1, `indice di Altman ${nf(b.z, 1)}, ${b.z > 3 ? 'buono' : b.z >= 1.8 ? 'zona grigia' : 'debole'}`);
  }
  { const k = coV(s); if (k && bank && k.roe != null) add('Rendimento del capitale', k.roe >= .12 ? 1 : k.roe < .06 ? -1 : 0, `ROE ${pct(k.roe, 0, false)}`); if (k && k.f != null) add('Qualità dei conti', k.f >= 7 ? 1 : k.f < 4 ? -1 : 0, `Piotroski ${nf(k.f, 0)} su 9`); if (k && k.dil > .03) add('Nuove azioni', -1, `${pct(k.dil, 0)} in un anno`); }
  const m = A.length ? avg(A.map(x => x[1])) : null, C = A.length < 3 ? 'boh' : m >= .5 ? 'solida' : m <= 0 ? 'debole' : 'mista', sc = !q.na && !q.dip && q.ck.length >= 2 && q.te > 0 ? avg(q.ck.map(x => x[1] - 1)) : null, caro = sc != null && sc >= .25, cyc = !!q.cyc;
  const v = P === 'giu' ? C === 'solida' ? caro ? 'Scende, ma resta cara' : cyc ? 'Possibile sconto, con riserva' : 'Possibile sconto' : C === 'mista' ? 'Sconto da dimostrare' : C === 'debole' ? 'Scende con un motivo' : 'Sconto da verificare' : P === 'su' ? C === 'solida' ? caro ? 'Forte, ma cara' : 'Forte, senza sconto' : C === 'debole' ? 'Sale più dei suoi conti' : C === 'boh' ? 'Sale, conti da verificare' : 'In salita' : C === 'solida' ? 'Solida, sconto ridotto' : C === 'debole' ? 'Conti deboli' : C === 'boh' ? 'Conti da verificare' : 'Situazione mista';
  const k = P === 'giu' && C === 'solida' && !caro ? 'sco' : C === 'debole' ? 'dn' : '', rank = (P === 'giu' ? 10 : P === 'medio' ? 5 : 0) + ({ solida: 4, mista: 2, boh: 1, debole: 0 })[C] - (caro ? 2 : 0) - (cyc ? .5 : 0);
  return { s, off, m2, sotto, P, C, A, q, sc, caro, cyc, v, k, rank, te, fe, bank };
}
// quante volte era già sceso di almeno il 20% dal massimo dell'anno, e com'è andata nei 12 mesi dopo
function dueStoria(n) {
  const w = LUN && LUN[n], c = w ? w.slice(1).filter(x => x > 0) : []; if (c.length < 110) return null; const E = []; let on = false;
  for (let i = 52; i < c.length; i++) { const o = 1 - c[i] / Math.max(...c.slice(i - 51, i + 1)); if (!on && o >= .2) { on = true; if (i + 52 < c.length) E.push([c[i + 52] / c[i] - 1, Math.min(...c.slice(i, i + 53)) / c[i] - 1]); } else if (on && o < .1) on = false; }
  return { n: E.length, su: E.filter(x => x[0] > 0).length, m: E.length ? med0(E.map(x => x[0])) : null, g: E.length ? med0(E.map(x => x[1])) : null, y: Math.floor(c.length / 52) };
}
const med0 = a => { a = [...a].sort((x, y) => x - y); const n = a.length; return n % 2 ? a[n >> 1] : (a[n / 2 - 1] + a[n / 2]) / 2; };
function dueBox(s) {
  const r = dueCalc(s); if (!r) return ''; const cur = s.cur, T = [['dn', '▼'], ['mut', '='], ['up', '▲']], nuova = calEv().filter(e => e.n === s.n && e.k === 'tri' && e.id[0] !== 'l' && e.d >= today()).sort((a, b) => a.d < b.d ? -1 : 1)[0], S = dueStoria(s.n);
  const prezzo = r.P === 'giu' ? `il prezzo è del ${pct(r.off, 0, false)} sotto il massimo dell’anno e il trend è al ribasso` : r.P === 'su' ? 'il prezzo è vicino ai massimi e il trend è al rialzo' : `il prezzo è del ${pct(r.off, 0, false)} sotto il massimo dell’anno, senza un trend netto al ribasso`;
  const conti = { solida: 'i conti sono solidi', mista: 'i conti sono in parte buoni e in parte no', debole: 'i conti sono deboli', boh: 'dei conti si sa ancora troppo poco' }[r.C];
  const fin = r.P === 'giu' ? { solida: r.caro ? 'Costa meno di prima, ma ancora più dei suoi riferimenti.' : 'Potrebbe essere un’occasione per comprare a prezzo più basso, se il mercato sta esagerando.', mista: 'Il prezzo più basso può essere giustificato.', debole: 'Costa meno, ma il mercato può avere ragione.', boh: 'Prima di chiamarlo sconto servono i dati di bilancio.' }[r.C] : '';
  const pro = [], con = [];
  if (r.off >= .1) pro.push(`Paghi il <b>${pct(r.off, 0, false)} in meno</b> rispetto al massimo dell’anno${r.m2 && s.p < r.m2 ? ` e il ${pct(1 - s.p / r.m2, 0, false)} in meno della media degli ultimi 200 giorni` : ''}.`);
  if (r.sc != null && r.sc <= -.25) pro.push(`Il P/E dice <b>${r.q.v.toLowerCase()}</b> rispetto a storia, settore e mercato.`);
  if (s.pot > .1) pro.push(`Il target medio degli analisti è più alto del ${pct(s.pot, 0, false)}.`);
  const buoni = r.A.filter(x => x[1] > 0); if (buoni.length) pro.push(`Punti solidi: ${buoni.map(x => x[0].toLowerCase()).join(', ')}.`);
  if (r.P === 'giu') con.push('Il trend è ancora al ribasso: <b>può scendere ancora</b>.');
  const bad = r.A.filter(x => x[1] < 0); if (bad.length) con.push(`Punti deboli: ${bad.map(x => `${x[0].toLowerCase()} (${x[2]})`).join(', ')}.`);
  if (r.cyc) con.push('È un’azienda ciclica: gli utili di oggi possono essere al massimo, e il P/E basso ingannare.');
  if (r.caro) con.push(`Il P/E dice ancora <b>${r.q.v.toLowerCase()}</b>.`);
  if (r.q.dip) con.push('Il prezzo si giustifica solo se gli utili crescono quanto previsto.');
  if (s.tch < -.05) con.push(`Gli analisti hanno <b>abbassato il target del ${pct(-s.tch, 0, false)}</b> rispetto a quello precedente.`);
  if (/^Alto/i.test(s.risk || '')) con.push('Il rischio geopolitico è alto.');
  if (r.C === 'boh') con.push(`Mancano dati: ho solo ${r.A.length} ${r.A.length === 1 ? 'controllo' : 'controlli'} sui conti, ne servono almeno 3.`);
  const h = D.hist[s.n], m50 = h && h.c.length >= 50 ? avg(h.c.slice(-50)) : null, seg = []; if (m50 && r.P !== 'su') seg.push(s.p < m50 ? `il prezzo che torna sopra la media a 50 giorni, <b>${price(m50, cur)}</b>` : `il prezzo che resta sopra la media a 50 giorni, <b>${price(m50, cur)}</b>`); if (nuova) seg.push(`la trimestrale del <b>${dmy(nuova.d)}</b>${nuova.st === 'conf' ? '' : ' (data stimata)'}, se conferma i conti`);
  const li = a => `<ul class="dul">${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
  return `<div class="due">${h2('Le due facce', 'prezzo da una parte, azienda dall’altra')}<p class="eu ${r.k}" style="margin-top:0">${r.v}</p><p style="max-width:80ch;margin:4px 0 14px">${prezzo.replace(/^./, x => x.toUpperCase())}, ${r.P === 'giu' && r.C === 'solida' || r.P === 'su' && r.C === 'debole' ? 'ma ' : 'e '}${conti}. ${fin}</p>
  <div class="d3"><div><h3>Perché può essere uno sconto</h3>${pro.length ? li(pro) : '<p class="sm mut">Oggi non ci sono elementi che indichino uno sconto.</p>'}</div><div><h3>Perché può non esserlo</h3>${con.length ? li(con) : '<p class="sm mut">Nessun campanello d’allarme nei dati dell’app.</p>'}</div>
  <div><h3>I conti dell’azienda</h3><ul class="dck">${r.A.map(x => `<li><b class="${T[x[1] + 1][0]}">${T[x[1] + 1][1]}</b><span>${x[0]}</span><span class="mut">${x[2]}</span></li>`).join('') || '<li class="mut">Nessun dato di bilancio.</li>'}</ul>${!r.bank && r.A.length < 5 && !coV(s) ? `<button class="btn ghost" id="dref" ${bbusy ? 'disabled' : ''}>${bbusy ? 'Cerco i conti…' : 'Cerca i conti sul web'}</button>${bmsg ? `<p class="xs mut" role="status">${esc(bmsg)}</p>` : ''}` : ''}${coV(s) && page !== 'doppio' ? '<button class="btn ghost" data-p="stato">Vedi tutti i conti e gli incroci</button>' : ''}</div></div>
  ${seg.length && r.P !== 'su' ? `<p style="max-width:80ch"><b>Cosa lo renderebbe più credibile:</b> ${seg.join(', e ')}.</p>` : ''}
  ${S && S.n ? `<p style="max-width:80ch"><b>Le altre volte.</b> In circa ${S.y} anni era già sceso del 20% dal massimo ${S.n === 1 ? 'una volta' : S.n + ' volte'}. Un anno dopo valeva di più in ${S.su} ${S.su === 1 ? 'caso' : 'casi'} su ${S.n} (${S.n > 1 ? 'risultato tipico ' : ''}${pct(S.m, 0)}), ma nel frattempo era sceso ancora${S.n > 1 ? ', di solito' : ''} fino a ${pct(S.g, 0)}.</p>` : ''}
  <p class="sm mut" style="max-width:80ch">Prova su dieci anni e 141 titoli della lista: dopo un calo del 20% con prezzo sotto la media, il risultato tipico a un anno è stato +25%, contro +17% partendo da un giorno qualsiasi. In 41 casi su 100, però, è sceso prima di un altro 20% (34 in un giorno qualsiasi). La lista contiene solo titoli ancora quotati, quindi il risultato vero è probabilmente peggiore. La prova guarda solo i prezzi, non i conti.</p></div>`;
}
const dueShow = () => { const e = $('duebox'), s = D && byN(st.an); if (e && s && on('analisi')) e.innerHTML = dueBox(s); };
// ogni segnale letto anche al contrario
function dueSeg(sg, t, c, off) {
  const L = a => a[a.length - 1], H = t.hist, inc = Math.abs(L(H)) > Math.abs(H[H.length - 2]);
  const alt = x => { const u = x[1] === 0, d = x[1] === 2; if (/^Prezzo e media/.test(x[0])) { const k = +x[0].match(/\d+/)[0], m = L(t['m' + k]), g = pct(Math.abs(c / m - 1), 1, false); return d ? `lo paghi ${g} meno della sua media a ${k} giorni` : u ? `lo paghi ${g} più della sua media a ${k} giorni` : 'prezzo in linea con la media'; }
    if (x[0] === 'MACD') return d ? inc ? 'la discesa accelera: lo sconto può ancora crescere' : 'la discesa rallenta: chi vende sta perdendo forza' : inc ? 'la salita accelera: lo sconto si riduce' : 'la salita rallenta: può aprirsi un prezzo migliore';
    if (x[0] === 'RSI') { const R = L(t.rsi); return R < 30 ? 'vendite forse esagerate: spesso qui il prezzo prova a rimbalzare' : R > 70 ? 'chi compra adesso arriva dopo una corsa' : R < 50 ? 'prevale chi vende, ma senza eccessi' : 'prevale chi compra, ma senza eccessi'; }
    return d ? `costa meno di tre mesi fa: ${x[2]}` : u ? `costa più di tre mesi fa: ${x[2]}` : 'stesso prezzo di tre mesi fa'; };
  return `<div>${h2('Ogni segnale, visto dai due lati')}${tbl('dseg', [['Segnale', x => x[0], null], ['Lettura classica', x => `<span class="${T3[x[1]][0]}">${T3[x[1]][1]} ${T3[x[1]][2]}</span>`, null, 'l'], ['L’altro lato della medaglia', x => alt(x), null, 'l']], sg, { name: 'Segnali dai due lati' })}<p class="sm mut" style="margin-top:8px;max-width:80ch">Un prezzo più basso è uno sconto solo se l’azienda vale ancora quanto prima: guarda i conti qui sopra.</p></div>`;
}

/* ---------- sottopagine di Analisi tecnica: RSI, MACD, Volumi, Squeeze ---------- */
const INDP = [['quadro', 'Panoramica'], ['rsi', 'RSI'], ['macd', 'MACD'], ['vol', 'Volumi'], ['sq', 'Squeeze']], IH = 10;
const indNav = () => `<div class="seg ind" role="group" data-seg="ap" aria-label="Sottopagine di Analisi tecnica">${INDP.map(o => `<button data-v="${o[0]}" aria-pressed="${o[0] === (st.ap || 'quadro')}">${o[1]}</button>`).join('')}</div>`;
// Squeeze: bande di Bollinger (20, 2) dentro il canale di Keltner (media 20 ± 1,5 volte l'escursione media)
function sqz(h) {
  const c = h.c, H = c.map((x, i) => h.h && h.h[i] != null ? h.h[i] : x), W = c.map((x, i) => h.l && h.l[i] != null ? h.l[i] : x), n = 20;
  if (c.length < 45 || !h.h || h.h.slice(-60).filter(x => x == null).length > 5) return null;
  const tr = c.map((x, i) => i ? Math.max(H[i] - W[i], Math.abs(H[i] - c[i - 1]), Math.abs(W[i] - c[i - 1])) : H[i] - W[i]), m = sma(c, n), s = sd(c, n), a = sma(tr, n);
  const bu = m.map((x, i) => x == null ? null : x + 2 * s[i]), bd = m.map((x, i) => x == null ? null : x - 2 * s[i]), ku = m.map((x, i) => x == null ? null : x + 1.5 * a[i]), kd = m.map((x, i) => x == null ? null : x - 1.5 * a[i]);
  const fx = h.h.findIndex(x => x != null) + n, sq = m.map((x, i) => x != null && i >= fx && s[i] > 0 && bu[i] < ku[i]);
  const y = c.map((x, i) => m[i] == null ? null : x - ((Math.max(...H.slice(i - n + 1, i + 1)) + Math.min(...W.slice(i - n + 1, i + 1))) / 2 + m[i]) / 2);
  const mom = y.map((_, i) => { const z = y.slice(Math.max(0, i - n + 1), i + 1); if (z.length < n || z[0] == null) return null; const xm = (n - 1) / 2, ym = avg(z); let u = 0, v = 0; z.forEach((q, j) => { u += (j - xm) * (q - ym); v += (j - xm) ** 2; }); return ym + u / v * xm; });
  const runs = []; for (let i = 0; i < c.length; i++) if (sq[i]) { let j = i; while (j + 1 < c.length && sq[j + 1]) j++; runs.push({ a: i, z: j, g: j - i + 1, hi: Math.max(...H.slice(i, j + 1)), lo: Math.min(...W.slice(i, j + 1)), open: j === c.length - 1 }); i = j; }
  return { m, bu, bd, ku, kd, sq, mom, runs, w: m.map((x, i) => x == null ? null : 4 * s[i] / x) };
}
// cosa è successo dopo: E = [[nome, [posizioni]]], confrontato con un giorno qualsiasi
function indDopo(h, E, from) {
  const c = h.c, N = c.length, f = ix => { const r = ix.filter(i => i + IH < N).map(i => c[i + IH] / c[i] - 1); return r.length ? { n: r.length, m: avg(r), u: r.filter(x => x > 0).length / r.length, a: avg(r.map(Math.abs)) } : { n: 0 }; };
  const R = [...E.map(e => ({ t: e[0], k: ix0(e[1]), ...f(e[1]) })), { t: 'Un giorno qualsiasi', base: 1, ...f(c.map((_, i) => i).filter(i => i >= from)) }]; function ix0(a) { return a.length; }
  const few = R.filter(x => !x.base).every(x => x.n < 10);
  return `<div>${h2('Cosa è successo dopo, su questo titolo', `${dmy(h.d[from])} – ${dmy(h.d[N - 1])}`)}${tbl('ind', [['Segnale', x => x.base ? `<span class="mut">${x.t}</span>` : x.t, null], ['Volte', x => nf(x.n, 0), null, 'r'], [`Dopo ${IH} sedute, in media`, x => x.n ? chg(x.m) : '–', null, 'r'], ['Volte in cui è salito', x => x.n ? pct(x.u, 0, false) : '–', null, 'r'], ['Movimento medio', x => x.n ? pct(x.a, 1, false) : '–', null, 'r']], R, { name: 'Andamento dopo i segnali' })}<p class="sm mut" style="margin-top:8px;max-width:80ch">Confronta ogni segnale con «un giorno qualsiasi»: se i numeri sono simili, su questo titolo il segnale non aggiunge informazioni.${few ? ' <b>I casi sono pochi</b>: possono essere frutto del caso.' : ''} Mancano i segnali delle ultime ${IH} sedute, perché non si sa ancora come finiscono.</p></div>`;
}
const gg = n => n === 1 ? '1 giorno' : n + ' giorni';
function indPage(o) {
  const { h, s, t, c, cur, volOk, va } = o, p = st.ap, N = h.c.length, L = a => a[N - 1], n = Math.min(st.aper, N), k0 = N - n, q = a => a.slice(k0), d = q(h.d), pf = v => nf(v, v >= 1000 ? 0 : 2), big = innerWidth > 900, F = s.p != null && s.p !== L(h.c) ? ' alla chiusura' : '';
  const dots = E => E.flatMap(([ix, col]) => ix.filter(i => i >= k0).map(i => ({ i: i - k0, v: h.c[i], c: col })));
  let title, say, how, tiles, body = '', dopo = '', go = () => { };
  const price1 = x => chart('i-p', { t: 'Prezzo', d, l: [{ v: q(h.c), n: 'Prezzo', w: 2 }], f: pf, h: big ? 260 : 200, ...x });
  const pbox = x => `<div class="ilk"><h3>Prezzo</h3><p class="xs mut">${x}</p><div class="chart" id="i-p"></div></div>`;
  if (p === 'rsi') {
    const r = t.rsi, R = L(r), hi = [], lo = []; for (let i = 15; i < N; i++) { if (r[i] > 70 && r[i - 1] <= 70) hi.push(i); if (r[i] < 30 && r[i - 1] >= 30) lo.push(i); }
    const lst = [...hi.map(i => [i, 0]), ...lo.map(i => [i, 1])].sort((a, b) => b[0] - a[0])[0], x = q(r).filter(v => v != null);
    title = 'RSI (14)'; say = R > 70 ? `<b>Ipercomprato, ${nf(R, 0)}.</b> È salito molto e in fretta: può rallentare, ma nei rialzi forti può restare qui a lungo.` : R < 30 ? `<b>Ipervenduto, ${nf(R, 0)}.</b> È sceso molto e in fretta: può rimbalzare, ma nei ribassi forti può restare qui a lungo.` : `<b>Zona normale, ${nf(R, 0)}.</b> ${R >= 50 ? 'Sopra 50: negli ultimi giorni prevalgono i rialzi.' : 'Sotto 50: negli ultimi giorni prevalgono i ribassi.'}`;
    tiles = tile('RSI adesso', nf(R, 1), `cinque sedute fa ${nf(r[N - 6], 1)}`) + tile('Massimo nel periodo', nf(Math.max(...x), 0), 'sopra 70 è ipercomprato') + tile('Minimo nel periodo', nf(Math.min(...x), 0), 'sotto 30 è ipervenduto') + tile('Ultimo segnale', lst ? (lst[1] ? 'Ipervenduto' : 'Ipercomprato') : 'Nessuno', lst ? 'entrato il ' + dmy(h.d[lst[0]]) : 'nello storico disponibile');
    how = 'Confronta la forza dei rialzi e dei ribassi delle ultime 14 sedute, da 0 a 100. 50 è l’equilibrio.';
    body = pbox('<span class="dn">●</span> entra in ipercomprato · <span class="up">●</span> entra in ipervenduto') + '<div class="ilk"><h3>RSI</h3><p class="xs mut">fascia alta: ipercomprato, fascia bassa: ipervenduto</p><div class="chart" id="i-x"></div></div>';
    dopo = indDopo(h, [['Entra in ipercomprato (sopra 70)', hi], ['Entra in ipervenduto (sotto 30)', lo]], 15);
    go = () => { price1({ dots: dots([[hi, 'var(--dn)'], [lo, 'var(--up)']]) }); chart('i-x', { t: 'RSI', d, l: [{ v: q(r), n: 'RSI', w: 2 }], refs: [30, 50, 70], lim: [0, 100], zone: [[70, 100, 'var(--dn)'], [0, 30, 'var(--up)']], ax: [0, 30, 50, 70, 100], f: v => nf(v, 0), h: big ? 280 : 220 }); };
  } else if (p === 'macd') {
    const m = t.macd, g = t.sig, b = t.hist, up = [], dn = []; for (let i = 1; i < N; i++) if (b[i] != null && b[i - 1] != null) { if (b[i] > 0 && b[i - 1] <= 0) up.push(i); if (b[i] < 0 && b[i - 1] >= 0) dn.push(i); }
    const pos = L(b) > 0, inc = Math.abs(L(b)) > Math.abs(b[N - 2]), lst = Math.max(up[up.length - 1] ?? -1, dn[dn.length - 1] ?? -1);
    title = 'MACD (12, 26, 9)'; say = `<b>${pos ? 'Sopra' : 'Sotto'} la linea segnale${lst >= 0 ? ` dal ${dmy(h.d[lst])}` : ''}.</b> La spinta ${pos ? 'al rialzo' : 'al ribasso'} è ${inc ? 'in aumento' : 'in calo'}. Il MACD è ${L(m) > 0 ? 'sopra lo zero: la tendenza di circa un mese è positiva' : 'sotto lo zero: la tendenza di circa un mese è negativa'}.`;
    tiles = tile('MACD', nf(L(m)), 'media veloce meno media lenta') + tile('Segnale', nf(L(g)), 'media a 9 giorni del MACD') + tile('Distanza', (L(b) > 0 ? '+' : '') + nf(L(b)), inc ? 'si sta allargando' : 'si sta stringendo') + tile('Incroci nel periodo', nf([...up, ...dn].filter(i => i >= k0).length, 0), 'più sono, più il segnale è incerto');
    how = 'È la differenza tra la media a 12 e quella a 26 giorni. Quando supera la linea segnale la spinta gira al rialzo, quando la rompe verso il basso gira al ribasso.';
    body = pbox('<span class="up">●</span> incrocio al rialzo · <span class="dn">●</span> incrocio al ribasso') + '<div class="ilk"><h3>MACD</h3><p class="xs mut">linea piena: MACD, tratteggiata: segnale, barre: distanza tra le due</p><div class="chart" id="i-x"></div></div>';
    dopo = indDopo(h, [['Incrocio al rialzo', up], ['Incrocio al ribasso', dn]], 34);
    go = () => { price1({ dots: dots([[up, 'var(--up)'], [dn, 'var(--dn)']]) }); chart('i-x', { t: 'MACD', d, l: [{ v: q(m), n: 'MACD', w: 2 }, { v: q(g), n: 'Segnale', c: 'var(--mut)', dash: '4 3', w: 1.5 }], refs: [0], bars: { v: q(b), n: 'Distanza', sign: 1 }, f: v => nf(v), h: big ? 280 : 220 }); };
  } else if (p === 'vol') {
    title = 'Volumi'; if (!volOk) { say = 'Google non fornisce i volumi di questo titolo.'; body = ''; } else {
      const v = h.v, r = i => va[i] && v[i] ? v[i] / va[i] : null, R = r(N - 1), U = [], G = []; for (let i = 20; i < N; i++) if (r(i) >= 1.8) (h.c[i] >= h.c[i - 1] ? U : G).push(i);
      const V = q(v), mx = Math.max(...V.filter(x => x)), k = mx >= 1e6 ? 1e6 : 1e3, un = k === 1e6 ? 'mln' : 'mila', cl = V.map((_, i) => i + k0 && h.c[i + k0] < h.c[i + k0 - 1] ? 'var(--dn)' : 'var(--up)'), tot = V.reduce((a, x) => a + (x || 0), 0), su = V.reduce((a, x, i) => a + (cl[i] === 'var(--up)' ? x || 0 : 0), 0) / tot, m5 = avg(v.slice(-5).map(x => x || 0)) / L(va), D1 = h.c[N - 1] / h.c[N - 2] - 1, top = V.reduce((a, x, i) => (x || 0) > (V[a] || 0) ? i : a, 0);
      say = `<b>${R >= 1.8 ? 'Volumi molto alti' : R >= 1.2 ? 'Volumi sopra la media' : R < .7 ? 'Volumi bassi' : 'Volumi normali'}.</b> Il ${dmy(L(h.d))} si è scambiato ${nf(R, 1)} volte la media, con il prezzo a ${pct(D1)}. ${R >= 1.2 ? 'Un movimento con molti scambi è più credibile.' : R < .7 ? 'Un movimento con pochi scambi è meno credibile.' : ''}`;
      tiles = tile('Ultimo giorno', `${nf(L(v) / k, 1)} ${un}`, `${nf(R, 1)}× la media a 20 giorni`) + tile('Ultimi 5 giorni', nf(m5, 1) + '×', 'rispetto alla media a 20 giorni') + tile('Scambi nei giorni di rialzo', pct(su, 0, false), su > .55 ? 'prevale chi compra' : su < .45 ? 'prevale chi vende' : 'equilibrio nel periodo') + tile('Giorno più scambiato', dmy(d[top]), `${nf(V[top] / k, 1)} ${un}`);
      how = 'Quante azioni sono passate di mano ogni giorno. Non dicono la direzione, ma quanta gente c’è dietro a un movimento.';
      body = pbox('<span class="up">●</span> rialzo con molti scambi · <span class="dn">●</span> ribasso con molti scambi (almeno 1,8 volte la media)') + `<div class="ilk"><h3>Volumi</h3><p class="xs mut">${k === 1e6 ? 'milioni' : 'migliaia'} di pezzi, verde se il prezzo è salito, rosso se è sceso. Linea: media a 20 giorni</p><div class="chart" id="i-x"></div></div>`;
      dopo = indDopo(h, [['Rialzo con molti scambi', U], ['Ribasso con molti scambi', G]], 20);
      go = () => { price1({ dots: dots([[U, 'var(--up)'], [G, 'var(--dn)']]) }); chart('i-x', { t: 'Volumi', d, l: [{ v: q(va).map(x => x == null ? null : x / k), n: 'Media' }], bars: { v: V.map(x => (x || 0) / k), n: 'Volume', c: cl }, f: v => nf(v, 1), h: big ? 280 : 220 }); };
    }
  } else {
    const z = sqz(h); title = 'Squeeze'; how = 'È una fase in cui il prezzo si muove sempre meno, come una molla che si comprime: le bande di Bollinger stanno dentro il canale di Keltner. Quando ne escono, lo squeeze è scattato.';
    if (!z) say = 'Per lo squeeze servono massimi e minimi di almeno 45 giorni: per questo titolo non ci sono.'; else {
      const r = z.runs[z.runs.length - 1], ok = z.runs.filter(x => x.g >= 5), fire = ok.filter(x => !x.open && x.z + 1 < N && z.mom[x.z + 1] != null), Up = fire.filter(x => z.mom[x.z + 1] > 0).map(x => x.z + 1), Dn = fire.filter(x => z.mom[x.z + 1] <= 0).map(x => x.z + 1);
      const ago = r ? N - 1 - r.z : null, M = L(z.mom), stato = r && r.open ? 'attivo' : r && ago <= 5 ? 'scattato' : 'assente', yr = z.w.slice(-252).filter(x => x != null), rank = yr.filter(x => x < L(z.w)).length / yr.length, E = calEv().filter(e => e.n === s.n && e.k === 'tri' && e.id[0] !== 'l' && e.d >= today()).sort((a, b) => a.d < b.d ? -1 : 1)[0], gE = E ? Math.round((Date.parse(E.d) - Date.parse(today())) / 864e5) : null;
      const lv = r && stato !== 'assente' ? r : { hi: L(z.bu), lo: L(z.bd) };
      say = stato === 'attivo' ? `<b>In squeeze da ${gg(r.g)}.</b> Il prezzo è compresso tra ${pf(r.lo)} e ${pf(r.hi)}. Non dice da che parte uscirà.` : stato === 'scattato' ? `<b>Squeeze scattato il ${dmy(h.d[r.z + 1])}</b>, dopo ${gg(r.g)}. Ora la spinta è ${M > 0 ? 'al rialzo' : 'al ribasso'}.` : `<b>Nessuno squeeze.</b> Il titolo si muove normalmente${r ? `; l’ultimo è finito il ${dmy(h.d[r.z])} ed era durato ${gg(r.g)}` : ''}.`;
      if (E && gE <= 30 && stato !== 'assente') say += ` <span class="mut">Attenzione: la trimestrale è ${gE === 0 ? 'oggi' : `tra ${gg(gE)}`} (${dmy(E.d)}${E.st === 'conf' ? '' : ', data stimata'}) e può far muovere il prezzo più dello squeeze.</span>`;
      tiles = tile('Stato', stato === 'attivo' ? 'In squeeze' : stato === 'scattato' ? 'Scattato' : 'Assente', r ? stato === 'attivo' ? 'da ' + gg(r.g) : `finito il ${dmy(h.d[r.z])}` : 'mai nello storico') + tile('Spinta', M == null ? '–' : M > 0 ? 'Al rialzo' : 'Al ribasso', M == null ? '' : Math.abs(M) > Math.abs(z.mom[N - 2] || 0) ? 'in aumento' : 'in calo') + tile(stato === 'assente' ? 'Banda alta' : 'Uscita al rialzo', 'sopra ' + pf(lv.hi), chg(lv.hi / c - 1) + ' dal prezzo') + tile(stato === 'assente' ? 'Banda bassa' : 'Uscita al ribasso', 'sotto ' + pf(lv.lo), chg(lv.lo / c - 1) + ' dal prezzo') + tile('Ampiezza delle bande', pct(L(z.w), 0, false), `più larga di ${pct(rank, 0, false)} dei giorni dell’anno`);
      body = `<div class="ilk"><h3>Prezzo, bande e canale</h3><p class="sm key"><span><i></i>prezzo</span><span style="color:#8ab4f8"><i></i>Bollinger</span><span style="color:var(--mut)"><i style="border-top-style:dashed"></i>Keltner</span><span><i class="sqk"></i>squeeze</span></p><div class="chart" id="i-p"></div></div><div class="ilk"><h3>Spinta</h3><p class="xs mut">barre verdi: al rialzo, rosse: al ribasso. La fascia indica i giorni di squeeze</p><div class="chart" id="i-x"></div></div>`;
      dopo = indDopo(h, [['Squeeze di almeno 5 giorni, spinta al rialzo', Up], ['Squeeze di almeno 5 giorni, spinta al ribasso', Dn]], 40) + `<p class="sm" style="max-width:80ch"><b>Quanto fidarsi.</b> Nella prova del 24/12/2026 su 124 titoli e 399 squeeze di almeno 5 giorni, la spinta ha indovinato la direzione il 49% delle volte: come lanciare una moneta. Usalo per sapere che il titolo è fermo, non per scegliere da che parte stare.</p>`;
      const sh = z.runs.filter(x => x.z >= k0).map(x => [Math.max(0, x.a - k0), x.z - k0]);
      go = () => { chart('i-p', { t: 'Prezzo, bande e canale', d, shade: sh, l: [{ v: q(z.ku), n: 'Keltner alto', c: 'var(--mut)', dash: '5 3', w: 1.25 }, { v: q(z.kd), n: 'basso', c: 'var(--mut)', dash: '5 3', w: 1.25 }, { v: q(z.bu), n: 'Bollinger alta', c: '#8ab4f8', w: 1.5 }, { v: q(z.bd), n: 'bassa', c: '#8ab4f8', w: 1.5 }, { v: q(h.c), n: 'Prezzo', w: 2 }], f: pf, h: big ? 380 : 300 }); chart('i-x', { t: 'Spinta', d, shade: sh, l: [], bars: { v: q(z.mom), n: 'Spinta', sign: 1 }, refs: [0], f: v => nf(v), h: big ? 190 : 170 }); };
    }
  }
  $('p-analisi').innerHTML = `${o.pick}${indNav()}
  <div>${h2(`${esc(st.an)} · ${title}`, 'dati fino al ' + dmy(L(h.d)))}<p class="big">${price(c, cur)}</p><p style="margin:12px 0 0;max-width:80ch">${say}</p><p class="sm mut" style="margin-top:6px;max-width:80ch">${how || ''}</p></div>
  ${tiles ? `<div class="tiles">${tiles}</div><div class="ip"><div class="head"><h2>Grafico</h2>${seg('aper', PER, st.aper)}</div>${body}</div>${dopo}` : ''}
  <p class="sm mut">Gli indicatori descrivono il passato, non prevedono il prezzo e non sono un consiglio di acquisto o vendita.</p>`;
  go();
}
// il cursore si muove insieme sui due grafici, così si legge lo stesso giorno
let lkOn = false; const lkGo = (t, x, not) => document.querySelectorAll('.ilk svg').forEach(v => { if (v !== not) v.dispatchEvent(new PointerEvent(t, { clientX: x })); });
const lkMove = e => { if (!e.isTrusted) return; const v = e.target.closest && e.target.closest('.ilk svg'); if (v) { lkOn = true; lkGo('pointermove', e.clientX, v); } else if (lkOn) { lkOn = false; lkGo('pointerleave', 0); } };
document.addEventListener('pointermove', lkMove); document.addEventListener('pointerdown', lkMove);

/* ---------- news ---------- */
// Un solo documento condiviso tra i dispositivi: news/latest = { at, items:[{ n:[nomi], t, s, u, src, d, e }] }
let NW = { at: null, items: [] }, nbusy = '', ndb = null;
const EFF = { positivo: ['up', '▲ Positivo'], negativo: ['dn', '▼ Negativo'], misto: ['mut', 'Misto'], neutro: ['mut', 'Neutro'] };
const okUrl = u => /^https:\/\/[^\s"'<>]+$/.test(u || '');
const link = x => okUrl(x.u) ? `<a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.t)}</a>` : `<b>${esc(x.t)}</b>`;
const eff = x => { const q = EFF[x.e] || EFF.neutro; return `<span class="${q[0]}">${q[1]}</span>`; };
const watched = () => [...own(), ...D.stocks.filter(s => s.star && !s.own)];
function newsOf(n) { const a = NW.items.filter(x => x.n.includes(n)).slice(0, 4); return a.length ? `<div><h3>News</h3>${a.map(x => `<p style="margin-top:8px">${link(x)}<br><span class="xs mut">${dmy(x.d)} · ${esc(x.src)} · </span><span class="xs">${eff(x)}</span></p>`).join('')}</div>` : ''; }
function news() {
  const o = new Set(own().map(s => s.n)), f = new Set(watched().map(s => s.n)), N = { all: () => 1, own: x => x.n.some(q => o.has(q)), star: x => x.n.some(q => f.has(q) && !o.has(q)), mkt: x => x.n.includes('Mercato') };
  const a = NW.items.filter(N[st.nset] || N.all), miss = own().filter(s => !NW.items.some(x => x.n.includes(s.n))).map(s => s.n);
  $('p-news').innerHTML = `<div><div class="head"><h2>News sui tuoi titoli</h2><button class="btn ghost" id="nref" ${nbusy ? 'disabled' : ''}>${nbusy ? 'Cerco…' : 'Cerca news ora'}</button></div>
  <p class="xs mut" role="status">${esc(nbusy) || (NW.at ? 'Ultima ricerca: ' + when(NW.at) + '. ' : 'Nessuna ricerca ancora. ') + esc(nmsg)}</p>
  ${seg('nset', [['all', 'Tutte'], ['own', '● Portafoglio'], ['star', '★ Seguiti'], ['mkt', 'Mercato']], st.nset)}
  ${a.length ? tbl('news', [['Titolo', x => esc(x.n.join(', ')), x => x.n[0]], ['Notizia', x => `${link(x)}<p>${esc(x.s)}</p><small>${dmy(x.d)} · ${esc(x.src)}</small>`, null, 'n'], ['Effetto', eff, x => x.e], ['Data', x => dmy(x.d), x => x.d], ['Fonte', x => esc(x.src), x => x.src]], a, { name: 'News' }) : '<p style="padding:24px 0" class="mut">Nessuna notizia qui.</p>'}
  ${miss.length && NW.at ? `<p class="xs mut" style="margin-top:8px">Nessuna notizia recente trovata per: ${esc(miss.join(', '))}.</p>` : ''}
  <p class="xs mut" style="margin-top:8px">Ultimi 14 giorni. Riassunti ed effetto sono una lettura di Claude, che può sbagliare: apri l’articolo prima di decidere.</p></div>`;
}
let nmsg = '';
const nshow = () => { if (page === 'news') news(); };
const nsort = a => a.sort((x, y) => y.d.localeCompare(x.d));
function nparse(text) { const i = text.indexOf('['), j = text.lastIndexOf(']'); if (i < 0 || j < i) return []; try { const a = JSON.parse(text.slice(i, j + 1)); return Array.isArray(a) ? a : []; } catch { return []; } }
async function newsRefresh(auto) {
  if (nbusy || !D) return;
  nbusy = 'Mi collego…'; nmsg = ''; nshow();
  try {
    const ask = window.claude && claude.use ? await limit(claude.use('sample'), 20000).catch(() => null) : null;
    if (!ask) throw new Error('la ricerca non è disponibile qui');
    const lim = ask.limits ? await ask.limits().catch(() => null) : null;
    if (!lim || !lim.webSearch) throw new Error('la ricerca sul web non è attiva in questa versione di Claude');
    const w = watched(), size = 7, groups = []; for (let i = 0; i < w.length; i += size) groups.push(w.slice(i, i + size));
    const iso = d => new Date(d).toLocaleDateString('sv-SE'), today = iso(Date.now()), min = iso(Date.now() - 14 * 864e5), found = []; let bad = 0, last;
    for (let g = 0; g < groups.length; g++) {
      nbusy = `Cerco notizie, gruppo ${g + 1} di ${groups.length}…`; nshow();
      const G = groups[g], prompt = `Oggi è il ${today}. Cerca sul web le notizie finanziarie più importanti degli ultimi 3 giorni (al massimo 7) per questi titoli:\n${G.map(s => `${s.tk} = ${s.n}`).join('\n')}${g === 0 ? '\nMERCATO = andamento generale di Wall Street, tassi e petrolio' : ''}\n\nScegli solo fatti rilevanti per chi segue il titolo: conti, guidance, acquisizioni, regole, giudizi degli analisti, eventi. Niente pagine di quotazioni, pubblicità o studi legali. Al massimo 2 notizie per titolo; se non trovi nulla di recente, salta il titolo. Usa solo pagine trovate con la ricerca, con il loro indirizzo esatto, e la data di pubblicazione vera.\nScrivi in italiano, con parole tue, senza copiare frasi. Rispondi solo con un array JSON, senza altro testo:\n[{"tk":["codice esatto dalla lista"],"t":"titolo breve","s":"una o due frasi con il fatto e i numeri","u":"https://...","src":"nome del sito","d":"AAAA-MM-GG","e":"positivo|negativo|misto|neutro"}]\n"e" è l'effetto probabile sul titolo.`;
      try {
        const res = await ask(prompt, { webSearch: true }), src = (res.sources || []).map(x => x.url), host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } }, hosts = new Set(src.map(host));
        for (const x of nparse(res.text || '')) {
          const n = [].concat(x.tk || []).map(k => k === 'MERCATO' ? 'Mercato' : (G.find(s => s.tk === k || s.n === k) || {}).n).filter(Boolean);
          // tiene solo notizie con data valida e indirizzo che risulta davvero tra le fonti della ricerca
          if (!n.length || !x.t || !okUrl(x.u) || !hosts.has(host(x.u)) || !/^\d{4}-\d\d-\d\d$/.test(x.d) || x.d < min || x.d > today) continue;
          found.push({ n: [...new Set(n)], t: String(x.t).slice(0, 200), s: String(x.s || '').slice(0, 500), u: x.u, src: String(x.src || host(x.u)).slice(0, 60), d: x.d, e: EFF[x.e] ? x.e : 'neutro' });
        }
      } catch (e) { bad++; last = e; if (e && ['not_granted', 'rate_limited'].includes(e.code)) break; }
    }
    if (!found.length) throw last || new Error('nessuna notizia verificabile trovata');
    const seen = new Set(), items = nsort([...found, ...NW.items].filter(x => x.d >= min && !seen.has(x.u) && seen.add(x.u))).slice(0, 80);
    NW = { at: new Date().toISOString(), items };
    try { localStorage.setItem('pm-news-ok', '1'); } catch { }
    nmsg = bad ? 'Alcuni titoli non sono stati controllati: riprova più tardi.' : '';
    if (ndb) await ndb.doc('news/latest').set(NW).catch(() => { nmsg += ' Non salvate per gli altri dispositivi.'; });
  } catch (e) {
    const m = { not_granted: 'serve il tuo permesso', rate_limited: 'hai raggiunto il limite di utilizzo, riprova più tardi', timeout: 'Claude non risponde' };
    nmsg = 'Ricerca non riuscita: ' + (m[e && e.code] || (e && e.message) || 'errore') + '.';
  }
  nbusy = ''; nshow();
}
// Si aggiornano da sole quando apri la pagina, se hanno più di 3 ore e hai già dato il permesso una volta
let nready = false, ntried = false;
function newsAuto() {
  let ok = false; try { ok = localStorage.getItem('pm-news-ok') === '1'; } catch { }
  if (page === 'news' && nready && ok && !ntried && !nbusy && (!NW.at || Date.now() - Date.parse(NW.at) > 3 * 36e5)) { ntried = true; newsRefresh(true); }
}
// Prima raccolta di notizie, usata finché non ne esiste una più recente
fetch('news.json').then(r => r.json()).then(v => { if (!NW.at) { NW = { at: v.at, items: nsort(v.items) }; nshow(); } }).catch(() => { });
if (window.claude && claude.use) claude.use('db').then(db => {
  if (!db) { nready = true; return; }
  ndb = db;
  let first = true; db.collection('scelte').onSnapshot(sn => { const a = sn.docs.map(d => d.data()); selMerge(a); if (first && !(sn.metadata && sn.metadata.fromCache)) { first = false; const m = new Map(a.map(x => [x.n, x.at])); for (const n in SEL) if (!m.has(n) || m.get(n) < SEL[n].at) db.collection('scelte').doc(selId(n)).set({ n, ...SEL[n] }).catch(() => { }); } }, () => { });
  let f2 = true; db.collection('titoli').onSnapshot(sn => { const a = sn.docs.map(d => d.data()); edMerge(a); if (f2 && !(sn.metadata && sn.metadata.fromCache)) { f2 = false; const m = new Map(a.map(x => [x.n, x.at])); for (const n in ED) if (!m.has(n) || m.get(n) < ED[n].at) edPut(n); } }, () => { });
  let f3 = true; db.collection('attesi').onSnapshot(sn => { const a = sn.docs.map(d => d.data()); evMerge(a); if (f3 && !(sn.metadata && sn.metadata.fromCache)) { f3 = false; const m = new Map(a.map(x => [x.n, x.at])); for (const n in EVS) if (cleanEv(EVS[n]) && (!m.has(n) || m.get(n) < EVS[n].at)) evPut(n); } }, () => { });
  for (const [c, O, mg, pu] of [['operazioni', () => OP, opMerge, opPut], ['diario', () => DI, diMerge, diPut]]) { let f = true; db.collection(c).onSnapshot(sn => { const a = sn.docs.map(d => d.data()); mg(a); if (f && !(sn.metadata && sn.metadata.fromCache)) { f = false; const m = new Map(a.map(x => [x.id, x.at])); for (const id in O()) if (!m.has(id) || m.get(id) < O()[id].at) pu(id); } }, () => { }); }
  db.doc('conto/banca').onSnapshot(sn => { const v = sn.exists ? sn.data() : null; try { if (v && v.json) { const j = JSON.parse(v.json); if (!bkMerge(j) && BK.at > j.at) bkPut(); } else if (BK.at) bkPut(); } catch { } }, () => { });
  db.doc('conto/scelte').onSnapshot(sn => { const v = sn.exists ? sn.data() : null; if (v && v.json) imMerge(v.json); else if (IM.at) imPut(); }, () => { });
  db.doc('segreti/sincronia').onSnapshot(async sn => { const v = sn.exists ? sn.data() : null; try { if (v && typeof v.k === 'string' && v.k !== sRaw) { await sKey(v.k); if (!sOk) setTimeout(sSync, sWeb ? 800 : 4000); } } catch { } }, () => { });
  db.doc('calendario/latest').onSnapshot(sn => { const v = sn.exists ? sn.data() : null; if (v && v.json) calJson(v.json); }, () => { });
  let f4 = true; db.collection('agenda').onSnapshot(sn => { const a = sn.docs.map(d => d.data()); agMerge(a); if (f4 && !(sn.metadata && sn.metadata.fromCache)) { f4 = false; const m = new Map(a.map(x => [x.id, x.at])); for (const id in AG) if (!m.has(id) || m.get(id) < AG[id].at) agPut(id); } }, () => { });
  db.doc('simula/latest').onSnapshot(sn => { const v = sn.exists ? sn.data() : null; if (v && v.json) simMerge(v.json); }, () => { });
  db.collection('analisi').onSnapshot(sn => aiMerge(sn.docs.map(d => d.data())), () => { });
  db.doc('geo/latest').onSnapshot(sn => { const v = sn.exists ? sn.data() : null; if (v && v.json) geoMerge(v); }, () => { });
  db.doc('conti/latest').onSnapshot(sn => { const v = sn.exists ? sn.data() : null; try { if (v && v.json && coMerge(JSON.parse(v.json))) coDone(); } catch { } }, () => { });
  db.doc('obbl/istituzioni').onSnapshot(sn => { const v = sn.exists ? sn.data() : null; try { if (v && v.json) whGot(JSON.parse(v.json)); } catch { } }, () => { });
  db.doc('obbl/latest').onSnapshot(sn => { const v = sn.exists ? sn.data() : null; try { if (v && v.json) obGot(JSON.parse(v.json)); } catch { } }, () => { });
  db.doc('bal/latest').onSnapshot(sn => { const v = sn.exists ? sn.data() : null; try { if (v && v.json) { balMerge(JSON.parse(v.json)); if (on('stato')) sperimentale(true); } } catch { } }, () => { });
  db.doc('pe/latest').onSnapshot(sn => { const v = sn.exists ? sn.data() : null; try { if (v && v.json) { peMerge(JSON.parse(v.json)); pshow(); } } catch { } }, () => { });
  db.doc('news/latest').onSnapshot(sn => {
    const v = sn.exists ? sn.data() : null;
    if (v && Array.isArray(v.items) && !nbusy && (!NW.at || v.at >= NW.at)) NW = { at: v.at, items: nsort(v.items.filter(x => x && Array.isArray(x.n) && typeof x.d === 'string').map(x => ({ ...x }))) };
    if (!sn.metadata || !sn.metadata.fromCache) nready = true;
    nshow(); newsAuto();
  }, () => { nready = true; });
}).catch(() => { });

/* ---------- geopolitica, target, legenda ---------- */
function geopolitica() {
  const g = D.geo, x = secStats(), top = g.top.map(q => ({ ...(D.stocks.find(y => y.n === q.n) || {}), n: q.n, w2: (D.stocks.find(y => y.n === q.n) || {}).why || q.why })).filter(q => q.tk), k = (l, f, v) => [l, r => cnt(r.a, f, v), r => cnt(r.a, f, v), 'r'];
  $('p-geopolitica').innerHTML = `<div>${h2('Titoli in evidenza')}<p class="xs mut" style="margin-bottom:8px">${esc((g.note || '').split(' Si modificano')[0])} Per aggiungere o togliere un titolo da qui, usa «Modifica dati» nella sua scheda.</p>${tbl('gt', [['Nome', r => esc(r.n), r => r.n], ['Prezzo', r => price(r.p, r.cur), null, 'r'], ['Target medio', r => price(r.t, r.cur), null, 'r'], ['Potenziale', ...per(r => r.pot)], ['Rischio', ...str(r => r.risk)], ['Vento', ...str(r => r.wind)], ['Perché', r => esc(r.w2), null, 'w']], top, { attr: S_, name: 'Titoli in evidenza' })}</div>
  <div><div class="head"><h2>Date e scenari da seguire</h2><span class="qf" style="margin:0"><button class="btn ghost" id="ev-add">Aggiungi</button><button class="btn" id="g-web">Aggiorna dal web</button></span></div><p class="xs mut" style="margin-bottom:8px">Tocca una riga per modificarla.</p>${tbl('ge', [['Evento', r => esc(r.n), null], ['Quando', r => esc(r.when), null], ['Favoriti', r => esc(r.up), null, 'w'], ['Penalizzati', r => esc(r.down), null, 'w'], ['Cosa sappiamo', r => esc(r.what), null, 'w']], g.events, { attr: r => `data-ev="${g.events.indexOf(r)}"`, name: 'Scenari' })}</div>
  <div>${h2('Titoli per settore')}${tbl('gs', [['Settore', r => esc(r.n), r => r.n], k('Rischio basso', 'risk', 'Basso'), k('Rischio medio', 'risk', 'Medio'), k('Rischio alto', 'risk', 'Alto'), k('Vento a favore', 'wind', 'A favore'), k('Vento contro', 'wind', 'Contro')], x, { attr: r => `data-sec="${esc(r.n)}"`, total: ['Totale', ...['Basso', 'Medio', 'Alto'].map(v => cnt(D.stocks, 'risk', v)), ...['A favore', 'Contro'].map(v => cnt(D.stocks, 'wind', v))], name: 'Rischio per settore' })}</div>`;
}
function target() {
  const a = D.stocks.filter(s => s.ot != null || s.t != null);
  $('p-target').innerHTML = `<div>${h2('Target precedenti e nuovi', a.length + ' titoli, nella valuta di quotazione')}<div id="tbox">${tgtBox()}</div>${tbl('tg', [['Nome', nm, r => r.n], ['Target prima', r => nf(r.ot, r.ot >= 10000 ? 0 : 2), null, 'r'], ['Target nuovo', r => nf(r.t, r.t >= 10000 ? 0 : 2), null, 'r'], ['Variazione', ...per(r => r.tch)], ['Potenziale', ...per(r => r.pot)], ['Consenso prima', ...str(r => r.oc)], ['Consenso nuovo', ...str(r => r.cons)], ['Min prima', r => nf(r.olo, r.olo >= 10000 ? 0 : 2), null, 'r'], ['Max prima', r => nf(r.ohi, r.ohi >= 10000 ? 0 : 2), null, 'r'], ['Analisti prima', ...num(r => r.ona, 0)], ['Data prima', r => dmy(r.od), r => r.od], ['Data nuova', r => dmy(r.td), r => r.td], ['Valuta', ...str(r => r.cur)], ['Nota precedente', r => esc(r.ono), null, 'w']], a, { attr: S_, group: 'sec', tall: 1, name: 'Target' })}</div>`;
}

/* ---------- gestione dei dati dentro l'app: titoli, target, geopolitica ---------- */
// ED: { titolo: { f:{campi cambiati}, add, del, at } } vale sopra i dati di partenza; s._o conserva i valori di prima
let ED = {}, GE = null; try { ED = JSON.parse(localStorage.getItem('pm-ed')) || {}; } catch { } try { GE = JSON.parse(localStorage.getItem('pm-geo')); } catch { }
const E_S = { tk: 30, sec: 60, type: 20, ind: 80, country: 40, cur: 5, cons: 20, note: 300, risk: 10, wind: 10, why: 400, oc: 20, ono: 300 }, E_N = ['t', 'tlo', 'thi', 'na', 'ot', 'olo', 'ohi', 'ona'], E_D = ['td', 'od'], isD = x => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x);
function cleanEd(x) {
  if (!x || typeof x !== 'object' || typeof x.at !== 'string') return null; const f = {}, y = x.f && typeof x.f === 'object' ? x.f : {};
  for (const k in E_S) if (k in y) f[k] = typeof y[k] === 'string' && y[k].trim() ? y[k].trim().slice(0, E_S[k]) : null;
  for (const k of E_N) if (k in y) f[k] = typeof y[k] === 'number' && isFinite(y[k]) && y[k] > 0 ? y[k] : null; for (const k of E_D) if (k in y) f[k] = isD(y[k]) ? y[k] : null;
  if (f.sec === null) delete f.sec; if (f.tk === null) delete f.tk; return { f, add: x.add === true, del: x.del === true, at: x.at };
}
const byN = n => D.stocks.find(s => s.n === n);
function applyEd() {
  if (D.gone && D.gone.length) D.stocks.push(...D.gone); D.gone = [];
  for (const s of D.stocks) if (s._o) { Object.assign(s, s._o); delete s._o; }
  D.stocks = D.stocks.filter(s => !s.added || ED[s.n] && ED[s.n].add);
  for (const n in ED) {
    const x = cleanEd(ED[n]); if (!x) continue; let s = byN(n);
    if (!s) { if (!x.add || !x.f.tk || !x.f.sec) continue; s = { n, added: true, star: false, own: false, q: null, val: null, p: null, d: null, pe: null, lo: null, hi: null, off: null, ratio: null, cap: null, size: null, m1: null, type: 'Azione' }; D.stocks.push(s); }
    s._o = {}; for (const k in x.f) { s._o[k] = s[k] ?? null; s[k] = x.f[k]; }
    if ('t' in x.f || 'ot' in x.f) { s._o.tch = s.tch ?? null; s.tch = s.t && s.ot && !/raziona|split/i.test(s.ono || '') ? s.t / s.ot - 1 : null; }
    if (x.del) D.gone.push(s);
  }
  if (D.gone.length) { const g = new Set(D.gone); D.stocks = D.stocks.filter(s => !g.has(s)); }
  for (const s of D.stocks) if (s.p) s.pot = s.t ? s.t / s.p - 1 : null;
  if (!D.geo0) D.geo0 = D.geo; D.geo = GE && Array.isArray(GE.events) && Array.isArray(GE.top) ? { note: GE.note || null, top: GE.top.filter(q => q && typeof q.n === 'string').map(q => ({ n: q.n, why: typeof q.why === 'string' ? q.why : null })), events: GE.events.filter(q => q && typeof q.n === 'string').map(q => Object.fromEntries(['n', 'when', 'up', 'down', 'what'].map(k => [k, typeof q[k] === 'string' ? q[k].slice(0, 500) : null]))) } : D.geo0;
}
const edLocal = () => { try { localStorage.setItem('pm-ed', JSON.stringify(ED)); } catch { } }, geoLocal = () => { try { localStorage.setItem('pm-geo', JSON.stringify(GE)); } catch { } };
const redo = () => { relive(); const y = scrollY; go(1); scrollTo(0, y); }, noSync = () => status('Salvato solo su questo dispositivo: riprova più tardi per averlo anche sugli altri.');
const edPut = n => { if (ndb) ndb.collection('titoli').doc(selId(n)).set({ n, ...ED[n] }).catch(noSync); };
function edSet(n, f, o = {}) { const a = cleanEd(ED[n]) || { f: {}, add: false, del: false }; ED[n] = { f: { ...a.f, ...f }, add: a.add, del: false, ...o, at: new Date().toISOString() }; edLocal(); edPut(n); }
function edMerge(a) { let c = 0; for (const x of a) { const v = cleanEd(x); if (!v || typeof x.n !== 'string') continue; const o = ED[x.n]; if (!o || o.at < v.at) { ED[x.n] = v; c = 1; } } if (c) { edLocal(); if (D) { relive(); redraw() || (pend = true); } } }
function geoSet(g) { GE = { ...g, at: new Date().toISOString() }; geoLocal(); if (ndb) ndb.doc('geo/latest').set({ json: JSON.stringify(GE), at: GE.at }).catch(noSync); redo(); say('ed'); }
function geoMerge(v) { try { const g = JSON.parse(v.json); if (g && typeof g.at === 'string' && (!GE || GE.at < g.at)) { GE = g; geoLocal(); if (D) { relive(); redraw() || (pend = true); } } } catch { } }
let pend = false; $('dlg').addEventListener('close', () => { if (pend) { pend = false; setTimeout(redraw, 0); } });
// i campi del target: quando cambia il valore, quello vecchio va nello storico della pagina Target
const tgtF = (s, x) => ({ ...x, ...(s.t && x.t && Math.abs(x.t / s.t - 1) > 1e-6 ? { ot: s.t, od: s.td || null, oc: s.cons || null, olo: s.tlo || null, ohi: s.thi || null, ona: s.na || null, ono: s.note || null } : {}) });
const today = () => new Date().toLocaleDateString('sv-SE'), CONS = ['Strong Buy', 'Buy', 'Hold', 'Sell', 'Strong Sell'], CODE = /^[A-Z]{2,14}:[A-Z0-9][A-Z0-9.\-]{0,14}$/;
const WERR = { not_granted: 'serve il tuo permesso', rate_limited: 'hai raggiunto il limite di utilizzo, riprova più tardi', timeout: 'Claude non risponde', server_not_connected: 'collega Google Sheets a Claude nelle impostazioni, poi riprova', permission_denied: 'serve il tuo permesso per usare Google Sheets' }, why = e => WERR[e && e.code] || (e instanceof SyntaxError ? 'risposta non leggibile, riprova' : e && e.message) || 'errore';
// domanda a Claude con ricerca web: restituisce il JSON e i siti davvero consultati
async function askWeb(p) {
  const ask = window.claude && claude.use ? await limit(claude.use('sample'), 20000).catch(() => null) : null, lim = ask && ask.limits ? await ask.limits().catch(() => null) : null;
  if (!ask || !lim || !lim.webSearch) throw new Error('la ricerca sul web non è disponibile qui');
  const r = await ask(p, { webSearch: true }), t = r.text || '', a = t.search(/[\[{]/), b = Math.max(t.lastIndexOf(']'), t.lastIndexOf('}')), host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } }, H = new Set((r.sources || []).map(x => host(x.url)));
  return { v: JSON.parse(t.slice(a, b + 1)), ok: u => okUrl(u) && H.has(host(u)), host };
}
const TQ = G => `Oggi è il ${today()}. Cerca sul web i target price più recenti degli analisti (consenso a 12 mesi) per questi titoli:\n${G.map(s => `${s.tk} = ${s.n}, quotato in ${s.cur === 'GBX' ? 'GBX (pence)' : s.cur}, prezzo ${+s.p.toPrecision(6)}`).join('\n')}\n\nUsa siti che raccolgono il consenso (TipRanks, MarketBeat, Finviz, StockAnalysis, Investing, MarketScreener). Solo numeri trovati nelle pagine, nella valuta indicata e adeguati a eventuali frazionamenti; null se manca. Rispondi solo con un array JSON:\n[{"tk":"codice della lista","t":target medio,"lo":minimo,"hi":massimo,"cons":"Strong Buy|Buy|Hold|Sell|Strong Sell","na":numero di analisti,"d":"AAAA-MM-GG data del dato","src":"nome del sito","u":"https://... pagina usata"}]`;
// tiene solo target credibili e con una fonte davvero consultata
function tgtOk(o, G, w) {
  const s = G.find(q => q.tk === o.tk || q.n === o.tk) || (G.length === 1 ? G[0] : null), n = v => typeof v === 'number' && isFinite(v) && v > 0 ? v : null; if (!s || !n(o.t) || !w.ok(o.u)) return null;
  if (o.t / s.p > 5 || o.t / s.p < .2) return null; const lo = n(o.lo) && o.lo <= o.t && o.lo > s.p * .05 ? o.lo : null, hi = n(o.hi) && o.hi >= o.t && o.hi < s.p * 15 ? o.hi : null;
  return { s, f: { t: o.t, tlo: lo, thi: hi, cons: CONS.includes(o.cons) ? o.cons : null, na: n(o.na) && o.na < 200 ? Math.round(o.na) : null, td: isD(o.d) && o.d <= today() && o.d > '2025-01-01' ? o.d : today(), note: String(o.src || w.host(o.u)).slice(0, 60) + ' (cercato dall’app)' } };
}
let tbusy = '', tmsg = '', tstop = false, tundo = null;
const TSC = () => [['own', '● Portafoglio'], ['star', '★ Seguiti'], ['old', 'Più vecchi di 30 giorni'], ...[...new Set(D.stocks.map(s => s.sec))].map(x => ['s:' + x, x]), ['all', 'Tutti']];
const tpick = k => D.stocks.filter(s => s.type === 'Azione' && s.p && s.tk && (k === 'own' ? s.own : k === 'star' ? s.star : k === 'all' ? 1 : k === 'old' ? !s.td || Date.now() - Date.parse(s.td) > 30 * 864e5 : s.sec === k.slice(2)));
function tgtBox() {
  const k = st.tsc || 'own', n = tpick(k).length;
  return `<div style="margin-bottom:16px"><div class="qf"><label class="sm mut">Aggiorna i target dal web<select class="fld" id="tsc">${TSC().map(x => `<option value="${esc(x[0])}" ${x[0] === k ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}</select></label>${tbusy ? '<button class="btn ghost" id="t-stop">Ferma</button>' : `<button class="btn" id="t-run" ${n ? '' : 'disabled'}>Cerca per ${n} titol${n === 1 ? 'o' : 'i'}</button>`}${tundo && !tbusy ? '<button class="btn ghost" id="t-undo">Annulla l’ultimo aggiornamento</button>' : ''}</div><p class="sm mut" role="status" style="margin-top:8px">${esc(tbusy || tmsg) || `Claude cerca il consenso degli analisti, 5 titoli alla volta: ${Math.max(1, Math.ceil(n / 5))} ricerc${n > 5 ? 'he' : 'a'}, che contano nei tuoi limiti di utilizzo. I target di prima restano nella tabella.`}</p></div>`;
}
const tshow = () => { const e = $('tbox'); if (e) e.innerHTML = tgtBox(); };
async function tgtRun() {
  if (tbusy) return; const L = tpick(st.tsc || 'own'), u = {}; let ok = 0, bad = 0, err = null; tstop = false; tmsg = ''; if (!L.length) return;
  for (let i = 0; i < L.length && !tstop; i += 5) {
    const G = L.slice(i, i + 5); tbusy = `Cerco i target, ${Math.min(i + 5, L.length)} di ${L.length}…`; tshow();
    try { const w = await askWeb(TQ(G)), done = new Set(); for (const o of [].concat(w.v)) { const r = o && tgtOk(o, G, w); if (!r || done.has(r.s.n)) continue; done.add(r.s.n); u[r.s.n] = ED[r.s.n] || null; edSet(r.s.n, tgtF(r.s, r.f)); ok++; } bad += G.length - done.size; }
    catch (e) { err = e; bad += G.length; if (['not_granted', 'rate_limited'].includes(e && e.code) || !ok && /non è disponibile/.test(e.message || '')) break; }
  }
  tbusy = ''; if (ok) tundo = u; tmsg = ok ? `Aggiornati ${ok} titoli.${bad ? ` Per ${bad} non ho trovato un dato verificabile: resta quello di prima.` : ''}${tstop ? ' Fermato da te.' : ''}` : 'Ricerca non riuscita: ' + (err ? why(err) : 'nessun target verificabile trovato') + '.';
  if (ok) { relive(); say('ed'); if (page === 'valore' && !$('dlg').open) redo(); } tshow();
}
function tgtUndo() { for (const n in tundo) { ED[n] = tundo[n] ? { ...tundo[n], at: new Date().toISOString() } : { f: {}, add: false, del: false, at: new Date().toISOString() }; edPut(n); } edLocal(); tundo = null; tmsg = 'Ho rimesso i target di prima.'; redo(); say('ed'); }

/* scheda per modificare o aggiungere un titolo */
let EF = null; // { n, add, msg, busy }
const opt = (a, v, e) => (e != null ? `<option value="">${e}</option>` : '') + a.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
const inN = v => v == null ? '' : v.toLocaleString('it-IT', { maximumFractionDigits: 4, useGrouping: false });
function edForm(s, add) {
  const F = (k, l, v, a = '') => `<label>${l}<input class="fld" data-e="${k}" value="${esc(v ?? '')}" ${a}></label>`, dec = 'inputmode="decimal"', secs = [...new Set([...D.stocks, ...(D.gone || [])].map(x => x.sec))];
  return `${add ? `<div class="par">${F('n', 'Nome', s.n, 'maxlength="60"')}${F('tk', 'Codice Google Finance', s.tk, 'placeholder="per esempio BIT:RACE" autocapitalize="characters"')}</div>` : ''}
  <div class="par"><label>Settore<select class="fld" data-e="sec">${opt(secs, s.sec)}</select></label><label>Tipo<select class="fld" data-e="type">${opt(['Azione', 'ETF'], s.type === 'Azione' || !s.type ? 'Azione' : s.type)}${s.type && !['Azione', 'ETF'].includes(s.type) ? `<option selected>${esc(s.type)}</option>` : ''}</select></label>${F('ind', 'Industria', s.ind)}${F('country', 'Paese', s.country)}</div>
  <div class="head" style="margin-bottom:8px"><h3>Target degli analisti</h3>${add ? '<span class="xs mut">puoi cercarlo dopo averlo aggiunto</span>' : '<button class="btn ghost" id="e-web">Cerca sul web</button>'}</div>
  <div class="par">${F('t', 'Medio' + (s.cur ? ' (' + esc(s.cur) + ')' : ''), inN(s.t), dec)}${F('tlo', 'Minimo', inN(s.tlo), dec)}${F('thi', 'Massimo', inN(s.thi), dec)}<label>Consenso<select class="fld" data-e="cons">${opt(CONS, s.cons, '–')}</select></label>${F('na', 'Numero analisti', inN(s.na), 'inputmode="numeric"')}${F('td', 'Data', s.td, 'type="date"')}</div>${F('note', 'Fonte o nota', s.note).replace('<label>', '<label class="sm mut" style="display:block">')}
  <h3 style="margin:18px 0 8px">Geopolitica</h3><div class="par"><label>Rischio<select class="fld" data-e="risk">${opt(['Basso', 'Medio', 'Alto'], s.risk, '–')}</select></label><label>Vento<select class="fld" data-e="wind">${opt(['A favore', 'Neutro', 'Misto', 'Contro'], s.wind, '–')}</select></label></div>
  <label class="sm mut" style="display:block">Perché<textarea class="fld" data-e="why" rows="3" maxlength="400">${esc(s.why || '')}</textarea></label>
  <label class="ck"><input type="checkbox" data-e="top" ${D.geo.top.some(q => q.n === s.n) ? 'checked' : ''}> Mostralo tra i titoli in evidenza in Geopolitica</label>
  <p class="sm" id="e-msg" role="status" style="min-height:22px;margin:12px 0 8px"></p><div class="qf"><button class="btn" id="e-save">${add ? 'Aggiungi il titolo' : 'Salva'}</button>${add ? '' : `<button class="btn ghost" id="e-del">Togli dall’elenco</button>${ED[s.n] && !s.added && Object.keys((cleanEd(ED[s.n]) || { f: {} }).f).length ? '<button class="btn ghost" id="e-orig">Torna ai dati iniziali</button>' : ''}`}</div>`;
}
const dlgSet = (t, sub, h) => { $('dlg').innerHTML = `<div class="dh"><div><h2 id="dn">${esc(t)}</h2>${sub ? `<p class="sm mut">${esc(sub)}</p>` : ''}</div><button class="x" data-x aria-label="Chiudi">×</button></div><div class="db">${h}</div>`; if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0; };
function edOpen(n) { const s = byN(n); if (!s) return; EF = { n }; dlgSet('Modifica ' + s.n, s.tk, `<div id="ef">${edForm(s)}</div>`); }
function addOpen(q = '') { EF = { add: true }; dlgSet('Aggiungi un titolo', 'Scrivi il nome: Claude trova il codice e compila i dati. Se conosci il codice Google, scrivi quello.', `<div class="qf"><label class="sm mut">Nome o codice<input class="fld" id="e-q" value="${esc(q)}" placeholder="Ferrari, oppure BIT:RACE"></label><button class="btn" id="e-find">Cerca</button></div><p class="sm" id="e-fm" role="status" style="min-height:22px;margin-top:8px"></p><div id="ef"></div>`); setTimeout(() => $('e-q') && $('e-q').focus(), 50); }
const say2 = (id, t, bad) => { const e = $(id); if (e) { e.className = 'sm' + (bad ? ' dn' : ''); e.textContent = t; } }, bz = v => { if (EF) EF.busy = v; document.querySelectorAll('#dlg .btn').forEach(b => { b.disabled = v; }); };
async function addFind() {
  const q = $('e-q').value.trim(); if (!q || EF.busy) return; const c = q.toUpperCase().replace(/\s*:\s*/, ':');
  if (CODE.test(c)) { const y = D.stocks.find(s => s.tk === c); if (y) return say2('e-fm', `C’è già: ${y.n}.`, 1); say2('e-fm', 'Controlla i dati e aggiungilo.'); $('ef').innerHTML = edForm({ tk: c, n: '' }, true); return; }
  const w0 = EF; bz(true); say2('e-fm', 'Cerco il titolo sul web…');
  try {
    const secs = [...new Set(D.stocks.map(s => s.sec))], w = await askWeb(`Trova il titolo quotato in Borsa che corrisponde a "${q.slice(0, 80).replace(/["\n]/g, ' ')}". Serve il codice di Google Finance nella forma BORSA:SIGLA (per esempio NASDAQ:AAPL, NYSE:TSM, BIT:RACE, EPA:MC, ETR:SAP, LON:SHEL, AMS:ASML, BME:SAN). Preferisci la Borsa principale dove il titolo è più scambiato. Rispondi solo con un oggetto JSON, null dove non sai:\n{"n":"nome breve","tk":"BORSA:SIGLA","type":"Azione|ETF","sec":"uno tra: ${secs.join(' | ')}","ind":"industria in italiano, 2-4 parole","country":"paese in italiano"}`), o = w.v;
    if (EF !== w0 || !$('ef')) return; const tk = String(o && o.tk || '').toUpperCase().trim(); if (!CODE.test(tk)) throw new Error('non ho trovato un titolo quotato con questo nome');
    const y = D.stocks.find(s => s.tk === tk); if (y) { say2('e-fm', `C’è già nell’elenco: ${y.n}.`, 1); return; }
    $('ef').innerHTML = edForm({ n: String(o.n || q).slice(0, 60), tk, type: o.type === 'ETF' ? 'ETF' : 'Azione', sec: secs.includes(o.sec) ? o.sec : secs[0], ind: String(o.ind || ''), country: String(o.country || '') }, true); say2('e-fm', 'Trovato. Controlla che sia quello giusto, poi aggiungilo.');
  } catch (e) { if (EF === w0) say2('e-fm', 'Ricerca non riuscita: ' + why(e) + '. Puoi scrivere tu il codice, per esempio BIT:RACE.', 1); } finally { if (EF === w0) bz(false); }
}
function edRead() {
  const v = {}, bad = []; document.querySelectorAll('#ef [data-e]').forEach(e => { const k = e.dataset.e; if (k === 'top') { v.top = e.checked; return; } const t = e.value.trim(); if (['t', 'tlo', 'thi', 'na'].includes(k)) { const n = t ? pnum(t.replace(/\s/g, '')) : null; if (t && !(n > 0)) bad.push(e.parentNode.firstChild.textContent); v[k] = n > 0 ? n : null; } else v[k] = t || null; }); return { v, bad };
}
const geoTop = (n, on) => { const h = D.geo.top.some(q => q.n === n); if (h !== !!on) geoSet({ note: D.geo.note, events: D.geo.events, top: on ? [...D.geo.top, { n, why: null }] : D.geo.top.filter(q => q.n !== n) }); };
async function edSave() {
  if (!EF || EF.busy) return; const { v, bad } = edRead(), { top, n: nn, tk, ...f } = v;
  if (bad.length) return say2('e-msg', 'Controlla questi numeri: ' + bad.join(', ') + '.', 1);
  if (f.t && (f.tlo && f.tlo > f.t || f.thi && f.thi < f.t)) return say2('e-msg', 'Il target medio deve stare tra il minimo e il massimo.', 1);
  if (EF.add) return addSave(nn, (tk || '').toUpperCase(), f, top);
  const s = byN(EF.n), ch = {}; for (const k in f) if ((s[k] ?? null) !== f[k]) ch[k] = f[k]; if (!Object.keys(ch).length && D.geo.top.some(q => q.n === s.n) === top) return $('dlg').close();
  if (Object.keys(ch).length) edSet(s.n, 't' in ch ? tgtF(s, ch) : ch); EF = null; $('dlg').close(); redo(); geoTop(s.n, top); say('ed'); status('Salvato: ' + s.n + '.'); setTimeout(status, 4000);
}
/* scrittura dei codici nei fogli di supporto: solo nella colonna A dell'elenco, solo nella prima riga libera */
const GS = 'Google Sheets', TABS = [['1VYH04V_yWgWL-RuCuIPTDXjpDKou4-EzUuGr4R2YWPE', 'Elenco', 54], ['1C37LEXXm3hw_74127nVh2I_XfrlgNP0HnFBo1RtJSIk', 'Elenco', 54], ['1Rg6TI_gdSaoHlwXIL5dMBnSZdVKv2aVFfykcP21DzpA', 'Elenco', 54]];
const rowsOf = (o, d = 0) => { if (typeof o === 'string' && o[0] === '{') { try { o = JSON.parse(o); } catch { return null; } } if (!o || typeof o !== 'object' || d > 8) return null; if (Array.isArray(o.values) && typeof o.range === 'string') return o.values; for (const v of Object.values(o)) { const r = rowsOf(v, d + 1); if (r) return r; } return null; };
async function putCode(mcp, [id, tab, last], code, min) {
  const R = rowsOf(await mcp.callTool(GS, 'get_values', { spreadsheetId: id, range: `${tab}!A5:A${last}` })); if (!R || R.length < min) throw new Error('non riesco a leggere l’elenco nel foglio di supporto');
  const v = i => String(R[i] && R[i][0] || '').trim().toUpperCase(); for (let i = 0; i < R.length; i++) if (v(i) === code) return { row: i + 5, old: true };
  let i = 0; while (v(i)) i++; if (i + 5 > last) return null; await mcp.callTool(GS, 'update_values', { spreadsheetId: id, range: `${tab}!A${i + 5}`, values: [[code]] }); return { row: i + 5 };
}
const wait = ms => new Promise(q => setTimeout(q, ms));
async function addSave(n, tk, f, top) {
  if (!n) return say2('e-msg', 'Scrivi il nome del titolo.', 1); if (!CODE.test(tk)) return say2('e-msg', 'Il codice deve essere BORSA:SIGLA, per esempio BIT:RACE.', 1);
  if ([...D.stocks, ...(D.gone || [])].some(s => s.n.toLowerCase() === n.toLowerCase())) return say2('e-msg', 'C’è già un titolo con questo nome' + ((D.gone || []).some(s => s.n.toLowerCase() === n.toLowerCase()) ? ', tra quelli tolti: lo rimetti dalla pagina Guida.' : '.'), 1);
  if (D.stocks.some(s => s.tk === tk)) return say2('e-msg', 'C’è già un titolo con questo codice.', 1);
  const w0 = EF; bz(true); busy = true; let row = null, mcp = null;
  try {
    say2('e-msg', 'Chiedo il prezzo a Google…'); mcp = await limit(use, 20000).catch(() => null); if (!mcp) throw new Error('Google non è disponibile qui'); await lib();
    if (!D.mkt || !D.mkt.px[tk]) { row = await putCode(mcp, [LIVE_ID, 'Adesso', 304], tk, 100); if (!row) throw new Error('l’elenco dei prezzi è pieno'); for (let i = 0; i < 4 && !(D.mkt && D.mkt.px[tk]); i++) { await wait(4000); await live(mcp, D).catch(() => { }); } }
    const q = D.mkt && D.mkt.px[tk]; if (!q) { if (row && !row.old) await mcp.callTool(GS, 'update_values', { spreadsheetId: LIVE_ID, range: `Adesso!A${row.row}`, values: [['']] }).catch(() => { }); throw new Error('Google non riconosce il codice ' + tk); }
    const x = (D.mkt.x || {})[tk] || {}, cur = x.c || null; if (cur && !['USD', 'EUR', 'GBX', 'GBP', 'KRW', 'AUD', 'CAD'].includes(cur)) throw new Error(`la valuta ${cur} non è ancora gestita`);
    edSet(n, { ...f, tk, cur: cur || 'USD', ...(f.t && !f.td ? { td: today() } : {}) }, { add: true }); relive(); save(); say('ed'); const p = byN(n); say2('e-msg', `Aggiunto a ${price(p && p.p, p && p.cur)}. Preparo lo storico…`);
    let h = null; for (const T of TABS) { h = await putCode(mcp, T, tk, 20).catch(() => null); if (h) { h.id = T[0]; break; } }
    if (h) { await wait(6000); try { xin(PM.parseHist(XLSX, await sheet(mcp, h.id, ['Dati']), D.stocks)); await limit(idb(k => k.put(X, 'x')), 4000).catch(() => { }); xmix(); } catch { } }
    geoTop(n, top); const ok = !!D.hist[n]; if (EF === w0 && $('dlg').open) { EF = null; st.set = 'all'; st.sec = ''; st.q = ''; redo(); open(n); } else redraw();
    status(ok ? `${n} aggiunto, con prezzo e storico.` : `${n} aggiunto. Lo storico arriva entro qualche minuto.`); setTimeout(status, 6000);
  } catch (e) { if (EF === w0) say2('e-msg', 'Non aggiunto: ' + why(e) + '.', 1); } finally { busy = false; if (EF === w0) bz(false); }
}
async function edWeb() {
  const w0 = EF; if (!EF || EF.busy) return; const s = EF.add ? null : byN(EF.n); if (!s || !s.p) return say2('e-msg', 'Prima aggiungi il titolo: serve il prezzo per controllare che il target sia credibile.', 1);
  bz(true); say2('e-msg', 'Cerco il consenso degli analisti…');
  try { const w = await askWeb(TQ([s])), r = [].concat(w.v).map(o => o && tgtOk(o, [s], w)).find(Boolean); if (EF !== w0) return; if (!r) throw new Error('nessun target verificabile trovato'); for (const k in r.f) { const e = document.querySelector(`#ef [data-e=${k}]`); if (e) e.value = ['t', 'tlo', 'thi', 'na'].includes(k) ? inN(r.f[k]) : r.f[k] || ''; } say2('e-msg', 'Trovato. Controlla e premi Salva.'); }
  catch (e) { if (EF === w0) say2('e-msg', 'Ricerca non riuscita: ' + why(e) + '.', 1); } finally { if (EF === w0) bz(false); }
}
function edDel(b) {
  const n = EF && EF.n, s = n && byN(n); if (!s) return; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Sì, toglilo'; return say2('e-msg', s.own ? 'È nel tuo portafoglio: togliendolo, sparisce anche da valore e rischio. Puoi rimetterlo dalla pagina Guida.' : 'Puoi rimetterlo dalla pagina Guida.'); }
  edSet(n, {}, { del: true }); EF = null; $('dlg').close(); redo(); say('ed'); status(n + ' tolto dall’elenco.'); setTimeout(status, 4000);
}
function edOrig() { const n = EF.n; ED[n] = { f: {}, add: false, del: false, at: new Date().toISOString() }; edLocal(); edPut(n); EF = null; $('dlg').close(); redo(); say('ed'); }
const edBack = n => { edSet(n, {}, {}); redo(); say('ed'); };

/* scenari di geopolitica */
let gp = null, gbusy = false;
const EVF = [['n', 'Evento'], ['when', 'Quando'], ['up', 'Favoriti'], ['down', 'Penalizzati'], ['what', 'Cosa sappiamo']];
function evOpen(i) { const e = D.geo.events[i] || {}; EF = { ev: i }; dlgSet(i >= 0 && D.geo.events[i] ? 'Modifica lo scenario' : 'Aggiungi uno scenario', '', `<div id="ef">${EVF.map(([k, l]) => `<label class="sm mut" style="display:block;margin-bottom:10px">${l}${k === 'what' ? `<textarea class="fld" data-e="${k}" rows="3" maxlength="500">${esc(e[k] || '')}</textarea>` : `<input class="fld" data-e="${k}" maxlength="300" value="${esc(e[k] || '')}">`}</label>`).join('')}<p class="sm" id="e-msg" role="status" style="min-height:22px"></p><div class="qf"><button class="btn" id="ev-save">Salva</button>${D.geo.events[i] ? '<button class="btn ghost" id="ev-del">Elimina</button>' : ''}</div></div>`); }
function evSave(del) {
  const { v } = edRead(), a = [...D.geo.events], i = EF.ev; if (!del && !v.n) return say2('e-msg', 'Scrivi il nome dello scenario.', 1);
  if (del) a.splice(i, 1); else if (a[i]) a[i] = v; else a.push(v); EF = null; $('dlg').close(); geoSet({ note: D.geo.note, top: D.geo.top, events: a });
}
async function geoWeb() {
  if (gbusy) return; gbusy = true; EF = { gw: 1 }; const w0 = EF; dlgSet('Scenari aggiornati', '', '<p id="e-msg" role="status">Cerco le novità di geopolitica che toccano i tuoi titoli…</p>');
  try {
    const w = await askWeb(`Oggi è il ${today()}. Questi sono gli scenari di geopolitica, commercio e banche centrali che seguo:\n${D.geo.events.map(e => `- ${e.n} | ${e.when || ''} | ${e.what || ''}`).join('\n')}\n\nTitoli di riferimento: ${D.stocks.filter(s => s.own || s.star).map(s => s.n).join(', ')}.\nCerca sul web a che punto sono e aggiorna l’elenco: correggi date e fatti, togli quelli conclusi, aggiungi i nuovi importanti. Al massimo 14 voci. Scrivi in italiano semplice, con parole tue, solo fatti trovati nelle pagine. Rispondi solo con un array JSON:\n[{"n":"evento","when":"quando","up":"titoli o settori favoriti","down":"titoli o settori penalizzati","what":"cosa sappiamo, una o due frasi","u":"https://... pagina usata"}]`);
    const a = [].concat(w.v).filter(e => e && typeof e.n === 'string' && e.what && w.ok(e.u)).slice(0, 14).map(e => Object.fromEntries([...EVF.map(([k]) => [k, String(e[k] || '').slice(0, 500) || null]), ['u', e.u]])); if (EF !== w0) return; if (a.length < 3) throw new Error('ho trovato troppo poco di verificabile');
    gp = a; dlgSet('Scenari aggiornati', `${a.length} proposti da Claude: leggili, poi decidi`, `<div class="qf"><button class="btn" id="g-ok">Usa questi</button><button class="btn ghost" data-x>Lascia i miei</button></div>${a.map(e => `<div class="ev" style="padding:10px 0"><h3>${esc(e.n)}</h3><p class="sm mut">${esc(e.when || '')}</p><p class="sm">${esc(e.what)}</p><p class="sm mut">Favoriti: ${esc(e.up || '–')}. Penalizzati: ${esc(e.down || '–')}. <a style="color:inherit" href="${esc(e.u)}" target="_blank" rel="noopener">${esc(w.host(e.u))}</a></p></div>`).join('')}`);
  } catch (e) { if (EF === w0) say2('e-msg', 'Ricerca non riuscita: ' + why(e) + '.', 1); } gbusy = false;
}

/* pagina Guida: come si usa, controllo dell'app, titoli tolti, vecchio foglio */
function controlli() {
  if (!D.risk.share) D.risk = { ...D.risk, share: [] };
  const L = [], now = Date.now(), K = D.mkt, g = (n, ok, t) => L.push([n, ok, t]), eta = K ? (now - Date.parse(K.at)) / 6e4 : 1e9, act = D.stocks.filter(s => s.tk);
  g('Prezzi', eta < 20, K ? 'letti ' + when(K.at) : 'mai letti da Google'); const np = act.filter(s => !s.p); g('Titoli con prezzo', np.length <= 1, `${act.length - np.length} su ${act.length}${np.length ? ', manca ' + np.slice(0, 3).map(s => s.n).join(', ') : ''}`);
  const nh = act.filter(s => s.p && !D.hist[s.n]); g('Titoli con storico', xok && !nh.length, xok ? `${act.filter(s => D.hist[s.n]).length} su ${act.length}${nh.length ? ', in arrivo ' + nh.slice(0, 3).map(s => s.n).join(', ') : ''}` : 'in caricamento');
  if (K) { const r = last(K.m.spy), old = act.filter(s => D.hist[s.n] && Date.parse(r) - Date.parse(last(D.hist[s.n])) > 6 * 864e5); g('Storico aggiornato', !old.length, 'ultima chiusura di Wall Street: ' + dmy(r) + (old.length ? ', indietro ' + old.slice(0, 3).map(s => s.n).join(', ') : '')); }
  const o = own(), v = o.reduce((t, s) => t + (s.val || 0), 0), z = o.reduce((t, s) => t + (s.q || 0) * (s.pe || 0), 0); g('Valore del portafoglio', Math.abs(v - z) < .01 && o.every(s => s.q > 0 && s.pe), `${eur(v, 2)}, ricalcolato da ${o.length} titoli`);
  g('Rischio', !!D.calc && D.risk.share.length === o.length, D.calc ? `calcolato su ${D.risk.share.length} titoli su ${o.length}` : 'non ancora calcolato'); const w = D.risk.share.reduce((t, x) => t + (x[2] || 0), 0), q = D.risk.share.reduce((t, x) => t + (x[3] || 0), 0); if (D.calc) g('Pesi e quote del rischio', Math.abs(w - 1) < 1e-6 && Math.abs(q - 1) < 1e-6, 'la somma fa 100%');
  g('Archivio delle tue scelte', !!ndb, ndb ? 'collegato, uguale su tutti i dispositivi' : 'non collegato: le modifiche restano solo qui'); return L;
}
function guida() {
  const G = D.gone || [], T = [['Aggiungere un titolo', 'Pagina Titoli, pulsante «Aggiungi titolo». Basta il nome.'], ['Modificare un titolo', 'Tocca il nome, poi «Modifica dati»: settore, target, consenso, geopolitica, note.'], ['Togliere un titolo', 'Dalla stessa scheda, «Togli dall’elenco». Lo rimetti qui sotto.'], ['Portafoglio e seguiti', 'Tocca ○ o ☆ accanto al nome. Per il portafoglio scrivi quante quote hai e, se vuoi, il prezzo medio.'], ['Calendario', 'Trimestrali, dividendi e chiusure sono già inseriti. Tocca un giorno per i dettagli, oppure Aggiungi evento per scrivere i tuoi.'], ['Rotazione settori', 'In Rotazione, accanto a Obbligazioni: mostra verso quali settori si spostano i soldi negli USA, in Europa e nella tua lista, con chi c’è in ogni settore, un voto e il confronto con il tuo portafoglio.'], ['Big movers', 'In Titoli: i titoli che nell’ultima seduta si sono mossi molto più del solito, evidenziati in verde o rosso anche nella tabella completa. Il tasto «Perché si è mosso?» fa cercare a Claude le notizie di quel giorno.'], ['Istituzioni', 'Cerca nei volumi le giornate compatibili con un grande investitore: ingressi, uscite, prezzo medio stimato e quote dichiarate dai fondi. Scegli i parametri e giudica le impronte: l’app corregge i pesi.'], ['Quando comprare o vendere', 'In fondo a Simulazioni: scegli un titolo e la data d’acquisto. Trovi chi prevale negli scambi, i motivi per comprare o vendere, quanto spesso in passato è arrivata una correzione nei casi simili e i prezzi da tenere d’occhio.'], ['Fair value e target price', 'In Analisi, sottopagina «Quanto vale»: quanto vale ogni azione secondo i suoi conti, un target a 12 mesi calcolato dall’app, tre scenari e le ipotesi da cambiare a mano. Sotto trovi le stime degli analisti, prima e dopo.'], ['Sole e luna accanto al nome', 'Alba: prima dell’apertura. Sole: Borsa aperta. Tramonto: scambi dopo la chiusura. Luna: Borsa chiusa. Passa il mouse sull’icona, o apri la scheda del titolo, per vedere quando cambia.'], ['Obbligazioni', 'In Rotazione, prima sottopagina. Mostra i rendimenti americani ed europei e un indice da −100 a +100: sopra lo zero i soldi vanno verso le azioni, sotto verso le obbligazioni.'], ['I conti e gli incroci', 'In Stato economico trovi circa 30 dati di bilancio per ogni azione, il confronto con il settore e i dati incrociati a due a due. In fondo c’è la tabella di tutti i titoli.'], ['Le due facce', 'In Analisi il trend e i conti sono separati. Se il prezzo scende ma l’azienda è solida l’app scrive «Possibile sconto», con i motivi a favore e contro.'], ['RSI, MACD, Volumi e Squeeze', 'In Analisi tecnica ogni indicatore ha la sua sottopagina, con il grafico e cosa è successo dopo ogni segnale.'], ['Provare un futuro', 'Pagina Simulazioni: cambi orizzonte, crescita, crolli e pesi, e confronti i risultati. Puoi salvarle con un nome e mostrarne una nel Cruscotto.'], ['Registro operazioni', 'In Rendimento, «Operazioni»: acquisti, vendite, dividendi, versamenti e bolli, scritti a mano o presi dal file della banca. Il file di Trade Republic si riconosce da solo e si può reimportare senza doppioni. Quantità e prezzo medio si aggiornano da soli.'], ['Quanto ho guadagnato', 'In Rendimento, «Guadagno»: guadagno diviso tra prezzo, cambio, dividendi e commissioni, e confronto con S&P 500 e indice mondiale.'], ['Tasse', 'In Rendimento: stima delle imposte, perdite da recuperare con la scadenza e netto se vendessi oggi.'], ['Diario', 'In Rendimento: scrivi perché compri o vendi e quando rileggere la decisione.'], ['Concentrazione e crisi', 'In Rischio: quanto pesano titoli, settori e valute rispetto alle tue soglie, e quanto perderesti se tornassero le crisi del passato.'], ['Quantità e prezzi medi', 'Cruscotto, pulsante sopra la tabella del portafoglio: li scrivi tutti insieme.'], ['Valore atteso', 'Pagina Analisi: scegli l’orizzonte e scrivi prezzo e probabilità dei tre casi. Si salva da solo, per ogni titolo e orizzonte. Il totale del portafoglio è nel Cruscotto.'], ['Premarket e postmarket', 'Pagina Analisi, sotto il prezzo, per i titoli quotati negli Stati Uniti. Ora italiana: di solito 10:00–15:30 e 22:00–2:00.'], ['Farsi fare un’analisi', 'Pagina Analisi o scheda del titolo: «Analisi di Claude». Si apre a destra, resta salvata e puoi fare domande.'], ['Aggiornare i target', 'In Analisi, «Quanto vale», in fondo: scegli quali titoli e premi «Cerca».'], ['Scenari di geopolitica', 'Pagina Geopolitica: tocca una riga per cambiarla, oppure «Aggiungi» o «Aggiorna dal web».'], ['Prezzi e rischio', 'Si aggiornano da soli ogni 5 minuti mentre l’app è aperta. «Aggiorna» lo fa subito e rilegge anche lo storico.']];
  const V = [['Valore atteso', 'La media dei risultati possibili, ognuno pesato per la sua probabilità.'], ['Probabilità degli scenari', 'Calcolate da oscillazione, medie passate, trend e volumi del titolo. Sono stime, non certezze.'], ['VaR 95%', 'La perdita che non dovresti superare in 19 giorni su 20.'], ['Beta', 'Quanto ti muovi rispetto alla Borsa americana: 2 vuol dire il doppio.'], ['Indice di stress', 'Riassume sei segnali di mercato. Sopra zero le condizioni peggiorano, sotto zero migliorano.'], ['Potenziale', 'Distanza tra il prezzo di adesso e il target medio degli analisti.'], ['Consenso', 'Il giudizio medio degli analisti, da Strong Buy a Strong Sell.'], ['Vento geopolitico', 'Se la situazione internazionale aiuta il titolo (a favore) o lo frena (contro).'], ['P/E', 'Quante volte paghi gli utili di un anno.'], ['Dimensione', 'Mega oltre 200 miliardi di dollari, Large oltre 10, Mid oltre 2, Small oltre 0,3.']], r2 = (id, h, a) => tbl(id, [[h[0], r => esc(r[0]), null], [h[1], r => `<span style="white-space:normal;display:block;min-width:200px;max-width:90ch">${esc(r[1])}</span>`, null]], a, { name: h[0] });
  $('p-legenda').innerHTML = (sWeb ? '' : `<div><div class="head"><h2>App web sul telefono</h2><button class="btn ghost" id="ck">Mostra le chiavi</button></div><p class="sm mut">Le modifiche passano tra questa app e quella sul telefono già cifrate: Google le trasporta ma non le può leggere.</p></div>`) + `<div>${h2('Controllo dell’app', 'verifica fatta adesso')}${tbl('chk', [['Cosa', r => esc(r[0]), null], ['Esito', r => r[1] ? '<span class="up">✓ a posto</span>' : '<span class="dn">! da guardare</span>', null], ['Dettaglio', r => `<span style="white-space:normal;display:block;min-width:150px">${esc(r[2])}</span>`, null]], controlli(), { name: 'Controllo' })}</div>
  <div>${h2('Come si fa', 'tutto da qui, senza toccare i fogli')}${r2('gu', ['Per', 'Come'], T)}</div>
  ${G.length ? `<div>${h2('Titoli tolti', String(G.length))}${tbl('gn', [['Nome', r => esc(r.n), r => r.n], ['Settore', r => esc(r.sec), r => r.sec], ['', r => `<button class="btn ghost" data-back="${esc(r.n)}">Rimetti</button>`, null]], G, { name: 'Titoli tolti' })}</div>` : ''}
  <div>${h2('Parole usate')}${r2('gv', ['Parola', 'Significato'], V)}</div>
  <div>${h2('I fogli Google')}<p class="sm" style="max-width:80ch">L’app usa sei fogli di supporto nel tuo Drive («Storico grafici app Mercati», 2, 3 e 4, «Rischio in tempo quasi reale app Mercati» e «Pre e post market app Mercati»). Si calcolano da soli: non aprirli e non cancellarli. Il vecchio Portafoglio_Mercati non viene più letto.</p><button class="btn ghost" id="imp" style="margin-top:12px">Rileggi una volta il vecchio foglio Excel</button><p class="xs mut" style="margin-top:8px">Serve solo se lo hai modificato lì. Le modifiche fatte nell’app restano valide.</p></div>`;
}
function gestClick(b, x) {
  const m = { 'e-add': () => addOpen(st.q), 'e-find': addFind, 'e-save': edSave, 'e-web': edWeb, 'e-del': () => edDel(b), 'e-orig': edOrig, 'ev-save': () => evSave(), 'ev-del': () => evSave(true), 'ev-add': () => evOpen(-1), 'g-web': geoWeb, 'g-ok': () => { const a = gp.map(({ u, ...e }) => e); $('dlg').close(); geoSet({ note: `Scenari aggiornati con Claude il ${dmy(today())}. Giudizi qualitativi, non dati di mercato.`, top: D.geo.top, events: a }); }, 't-run': tgtRun, 't-stop': () => { tstop = true; tbusy = 'Finisco questo gruppo e mi fermo…'; tshow(); }, 't-undo': tgtUndo, imp: () => importa() }[b.id];
  if (m) { m(); return true; } if (x.ed) { edOpen(x.ed); return true; } if (x.back) { edBack(x.back); return true; } if ('ev' in x) { evOpen(+x.ev); return true; } return false;
}
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'e-q') { e.preventDefault(); addFind(); } });
document.addEventListener('change', e => { if (e.target.id === 'tsc') { st.tsc = e.target.value; tshow(); } });

/* ---------- premarket e postmarket del titolo scelto (solo Borse americane), letti da un foglio di supporto ---------- */
const EXID = '1DrPSvR4R0pAUVvw9c5WyENYhb2xyZFzbd6QcHLQ4u84', EXR = "'Pre e post'!", EX = {}; let exBusy = false, exT = null;
const exSym = s => { const k = (s && s.tk || '').toUpperCase(), m = /^(?:NASDAQ|NYSE|NYSEARCA|NYSEAMERICAN):([A-Z][A-Z.]{0,6})$/.exec(k); return m && !PROXY[k] ? m[1] : null; };
// ora di New York: giorno, minuti e quale fase della giornata è in corso
function exNow() { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short' }).formatToParts(new Date()).map(x => [x.type, x.value])), m = p.hour * 60 + +p.minute, w = !/Sat|Sun/.test(p.weekday); return { d: `${p.year}-${p.month}-${p.day}`, m, f: !w ? '' : m >= 240 && m < 570 ? 'pre' : m >= 570 && m < 960 ? 'reg' : m >= 960 && m < 1200 ? 'post' : '' }; }
const EXM = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], exN = t => +String(t).replace(/,/g, '').replace(/\.$/, ''), exDate = t => { const m = /([A-Z][a-z]{2})[a-z]* (\d{1,2})(?:, (\d{4}))?/.exec(t || ''), k = m ? EXM.indexOf(m[1]) : -1; return k < 0 ? null : `${m[3] || exNow().d.slice(0, 4)}-${String(k + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`; };
// ricava prezzo, chiusura di riferimento e giorno; scarta ciò che non torna con i prezzi dell'app
function exRead(txt, kind, s, sym) {
  const t = String(txt || '').replace(/\|/g, ' ').replace(/\s+/g, ' '), N = exNow(); if (!new RegExp('(^|[^A-Z])' + sym.replace('.', '\\.') + '([^A-Z]|$)').test(t)) return null; let p, c, d, m;
  if (m = /(is trading|last traded) at \$([\d,.]+) (in premarket|after hours)(?: on ([A-Z][a-z]{2} \d{1,2}, \d{4}))?,.{0,70}?close of \$([\d,.]+)/.exec(t)) { if ((m[3] === 'in premarket') !== (kind === 'pre')) return null; p = exN(m[2]); c = exN(m[5]); d = exDate(m[4]) || N.d; }
  else if (kind === 'pre' && (m = /As of [\d:]+ [AP]M E[SD]T on ([A-Z][a-z]+ \d{1,2}) ?,.{0,90}?is trading at \$ ?([\d,.]+) in the pre-market.{0,140}?close of \$ ?([\d,.]+)/.exec(t))) { p = exN(m[2]); c = exN(m[3]); d = exDate(m[1]); }
  if (!(p > 0 && c > 0) || !d || d > N.d || Date.parse(N.d) - Date.parse(d) > 5 * 864e5 || kind === 'pre' && d === N.d && N.m < 240) return null;
  const g = p / c - 1, h = D.hist[s.n], rif = [s.p, ...(h ? h.c.slice(-4) : [])]; if (!rif.some(x => x > 0 && Math.abs(c / x - 1) < .01)) return null;
  if (Math.abs(g) > (/traded between/.test(t.slice(0, 700)) ? .6 : .15)) return null; return { p, c, g, d };
}
const exOld = e => !e || Date.now() - e.at > (e.err ? 6e4 : exNow().f === 'pre' || exNow().f === 'post' ? 5 * 6e4 : 30 * 6e4);
function exAsk() { clearTimeout(exT); exT = setTimeout(exGo, 700); }
async function exGo() {
  const s = D && byN(st.an), sym = exSym(s); if (!sym || !on('analisi') || document.hidden || exBusy || !exOld(EX[sym])) return; exBusy = true; exDraw();
  try {
    const mcp = await limit(use, 20000).catch(() => null); if (!mcp) throw new Error('Google non è disponibile qui'); const id = Math.floor(Date.now() / 1000);
    await limit(mcp.callTool(GS, 'update_values', { spreadsheetId: EXID, range: EXR + 'B4:B5', values: [[sym.toLowerCase()], [id]] }), 20000); let r = null;
    for (let i = 0; i < 10; i++) {
      await wait(i ? 1500 : 1200); if (exSym(byN(st.an)) !== sym) { exBusy = false; return exAsk(); } const R = rowsOf(await limit(mcp.callTool(GS, 'get_values', { spreadsheetId: EXID, range: EXR + 'B4:B9' }), 20000)) || [], v = k => String(R[k] && R[k][0] || ''); if (v(0).toUpperCase() !== sym || v(1).replace(/\D/g, '') !== String(id)) continue;
      const fine = x => x && !/^(Loading|Caricamento)/i.test(x) && (x[0] !== '#' || i > 3); r = { pre: exRead(v(3), 'pre', s, sym) || (fine(v(3)) ? exRead(v(5), 'pre', s, sym) : null), post: exRead(v(4), 'post', s, sym), ko: v(3)[0] === '#' && v(4)[0] === '#' }; if (fine(v(3)) && fine(v(4))) break;
    }
    if (!r) throw new Error('il foglio non risponde'); if (r.ko && !r.pre) throw new Error('la pagina delle quotazioni non risponde'); EX[sym] = { at: Date.now(), pre: r.pre, post: r.post };
  } catch (e) { EX[sym] = { ...(EX[sym] || {}), at: Date.now(), err: why(e) }; }
  exBusy = false; exDraw(); const q = byN(st.an); if (exSym(q) && exSym(q) !== sym) exAsk();
}
function exDraw() {
  const e = $('expr'); if (!e) return; const s = byN(st.an), sym = exSym(s), v = sym && EX[sym]; if (!sym) { e.innerHTML = ''; return; }
  const N = exNow(), R = v ? [['pre', 'Premarket'], ['post', 'Postmarket']].filter(x => v[x[0]]).map(x => ({ k: x[0], l: x[1], ...v[x[0]] })).sort((a, b) => a.d === b.d ? (a.k === 'post' ? -1 : 1) : a.d < b.d ? 1 : -1) : [];
  e.innerHTML = R.map(x => { const ora = x.k === N.f && x.d === N.d; return `<div><span class="mut">${x.l} ${ora ? 'adesso' : x.d === N.d ? 'di oggi' : 'del ' + dm(x.d)}</span><b>${price(x.p, s.cur)}</b><span>${chg(x.g, 2)}</span></div>`; }).join('') + (R.length ? `<p class="xs mut">Rispetto alla chiusura della seduta normale. Pochi scambi: può cambiare molto all’apertura.${v.at ? ' Letto alle ' + new Date(v.at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) + '.' : ''}</p>` : `<p class="xs mut" role="status">${exBusy || !v && window.claude ? 'Leggo premarket e postmarket…' : v && !v.err ? 'Nessuno scambio recente fuori orario.' : 'Premarket e postmarket non disponibili adesso.'}</p>`);
}
setInterval(() => { if (D && on('analisi')) exGo(); }, 3e4); document.addEventListener('visibilitychange', () => { if (!document.hidden) exAsk(); });

/* ---------- valore atteso: tre scenari, con orizzonte, prezzi e probabilità modificabili ---------- */
// EVS: { chiave: { g, k, b, pg, pb, at } } prezzi buono, normale e cattivo, probabilità in punti; g null = valori di partenza.
// La chiave è il titolo per l'orizzonte di un anno, «titolo|mesi» per gli altri: ogni orizzonte ha i suoi scenari
let EVS = {}; try { EVS = JSON.parse(localStorage.getItem('pm-ev')) || {}; } catch { }
const EVM = [[1, '1 mese'], [3, '3 mesi'], [6, '6 mesi'], [12, '1 anno'], [24, '2 anni'], [36, '3 anni'], [60, '5 anni']]; let evM = 12; try { const m = +localStorage.getItem('pm-evm'); if (Number.isInteger(m) && m >= 1 && m <= 120) evM = m; } catch { }
const EVY = [[1, '1 anno'], [2, '2 anni'], [5, '5 anni'], [10, '10 anni']]; let evY = 2; try { const v = +localStorage.getItem('pm-evy'); if (EVY.some(x => x[0] === v)) evY = v; } catch { }
const evYL = () => evY === 1 ? 'dell’ultimo anno' : `degli ultimi ${evY} anni`;
function evPer(y) { evY = y; try { localStorage.setItem('pm-evy', y); } catch { } const e = $('evb'); if (e && page !== 'cruscotto') { const o = e.querySelector('#ev-why details')?.open; e.innerHTML = evBox(byN(st.an)); if (o && e.querySelector('#ev-why details')) e.querySelector('#ev-why details').open = true; } evpDraw(); }
const evK = n => evM === 12 ? n : n + '|' + evM, evL = (m = evM) => m % 12 ? m === 1 ? 'un mese' : m + ' mesi' : m === 12 ? 'un anno' : m / 12 + ' anni';
function evHor(m) { evM = m; try { localStorage.setItem('pm-evm', m); } catch { } const e = $('evb'); if (e && page !== 'cruscotto') e.innerHTML = evBox(byN(st.an)); evpDraw(); }
function cleanEv(x) {
  if (!x || typeof x !== 'object' || typeof x.at !== 'string') return null; if (x.g == null) return { g: null, at: x.at };
  const n = (v, a, z) => typeof v === 'number' && isFinite(v) && v >= a && v <= z, r = { g: x.g, k: x.k, b: x.b, pg: x.pg, pb: x.pb, at: x.at };
  return n(r.g, 0, 1e9) && n(r.k, 0, 1e9) && n(r.b, 0, 1e9) && r.b <= r.k && r.k <= r.g && n(r.pg, 0, 100) && n(r.pb, 0, 100) && r.pg + r.pb <= 100 ? r : null;
}
const evLocal = () => { try { localStorage.setItem('pm-ev', JSON.stringify(EVS)); } catch { } };
const evPut = n => { if (ndb) ndb.collection('attesi').doc(selId(n)).set({ n, ...EVS[n] }).catch(noSync); };
function evSet(n, v) { EVS[n] = { ...v, at: new Date().toISOString() }; evLocal(); evPut(n); say('ev'); }
function evMerge(a) { let c = 0; for (const x of a) { const v = cleanEv(x); if (!v || typeof x.n !== 'string') continue; const o = cleanEv(EVS[x.n]); if (!o || o.at < v.at) { EVS[x.n] = v; if (x.n === evK(st.an)) c = 1; } } evLocal(); const e = $('evb'); if (c && e && D && !e.contains(document.activeElement)) e.innerHTML = evBox(byN(st.an)); evpDraw(); }
// scenari di partenza: dalle variazioni passate su periodi lunghi quanto l'orizzonte, applicate al prezzo di oggi.
// lungo.json: chiusure settimanali di dieci anni da Google Finance, w: { titolo: [prima settimana, chiusura, …] }; le settimane nuove vengono dallo storico giornaliero
let LUN = null; fetch('lungo.json').then(r => r.json()).then(v => { LUN = v.w; if (!D) return; dueShow(); if (page === 'simula') return simula(); const e = $('evb'); if (e && on('analisi') && !e.contains(document.activeElement)) e.innerHTML = evBox(byN(st.an)); evpDraw(); }).catch(() => { });
const evR = x => +x.toFixed(x >= 1e4 ? 0 : x >= 1 ? 2 : 4), evWk = d => Math.floor((Date.parse(d) / 864e5 + 25570) / 7), evQ = (a, p) => { const i = p * (a.length - 1), k = Math.floor(i); return a[k] + (a[Math.min(k + 1, a.length - 1)] - a[k]) * (i - k); };
const evMed = a => a.reduce((x, y) => x + y, 0) / a.length;
function evSett(s) { // chiusure settimanali
  const h = s && D.hist[s.n], L = LUN && LUN[s.n]; let w = L ? L.slice(1) : [], k = L ? L[0] + w.length - 1 : -1; if (!h) return w; const m = new Map(h.d.map((d, i) => [evWk(d), h.c[i]]));
  if (L) { const c = m.get(k - 1), o = w[w.length - 2]; if (c && o && Math.abs(c / o - 1) > .15) w = w.map(x => x * c / o); } // frazionamento avvenuto dopo il file
  for (const [q, c] of m) if (q > k) w.push(c); else if (q === k) w[w.length - 1] = c; return w;
}
// ampiezza: quanto si allontana dal suo andamento medio nel 10% dei casi migliori e peggiori
function evVar(s, m = evM) {
  if (!s || !s.p) return null; const w = evSett(s).slice(-Math.round(evY * 52.18) - 1), W = Math.max(1, Math.round(m * 52.18 / 12)), l = w.map(Math.log);
  if (l.length >= 52) { const w0 = Math.min(W, Math.floor(l.length / 8)), x = l.slice(w0).map((v, i) => v - l[i]), u = evMed(x), q = Math.sqrt(W / w0), y = x.map(v => (v - u) * q).sort((p, r) => p - r); return { su: evQ(y, .9), giu: evQ(y, .1), sd: Math.sqrt(evMed(y.map(v => v * v))), n: Math.floor(l.length / w0), anni: Math.round(l.length / 52.18), cor: w0 < W, med: w0 === W ? evMed(x.map(Math.exp)) - 1 : null, alto: w0 === W ? Math.exp(Math.max(...x)) - 1 : null, bas: w0 === W ? Math.exp(Math.min(...x)) - 1 : null }; }
  const q = evSig(s); if (!q) return null; const sd = q.vol * Math.sqrt(m / 12); return { su: 1.2816 * sd, giu: -1.2816 * sd, sd, corto: true };
}
// probabilità: il logaritmo del prezzo finale segue una normale con la volatilità del titolo; ogni caso prende la parte di risultati più vicina al suo prezzo.
// Trend confermato dai volumi sposta il centro al massimo di 0,1 deviazioni: di più, nella prova su dieci anni, non migliorava
const EV_R = .07, EV_W = .1, Nor = z => { const t = 1 / (1 + .2316419 * Math.abs(z)), p = Math.exp(-z * z / 2) * .3989422804 * t * (.31938153 + t * (-.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return z > 0 ? 1 - p : p; };
function evSig(s) {
  const h = s && D.hist[s.n]; if (!h || h.c.length < 60 || !s.p) return null; const Y = /^CURRENCY/.test(s.tk || '') ? 365 : 252, c = h.c.slice(-Y - 1), N = c.length, r = c.slice(1).map((x, i) => Math.log(x / c[i])), sd = Math.sqrt(cov(r, r)), cl2 = x => Math.max(-2, Math.min(2, x)); if (!(sd > 0)) return null;
  const n2 = Math.min(200, N), m2 = c.slice(-n2).reduce((x, y) => x + y, 0) / n2, dist = c[N - 1] / m2 - 1, mom = N > 80 ? c[N - 22] / c[0] - 1 : null, T = (cl2(Math.log(1 + dist) / (sd * Math.sqrt(n2 / 2))) + (mom == null ? 0 : cl2(Math.log(1 + mom) / (sd * Math.sqrt(N - 22))))) / 4;
  let Q = null; if (h.v) { const k = h.c.length; let su = 0, tot = 0; for (let j = 0; j < 13; j++) { const e = k - 1 - j * 5, b = e - 5; if (b < 0) break; let v = 0; for (let i = b + 1; i <= e; i++) v += h.v[i] || 0; su += Math.sign(h.c[e] - h.c[b]) * v; tot += v; } if (tot > 0) Q = Math.max(-1, Math.min(1, 2 * su / tot)); }
  const ok = Q != null && Math.abs(T) > .02 && Math.sign(Q) === Math.sign(T); return { vol: sd * Math.sqrt(Y), dist, n2, mom, T, Q, ok, S: ok ? T * (.5 + Math.abs(Q) / 2) : T * .5 };
}
function evProb(s, g, k, b, nude) {
  const q = evSig(s); if (!q) return null; const y = evM / 12, sd = q.vol * Math.sqrt(y), mu = Math.log(1 + EV_R) * y - sd * sd / 2 + (nude ? 0 : EV_W * q.S * sd * Math.min(1, 1 / y)), F = x => x > 0 ? Nor((Math.log(x / s.p) - mu) / sd) : 0;
  let pb = F((k + b) / 2), pg = 1 - F((g + k) / 2); const M = Math.exp(mu + sd * sd / 2) - 1, E = (pg * g + (1 - pg - pb) * k + pb * b) / s.p - 1, d = g > b ? Math.max(-pg, Math.min(pb, (M - E) * s.p / (g - b))) : 0; pg += d; pb -= d; // la media dei tre casi torna con la crescita ipotizzata
  pb = Math.round(100 * pb); pg = Math.min(100 - pb, Math.round(100 * pg)); return { pg, pb, sd, q, su: 1 - F(s.p), t1: (g + k) / 2, t2: (k + b) / 2 };
}
function evDef(s) {
  const v = evVar(s); if (!v) return null; const y = evM / 12, K = (1 + EV_R) ** y, me = Math.log(1 + EV_R) * y - v.sd * v.sd / 2, k = evR(s.p * K), g = Math.max(k, evR(s.p * Math.exp(me + v.su))), b = Math.min(k, evR(s.p * Math.exp(me + v.giu))), p = evProb(s, g, k, b);
  return { g, k, b, pg: p ? p.pg : 25, pb: p ? p.pb : 25, v, p };
}
function evWhy(s, v) {
  const p = evProb(s, v.g, v.k, v.b), n = evProb(s, v.g, v.k, v.b, 1), z = evVar(s); if (!p || !z) return ''; const q = p.q, F = x => pct(x, 0), nn = 100 - p.pg - p.pb, dg = p.pg - n.pg, x = evCalc(v, s.p), L = evL(), T = [[1, 'g', v.pg, 0], [1, 'k', x.pn, 1], [1, 'b', v.pb, 2]], nm = ['buono', 'normale', 'cattivo'];
  return `<details data-k="evw"><summary>Spiegamelo passo passo</summary><ol class="evw">
  <li><b>Guardo il passato.</b> ${z.corto ? 'Questo titolo ha meno di un anno di prezzi: stimo i casi da quanto oscilla ogni giorno.' : `Prendo i prezzi ${z.anni < evY ? `disponibili (${z.anni === 1 ? 'circa un anno' : z.anni + ' anni'})` : evYL()} da Google Finance e guardo com’è andata in ${z.cor ? 'tanti periodi più corti, poi allungo il risultato, perché di periodi così lunghi ce ne sono troppo pochi' : `tutti i periodi di ${L === 'un mese' ? 'un mese' : L}: in media ${F(z.med)}, il migliore ${F(z.alto)}, il peggiore ${F(z.bas)}`}.`}</li>
  <li><b>Scelgo i tre casi.</b> ${v.mine ? 'Qui i prezzi li hai scritti tu.' : `Buono e cattivo sono i risultati che il titolo supera, in meglio o in peggio, circa una volta su dieci. Il normale è una crescita del 7% all’anno, uguale per tutti: è una mia ipotesi. Non uso la crescita passata del titolo, perché non è detto che si ripeta.`}</li>
  <li><b>Li applico al prezzo di oggi</b>, ${price(s.p, s.cur)}: buono ${price(v.g, s.cur)} (${F(x.r[0])}), normale ${price(v.k, s.cur)} (${F(x.r[1])}), cattivo ${price(v.b, s.cur)} (${F(x.r[2])}).</li>
  <li><b>Do una probabilità a ogni caso.</b> La formula usa quanto oscilla il titolo (${pct(q.vol, 0, false)} l’anno), il prezzo rispetto alla media ${q.n2 === 200 ? 'a 200 giorni' : `degli ultimi ${q.n2} giorni`} (${F(q.dist)})${q.mom == null ? '' : `, il trend dell’ultimo anno senza l’ultimo mese (${F(q.mom)})`} e i volumi (${q.Q == null ? 'non disponibili' : q.ok ? 'confermano il trend' : 'non confermano il trend'}). Dà <b>${p.pg}% al buono, ${nn}% al normale, ${p.pb}% al cattivo</b>. Medie, trend e volumi ${dg ? `hanno spostato il buono di ${dg > 0 ? '+' : ''}${dg} punti` : 'hanno spostato meno di un punto'}.</li>
  <li><b>Moltiplico e sommo.</b> ${x.r.map((r, i) => `${pct(r)} × ${nf(x.q[i] * 100, 0, { maximumFractionDigits: 1 })}% = ${pct(x.c[i])}`).join('; ')}. Totale: <b>${pct(x.ev)}</b>, il valore atteso.</li></ol>
  <p style="max-width:80ch"><b>Come leggerlo:</b> è la media di tanti futuri possibili, non quello che succederà. La probabilità di trovarsi sopra il prezzo di oggi tra ${L} è circa <b>${pct(p.su, 0, false)}</b>.</p>
  <p class="xs mut" style="max-width:90ch;margin-top:8px">${v.mine ? '' : 'Con i valori di partenza il valore atteso è sempre vicino al 7% l’anno, perché quella è l’ipotesi: diventa interessante quando scrivi i tuoi scenari. Più utile, da subito, è la distanza tra buono e cattivo: dice quanto è rischioso il titolo. '}Provate su dieci anni di prezzi dei tuoi titoli, queste probabilità descrivono i risultati veri solo un po’ meglio di un semplice 25, 50 e 25. Non vedono notizie, conti o crisi improvvise.</p></details>`;
}
const evGet = s => { const m = cleanEv(EVS[evK(s.n)]); return m && m.g != null ? { ...m, mine: true } : evDef(s); };
function evCalc(v, p) {
  const pn = 100 - v.pg - v.pb, r = [v.g, v.k, v.b].map(x => x / p - 1), q = [v.pg, pn, v.pb].map(x => x / 100), c = r.map((x, i) => x * q[i]), ev = c[0] + c[1] + c[2];
  const at = d => { const m = d > 0 ? Math.min(d, v.pb) : -Math.min(-d, v.pg); return { m, ev: ev + m / 100 * (r[0] - r[2]) }; };
  const pari = r[0] > r[2] ? -(q[1] * r[1] + (1 - q[1]) * r[2]) / (r[0] - r[2]) : null; // probabilità del caso buono che porta a zero, con quella del caso normale ferma
  return { r, q, c, ev, pn, pari, giu: at(-10), su: at(10), perde: q.reduce((a, x, i) => a + (r[i] < 0 ? x : 0), 0) };
}
function evOut(s, v) {
  const x = evCalc(v, s.p), N = ['Caso buono', 'Caso normale', 'Caso cattivo'], cash = s.own && s.val, base = cash ? s.val : 1000, se = y => nf(y, 0, { signDisplay: 'exceptZero' }) + ' €', lim = 1 - x.q[1], pr = x.pari;
  return `<div class="tiles">${tile('Valore atteso', chg(x.ev), `pari a ${price(evR(s.p * (1 + x.ev)), s.cur)} tra ${evL()}${evM >= 6 && evM !== 12 ? `, ${pct((1 + x.ev) ** (12 / evM) - 1)} all’anno` : ''}`)}${tile('In euro', `<span class="${cl(x.ev)}">${se(base * x.ev)}</span>`, cash ? `sui tuoi ${eur(s.val)}` : 'ogni 1.000 € investiti')}${tile('Per andare in pari', pr == null ? '–' : pr <= 0 ? 'sempre' : pr > lim + 1e-9 ? 'non basta' : pct(pr, 0, false), pr == null ? 'i casi hanno lo stesso prezzo' : pr <= 0 ? `anche con il caso buono allo 0%, se il normale resta al ${nf(x.pn, 0, { maximumFractionDigits: 1 })}%` : pr > lim + 1e-9 ? 'neanche togliendo il caso cattivo' : `probabilità minima del caso buono, ora ${nf(v.pg, 0, { maximumFractionDigits: 1 })}%`)}${tile('Se va male', chg(x.r[2]), `${se(base * x.r[2])} · probabilità ${nf(v.pb, 0, { maximumFractionDigits: 1 })}%`)}</div>
  <div class="two" style="margin-top:20px"><div><h3>Quanto pesa ogni caso</h3><p class="xs mut">risultato per probabilità: la somma è il valore atteso</p>${barre(x.c.map((c, i) => [N[i], c, chg(c)]))}</div>
  <div><h3>E se le probabilità fossero altre?</h3><p class="xs mut">valore atteso spostando fino a 10 punti tra caso buono e cattivo</p>${barre([[`${nf(-x.giu.m, 0, { maximumFractionDigits: 1 })} punti in più al cattivo`, x.giu.ev, chg(x.giu.ev)], ['Le probabilità di adesso', x.ev, chg(x.ev)], [`${nf(x.su.m, 0, { maximumFractionDigits: 1 })} punti in più al buono`, x.su.ev, chg(x.su.ev)]])}</div></div>`;
}
function evBox(s) {
  const T = `<div class="head"><h2>Valore atteso tra ${evL()}</h2><div class="evh">${seg('evm', EVM, evM)}<label class="sm mut">Mesi <input class="fld" id="ev-m" inputmode="numeric" maxlength="3" autocomplete="off" value="${evM}"></label></div></div>`, v = s && s.p ? evGet(s) : null; if (!v) return T + '<p class="sm mut">Manca il prezzo o lo storico di questo titolo.</p>'; const d = evDef(s);
  const F = (k, l, x) => `<label>${l}<input class="fld" inputmode="decimal" autocomplete="off" data-ev1="${k}" value="${inN(x)}"></label>`, R = (l, k, p, q) => `<div class="evr"><b>${l}</b>${F(k, `Prezzo ${esc(s.cur || '')} <span data-evp="${k}">${pct(v[k] / s.p - 1)}</span>`, v[k])}${p ? F(p, 'Probabilità %', v[p]) : `<label>Probabilità %<output class="fld evo" id="ev-pn">${inN(q)}</output></label>`}</div>`;
  return `${T}<p style="max-width:80ch;margin-bottom:14px">È la media dei tre casi, ognuno pesato per la sua probabilità. Cambia prezzi e probabilità: il risultato si aggiorna mentre scrivi. Ogni orizzonte ha i suoi scenari.</p>
  <div class="evy"><span class="sm mut">Misuro l’oscillazione sui prezzi ${evY === 1 ? 'dell’ultimo' : 'degli ultimi'}</span>${seg('evy', EVY, evY)}</div>
  <div class="evg">${R('Caso buono', 'g', 'pg')}${R('Caso normale', 'k', null, 100 - v.pg - v.pb)}${R('Caso cattivo', 'b', 'pb')}</div>
  <p class="sm" id="ev-say" role="status"></p><div id="ev-out">${evOut(s, v)}</div>
  <p class="xs mut" style="margin-top:12px;max-width:90ch">${v.mine ? `Scenari tuoi, scritti il ${when(v.at)}. <button data-evx style="text-decoration:underline;min-height:32px">Torna ai valori di partenza</button>` : `Valori di partenza: ${d.v.corto ? 'stimati da quanto oscilla il titolo, che ha meno di un anno di prezzi' : `ricavati da come si è mosso il titolo ${d.v.anni < evY ? `da quando ci sono i prezzi (${d.v.anni === 1 ? 'circa un anno' : d.v.anni + ' anni'})` : evY === 1 ? 'nell’ultimo anno' : `negli ultimi ${evY} anni`}, su periodi ${d.v.cor ? 'più corti allungati a' : 'di'} ${evL()}`}, e applicati al prezzo di oggi. Fonte: Google Finance.${evM > 24 ? ' <span style="color:var(--ink)">Oltre due anni l’incertezza è enorme: prendilo come un esercizio.</span>' : ''} Le probabilità vengono da una formula: puoi cambiarle.`}</p>
  <button class="btn ghost" id="ev-calc" style="margin:10px 0">Ricalcola le probabilità con questi prezzi</button>
  <div id="ev-why">${evWhy(s, v)}</div>
  <p class="xs mut" style="max-width:90ch">Il risultato vale quanto le probabilità che inserisci, e i casi buono e cattivo non sono limiti: circa una volta su dieci si va oltre, da una parte o dall’altra. Non conta dividendi, cambio, tasse e commissioni. Non è una previsione né un consiglio.</p>`;
}
function evRead() {
  const s = byN(st.an), v = {}, say1 = (t, k) => { $('ev-say').innerHTML = t ? `<span class="dn">${t}</span>` : ''; document.querySelectorAll('[data-ev1]').forEach(e => e.setAttribute('aria-invalid', !!t && k.includes(e.dataset.ev1))); $('ev-out').style.opacity = t ? .35 : 1; return null; };
  document.querySelectorAll('[data-ev1]').forEach(e => { const t = e.value.replace(/[\s%]/g, ''); v[e.dataset.ev1] = /^[\d.,]+$/.test(t) ? pnum(t) : NaN; }); const bad = Object.keys(v).filter(k => !(v[k] >= 0 && v[k] < 1e9));
  for (const k of ['g', 'k', 'b']) { const e = document.querySelector(`[data-evp=${k}]`); if (e) e.textContent = bad.includes(k) ? '' : pct(v[k] / s.p - 1); }
  const pn = 100 - v.pg - v.pb; $('ev-pn').textContent = pn >= 0 ? inN(+pn.toFixed(4)) : '–';
  if (bad.length) return say1('Scrivi un numero in ogni casella.', bad); if (pn < -1e-9) return say1('Le probabilità superano il 100%: abbassa quella del caso buono o del caso cattivo.', ['pg', 'pb']);
  if (v.b > v.k || v.k > v.g) return say1('I prezzi devono essere in ordine: buono il più alto, cattivo il più basso.', ['g', 'k', 'b']); say1(''); return { s, v };
}
document.addEventListener('input', e => { if (!e.target.dataset.ev1) return; const r = evRead(); if (r) $('ev-out').innerHTML = evOut(r.s, r.v); });
document.addEventListener('change', e => { if (e.target.id === 'ev-m') { const m = Math.round(+e.target.value.trim()); if (m >= 1 && m <= 120) evHor(m); else e.target.value = evM; return; } if (!e.target.dataset.ev1) return; const r = evRead(); if (r) evTell(r); });
const EPM = [['e', '€'], ['p', '%'], ['q', 'Probabilità']]; let epm = 'e'; try { const v = localStorage.getItem('pm-epm'); if (EPM.some(x => x[0] === v)) epm = v; } catch { }
// tutto il portafoglio: il valore atteso della somma è la somma dei valori attesi, qualunque sia il legame tra i titoli
function evPort() {
  const pin = simPin(); if (pin) return simBox(pin);
  const o = own().filter(s => s.val), r = o.map(s => { const v = s.p ? evGet(s) : null; return v && { s, m: !!v.mine, x: evCalc(v, s.p) }; }).filter(Boolean), T = `<div class="head"><h2>Valore atteso tra ${evL()}</h2>${seg('evm', EVM, evM)}</div>${SS.l.length ? `<div style="margin:-4px 0 10px">${simSel()}</div>` : ''}`; if (!r.length) return T + '<p class="sm mut">Metti almeno un titolo in portafoglio.</p>';
  const V = r.reduce((t, q) => t + q.s.val, 0), S = f => r.reduce((t, q) => t + q.s.val * f(q.x), 0), E = S(x => x.ev), B = S(x => x.r[0]), W = S(x => x.r[2]), mine = r.filter(q => q.m).length, n = r.length, f1 = q => epm === 'e' ? q.s.val * q.x.ev : epm === 'p' ? q.x.ev : q.x.q[0] - q.x.q[2], mx = Math.max(...r.map(q => Math.abs(f1(q))), 1e-6), P = i => r.reduce((t, q) => t + q.s.val * q.x.q[i], 0) / V;
  r.sort((p, q) => f1(q) - f1(p)); const t2 = (l, e, x) => epm === 'e' ? tile(l, eurS(e), pct(e / V) + x) : tile(l, pct(e / V), eurS(e) + x); const yr = evM >= 6 && evM !== 12 ? `, ${pct((1 + E / V) ** (12 / evM) - 1)} all’anno` : '';
  return `${T}<div class="tiles">${epm === 'q' ? tile('Caso buono', pct(P(0), 0, false), 'in media, secondo il peso') + tile('Caso normale', pct(P(1), 0, false), 'in media, secondo il peso') + tile('Caso cattivo', pct(P(2), 0, false), 'in media, secondo il peso') : t2('Valore atteso', E, yr) + t2('Tutti nel caso buono', B, '') + t2('Tutti nel caso cattivo', W, '')}</div>
  <div class="evl">${seg('epm', EPM, epm)}<p class="xs mut">${mine === n ? 'Tutti gli scenari sono tuoi.' : `${mine ? `Scenari tuoi: ${mine} su ${n}, ${epm === 'q' ? 'segnati con ●' : 'a colori'}. Gli altri${epm === 'q' ? '' : ', in grigio,'} usano` : 'Per ora non ci sono scenari tuoi: il risultato usa'} ${mine ? '' : 'solo '}le variazioni ${evYL()} e una crescita ipotizzata del 7% l’anno.`} Tocca un titolo per scrivere i suoi, o <button data-p="simula" style="text-decoration:underline">fai una simulazione</button>.${o.length > n || own().length > o.length ? ` ${own().length - n} senza dati sono esclusi.` : ''}</p></div>
  <div class="epg" style="--n:${Math.ceil(n / 2)}">${r.map(q => { const e = f1(q), t = `<button data-evgo="${esc(q.s.n)}" title="${q.m ? 'scenari tuoi' : 'valori di partenza'}"><span>${epm === 'q' && q.m ? '● ' : ''}${esc(q.s.n)}</span>`; if (epm === 'q') { const z = q.x.q.map(v => Math.round(v * 100)); return `${t}<span class="ep3" role="img" aria-label="buono ${z[0]}%, normale ${z[1]}%, cattivo ${z[2]}%">${z.map((v, i) => `<i style="width:${v}%;background:${['var(--up)', '#888b91', 'var(--dn)'][i]}"></i>`).join('')}</span><span class="r"><span class="up">${z[0]}</span> · ${z[1]} · <span class="dn">${z[2]}</span></span></button>`; }
    return `${t}<span class="div"><i style="${e >= 0 ? 'left:50%' : 'right:50%'};width:${Math.abs(e) / mx * 50}%;background:${q.m ? `var(--${e >= 0 ? 'up' : 'dn'})` : '#888b91'}"></i></span><span class="r ${q.m ? cl(e) : 'mut'}">${epm === 'e' ? eurS(e) : pct(e)}</span></button>`; }).join('')}</div>`;
}
const evpDraw = () => { const e = $('evp'); if (e && D && page === 'cruscotto') { e.innerHTML = evPort(); simDraw(); } };
function evGo(n) { st.an = n; if (page === 'analisi') analisi(); else nav('analisi'); setTimeout(() => { const e = $('evb'); if (e) { const d = e.closest('details'); if (d) d.open = true; e.scrollIntoView({ block: 'start' }); } }, 150); }
function evCalcP() { const r = evRead(); if (!r) return; const p = evProb(r.s, r.v.g, r.v.k, r.v.b); if (!p) return; document.querySelector('[data-ev1=pg]').value = p.pg; document.querySelector('[data-ev1=pb]').value = p.pb; const o = evRead(); $('ev-out').innerHTML = evOut(o.s, o.v); evTell(o); }
const evTell = r => { const o = evGet(r.s), w = $('ev-why'); if (w) { const op = w.querySelector('details')?.open; w.innerHTML = evWhy(r.s, r.v); if (op) w.querySelector('details').open = true; } if (['g', 'k', 'b', 'pg', 'pb'].every(k => o[k] === r.v[k])) return; evSet(evK(r.s.n), r.v); const p = $('evb').querySelector('#ev-out + p'); if (p) p.innerHTML = 'Scenari tuoi, salvati adesso. <button data-evx style="text-decoration:underline;min-height:32px">Torna ai valori di partenza</button>'; };
function evReset() { evSet(evK(st.an), { g: null }); $('evb').innerHTML = evBox(byN(st.an)); }

/* ---------- pagina Simulazioni: migliaia di futuri del portafoglio, ripescando settimane vere ---------- */
// ogni futuro è una fila di blocchi di 4 settimane consecutive presi a caso dal periodo scelto, uguali per tutti i titoli: così i legami tra titoli restano.
// La crescita media di ogni titolo viene tolta e sostituita con quella ipotizzata
const SIM_N = 3000, SIM0 = { m: 12, g: 7, y: 2, add: 0, who: '', pct: 30, from: '', cut: 50, to: '' };
const cleanSim = x => { if (!x || typeof x !== 'object') return null; const n = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : d, t = v => typeof v === 'string' ? v.slice(0, 80) : ''; return { m: Math.round(n(x.m, 1, 60, 12)), g: n(x.g, -30, 40, 7), y: [1, 2, 5, 10].includes(x.y) ? x.y : 2, add: n(x.add, 0, 1e5, 0), who: t(x.who), pct: n(x.pct, 0, 95, 30), from: t(x.from), cut: n(x.cut, 0, 100, 50), to: t(x.to) }; };
let SP = SIM0, SS = { at: '', l: [], pin: '' }; try { SP = cleanSim(JSON.parse(localStorage.getItem('pm-sim'))) || SIM0; } catch { }
const cleanSS = v => v && typeof v.at === 'string' && Array.isArray(v.l) ? { at: v.at, l: v.l.map(q => q && { n: String(q.n || '').slice(0, 60), p: cleanSim(q.p) }).filter(q => q && q.n && q.p).slice(0, 8), pin: typeof v.pin === 'string' ? v.pin.slice(0, 60) : '' } : null; try { SS = cleanSS(JSON.parse(localStorage.getItem('pm-sims'))) || SS; } catch { }
const simKeep = () => { try { localStorage.setItem('pm-sim', JSON.stringify(SP)); } catch { } }, simSync = (l, pin = SS.pin) => { SS = { at: new Date().toISOString(), l, pin: l.some(q => q.n === pin) ? pin : '' }; try { localStorage.setItem('pm-sims', JSON.stringify(SS)); } catch { } say('sim'); if (ndb) ndb.doc('simula/latest').set({ at: SS.at, json: JSON.stringify(SS) }).catch(noSync); };
function simMerge(j) { try { const v = cleanSS(JSON.parse(j)); if (v && v.at > SS.at) { SS = v; try { localStorage.setItem('pm-sims', JSON.stringify(SS)); } catch { } if (page === 'simula' && D) simTab(); evpDraw(); } } catch { } }
const simRnd = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const simWk = m => Math.max(1, Math.round(m * 52.18 / 12));
const simC = new Map();
function simRun(P) {
  const o = own().filter(s => s.val && s.p), key = JSON.stringify(P) + o.map(s => s.n + s.val.toFixed(2)).join() + !!LUN; if (simC.has(key)) return simC.get(key);
  const V0 = o.reduce((a, s) => a + s.val, 0), pos = new Map(o.map(s => [s.n, s.val])); let cash = 0; // prima lo spostamento, poi il colpo
  if (P.from && pos.has(P.from) && P.cut > 0) { const x = pos.get(P.from) * P.cut / 100; pos.set(P.from, pos.get(P.from) - x); if (P.to && P.to !== P.from && byN(P.to)) pos.set(P.to, (pos.get(P.to) || 0) + x); else cash += x; }
  let hit = 0; const A = []; for (const [n, v0] of pos) { let v = v0; const s = byN(n); if (!s || v <= 0) continue; if (P.who && P.pct && (P.who === '*' || s.sec === P.who || s.n === P.who)) { hit += v * P.pct / 100; v *= 1 - P.pct / 100; } A.push({ s, v }); }
  const T = Math.round(P.y * 52.18), H = simWk(P.m), up = (1 + P.g / 100) ** (1 / 52.18), miss = [], M = [];
  for (const q of A) { let l = evSett(q.s).slice(-T - 1); if (l.length < 27) { miss.push(q.s.n); continue; } const f = l.slice(1).map((c, i) => c / l[i]), a = evMed(f); M.push({ v: q.v, f: f.map(x => x / a * up), n: f.length }); }
  if (!M.length) return null; const kept = M.reduce((a, q) => a + q.v, 0); for (const q of A) if (miss.includes(q.s.n)) cash += q.v; // senza storico: resta fermo
  const R = simRnd(20261223), IX = new Uint16Array(SIM_N * H); for (let k = 0, z = 0; k < SIM_N; k++) { let a = 0, b = 4; for (let t = 0; t < H; t++) { if (b === 4) { a = Math.floor(R() * T); b = 0; } IX[z++] = (a + b++) % T; } }
  M.forEach((q, j) => { q.g = Float64Array.from({ length: T }, (_, i) => { let e = i - (T - q.n); if (e < 0) e = (i * 7 + j) % q.n; return q.f[e]; }); let u = 0; for (let k = 0, z = 0; k < SIM_N; k++) { let x = 1; for (let t = 0; t < H; t++) x *= q.g[IX[z++]]; u += x; } const c = up / (u / SIM_N) ** (1 / H); for (let i = 0; i < T; i++) q.g[i] *= c; }); // la media dei futuri torna esatta con la crescita scelta
  const step = Math.max(1, Math.round(H / 60)), cp = []; for (let t = step; t < H; t += step) cp.push(t); cp.push(H); const X = cp.map(() => new Float64Array(SIM_N)), fin = new Float64Array(SIM_N), low = new Float64Array(SIM_N), addW = P.add * 12 / 52.18, wt = M.map(q => q.v / kept);
  for (let k = 0; k < SIM_N; k++) {
    const v = M.map(q => q.v); let c = 0, mx = V0 - hit, dd = 0, paid = 0;
    for (let t = 1; t <= H; t++) {
      let tot = cash; const i = IX[k * H + t - 1];
      for (let j = 0; j < M.length; j++) { v[j] = (v[j] + (addW ? addW * wt[j] : 0)) * M[j].g[i]; tot += v[j]; }
      paid += addW; const net = tot - paid; if (net > mx) mx = net; else if (mx > 0 && net / mx - 1 < dd) dd = net / mx - 1; if (t === cp[c]) X[c++][k] = tot;
    }
    fin[k] = X[cp.length - 1][k] - paid - V0; low[k] = dd;
  }
  X.forEach(x => x.sort()); // per ogni tappa: fasce, futuro di mezzo, media e quota in guadagno; la tappa 0 è oggi, dopo l'eventuale crollo
  const s0 = V0 - hit, S = [{ t: 0, q: [s0, s0, s0, s0, s0], av: s0, up: hit > 0 ? 0 : null }, ...X.map((x, i) => { const z = V0 + addW * cp[i]; let a = 0, b = SIM_N; while (a < b) { const m = a + b >> 1; if (x[m] > z) b = m; else a = m + 1; } return { t: cp[i], q: [.05, 1 / 6, .5, 5 / 6, .95].map(p => evQ(x, p)), av: evMed([...x]), up: 1 - a / SIM_N }; })]; const cnt = f => { let n = 0; for (const x of fin) if (f(x)) n++; return n / SIM_N; }, up0 = cnt(x => x > 0), l20 = cnt(x => x < -.2 * V0), g20 = cnt(x => x > .2 * V0), ev = fin.reduce((a, x) => a + x, 0) / SIM_N; fin.sort(); low.sort();
  const r = { P, V0, H, S, addW, fin, ev, up: up0, l20, g20, lo: evQ(fin, 1 / 6), hi: evQ(fin, 5 / 6), p5: evQ(fin, .05), med: evQ(fin, .5), dd: evQ(low, .5), hit, cash, paid: addW * H, miss }; if (simC.size > 30) simC.clear(); simC.set(key, r); return r;
}
const simL = m => evL(m), simTop = () => own().filter(s => s.val && s.p)[0], simSec = () => { const m = new Map(); for (const s of own()) if (s.val) m.set(s.sec, (m.get(s.sec) || 0) + s.val); return [...m].sort((a, b) => b[1] - a[1]).map(x => x[0]); };
const g1 = x => nf(x, 0, { maximumFractionDigits: 1 });
function simName(P) { return [`crescita ${g1(P.g)}%`, P.who && P.pct ? `${P.who === '*' ? 'tutto' : P.who} −${g1(P.pct)}% subito` : '', P.from && P.cut ? `${g1(P.cut)}% di ${P.from} in ${P.to || 'liquidità'}` : '', P.add ? `+${nf(P.add, 0)} € al mese` : ''].filter(Boolean).join(', '); }
// simulazioni pronte: stesso orizzonte e periodo scelti sopra
function simPre() { const b = { ...SIM0, m: SP.m, y: SP.y }, t = simTop(), s = simSec()[0]; return [['Base', b], ['Prudente', { ...b, g: 0 }], ['Ottimista', { ...b, g: 12 }], ...(s ? [[`Crollo: ${s}`, { ...b, who: s, pct: 30 }]] : []), ...(t ? [[`Metà ${t.n} in liquidità`, { ...b, from: t.n, cut: 50 }]] : [])]; }
/* ---------- comprare o vendere: pressione dei volumi, prezzo tirato e che cosa è successo dopo nei casi simili ---------- */
let CVS = {}, cvR = null, cvK = ''; try { CVS = JSON.parse(localStorage.getItem('pm-cv')) || {}; } catch { }
const CVB = [-Infinity, -40, -20, -10, 0, 10, 20, 40, Infinity], CVL = ['vendite da oltre 40 giorni', 'vendite da 21-40 giorni', 'vendite da 11-20 giorni', 'vendite da 1-10 giorni', 'acquisti da 1-10 giorni', 'acquisti da 11-20 giorni', 'acquisti da 21-40 giorni', 'acquisti da oltre 40 giorni'], CVQ = [.05, .2, .8, .95], CVX = ['molto sotto la sua media', 'sotto la media', 'nella norma', 'sopra la media', 'molto sopra la sua media'];
const cvG = n => n === 1 ? '1 giorno' : n + ' giorni';
const cvBin = r => { let i = 0; while (r > CVB[i + 1]) i++; return i; };
// quota di volume in acquisto negli ultimi 20 giorni (volume dei giorni chiusi in rialzo) e da quanti giorni prevale la stessa parte
function cvVol(h) {
  const n = h.c.length; if (!h.v || n < 80 || h.v.filter(x => x > 0).length < n * .9) return null; const u = [0], a = [0]; for (let i = 0; i < n; i++) { const v = h.v[i] || 0; u.push(u[i] + (i && h.c[i] > h.c[i - 1] ? v : 0)); a.push(a[i] + v); }
  const q = h.c.map((_, i) => i < 20 ? null : (u[i + 1] - u[i - 19]) / (a[i + 1] - a[i - 19] || 1)); let r = 0; const run = q.map(x => x == null ? 0 : r = x > .5 ? r > 0 ? r + 1 : 1 : r < 0 ? r - 1 : -1); return { q, run, u, a };
}
const cvSd = (a, i, n) => { let s = 0, t = 0, k = 0; for (let j = i - n + 1; j <= i; j++) { const x = Math.log(a[j] / a[j - 1]); if (isFinite(x)) { s += x; t += x * x; k++; } } return k > 5 ? Math.sqrt(Math.max(0, t / k - (s / k) ** 2)) : 0; };
const cvExt = (w, i) => { const sd = cvSd(w, i, 51); if (!(sd > 0)) return null; let m = 0, k = 0; for (let j = i - 51; j <= i; j++) if (w[j] > 0) { m += w[j]; k++; } return { x: Math.log(w[i] / (m / k)) / (sd * Math.sqrt(52)), u: sd * 2 }; };
function cvStats() { // frequenze misurate: B = volumi (un anno di giorni), A = prezzo (dieci anni di settimane)
  const k = xv + '|' + !!LUN; if (cvR && cvK === k) return cvR; const az = D.stocks.filter(s => s.type === 'Azione'), B = CVL.map(() => ({ n: 0, c: 0, r: 0, t: new Set() })), A = CVX.map(() => ({ n: 0, c: 0, r: 0 })), tot = { n: 0, c: 0, r: 0 }, toA = { n: 0, c: 0, r: 0 }, E = []; let nt = 0;
  for (const s of az) { const h = D.hist[s.n], v = h && h.c.length >= 200 && cvVol(h); if (!v) continue; nt++; for (let i = 60; i < h.c.length - 20; i++) { const g = cvSd(h.c, i, 60) * Math.sqrt(20); if (!(g > 0)) continue; let a = 0, b = 0; for (let j = i + 1; j <= i + 20; j++) { const x = Math.log(h.c[j] / h.c[i]); if (x < a) a = x; if (x > b) b = x; } const o = B[cvBin(v.run[i])]; o.n++; tot.n++; o.t.add(s.n); if (a < -g) { o.c++; tot.c++; } if (b > g) { o.r++; tot.r++; } } }
  if (LUN) for (const s of az) { const w = LUN[s.n] && LUN[s.n].slice(1); if (!w) continue; for (let i = 52; i < w.length - 4; i++) { if (!(w[i] > 0) || !(w[i - 51] > 0)) continue; const e = cvExt(w, i); if (!e) continue; let a = 0, b = 0; for (let j = i + 1; j <= i + 4; j++) { const x = Math.log(w[j] / w[i]); if (x < a) a = x; if (x > b) b = x; } E.push([e.x, a < -e.u, b > e.u]); } }
  const xs = E.map(e => e[0]).sort((a, b) => a - b), cut = CVQ.map(q => xs[Math.floor(q * xs.length)]), xb = x => cut.filter(c => x > c).length; for (const e of E) { const o = A[xb(e[0])]; o.n++; toA.n++; if (e[1]) { o.c++; toA.c++; } if (e[2]) { o.r++; toA.r++; } }
  const f = o => ({ n: o.n, t: o.t && o.t.size, c: o.n ? o.c / o.n : null, r: o.n ? o.r / o.n : null }); cvK = k; return cvR = { B: B.map(f), A: A.map(f), b: f(tot), a: f(toA), xb, xs, nt };
}
function cvOne(s, day) {
  const h = D.hist[s.n], S = cvStats(), v = h && cvVol(h); if (!v) return null; const N = h.c.length - 1, w = []; for (let i = N; i >= 0; i -= 5) w.unshift(h.c[i]); if (s.p > 0) w[w.length - 1] = s.p;
  const e = w.length >= 53 ? cvExt(w, w.length - 1) : null, run = v.run[N], b = cvBin(run), xb = e && S.a.n ? S.xb(e.x) : null, dB = k => S.B[b].n ? S.B[b][k] - S.b[k] : 0, B0 = S.a.n ? S.a : S.b, pr = k => fvCl(B0[k] + (xb != null ? S.A[xb][k] - S.a[k] : 0) + dB(k) / 2, .02, .95);
  let i0 = 0; if (day) { while (i0 < N && h.d[i0] < day) i0++; } const c = s.p > 0 ? s.p : h.c[N], u = e ? e.u : cvSd(h.c, N, 60) * Math.sqrt(20), share = (v.u[N + 1] - v.u[i0 + 1]) / (v.a[N + 1] - v.a[i0 + 1] || 1); let up = 0, lb = 0, k = 0; for (let i = i0 + 1; i <= N; i++) { if (h.c[i] > h.c[i - 1]) up++; k = v.q[i] > .5 ? k + 1 : 0; lb = Math.max(lb, k); }
  const m = n => N >= n ? avg(h.c.slice(-n)) : null; return { h, v, S, N, run, b, xb, e, pc: pr('c'), pr: pr('r'), bc: B0.c, br: B0.r, i0, c, u, share, up, days: N - i0, lb, m50: m(50), m200: m(200), r20: h.c[N] / h.c[N - 20] - 1, q: v.q[N] };
}
function cvSig(s, x) { // [verso: -1 vendere, +1 comprare o tenere, 0 da sapere; forza; titolo; spiegazione]
  const o = [], add = (d, f, t, y) => o.push([d, f, t, y]), S = x.S, F = v => nf(v * 100, 0), dv = S.B[x.b].c - S.b.c, rv = S.B[x.b].r - S.b.r, few = S.B[x.b].t < 60 ? ' Pochi casi, tutti dell’ultimo anno: indizio debole.' : '';
  if (x.run > 40 && dv > .03) add(-1, 1, 'Acquisti da molto tempo', `prevalgono da ${x.run} giorni: nei casi simili è arrivata una correzione ${F(S.B[x.b].c)} volte su 100, contro ${F(S.b.c)} di norma.${few}`); else if (x.run < -20 && rv > .015) add(1, 1, 'Vendite da molto tempo', `prevalgono da ${-x.run} giorni: nei casi simili c’è stato un rimbalzo ${F(S.B[x.b].r)} volte su 100, contro ${F(S.b.r)} di norma.${few}`); else add(0, 0, x.run > 0 ? 'Prevalgono gli acquisti' : 'Prevalgono le vendite', `da ${cvG(Math.abs(x.run))}. Una serie così, da sola, non ha cambiato le probabilità in modo utile.`);
  if (x.xb === 4) add(-1, 1, 'Prezzo molto tirato', `è molto sopra la sua media di un anno: in dieci anni, da qui è arrivata una correzione ${F(S.A[4].c)} volte su 100, contro ${F(S.a.c)} di norma.`); if (x.xb === 0) add(1, 1, 'Prezzo molto depresso', `è molto sotto la sua media di un anno: in dieci anni, da qui c’è stato un rimbalzo ${F(S.A[0].r)} volte su 100, contro ${F(S.a.r)} di norma. Anche i nuovi cali sono un po’ più frequenti (${F(S.A[0].c)} contro ${F(S.a.c)}).`);
  if (Math.abs(x.r20) > x.u * .4) { if (x.r20 > 0 && x.q < .48) add(-1, .5, 'Sale con volumi deboli', `in un mese ${pct(x.r20, 0)}, ma il volume sta più nei giorni di calo (${F(1 - x.q)}%).`); if (x.r20 < 0 && x.q > .52) add(1, .5, 'Scende, ma qualcuno compra', `in un mese ${pct(x.r20, 0)}, ma il volume sta più nei giorni di rialzo (${F(x.q)}%).`); }
  const f = fvCalc(s); if (!f.na && f.cf > 0 && Math.abs(f.up) > .2) add(f.up > 0 ? 1 : -1, 1, f.up > 0 ? 'Costa meno del fair value' : 'Costa più del fair value', `la stima dell’app è ${price(f.f, s.cur)}, ${pct(f.up, 0)} dal prezzo, con affidabilità ${FVC[f.cf][0]}.`);
  const d = dueCalc(s); if (d && d.C === 'debole') add(-1, 1, 'Conti deboli', 'i dati di bilancio non sostengono il prezzo: è il motivo più serio per vendere.'); if (d && d.C === 'solida') add(1, 1, 'Conti solidi', d.P === 'giu' ? 'l’azienda è in salute e il prezzo è sceso: può essere uno sconto.' : 'l’azienda è in salute: un calo di breve periodo pesa meno.');
  const V = own().reduce((a, q) => a + (q.val || 0), 0), pw = s.own && V ? s.val / V : 0; if (pw > .15) add(-1, pw > .25 ? 1 : .5, 'Pesa molto nel portafoglio', `da sola vale il ${pct(pw, 0, false)}: ridurla abbassa il rischio, qualunque cosa pensi del titolo.`);
  const ev = CAL_E(s); if (ev) add(0, 0, 'Trimestrale vicina', `prevista il ${dmy(ev)}: in quei giorni il prezzo può muoversi molto in entrambe le direzioni.`); return o.sort((a, b) => b[1] - a[1]);
}
const cvEv = s => { const r = CL.t[s.n]; return r && r.e && r.e >= today() ? r.e : null; };
const CAL_E = s => { const c = cvEv(s); if (!c) return null; const g = (Date.parse(c) - Date.now()) / 864e5; return g > -1 && g <= 14 ? c : null; };
const cvVer = G => { const a = -G.filter(x => x[0] < 0).reduce((t, x) => t + x[0] * x[1], 0), b = G.filter(x => x[0] > 0).reduce((t, x) => t + x[0] * x[1], 0), d = b - a; return { a, b, d, t: a + b < 1 ? 'Nessun segnale chiaro' : d >= 1.5 ? 'Pesano di più i motivi per comprare o tenere' : d <= -1.5 ? 'Pesano di più i motivi per vendere o alleggerire' : 'Motivi in equilibrio', s: a + b < 1 ? 'nessuno' : d >= 1.5 ? 'comprare o tenere' : d <= -1.5 ? 'vendere o alleggerire' : 'equilibrio', k: a + b < 1 ? 'mut' : d >= 1.5 ? 'up' : d <= -1.5 ? 'dn' : '' }; };
const cvIso = m => { const d = new Date(); d.setMonth(d.getMonth() - m); return d.toISOString().slice(0, 10); }, cvKeep = () => { try { localStorage.setItem('pm-cv', JSON.stringify(CVS)); } catch { } };
const cvBar = (l, p, b, c, w) => `<div class="cvp"><span>${l}</span><span class="cvt" aria-hidden="true"><i style="width:${p * 100 / .6}%;background:${c}"></i><u style="left:${b * 100 / .6}%"></u></span><span class="r"><b>${nf(p * 100, 0)} su 100</b><span class="xs mut">di norma ${nf(b * 100, 0)}${w || ''}</span></span></div>`;
function cvDraw() {
  const el = $('cv'); if (!el) return; if (el.contains(document.activeElement) && document.activeElement.type === 'date') return; const L = D.stocks.filter(s => s.type === 'Azione' && s.p && D.hist[s.n] && cvVol(D.hist[s.n])); if (!L.length) { el.innerHTML = `${h2('Quando comprare o vendere')}<p class="mut">Carico prezzi e volumi…</p>`; return; }
  const s = L.find(q => q.n === CVS.n) || L.find(q => q.own) || L[0], day0 = (CVS.d || {})[s.tk], day = day0 || cvIso(2), x = cvOne(s, day), G = cvSig(s, x), V = cvVer(G), S = x.S, F = v => nf(v * 100, 0), pay = s.own && s.pm > 0 && s.pc === s.cur ? s.pm : x.h.c[x.i0], g = x.c / pay - 1, dn = Math.exp(-x.u) - 1, upx = Math.exp(x.u) - 1, fv = fvCalc(s), li = d => { const a = G.filter(q => q[0] === d); return a.length ? `<ul class="cvl">${a.map(q => `<li><b>${q[2]}</b>${q[1] === .5 ? ' <span class="xs mut">mezzo peso</span>' : ''}<br><span class="mut">${q[3]}</span></li>`).join('')}</ul>` : '<p class="mut sm">Nessuno al momento.</p>'; };
  const lev = [['Prezzo di oggi', x.c, ''], [s.own && s.pm > 0 && s.pc === s.cur ? 'Il tuo prezzo medio' : `Prezzo del ${dmy(x.h.d[x.i0])}`, pay, 'sotto, saresti in perdita'], ['Calo normale di un mese', x.c * Math.exp(-x.u), 'fin qui è oscillazione abituale. Sotto, è una correzione'], ['Rialzo normale di un mese', x.c * Math.exp(x.u), 'sopra, è una salita insolita'], ['Media di 50 giorni', x.m50, 'tendenza di breve'], ['Media di 200 giorni', x.m200, 'tendenza di fondo'], fv.na ? null : ['Fair value', fv.f, `affidabilità ${FVC[fv.cf][0]}`]].filter(q => q && q[1] > 0).sort((a, b) => b[1] - a[1]);
  const T = L.map(q => { const y = cvOne(q), z = cvVer(cvSig(q, y)); return { s: q, y, z }; }), last8 = S.B[7], mid = [5, 6].map(i => S.B[i]), nm_ = mid.reduce((a, q) => a + q.n, 0), mc = nm_ ? mid.reduce((a, q) => a + q.c * q.n, 0) / nm_ : S.b.c;
  el.innerHTML = `${h2('Quando comprare o vendere', 'volumi, prezzo e conti di un titolo')}<div class="cvi"><label class="sm mut">Titolo<select class="fld" id="cv-s">${pickList(q => L.includes(q))}</select></label><label class="sm mut">${s.own ? 'Comprato il' : 'Guarda dal'}<input class="fld" type="date" id="cv-d" value="${day}" min="${x.h.d[20]}" max="${x.h.d[x.N - 5]}"></label>${seg('cv-m', [[1, '1 mese fa'], [2, '2 mesi'], [3, '3 mesi'], [6, '6 mesi']], [1, 2, 3, 6].find(m => cvIso(m) === day) || 0)}</div>${s.own && !day0 ? '<p class="xs mut" style="margin-top:6px">Non conosco la tua data d’acquisto: ho messo due mesi fa. Scrivila, resta salvata su questo dispositivo.</p>' : ''}
  <div style="margin-top:18px"><p class="cvv ${V.k}">${V.t}</p><p class="sm mut">${esc(s.n)}: ${nf(V.b, V.b % 1 ? 1 : 0)} a favore di comprare o tenere, ${nf(V.a, V.a % 1 ? 1 : 0)} a favore di vendere. Non è un ordine: decidi tu.</p></div>
  <div class="two" style="margin-top:14px"><div><h3>Motivi per comprare o tenere</h3>${li(1)}</div><div><h3>Motivi per vendere o alleggerire</h3>${li(-1)}</div></div>${G.some(q => !q[0]) ? `<div style="margin-top:12px"><h3>Da sapere, ma non sposta</h3>${li(0)}</div>` : ''}
  <div class="cvs"><h3>Che cosa può succedere in un mese</h3><p class="sm mut" style="max-width:80ch">Per ${esc(s.n)} una correzione è un calo oltre il <b>${pct(Math.abs(dn), 0, false)}</b>, un rimbalzo un rialzo oltre il <b>${pct(upx, 0, false)}</b>: più della sua oscillazione abituale di un mese. La linea bianca è la frequenza normale.</p>${cvBar('Correzione', x.pc, x.bc, 'var(--dn)')}${cvBar('Rimbalzo o strappo', x.pr, x.br, 'var(--up)')}</div>
  <div class="cvs"><h3>Dal ${dmy(x.h.d[x.i0])} a oggi</h3><div class="tiles">${tile('Risultato', chg(g, 1), `da ${price(pay, s.cur)}`)}${tile('Volume in acquisto', F(x.share) + '%', 'scambiato nei giorni di rialzo')}${tile('Giorni in rialzo', `${x.up} su ${x.days}`, 'di Borsa')}${tile('Serie in corso', cvG(Math.abs(x.run)), x.run > 0 ? 'prevalgono gli acquisti' : 'prevalgono le vendite')}${tile('Serie di acquisti più lunga', cvG(x.lb), 'nel periodo')}</div><div id="cv-g"></div><p class="xs mut">Barre verdi: volume dei giorni di rialzo. Rosse: dei giorni di calo. La striscia in basso dice chi prevale negli ultimi 20 giorni. Ogni scambio ha sempre un compratore e un venditore: «acquisti» vuol dire che il prezzo saliva mentre si scambiava.</p></div>
  <div class="two cvs"><div><h3>Prezzi da tenere d’occhio</h3><div class="tw"><table><tbody>${lev.map((q, i) => `<tr${q[0] === 'Prezzo di oggi' ? ' class="me"' : ''}><td><b>${q[0]}</b><br><span class="xs mut">${q[2]}</span></td><td class="r">${price(q[1], s.cur)}</td><td class="r">${q[0] === 'Prezzo di oggi' ? '' : chg(q[1] / x.c - 1, 0)}</td></tr>`).join('')}</tbody></table></div></div>
  <div><h3>La tua idea alla prova</h3><p>Dopo una lunga serie di acquisti la correzione è più probabile? <b>${last8.c - S.b.c > .03 ? mc - S.b.c > .02 ? 'Sì, e più la serie è lunga più cresce.' : 'Solo se la serie è davvero lunga.' : 'Nell’ultimo anno no.'}</b> Ogni quante volte su 100 è arrivata una correzione entro un mese:</p><div class="cve">${S.B.map((q, i) => q.n ? `<div class="${i === x.b ? 'me' : ''}"><span>${CVL[i]}${i === x.b ? ' ← ora' : ''}</span><span class="cvt" aria-hidden="true"><i style="width:${q.c * 100 / .5}%;background:${i > 3 ? 'var(--up)' : 'var(--dn)'}"></i><u style="left:${S.b.c * 100 / .5}%"></u></span><b class="r">${F(q.c)}</b></div>` : '').join('')}</div><p class="xs mut">Linea bianca: la norma, ${F(S.b.c)} su 100. Misurato su ${S.nt} azioni e ${nf(S.b.n, 0)} giornate. La serie oltre 40 giorni conta solo ${last8.t} azioni in un solo anno di mercato: può essere un caso.</p></div></div>
  <div class="cvs"><h3>Tutti i titoli a confronto</h3>${tbl('cvt', [['Titolo', q => nm(q.s), q => q.s.n], ['Pesa di più', q => `<span class="${q.z.k}">${q.z.s}</span>`, q => q.z.d], ['Serie dei volumi', q => `<span class="${q.y.run > 0 ? 'up' : 'dn'}">${q.y.run > 0 ? 'acquisti' : 'vendite'} da ${Math.abs(q.y.run)} g</span>`, q => q.y.run, 'r'], ['Prezzo rispetto alla sua media', q => q.y.xb == null ? '–' : CVX[q.y.xb], q => q.y.e ? q.y.e.x : null], ['Correzione su 100', q => F(q.y.pc), q => q.y.pc, 'r'], ['Rimbalzo su 100', q => F(q.y.pr), q => q.y.pr, 'r'], ['Ultimo mese', q => chg(q.y.r20, 0), q => q.y.r20, 'r']], [...T].sort((a, b) => (b.s.own ? 1 : 0) - (a.s.own ? 1 : 0) || b.z.d - a.z.d), { tall: 1, name: 'Segnali di tutti i titoli', attr: q => `data-cv="${esc(q.s.n)}"` })}</div>
  <details><summary>Come funziona e quanto fidarsi</summary><p>Le probabilità sono frequenze del passato. Parto da dieci anni di prezzi settimanali: guardo quanto il titolo è lontano dalla sua media di un anno e che cosa è successo nei casi simili. Poi aggiungo metà dell’effetto dei volumi, perché di quelli ho un solo anno.</p><p>La differenza dalla norma è spesso piccola. Anche dopo le serie più lunghe la correzione non arriva ${nf(100 - last8.c * 100, 0)} volte su 100. E i titoli della lista sono quelli che conosci oggi, quindi mancano le aziende fallite: i rimbalzi risultano un po’ troppo frequenti.</p><p>I motivi valgono un punto ciascuno, mezzo quelli più deboli. È una scelta mia per mettere ordine, non una formula provata. Tasse, costi e orizzonte personale non sono considerati.</p></details>`;
  $('cv-s').value = s.n; cvPlot(s, x);
}
function cvPlot(s, x) {
  const e = $('cv-g'); if (!e) return; const h = x.h, a = Math.max(20, Math.min(x.i0 - 15, x.N - 60)), n = x.N - a + 1, W = Math.max(280, e.clientWidth), H = 250, P = 158, X_ = i => 4 + (i - a + .5) / n * (W - 8), c = h.c.slice(a), lo = Math.min(...c), hi = Math.max(...c), Y = v => 12 + (hi - v) / (hi - lo || 1) * (P - 20), mv = Math.max(...h.v.slice(a).map(v => v || 0)), bw = Math.max(1, (W - 8) / n * .7); let b = '', z = '';
  for (let i = a; i <= x.N; i++) { const u = h.c[i] > h.c[i - 1], t = (h.v[i] || 0) / mv * 60; b += `<rect x="${(X_(i) - bw / 2).toFixed(1)}" y="${(P + 64 - t).toFixed(1)}" width="${bw.toFixed(1)}" height="${t.toFixed(1)}" fill="var(--${u ? 'up' : 'dn'})" opacity="${i < x.i0 ? .35 : .8}"/>`; z += `<rect x="${(X_(i) - (W - 8) / n / 2).toFixed(1)}" y="${P + 72}" width="${((W - 8) / n + .3).toFixed(1)}" height="10" fill="var(--${x.v.q[i] > .5 ? 'up' : 'dn'})" opacity="${i < x.i0 ? .3 : .75}"/>`; }
  const say = i => `<b>${dmy(h.d[i])}</b> ${price(h.c[i], s.cur)} ${chg(h.c[i] / h.c[i - 1] - 1, 1)} · volume ${h.v[i] ? nf(h.v[i] / 1e6, h.v[i] < 1e7 ? 2 : 1) + ' mln' : '–'} · in acquisto ${nf(x.v.q[i] * 100, 0)}% negli ultimi 20 giorni`, xi = X_(x.i0);
  e.innerHTML = `<p class="sm" id="cv-r" style="min-height:40px;margin-top:12px">${say(x.N)}</p><svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Prezzo e volumi di ${esc(s.n)} dal ${dmy(h.d[a])}" style="display:block;touch-action:pan-y">${b}${z}<path d="M${c.map((v, i) => `${X_(a + i).toFixed(1)} ${Y(v).toFixed(1)}`).join('L')}" fill="none" stroke="var(--ink)" stroke-width="1.8"/><path d="M${xi} 4V${P + 82}" stroke="#ffd24a" stroke-dasharray="4 3"/><text x="${xi > W - 90 ? xi - 5 : xi + 5}" y="12" font-size="12" fill="#ffd24a" text-anchor="${xi > W - 90 ? 'end' : 'start'}">${s.own ? 'acquisto' : 'inizio'}</text><path class="cu" stroke="#b9bcc4" visibility="hidden"/></svg>`;
  const sv = e.querySelector('svg'), cu = sv.querySelector('.cu'); sv.onpointermove = sv.onpointerdown = ev => { const r = sv.getBoundingClientRect(), i = Math.max(a, Math.min(x.N, a + Math.floor((ev.clientX - r.left) / r.width * n))); cu.setAttribute('d', `M${X_(i)} 4V${P + 82}`); cu.setAttribute('visibility', 'visible'); $('cv-r').innerHTML = say(i); }; sv.onpointerleave = () => { cu.setAttribute('visibility', 'hidden'); $('cv-r').innerHTML = say(x.N); };
}
const cvGo = o => { Object.assign(CVS, o); cvKeep(); const y = scrollY; document.activeElement && document.activeElement.blur(); cvDraw(); scrollTo(0, y); }, cvNow = () => (D.stocks.find(s => s.n === ($('cv-s') || {}).value) || {}).tk;
document.addEventListener('change', e => { if (e.target.id === 'cv-s') cvGo({ n: e.target.value }); if (e.target.id === 'cv-d' && e.target.value && e.target.validity.valid) cvGo({ d: { ...CVS.d, [cvNow()]: e.target.value } }); });
document.addEventListener('click', e => { const t = e.target.closest('[data-cv]'); if (t) { cvGo({ n: t.dataset.cv }); $('cv').scrollIntoView({ block: 'start' }); } });
function simula() {
  const o = own().filter(s => s.val && s.p), el = $('p-simula'); if (!o.length) { el.innerHTML = '<p>Metti almeno un titolo in portafoglio: tocca ○ nella pagina Titoli.</p>'; return; }
  if (!LUN && !simWait) { el.innerHTML = '<p>Carico dieci anni di prezzi…</p>'; setTimeout(() => { if (page === 'simula' && !LUN) { simWait = true; simula(); } }, 6000); return; }
  const op = (v, l, c) => `<option value="${esc(v)}" ${v === c ? 'selected' : ''}>${esc(l)}</option>`, F = (k, l, u) => `<label>${l}<span class="su"><input class="fld" inputmode="decimal" autocomplete="off" data-sm="${k}" value="${inN(SP[k])}"><i>${u}</i></span></label>`, sec = simSec(), all = [...D.stocks].filter(s => s.p).sort((a, b) => a.n.localeCompare(b.n, 'it'));
  el.innerHTML = `<div class="sg"><div class="sc1"><h2>La tua simulazione</h2>
  <div class="sf"><b>Fra quanto tempo</b>${seg('sm-m', EVM, SP.m)}<label>Mesi<input class="fld" inputmode="numeric" data-sm="m" value="${SP.m}"></label></div>
  <div class="sf"><b>Crescita media ipotizzata</b>${seg('sm-g', [[0, '0%'], [4, '4%'], [7, '7%'], [10, '10%']], SP.g)}${F('g', 'Altro valore', '% l’anno')}</div>
  <div class="sf"><b>Oscillazione come negli ultimi</b>${seg('sm-y', EVY, SP.y)}</div>
  <div class="sf"><b>E se ci fosse un crollo subito?</b><label>Di che cosa<select class="fld" data-sm="who">${op('', 'nessun crollo', SP.who)}${op('*', 'tutto il portafoglio', SP.who)}<optgroup label="Settori">${sec.map(x => op(x, x, SP.who)).join('')}</optgroup><optgroup label="Titoli">${o.map(s => op(s.n, s.n, SP.who)).join('')}</optgroup></select></label>${SP.who ? F('pct', 'Quanto perde', '%') : ''}</div>
  <div class="sf"><b>E se spostassi qualcosa?</b><label>Riduco<select class="fld" data-sm="from">${op('', 'niente', SP.from)}${o.map(s => op(s.n, s.n, SP.from)).join('')}</select></label>${SP.from ? F('cut', 'Di quanto', '%') + `<label>E lo metto in<select class="fld" data-sm="to">${op('', 'liquidità, ferma', SP.to)}${all.filter(s => s.n !== SP.from).map(s => op(s.n, s.n, SP.to)).join('')}</select></label>` : ''}</div>
  <div class="sf"><b>Aggiungo soldi</b>${F('add', 'Ogni mese', '€')}</div>
  <div class="sf"><b>Salva questa simulazione</b><label>Nome<input class="fld" id="sm-n" maxlength="40" autocomplete="off" placeholder="per esempio Meno Micron" value="${esc(simNm)}"></label><label class="ck" style="font-size:14px;color:var(--ink)"><input type="checkbox" id="sm-pin" ${simPk ? 'checked' : ''}>Mostrala nel Cruscotto</label></div>
  <p class="sm" id="sm-say" role="status"></p><div style="display:flex;flex-wrap:wrap;gap:8px"><button class="btn" id="sm-add">Salva</button><button class="btn ghost" id="sm-0">Azzera</button></div></div>
  <div class="sr" id="sm-out"></div></div>
  <div id="sm-tab"></div>${simInfo()}<div id="cv"></div>`;
  simOut(); simTab(); cvDraw();
}
let simWait = false, simNm = '', simPk = true; setTimeout(() => { if (!LUN) { simWait = true; evpDraw(); } }, 8000);
document.addEventListener('input', e => { if (e.target.id === 'sm-n') simNm = e.target.value; if (e.target.id === 'sm-pin') simPk = e.target.checked; });
function simOut() {
  const e = $('sm-out'), r = simRun(SP); if (!e || !r) return; const L = simL(SP.m), n = Math.round(r.up * 100), w = Math.round(r.l20 * 100);
  e.innerHTML = `<div><h2>Tra ${L}: ${n} futuri su 100 in guadagno</h2><p style="max-width:80ch;margin-top:6px">Ho simulato ${nf(SIM_N, 0)} futuri del tuo portafoglio da ${eur(r.V0)}. In media finisci a <b>${eurS(r.ev)}</b>, ma due volte su tre stai tra <b>${eurS(r.lo)}</b> e <b>${eurS(r.hi)}</b>.${r.hit ? ` Il crollo iniziale toglie subito ${eur(r.hit)}.` : ''}${r.paid ? ` I guadagni non contano i ${eur(r.paid)} che avresti versato.` : ''}</p></div>
  <div class="tiles">${tile('Valore atteso', `<span class="${cl(r.ev)}">${eurS(r.ev)}</span>`, pct(r.ev / r.V0) + ', la media')}${tile('Futuro di mezzo', eurS(r.med), 'metà va meglio, metà peggio')}${tile('In guadagno', n + '%', 'dei futuri simulati')}${tile('Perdita oltre il 20%', w + '%', 'dei futuri simulati')}${tile('Calo lungo la strada', pct(r.dd, 0), 'il peggiore, nel futuro tipico')}</div>
  <div><h3>I futuri possibili</h3><p class="xs mut">fascia più chiara: due futuri su tre · fascia più scura: nove su dieci · linea: futuro di mezzo${r.paid ? ' · comprende i soldi versati' : ''}. Passa con il mouse, o trascina il dito, per vedere ogni giorno.</p><div id="sm-fan" class="fan"></div></div>
  <div class="two"><div><h3>100 futuri, uno per punto</h3><div class="dots" role="img" aria-label="${simDots(r).map(x => x[1] + ': ' + x[0]).join(', ')}">${simDots(r).map(x => `<i style="background:${x[2]}"></i>`.repeat(x[0])).join('')}</div><ul class="dl">${simDots(r).map(x => `<li><i style="background:${x[2]}"></i>${x[1]}<b>${x[0]}</b></li>`).join('')}</ul></div>
  <div><h3>Dove si finisce più spesso</h3><p class="xs mut">più la barra è alta, più futuri finiscono lì</p><div id="sm-his" class="fan"></div></div></div>${r.miss.length ? `<p class="xs mut">Senza storico, tenuti fermi: ${r.miss.map(esc).join(', ')}.</p>` : ''}`;
  simDraw();
}
// la simulazione scelta per il Cruscotto prende il posto degli scenari dei titoli nel riquadro del valore atteso
const simPin = () => SS.pin ? SS.l.find(q => q.n === SS.pin) || null : null, simSel = () => SS.l.length ? `<label class="evs">Mostra<select class="fld" id="ev-src"><option value="">Scenari dei titoli</option><optgroup label="Le tue simulazioni">${SS.l.map((q, i) => `<option value="${i}" ${q.n === SS.pin ? 'selected' : ''}>${esc(q.n)}</option>`).join('')}</optgroup></select></label>` : '';
function simBox(q) {
  const T = `<div class="head"><h2>${esc(q.n)}</h2>${simSel()}</div>`; if (!LUN && !simWait) return T + '<p class="sm mut">Carico i prezzi…</p>'; const r = simRun(q.p); if (!r) return T + '<p class="sm mut">Metti almeno un titolo in portafoglio.</p>';
  return `${T}<div class="tiles">${tile('Valore atteso', `<span class="${cl(r.ev)}">${eurS(r.ev)}</span>`, `${pct(r.ev / r.V0)} tra ${simL(q.p.m)}`)}${tile('In guadagno', Math.round(r.up * 100) + '%', 'dei futuri simulati')}${tile('Perdita oltre il 20%', Math.round(r.l20 * 100) + '%', 'dei futuri simulati')}</div>
  <p class="sm" style="margin-top:10px">Due volte su tre finisci tra <b>${eurS(r.lo)}</b> e <b>${eurS(r.hi)}</b>.</p><div id="evp-fan" class="fan"></div>
  <p class="xs mut" style="margin-top:6px">Simulazione: ${esc(simName(q.p))}. <button data-smo style="text-decoration:underline">Aprila in Simulazioni</button></p>`;
}
function simDots(r) { const f = c => { let n = 0; for (const x of r.fin) if (c(x / r.V0)) n++; return n / SIM_N * 100; }, a = [[f(x => x > .2), 'guadagno oltre il 20%', '#2fae6d'], [f(x => x > 0 && x <= .2), 'guadagno fino al 20%', '#8fdcb4'], [f(x => x <= 0 && x >= -.2), 'perdita fino al 20%', '#f3b0ab'], [f(x => x < -.2), 'perdita oltre il 20%', '#e0564d']], q = a.map(x => Math.floor(x[0])); let k = 100 - q.reduce((x, y) => x + y, 0); a.map((x, i) => [x[0] - q[i], i]).sort((x, y) => y[0] - x[0]).forEach(x => { if (k-- > 0) q[x[1]]++; }); return a.map((x, i) => [q[i], x[1], x[2]]); }
function simDraw() {
  if (page === 'cruscotto') { const q = simPin(), e = $('evp-fan'), r = q && e && simRun(q.p); if (r) simFan(e, r, 190); return; }
  const r = simRun(SP), e = $('sm-fan'), z = $('sm-his'); if (!r || !e) return; simFan(e, r, innerWidth > 900 ? 300 : 230);
  if (z) { const W = z.clientWidth, H = 170, a = evQ(r.fin, .005), b = evQ(r.fin, .985), s = (b - a) / 28 || 1, q = Array(28).fill(0); for (const v of r.fin) { const i = Math.floor((v - a) / s); if (i >= 0 && i < 28) q[i]++; } const mx = Math.max(...q), w = W / 28, X = v => (v - a) / s * w;
    const mk = (v, t, y, c) => v < a || v > b ? '' : `<line x1="${X(v)}" x2="${X(v)}" y1="${y + 4}" y2="${H - 20}" stroke="${c}" stroke-dasharray="3 3"/><text x="${Math.max(30, Math.min(W - 40, X(v)))}" y="${y}" text-anchor="middle" style="fill:${c}">${t}</text>`;
    z.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Distribuzione dei risultati finali">${q.map((c, i) => { const v = a + (i + .5) * s, h = (H - 56) * c / mx; return `<rect x="${(i * w + .5).toFixed(1)}" y="${(H - 20 - h).toFixed(1)}" width="${(w - 1).toFixed(1)}" height="${h.toFixed(1)}" fill="${v >= 0 ? 'var(--up)' : 'var(--dn)'}" opacity=".8"/>`; }).join('')}${mk(0, 'oggi', 12, 'var(--mut)')}${mk(r.ev, 'media', 27, 'var(--ink)')}<text x="0" y="${H - 5}">${eurS(a)}</text><text x="${W}" y="${H - 5}" text-anchor="end">${eurS(b)}</text></svg>`; }
}
// valori al giorno d: la simulazione va a settimane, dentro la settimana le fasce si aprono con la radice del tempo
function simAt(r, d) {
  const t = Math.min(r.H, d / 7), k = Math.max(1, r.S.findIndex(x => x.t >= t - 1e-9)), a = r.S[k - 1], b = r.S[k], l = (t - a.t) / (b.t - a.t), w = (Math.sqrt(t) - Math.sqrt(a.t)) / (Math.sqrt(b.t) - Math.sqrt(a.t)), paid = r.addW * t;
  return { q: a.q.map((x, i) => x + (b.q[i] - x) * w), av: a.av + (b.av - a.av) * l, up: a.up == null ? b.up : a.up + (b.up - a.up) * l, paid };
}
const simDay = d => new Date(Date.now() + d * 864e5).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
function simFan(e, r, H) {
  const m = r.P.m, W = e.clientWidth, kE = x => nf(x / 1000, Math.abs(x) < 1e4 ? 1 : 0) + 'k'; if (!W) return;
  const pr = 48, pb = 22, N = r.H * 7, hN = Math.min(D.series.port.length, Math.max(8, Math.round(r.H * 5 * .35)), 126), past = D.series.port.slice(-hN), dates = D.series.date.slice(-hN), kk = r.V0 / past[past.length - 1], pa = past.map(v => v * kk), x0 = (W - pr) * .24, X = d => x0 + (W - pr - x0) * d / N;
  const n = Math.min(N, Math.max(40, Math.round((W - pr - x0) / 3))), ds = Array.from({ length: n + 1 }, (_, i) => N * i / n), at = ds.map(d => simAt(r, d)), mn = Math.min(...at.map(z => z.q[0]), ...pa) * .97, mx = Math.max(...at.map(z => z.q[4]), ...pa) * 1.02, Y = v => 6 + (H - pb - 6) * (1 - (v - mn) / (mx - mn)), pt = i => at.map((z, k) => `${X(ds[k]).toFixed(1)},${Y(z.q[i]).toFixed(1)}`), band = (a, b, o) => `<polygon points="${pt(b).join(' ')} ${pt(a).reverse().join(' ')}" fill="#fff" fill-opacity="${o}"/>`;
  const raw = (mx - mn) / 4, m10 = 10 ** Math.floor(Math.log10(raw)), stp = [1, 2, 5, 10].map(v => v * m10).find(v => v >= raw); let gr = ''; for (let v = Math.ceil(mn / stp) * stp; v < mx; v += stp) gr += `<line x1="0" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${W - pr + 6}" y="${Y(v) + 4}">${kE(v)} €</text>`;
  e.innerHTML = `<div class="frd"></div><svg width="${W}" height="${H}" tabindex="0" role="slider" aria-label="Scorri i giorni della simulazione" aria-valuemin="0" aria-valuemax="${N}">${gr}${band(0, 4, .09)}${band(1, 3, .17)}<line x1="0" x2="${W - pr}" y1="${Y(r.V0)}" y2="${Y(r.V0)}" stroke="var(--mut)" stroke-dasharray="4 4"/><polyline points="${pa.map((v, i) => `${(x0 * i / (hN - 1)).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--mut)" stroke-width="1.5"/><polyline points="${pt(2).join(' ')}" fill="none" stroke="var(--ink)" stroke-width="2"/>${r.hit ? `<line x1="${x0}" x2="${x0}" y1="${Y(r.V0)}" y2="${Y(r.V0 - r.hit)}" stroke="var(--dn)" stroke-width="2"/>` : ''}<text x="2" y="${H - 5}">passato</text><text x="${x0}" y="${H - 5}" text-anchor="middle">oggi</text><text x="${W - pr}" y="${H - 5}" text-anchor="end">tra ${simL(m)}</text><g class="fcu"></g></svg>`;
  const out = e.querySelector('.frd'), sv = e.querySelector('svg'), cu = e.querySelector('.fcu'), c = (l, v, s) => `<div><span>${l}</span><b>${v}</b><span>${s}</span></div>`, dot = (x, v, r1, f) => `<circle cx="${x}" cy="${Y(v)}" r="${r1}" fill="${f}" stroke="var(--bg)" stroke-width="1.5"/>`; let cur = N;
  const show = (d, on) => { // d negativo: seduta passata, contata all'indietro
    cur = d = Math.max(1 - hN, Math.min(N, Math.round(d))); let x, g = '';
    if (d < 0) { const i = hN - 1 + d, v = pa[i]; x = x0 * i / (hN - 1); g = dot(x, v, 4, 'var(--mut)'); out.innerHTML = `<p><b>${dmy(dates[i])}</b> <span class="mut">passato, con le quantità di oggi</span></p><div class="frc">${c('Valore', eur(v), '')}${c('Rispetto a oggi', eurS(v - r.V0), pct(v / r.V0 - 1))}</div>`; sv.setAttribute('aria-valuetext', `${dmy(dates[i])}, ${eur(v)}`); }
    else { const z = simAt(r, d), y = simAt(r, Math.max(0, d - 1)), b = r.V0 + z.paid, w = z.q[3] - z.q[1], w0 = y.q[3] - y.q[1], ne = v => eurS(v - b); x = X(d); g = [1, 3].map(i => dot(x, z.q[i], 3.5, '#b7b9bd')).join('') + dot(x, z.q[2], 4.5, 'var(--ink)');
      out.innerHTML = `<p><b>${d ? simDay(d) : 'Oggi'}</b> <span class="mut">${d ? `giorno ${d} di ${N}` : 'il punto di partenza'}</span></p><div class="frc">${c('Valore atteso', `<span class="${cl((z.av - b) / r.V0)}">${ne(z.av)}</span>`, pct((z.av - b) / r.V0, 2))}${c('Due volte su tre tra', `${ne(z.q[1])} e ${ne(z.q[3])}`, `${pct((z.q[1] - b) / r.V0)} e ${pct((z.q[3] - b) / r.V0)}`)}${c('Ampiezza della fascia', eur(w), d ? `${eurS(w - w0)} rispetto al giorno prima` : 'nessuna incertezza')}${c('In guadagno', d ? pct(z.up, 0, false) : '–', 'dei futuri simulati')}</div>`; sv.setAttribute('aria-valuetext', `${simDay(d)}, valore atteso ${ne(z.av)}`); }
    sv.setAttribute('aria-valuenow', Math.max(0, d)); cu.innerHTML = on ? `<line x1="${x}" x2="${x}" y1="4" y2="${H - pb}" stroke="var(--ink)" stroke-opacity=".6"/>${g}` : '';
  };
  const mv = ev => { const b = sv.getBoundingClientRect(), x = (ev.clientX - b.left) / b.width * W; show(x < x0 ? Math.min(-1, Math.round(x / x0 * (hN - 1)) - hN + 1) : (x - x0) / (W - pr - x0) * N, true); };
  sv.onpointermove = mv; sv.onpointerdown = ev => { mv(ev); }; sv.onpointerleave = ev => { if (ev.pointerType === 'mouse') show(N, false); };
  sv.onkeydown = ev => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 7, PageDown: -7 }[ev.key], q = ev.key === 'Home' ? 0 : ev.key === 'End' ? N : k ? cur + k : null; if (q == null) return; ev.preventDefault(); show(q, true); }; show(N, false);
}
let simList = [];
function simTab() {
  const e = $('sm-tab'); if (!e) return; const cur = JSON.stringify(SP); simList = [...simPre().map(x => ({ n: x[0], p: x[1] })), ...SS.l.map((q, i) => ({ ...q, i }))]; const a = simList.map((q, k) => ({ ...q, k, r: simRun(q.p) })).filter(q => q.r);
  const E = f => [q => `<span class="${cl(f(q.r))}">${eurS(f(q.r))}</span>`, q => f(q.r), 'r'];
  e.innerHTML = `${h2('Simulazioni a confronto', 'tocca una riga per caricarla')}${tbl('simt', [['Simulazione', q => esc(q.n), q => q.n], ['Che cosa cambia', q => `<span>${esc(simName(q.p))}</span>`, null, 'c'], ['Orizzonte', q => simL(q.p.m), q => q.p.m], ['Valore atteso', ...E(r => r.ev)], ['Due volte su tre tra', q => `${eurS(q.r.lo)} e ${eurS(q.r.hi)}`, q => q.r.hi - q.r.lo, 'r'], ['In guadagno', q => Math.round(q.r.up * 100) + '%', q => q.r.up, 'r'], ['Perdita oltre 20%', q => Math.round(q.r.l20 * 100) + '%', q => q.r.l20, 'r'], ['Calo tipico', q => pct(q.r.dd, 0), q => q.r.dd, 'r'], ['Cruscotto', q => q.i == null ? ' ' : `<button class="lk" data-smp="${q.i}" aria-pressed="${q.n === SS.pin}" aria-label="${esc(q.n)} nel Cruscotto">${q.n === SS.pin ? '● mostrata' : 'mostra'}</button>`, null], ['', q => q.i == null ? ' ' : `<button class="lk" data-smx="${q.i}" aria-label="Togli ${esc(q.n)}">togli</button>`, null]], a, { name: 'Simulazioni a confronto', attr: q => `data-smr="${q.k}"${JSON.stringify(q.p) === cur ? ' class="on"' : ''}` })}
  <p class="xs mut" style="margin-top:8px">Le prime sono pronte e usano l’orizzonte e il periodo scelti sopra. Quelle salvate da te tengono i loro, e si ricalcolano con i prezzi di oggi.</p>`;
}
function simInfo() {
  return `<div>${h2('Capire questi numeri')}<div class="two" style="gap:0 40px"><div>
  <details><summary>Che cos’è il valore atteso?</summary><p>Lanci una moneta: testa vinci 10 €, croce perdi 6 €. Il valore atteso è metà di 10 meno metà di 6, cioè +2 €. Non vincerai mai 2 € in un lancio: è quanto guadagni in media giocando tantissime volte.</p></details>
  <details><summary>Perché sale se allungo il tempo?</summary><p>Perché c’è una crescita ipotizzata, che si accumula ogni anno. Metti 0% e vedrai che resta vicino a zero. Insieme alla media cresce però anche l’incertezza: la fascia del grafico si allarga.</p></details>
  <details><summary>Perché media e futuro di mezzo sono diversi?</summary><p>Un titolo può perdere al massimo tutto, ma può anche raddoppiare o triplicare. Pochi futuri molto buoni alzano la media, mentre il futuro tipico resta più basso. Più il portafoglio oscilla, più i due numeri si allontanano.</p></details></div><div>
  <details><summary>Che cosa viene dal passato?</summary><p>Solo l’oscillazione e il modo in cui i titoli si muovono insieme: ogni futuro è fatto di settimane vere, ripescate a caso a gruppi di quattro. La crescita passata viene tolta, perché nella prova sui tuoi titoli chi era salito di più non ha continuato a farlo.</p></details>
  <details><summary>Quanto è affidabile?</summary><p>L’ho provata su dieci anni, con portafogli composti a caso dai titoli dell’app. Fino a sei mesi la fascia «due futuri su tre» ha contenuto il risultato vero circa 6 volte su 10, quindi è un po’ stretta. Quasi sempre l’errore è stato verso l’alto, perché questi titoli sono scelti tra quelli andati bene: il futuro può essere meno generoso.</p></details>
  <details><summary>Che cosa non considera?</summary><p>Notizie, trimestrali, guerre, crisi mai viste nel periodo scelto. E nemmeno dividendi, cambio, tasse e commissioni. Un crollo puoi aggiungerlo tu qui sopra. La simulazione procede a settimane: i giorni dentro la settimana sono stimati. Sono simulazioni per ragionare sul rischio, non previsioni né consigli.</p></details></div></div></div>`;
}
function simSet(x, all) { SP = cleanSim({ ...SP, ...x }); simKeep(); if (all) simula(); else { simOut(); simTab(); } }
function simClick(b, x, e) {
  if ('smo' in x) { const q = simPin(); if (q) { SP = q.p; simNm = q.n; simPk = true; simKeep(); } nav('simula'); return true; }
  if (x.smx) { simSync(SS.l.filter((_, i) => i !== +x.smx)); simTab(); return true; }
  if (x.smr) { const q = simList[+x.smr]; if (q) { simNm = q.i == null ? '' : q.n; simPk = q.i == null || q.n === SS.pin; simSet(q.p, true); scrollTo(0, 0); } return true; }
  if (b.id === 'sm-0') { simNm = ''; simPk = true; simSet(SIM0, true); return true; }
  if (x.smp != null) { const q = SS.l[+x.smp]; if (q) simSync(SS.l, SS.pin === q.n ? '' : q.n); simTab(); return true; }
  if (b.id === 'sm-add') {
    const k = q => q.toLowerCase(), n = $('sm-n').value.trim().replace(/\s+/g, ' ').slice(0, 40), i = SS.l.findIndex(q => k(q.n) === k(n)); if (!n) { $('sm-say').innerHTML = '<span class="dn">Dai un nome alla simulazione.</span>'; $('sm-n').focus(); return true; }
    if (i < 0 && SS.l.length >= 8) { $('sm-say').innerHTML = '<span class="dn">Ne hai già 8: togline una dalla tabella.</span>'; return true; }
    const l = i < 0 ? [...SS.l, { n, p: SP }] : SS.l.map((q, j) => j === i ? { n, p: SP } : q), was = i >= 0 && SS.l[i].n === SS.pin; simSync(l, $('sm-pin').checked ? n : was ? '' : SS.pin); $('sm-say').textContent = `${i < 0 ? 'Salvata' : 'Aggiornata'}: «${n}»${$('sm-pin').checked ? ' ora è nel Cruscotto' : ' è nella tabella qui sotto'}.`; simTab(); return true;
  }
  return false;
}
document.addEventListener('change', e => {
  if (e.target.id === 'ev-src') { const q = SS.l[e.target.value]; simSync(SS.l, e.target.value !== '' && q ? q.n : ''); return evpDraw(); }
  const k = e.target.dataset && e.target.dataset.sm; if (!k) return; const v = e.target.value.trim(); if (['who', 'from', 'to'].includes(k)) return simSet({ [k]: v }, true);
  const L = { m: [1, 60, 'I mesi vanno da 1 a 60.'], g: [-30, 40, 'La crescita va da −30% a 40% l’anno.'], pct: [0, 95, 'Il crollo va da 0 a 95%.'], cut: [0, 100, 'La riduzione va da 0 a 100%.'], add: [0, 1e5, 'Scrivi una cifra da 0 a 100.000 €.'] }[k], t = v.replace(/[\s%€]/g, '').replace('−', '-'), n = /^-?[\d.,]+$/.test(t) ? (t[0] === '-' ? -pnum(t.slice(1)) : pnum(t)) : NaN;
  if (!(n >= L[0] && n <= L[1])) { $('sm-say').innerHTML = `<span class="dn">${L[2]}</span>`; e.target.value = inN(SP[k]); return; } const y = scrollY; simSet({ [k]: k === 'm' ? Math.round(n) : n }, true); scrollTo(0, y);
});

/* ---------- calendario: trimestrali, dividendi, mercati e appuntamenti scritti dalla persona ---------- */
// CL.t: { titolo: { at, e: prossima trimestrale, c: 1 se confermata, w: 'b' prima | 'a' dopo la Borsa, l: ultima uscita, v: [[stacco, importo, registrazione, pagamento]], q: { d, h, u } orario della call } }
// AG: { id: { t, d, h, n: titolo, x: nota, del, at } }
let CL = { at: '', t: {} }, AG = {}; try { const v = JSON.parse(localStorage.getItem('pm-cal')); if (v && v.t) CL = { at: '', t: calClean(v.t) }; } catch { } try { AG = JSON.parse(localStorage.getItem('pm-ag')) || {}; } catch { }
function calClean(t) { const o = {}; for (const n in t || {}) { const x = t[n]; if (!x || typeof x.at !== 'string') continue; const d = v => isD(v) ? v : null; o[n] = { at: x.at, e: d(x.e), c: x.c ? 1 : 0, w: x.w === 'a' || x.w === 'b' ? x.w : '', l: d(x.l), v: (Array.isArray(x.v) ? x.v : []).filter(q => Array.isArray(q) && isD(q[0]) && q[1] > 0).slice(0, 6).map(q => [q[0], +q[1], d(q[2]), d(q[3])]), ...(x.q && isD(x.q.d) && /^\d\d:\d\d$/.test(x.q.h) ? { q: { d: x.q.d, h: x.q.h, u: okUrl(x.q.u) ? x.q.u : '' } } : {}) }; } return o; }
const cleanAg = x => x && typeof x.at === 'string' ? { t: String(x.t || '').slice(0, 80), d: isD(x.d) ? x.d : null, h: /^\d\d:\d\d$/.test(x.h || '') ? x.h : '', n: String(x.n || '').slice(0, 80), x: String(x.x || '').slice(0, 500), del: x.del === true, at: x.at } : null;
const calLocal = () => { try { localStorage.setItem('pm-cal', JSON.stringify({ t: CL.t })); } catch { } }, agLocal = () => { try { localStorage.setItem('pm-ag', JSON.stringify(AG)); } catch { } };
const calMerge = t => { let c = 0; for (const n in t) if (!CL.t[n] || CL.t[n].at < t[n].at) { CL.t[n] = t[n]; c = 1; } if (c) { calLocal(); calShow(); } return c; };
fetch('calendario.json').then(r => r.json()).then(v => calMerge(calClean(v.t))).catch(() => { });
let calPutT = null; const calPut = () => { clearTimeout(calPutT); calPutT = setTimeout(() => { if (ndb) ndb.doc('calendario/latest').set({ at: new Date().toISOString(), json: JSON.stringify(CL.t) }).catch(() => { }); say('cal'); }, 1500); };
const calJson = j => { try { calMerge(calClean(JSON.parse(j))); } catch { } };
const agPut = id => { if (ndb) ndb.collection('agenda').doc(id).set({ id, ...AG[id] }).catch(noSync); };
function agSet(id, x) { AG[id] = { ...(cleanAg(AG[id]) || { t: '', d: null, h: '', n: '', x: '', del: false }), ...x, at: new Date().toISOString() }; agLocal(); agPut(id); say('ag'); calShow(); }
function agMerge(a) { let c = 0; for (const x of a) { const v = cleanAg(x), id = x && x.id; if (!v || !/^[a-z0-9]{6,20}$/.test(id || '')) continue; if (!AG[id] || AG[id].at < v.at) { AG[id] = v; c = 1; } } if (c) { agLocal(); calShow(); } }
const calShow = () => { if (D && page === 'calendario' && !$('p-calendario').contains(document.activeElement && document.activeElement.matches('select') ? document.activeElement : null)) calendario(); };

// giorni dei mercati: calendari ufficiali di NYSE, Borsa Italiana, Fed e BCE
const MKT = [['2026-12-24', 'Wall Street chiude alle 19:00', 'Seduta corta della vigilia. Borsa Italiana chiusa.', '19:00'], ['2026-12-25', 'Borse chiuse', 'Natale: chiuse Wall Street e Borsa Italiana.'], ['2026-12-31', 'Borsa Italiana chiusa', 'Wall Street è aperta.'], ['2027-01-01', 'Borse chiuse', 'Capodanno: chiuse Wall Street e Borsa Italiana.'], ['2027-01-18', 'Wall Street chiusa', 'Martin Luther King Day.'], ['2027-02-15', 'Wall Street chiusa', 'Presidents’ Day.'], ['2027-03-26', 'Borse chiuse', 'Venerdì Santo: chiuse Wall Street e Borsa Italiana.'], ['2027-03-29', 'Borsa Italiana chiusa', 'Lunedì dell’Angelo. Wall Street è aperta.'], ['2027-05-31', 'Wall Street chiusa', 'Memorial Day.'], ['2027-06-18', 'Wall Street chiusa', 'Juneteenth.'], ['2027-07-05', 'Wall Street chiusa', 'Festa dell’Indipendenza.'], ['2027-09-06', 'Wall Street chiusa', 'Labor Day.'], ['2027-11-25', 'Wall Street chiusa', 'Giorno del Ringraziamento.'], ['2027-11-26', 'Wall Street chiude alle 19:00', 'Seduta corta dopo il Ringraziamento.', '19:00'], ['2027-12-24', 'Wall Street chiusa', 'Natale, anticipato perché il 25 è sabato.'],
  ...['2027-01-27', '2027-03-17', '2027-04-28', '2027-06-09', '2027-07-28', '2027-09-15', '2027-11-17'].map(d => [d, 'Fed: decisione sui tassi', 'Comunicato alle 14:00 di New York, poi conferenza stampa.', d === '2027-03-17' ? '19:00' : '20:00']), ...['2027-02-04', '2027-03-18', '2027-04-29', '2027-06-10', '2027-07-22', '2027-09-09', '2027-10-28', '2027-12-16'].map(d => [d, 'BCE: decisione sui tassi', 'Comunicato alle 14:15, conferenza stampa alle 14:45.', '14:15'])];
const dAdd = (d, n) => new Date(Date.parse(d + 'T12:00Z') + n * 864e5).toISOString().slice(0, 10), dWd = d => (new Date(d + 'T12:00Z').getUTCDay() + 6) % 7, dWork = d => dWd(d) === 5 ? dAdd(d, 2) : dWd(d) === 6 ? dAdd(d, 1) : d;
const CK = { tri: ['Trimestrale', 'Trimestrali'], sta: ['Stacco dividendo', 'Dividendi'], pag: ['Pagamento dividendo', 'Dividendi'], mkt: ['Mercati', 'Mercati'], mio: ['Tuo evento', 'I miei'] }, CSH = { tri: 'Trim.', sta: 'Stacco', pag: 'Pag.' };
const usa = s => /^(NASDAQ|NYSE)/.test(s.tk || ''), calW = (s, w) => !w ? 'orario non indicato' : usa(s) ? w === 'b' ? 'prima dell’apertura di Wall Street' : 'dopo la chiusura di Wall Street' : w === 'b' ? 'prima dell’apertura' : 'dopo la chiusura';
function calEv() {
  const T = today(), out = []; for (const s of D.stocks) {
    const r = CL.t[s.n]; if (!r) continue; const b = { n: s.n, own: !!s.own, star: !!s.star }; if (r.l && r.l !== r.e) out.push({ ...b, k: 'tri', d: r.l, st: 'conf', id: 'l' + s.n, past: r.l < T });
    let e = r.e, stt = r.c ? 'conf' : 'est'; if (!e || e < T) { if (e && e !== r.l) out.push({ ...b, k: 'tri', d: e, st: stt, w: r.w, id: 'e' + s.n }); const l = e || r.l; if (l) { e = dWork(dAdd(l, 91)); while (e < T) e = dWork(dAdd(e, 91)); stt = 'app'; } } if (e) out.push({ ...b, k: 'tri', d: e, st: stt, w: r.w, id: 't' + s.n, q: r.q && Math.abs(Date.parse(r.q.d) - Date.parse(e)) < 4 * 864e5 ? r.q : null });
    const add = (v, st) => { if (v[0]) out.push({ ...b, k: 'sta', d: v[0], am: v[1], pay: v[3], st, id: 's' + s.n + v[0] }); if (v[3]) out.push({ ...b, k: 'pag', d: v[3], am: v[1], ex: v[0], st, id: 'p' + s.n + v[0] }); };
    r.v.forEach(v => add(v, 'conf')); if (r.v.length && Date.parse(T) - Date.parse(r.v[0][0]) < 400 * 864e5) for (const v of r.v) { const x = dWork(dAdd(v[0], 364)); if (x <= T || r.v.some(q => Math.abs(Date.parse(q[0]) - Date.parse(x)) < 40 * 864e5)) continue; add([x, r.v.length > 1 && Math.abs(v[1] / r.v[0][1] - 1) < .35 ? r.v[0][1] : v[1], null, v[3] ? dWork(dAdd(v[3], 364)) : null], 'app'); }
  }
  for (const m of MKT) out.push({ k: 'mkt', d: m[0], t: m[1], x: m[2], h: m[3] || '', st: 'conf', id: 'm' + m[0] + m[1] });
  for (const id in AG) { const a = cleanAg(AG[id]); if (!a || a.del || !a.d) continue; const s = a.n ? byN(a.n) : null; out.push({ k: 'mio', d: a.d, t: a.t, h: a.h, x: a.x, n: s ? s.n : '', own: !!(s && s.own), id, st: 'conf' }); }
  return out;
}
const CF = { w: 'all', t: { tri: 1, div: 1, mkt: 1, mio: 1 } }; try { const v = JSON.parse(localStorage.getItem('pm-cf')); if (v && v.t) { CF.w = ['all', 'own', 'star'].includes(v.w) ? v.w : 'all'; for (const k in CF.t) CF.t[k] = v.t[k] ? 1 : 0; } } catch { }
const calKeep = () => { try { localStorage.setItem('pm-cf', JSON.stringify(CF)); } catch { } }, calG = k => k === 'sta' || k === 'pag' ? 'div' : k;
const calOk = e => CF.t[calG(e.k)] && (e.k === 'mkt' || e.k === 'mio' || CF.w === 'all' || (CF.w === 'own' ? e.own : e.own || e.star));
const calRk = e => e.own ? 0 : e.k === 'mio' ? 1 : e.k === 'mkt' ? 2 : e.star ? 3 : 4, calSort = (a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : calRk(a) - calRk(b) || (a.k === 'pag') - (b.k === 'pag') || ((byN(b.n) || {}).cap || 0) - ((byN(a.n) || {}).cap || 0) || String(a.n || a.t).localeCompare(b.n || b.t, 'it');
const calC = e => e.k === 'mio' ? 'mio' : e.own ? 'own' : e.k === 'mkt' ? 'mkt' : e.star ? 'star' : 'oth', calT = e => e.k === 'mkt' || e.k === 'mio' ? e.t : e.n, ST = { conf: 'confermata', est: 'stimata', app: 'stima dell’app' };
let calM = '', calD = '', calV = 'mese', calBusy = '', calMsg = '';
const mName = m => { const t = new Date(m + '-15T12:00Z').toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }); return t[0].toUpperCase() + t.slice(1); }, dName = d => { const t = new Date(d + 'T12:00Z').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }); return t[0].toUpperCase() + t.slice(1); };
const calCur = s => esc(!s ? '' : s.cur === 'GBX' ? 'pence' : s.cur || (/^TYO/.test(s.tk) ? 'JPY' : ''));
const divA = (e, s) => { const x = s && s.cur === 'GBX' ? `${nf(e.am, 2, { maximumFractionDigits: 3 })} pence` : `${nf(e.am, 2, { maximumFractionDigits: 4 })} ${calCur(s)}`, q = s && s.own && s.q && s.pe && s.p ? s.q * e.am * s.pe / s.p : null; return x + ' per azione' + (q ? `, <b>circa ${eur(q, 2)}</b> per te, prima delle tasse` : ''); };
function calItem(e, date) {
  const s = e.n ? byN(e.n) : null, L = []; if (e.k === 'tri') { if (e.id[0] === 'l') L.push('risultati usciti'); else L.push(e.q ? `call alle <b>${esc(e.q.h)}</b> ora italiana${e.q.u ? ` · <a href="${esc(e.q.u)}" target="_blank" rel="noopener">fonte</a>` : ''}` : e.st === 'app' ? 'risultati e call con gli analisti' : `risultati e call, ${calW(s, e.w)}`); }
  if (e.k === 'sta') L.push(divA(e, s), 'devi averle comprate prima di questo giorno', e.pay ? `pagamento il ${dmy(e.pay)}` : ''); if (e.k === 'pag') L.push(divA(e, s), e.ex ? `per chi le aveva prima del ${dmy(e.ex)}` : ''); if (e.x) L.push(esc(e.x).replace(/\n/g, '<br>'));
  return `<li class="ci ${calC(e)}"><div><p>${date ? `<span class="mut">${dm(e.d)}</span> ` : ''}<b>${esc(calT(e))}</b>${e.h ? ` <span class="mut">${esc(e.h)}</span>` : ''}</p><p class="xs mut">${e.k === 'mkt' ? '' : e.k === 'mio' ? `Tuo evento${e.n ? ' · ' + esc(e.n) : ''}` : CK[e.k][0]}${e.st !== 'conf' ? ` · <span class="ink">${ST[e.st]}</span>` : e.k === 'tri' && e.id[0] !== 'l' ? ' · confermata' : ''}</p>${L.filter(Boolean).length && !date ? `<p class="sm">${L.filter(Boolean).join(' · ')}</p>` : ''}
  ${date ? '' : `<p class="ca">${e.k === 'mio' ? `<button class="lk" data-agm="${esc(e.id)}">Modifica</button>` : `<button class="lk" data-agn="${esc(e.id)}">Aggiungi una nota</button>`}${s ? `<button class="lk" data-an="${esc(s.n)}">Apri in Analisi</button>` : ''}${e.k === 'tri' && e.id[0] === 't' && !e.q ? `<button class="lk" data-call="${esc(e.n)}" ${calBusy ? 'disabled' : ''}>Cerca l’orario della call</button>` : ''}</p>`}</div></li>`;
}
function calendario() {
  const T = today(); calM = calM || T.slice(0, 7); calD = calD || T; const A = calEv().filter(calOk).sort(calSort), by = new Map(); for (const e of A) { if (!by.has(e.d)) by.set(e.d, []); by.get(e.d).push(e); }
  const f = calM + '-01', from = dAdd(f, -dWd(f)), last = dAdd(new Date(Date.UTC(+calM.slice(0, 4), +calM.slice(5), 0)).toISOString().slice(0, 10), 0), N = Math.ceil((dWd(f) + +last.slice(8)) / 7) * 7, days = Array.from({ length: N }, (_, i) => dAdd(from, i)), wide = innerWidth > 899, sy = (document.querySelector('#cal-day') || {}).scrollTop || 0;
  const cell = d => { const a = by.get(d) || [], m = d.slice(0, 7) === calM, mx = a.length > 5 ? 4 : 5; return `<button class="cd${m ? '' : ' off'}${d === T ? ' oggi' : ''}${dWd(d) > 4 ? ' we' : ''}" data-cd="${d}" aria-pressed="${d === calD}" aria-label="${dName(d)}, ${a.length} eventi"><span class="cn">${+d.slice(8)}</span>${wide ? a.slice(0, mx).map(e => `<span class="ch ${calC(e)}${e.st === 'app' ? ' app' : ''}">${CSH[e.k] ? `<i>${CSH[e.k]}</i> ` : ''}${esc(calT(e))}</span>`).join('') + (a.length > mx ? `<span class="cm">+${a.length - mx} altri</span>` : '') : `<span class="dt">${[...new Set(a.map(calC))].map(c => `<i class="${c}"></i>`).join('')}</span>`}</button>`; };
  const nx = A.filter(e => e.d >= T && (e.own || e.k === 'mio')).slice(0, 8), sel = by.get(calD) || [], mon = A.filter(e => e.d.slice(0, 7) === calM), chk = (k, l) => `<button class="ck2" data-ct="${k}" aria-pressed="${!!CF.t[k]}">${l}</button>`, old = own().filter(s => s.type === 'Azione').map(s => CL.t[s.n] && CL.t[s.n].at).filter(Boolean).sort()[0];
  $('p-calendario').innerHTML = `<div class="chd"><h2>${mName(calM)}</h2><div class="cnv"><button class="btn ghost" data-cg="-1" aria-label="Mese prima">‹</button><button class="btn ghost" data-cg="0">Oggi</button><button class="btn ghost" data-cg="1" aria-label="Mese dopo">›</button></div>${seg('cal-v', [['mese', 'Mese'], ['lista', 'Elenco']], calV)}<button class="btn" id="ag-new">Aggiungi evento</button></div>
  <div class="cfl">${seg('cal-w', [['all', 'Tutti i titoli'], ['own', '● Portafoglio'], ['star', '★ Seguiti']], CF.w)}<div class="cts">${chk('tri', 'Trimestrali')}${chk('div', 'Dividendi')}${chk('mkt', 'Mercati')}${chk('mio', 'I miei')}</div></div>
  <ul class="clg"><li><i class="own"></i>Portafoglio</li><li><i class="mio"></i>I miei eventi</li><li><i class="star"></i>Seguiti</li><li><i class="oth"></i>Altri titoli</li><li><i class="mkt"></i>Mercati</li></ul>
  <div class="cal"><div>${calV === 'mese' ? `<div class="cw">${['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].map((x, i) => `<span class="${i > 4 ? 'we' : ''}">${x}</span>`).join('')}</div><div class="cg">${days.map(cell).join('')}</div>`
      : tbl('cal', [['Data', e => dName(e.d), e => e.d], ['Titolo', e => `<span class="ctt ${calC(e)}"><i></i>${esc(calT(e))}</span>`, e => calT(e)], ['Evento', e => CK[e.k][0], e => CK[e.k][0]], ['Quando', e => e.q ? 'call alle ' + esc(e.q.h) : e.k === 'tri' ? e.id[0] === 'l' ? 'uscita' : e.st === 'app' ? '' : calW(byN(e.n), e.w) : esc(e.h || ''), null], ['Stato', e => e.k === 'mkt' || e.k === 'mio' ? '' : ST[e.st], e => e.st], ['Dividendo per azione', e => e.am ? `${nf(e.am, 2, { maximumFractionDigits: 4 })} ${calCur(byN(e.n))}` : '', null, 'r']], mon, { name: 'Eventi del mese', attr: e => `data-cd="${e.d}"` })}</div>
  <aside><section id="cal-day"><h3>${dName(calD)}</h3>${sel.length ? `<ul class="cl">${sel.map(e => calItem(e)).join('')}</ul>` : '<p class="sm mut">Nessun evento.</p>'}<button class="lk" data-agd="${calD}">Aggiungi qui un evento</button></section>
  <section><h3>In arrivo per te</h3>${nx.length ? `<ul class="cl">${nx.map(e => `<button class="cnx" data-cd="${e.d}">${calItem(e, 1)}</button>`).join('')}</ul>` : '<p class="sm mut">Nessun evento in arrivo.</p>'}</section></aside></div>
  <div><p class="xs mut" role="status" id="cal-st">${calLine(old)}</p><p class="xs mut" style="margin-top:6px;max-width:100ch">Date da StockAnalysis; mercati da NYSE, Borsa Italiana, Fed e BCE. «Confermata» vuol dire annunciata dalla società, «stimata» è una previsione della fonte. «Stima dell’app» è calcolata da me sulle date passate e può sbagliare di settimane: prima di decidere controlla il sito della società. Gli importi dei dividendi sono al lordo delle tasse.</p></div>`;
  const cd = $('cal-day'); if (cd) cd.scrollTop = sy;
}
const calLine = old => `${esc(calBusy || calMsg) || (old ? `Date del tuo portafoglio controllate dal ${dmy(old.slice(0, 10))} in poi.` : 'Date in arrivo.')} ${calBusy ? '' : '<button class="lk" id="cal-up">Aggiorna le date del portafoglio</button>'}`;
const calStat = () => { const e = $('cal-st'); if (e) { const o = own().map(s => CL.t[s.n] && CL.t[s.n].at).filter(Boolean).sort()[0]; e.innerHTML = calLine(o); } };

/* scheda di un evento */
function agForm(id, p = {}) {
  const a = id && cleanAg(AG[id]) || { t: '', d: calD || today(), h: '', n: '', x: '', ...p }; dlgSet(id ? 'Modifica evento' : 'Nuovo evento', '', `<div class="agf" data-id="${esc(id || '')}"><label>Titolo dell’evento<input class="fld" id="ag-t" maxlength="80" autocomplete="off" placeholder="per esempio Rivedere Micron" value="${esc(a.t)}"></label><div class="ag2"><label>Giorno<input class="fld" id="ag-d" type="date" value="${esc(a.d || '')}"></label><label>Ora, se serve<input class="fld" id="ag-h" type="time" value="${esc(a.h)}"></label></div>
  <label>Titolo in Borsa, se serve<select class="fld" id="ag-n"><option value="">nessuno</option>${[['Portafoglio', own()], ['Altri', D.stocks.filter(s => !s.own).sort((x, y) => x.n.localeCompare(y.n, 'it'))]].map(g => `<optgroup label="${g[0]}">${g[1].map(s => `<option ${s.n === a.n ? 'selected' : ''}>${esc(s.n)}</option>`).join('')}</optgroup>`).join('')}</select></label><label>Nota<textarea class="fld" id="ag-x" rows="3" maxlength="500">${esc(a.x)}</textarea></label>
  <p class="sm" id="ag-m" role="status" style="min-height:22px;margin:10px 0"></p><div class="qf"><button class="btn" id="ag-ok">Salva</button>${id ? '<button class="btn ghost" id="ag-del">Elimina</button>' : ''}</div></div>`); if (!p.t) $('ag-t').focus();
}
function calClick(b, x) {
  if (x.cg != null) { calM = x.cg === '0' ? today().slice(0, 7) : dAdd(calM + '-15', x.cg * 30).slice(0, 7); calD = calM === today().slice(0, 7) ? today() : calM + '-01'; calendario(); return true; }
  if (x.cd) { calD = x.cd; if (x.cd.slice(0, 7) !== calM) calM = x.cd.slice(0, 7); calendario(); if (innerWidth < 900) $('cal-day').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return true; }
  if (x.ct) { CF.t[x.ct] = CF.t[x.ct] ? 0 : 1; calKeep(); calendario(); return true; }
  if (x.agm) { agForm(x.agm); return true; } if (x.agd) { agForm('', { d: x.agd }); return true; } if (b.id === 'ag-new') { agForm(''); return true; }
  if (x.agn) { const e = calEv().find(q => q.id === x.agn); if (e) agForm('', { d: e.d, n: e.n || '', t: e.n ? `${CK[e.k][0]} ${e.n}` : e.t }); return true; }
  if (b.id === 'ag-ok') { const id = document.querySelector('.agf').dataset.id, t = $('ag-t').value.trim(), d = $('ag-d').value; if (!t || !isD(d)) { $('ag-m').innerHTML = `<span class="dn">${!t ? 'Scrivi un titolo per l’evento.' : 'Scegli il giorno.'}</span>`; $(!t ? 'ag-t' : 'ag-d').focus(); return true; } calD = d; calM = d.slice(0, 7); $('dlg').close(); if (!CF.t.mio) { CF.t.mio = 1; calKeep(); } agSet(id || 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), { t, d, h: $('ag-h').value, n: $('ag-n').value, x: $('ag-x').value.trim(), del: false }); return true; }
  if (b.id === 'ag-del') { const id = document.querySelector('.agf').dataset.id; $('dlg').close(); agSet(id, { del: true }); return true; }
  if (b.id === 'cal-up') { calSync(true); return true; } if (x.call) { calCall(x.call); return true; } return false;
}
// orario della call cercato da Claude: vale solo se la pagina citata è stata davvero consultata
async function calCall(n) {
  const s = byN(n), r = CL.t[n]; if (!s || !r || calBusy) return; calBusy = `Cerco l’orario della call di ${n}…`; calendario(); calMsg = '';
  try {
    const w = await askWeb(`Oggi è il ${today()}. Cerca sul web quando ${s.n} (${s.tk}) terrà la prossima call con gli analisti sui risultati trimestrali. Vale solo un annuncio della società (comunicato o pagina investor relations) con giorno e ora. Rispondi solo con JSON: {"d":"AAAA-MM-GG giorno della call nel fuso di Roma","h":"HH:MM ora di Roma","r":"AAAA-MM-GG giorno di uscita dei risultati","u":"https://... pagina dell'annuncio"}. Se la società non l'ha ancora annunciato rispondi {"d":null}.`), o = [].concat(w.v)[0] || {};
    if (isD(o.d) && o.d >= today() && Date.parse(o.d) - Date.now() < 200 * 864e5 && /^\d\d:\d\d$/.test(o.h || '') && w.ok(o.u)) { const e = isD(o.r) && Math.abs(Date.parse(o.r) - Date.parse(o.d)) < 3 * 864e5 && o.r >= today() ? o.r : o.d; CL.t[n] = { ...CL.t[n], e, c: 1, q: { d: o.d, h: o.h, u: o.u }, at: new Date().toISOString() }; calLocal(); calPut(); calD = e; calM = e.slice(0, 7); calMsg = `Trovato: call di ${n} il ${dmy(o.d)} alle ${o.h}.`; } else calMsg = `${n} non ha ancora annunciato giorno e ora della call.`;
  } catch (e) { calMsg = 'Ricerca non riuscita: ' + why(e) + '.'; } calBusy = ''; if (page === 'calendario') calendario();
}

/* aggiornamento: il foglio di supporto legge StockAnalysis per pochi titoli alla volta; prima si raccoglie ciò che è già pronto, poi si chiede altro */
const CLR = "'Calendario'!", CLN = 5, xlD = v => /^\d{5}$/.test(v) ? new Date((v - 25569) * 864e5).toISOString().slice(0, 10) : null, calWait = v => !v || /^(Loading|Caricamento)/i.test(v);
function calRead(e, v) { // testo delle due celle → dati, null se la fonte non risponde
  const m = /next (confirmed|estimated) earnings date is [A-Za-z]+, ([A-Z][a-z]+ \d{1,2}, \d{4})(?:, *(before|after) +market)?/.exec(e.replace(/\s+/g, ' ')), l = /last earnings date was [A-Za-z]+, ([A-Z][a-z]+ \d{1,2}, \d{4})(?:, *(before|after) +market)?/.exec(e.replace(/\s+/g, ' ')); if (!m && !l) return null;
  const N = t => { const u = /[A-Z]{3}|[£$€¥₩]/.test(t), k = t.includes('£') ? 100 : 1; t = t.replace(/[^\d.,]/g, ''); return u ? +(+t.replace(/,/g, '') * k).toFixed(4) : +t.replace(/\./g, '').replace(',', '.'); };
  return { e: m ? exDate(m[2]) : null, c: m && m[1] === 'confirmed' ? 1 : 0, w: ({ before: 'b', after: 'a' })[(m || l)[m ? 3 : 2]] || '', l: l ? exDate(l[1]) : null, v: v[0] === '#' || !v ? [] : v.split('|').map(x => x.split(';')).map(x => [xlD(x[0]), N(x[1] || ''), xlD(x[2]), xlD(x[3])]).filter(x => x[0] && x[1] > 0) };
}
const calOld = s => { const r = CL.t[s.n], g = r ? (Date.now() - Date.parse(r.at)) / 864e5 : 1e4; return s.type !== 'Azione' || !s.tk || /^(CURRENCY|NYSEARCA)/.test(s.tk) ? 0 : g > (s.own ? 1 : r && r.e && Math.abs(Date.parse(r.e) - Date.now()) < 12 * 864e5 ? 3 : 10) ? g + (s.own ? 1e3 : 0) : 0; };
let calNext = 0, calRun = false;
async function calSync(hand) {
  if (calRun || !D || document.hidden || !hand && (page !== 'calendario' || Date.now() < calNext)) return; calRun = true; calNext = Date.now() + 6e5; let got = 0; if (hand) { calBusy = 'Aggiorno le date…'; calMsg = ''; calStat(); }
  try {
    const mcp = await limit(use, 20000).catch(() => null); if (!mcp) throw new Error('Google non è disponibile qui');
    const read = async () => rowsOf(await limit(mcp.callTool(GS, 'get_values', { spreadsheetId: EXID, range: CLR + `A4:C${3 + CLN}` }), 20000)) || [], take = R => { let w = 0; for (const r of R) { const s = r && r[0] && D.stocks.find(q => q.tk === r[0]); if (!s) continue; const a = String(r[1] || ''), b = String(r[2] || ''); if (calWait(a) || calWait(b)) { w++; continue; } const x = a[0] === '#' ? null : calRead(a, b); if (!x) continue; const o = CL.t[s.n]; if (o && o.sig === a + b && Date.now() - Date.parse(o.at) < 36e5) continue; if (o && o.c && o.e > today() && !x.c) { x.e = o.e; x.c = 1; x.w = o.w || x.w; } if (o && o.c && o.q && o.e === x.e) x.q = o.q; if (o && !x.e && o.e && o.e > today() && o.l === x.l) { x.e = o.e; x.w = x.w || o.w; } CL.t[s.n] = { ...x, sig: a + b, at: new Date().toISOString() }; got++; } return w; };
    const pick = () => D.stocks.map(s => [calOld(s), s]).filter(q => q[0] > 0 && (!hand || q[1].own)).sort((x, y) => y[0] - x[0]).slice(0, CLN).map(q => q[1]);
    let w = take(await read()); for (let k = 0; k < (hand ? 3 : 1); k++) {
      let L = pick(); if (hand && !k && !L.length) L = own().filter(s => s.type === 'Azione').slice(0, 0); if (!L.length) break; if (!w) await limit(mcp.callTool(GS, 'update_values', { spreadsheetId: EXID, range: CLR + `A4:A${3 + CLN}`, values: Array.from({ length: CLN }, (_, i) => [L[i] ? L[i].tk : '']) }), 20000);
      for (let i = 0; i < 12; i++) { await wait(i ? 7000 : 4000); w = take(await read()); if (!w) break; } if (w) break;
    }
    if (hand) calMsg = got ? `Aggiornate le date di ${got} titol${got === 1 ? 'o' : 'i'}.${w ? ' Google sta ancora leggendo le altre: le vedrai tra poco.' : ''}` : w ? 'Google sta ancora leggendo la fonte: le date arrivano da sole tra qualche minuto.' : 'Le date del portafoglio sono già aggiornate.';
  } catch (e) { if (hand) calMsg = 'Aggiornamento non riuscito: ' + why(e) + '.'; }
  calRun = false; calBusy = ''; if (got) { calLocal(); calPut(); calShow(); } else calStat();
}
setInterval(() => calSync(), 6e4);

const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
/* ---------- pagina Istituzioni: impronte dei grandi investitori nei volumi, quote dichiarate, pesi che si correggono con l'esperienza ---------- */
const WHP = [['vol', 'Volume insolito', 'quanto supera il normale del titolo, tolto l’effetto delle giornate in cui scambia di più tutto il mercato', 3], ['eur', 'Tanti soldi in più', 'controvalore oltre il normale: un piccolo risparmiatore non sposta decine di milioni', 2], ['chi', 'Chiusura decisa', 'il prezzo chiude vicino al massimo o al minimo del giorno', 1.5], ['ass', 'Assorbimento', 'volume enorme ma prezzo quasi fermo: qualcuno compra o vende tutto senza farsi notare', 1.5], ['per', 'Insistenza', 'più giorni insoliti nella stessa direzione in due settimane: un grande ordine si divide in tanti pezzi', 2], ['con', 'Contro corrente', 'si muove diversamente dal resto della lista', 1]];
const WHS = [[42, 'larga'], [52, 'media'], [62, 'stretta']], WHH = [[21, '1 mese'], [63, '3 mesi'], [126, '6 mesi']], WHE = [[5e6, '5 mln €'], [2e7, '20 mln €'], [1e8, '100 mln €']];
const WHF = { 'NVIDIA': { q: '3º trimestre 2026', b: 158, s: 150, u: 'https://www.holdingsintel.com/stocks/NVDA', at: '2026-12-27' }, 'Micron Technology': { q: '3º trimestre 2026', b: 283, s: 184, u: 'https://www.holdingsintel.com/stocks/MU', at: '2026-12-27' }, 'NextEra Energy': { q: '3º trimestre 2026', b: 218, s: 171, u: 'https://www.holdingsintel.com/stocks/NEE', at: '2026-12-27' }, 'Intuitive Surgical': { q: '3º trimestre 2026', b: 1030, s: 1087, u: 'https://www.quiverquant.com/', at: '2026-12-27' } };
let whO = { s: 52, h: 63, e: 2e7, off: [], n: null, all: 0 }, whU = { fb: {}, f: {} }, whR = null, whK = '', whBusy = '', whMsg = ''; try { whO = { ...whO, ...JSON.parse(localStorage.getItem('pm-who')) }; } catch { }
const whM = n => n >= 1e9 ? nf(n / 1e9, 1) + ' mld €' : nf(n / 1e6, 0) + ' mln €', whOk = f => f && typeof f.q === 'string' && f.b >= 0 && f.s >= 0 && f.b + f.s > 0 && f.b < 2e4 && f.s < 2e4 && okUrl(f.u);
function whGot(x) { if (!x || typeof x !== 'object') return; let k = 0; for (const n in x.fb || {}) { const v = x.fb[n]; if (Array.isArray(v) && [0, 1, 2].includes(v[0]) && (!whU.fb[n] || v[1] > whU.fb[n][1])) { whU.fb[n] = v; k++; } } for (const n in x.f || {}) { const v = x.f[n]; if (whOk(v) && (!whU.f[n] || v.at > whU.f[n].at)) { whU.f[n] = v; k++; } } if (k) { whK = ''; if (page === 'istituzioni') istituzioni(); } }
const whSave = () => { const j = JSON.stringify(whU); try { localStorage.setItem('pm-whu', j); } catch { } if (ndb) ndb.doc('obbl/istituzioni').set({ json: j }).catch(() => { }); }, whKeep = () => { try { localStorage.setItem('pm-who', JSON.stringify(whO)); } catch { } };
let whB = null, whBK = ''; // misure di base di ogni giornata, indipendenti dalle scelte
function whBase() {
  const key = xv + '|' + D.at + '|' + Object.keys(D.hist).length; if (whB && whBK === key) return whB; const T = [], md = {}, mr = {}, m5 = {};
  for (const s of D.stocks) { const h = D.hist[s.n]; if (s.type !== 'Azione' || !h || !h.v || h.c.length < 80 || h.v.filter(x => x > 0).length < h.c.length * .9) continue; const n = h.c.length, rv = Array(n).fill(null), nm0 = Array(n).fill(null), r = h.c.map((c, i) => i ? Math.log(c / h.c[i - 1]) : 0); for (let i = 50; i < n; i++) { const a = h.v.slice(i - 50, i).filter(x => x > 0); if (a.length < 40 || !(h.v[i] > 0)) continue; nm0[i] = Math.max(med0(a), med0(h.v.slice(i - 10, i).map(x => x || 0))); // se il titolo è già agitato da giorni, il normale è quello nuovo
      rv[i] = h.v[i] / nm0[i]; (md[h.d[i]] = md[h.d[i]] || []).push(rv[i]); (mr[h.d[i]] = mr[h.d[i]] || []).push(r[i]); if (i + 20 < n) (m5[h.d[i]] = m5[h.d[i]] || []).push(Math.log(h.c[i + 20] / h.c[i])); } T.push({ s, h, n, rv, nm0, r }); }
  const M = o => Object.fromEntries(Object.entries(o).map(([d, a]) => [d, a.length >= 20 ? med0(a) : null])), mv = M(md), mm = M(mr), mf = M(m5);
  for (const t of T) { const { s, h, n, rv, nm0, r } = t, fx = s.pe > 0 && s.p > 0 ? s.pe / s.p : s.cur === 'EUR' ? 1 : s.cur === 'GBX' ? .0115 : .87, c = CL.t[s.n] || {}, rg = h.c.map((x, i) => h.h && h.h[i] > h.l[i] ? Math.log(h.h[i] / h.l[i]) : null); t.e = [];
    for (let i = 56; i < n; i++) { if (rv[i] == null || rg[i] == null) continue; const x = rv[i] / Math.max(1, mv[h.d[i]] || 1); if (x < 1.4) continue; const sd = cvSd(h.c, i - 1, 50) || .02, g = rg.slice(i - 50, i).filter(q => q > 0); if (g.length < 30) continue; const clv = 2 * (h.c[i] - h.l[i]) / (h.h[i] - h.l[i]) - 1, rm = (r[i] - (mm[h.d[i]] || 0)) / sd, rr = rg[i] / med0(g), dir = .6 * clv + .4 * Math.tanh(r[i] / sd) >= 0 ? 1 : -1, eu = (h.v[i] - nm0[i] * Math.max(1, mv[h.d[i]] || 1)) * h.c[i] * fx, day = h.d[i], tr = [c.l, c.e].some(q => q && Math.abs(Date.parse(q) - Date.parse(day)) <= 1.1 * 864e5), f20 = i + 20 < n && mf[day] != null ? dir * (Math.log(h.c[i + 20] / h.c[i]) - mf[day]) / (sd * Math.sqrt(20)) : null;
      t.e.push({ s, i, d: day, x, eu, dir, r: r[i], tr, f20, c: h.c[i], tp: (h.h[i] + h.l[i] + h.c[i]) / 3, f: { vol: fvCl((x - 1.4) / 2.1, 0, 1), eur: fvCl(Math.log10(Math.max(eu, 1) / 5e6) / 2, 0, 1), chi: Math.abs(clv), ass: fvCl((x / rr - 1) / 1.5, 0, 1) * fvCl(1.6 - Math.abs(r[i]) / sd, 0, 1), per: 0, con: fvCl(dir * rm / 2.5, 0, 1) } }); }
    for (const e of t.e) e.f.per = fvCl(t.e.filter(q => q.i < e.i && q.i >= e.i - 10 && q.dir === e.dir).length / 3, 0, 1); }
  whBK = key; return whB = { T, mk: mv };
}
// pesi: partenza, correzione dai dati (solo se il parametro ha distinto davvero), correzione dai tuoi giudizi
function whLearn(B) {
  const E = B.T.flatMap(t => t.e).filter(e => e.f20 != null), by = {}; for (const t of B.T) for (const e of t.e) by[t.s.n + '|' + e.d] = e; const L = Object.entries(whU.fb).filter(([k, v]) => v[0] < 2 && by[k]).map(([k, v]) => [by[k], v[0] ? 1 : -1]), mean = k => avg(E.map(e => e.f[k])), W = {};
  for (const [k, , , w0] of WHP) { let dt = 0, tt = 0; if (E.length > 200) { const v = E.map(e => e.f[k]).sort((a, b) => a - b), lo = v[Math.floor(v.length / 3)], hi = v[Math.floor(v.length * 2 / 3)], mo = {}; for (const e of E) { const m = mo[e.d.slice(0, 7)] = mo[e.d.slice(0, 7)] || [[], []]; if (e.f[k] >= hi && e.f[k] > lo) m[0].push(e.f20); else if (e.f[k] <= lo) m[1].push(e.f20); } const q = Object.values(mo).filter(m => m[0].length >= 5 && m[1].length >= 5).map(m => avg(m[0]) - avg(m[1])); if (q.length >= 5) { dt = avg(q); const sd = Math.sqrt(q.reduce((a, x) => a + (x - dt) ** 2, 0) / (q.length - 1)); tt = sd ? dt / (sd / Math.sqrt(q.length)) : 0; } } const fd = Math.abs(tt) >= 2 ? fvCl(1 + dt * 1.5, .5, 1.6) : 1, m = E.length ? mean(k) : .5; let u = 1; for (const [e, y] of L) u *= Math.exp(.18 * y * (e.f[k] - m)); W[k] = { w0, fd, fu: fvCl(u, .3, 3), w: w0 * fd * fvCl(u, .3, 3), tt, dt }; }
  return { W, nl: L.length, ne: E.length };
}
function whAll() {
  const B = whBase(), key = whBK + JSON.stringify([whO.s, whO.e, whO.off, whU.fb]); if (whR && whK === key) return whR; const L = whLearn(B), on_ = WHP.map(p => p[0]).filter(k => !whO.off.includes(k)), sw = on_.reduce((a, k) => a + L.W[k].w, 0) || 1, ev = [];
  for (const t of B.T) for (const e of t.e) { e.sc = on_.reduce((a, k) => a + L.W[k].w * e.f[k], 0) / sw * 100 * (e.tr ? .75 : 1); if (e.sc >= whO.s && e.eu >= whO.e) ev.push(e); }
  ev.sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : b.sc - a.sc); whK = key; return whR = { B, L, ev, m: {} };
}
function whOne(R, t, H) { // riassunto di un titolo negli ultimi H giorni di Borsa
  const a = t.n - H, E = R.ev.filter(e => e.s === t.s && e.i >= a), I = E.filter(e => e.dir > 0), O = E.filter(e => e.dir < 0), q = A => A.reduce((x, e) => x + e.eu * e.sc / 100, 0), i = q(I), o = q(O), net = i + o ? (i - o) / (i + o) : 0, pm = I.length >= 2 ? I.reduce((x, e) => x + e.eu * e.tp, 0) / I.reduce((x, e) => x + e.eu, 0) : null;
  return { t, s: t.s, E, I, O, i, o, net, pm, r: t.h.c[t.n - 1] / t.h.c[Math.max(0, a)] - 1, st: E.length < 2 ? 0 : net > .3 && I.length >= O.length ? 1 : net < -.3 && O.length >= I.length ? -1 : 2 };
}
const WHT = { 0: ['Nessuna impronta chiara', 'mut'], 1: ['Prevalgono gli ingressi', 'up'], '-1': ['Prevalgono le uscite', 'dn'], 2: ['Ingressi e uscite si bilanciano', ''] };
const whWhy = e => { const f = e.f, o = []; if (f.ass > .6) o.push('volume enorme e prezzo quasi fermo'); if (f.per >= .6) o.push('si ripete da giorni'); if (f.chi > .75) o.push(e.dir > 0 ? 'chiude vicino al massimo' : 'chiude vicino al minimo'); if (f.con > .6) o.push('va contro il resto della lista'); if (e.tr) o.push('ma c’era la trimestrale'); return o.length ? o.join(', ') : 'volume molto sopra il normale'; };
const whFb = e => { const k = e.s.n + '|' + e.d, v = whU.fb[k] ? whU.fb[k][0] : 2; return `<span class="whf"><button data-whf="${esc(k)}" data-y="1" aria-pressed="${v === 1}" aria-label="Giusta: ${esc(e.s.n)}, ${dmy(e.d)}">Giusta</button><button data-whf="${esc(k)}" data-y="0" aria-pressed="${v === 0}" aria-label="Sbagliata: ${esc(e.s.n)}, ${dmy(e.d)}">Sbagliata</button></span>`; };
function whMap(A) {
  const W = 560, H = 360, P = A.filter(a => a.E.length >= 2), mx = Math.max(.08, ...P.map(a => Math.min(.6, Math.abs(a.r)))) * 1.1, X = v => W / 2 + v * (W / 2 - 16), Y = v => H / 2 - fvCl(v, -mx, mx) / mx * (H / 2 - 26), q = (x, y, t, an) => `<text x="${x}" y="${y}" text-anchor="${an}">${t}</text>`, pos = []; let lab = '';
  for (const a of P.filter(a => a.s.own)) { const x = X(a.net), y0 = Y(a.r), r = x > W * .62; let y = y0 + 4; for (let k = 0; k < 14 && pos.some(p => Math.abs(p[1] - y) < 14 && Math.abs(p[0] - x) < 170); k++) y += k % 2 ? -14 * (k + 1) : 14 * (k + 1); y = fvCl(y, 40, H - 30); pos.push([x, y]); lab += `<text class="n" x="${x + (r ? -10 : 10)}" y="${y}" text-anchor="${r ? 'end' : 'start'}">${esc(a.s.n.split(' ')[0])}</text>`; }
  return `<svg class="obm whm" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mappa: ingressi e uscite in orizzontale, andamento del prezzo in verticale"><rect x="${W / 2}" y="${H / 2}" width="${W / 2}" height="${H / 2}" fill="var(--up)" opacity=".12"/><rect x="0" y="0" width="${W / 2}" height="${H / 2}" fill="var(--dn)" opacity=".12"/><path d="M${W / 2} 0V${H}M0 ${H / 2}H${W}" stroke="var(--mid)"/>${q(10, 18, 'Escono mentre sale', 'start')}${q(W - 10, 18, 'Entrano e sale', 'end')}${q(10, H - 8, 'Escono e scende', 'start')}${q(W - 10, H - 8, 'Entrano mentre scende', 'end')}${P.map(a => `<circle data-wh="${esc(a.s.n)}" cx="${X(a.net).toFixed(1)}" cy="${Y(a.r).toFixed(1)}" r="${a.s.own ? 6 : 4}" fill="${a.s.own ? '#ffd24a' : '#8b8f99'}" opacity="${a.s.own ? 1 : .55}"><title>${esc(a.s.n)}: prezzo ${pct(a.r, 0)}</title></circle>`).join('')}${lab}</svg><p class="xs mut">Gialli i tuoi titoli, grigi gli altri. A destra prevalgono gli ingressi, in alto il prezzo è salito. Tocca un punto per aprirlo.</p>`;
}
function whPlot(o) {
  const e = $('wh-g'); if (!e) return; const { s, h, n } = o.t, a = Math.max(1, n - Math.max(whO.h, 42)), N = n - a, W = Math.max(280, e.clientWidth), H = 290, P = 200, X_ = i => 6 + (i - a + .5) / N * (W - 12), c = h.c.slice(a), lo = Math.min(...c, o.pm || Infinity), hi = Math.max(...c, o.pm || 0), Y = v => 20 + (hi - v) / (hi - lo || 1) * (P - 44), mv = Math.max(...h.v.slice(a).map(v => v || 0)), bw = Math.max(1, (W - 12) / N * .7), by = {}; o.E.forEach(q => { by[q.i] = q; }); let b = '', m = '';
  for (let i = a; i < n; i++) { const q = by[i], t = (h.v[i] || 0) / mv * 74; b += `<rect x="${(X_(i) - bw / 2).toFixed(1)}" y="${(H - 4 - t).toFixed(1)}" width="${bw.toFixed(1)}" height="${t.toFixed(1)}" fill="${q ? `var(--${q.dir > 0 ? 'up' : 'dn'})` : '#4a4e57'}"/>`; if (q) { const x = X_(i), y = Y(h.c[i]) + (q.dir > 0 ? 9 : -9), k = 4 + q.sc / 22; m += `<path d="M${x} ${y}l${k} ${q.dir > 0 ? k * 1.5 : -k * 1.5}h${-2 * k}Z" fill="var(--${q.dir > 0 ? 'up' : 'dn'})" stroke="var(--bg)"/>`; } }
  const say = i => { const q = by[i]; return `<b>${dmy(h.d[i])}</b> ${price(h.c[i], s.cur)} ${chg(h.c[i] / h.c[i - 1] - 1, 1)} · volume ${o.t.rv[i] ? nf(o.t.rv[i], 1) + ' volte il normale' : '–'}${q ? ` · <span class="${q.dir > 0 ? 'up' : 'dn'}">possibile ${q.dir > 0 ? 'ingresso' : 'uscita'}, forza ${nf(q.sc, 0)}</span>` : ''}`; };
  e.innerHTML = `<p class="sm" id="wh-r" style="min-height:40px;margin-top:12px">${say(n - 1)}</p><svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Prezzo, volumi e impronte di ${esc(s.n)}" style="display:block;touch-action:pan-y">${b}${o.pm ? `<path d="M6 ${Y(o.pm)}H${W - 6}" stroke="#ffd24a" stroke-dasharray="4 4"/><text x="8" y="${Y(o.pm) - 5}" font-size="12" fill="#ffd24a">prezzo medio degli ingressi ${price(o.pm, s.cur)}</text>` : ''}<path d="M${c.map((v, i) => `${X_(a + i).toFixed(1)} ${Y(v).toFixed(1)}`).join('L')}" fill="none" stroke="var(--ink)" stroke-width="1.8"/>${m}<path class="cu" stroke="#b9bcc4" visibility="hidden"/></svg><p class="xs mut" style="margin-top:6px">Triangolo verde in su: possibile ingresso. Rosso in giù: possibile uscita. Più è grande, più l’impronta è forte.</p>`;
  const sv = e.querySelector('svg'), cu = sv.querySelector('.cu'); sv.onpointermove = sv.onpointerdown = ev => { const r = sv.getBoundingClientRect(), i = Math.max(a, Math.min(n - 1, a + Math.floor((ev.clientX - r.left) / r.width * N))); cu.setAttribute('d', `M${X_(i)} 4V${H - 4}`); cu.setAttribute('visibility', 'visible'); $('wh-r').innerHTML = say(i); }; sv.onpointerleave = () => { cu.setAttribute('visibility', 'hidden'); $('wh-r').innerHTML = say(n - 1); };
}
function istituzioni() {
  const el = $('p-istituzioni'); if (!D || !whBase().T.length) { el.innerHTML = '<p>Carico prezzi e volumi…</p>'; return; } const op = [...el.querySelectorAll('details')].map(x => x.open);
  const R = whAll(), H = whO.h, hn = WHH.find(q => q[0] === H)[1], A = R.B.T.map(t => whOne(R, t, H)), my = A.filter(a => a.s.own), i = my.reduce((x, a) => x + a.st, 0), cnt = k => my.filter(a => a.st === k), ls = L => L.map(a => esc(a.s.n)).join(', '), cur = A.find(a => a.s.n === whO.n) || [...my].sort((a, b) => b.E.length - a.E.length)[0] || A[0], s = cur.s, c = coV(s) || {}, f = whU.f[s.n] || WHF[s.n], lastD = R.B.T.reduce((m, t) => t.h.d[t.n - 1] > m ? t.h.d[t.n - 1] : m, ''), all = R.ev.filter(e => A.length && (whO.all || e.s.own)), sh = all.slice(0, 40), IN = cnt(1), OU = cnt(-1);
  const res = d => { const E = R.ev.filter(e => e.dir === d && e.f20 != null); return { n: E.length, w: E.length ? E.filter(e => e.f20 > 0).length / E.length : null }; }, rI = res(1), rO = res(-1), W = R.L.W, wt = WHP.reduce((a, p) => a + W[p[0]].w, 0), w0 = WHP.reduce((a, p) => a + p[3], 0);
  el.innerHTML = `<div><div class="head"><h2>Che cosa fanno i grandi investitori</h2>${seg('wh-h', WHH, H)}</div><p class="big">${IN.length > OU.length ? 'Più ingressi che uscite' : OU.length > IN.length ? 'Più uscite che ingressi' : IN.length ? 'Ingressi e uscite alla pari' : 'Poche impronte chiare'}</p><p style="max-width:80ch;margin-top:8px">Sui tuoi titoli, negli ultimi ${hn === '1 mese' ? '30 giorni' : hn}. ${IN.length ? `<b class="up">Possibili ingressi</b>: ${ls(IN)}. ` : ''}${OU.length ? `<b class="dn">Possibili uscite</b>: ${ls(OU)}.` : ''}</p>
  <div class="tiles" style="margin-top:14px">${tile('Titoli con ingressi', IN.length, `su ${my.length} in portafoglio`)}${tile('Titoli con uscite', OU.length, `su ${my.length} in portafoglio`)}${tile('Impronte trovate', my.reduce((a, q) => a + q.E.length, 0), `${A.reduce((a, q) => a + q.E.length, 0)} su tutta la lista`)}${tile('Dati fino al', dmy(lastD), 'chiusure di Borsa')}</div>
  <p class="xs mut" style="margin-top:8px;max-width:85ch">Nessuno pubblica in diretta chi compra. L’app riconosce giornate <b>compatibili</b> con un grande investitore dai volumi: sono indizi, non prove.</p></div>
  <div class="two"><div><h3>La mappa</h3>${whMap(A)}</div><div><h3>I tuoi titoli</h3><div class="whl">${[...my].sort((a, b) => b.net * (b.st ? 1 : 0) - a.net * (a.st ? 1 : 0)).map(a => `<button data-wh="${esc(a.s.n)}"${a === cur ? ' aria-current="true"' : ''}><b>${esc(a.s.n)}</b><span class="${WHT[a.st][1]}">${WHT[a.st][0]}</span><span class="r">${a.I.length} in · ${a.O.length} out</span></button>`).join('')}</div></div></div>
  <div id="wh-t"><div class="head"><h2>Un titolo da vicino</h2><select class="fld" id="wh-s" aria-label="Titolo">${pickList(q => R.B.T.some(t => t.s === q))}</select></div><p class="cvv ${WHT[cur.st][1]}" style="margin-top:12px">${WHT[cur.st][0]}</p><p class="sm mut">${esc(s.n)}, ultimi ${hn === '1 mese' ? '30 giorni' : hn}: prezzo ${pct(cur.r, 1)}</p><div class="tiles" style="margin-top:10px">${tile('Possibili ingressi', cur.I.length, cur.I.length ? `${whM(cur.I.reduce((x, e) => x + e.eu, 0))} oltre il normale` : 'nessuno')}${tile('Possibili uscite', cur.O.length, cur.O.length ? `${whM(cur.O.reduce((x, e) => x + e.eu, 0))} oltre il normale` : 'nessuna')}${tile('Prezzo medio degli ingressi', cur.pm ? price(cur.pm, s.cur) : '–', cur.pm ? `oggi ${chg((s.p || cur.t.h.c[cur.t.n - 1]) / cur.pm - 1, 0)}` : 'servono almeno due ingressi')}${tile('In mano ai fondi', c.ist != null ? pct(Math.min(c.ist, 1), 0, false) : '–', c.ins != null ? `ai dirigenti ${pct(c.ins, 1, false)}` : '')}${tile('Venduto allo scoperto', c.sh != null ? pct(c.sh, 1, false) : '–', 'chi scommette sul ribasso')}</div><div id="wh-g"></div>
  <div class="two" style="margin-top:20px"><div><h3>Le sue impronte</h3>${cur.E.length ? `<ul class="cvl">${cur.E.slice(0, 8).map(e => `<li><b>${dmy(e.d)}</b> <span class="${e.dir > 0 ? 'up' : 'dn'}">possibile ${e.dir > 0 ? 'ingresso' : 'uscita'}</span>, forza ${nf(e.sc, 0)}<br><span class="mut sm">${nf(e.x, 1)} volte il normale, ${whM(e.eu)} in più. ${whWhy(e).replace(/^./, q => q.toUpperCase())}.</span> ${whFb(e)}</li>`).join('')}</ul>` : '<p class="mut">Nessuna nel periodo, con i parametri scelti.</p>'}</div><div><h3>Che cosa hanno dichiarato i fondi</h3>${f ? `<p>Nel ${esc(f.q)} <b class="up">${nf(f.b, 0)}</b> fondi hanno comprato e <b class="dn">${nf(f.s, 0)}</b> hanno venduto: ${Math.abs(f.b - f.s) / (f.b + f.s) < .06 ? 'quasi in parità' : f.b > f.s ? 'più compratori' : 'più venditori'}.</p><div class="whq" aria-hidden="true"><i style="width:${f.b / (f.b + f.s) * 100}%"></i></div>${f.t && f.t.length ? `<p class="sm" style="margin-top:8px">Movimenti grandi: ${f.t.map(q => esc(q)).join('; ')}.</p>` : ''}<p class="xs mut">Letto il ${dmy(f.at)} da <a style="color:inherit" href="${esc(f.u)}" target="_blank" rel="noopener">${esc(hostOf(f.u))}</a></p>` : '<p class="mut">Non ancora letto per questo titolo.</p>'}<p class="sm mut" style="margin-top:8px">I fondi americani dichiarano le quote ogni tre mesi, fino a 45 giorni dopo. Ogni sito ne conta un numero diverso: guarda la proporzione.</p><button class="btn ghost" id="wh-w" style="margin-top:10px" ${whBusy ? 'disabled' : ''}>${whBusy ? 'Cerco…' : 'Leggi le dichiarazioni dal web'}</button><p class="sm mut" role="status">${esc(whMsg)}</p></div></div></div>
  <div><div class="head"><h2>Ultime impronte</h2>${seg('wh-a', [[0, 'i miei titoli'], [1, 'tutti']], whO.all)}</div>${tbl('whe', [['Data', e => dmy(e.d), e => e.d], ['Titolo', e => nm(e.s), e => e.s.n], ['Che cosa', e => `<span class="${e.dir > 0 ? 'up' : 'dn'}">possibile ${e.dir > 0 ? 'ingresso' : 'uscita'}</span>`, e => e.dir], ['Forza', e => nf(e.sc, 0), e => e.sc, 'r'], ['Volume', e => nf(e.x, 1) + ' volte', e => e.x, 'r'], ['Soldi oltre il normale', e => whM(e.eu), e => e.eu, 'r'], ['Prezzo quel giorno', e => chg(Math.exp(e.r) - 1, 1), e => e.r, 'r'], ['Perché', e => whWhy(e), null, 'w']], sh, { tall: 1, name: 'Ultime impronte', attr: e => `data-wh="${esc(e.s.n)}"` })}${all.length > 40 ? `<p class="xs mut">Le 40 più recenti su ${all.length} dell’ultimo anno.</p>` : ''}</div>
  <div>${h2('I parametri', 'scegli tu quanto essere severo')}<div class="whp"><div><span class="sm mut">Rete</span>${seg('wh-s', WHS, whO.s)}</div><div><span class="sm mut">Soldi minimi oltre il normale</span>${seg('wh-e', WHE, whO.e)}</div></div><p class="xs mut" style="margin:6px 0 14px">Rete larga: più impronte, più falsi allarmi. Stretta: solo le più evidenti.</p><div class="whw">${WHP.map(([k, l, t]) => { const q = W[k], a = q.w / wt, b = q.w0 / w0, off = whO.off.includes(k); return `<div class="${off ? 'off' : ''}"><label><input type="checkbox" data-whp="${k}" ${off ? '' : 'checked'}> <b>${l}</b></label><span class="cvt" aria-hidden="true"><i style="width:${a * 250}%;background:#6ea8ff"></i><u style="left:${b * 250}%"></u></span><span class="r">${off ? 'spento' : pct(a, 0, false)}</span><p class="xs mut">${t}</p></div>`; }).join('')}</div><p class="xs mut">La barra è il peso attuale, la linea bianca quello di partenza.</p></div>
  <div>${h2('Che cosa ha imparato')}<div class="two"><div><h3>Dai tuoi giudizi</h3><p>${R.L.nl ? `Hai giudicato <b>${R.L.nl}</b> ${R.L.nl === 1 ? 'impronta' : 'impronte'}: i pesi qui sopra si sono già spostati.` : 'Premi «Giusta» o «Sbagliata» accanto a un’impronta, per esempio quando scopri dalle notizie che c’era davvero un fondo. I pesi si correggono subito e restano salvati.'}</p>${R.L.nl ? '<button class="btn ghost" id="wh-0" style="margin-top:8px">Azzera i miei giudizi</button>' : ''}</div><div><h3>Dai dati</h3><p>${WHP.some(p => W[p[0]].fd !== 1) ? `Ho corretto ${WHP.filter(p => W[p[0]].fd !== 1).map(p => `<b>${p[1].toLowerCase()}</b> (${W[p[0]].fd > 1 ? 'più' : 'meno'} peso)`).join(', ')}, perché nell’ultimo anno ha distinto i casi in modo costante.` : `Ho riguardato ${nf(R.L.ne, 0)} giornate insolite: nessun parametro ha distinto in modo costante i casi riusciti dagli altri. Per ora lascio i pesi di partenza.`} Il controllo si rifà da solo con i nuovi dati.</p></div></div>
  <h3 style="margin-top:18px">Seguirli conviene?</h3><p style="max-width:80ch">${rI.w != null ? `Un mese dopo un possibile ingresso il titolo ha battuto la lista <b>${nf(rI.w * 100, 0)} volte su 100</b> (${rI.n} casi)` : ''}${rO.w != null ? `; dopo una possibile uscita ha fatto peggio <b>${nf(rO.w * 100, 0)} volte su 100</b> (${rO.n} casi)` : ''}. Il caso puro darebbe 50. ${Math.max(rI.w || 0, rO.w || 0) < .56 ? 'Quindi queste impronte aiutano a capire che cosa è successo, ma da sole non prevedono il prezzo.' : 'Un vantaggio c’è stato, ma su un solo anno può essere un caso.'}</p></div>
  <div>${h2('Chi possiede i titoli')}${tbl('who', [['Titolo', q => nm(q.s), q => q.s.n], ['Impronte', q => `<span class="${WHT[q.st][1]}">${{ 0: 'poche', 1: 'ingressi', '-1': 'uscite', 2: 'pari' }[q.st]}</span>`, q => q.st ? q.net : null], ['Ingressi', q => q.I.length, q => q.I.length, 'r'], ['Uscite', q => q.O.length, q => q.O.length, 'r'], ['Fondi', q => { const x = (coV(q.s) || {}).ist; return x == null ? '–' : pct(Math.min(x, 1), 0, false); }, q => (coV(q.s) || {}).ist, 'r'], ['Dirigenti e fondatori', q => { const x = (coV(q.s) || {}).ins; return x == null ? '–' : pct(x, 1, false); }, q => (coV(q.s) || {}).ins, 'r'], ['Allo scoperto', q => { const x = (coV(q.s) || {}).sh; return x == null ? '–' : pct(x, 1, false); }, q => (coV(q.s) || {}).sh, 'r'], ['Prezzo nel periodo', q => chg(q.r, 0), q => q.r, 'r']], [...A].sort((a, b) => (b.s.own ? 1 : 0) - (a.s.own ? 1 : 0) || b.net * (b.st ? 1 : 0) - a.net * (a.st ? 1 : 0)), { tall: 1, name: 'Chi possiede i titoli', attr: q => `data-wh="${esc(q.s.n)}"` })}<p class="xs mut" style="margin-top:6px">Quote da StockAnalysis.</p></div>
  <div><details><summary>Come funziona e che cosa non può vedere</summary><p>Per ogni titolo confronto il volume di oggi con i 50 giorni prima, e con gli ultimi 10 se il titolo è già agitato: altrimenti dopo una grande notizia ogni giorno sembrerebbe una «balena». Se quel giorno ha scambiato di più tutta la lista, tolgo quell’effetto: così non scambio per «balene» le scadenze tecniche o i ribilanciamenti degli indici. Poi sommo i sei parametri in un voto da 0 a 100, la forza.</p><p>La direzione è una stima: se il prezzo chiude in alto la leggo come ingresso, se chiude in basso come uscita. Nei giorni delle trimestrali abbasso il voto, perché lì il volume è normale. Conosco solo l’ultima e la prossima: le più vecchie possono sembrare impronte.</p><p>Il «prezzo medio degli ingressi» è il prezzo medio delle giornate riconosciute come ingresso: non è il prezzo vero di un fondo.</p><p>Restano invisibili gli scambi fuori Borsa, le opzioni e i nomi di chi compra. Bitcoin, fondi e metalli non ci sono, perché manca il volume o significa altro.</p></details></div>`;
  $('wh-s').value = s.n; el.querySelectorAll('details').forEach((x, k) => { if (op[k]) x.open = true; }); whPlot(cur);
}
const whGo = (o, top) => { Object.assign(whO, o); whKeep(); const y = scrollY; istituzioni(); if (top) $('wh-t').scrollIntoView({ block: 'start' }); else scrollTo(0, y); };
async function whWeb() {
  if (whBusy) return; const s = D.stocks.find(q => q.n === $('wh-s').value); if (!s) return; whBusy = s.n; whMsg = `Claude cerca le dichiarazioni dei fondi su ${s.n}…`; whGo({ n: s.n });
  try {
    const w = await askWeb(`Oggi è il ${today()}. Cerca sul web le ultime dichiarazioni 13F alla SEC sul titolo ${s.n} (${s.tk}): quanti fondi istituzionali hanno aperto o aumentato la posizione e quanti l'hanno ridotta o chiusa nel trimestre più recente. Siti utili: holdingsintel.com, quiverquant.com, walletinvestor.com, marketbeat.com. I due numeri devono venire dalla stessa pagina e dallo stesso trimestre. Se il titolo non è quotato negli Stati Uniti o non trovi i numeri usa null. Aggiungi fino a 3 movimenti grandi di fondi noti, solo se letti nelle pagine, in italiano e brevi. Rispondi solo con JSON: {"q":"3º trimestre 2026","b":numero compratori,"s":numero venditori,"t":["Fondo X +20%"],"u":"https://... pagina dei numeri"}`), o = w.v, x = { q: String(o.q || '').slice(0, 40), b: o.b, s: o.s, t: (Array.isArray(o.t) ? o.t : []).filter(q => typeof q === 'string').slice(0, 3).map(q => q.slice(0, 90)), u: o.u, at: today() + 'T' + new Date().toISOString().slice(11, 19) };
    if (typeof x.b !== 'number' || typeof x.s !== 'number') throw new Error('nessun dato trovato, succede con i titoli non quotati negli Stati Uniti'); if (!whOk(x) || !w.ok(x.u)) throw new Error('la fonte trovata non è verificabile'); whU.f[s.n] = x; whSave(); whMsg = `Aggiornato: ${s.n}.`;
  } catch (e) { whMsg = 'Ricerca non riuscita: ' + why(e) + '.'; } whBusy = ''; if (page === 'istituzioni') whGo({});
}
document.addEventListener('change', e => { if (e.target.id === 'wh-s') whGo({ n: e.target.value }); const k = e.target.dataset && e.target.dataset.whp; if (k) { const off = e.target.checked ? whO.off.filter(q => q !== k) : [...whO.off, k]; if (off.length === WHP.length) { e.target.checked = true; return; } whGo({ off }); } });
document.addEventListener('click', e => { if (!e.target.closest) return; const f = e.target.closest('[data-whf]'); if (f) { const k = f.dataset.whf, y = +f.dataset.y; whU.fb[k] = [whU.fb[k] && whU.fb[k][0] === y ? 2 : y, new Date().toISOString()]; whSave(); return whGo({}); } if (e.target.id === 'wh-w') return whWeb(); if (e.target.id === 'wh-0') { for (const k in whU.fb) whU.fb[k] = [2, new Date().toISOString()]; whSave(); return whGo({}); } const t = e.target.closest('[data-wh]'); if (t) whGo({ n: t.dataset.wh }, 1); });
setTimeout(() => { try { whGot(JSON.parse(localStorage.getItem('pm-whu'))); } catch { } }, 0);
/* ---------- pagina Obbligazioni: rendimenti USA ed europei e movimento dei soldi tra azioni e obbligazioni ---------- */
// OB.s[chiave] = { d:[date], v:[valori] } ordinate; fl = flussi settimanali negli ETF USA (milioni di dollari) e BTP
let OB = null, obH = 30, obP = 252, obBusy = '', obMsg = '', obNext = 0, obRun = false, obLive = null; try { obH = +localStorage.getItem('pm-obh') || 30; } catch { }
const OBH = [[7, '1 settimana'], [30, '1 mese'], [91, '3 mesi'], [182, '6 mesi']], OBP = [[63, '3M'], [126, '6M'], [252, '1A'], [504, '2A'], [1260, '5A'], [99999, '10A']], dayS = k => new Date(k * 864e5).toISOString().slice(0, 10);
fetch('obbl.json').then(r => r.json()).then(v => {
  const S = {}, put = (b, dd, s) => { let t = b; const D0 = [t, ...dd.map(k => t += k)].map(dayS); for (const k in s) { const d = [], x = []; s[k].forEach((q, i) => { if (q != null) { d.push(D0[i]); x.push(q); } }); S[k] = { d, v: x }; } };
  put(v.b, v.d, v.s); put(v.p.b, v.p.d, v.p.s); for (const k in v.m) { const d = Object.keys(v.m[k]).sort(); S['m' + k] = { d, v: d.map(x => v.m[k][x]) }; }
  OB = { s: S, sig: v.sig, bt: v.bt, fl: obFl ? obFlMix(v.fl, obFl) : v.fl }; try { obAdd(JSON.parse(localStorage.getItem('pm-ob'))); } catch { } if (page === 'obbligazioni') obbligazioni();
}).catch(() => { });
let obFl = null; const obFlMix = (a, b) => ({ at: b.at > a.at ? b.at : a.at, w: { ...a.w, ...b.w }, btp: b.btp && (!a.btp || b.btp.d > a.btp.d) ? b.btp : a.btp });
function obFlOk(x) { if (!x || typeof x !== 'object' || typeof x.at !== 'string') return null; const w = {}; for (const d in x.w || {}) if (isD(d) && Array.isArray(x.w[d]) && x.w[d].slice(0, 2).every(q => typeof q === 'number' && Math.abs(q) < 5e5)) w[d] = x.w[d].slice(0, 4).map(q => typeof q === 'number' ? q : null); const b = x.btp; return { at: x.at, w, btp: b && isD(b.d) && b.v > -1 && b.v < 15 ? { d: b.d, v: +b.v, s: +b.s || null, src: String(b.src || '').slice(0, 60), u: okUrl(b.u) ? b.u : '' } : null }; }
function obGot(x) { x = obFlOk(x); if (!x) return; obFl = obFl ? obFlMix(obFl, x) : x; if (OB) OB.fl = obFlMix(OB.fl, obFl); if (page === 'obbligazioni') obbligazioni(); }
function obAdd(m) { if (!m || !OB) return 0; let k = 0; for (const n in m) { const s = OB.s[n]; if (!s) continue; const M0 = new Map(s.d.map((d, i) => [d, s.v[i]])); for (const [d, v] of m[n]) if (isD(d) && typeof v === 'number' && isFinite(v) && M0.get(d) !== v) { M0.set(d, v); k++; } const d = [...M0.keys()].sort(); OB.s[n] = { d, v: d.map(x => M0.get(x)) }; } return k; }
const obI = (s, d) => { let a = 0, b = s.d.length - 1, r = -1; while (a <= b) { const m = a + b >> 1; if (s.d[m] <= d) { r = m; a = m + 1; } else b = m - 1; } return r; }, obAt = (k, d) => { const s = OB.s[k], i = s ? obI(s, d) : -1; return i < 0 ? null : s.v[i]; }, obL = k => { const s = OB.s[k]; return s && s.v.length ? s.v[s.v.length - 1] : null; }, obD = k => { const s = OB.s[k]; return s && s.d.length ? s.d[s.d.length - 1] : null; };
const obBack = (d, g) => new Date(Date.parse(d + 'T12:00Z') - g * 864e5).toISOString().slice(0, 10), clip = x => Math.max(-1, Math.min(1, x));
// movimento di azioni e obbligazioni (cedole stimate incluse) in un'area
function obMove(z, T, g) { const [a, b, y] = z === 'us' ? ['spy', 'agg', 'u10'] : ['sxxp', 'ieag', 'e10'], d = obBack(T, g), A0 = obAt(a, d), B0 = obAt(b, d), A1 = obAt(a, T), B1 = obAt(b, T), Y = obAt(y, d); if (!A0 || !B0 || !A1 || !B1) return null; return { a: A1 / A0 - 1, b: B1 / B0 - 1 + (Y || 0) / 100 * g / 365 }; }
function obScore(T, g, flussi) {
  const U = obMove('us', T, g), E = obMove('eu', T, g), h1 = obAt('hyu', T), h0 = obAt('hyu', obBack(T, g)), P = [];
  if (U) P.push({ k: 'us', n: 'Azioni e obbligazioni USA', v: clip((U.a - U.b) / OB.sig.us[g] / 1.5), t: `S&amp;P 500 ${pct(U.a)}, obbligazioni ${pct(U.b)}` });
  if (E) P.push({ k: 'eu', n: 'Azioni e obbligazioni europee', v: clip((E.a - E.b) / OB.sig.eu[g] / 1.5), t: `STOXX 600 ${pct(E.a)}, obbligazioni ${pct(E.b)}` });
  if (h1 != null && h0 != null && OB.s.hyu.d[0] <= obBack(T, g)) P.push({ k: 'hy', n: 'Fiducia nelle aziende fragili', v: clip(-(h1 - h0) / OB.sig.hy[g] / 1.5), t: `premio di rischio da ${nf(h0)} a ${nf(h1)} punti: ${Math.abs(h1 - h0) < .05 ? 'fermo' : h1 < h0 ? 'chi investe ha meno paura' : 'chi investe ha più paura'}` });
  if (flussi) { const F = obFlux(); if (F) P.push({ k: 'fl', n: 'Soldi nuovi negli ETF USA', v: F.v, t: `${pct(F.q, 0, false)} alle obbligazioni, nel 2025 era il 30%` }); }
  return { v: P.length ? avg(P.map(x => x.v)) * 100 : null, P, U, E };
}
function obFlux() { const w = OB.fl.w, L = Object.keys(w).sort().slice(-5); if (!L.length) return null; const e = L.reduce((t, d) => t + w[d][0], 0), b = L.reduce((t, d) => t + w[d][1], 0); return { L, e, b, q: b / (Math.abs(e) + Math.abs(b)), v: e <= 0 ? b > 0 ? -1 : 0 : b <= 0 ? 1 : clip((.3 - b / (e + b)) / .3) }; }
const obSay = v => v == null ? 'Dati non disponibili' : v >= 45 ? 'I soldi vanno verso le azioni' : v >= 15 ? 'Leggera preferenza per le azioni' : v > -15 ? 'Nessuna direzione chiara' : v > -45 ? 'Leggera preferenza per le obbligazioni' : 'I soldi vanno verso le obbligazioni';
const QD = { 'A+B+': ['Soldi in entrata ovunque', 'salgono sia le azioni sia le obbligazioni'], 'A+B-': ['Verso le azioni', 'le azioni salgono e le obbligazioni scendono'], 'A-B+': ['Verso le obbligazioni', 'le azioni scendono e le obbligazioni salgono'], 'A-B-': ['Via da entrambe', 'scendono tutte e due: spesso per paura dei tassi o ricerca di liquidità'] }, obQ = m => (m.a > 0 ? 'A+' : 'A-') + (m.b > 0 ? 'B+' : 'B-');
function obMap(U, E) {
  const W = 420, H = 320, mx = Math.max(.01, ...[U, E].filter(Boolean).flatMap(m => [Math.abs(m.a), Math.abs(m.b) * 2])) * 1.25, X = b => W / 2 + b * 2 / mx * (W / 2 - 14), Y = a => H / 2 - a / mx * (H / 2 - 14), q = (x, y, t, an) => `<text x="${x}" y="${y}" text-anchor="${an}">${t}</text>`;
  const p = (m, n, c) => { if (!m) return ''; const x = X(m.b), y = Y(m.a), r = x > W - 90; return `<circle cx="${x}" cy="${y}" r="8" fill="${c}"/><text x="${x + (r ? -13 : 13)}" y="${y + 5}" text-anchor="${r ? 'end' : 'start'}" class="n">${n}</text>`; };
  return `<svg class="obm" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mappa: azioni in verticale, obbligazioni in orizzontale"><rect x="0" y="0" width="${W / 2}" height="${H / 2}" fill="var(--up)" opacity=".09"/><rect x="${W / 2}" y="${H / 2}" width="${W / 2}" height="${H / 2}" fill="#8ab4f8" opacity=".13"/><rect x="0" y="${H / 2}" width="${W / 2}" height="${H / 2}" fill="var(--dn)" opacity=".09"/><path d="M${W / 2} 0V${H}M0 ${H / 2}H${W}" stroke="var(--mid)"/>${q(10, 22, 'Verso le azioni', 'start')}${q(W - 10, 22, 'Entrata ovunque', 'end')}${q(10, H - 12, 'Via da entrambe', 'start')}${q(W - 10, H - 12, 'Verso le obbligazioni', 'end')}${p(U, 'USA', '#f4f4f4')}${p(E, 'Europa', '#ffc24b')}</svg><p class="xs mut">In alto le azioni salgono, a destra salgono le obbligazioni.</p>`;
}
const OBR = [['USA 3 mesi', 'u3m'], ['USA 2 anni', 'u2'], ['USA 10 anni', 'u10'], ['USA 30 anni', 'u30'], ['USA 10 anni al netto dell’inflazione', 'ur'], ['Europa AAA 2 anni', 'e2'], ['Europa AAA 10 anni', 'e10'], ['Tutta l’area euro 10 anni', 't10'], ['Italia, BTP 10 anni (media mensile)', 'mIT'], ['Premio aziende fragili USA', 'hyu'], ['Premio aziende fragili Europa', 'hye']];
const bp = v => v == null ? '–' : `${nf(v * 100, 0, { signDisplay: 'exceptZero' })}`;
function obSens() { // quanto si muove ogni titolo quando il rendimento decennale cambia, ultimo anno, a passi di 5 sedute
  const R = []; for (const s of own()) { const h = D.hist[s.n]; if (!h || h.c.length < 150) continue; const k = /^(BIT|EPA|ETR|AMS|BME)/.test(s.tk || '') ? 'e10' : 'u10', x = [], y = []; for (let i = h.c.length - 1; i >= 5 && x.length < 50; i -= 5) { const a = obAt(k, h.d[i]), b = obAt(k, h.d[i - 5]); if (a == null || b == null) continue; x.push(a - b); y.push(h.c[i] / h.c[i - 5] - 1); } if (x.length < 25) continue; const mx = avg(x), my = avg(y); let sxy = 0, sxx = 0, syy = 0; x.forEach((v, i) => { sxy += (v - mx) * (y[i] - my); sxx += (v - mx) ** 2; syy += (y[i] - my) ** 2; }); R.push({ s, b: sxy / sxx * .25, r: sxy / Math.sqrt(sxx * syy), k }); }
  return R.sort((a, b) => a.b - b.b);
}
function obbligazioni() {
  const el = $('p-obbligazioni'); if (!OB) { el.innerHTML = '<p>Carico i rendimenti…</p>'; return; }
  const T = [obD('spy'), obD('sxxp')].sort()[1], S = obScore(T, obH, true), v = S.v, hn = OBH.find(x => x[0] === obH)[1], F = obFlux(), u = obL('u10'), eu = obL('e10'), dU = u - obAt('u10', obBack(obD('u10'), 30)), dE = eu - obAt('e10', obBack(obD('e10'), 30)), B = OB.fl.btp;
  const verso = x => Math.abs(x) < .05 ? 'è fermo' : x > 0 ? 'sale' : 'scende', sens = obSens(), pf = sens.reduce((t, x) => t + (x.s.val || 0), 0), tot = pf ? sens.reduce((t, x) => t + x.b * (x.s.val || 0), 0) / pf : null;
  const ey = PE.sp && PE.sp.f ? 100 / PE.sp.f : null, pr = ey != null ? ey - u : null, qU = S.U && obQ(S.U), qE = S.E && obQ(S.E), bk = obH <= 30 ? '4' : '13', mxF = Math.max(...F.L.flatMap(d => OB.fl.w[d].slice(0, 2).map(Math.abs)));
  el.innerHTML = `<div><div class="head"><h2>Dove si muovono i soldi</h2>${seg('ob-h', OBH, obH)}</div>
  <p class="big">${obSay(v)}</p><div class="obg" role="img" aria-label="Indice ${nf(v, 0)} su una scala da -100 a 100"><b style="left:${(v + 100) / 2}%"></b></div><div class="lab2"><span style="left:0">obbligazioni</span><span style="left:50%;transform:translateX(-50%)">equilibrio</span><span style="left:100%;transform:translateX(-100%)">azioni</span></div>
  <p style="max-width:80ch;margin-top:14px">Indice <b>${nf(v, 0, { signDisplay: 'exceptZero' })}</b> su una scala da −100 a +100, nell’orizzonte di ${hn}. ${qU ? `Negli Stati Uniti ${QD[qU][1]}` : ''}${qE ? `${qU ? '; in Europa' : 'In Europa'} ${qE === qU ? 'succede lo stesso' : QD[qE][1]}` : ''}.</p></div>
  <div class="two"><div><h3>La mappa</h3>${obMap(S.U, S.E)}</div><div><h3>Da cosa nasce l’indice</h3><p class="xs mut">${S.P.length} misure con lo stesso peso. A destra verso le azioni, a sinistra verso le obbligazioni</p>${barre(S.P.map(x => [`${x.n}<br><span class="xs mut">${x.t}</span>`, x.v, `<b>${nf(x.v * 100, 0, { signDisplay: 'exceptZero' })}</b>`]).concat([]))}<p class="sm mut" style="margin-top:10px">Un indice alto non vuol dire che conviene comprare azioni: descrive cosa è già successo.</p></div></div>
  <div><h3>L’indice negli ultimi due anni</h3><p class="xs mut">sopra lo zero verso le azioni, sotto verso le obbligazioni. Senza i flussi, che hanno poche settimane di storia</p><div class="chart" id="o-i"></div></div>
  <div><div class="head"><h2>I rendimenti</h2>${seg('ob-p', OBP, obP)}</div><p style="max-width:80ch;margin-bottom:12px">Il decennale americano ${verso(dU)} (<b>${nf(u)}%</b>, ${bp(dU)} centesimi di punto in un mese), quello europeo ${verso(dE)} (<b>${nf(eu)}%</b>, ${bp(dE)}). <span class="mut">Quando il rendimento sale, il prezzo delle obbligazioni già emesse scende: di solito vuol dire che vengono vendute.</span></p>
  <p class="sm key"><span><i></i>USA 10 anni</span><span style="color:#ffc24b"><i></i>Europa AAA 10 anni (circa il Bund)</span><span style="color:#8ab4f8"><i></i>tutta l’area euro 10 anni</span><span style="color:var(--mut)"><i style="border-top-style:dashed"></i>USA 2 anni</span></p><div class="chart" id="o-y"></div></div>
  <div class="tiles">${tile('BTP 10 anni', nf(B.v) + '%', `${dmy(B.d)}, ${B.u ? `<a style="color:inherit" href="${esc(B.u)}" target="_blank" rel="noopener">${esc(B.src)}</a>` : esc(B.src)}`)}${tile('Spread BTP-Bund', B.s ? nf(B.s, 0) + ' punti' : '–', B.s == null ? '' : B.s < 100 ? 'basso' : B.s < 200 ? 'sotto controllo' : 'alto')}${tile('Curva USA, 10 meno 2 anni', bp(u - obL('u2')) + ' cent.', u < obL('u2') ? 'invertita: spesso precede le recessioni' : u - obL('u2') < .5 ? 'quasi piatta' : 'normale')}${tile('Curva Europa, 10 meno 2 anni', bp(eu - obL('e2')) + ' cent.', eu < obL('e2') ? 'invertita' : eu - obL('e2') < .5 ? 'quasi piatta' : 'normale')}${tile('Rendimento reale USA', nf(obL('ur')) + '%', obL('ur') > 2 ? 'alto: le obbligazioni competono con le azioni' : obL('ur') > 1 ? 'medio' : 'basso')}</div>
  <div>${tbl('obr', [['Rendimento', x => x[0], null], ['Adesso', x => nf(obL(x[1])) + '%', x => obL(x[1]), 'r'], ...[['1 settimana', 7], ['1 mese', 30], ['1 anno', 365]].map(([l, g]) => [l, x => x[1] === 'mIT' && g < 30 ? '–' : bp(obL(x[1]) - obAt(x[1], obBack(obD(x[1]), g))), x => obL(x[1]) - obAt(x[1], obBack(obD(x[1]), g)), 'r']), ['Tra minimo e massimo', x => { const s = OB.s[x[1]].v, lo = Math.min(...s), hi = Math.max(...s); return `<span title="da ${nf(lo)} a ${nf(hi)}">${pct((obL(x[1]) - lo) / (hi - lo), 0, false)}</span>`; }, null, 'r'], ['Dato del', x => x[1] === 'mIT' ? obD(x[1]).slice(5, 7) + '/' + obD(x[1]).slice(0, 4) : dmy(obD(x[1])), null, 'r']], OBR.filter(x => OB.s[x[1]]), { name: 'Rendimenti' })}<p class="xs mut" style="margin-top:6px">Variazioni in centesimi di punto (100 = 1%). «Tra minimo e massimo»: 0% è il punto più basso degli ultimi dieci anni, 100% il più alto; per i premi delle aziende fragili, degli ultimi tre.</p></div>
  <div><div class="head"><h2>I flussi veri: ETF americani</h2><button class="btn ghost" id="ob-w" ${obBusy ? 'disabled' : ''}>${obBusy ? 'Cerco…' : 'Aggiorna flussi e BTP dal web'}</button></div><p class="sm mut" role="status">${esc(obMsg)}</p><p style="max-width:80ch;margin-bottom:12px">Nelle ultime ${F.L.length} settimane sono entrati <b>${nf(F.e / 1e3, 0)} miliardi</b> di dollari negli ETF di azioni e <b>${nf(F.b / 1e3, 0)} miliardi</b> in quelli di obbligazioni: alle obbligazioni è andato il ${pct(F.q, 0, false)}, contro il 30% circa di tutto il 2025. ${F.v > .2 ? 'I soldi nuovi preferiscono le azioni.' : F.v < -.2 ? 'I soldi nuovi preferiscono le obbligazioni.' : 'La divisione è quella solita.'}</p>
  <p class="sm key"><span><i style="border-top-width:8px"></i>azioni</span><span style="color:#8ab4f8"><i style="border-top-width:8px"></i>obbligazioni</span></p><div class="obf">${Object.keys(OB.fl.w).sort().slice(-12).reverse().map(d => { const w = OB.fl.w[d], r = (x, c) => `<span class="obb"><i style="width:${Math.abs(x) / mxF * 100}%;background:${x < 0 ? 'var(--dn)' : c}"></i><b>${nf(x / 1e3, 1, { signDisplay: 'exceptZero' })}</b></span>`; return `<div><span class="mut">al ${dm(d)}</span><div>${r(w[0], 'var(--ink)')}${r(w[1], '#8ab4f8')}</div></div>`; }).join('')}</div><p class="xs mut" style="margin-top:8px">Miliardi di dollari a settimana. Fonte: Investment Company Institute. Contano solo i fondi quotati USA: i fondi comuni tradizionali perdono soldi da anni anche per motivi tecnici. Per l’Europa non esiste un dato settimanale gratuito.</p></div>
  ${pr != null ? `<div>${h2('Chi rende di più?')}<div class="tiles">${tile('Utili dell’S&P 500 sul prezzo', nf(ey, 1) + '%', `P/E atteso ${nf(PE.sp.f, 1)}, dato del ${dmy(PE.sp.d)}`)}${tile('Titolo di Stato USA 10 anni', nf(u, 1) + '%', 'quasi senza rischio, se tenuto a scadenza')}${tile('Premio delle azioni', nf(pr, 1, { signDisplay: 'exceptZero' }) + ' punti', pr < 1 ? 'molto sottile' : pr < 3 ? 'medio' : 'ampio')}</div><p style="max-width:80ch;margin-top:10px">${pr < 1 ? 'Le azioni offrono poco più di un titolo di Stato: in questi casi chi investe ha un motivo in più per guardare alle obbligazioni.' : pr < 3 ? 'Le azioni offrono un compenso normale per il rischio in più.' : 'Le azioni offrono molto più dei titoli di Stato.'} <span class="mut">Gli utili possono crescere, la cedola no: il confronto è solo indicativo.</span></p></div>` : ''}
  <div>${h2('E il tuo portafoglio?', 'se il decennale sale di 0,25 punti')}${sens.length ? `<p style="max-width:80ch;margin-bottom:10px">Stando all’ultimo anno, a un aumento di 0,25 punti in una settimana corrisponde per i tuoi titoli un movimento medio di <b>${pct(tot, 1)}</b>${tot != null ? `, circa ${eur(tot * pf)}` : ''}.</p>${tbl('obs', [['Titolo', x => esc(x.s.n), x => x.s.n], ['Movimento tipico', x => chg(x.b), x => x.b, 'r'], ['Legame', x => Math.abs(x.r) < .2 ? '<span class="mut">nessun legame chiaro</span>' : Math.abs(x.r) < .4 ? 'debole' : 'evidente', x => Math.abs(x.r), 'l'], ['Tassi usati', x => x.k === 'u10' ? 'USA' : 'Europa', x => x.k]], sens, { name: 'Sensibilità ai tassi', attr: x => `data-s="${esc(x.s.n)}"` })}<p class="xs mut" style="margin-top:6px">Conta soprattutto la colonna «Legame»: se non è chiaro, il movimento può essere un caso.</p>` : '<p class="mut">Mancano le serie storiche.</p>'}</div>
  <div>${h2('Cosa è successo dopo, negli ultimi dieci anni', `movimento di ${bk === '4' ? 'un mese' : 'tre mesi'}, poi i 3 mesi seguenti`)}${tbl('obt', [['Situazione', x => x.t, null], ['Settimane', x => nf(x.u[0], 0), null, 'r'], ['S&P 500 dopo', x => chg(x.u[1]), null, 'r'], ['Volte in salita', x => pct(x.u[2], 0, false), null, 'r'], ['STOXX 600 dopo', x => chg(x.e[1]), null, 'r'], ['Volte in salita', x => pct(x.e[2], 0, false), null, 'r']], ['A+B+', 'A+B-', 'A-B+', 'A-B-', 'tutti'].map(k => ({ t: k === 'tutti' ? '<span class="mut">Una settimana qualsiasi</span>' : QD[k][0] + (k === qU ? ' <span class="xs mut">USA adesso</span>' : '') + (k === qE ? ' <span class="xs mut">Europa adesso</span>' : ''), u: OB.bt['USA' + bk][k], e: OB.bt['EUROPA' + bk][k] })), { name: 'Cosa è successo dopo' })}<p class="sm" style="max-width:80ch;margin-top:8px"><b>La sorpresa:</b> dopo le fasi in cui i soldi andavano <b>verso le obbligazioni</b>, le azioni sono salite più spesso del solito. Quando lo spostamento si vede, spesso la paura è già nei prezzi. <span class="mut">Le settimane vicine si somigliano, quindi i casi davvero diversi sono pochi, e in questi dieci anni le azioni sono quasi sempre salite: non è una regola.</span></p></div>
  <p class="sm mut" id="o-st">${obStat()}</p><p class="xs mut">Fonti: Federal Reserve di St. Louis, BCE, Google Finance (ETF SPY, AGG, IEAG e indice STOXX 600), ICI. Le obbligazioni sono misurate con fondi che contengono titoli di Stato e di aziende; le cedole sono stimate. È una fotografia, non un consiglio.</p>`;
  const y = OB.s.u10, i0 = Math.max(0, y.d.length - obP), dd = y.d.slice(i0), st0 = Math.max(1, Math.floor(dd.length / 700)), ds = dd.filter((_, i) => (dd.length - 1 - i) % st0 === 0), L = k => ds.map(d => obAt(k, d)), my = d => d.slice(5, 7) + '/' + d.slice(0, 4);
  chart('o-y', { t: 'Rendimenti', d: ds, dl: obP > 200 ? my : null, l: [{ v: L('u2'), n: 'USA 2', c: 'var(--mut)', dash: '4 3', w: 1.25 }, { v: L('t10'), n: 'Area euro 10', c: '#8ab4f8', w: 1.5 }, { v: L('e10'), n: 'Europa AAA 10', c: '#ffc24b', w: 2 }, { v: L('u10'), n: 'USA 10', w: 2 }], f: x => nf(x) + '%', h: innerWidth > 900 ? 340 : 260, grid: 6 });
  const q = OB.s.spy.d.filter(d => d >= obBack(OB.s.spy.d[0], -obH)), z = q.map(d => obScore(d, obH, false).v); chart('o-i', { t: 'Indice', d: q, dl: my, l: [{ v: z, n: 'Indice', w: 1.75 }], refs: [0], lim: [-100, 100], ax: [-100, -50, 0, 50, 100], zone: [[0, 100, 'var(--up)'], [-100, 0, '#8ab4f8']], f: x => nf(x, 0), h: 220 });
}
const obStat = () => { const d = obD('u10'), e = obD('e10'); return `Rendimenti USA al ${dmy(d)}, europei al ${dmy(e)}, Borse al ${dmy(obD('spy'))}. ${obRun ? 'Aggiorno…' : obLive ? 'Controllati oggi alle ' + obLive + '.' : 'Si aggiornano da soli quando apri la pagina.'}`; };
/* aggiornamento: ultimi 45 giorni dal foglio di supporto */
const OBC = [['u3m', 0], ['u2', 2], ['u10', 4], ['u30', 6], ['ur', 8], ['hyu', 10], ['hye', 12], ['e10', 14], ['e2', 16], ['t10', 18], ['spy', 23], ['agg', 25], ['tlt', 27], ['sxxp', 29], ['ieag', 31]];
function obParse(R) {
  const dt = x => { x = String(x || ''); if (/^\d{5}$/.test(x)) return xlD(x); const m = /^(\d\d)\/(\d\d)\/(\d{4})/.exec(x); return m ? `${m[3]}-${m[2]}-${m[1]}` : isD(x) ? x : null; }, nu = x => { x = String(x ?? '').trim(); if (!/^-?[\d.]*,?\d+$/.test(x)) return null; const v = +x.replace(/\./g, '').replace(',', '.'); return isFinite(v) ? v : null; }, o = {};
  for (const [k, c] of OBC) { const a = []; for (const r of R.slice(1)) { const d = dt(r[c]), v = nu(r[c + 1]); if (d && v != null && (c < 20 ? v > -3 && v < 40 : v > 0)) a.push([d, k[0] === 'e' || k === 't10' ? +v.toFixed(3) : v]); } if (a.length) o[k] = a; }
  for (const r of R.slice(1)) { const d = dt(r[21]), v = nu(r[22]); if ((r[20] === 'IT' || r[20] === 'DE') && d && v != null) (o['m' + r[20]] = o['m' + r[20]] || []).push([d, v]); } return o;
}
async function obSync() {
  if (obRun || !OB || !D || page !== 'obbligazioni' || document.hidden || Date.now() < obNext) return; obRun = true; obNext = Date.now() + 18e5; let k = 0;
  try { const mcp = await limit(use, 20000).catch(() => null); if (!mcp) throw 0; const R = rowsOf(await limit(mcp.callTool(GS, 'get_values', { spreadsheetId: EXID, range: "'Obbligazioni'!A1:AG50" }), 25000)) || [], o = obParse(R); // scarta serie che non combaciano con quelle note
    for (const n in o) { const s = OB.s[n], c = o[n].map(([d, v]) => [v, s && s.d.includes(d) ? s.v[s.d.indexOf(d)] : null]).filter(x => x[1] != null); if (!s || !c.length || med0(c.map(x => Math.abs(x[0] - x[1]) / Math.max(1, Math.abs(x[1])))) > .03) delete o[n]; }
    k = obAdd(o); if (Object.keys(o).length) { obLive = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }); try { localStorage.setItem('pm-ob', JSON.stringify(o)); } catch { } } else obNext = Date.now() + 12e4;
  } catch { obNext = Date.now() + 3e5; }
  obRun = false; if (page === 'obbligazioni') { if (k) { const y = scrollY; obbligazioni(); scrollTo(0, y); } else if ($('o-st')) $('o-st').textContent = obStat(); }
}
setInterval(obSync, 2e4);
async function obWeb() {
  if (obBusy) return; obBusy = '1'; obMsg = 'Claude cerca i flussi dell’ICI e il rendimento del BTP…'; obbligazioni();
  try {
    const w = await askWeb(`Oggi è il ${today()}. Cerca due cose sul web.\n1) La pagina "Release: Estimated ETF Net Issuance" dell'Investment Company Institute (ici.org/research/stats/etf_flows): copia per ogni settimana della tabella le righe Equity e Bond, in milioni di dollari.\n2) Il rendimento di chiusura più recente del BTP decennale e lo spread BTP-Bund in punti base.\nUsa solo numeri letti nelle pagine. Rispondi solo con JSON: {"w":[{"d":"AAAA-MM-GG fine settimana","e":numero Equity,"b":numero Bond}],"wu":"https://... pagina ICI","btp":{"d":"AAAA-MM-GG","v":rendimento in percento,"s":spread in punti,"src":"nome del sito","u":"https://..."}}. Metti null dove non trovi.`), o = [].concat(w.v)[0] || {}, x = { at: new Date().toISOString(), w: {}, btp: null };
    if (w.ok(o.wu)) for (const r of o.w || []) if (isD(r.d) && r.d <= today() && r.d > '2026-01-01' && typeof r.e === 'number' && typeof r.b === 'number') x.w[r.d] = [r.e, r.b]; if (o.btp && w.ok(o.btp.u) && isD(o.btp.d) && o.btp.d <= today() && o.btp.v > 0 && o.btp.v < 12) x.btp = o.btp;
    const n = Object.keys(x.w).filter(d => !OB.fl.w[d]).length; if (!Object.keys(x.w).length && !x.btp) throw new Error('le fonti trovate non sono verificabili'); obGot(x); obMsg = `${n ? `Aggiunte ${n} settimane nuove` : 'Nessuna settimana nuova'}${x.btp ? `, BTP al ${dmy(x.btp.d)}` : ''}.`; const m = JSON.stringify(obFl); try { localStorage.setItem('pm-obf', m); } catch { } if (ndb) ndb.doc('obbl/latest').set({ json: m }).catch(() => { });
  } catch (e) { obMsg = 'Ricerca non riuscita: ' + why(e) + '.'; } obBusy = ''; if (page === 'obbligazioni') obbligazioni();
}
setTimeout(() => { try { obGot(JSON.parse(localStorage.getItem('pm-obf'))); } catch { } }, 0);

/* ---------- Rotazione tra settori: gemella della pagina Obbligazioni ---------- */
const SUBR = [['obbligazioni', 'Obbligazioni'], ['rotazione', 'Rotazione settori']];
// [codice, nome, 1 = settore di rischio, -1 = difensivo, che cosa comprende]
const ROA = { us: { l: 'USA', n: 'Stati Uniti', c: [['xlk', 'Tecnologia', 1, 'chip, software, computer e telefoni. Per esempio NVIDIA, Apple, Microsoft'], ['xlc', 'Internet e media', 1, 'ricerca, social, film, videogiochi e telefonia. Per esempio Alphabet (Google), Meta, Netflix, Verizon'], ['xly', 'Shopping e auto', 1, 'spese che si possono rimandare: e-commerce, auto, viaggi, casa. Per esempio Amazon, Tesla, Home Depot'], ['xlf', 'Banche e finanza', 1, 'banche, carte, assicurazioni. Per esempio JPMorgan, Visa, Berkshire'], ['xli', 'Industria', 1, 'macchinari, aerei, difesa, trasporti. Per esempio Caterpillar, GE Aerospace, Boeing'], ['xlb', 'Chimica e metalli', 1, 'chimica, metalli, materiali da costruzione. Per esempio Linde, Nucor, Ecolab'], ['xle', 'Petrolio e gas', 0, 'estrazione, raffinazione, oleodotti. Per esempio Exxon, Chevron'], ['xlv', 'Sanità', -1, 'farmaci, ospedali, strumenti medici. Per esempio Eli Lilly, Johnson & Johnson'], ['xlp', 'Spesa quotidiana', -1, 'ciò che si compra sempre: cibo, bevande, detersivi. Per esempio Walmart, Procter & Gamble, Coca-Cola'], ['xlu', 'Elettricità e acqua', -1, 'bollette: le cosiddette utility. Per esempio NextEra, Constellation'], ['xlre', 'Immobiliare', 0, 'società che affittano immobili, torri e data center. Per esempio Prologis, Equinix']] },
  eu: { l: 'Europa', n: 'Europa', c: [['sx8p', 'Tecnologia', 1, 'chip e software. Per esempio ASML, SAP'], ['sx7p', 'Banche', 1, 'per esempio UniCredit, HSBC, Santander'], ['sxip', 'Assicurazioni', 0, 'per esempio Allianz, AXA, Generali'], ['sxnp', 'Industria', 1, 'macchinari, elettrificazione, aerei. Per esempio Siemens, Schneider Electric, Airbus'], ['sxop', 'Costruzioni', 1, 'cemento, materiali, infrastrutture. Per esempio Vinci, Saint-Gobain, Holcim'], ['sxpp', 'Miniere e metalli', 1, 'per esempio Rio Tinto, Glencore'], ['sxap', 'Auto', 1, 'per esempio Ferrari, BMW, Volkswagen'], ['sxep', 'Petrolio e gas', 0, 'per esempio Shell, TotalEnergies, Eni'], ['sxdp', 'Sanità', -1, 'per esempio AstraZeneca, Roche, Novo Nordisk'], ['sx3p', 'Cibo e bevande', -1, 'per esempio Nestlé, Danone'], ['sx6p', 'Elettricità e acqua', -1, 'per esempio Enel, Iberdrola'], ['sxkp', 'Telefonia', -1, 'solo compagnie telefoniche, niente social. Per esempio Deutsche Telekom, Orange']] }, my: { l: 'La mia lista', n: 'la tua lista', c: null } };
// gruppi della lista: più precisi dei settori della pagina Titoli, che restano come sono
const ROT = { 'Chip': [1, 'progettano o producono processori e altri chip'], 'Memorie e archiviazione': [1, 'chip di memoria, dischi e sistemi per salvare i dati'], 'Dispositivi e componenti': [1, 'telefoni, server, connettori, fibra ottica e chi li assembla'], 'Software': [1, 'programmi per aziende e persone, consulenza informatica'], 'Cybersecurity': [1, 'protezione di computer, reti e identità'], 'Cloud e data center AI': [1, 'affittano computer e spazi per l’intelligenza artificiale'], 'Social, ricerca e videogiochi': [1, 'vivono soprattutto di pubblicità, app e giochi'], 'E-commerce e consegne': [1, 'vendono o consegnano online'], 'Banche': [1, 'raccolgono depositi e prestano denaro'], 'Pagamenti, Borse e assicurazioni': [1, 'carte, pagamenti digitali e altri servizi finanziari'], 'Farmaci e biotech': [-1, 'scoprono e vendono medicine'], 'Strumenti e assistenza medica': [-1, 'macchinari, laboratori, assicurazioni sanitarie, distribuzione'], 'Elettrificazione': [1, 'reti elettriche, cavi, energia e raffreddamento per i data center'], 'Macchinari, trasporti e costruzioni': [1, 'macchine, logistica, climatizzazione, infrastrutture'], 'Aerospazio e difesa': [0, 'aerei, spazio e armamenti'], 'Petrolio e gas': [0, 'estrazione, raffinazione e piattaforme'], 'Solare e nucleare': [0, 'pannelli, uranio ed elettricità dal nucleare'], 'Elettricità e acqua': [-1, 'le bollette: servizi regolati e stabili'], 'Metalli e terre rare': [1, 'rame, acciaio, terre rare e magneti'], 'Chimica, agricoltura e cemento': [1, 'fertilizzanti, sementi, prodotti chimici, materiali da costruzione'], 'Consumi': [0, 'auto, lusso, bevande e cibo'] };
function roGrp(s) {
  const i = s.ind || '', t = r => r.test(i); switch (s.sec) {
    case 'Semiconduttori': return t(/memori/i) ? 'Memorie e archiviazione' : 'Chip'; case 'Hardware, Storage & Componenti': return t(/memori|hard disk|storage/i) ? 'Memorie e archiviazione' : 'Dispositivi e componenti';
    case 'Software & Servizi IT': return 'Software'; case 'Cloud AI & Data center': return 'Cloud e data center AI'; case 'Internet & Comunicazione': return t(/commerce|consegn/i) ? 'E-commerce e consegne' : 'Social, ricerca e videogiochi';
    case 'Finanza & Fintech': return t(/^banca/i) ? 'Banche' : 'Pagamenti, Borse e assicurazioni'; case 'Sanità': return t(/^(farmaceutica|biotech)/i) ? 'Farmaci e biotech' : 'Strumenti e assistenza medica';
    case 'Industriali & Elettrificazione': return t(/elettric|raffreddamento|impianti|cavi/i) ? 'Elettrificazione' : 'Macchinari, trasporti e costruzioni'; case 'Aerospazio & Difesa': return 'Aerospazio e difesa';
    case 'Energia': return t(/solar|uranio|nuclear/i) ? 'Solare e nucleare' : 'Petrolio e gas'; case 'Utility': return t(/nuclear/i) ? 'Solare e nucleare' : 'Elettricità e acqua'; case 'Materiali & Metalli': return t(/rame|acciaio|terre rare|metall|oro|litio|allumin/i) ? 'Metalli e terre rare' : 'Chimica, agricoltura e cemento'; } return s.sec;
}
const ROG = { 7: 5, 30: 21, 91: 63, 182: 126 };
let RO = null, roA = 'us', roH = 30, roRun = false, roNext = 0, roLive = null, roC = {}, roL = null, roLK = ''; try { const v = JSON.parse(localStorage.getItem('pm-roo')) || {}; if (ROA[v.a]) roA = v.a; if (ROG[v.h]) roH = v.h; } catch { }
fetch('settori.json').then(r => r.json()).then(v => { let t = v.b; const D0 = [t, ...v.d.map(k => t += k)].map(dayS), S = {}; for (const k in v.s) { const d = [], x = [], q = []; v.s[k].forEach((p, i) => { if (p != null) { d.push(D0[i]); x.push(p); q.push(v.v[k] ? v.v[k][i] || 0 : null); } }); S[k] = { d, v: x, q: v.v[k] ? q : null }; } RO = S; try { roAdd(JSON.parse(localStorage.getItem('pm-ro'))); } catch { } if (page === 'rotazione') rotazione(); }).catch(() => { });
function roAdd(m) { // unisce i dati nuovi; se un fondo viene frazionato riscala lo storico, se i numeri non tornano li scarta
  let k = 0; if (!m || !RO) return 0; for (const n in m) { const s = RO[n]; if (!s || !Array.isArray(m[n])) continue; const N = m[n].filter(x => isD(x[0]) && x[1] > 0), at = new Map(s.d.map((d, i) => [d, i])), r = N.filter(x => at.has(x[0])).map(x => x[1] / s.v[at.get(x[0])]); if (r.length < 3) continue; const z = med0(r); if (Math.abs(z - 1) > .02) { if (Math.max(...r) / Math.min(...r) > 1.02) continue; s.v = s.v.map(x => x * z); } const M0 = new Map(s.d.map((d, i) => [d, [s.v[i], s.q ? s.q[i] : null]])); for (const [d, p, q] of N) { const o = M0.get(d); if (!o || Math.abs(o[0] / p - 1) > 1e-5) k++; M0.set(d, [p, s.q ? q || (o && o[1]) || 0 : null]); } const d = [...M0.keys()].sort(); RO[n] = { d, v: d.map(x => M0.get(x)[0]), q: s.q ? d.map(x => M0.get(x)[1]) : null }; } if (k) roC = {}; return k;
}
function roMy() { // un indice per ogni settore della lista: media dei movimenti giornalieri dei titoli, soldi scambiati in euro
  const key = xv + '|' + D.stocks.length + '|' + Object.keys(D.hist).length; if (roL && roLK === key) return roL; const G = {}; for (const s of D.stocks) { const h = D.hist[s.n]; if (s.type !== 'Azione' || !h || h.c.length < 150) continue; const gn = roGrp(s), g = G[gn] = G[gn] || { n: 0, m: {} }, fx = s.pe > 0 && s.p > 0 ? s.pe / s.p : 1; g.n++; for (let i = 1; i < h.c.length; i++) { const o = g.m[h.d[i]] = g.m[h.d[i]] || [0, 0, 0, 0], r = Math.log(h.c[i] / h.c[i - 1]); if (!isFinite(r)) continue; o[0] += r; o[1]++; const e = h.v && h.v[i] > 0 ? h.v[i] * h.c[i] * fx : 0; o[2] += e; o[3] += r >= 0 ? e : -e; } }
  const c = [], S = {}; for (const n in G) { const g = G[n]; if (g.n < 3) continue; let v = 100; const d = Object.keys(g.m).sort().filter(x => g.m[x][1] >= g.n / 2); S[n] = { d, v: d.map(x => v *= Math.exp(g.m[x][0] / g.m[x][1])), t: d.map(x => g.m[x][2]), u: d.map(x => g.m[x][3]) }; c.push([n, n, (ROT[n] || [0])[0], (ROT[n] || [0, ''])[1]]); } roLK = key; roC = {}; return roL = { S, c };
}
function roGrid(a) { // tabella giorni × settori, con prezzi allineati e soldi in acquisto o in vendita
  if (roC[a] && (a !== 'my' || roLK === xv + '|' + D.stocks.length + '|' + Object.keys(D.hist).length)) return roC[a]; const c = a === 'my' ? roMy().c : ROA[a].c.filter(x => RO[x[0]]), S = a === 'my' ? roL.S : RO, cnt = {}; for (const x of c) for (const d of S[x[0]].d) cnt[d] = (cnt[d] || 0) + 1; const d = Object.keys(cnt).filter(x => cnt[x] >= c.length * .7).sort(), P = [], U = [], T = [], fl = a !== 'eu';
  for (const [k] of c) { const s = S[k], at = new Map(s.d.map((x, i) => [x, i])); let l = null, i0; const p = [], u = [], t = []; for (const x of d) { const i = at.get(x), v = i == null ? null : s.v[i]; if (fl) { let e = 0, g = 0; if (i != null) { if (s.t) { e = s.t[i]; g = s.u[i]; } else if (i) { e = (s.q[i] || 0) * v; g = v >= s.v[i - 1] ? e : -e; } } t.push((t[t.length - 1] || 0) + e); u.push((u[u.length - 1] || 0) + g); } if (v != null) l = v; p.push(l); } P.push(p); U.push(u); T.push(t); }
  return roC[a] = { c, d, P, U, T, fl, sg: {} };
}
const roRel = (G, i, h) => { if (i < h) return null; const r = G.P.map(p => p[i] && p[i - h] ? p[i] / p[i - h] - 1 : null), o = r.filter(x => x != null), m = avg(o); return { r, m, e: r.map(x => x == null ? null : x - m) }; };
const roFlow = (G, i, h) => { if (!G.fl || i < h) return null; const f = G.P.map((_, k) => { const t = G.T[k][i] - G.T[k][i - h]; return t > 0 ? (G.U[k][i] - G.U[k][i - h]) / t : null; }), o = f.filter(x => x != null); if (!o.length) return null; const m = avg(o); return f.map(x => x == null ? null : x - m); };
const roSp = (G, e) => { const q = z => avg(G.c.map((c, k) => c[2] === z ? e[k] : null).filter(x => x != null).concat([])); return G.c.some(c => c[2] > 0) && G.c.some(c => c[2] < 0) ? q(1) - q(-1) : null; };
function roSig(G, h) { if (G.sg[h]) return G.sg[h]; let a = 0, n = 0, b = 0, m = 0, s = 0, z = 0; for (let i = G.d.length - 1; i >= h; i -= 5) { const R = roRel(G, i, h), F = roFlow(G, i, h); R.e.forEach(x => { if (x != null) { a += x * x; n++; } }); if (F) F.forEach(x => { if (x != null) { b += x * x; m++; } }); const p = roSp(G, R.e); if (p != null) { s += p * p; z++; } } return G.sg[h] = { r: Math.sqrt(a / n) || .01, f: m ? Math.sqrt(b / m) : null, s: z ? Math.sqrt(s / z) : null }; }
function roNow(G, h) {
  const i = G.d.length - 1, R = roRel(G, i, h); if (!R) return null; const F = roFlow(G, i, h), s = roSig(G, h), t = Math.max(2, Math.round(h / 3)), Q = roRel(G, i, t), L = G.c.map((c, k) => { const e = R.e[k], f = F ? F[k] : null, v = [clip(e / s.r / 1.5)]; if (f != null) v.push(clip(f / s.f / 1.5)); return { k: c[0], n: c[1], z: c[2], w: c[3], r: R.r[k], e, f, a: Q.e[k] - e * t / h, v: avg(v) * 100, j: k }; }).filter(x => x.e != null).sort((a, b) => b.v - a.v), sp = roSp(G, R.e); return { L, sp: sp == null ? null : clip(sp / s.s / 1.5) * 100, m: R.m, d: G.d[i] };
}
const roQ = x => x.e >= 0 ? x.a >= 0 ? ['Corre e accelera', 'up'] : ['Corre ma rallenta', ''] : x.a >= 0 ? ['Si sta risvegliando', ''] : ['Perde terreno', 'dn'], roJ = a => a.map((n, i) => (i ? /^e/i.test(n) ? ' ed ' : ' e ' : '') + `«${esc(n)}»`).join('');
const roTilt = v => v >= 45 ? 'chi investe cerca il rischio' : v >= 15 ? 'leggera voglia di rischio' : v > -15 ? 'nessuna preferenza chiara tra rischio e protezione' : v > -45 ? 'leggera ricerca di protezione' : 'chi investe cerca protezione';
function roMap(L) {
  const W = 620, H = 400, mx = Math.max(.01, ...L.map(x => Math.abs(x.e))) * 1.18, my = Math.max(.005, ...L.map(x => Math.abs(x.a))) * 1.25, X = v => W / 2 + v / mx * (W / 2 - 14), Y = v => H / 2 - v / my * (H / 2 - 34), q = (x, y, t, an) => `<text x="${x}" y="${y}" text-anchor="${an}">${t}</text>`, pos = []; let lab = '', dots = '';
  const top = [...L].sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 9), mine = new Set(own().map(s => roKey(s, roA))); for (const x of L) { const a = X(x.e), b = Y(x.a), r = a > W * .66, n = x.n.length > 24 ? x.n.split(/, | e /)[0] : x.n, show = L.length <= 13 || top.includes(x) || mine.has(x.k), w = n.length * 7 + 14, x0 = r ? a - w : a, hit = y => L.some(q => { const c = X(q.e), d = Y(q.a); return q !== x && Math.abs(d + 4 - y) < 11 && c + 7 > x0 && c - 7 < x0 + w; }) || pos.some(p => Math.abs(p[2] - y) < 14 && x0 < p[1] && x0 + w > p[0]); dots += `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="7" fill="var(--${x.v > 15 ? 'up' : x.v < -15 ? 'dn' : 'mut'})"><title>${esc(x.n)}</title></circle>`; if (!show) continue; let y = b + 4; for (let k = 1; k < 22 && hit(y); k++) y = b + 4 + (k % 2 ? 1 : -1) * 4 * k; y = Math.max(38, Math.min(H - 26, y)); pos.push([x0, x0 + w, y]); lab += `<text class="n" x="${(a + (r ? -11 : 11)).toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${r ? 'end' : 'start'}">${esc(n)}</text>`; }
  return `<svg class="obm" style="max-width:none" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mappa dei settori: forza in orizzontale, accelerazione in verticale"><rect x="${W / 2}" y="0" width="${W / 2}" height="${H / 2}" fill="var(--up)" opacity=".1"/><rect x="0" y="0" width="${W / 2}" height="${H / 2}" fill="#8ab4f8" opacity=".12"/><rect x="0" y="${H / 2}" width="${W / 2}" height="${H / 2}" fill="var(--dn)" opacity=".1"/><path d="M${W / 2} 0V${H}M0 ${H / 2}H${W}" stroke="var(--mid)"/>${q(10, 20, 'Si sta risvegliando', 'start')}${q(W - 10, 20, 'Corre e accelera', 'end')}${q(10, H - 10, 'Perde terreno', 'start')}${q(W - 10, H - 10, 'Corre ma rallenta', 'end')}${dots}${lab}</svg><p class="xs mut">A destra chi va meglio della media, in alto chi sta accelerando. ${L.length > 13 ? 'I nomi: i più mossi e quelli dove hai titoli. ' : ''}Spesso un settore passa da un riquadro all’altro in senso orario.</p>`;
}
function roAfter(G, h) { // cosa è successo dopo ai tre più forti e ai tre più deboli, senza finestre sovrapposte
  const f = h <= 21 ? 21 : 63, A = [], B = []; for (let i = G.d.length - 1 - f; i >= h; i -= f) { const R = roRel(G, i, h), N = roRel(G, i + f, f); if (!R || !N) continue; const o = R.e.map((e, k) => [e, N.e[k]]).filter(x => x[0] != null && x[1] != null).sort((a, b) => b[0] - a[0]); if (o.length < 7) continue; A.push(avg(o.slice(0, 3).map(x => x[1]))); B.push(avg(o.slice(-3).map(x => x[1]))); } return A.length < 12 ? null : { f, n: A.length, a: avg(A), aw: A.filter(x => x > 0).length / A.length, b: avg(B), bw: B.filter(x => x > 0).length / B.length };
}
function roKey(s, a) {
  if (s.type !== 'Azione') return null; const i = s.ind || '', t = r => r.test(i); if (a === 'my') return roGrp(s);
  const m = { 'Semiconduttori': ['xlk', 'sx8p'], 'Software & Servizi IT': ['xlk', 'sx8p'], 'Hardware, Storage & Componenti': ['xlk', 'sx8p'], 'Cybersecurity': ['xlk', 'sx8p'], 'Cloud AI & Data center': [t(/reit/i) ? 'xlre' : 'xlk', 'sx8p'], 'Internet & Comunicazione': [t(/commerce|consegn/i) ? 'xly' : 'xlc', 'sx8p'], 'Consumi': t(/bevand|alimentar/i) ? ['xlp', 'sx3p'] : ['xly', t(/auto/i) ? 'sxap' : null], 'Finanza & Fintech': ['xlf', t(/assicur/i) ? 'sxip' : t(/^banca/i) ? 'sx7p' : null], 'Energia': t(/solar/i) ? ['xlk', null] : ['xle', 'sxep'], 'Industriali & Elettrificazione': ['xli', t(/costruzion.*infra/i) ? 'sxop' : 'sxnp'], 'Aerospazio & Difesa': ['xli', 'sxnp'], 'Materiali & Metalli': ['xlb', t(/cemento|costruzione/i) ? 'sxop' : t(/rame|acciaio|terre rare/i) ? 'sxpp' : null], 'Sanità': ['xlv', 'sxdp'], 'Utility': ['xlu', 'sx6p'] }[s.sec]; return m ? m[a === 'us' ? 0 : 1] : null;
}
function rotazione() {
  const el = $('p-rotazione'); if (!RO || !D) { el.innerHTML = '<p>Carico i settori…</p>'; return; } const G = roGrid(roA), h = ROG[roH], N = G.c.length ? roNow(G, h) : null, hn = OBH.find(x => x[0] === roH)[1], A = ROA[roA], head = `<div class="head"><h2>Verso quali settori vanno i soldi</h2><div class="roz">${seg('ro-a', Object.keys(ROA).map(k => [k, ROA[k].l]), roA)}${seg('ro-h', OBH, roH)}</div></div>`; if (!N) { el.innerHTML = `<div>${head}<p class="mut" style="margin-top:12px">Mancano ancora le serie storiche.</p></div>`; return; }
  const L = N.L, up = L.filter(x => x.v > 15).slice(0, 2), dn = L.filter(x => x.v < -15).slice(-2).reverse(), j = a => roJ(a.map(x => x.n)), v = N.sp, P = own(), V = P.reduce((t, s) => t + (s.val || 0), 0), by = new Map(L.map(x => [x.k, x])), W = {}; let kn = 0, sc = 0; for (const s of P) { const x = by.get(roKey(s, roA)), w = V ? (s.val || 0) / V : 0; if (x) { W[x.k] = (W[x.k] || 0) + w; kn += w; sc += w * x.v; } } const pin = L.filter(x => x.v > 15).reduce((t, x) => t + (W[x.k] || 0), 0), pout = L.filter(x => x.v < -15).reduce((t, x) => t + (W[x.k] || 0), 0), af = roA === 'my' ? null : roAfter(G, h), sg = roSig(G, h), F = x => nf(x, 0, { signDisplay: 'exceptZero' });
  el.innerHTML = `<div>${head}<p class="big">${up.length ? up.map(x => esc(x.n)).join(', poi ') : 'Nessun settore in evidenza'}</p>${v != null ? `<div class="obg" role="img" aria-label="Indice ${nf(v, 0)} su una scala da -100 a 100"><b style="left:${(v + 100) / 2}%"></b></div><div class="lab2"><span style="left:0">settori difensivi</span><span style="left:50%;transform:translateX(-50%)">equilibrio</span><span style="left:100%;transform:translateX(-100%)">settori di rischio</span></div>` : ''}
  <p style="max-width:80ch;margin-top:14px">Nell’orizzonte di ${hn}, ${roA === 'eu' ? 'in' : roA === 'us' ? 'negli' : 'tra i settori del'}${roA === 'my' ? 'la tua lista' : ' ' + A.n}: ${up.length ? `i più richiesti sono <b class="up">${j(up)}</b>` : 'nessuno si stacca verso l’alto'}${dn.length ? `, i più venduti <b class="dn">${j(dn)}</b>` : ''}.${v != null ? ` Indice rischio-protezione <b>${F(v)}</b>: ${roTilt(v)}.` : ''}</p></div>
  <div class="two"><div><h3>La mappa</h3>${roMap(L)}</div><div><h3>La classifica</h3><p class="xs mut">Voto da −100 a +100: ${G.fl ? 'metà dal prezzo rispetto agli altri settori, metà dai soldi scambiati nei giorni di rialzo' : 'solo dal prezzo rispetto agli altri settori'}</p>${barre(L.map(x => [`${esc(x.n)}<br><span class="xs mut">${pct(x.r, 1)}${x.f != null ? `, soldi ${x.f > sg.f * .5 ? 'in entrata' : x.f < -sg.f * .5 ? 'in uscita' : 'nella media'}` : ''}</span>`, x.v, `<b>${F(x.v)}</b>`]))}</div></div>
  <div><h3>I più richiesti e i più venduti: il loro ultimo anno</h3><p class="xs mut">quanto hanno fatto meglio o peggio della media dei settori</p><p class="sm key" id="ro-k"></p><div class="chart" id="ro-l"></div></div>
  ${v != null ? `<div><h3>Rischio o protezione?</h3><p class="xs mut">sopra lo zero vincono i settori legati alla crescita (come ${j(G.c.filter(c => c[2] > 0).slice(0, 2).map(c => ({ n: c[1] })))}), sotto quelli difensivi (come ${j(G.c.filter(c => c[2] < 0).slice(0, 2).map(c => ({ n: c[1] })))})</p><div class="chart" id="ro-i"></div></div>` : ''}
  <div>${h2('Tutti i settori', hn)}${tbl('rot', [['Settore', x => esc(x.n), x => x.n], ['Voto', x => `<b class="${cl(Math.abs(x.v) > 15 ? x.v : 0)}">${F(x.v)}</b>`, x => x.v, 'r'], ['Fase', x => `<span class="${roQ(x)[1]}">${roQ(x)[0]}</span>`, x => roQ(x)[0]], ['Prezzo', x => chg(x.r, 1), x => x.r, 'r'], ['Rispetto alla media', x => chg(x.e, 1), x => x.e, 'r'], ...(G.fl ? [['Soldi in acquisto', x => x.f == null ? '–' : F(x.f * 100) + ' punti', x => x.f, 'r']] : []), ['Quanto ne hai', x => W[x.k] ? pct(W[x.k], 0, false) : '–', x => W[x.k] || 0, 'r']], L, { name: 'Tutti i settori' })}<p class="xs mut" style="margin-top:6px;max-width:85ch">${G.fl ? '«Soldi in acquisto»: quota dei soldi scambiati nei giorni di rialzo, meno quella nei giorni di calo, rispetto alla media dei settori. È una stima.' : 'Per l’Europa ho i prezzi dei settori ma non i volumi: il voto usa solo la forza del prezzo.'}</p></div>
  <div>${h2('Chi c’è in ogni settore', 'tocca un titolo per aprirlo')}<div class="rog">${L.map(x => { const q = D.stocks.filter(s => roKey(s, roA) === x.k).sort((a, b) => (b.own ? 1 : 0) - (a.own ? 1 : 0) || (b.cap || 0) - (a.cap || 0)); return `<div><div><b>${esc(x.n)}</b> <span class="sm ${cl(Math.abs(x.v) > 15 ? x.v : 0)}">${F(x.v)}</span><p class="xs mut">${esc((x.w || '').replace(/^./, c => c.toUpperCase()))}.</p></div><div class="roc">${q.length ? q.map(s => `<button data-s="${esc(s.n)}"${s.own ? ' class="on"' : ''}>${s.own ? '● ' : ''}${esc(s.n)}</button>`).join('') : '<span class="xs mut">nessun titolo della tua lista</span>'}</div></div>`; }).join('')}</div>${roA === 'my' ? '<p class="xs mut" style="margin-top:8px">Questi gruppi valgono solo qui: nella pagina Titoli i settori restano come prima.</p>' : ''}</div>
  <div>${h2('E il tuo portafoglio?')}${kn ? `<p style="max-width:80ch;margin-bottom:10px">Il <b class="up">${pct(pin, 0, false)}</b> è nei settori che ricevono soldi, il <b class="dn">${pct(pout, 0, false)}</b> in quelli da cui escono. ${sc / kn > 15 ? 'Nel complesso sei dalla parte dove vanno i soldi.' : sc / kn < -15 ? 'Nel complesso sei più esposto ai settori che il mercato sta lasciando.' : 'Nel complesso sei in equilibrio.'}</p>${tbl('rop', [['Titolo', s => nm(s), s => s.n], ['Settore', s => esc((by.get(roKey(s, roA)) || { n: 'non collegato a un settore' }).n), null], ['Voto del settore', s => { const x = by.get(roKey(s, roA)); return x ? `<b class="${cl(Math.abs(x.v) > 15 ? x.v : 0)}">${F(x.v)}</b>` : '–'; }, s => (by.get(roKey(s, roA)) || {}).v, 'r'], ['Peso', s => V ? pct((s.val || 0) / V, 0, false) : '–', s => s.val, 'r']], [...P].sort((a, b) => ((by.get(roKey(b, roA)) || {}).v ?? -999) - ((by.get(roKey(a, roA)) || {}).v ?? -999)), { name: 'I tuoi titoli per settore', attr: s => `data-s="${esc(s.n)}"` })}${roA === 'my' ? '' : `<p class="xs mut" style="margin-top:6px">Ogni titolo è confrontato con il settore ${roA === 'us' ? 'americano' : 'europeo'} più simile, anche se è quotato altrove.</p>`}` : '<p class="mut">Nessun titolo del portafoglio è in questi settori.</p>'}</div>
  <div>${h2('Seguire i settori forti conviene?', af ? 'negli ultimi cinque anni' : '')}${af ? `${tbl('roa', [['Settori', x => x[0], null], [`Dopo ${af.f === 21 ? 'un mese' : 'tre mesi'}, rispetto alla media`, x => chg(x[1], 1), null, 'r'], ['Volte sopra la media', x => pct(x[2], 0, false), null, 'r'], ['Casi', () => af.n, null, 'r']], [['I tre più forti', af.a, af.aw], ['I tre più deboli', af.b, af.bw]], { name: 'Cosa è successo dopo' })}<p class="sm" style="max-width:80ch;margin-top:8px">${af.aw >= .58 && af.a > 0 ? 'I settori forti hanno continuato a fare un po’ meglio.' : af.aw <= .45 ? '<b>La sorpresa:</b> i settori più forti dopo hanno fatto spesso peggio della media. Arrivare quando la rotazione è già evidente può essere tardi.' : 'I settori forti dopo si sono comportati circa come gli altri: la rotazione racconta il presente, non il futuro.'} <span class="mut">I casi sono pochi: non è una regola.</span></p>` : '<p style="max-width:80ch">Per la tua lista ho un solo anno di storia: troppo poco per dirlo. Guarda la vista USA o Europa.</p>'}</div>
  <p class="sm mut" id="ro-st">${roStat(N.d)}</p><p class="xs mut" style="max-width:95ch">Fonti: Google Finance. ${roA === 'us' ? 'I settori americani sono 11 fondi SPDR (XLK, XLF, XLE e gli altri).' : roA === 'eu' ? 'I settori europei sono 12 indici STOXX Europe 600.' : 'I gruppi hanno almeno tre azioni e ogni azione pesa uguale: quelli piccoli possono muoversi per un solo titolo.'} Dividendi esclusi: per utility e immobiliare il risultato vero è un po’ più alto. Ogni scambio ha un compratore e un venditore: «dove vanno i soldi» è dedotto da prezzi e volumi. È una fotografia, non un consiglio.</p>`;
  const n = G.d.length, i0 = Math.max(0, n - 253), dd = G.d.slice(i0), my = d => d.slice(5, 7) + '/' + d.slice(0, 4), base = dd.map((_, q) => { const r = G.P.map(p => p[i0] && p[i0 + q] ? p[i0 + q] / p[i0] - 1 : null).filter(x => x != null); return avg(r); }), T4 = [...L.slice(0, 2), ...L.slice(-2)], C4 = ['var(--up)', '#8ab4f8', '#ffc24b', 'var(--dn)'], ln = T4.map((x, q) => ({ v: dd.map((_, z) => { const p = G.P[x.j]; return p[i0] && p[i0 + z] ? (p[i0 + z] / p[i0] - 1 - base[z]) * 100 : null; }), n: x.n, c: C4[q], w: 1.9 }));
  $('ro-k').innerHTML = T4.map((x, q) => `<span style="color:${C4[q]}"><i></i>${esc(x.n)}</span>`).join(''); chart('ro-l', { t: 'Settori rispetto alla media', d: dd, dl: my, l: ln, refs: [0], f: x => nf(x, 0) + '%', h: innerWidth > 900 ? 300 : 240 });
  if (v != null) { const k0 = Math.max(h, n - 504), q = []; for (let i = k0; i < n; i++) q.push(i); chart('ro-i', { t: 'Rischio o protezione', d: q.map(i => G.d[i]), dl: my, l: [{ v: q.map(i => { const s = roSp(G, roRel(G, i, h).e); return s == null ? null : clip(s / sg.s / 1.5) * 100; }), n: 'Indice', w: 1.75 }], refs: [0], lim: [-100, 100], ax: [-100, -50, 0, 50, 100], zone: [[0, 100, 'var(--up)'], [-100, 0, '#8ab4f8']], f: x => nf(x, 0), h: 220 }); }
}
const roStat = d => `Settori al ${dmy(d || (roC[roA] ? roC[roA].d[roC[roA].d.length - 1] : today()))}. ${roRun ? 'Aggiorno…' : roLive ? 'Controllati oggi alle ' + roLive + '.' : 'Si aggiornano da soli quando apri la pagina.'}`;
const ROE = ['sx7p', 'sx8p', 'sxdp', 'sxep', 'sx6p', 'sxnp', 'sxpp', 'sxip', 'sx3p', 'sxkp', 'sxap', 'sxop'];
function roParse(R) { // foglio di supporto: 11 fondi USA (data, prezzo, volume) e 12 indici europei (data, valore)
  const dt = x => { x = String(x || ''); if (/^\d{5}/.test(x)) return xlD(x.split(/[.,]/)[0]); const m = /^(\d\d)\/(\d\d)\/(\d{4})/.exec(x); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; }, nu = x => { x = String(x ?? '').trim(); if (!/^[\d.]*,?\d+$/.test(x)) return null; return +x.replace(/\./g, '').replace(',', '.'); }, o = {}, add = (k, c, q) => { const a = []; for (const r of R.slice(1)) { const d = dt(r[c]), v = nu(r[c + 1]); if (d && v > 0) a.push(q ? [d, v, Math.round((nu(r[c + 2]) || 0) / 1e4)] : [d, v]); } if (a.length) o[k] = a; };
  ['xlk', 'xlc', 'xly', 'xlf', 'xli', 'xlb', 'xle', 'xlv', 'xlp', 'xlu', 'xlre'].forEach((k, i) => add(k, i * 3, 1)); ROE.forEach((k, i) => add(k, 33 + i * 2)); return o;
}
async function roSync() {
  if (roRun || !RO || !D || page !== 'rotazione' || document.hidden || Date.now() < roNext) return; roRun = true; roNext = Date.now() + 18e5; let k = 0;
  try { const mcp = await limit(use, 20000).catch(() => null); if (!mcp) throw 0; const o = roParse(rowsOf(await limit(mcp.callTool(GS, 'get_values', { spreadsheetId: EXID, range: "'Settori'!A1:BE70" }), 25000)) || []); if (!Object.keys(o).length) throw 0; k = roAdd(o); roLive = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }); try { localStorage.setItem('pm-ro', JSON.stringify(o)); } catch { } } catch { roNext = Date.now() + 3e5; }
  roRun = false; if (page === 'rotazione') { if (k && roA !== 'my') { const y = scrollY; rotazione(); scrollTo(0, y); } else if ($('ro-st')) $('ro-st').textContent = roStat(); }
}
setInterval(roSync, 2e4);
const roGo = o => { if (o.a) roA = o.a; if (o.h) roH = o.h; try { localStorage.setItem('pm-roo', JSON.stringify({ a: roA, h: roH })); } catch { } const y = scrollY; rotazione(); scrollTo(0, y); };
/* ---------- conto: operazioni, rendimento, tasse, diario ---------- */
// OP: { id: { t, n: titolo, d: giorno, q, p: prezzo, c: valuta del prezzo, f: valuta per 1 euro (vuoto = cambio del giorno), k: commissioni in euro, e: netto in euro (dividendi), x: nota, del, at } }
// t: i posizione di partenza, a acquisto, v vendita, d dividendo, s frazionamento (q = quante azioni diventa ognuna). DI: diario. IM: scelte per tasse e soglie
const OPK = { i: 'Posizione di partenza', a: 'Acquisto', v: 'Vendita', d: 'Dividendo', s: 'Frazionamento', m: 'Versamento', w: 'Prelievo', b: 'Bollo o tassa' }, DIK = { c: 'Ho comprato', v: 'Ho venduto', t: 'Ho deciso di tenere', o: 'Lo tengo d’occhio' }, OCU = ['EUR', 'USD', 'GBP', 'GBX', 'CAD', 'AUD', 'KRW'];
let OP = {}, DI = {}, IM = {}, opV = 0; const lsJ = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } }; OP = lsJ('pm-op'); DI = lsJ('pm-di'); IM = lsJ('pm-im');
const nOk = (v, a, b) => typeof v === 'number' && isFinite(v) && v >= a && v <= b ? v : null, tOk = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', idOk = id => /^[a-z0-9]{6,24}$/.test(id || '');
function cleanOp(x) {
  if (!x || typeof x !== 'object' || typeof x.at !== 'string') return null; if (x.del === true) return { del: true, at: x.at }; if (!OPK[x.t] || !isD(x.d) || !/[mwb]/.test(x.t) && !tOk(x.n, 80)) return null;
  const r = { t: x.t, n: tOk(x.n, 80), d: x.d, q: nOk(x.q, 1e-9, 1e9), p: nOk(x.p, 0, 1e9), c: OCU.includes(x.c) ? x.c : 'EUR', f: nOk(x.f, 1e-6, 1e5), k: nOk(x.k, 0, 1e6) || 0, e: nOk(x.e, x.t === 'b' ? -1e8 : 0, 1e8), x: tOk(x.x, 300), at: x.at }; if (nOk(x.g, -1e7, 1e7)) r.g = x.g; if (nOk(x.m, 0, 1e9) != null) r.m = x.m; if (/^\d\d:\d\d:[\d.]+$/.test(x.h || '')) r.h = x.h.slice(0, 12);
  return /[dmwb]/.test(r.t) ? r.e == null ? null : r : r.t === 's' ? r.q ? r : null : r.q && r.p != null ? r : null;
}
const cleanDi = x => !x || typeof x !== 'object' || typeof x.at !== 'string' ? null : x.del === true ? { del: true, at: x.at } : isD(x.d) && DIK[x.t] && tOk(x.n, 80) ? { n: tOk(x.n, 80), t: x.t, d: x.d, w: tOk(x.w, 1500), k: tOk(x.k, 1500), p: nOk(x.p, 0, 1e9), c: tOk(x.c, 5), r: isD(x.r) ? x.r : null, z: tOk(x.z, 1500), at: x.at } : null;
function cleanIm(x) {
  if (!x || typeof x !== 'object' || typeof x.at !== 'string') return null; const o = { at: x.at, reg: x.reg === 'di' ? 'di' : 'am', old: {}, cat: {}, sg: {}, ig: [], mp: {} };
  for (const y in x.old || {}) if (/^20\d\d$/.test(y) && nOk(x.old[y], 0, 1e8)) o.old[y] = x.old[y]; for (const n in x.cat || {}) if (['a', 'f', 'c'].includes(x.cat[n])) o.cat[n.slice(0, 80)] = x.cat[n];
  for (const k of ['t', 's', 'v', 'p']) if (nOk((x.sg || {})[k], .01, 1)) o.sg[k] = x.sg[k]; o.ig = (Array.isArray(x.ig) ? x.ig : []).filter(v => typeof v === 'string').slice(-300).map(v => v.slice(0, 120)); for (const k in x.mp || {}) if (typeof x.mp[k] === 'string') o.mp[k.slice(0, 120)] = x.mp[k].slice(0, 80); return o;
}
const im = () => cleanIm(IM) || { at: '', reg: 'am', old: {}, cat: {}, sg: {}, ig: [], mp: {} };
const ctKeep = () => { opV++; try { localStorage.setItem('pm-op', JSON.stringify(OP)); localStorage.setItem('pm-di', JSON.stringify(DI)); localStorage.setItem('pm-im', JSON.stringify(IM)); } catch { } }, ctShow = () => { if (D && ['rendimento', 'operazioni', 'tasse', 'diario', 'concentra'].includes(page)) redraw(); };
const opPut = id => { if (ndb) ndb.collection('operazioni').doc(id).set({ id, ...OP[id] }).catch(noSync); }, diPut = id => { if (ndb) ndb.collection('diario').doc(id).set({ id, ...DI[id] }).catch(noSync); }, imPut = () => { if (ndb) ndb.doc('conto/scelte').set({ at: IM.at, json: JSON.stringify(IM) }).catch(noSync); };
const ctId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function opSet(l) { const at = new Date().toISOString(); for (const [id, x] of l) { OP[id] = { ...x, at }; opPut(id); } ctKeep(); opSync(l.map(q => q[1].n || (q[2] || ''))); say('op'); }
function diSet(id, x) { DI[id] = { ...x, at: new Date().toISOString() }; ctKeep(); diPut(id); say('di'); ctShow(); }
function imSet(x) { IM = { ...im(), ...x, at: new Date().toISOString() }; ctKeep(); imPut(); say('im'); }
const ctMg = (O, f) => a => { let c = 0; for (const x of a) { const v = f(x); if (!v || !idOk(x.id)) continue; const o = O()[x.id]; if (!o || o.at < v.at) { O()[x.id] = v; c = 1; } } if (c) { ctKeep(); ctShow(); } }, opMerge = ctMg(() => OP, cleanOp), diMerge = ctMg(() => DI, cleanDi);
function imMerge(j) { try { const v = cleanIm(JSON.parse(j)); if (v && (!IM.at || IM.at < v.at)) { IM = v; ctKeep(); ctShow(); } } catch { } }
/* BK: operazioni lette dal file della banca, { at, r: [[id, t, n, d, h, q, p, m, k, g, e, x]] }. m = importo esatto, g = tasse trattenute, h = ora. Una correzione a mano con lo stesso id sta in OP e vince */
const BKF = ['id', 't', 'n', 'd', 'h', 'q', 'p', 'm', 'k', 'g', 'e', 'x']; let BK = lsJ('pm-bk'), bkC = null;
const bkOk = v => v && typeof v.at === 'string' && Array.isArray(v.r) && v.r.length && v.r.length < 9000 && v.r.every(r => Array.isArray(r) && idOk(r[0])) ? { at: v.at, r: v.r } : null, bkOps = () => { if (!BK.at) return []; if (!bkC || bkC.at !== BK.at) { const l = BK.r.map(r => { const o = { c: 'EUR', at: BK.at }; BKF.forEach((k, i) => { if (r[i] !== null && r[i] !== '') o[k] = r[i]; }); const v = cleanOp(o); return v && !v.del ? { id: o.id, ...v } : null; }).filter(Boolean); bkC = { at: BK.at, l, m: new Map(l.map(o => [o.id, o])), to: l.reduce((t, o) => o.d > t ? o.d : t, '') }; } return bkC.l; };
const opGet = id => { const v = cleanOp(OP[id]); if (v) return v.del ? null : v; bkOps(); return BK.at && bkC.m.get(id) || null; };
const bkPut = () => { if (ndb) ndb.doc('conto/banca').set({ at: BK.at, json: JSON.stringify(BK) }).catch(noSync); };
function bkMerge(v) { v = bkOk(v); if (!v || BK.at && BK.at >= v.at) return false; BK = v; try { localStorage.setItem('pm-bk', JSON.stringify(BK)); } catch { } ctKeep(); ctShow(); return true; }
const opH = o => o.d + (o.h || { m: '00:00:00', s: '00:00:01', i: '00:00:02', a: '00:00:03', d: '23:59:57', v: '23:59:58' }[o.t] || '23:59:59'), opOrd = (a, b) => { const x = opH(a), y = opH(b); return x < y ? -1 : x > y ? 1 : 0; };
const opList = () => { const m = []; for (const id in OP) { const v = cleanOp(OP[id]); if (v && !v.del) m.push({ id, ...v }); } for (const o of bkOps()) if (!cleanOp(OP[o.id])) m.push(o); return m.sort(opOrd); }, diList = () => Object.entries(DI).map(([id, x]) => { const v = cleanDi(x); return v && !v.del ? { id, ...v } : null; }).filter(Boolean);

/* prezzi e cambi a una certa data */
let CB = null, CR = null; const cbX = o => { let t = o.b; return { d: [t, ...o.d.map(k => t += k)].map(k => new Date(k * 864e5).toISOString().slice(0, 10)), c: o.v }; };
fetch('cambi.json').then(r => r.json()).then(v => { CB = {}; for (const k in v) CB[k] = cbX(v[k]); opV++; ctShow(); }).catch(() => { }); fetch('crisi.json').then(r => r.json()).then(v => { CR = v; if (page === 'crisi') crisi(); }).catch(() => { });
const hAt = (h, d) => { if (!h || !h.d.length || d < h.d[0]) return null; let a = 0, b = h.d.length; while (a < b) { const m = a + b >> 1; if (h.d[m] <= d) a = m + 1; else b = m; } return h.c[a - 1] ?? null; };
const serAt = (live, old, d) => live && d >= live.d[0] ? hAt(live, d) : old ? hAt(old, d) : null;
function fxAt(c, d) { // quanti euro vale 1 unità della valuta
  if (c === 'EUR') return 1; if (c === 'GBX') { const g = fxAt('GBP', d); return g && g / 100; } const K = D.mkt;
  if (!d || d >= today()) { const l = K && (K.px[`CURRENCY:${c}EUR`] || [])[0]; if (l) return l; d = today(); } return serAt(K && K.m[c], CB && CB[c], d);
}
const fxS = (s, d) => fxAt(fxOf(s), d); let opW = {};
function pxAt(s, d) { // chiusura in valuta: giornaliera se c'è, altrimenti quella del venerdì precedente
  const h = D.hist[s.n]; if (h && d >= h.d[0]) return hAt(h, d); const L = LUN && LUN[s.n]; if (!L) return null; const i = 1 + evWk(d) - L[0]; if (i < 1 || i >= L.length) return null;
  if (opW[s.n] == null) { opW[s.n] = 1; if (h) { const a = L[1 + evWk(h.d[4] || h.d[0]) - L[0]], b = hAt(h, new Date((evWk(h.d[4] || h.d[0]) * 7 - 25570) * 864e5).toISOString().slice(0, 10)); if (a && b && Math.abs(b / a - 1) > .15) opW[s.n] = b / a; } }
  return L[i] == null ? null : L[i] * opW[s.n];
}
const pEur = (s, d) => { const p = pxAt(s, d), f = fxS(s, d); return p == null || f == null ? null : p * kOf(s) * f; };
const opFx = o => o.c === 'EUR' ? 1 : o.f ? (o.c === 'GBX' ? .01 : 1) / o.f : fxAt(o.c, o.d);
const spyE = d => { const a = d && d < today() ? serAt(D.mkt && D.mkt.m.spy, CB && CB.SPY, d) : (D.mkt && D.mkt.px['NYSEARCA:SPY'] || [])[0], f = fxAt('USD', d); return a && f ? a * f : null; };
let AW = null; const acwE = d => { const L = AW, a = L && d >= L.d[0] ? hAt(L, d) : CB && CB.ACWI ? hAt(CB.ACWI, d) : null, f = fxAt('USD', d); return a && f ? a * f : null; };
async function awSync() { if (AW && Date.now() - AW.t < 6 * 36e5) return; try { const mcp = await limit(use, 20000).catch(() => null); if (!mcp) return; const R = rowsOf(await limit(mcp.callTool(GS, 'get_values', { spreadsheetId: EXID, range: "'Indici'!A3:B400" }), 25000)) || [], o = { d: [], c: [], t: Date.now() }; for (const r of R) { const m = /^(\d\d)\/(\d\d)\/(\d{4})/.exec(r[0] || ''), v = pnum(r[1] || ''); if (m && v > 20 && v < 2000) { o.d.push(`${m[3]}-${m[2]}-${m[1]}`); o.c.push(v); } } if (o.d.length > 100) { AW = o; ctSe = null; if (page === 'rendimento') redraw(); } } catch { } }

/* registro: costo medio (regime amministrato) e ultimo comprato, primo venduto (regime dichiarativo) */
let ctC = null, ctK = '', ctSe = null;
function conto(extra) {
  const key = opV + '|' + D.at + '|' + !!CB + '|' + xok; if (!extra && ctC && ctK === key) return ctC; const L = extra ? [...opList().filter(o => o.id !== extra.id), extra].sort(opOrd) : opList(), P = {}, R = [], bad = [], F = [], sp = {};
  for (const o of L) if (o.t === 's') (sp[o.n] ||= []).push(o); const adj = o => (sp[o.n] || []).filter(x => x.d > o.d).reduce((t, x) => t * x.q, 1);
  let com = 0, dv = 0; const K = [], c = { on: L.some(o => o.t === 'm'), dep: 0, depk: 0, wd: 0, tax: 0, tob: 0, bol: 0, y: {}, m: [] }, tx = (o, v) => { c.tax += v; c.y[o.d.slice(0, 4)] = (c.y[o.d.slice(0, 4)] || 0) + v; }; for (const o of L) {
    if (o.t === 'm') { c.dep += o.e; c.depk += o.k; c.m.push(o); K.push({ d: o.d, c: o.e, x: o.e, y: o.e + o.k }); continue; } if (o.t === 'w') { c.wd += o.e; c.m.push(o); K.push({ d: o.d, c: -o.e, x: -o.e, y: -o.e }); continue; } if (o.t === 'b') { if (/^Conguaglio/.test(o.x)) tx(o, o.e); else c.bol += o.e; K.push({ d: o.d, c: -o.e, x: 0, y: 0 }); continue; }
    const s = byN(o.n), g = P[o.n] ||= { n: o.n, s, q: 0, ce: 0, cl: 0, lots: [], dv: 0, rz: 0, rp: 0, rf: 0, k: 0 }; if (o.t === 's') continue;
    if (o.t === 'd') { g.dv += o.e; dv += o.e; F.push({ d: o.d, n: o.n, q: 0, o: o.e }); K.push({ d: o.d, c: o.e, x: 0, y: 0 }); continue; }
    const f = opFx(o); if (f == null) { bad.push([o.id, `manca il cambio ${o.c} del ${dmy(o.d)}: scrivilo nell’operazione`]); continue; }
    const Q = o.q * adj(o), v = o.m ?? o.q * o.p * f, fl = s ? fxS(s, o.d) : 1;
    if (o.t !== 'v') { const e = v + o.k; g.q += Q; g.ce += e; g.cl += e / (fl || 1); g.lots.push({ q: Q, e }); g.k += o.k; com += o.k; const m = o.t === 'i' && s ? pEur(s, o.d) : null; F.push({ d: o.d, n: o.n, q: Q, i: m ? m * Q : e, e, u: e / Q }); if (o.t === 'i') K.push({ d: o.d, c: 0, x: m ? m * Q : e, y: e }); else { c.tob += o.g || 0; K.push({ d: o.d, c: -e - (o.g || 0), x: 0, y: 0 }); } continue; }
    com += o.k; g.k += o.k; if (o.g) tx(o, o.g); K.push({ d: o.d, c: v - o.k - (o.g || 0), x: 0, y: 0 }); let q = Q; if (q > g.q * (1 + 1e-6) + 1e-9) { bad.push([o.id, `vendi ${nf(Q, 0, { maximumFractionDigits: 4 })} ma il ${dmy(o.d)} ne risultano ${nf(g.q, 0, { maximumFractionDigits: 4 })}`]); q = g.q; } if (q <= 0) continue;
    const rev = (v - o.k) * q / Q, r = Math.min(1, q / g.q), cm = g.ce * r, cl = g.cl * r; let li = 0, z = q; while (z > 1e-12 && g.lots.length) { const l = g.lots[g.lots.length - 1], t = Math.min(z, l.q); li += l.e * t / l.q; l.e -= l.e * t / l.q; l.q -= t; z -= t; if (l.q < 1e-9) g.lots.pop(); }
    const px = cl > 0 ? (rev / (fl || 1) - cl) * cm / cl : rev - cm, fx = rev - cm - px; g.q -= q; g.ce -= cm; g.cl -= cl; if (g.q < 1e-7) { g.q = g.ce = g.cl = 0; g.lots = []; } g.rz += rev - cm; g.rp += px; g.rf += fx;
    R.push({ id: o.id, d: o.d, n: o.n, q, rev, cm, li, g: rev - cm, px, fx }); F.push({ d: o.d, n: o.n, q: -q, o: rev });
  }
  const T = Object.values(P); for (const g of T) { const pe = g.s && g.s.pe; g.val = g.q ? pe != null ? pe * g.q : null : 0; g.un = g.val != null ? g.val - g.ce : null; const f = g.s ? fxS(g.s) : 1; g.up = g.q && g.val != null && g.cl > 0 && f ? (g.val / f - g.cl) * g.ce / g.cl : 0; g.uf = (g.un || 0) - g.up; g.tot = (g.un || 0) + g.rz + g.dv; }
  const sm = k => T.reduce((t, g) => t + (g[k] || 0), 0), o = { L, P, T, R, bad, F, K, c, com, dv, val: sm('val'), ce: sm('ce'), un: sm('un'), rz: sm('rz'), px: sm('up') + sm('rp') + com, fx: sm('uf') + sm('rf'), tot: sm('tot') };
  c.bal = K.reduce((t, k) => t + k.c, 0); c.in = K.reduce((t, k) => t + (k.y > 0 ? k.y : 0), 0); c.net = o.tot - c.tax - c.tob - c.bol - c.depk; c.val = o.val + c.bal;
  if (!extra) { ctC = o; ctK = key; ctSe = null; } return o;
}
const opQAt = (n, d) => { let q = 0; for (const f of conto().F) if (f.n === n && f.d <= d) q += f.q; return q; };
// dopo ogni operazione quantità e prezzo medio del portafoglio seguono il registro
function opSync(ns) { const C = conto(), l = []; for (const n of new Set(ns)) { const s = byN(n), g = C.P[n]; if (!s || !g || !C.L.some(o => o.n === n && o.t !== 'd')) continue; const own = g.q > 1e-7, q = +g.q.toPrecision(10), pm = own ? +(g.ce / g.q).toPrecision(8) : null; if (own !== !!s.own || own && (Math.abs((s.q || 0) - q) > 1e-6 || Math.abs((s.pm || 0) - pm) > 1e-4 || s.pc !== 'EUR')) l.push([n, own ? { own: true, q, pm, pc: 'EUR' } : { own: false, q: null, pm: null, pc: null }]); } if (l.length) selMany(l); else ctShow(); }
const opDiff = () => { const C = conto(), a = []; for (const g of C.T) { const s = g.s; if (!s || !C.L.some(o => o.n === g.n && o.t !== 'd')) continue; const q = s.own ? s.q || 0 : 0; if (Math.abs(q - g.q) > 1e-6) a.push([g.n, g.q, q]); } return a; };

/* rendimento pulito dai versamenti: ogni tratto confronta il valore finale con quello iniziale più ciò che è entrato */
function ctSer() {
  const C = conto(); if (ctSe) return ctSe; const F = [...C.F].sort((a, b) => a.d.localeCompare(b.d)); if (!F.length || !D.mkt) return null; const cs = C.c.on, t0 = cs && C.K[0].d < F[0].d ? C.K[0].d : F[0].d, sp = D.mkt.m.spy, L0 = sp.d[0], G = [], now = today();
  if (t0 < L0) for (let k = evWk(t0); ; k++) { const d = new Date((k * 7 - 25570) * 864e5).toISOString().slice(0, 10); if (d >= L0) break; if (d >= t0) G.push(d); } for (const d of sp.d) if (d >= t0 && d < now) G.push(d); if (G[0] !== t0 && t0 < now) G.unshift(t0); G.push(now);
  const Q = {}, lp = {}, o = { d: [], v: [], x: [], net: [], s: [], w: [], us: 0 }; let j = 0, V0 = 0, x = 1, net = 0, us = 0, kj = 0, cash = 0; const s0 = spyE(t0), w0 = acwE(t0);
  for (const d of G) {
    let B = 0, S = 0; while (j < F.length && F[j].d <= d) { const f = F[j++]; Q[f.n] = (Q[f.n] || 0) + f.q; if (f.i != null) { B += f.i; if (!cs) net += f.e; lp[f.n] = f.i / f.q; const u = spyE(f.d); if (u && !cs) us += f.i / u; } if (f.o != null) { S += f.o; if (!cs) net -= f.o; const u = spyE(f.d); if (u && !cs) us -= f.o / u; } }
    let V = 0; for (const n in Q) { if (Q[n] < 1e-7) continue; const s = byN(n), p = d === now ? s && s.pe : s && pEur(s, d); if (p) lp[n] = p; V += Q[n] * (lp[n] || 0); }
    if (cs) { B = S = 0; while (kj < C.K.length && C.K[kj].d <= d) { const k = C.K[kj++], u = spyE(k.d); cash += k.c; B += k.x; net += k.y; if (u) us += k.x / u; } V += cash; }
    const b = V0 + B; if (b > .01) x *= (V + S) / b; V0 = V; o.d.push(d); o.v.push(V); o.x.push(x); o.net.push(net); const a = spyE(d), w = acwE(d); o.s.push(a && s0 ? a / s0 : null); o.w.push(w ? w0 ? w / w0 : null : null);
  }
  o.pme = us * (spyE(now) || 0); o.t0 = t0; return ctSe = o;
}
function ctIrr() { // rendimento annuo del denaro: solo oltre un anno di storia
  const C = conto(), F = C.F, now = Date.now(); if (!F.length || now - Date.parse((C.c.on ? C.K : F)[0].d) < 365 * 864e5) return null; const cs = C.c.on, c = cs ? C.K.filter(k => k.y).map(k => [(now - Date.parse(k.d)) / 864e5 / 365.25, -k.y]) : F.map(f => [(now - Date.parse(f.d)) / 864e5 / 365.25, (f.o || 0) - (f.i || 0)]), v = r => c.reduce((t, [y, a]) => t + a * (1 + r) ** y, cs ? C.c.val : C.val); let a = -.95, b = 10; if (v(a) * v(b) > 0) return null; for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (v(a) * v(m) <= 0) b = m; else a = m; } return (a + b) / 2;
}

/* ----- pagina Rendimento ----- */
const SUBC = [['rendimento', 'Guadagno'], ['operazioni', 'Operazioni'], ['tasse', 'Tasse'], ['diario', 'Diario']]; let ctPer = 'all';
const ctEmpty = () => `<div class="vuo"><h2 style="font-size:24px">Comincia dal registro</h2><p style="max-width:70ch;margin:8px 0 14px">Per calcolare il guadagno vero servono le tue operazioni: quando hai comprato, quanto e a che prezzo. Hai tre modi per iniziare.</p><div class="qf"><button class="btn" id="op-ini">Parti da quello che ho oggi</button><button class="btn ghost" id="op-imp">Importa il file della banca</button><button class="btn ghost" id="op-new">Aggiungi a mano</button></div></div>`;
function rendimento() {
  const el = $('p-rendimento'), C = conto(); if (!C.L.length) { el.innerHTML = ctEmpty(); return; } if (!CB || !xok) { el.innerHTML = '<p>Carico prezzi e cambi storici…</p>'; return; } awSync();
  const S = ctSer(), n = S.d.length - 1, from = ctPer === 'y' ? today().slice(0, 4) + '-01-01' : ctPer === '1' ? dAdd(today(), -365) : S.t0; let i0 = 0; if (from > S.t0) while (i0 < n && S.d[i0 + 1] < from) i0++;
  const tw = S.x[n] / S.x[i0] - 1, r = a => a[n] && a[i0] ? a[n] / a[i0] - 1 : null, sp = r(S.s), iw = S.w.findIndex((v, i) => i >= i0 && v != null), wd = r(S.w), irr = ctIrr(), yrs = []; for (let y = +S.t0.slice(0, 4); y <= +today().slice(0, 4); y++) { let a = -1, b = -1; S.d.forEach((d, i) => { if (d < y + '-01-01') a = i; if (d <= y + '-12-31') b = i; }); a = Math.max(0, a); if (b > a) yrs.push({ y, p: S.x[b] / S.x[a] - 1, s: S.s[b] && S.s[a] ? S.s[b] / S.s[a] - 1 : null, w: S.w[b] && S.w[a] ? S.w[b] / S.w[a] - 1 : null, k: a === 0 && S.t0 > y + '-01-08' ? 'dal ' + dmy(S.t0) : y === +today().slice(0, 4) ? 'fino a oggi' : '' }); }
  const inv = C.ce, act = C.T.filter(g => g.q || g.rz || g.dv).sort((a, b) => (b.val || 0) - (a.val || 0)), op = opDiff(), sg = opDivs();
  const E = k => [g => g[k] == null || Math.abs(g[k]) < .005 ? '–' : `<span class="${cl(g[k])}">${eurS(g[k])}</span>`, g => g[k], 'r'];
  const c0 = C.c, cs = c0.on, vv = cs ? c0.val : C.val, dif = vv - S.pme;
  el.innerHTML = `${ctNote(C, op, sg)}<div class="tiles">${cs ? tile('Guadagno netto', `<span class="${cl(c0.net)}">${eurS(c0.net)}</span>`, 'dopo commissioni e tasse') + tile('Su quanto hai versato', chg(c0.net / c0.in), `versati ${eur(c0.in)}${c0.wd ? `, prelevati ${eur(c0.wd)}` : ''}`) + tile('Valore del conto', eur(c0.val), `titoli ${eur(C.val)}, liquidità ${eur(c0.bal)}`) + tile('Stessi soldi nello S&amp;P 500', eur(S.pme), `${eur(Math.abs(dif))} in ${dif > 0 ? 'meno' : 'più'} di te`) : ''}${cs ? '' : tile('Guadagno totale', `<span class="${cl(C.tot)}">${eurS(C.tot)}</span>`, 'aperto, incassato e dividendi')}${tile('Rendimento', chg(tw), ctPer === 'all' ? 'dal ' + dmy(S.t0) : ctPer === 'y' ? 'da inizio anno' : 'ultimi 12 mesi')}${tile('S&amp;P 500 in euro', chg(sp), 'stesso periodo')}${tile('Mondo in euro', chg(wd), wd == null ? 'dati dal 2022' : 'stesso periodo')}${irr != null && !cs ? tile('Rendimento annuo', chg(irr), 'dei soldi versati, dall’inizio') : ''}${cs ? '' : tile('Valore di adesso', eur(C.val), `pagati ${eur(inv)}`)}</div>
  <p style="max-width:80ch">${tw == null || sp == null ? '' : `Nel periodo scelto hai fatto <b>${pct(tw)}</b>, lo S&amp;P 500 in euro <b>${pct(sp)}</b>: ${Math.abs(tw - sp) < .005 ? 'siete pari' : tw > sp ? `sei avanti di ${nf((tw - sp) * 100, 1)} punti` : `sei indietro di ${nf((sp - tw) * 100, 1)} punti`}.`} ${cs && Math.abs(tw - c0.net / c0.in) > .01 && ctPer === 'all' ? `Il ${pct(c0.net / c0.in)} è quanto hai guadagnato o perso sui soldi messi. Il ${pct(tw)} invece dà lo stesso peso a ogni giorno, anche a quando sul conto c’era poco: serve solo per il confronto con gli indici.` : ''} ${S.pme > 0 ? `Mettendo gli stessi soldi negli stessi giorni nello S&amp;P 500, oggi avresti <b>${eur(S.pme)}</b> invece di <b>${eur(vv)}</b>.` : ''}</p>
  <div><div class="head"><h2>Andamento a confronto</h2>${seg('ct-p', [['all', 'Tutto'], ['y', 'Quest’anno'], ['1', '1 anno']], ctPer)}</div><p class="xs mut">Partenza uguale a 100. I versamenti non contano: si vede solo quanto hanno reso i soldi investiti.</p><div class="chart" id="c-ct"></div><div class="ctk"><span><i style="background:var(--ink)"></i>Tu</span><span><i style="background:#6ea8ff"></i>S&amp;P 500</span><span><i style="background:#ffc24b"></i>Mondo</span></div></div>
  ${cs ? `<div>${h2('Il conto e i tuoi versamenti', 'in euro')}<p class="xs mut">Quando la linea chiara sta sopra quella gialla sei in guadagno, quando sta sotto sei in perdita.</p><div class="chart" id="c-cv"></div><div class="ctk"><span><i style="background:var(--ink)"></i>Valore del conto</span><span><i style="background:#ffc24b"></i>Soldi versati</span></div></div>` : ''}
  <div class="two"><div>${h2('Da dove arriva il guadagno')}${barre([['Prezzo dei titoli', C.px, `<span class="${cl(C.px)}">${eurS(C.px)}</span>`], ['Cambio', C.fx, `<span class="${cl(C.fx)}">${eurS(C.fx)}</span>`], ['Dividendi netti', C.dv, `<span class="${cl(C.dv)}">${eurS(C.dv)}</span>`], ['Commissioni', -C.com, `<span class="${cl(-C.com)}">${eurS(-C.com)}</span>`], ...(cs ? [['Tasse e bolli', -c0.tax - c0.tob - c0.bol, `<span class="dn">${eurS(-c0.tax - c0.tob - c0.bol)}</span>`], ['Costo delle ricariche', -c0.depk, `<span class="dn">${eurS(-c0.depk)}</span>`]].filter(x => x[1]) : [])])}<p class="sm mut" style="margin-top:8px">${eurS(C.rz)} già incassati con le vendite, ${eurS(C.un)} ancora sulla carta${cs ? ', prima delle tasse' : ''}.</p></div>
  <div>${h2('Anno per anno')}${tbl('cty', [['Anno', y => y.y + (y.k ? ` <span class="mut">${y.k}</span>` : ''), y => y.y], ['Tu', ...per(y => y.p)], ['S&amp;P 500', ...per(y => y.s)], ['Mondo', ...per(y => y.w)]], yrs.reverse(), { name: 'Rendimento per anno' })}</div></div>
  <div>${h2('Titolo per titolo', `${act.length} titoli, anche quelli venduti`)}${tbl('ctt', [['Titolo', g => g.s ? nm(g.s) : esc(g.n), g => g.n], ['Valore €', ...num(g => g.q ? g.val : null, 0)], ['Pagato', g => g.q ? eur(g.ce) : '–', g => g.ce, 'r'], ['Guadagno €', g => `<span class="${cl(g.tot)}">${nf(g.tot, 0, { signDisplay: 'exceptZero' })}</span>`, g => g.tot, 'r'], ['Sul pagato', ...per(g => g.ce ? g.un / g.ce : null)], ['Prezzo', ...E('up')], ['Cambio', ...E('uf')], ['Dividendi', ...E('dv')], ['Venduto', ...E('rz')]], act, { attr: g => `data-s="${esc(g.n)}"`, name: 'Guadagno per titolo' })}</div>
  ${cs ? `<details><summary>I tuoi versamenti (${c0.m.length})</summary>${tbl('ctm', [['Data', o => dmy(o.d), o => o.d], ['Tipo', o => OPK[o.t], o => OPK[o.t]], ['Arrivato sul conto', o => eur(o.t === 'w' ? -o.e : o.e, 2), o => o.e, 'r'], ['Costo', o => o.k ? eur(o.k, 2) : '–', o => o.k, 'r'], ['Nota', o => esc(o.x), null, 'w']], [...c0.m].reverse(), { attr: o => `data-opm="${o.id}"`, name: 'Versamenti' })}</details>` : ''}
  <details><summary>Come sono calcolati</summary>${cs ? '<p><b>Guadagno netto.</b> Titoli e liquidità di oggi, meno tutto quello che hai versato. Dentro ci sono già commissioni, tasse trattenute, bolli e costo delle ricariche. Nella tabella dei titoli invece le tasse non sono tolte.</p><p><b>Titoli che non sono nell’app.</b> Finché li avevi li conto al prezzo pagato. Il guadagno in euro è comunque quello vero della vendita.</p>' : ''}<p><b>Rendimento.</b> Toglie l’effetto di versamenti e vendite, così si può confrontare con un indice. Prima di ${dmy(D.mkt.m.spy.d[0])} usa i prezzi del venerdì, poi quelli di ogni giorno.</p><p><b>Rendimento annuo.</b> Tiene conto di quando hai messo i soldi. Compare dopo un anno di storia.</p><p><b>Indici.</b> S&amp;P 500 (fondo SPY) e mondo (fondo ACWI), convertiti in euro e senza i loro dividendi. Nella realtà un fondo che li incassa rende circa 1 o 2 punti in più l’anno: tienine conto nel confronto.</p><p><b>Posizioni di partenza.</b> Il rendimento parte dal prezzo di quel giorno, il guadagno in euro dal tuo prezzo medio.</p><p><b>Tasse.</b> ${cs ? 'Sono tolte quelle già pagate. Quelle su ciò che non hai ancora venduto sono nella sottopagina Tasse.' : 'Non sono comprese qui: guarda la sottopagina Tasse.'}</p></details>`;
  // se il periodo comprende tratti settimanali, tutto il grafico usa un punto a settimana: così il tempo scorre uguale
  const wk = S.d[i0] < D.mkt.m.spy.d[0], ks = S.d.map((_, i) => i).filter(i => i >= i0 && (!wk || i === i0 || i === n || evWk(S.d[i]) !== evWk(S.d[i - 1]))), c = a => ks.map(i => a[i]).map(v => v == null || a[i0] == null && iw < 0 ? null : v / (a[i0] ?? a[iw]) * 100); chart('c-ct', { t: 'Rendimento a confronto', d: ks.map(i => S.d[i]), l: [{ v: c(S.w), c: '#ffc24b', n: 'Mondo' }, { v: c(S.s), c: '#6ea8ff', n: 'S&P 500' }, { v: c(S.x), n: 'Tu', w: 2.25 }], f: v => nf(v, 1), h: 260, refs: [100], dl: dmy });
  if (cs) chart('c-cv', { t: 'Conto e versamenti', d: S.d, l: [{ v: S.net, c: '#ffc24b', n: 'Versati' }, { v: S.v, n: 'Conto', w: 2.25 }], f: v => nf(v, 0), h: 240, refs: [], dl: dmy });
}
const ctNote = (C, op, sg) => [C.bad.length ? `<p class="note"><b>${C.bad.length === 1 ? 'Un’operazione da controllare' : C.bad.length + ' operazioni da controllare'}.</b> ${C.bad.slice(0, 3).map(b => `<button class="lk" data-opm="${b[0]}">${esc((opGet(b[0]) || {}).n || '')}</button>: ${esc(b[1])}`).join('; ')}.</p>` : '', op.length ? `<p class="note">Registro e portafoglio non coincidono per ${op.slice(0, 4).map(x => `${esc(x[0])} (registro ${nf(x[1], 0, { maximumFractionDigits: 4 })} quote, portafoglio ${nf(x[2], 0, { maximumFractionDigits: 4 })} quote)`).join(', ')}. <button class="lk" id="op-fix">Usa il registro</button></p>` : '', page !== 'operazioni' && sg.length ? `<p class="note">${sg.length === 1 ? 'C’è un dividendo' : `Ci sono ${sg.length} dividendi`} da confermare. <button class="lk" data-p="operazioni">Vai a Operazioni</button></p>` : ''].join('');

/* ----- operazioni ----- */
const DVW = { USA: .15, Italia: 0 };
function opDivs() { // dividendi passati dei titoli che avevi il giorno dello stacco e che non hai ancora registrato
  const C = conto(), ig = new Set(im().ig), out = []; for (const g of C.T) { const s = g.s, v = s && CL.t[g.n]; if (!v || !v.v) continue; for (const x of v.v) { const pay = x[3] || x[0], q = opQAt(g.n, dAdd(x[0], -1)), k = g.n + '|' + x[0]; if (pay > today() || BK.at && bkOps() && pay <= bkC.to || q < 1e-7 || ig.has(k) || C.L.some(o => o.t === 'd' && o.n === g.n && Math.abs(Date.parse(o.d) - Date.parse(pay)) < 20 * 864e5)) continue; const f = fxAt(s.cur, pay), gr = f ? q * x[1] * f : null, w = DVW[s.country] ?? .15; out.push({ k, n: g.n, d: pay, q, a: x[1], c: s.cur, gr, net: gr && gr * (1 - w) * .74, w }); } } return out.sort((a, b) => b.d.localeCompare(a.d));
}
const opE = o => o.t === 's' ? 0 : /[dmwb]/.test(o.t) ? o.e : o.m ?? o.q * o.p * (opFx(o) || 0); let opF = ''; const OPFS = [['', 'Tutte'], ['av', 'Acquisti e vendite'], ['mw', 'Versamenti'], ['d', 'Dividendi'], ['b', 'Bolli']];
function operazioni() {
  const el = $('p-operazioni'), C = conto(), L0 = [...C.L].reverse(), L = opF ? L0.filter(o => opF.includes(o.t)) : L0, sg = opDivs(); if (!L0.length) { el.innerHTML = ctEmpty(); return; } const bad = new Set(C.bad.map(b => b[0])), ge = Object.fromEntries(C.R.map(r => [r.id, r]));
  el.innerHTML = `${ctNote(C, opDiff(), [])}<div><div class="head"><h2>Operazioni</h2><span class="qf" style="margin:0"><button class="btn" id="op-new">Aggiungi</button><button class="btn ghost" id="op-imp">Importa file</button><button class="btn ghost" id="op-ini">Aggiungi posizioni di oggi</button></span></div><p class="xs mut" style="margin-bottom:8px">Tocca una riga per modificarla. Quantità e prezzo medio del portafoglio seguono questo registro.${BK.at && bkOps() ? ` Il file della banca arriva al ${dmy(bkC.to)}.` : ''}</p>${C.c.on ? seg('op-fi', OPFS, opF) : ''}
  ${tbl('opt', [['Data', o => dmy(o.d), o => o.d], ['Tipo', o => `<span class="${/[adm]/.test(o.t) ? 'up' : o.t === 'v' ? 'dn' : 'mut'}">${OPK[o.t]}</span>${bad.has(o.id) ? ' <b class="dn">!</b>' : ''}`, o => OPK[o.t]], ['Titolo', o => esc(o.n || '–'), o => o.n], ['Quantità', o => /[dmwb]/.test(o.t) ? '–' : o.t === 's' ? `1 → ${nf(o.q, 0, { maximumFractionDigits: 4 })}` : nf(o.q, 0, { maximumFractionDigits: 4 }), o => o.q, 'r'], ['Prezzo', o => /[dsmwb]/.test(o.t) ? '–' : price(o.p, o.c), null, 'r'], ['In euro', o => o.t === 's' ? '–' : eur(opE(o), 2), o => opE(o), 'r'], ['Commissioni', o => o.k ? eur(o.k, 2) : '–', o => o.k, 'r'], ...(C.c.on ? [['Tasse', o => o.g ? eur(o.g, 2) : '–', o => o.g || 0, 'r']] : []), ['Guadagno', o => ge[o.id] ? `<span class="${cl(ge[o.id].g)}">${eurS(ge[o.id].g)}</span>` : '–', o => ge[o.id] ? ge[o.id].g : null, 'r'], ['Nota', o => esc(o.x), null, 'w']], L, { attr: o => `data-opm="${o.id}"`, name: 'Operazioni', tall: L.length > 25 })}</div>
  ${sg.length ? `<div>${h2('Dividendi da confermare', 'li avevi il giorno dello stacco')}<p class="xs mut" style="margin-bottom:8px">Il netto è una stima: tolgo la ritenuta estera (15%) e il 26% italiano. Correggilo con quello che vedi in banca.</p>${tbl('opd', [['Pagamento', x => dmy(x.d), x => x.d], ['Titolo', x => esc(x.n), x => x.n], ['Per azione', x => price(x.a, x.c), null, 'r'], ['Lordo', x => eur(x.gr, 2), x => x.gr, 'r'], ['Netto stimato', x => eur(x.net, 2), x => x.net, 'r'], ['', x => `<button class="btn ghost" data-dvy="${esc(x.k)}" style="min-height:36px">Conferma</button> <button class="btn ghost" data-dvn="${esc(x.k)}" style="min-height:36px">Ignora</button>`, null]], sg, { name: 'Dividendi da confermare' })}</div>` : ''}
  <details><summary>Cosa scrivere</summary><p><b>Acquisto e vendita.</b> Data, quantità, prezzo e commissioni della conferma della banca. Se il prezzo è in valuta estera scrivi anche il cambio della banca, oppure lascia vuoto e uso quello del giorno.</p><p><b>Dividendo.</b> Il netto arrivato sul conto, in euro.</p><p><b>Frazionamento.</b> Se 1 azione è diventata 10, scrivi 10. Le operazioni precedenti si adeguano da sole.</p><p><b>Versamento e prelievo.</b> I soldi messi sul conto o tolti. Con almeno un versamento l’app tiene conto anche della liquidità.</p><p><b>File di Trade Republic.</b> Puoi importarlo ogni volta che vuoi: le operazioni già presenti non si ripetono e le tue correzioni restano.</p><p><b>Dove vanno i dati.</b> Nel tuo archivio privato e, cifrati, verso l’app sul telefono. Non vengono inviati nelle domande a Claude dentro l’app.</p></details>`;
}
const opNum = t => { t = String(t ?? '').replace(/[\s'’€$£]/g, ''); if (!t) return null; const a = t.lastIndexOf(','), b = t.lastIndexOf('.'); if (a > -1 && b > -1) t = a > b ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''); else if (a > -1) t = t.replace(',', '.'); const v = +t; return t !== '' && isFinite(v) ? v : NaN; }, itNum = t => { t = String(t ?? '').replace(/[\s€]/g, ''); return t ? pnum(t) : null; };
const opIn = v => v == null ? '' : v.toLocaleString('it-IT', { maximumFractionDigits: 8, useGrouping: false }), opPick = n => [['Portafoglio', own()], ['Altri', D.stocks.filter(s => !s.own).sort((x, y) => x.n.localeCompare(y.n, 'it'))]].map(g => `<optgroup label="${g[0]}">${g[1].map(s => `<option ${s.n === n ? 'selected' : ''}>${esc(s.n)}</option>`).join('')}</optgroup>`).join('');
function opForm(id, p = {}) {
  const a = id && opGet(id) || { t: 'a', n: (own()[0] || D.stocks[0]).n, d: today(), q: null, p: null, c: '', f: null, k: 0, e: null, x: '', ...p }, s = byN(a.n), c = a.c || s && s.cur || 'EUR';
  dlgSet(id ? 'Modifica operazione' : 'Nuova operazione', '', `<div class="agf opf" data-id="${esc(id || '')}" data-ig="${esc(p.ig || '')}"><label>Tipo<select class="fld" id="op-t">${Object.entries(OPK).map(k => `<option value="${k[0]}" ${k[0] === a.t ? 'selected' : ''}>${k[1]}</option>`).join('')}</select></label><label data-f="iavds">Titolo<select class="fld" id="op-n">${s || !a.n ? '' : `<option selected>${esc(a.n)}</option>`}${opPick(a.n)}</select></label>
  <div class="ag2"><label>Data<input class="fld" id="op-d" type="date" max="${today()}" value="${a.d}"></label><label data-f="iavs"><span id="op-ql">Quantità</span><input class="fld" id="op-q" inputmode="decimal" autocomplete="off" value="${opIn(a.q)}"></label></div>
  <div class="ag2" data-f="iav"><label>Prezzo di una quota<input class="fld" id="op-p" inputmode="decimal" autocomplete="off" value="${opIn(a.p)}"></label><label>Valuta del prezzo<select class="fld" id="op-c">${OCU.map(q => `<option value="${q}" ${q === c ? 'selected' : ''}>${q === 'GBX' ? 'pence' : q}</option>`).join('')}</select></label></div>
  <div class="ag2" data-f="iav"><label id="op-fl">Cambio, se lo conosci<input class="fld" id="op-f" inputmode="decimal" autocomplete="off" value="${opIn(a.f)}"></label><label>Commissioni in €<input class="fld" id="op-k" inputmode="decimal" autocomplete="off" value="${a.k ? opIn(a.k) : ''}" placeholder="0"></label></div>
  <label data-f="av">Tasse trattenute in €, se le conosci<input class="fld" id="op-g" inputmode="decimal" autocomplete="off" value="${a.g ? opIn(a.g) : ''}" placeholder="0"></label>
  <label data-f="dmwb"><span id="op-el"></span><input class="fld" id="op-e" inputmode="decimal" autocomplete="off" value="${opIn(a.e)}"></label><label data-f="m">Costo della ricarica in €, se c’è<input class="fld" id="op-mk" inputmode="decimal" autocomplete="off" value="${a.t === 'm' && a.k ? opIn(a.k) : ''}" placeholder="0"></label><label>Nota<input class="fld" id="op-x" maxlength="300" autocomplete="off" value="${esc(a.x)}"></label>
  <p class="sm" id="op-m" role="status" style="min-height:44px;margin:10px 0"></p><div class="qf"><button class="btn" id="op-ok">Salva</button>${id ? '<button class="btn ghost" id="op-del">Elimina</button>' : ''}</div></div>`); opSay();
}
// il cambio può essere scritto nei due versi: tengo quello vicino al mercato di quel giorno (m = euro per 1 unità)
const fxBest = (f, m) => { const a = Math.abs(Math.log(f * m)), b = Math.abs(Math.log(m / f)); return Math.min(a, b) > .14 ? null : b < a ? 1 / f : f; };
function opRead() {
  const v = i => $(i).value, t = v('op-t'), n = /[mwb]/.test(t) ? '' : v('op-n'), o0 = opGet(document.querySelector('.opf').dataset.id), d = v('op-d'), c = v('op-c'), N = i => itNum(v(i)), r = { t, n, d, q: null, p: null, c: /[dsmwb]/.test(t) ? 'EUR' : c, f: null, k: 0, e: null, x: v('op-x').trim() };
  if (!isD(d)) return { err: 'Scegli la data.', k: 'op-d' }; if (d > today()) return { err: 'La data è nel futuro.', k: 'op-d' };
  if (o0 && o0.d === d && o0.t === t && o0.h) r.h = o0.h;
  if (/[dmwb]/.test(t)) { r.e = N('op-e'); if (t === 'm') r.k = N('op-mk') || 0; if (t === 'd' && o0 && o0.g) r.g = o0.g; return (t === 'b' ? r.e : r.e > 0) && r.k >= 0 ? r : { err: 'Scrivi l’importo in euro.', k: 'op-e' }; } r.q = N('op-q'); if (!(r.q > 0)) return { err: t === 's' ? 'Scrivi quante azioni diventa ognuna, per esempio 10.' : 'Scrivi quante quote.', k: 'op-q' }; if (t === 's') return r;
  r.p = N('op-p'); if (r.p == null || !(r.p >= 0)) return { err: 'Scrivi il prezzo.', k: 'op-p' }; const f = N('op-f'); if (f != null && !(f > 0)) return { err: 'Il cambio non è un numero.', k: 'op-f' }; r.f = c === 'EUR' ? null : f; r.k = N('op-k') || 0; if (!(r.k >= 0)) return { err: 'Le commissioni non sono un numero.', k: 'op-k' }; const g = t === 'i' ? 0 : N('op-g') || 0; if (!(g >= 0)) return { err: 'Le tasse non sono un numero.', k: 'op-g' }; if (g) r.g = g; if (o0 && o0.m != null && o0.q === r.q && o0.p === r.p && o0.c === r.c) r.m = o0.m;
  const m = c === 'EUR' ? 1 : fxAt(c === 'GBX' ? 'GBP' : c, d); if (c !== 'EUR' && !f && !m) return { err: 'Non ho il cambio di quel giorno: scrivilo tu.', k: 'op-f' }; if (f && m) { const z = fxBest(f, m); if (z) r.f = z; else return { err: `Il cambio è lontano da quello di quel giorno, circa ${nf(1 / m, 4)} ${c === 'GBX' ? 'GBP' : c} per 1 €.`, k: 'op-f' }; } return r;
}
function opSay(press) {
  const t = $('op-t'); if (!t) return null; document.querySelectorAll('.opf [data-f]').forEach(e => { e.hidden = !e.dataset.f.includes(t.value); }); $('op-el').textContent = { m: 'Arrivato sul conto, in €', w: 'Quanto hai prelevato, in €', b: 'Quanto hai pagato, in € (con il meno se è un rimborso)' }[t.value] || 'Netto arrivato sul conto, in €'; $('op-ql').textContent = t.value === 's' ? 'Ogni azione diventa' : 'Quantità'; const c = $('op-c').value, d = $('op-d').value, m = c !== 'EUR' && isD(d) ? fxAt(c === 'GBX' ? 'GBP' : c, d) : null; $('op-fl').hidden = c === 'EUR' || !/[iav]/.test(t.value); $('op-f').placeholder = m ? `${nf(1 / m, 4)} per 1 €` : 'per 1 €';
  const r = opRead(), id = document.querySelector('.opf').dataset.id || 'nuova1'; let h = r.err ? press ? `<span class="dn">${esc(r.err)}</span>` : '' : ''; if (!r.err && /[iav]/.test(r.t)) { const o = { ...r, id, at: '9' }, C = conto(o), b = C.bad.find(x => x[0] === id), f = opFx(o), s = byN(r.n), px = s && pxAt(s, r.d), pp = px && f ? px * kOf(s) * fxS(s, r.d) / (r.p * f) : null, R = C.R.find(x => x.id === id); h = `Totale <b>${eur(r.q * r.p * f + (r.t === 'v' ? -r.k : r.k), 2)}</b>${R ? `, guadagno <b class="${cl(R.g)}">${eurS(R.g)}</b>` : ''}.${b ? ` <span class="dn">Attenzione: ${esc(b[1])}.</span>` : ''}${pp && (pp > 1.35 || pp < .74) ? ` <span class="dn">Quel giorno il prezzo era circa ${price(px, s.cur)}: controlla prezzo e valuta.</span>` : ''}`; if (b && press) { $('op-m').innerHTML = h; return null; } } $('op-m').innerHTML = h; if (r.err) { if (press) $(r.k).focus(); return null; } return r;
}
function opIniForm() {
  const C = conto(), o = own().filter(s => s.q && !C.L.some(x => x.n === s.n && x.t !== 'd')), z = o.filter(s => !s.pm); if (!o.length) return dlgSet('Posizioni di oggi', '', '<p>Tutti i titoli del portafoglio sono già nel registro.</p>');
  dlgSet('Parti da quello che ho', `${o.length} titoli`, `<div class="agf"><p>Registro le quantità che hai adesso come posizioni di partenza. Da quel giorno calcolo il rendimento.</p><label style="margin-top:14px">Da che giorno le hai?<input class="fld" id="oi-d" type="date" max="${today()}" value="${today()}"></label><p class="sm mut">Se non sai la data lascia oggi: il conteggio parte da adesso. Se la sai, puoi poi correggere titolo per titolo.</p>${z.length ? `<p class="sm" style="margin-top:10px">${z.length === o.length ? 'Non hai scritto i prezzi medi' : `Senza prezzo medio: ${z.slice(0, 5).map(s => esc(s.n)).join(', ')}${z.length > 5 ? ` e altri ${z.length - 5}` : ''}`}. Per questi parto dal prezzo di quel giorno, quindi il guadagno precedente non si vede. <button class="lk" id="po-open">Scrivi i prezzi medi</button></p>` : ''}<p class="sm" id="oi-m" role="status" style="min-height:22px;margin:10px 0"></p><div class="qf"><button class="btn" id="oi-ok">Registra</button></div></div>`);
}
function opIniGo() {
  const d = $('oi-d').value; if (!isD(d) || d > today()) { $('oi-m').innerHTML = '<span class="dn">Scegli una data fino a oggi.</span>'; return; } const C = conto(), l = [], no = []; for (const s of own()) { if (!s.q || C.L.some(x => x.n === s.n && x.t !== 'd')) continue; const m = d === today() ? s.pe : pEur(s, d), p = s.pm ? s.pm : m, c = s.pm ? s.pc : 'EUR'; if (!p || !OCU.includes(c)) { no.push(s.n); continue; } l.push([ctId('o'), { t: 'i', n: s.n, d, q: s.q, p: +p.toPrecision(9), c, f: null, k: 0, e: null, x: s.pm ? '' : 'prezzo di quel giorno' }]); }
  if (!l.length) { $('oi-m').innerHTML = '<span class="dn">Non ho i prezzi di quel giorno: scegline un altro.</span>'; return; } $('dlg').close(); opSet(l); if (page !== 'rendimento') nav('rendimento'); status(no.length ? `Registrati ${l.length} titoli. Mancano i prezzi di ${no.join(', ')}: aggiungili a mano.` : `Registrati ${l.length} titoli.`);
}

/* importazione dal file della banca: riconosce le colonne, poi chiede conferma */
const IMF = [['d', 'Data', /data|date|giorno/i], ['t', 'Tipo di operazione', /tipo|operazione|segno|causale|type|action|side|transaction/i], ['n', 'Titolo', /titolo|descrizione|strumento|nome|security|name|description|instrument|product|simbolo|symbol|ticker/i], ['q', 'Quantità', /quant|q\.t|qty|shares|units|pezzi|nominale/i], ['p', 'Prezzo', /prezzo|price|corso/i], ['c', 'Valuta', /valuta|divisa|currency|ccy/i], ['f', 'Cambio', /cambio|exchange|fx/i], ['k', 'Commissioni', /commiss|spese|fee|costi/i], ['e', 'Netto in €', /netto|controvalore|net amount|importo|amount|total/i]]; let IX = null;
const imDate = (t, us) => { if (t instanceof Date) return t.toLocaleDateString('sv-SE'); t = String(t ?? '').trim(); let m = /^(\d{4})-(\d\d)-(\d\d)/.exec(t); if (m) return m[0]; m = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})/.exec(t); if (m) { let [, a, b, y] = m; if (us) [a, b] = [b, a]; y = y.length === 2 ? '20' + y : y; const d = `${y}-${b.padStart(2, '0')}-${a.padStart(2, '0')}`; return isD(d) && !isNaN(Date.parse(d)) ? d : null; } if (/^\d{5}(\.\d+)?$/.test(t)) return new Date((+t - 25569) * 864e5).toISOString().slice(0, 10); return null; };
const imKind = t => /divid|cedol|coupon|distrib/i.test(t) ? 'd' : /vend|sell|sold|sale/i.test(t) || /^v$|^s$/i.test(t.trim()) ? 'v' : /acq|buy|bought|compr|sottoscr|purchase/i.test(t) || /^[ab]$/i.test(t.trim()) ? 'a' : null, imNm = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\b(inc|corp|corporation|co|plc|spa|s p a|nv|sa|se|ag|ltd|adr|class|cl|a|b|the|azioni|ord|common|stock|holdings?|group|company|acc|ucits|etf)\b/g, ' ').replace(/\s+/g, ' ').trim();
function imFind(t) { const mp = im().mp[String(t).slice(0, 120)]; if (mp && byN(mp)) return mp; const u = String(t).trim().toUpperCase(), a = D.stocks.find(s => { const k = (s.tk || '').split(':')[1]; return k && (k === u || u.startsWith(k + '.') || (s.tk || '').toUpperCase() === u); }); if (a) return a.n; const w = imNm(t); if (w.length < 3) return ''; let best = '', bs = 0; for (const s of D.stocks) { const x = imNm(s.n); if (!x) continue; if (x === w) return s.n; const A = w.split(' '), B = x.split(' '), c = B.filter(q => q.length > 2 && A.includes(q)).length, sc = A[0] === B[0] && B[0].length > 2 ? c / B.length + .3 : c / B.length * .7; if (sc > bs) { bs = sc; best = s.n; } } return bs >= .8 ? best : ''; }
function imCsv(t) { t = t.replace(/^\ufeff/, ''); const h = t.split(/\r?\n/).slice(0, 15).join('\n'), s = [';', '\t', ','].map(c => [h.split(c).length, c]).sort((a, b) => b[0] - a[0])[0][1], R = []; let r = [], c = '', q = false; for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === s) { r.push(c); c = ''; } else if (x === '\n' || x === '\r') { if (x === '\r' && t[i + 1] === '\n') i++; r.push(c); R.push(r); r = []; c = ''; } else c += x; } if (c || r.length) { r.push(c); R.push(r); } return R.filter(r => r.some(x => String(x).trim())); }
const imForm = () => dlgSet('Importa il file della banca', 'CSV o Excel con l’elenco delle operazioni', `<div class="agf"><p>Scarica dal sito della banca l’elenco degli eseguiti o dei movimenti titoli e sceglilo qui. Il file resta su questo dispositivo: salvo solo le operazioni che confermi.</p><label style="margin-top:14px">File<input class="fld" id="im-file" type="file" accept=".csv,.txt,.xlsx,.xls,text/csv" style="padding:9px"></label><p class="sm" id="im-m" role="status" style="min-height:22px"></p></div>`);
async function imLoad(f) {
  const m = t => { const e = $('im-m'); if (e) e.innerHTML = t; }; try { m('Leggo il file…'); if (f.size > 8e6) throw new Error('il file è troppo grande'); let R; if (/\.xlsx?$/i.test(f.name)) { await lib(); const w = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: true }); R = w.SheetNames.map(n => XLSX.utils.sheet_to_json(w.Sheets[n], { header: 1, raw: true, defval: '' })).sort((a, b) => b.length - a.length)[0].filter(r => r.some(x => String(x).trim())); } else { const b = await f.arrayBuffer(); let t = new TextDecoder().decode(b); if (t.includes('\ufffd')) t = new TextDecoder('windows-1252').decode(b); R = imCsv(t); }
    const tr = R.findIndex(r => r.includes('transaction_id') && r.includes('account_type')); if (tr >= 0) return bkDraw(R, tr);
    let h = -1, bs = 2; R.slice(0, 40).forEach((r, i) => { const n = new Set(r.flatMap(x => IMF.filter(k => k[2].test(String(x)) && String(x).length < 45).map(k => k[0]))).size; if (n > bs) { bs = n; h = i; } }); if (h < 0) throw new Error('non trovo una riga con i nomi delle colonne (data, titolo, quantità, prezzo)');
    const H = R[h].map(x => String(x).trim()), col = {}, used = new Set(); for (const [k, , re] of IMF) { let i = H.findIndex((x, i) => !used.has(i) && re.test(x) && !(k === 'd' && /valuta/i.test(x)) && !(k === 'c' && /data/i.test(x)) && !(k === 'p' && /data|medio/i.test(x)) && !(k === 't' && /data/i.test(x)) && !(k === 'n' && /oper/i.test(x)) && !(k === 'q' && /residu/i.test(x))); if (i >= 0) { col[k] = i; used.add(i); } } IX = { H, R: R.slice(h + 1).slice(0, 3000), col, to: {} }; imDraw();
  } catch (e) { m(`<span class="dn">Non riesco a leggerlo: ${esc(e.message)}. Prova a scaricarlo in formato CSV o Excel, oppure mandalo a Claude in conversazione.</span>`); }
}
// l'esportazione di Trade Republic ha sempre le stesse colonne e un codice per ogni riga: si può reimportare senza doppioni
let BN = null; const bkNm = t => { const m = im().mp[t]; if (m) return m; const f = imFind(t), a = imNm(t), b = f && imNm(f); return f && a && b && (a === b || a.startsWith(b + ' ') || b.startsWith(a + ' ')) ? f : t; };
function bkRead(R, h) {
  const H = R[h].map(x => String(x).trim()), old = new Map(BK.at ? BK.r.map(r => [r[0], r]) : []), q = {}, out = [], X = R.slice(h + 1).map(r => Object.fromEntries(H.map((k, i) => [k, r[i] ?? '']))).filter(x => x.transaction_id && isD(String(x.date).slice(0, 10))).sort((x, y) => String(x.datetime).localeCompare(String(y.datetime))), N = v => { const n = +String(v ?? '').trim(); return isFinite(n) ? n : 0; }, r6 = v => +v.toFixed(8), odd = [];
  for (const x of X) {
    const id = 'tr' + String(x.transaction_id).replace(/[^0-9a-f]/g, '').slice(-20), d = String(x.date).slice(0, 10), tm = /T(\d\d:\d\d:\d\d(?:\.\d{1,3})?)/.exec(x.datetime), hh = tm ? tm[1] : '', ty = x.type, n = x.symbol ? bkNm(String(x.name).trim()).slice(0, 80) : '', s = N(x.shares), am = N(x.amount), k = r6(-N(x.fee)), g = r6(-N(x.tax)), row = o => out.push(BKF.map(z => z === 'id' ? id : z === 'd' ? d : z === 'h' ? hh : o[z] ?? null));
    if (x.currency && x.currency !== 'EUR') { odd.push(ty); continue; } const sum = am - k - g;
    if (ty === 'BUY' || ty === 'SELL') { q[x.symbol] = (q[x.symbol] || 0) + s; row({ t: ty === 'BUY' ? 'a' : 'v', n, q: Math.abs(s), p: N(x.price), m: Math.abs(am), k, g }); }
    else if (ty === 'DIVIDEND') row({ t: 'd', n, e: r6(sum), g }); else if (ty === 'SPLIT' && q[x.symbol] > 0) { const f = (q[x.symbol] + s) / q[x.symbol]; q[x.symbol] += s; row({ t: 's', n, q: +f.toFixed(6) }); }
    else if (ty === 'TAX_OPTIMIZATION') { if (sum) row({ t: 'b', e: r6(-sum), x: /stamp/i.test(x.description) ? 'Bollo' : 'Conguaglio imposta' + (x.name || / \S{12} /.test(x.description) ? ' ' + String(x.description).replace(/^.*?[A-Z]{2}[A-Z0-9]{10} /, '').replace(/ \(Invoice.*$/, '') : '') }); }
    else if (/INPAYMENT|INBOUND/.test(ty)) row({ t: 'm', e: r6(am - k), k, x: /apple pay/i.test(x.description) ? 'Ricarica con Apple Pay' : /card/i.test(x.description) ? 'Ricarica con carta' : 'Bonifico' });
    else if (/OUTPAYMENT|OUTBOUND|CARD/.test(ty) && sum < 0) row({ t: 'w', e: r6(-sum), x: /CARD/.test(ty) ? 'Pagamento con carta' : 'Bonifico' }); else if (/INTEREST/.test(ty)) row({ t: 'b', e: r6(-sum), x: 'Interessi ricevuti' }); else { odd.push(ty); if (sum) row(sum > 0 ? { t: 'b', e: r6(-sum), x: 'Accredito: ' + ty } : { t: 'b', e: r6(-sum), x: 'Addebito: ' + ty }); }
  }
  let nu = 0; for (const r of out) { if (!old.has(r[0])) nu++; old.set(r[0], r); } return { r: [...old.values()].sort((a, b) => (a[3] + (a[4] || '')).localeCompare(b[3] + (b[4] || ''))), nu, tot: out.length, odd, out };
}
function bkDraw(R, h) {
  BN = bkRead(R, h); const o = BN.out, c = t => o.filter(r => r[1] === t).length, no = [...new Set(o.filter(r => r[2] && !byN(r[2])).map(r => r[2]))], man = Object.keys(OP).filter(id => { const v = cleanOp(OP[id]); return v && !v.del && !id.startsWith('tr'); }).length;
  dlgSet('Controlla prima di importare', 'File di Trade Republic', `<div class="agf"><p class="big">${BN.nu} ${BN.nu === 1 ? 'riga nuova' : 'righe nuove'}</p><p style="margin-top:8px">Nel file ci sono ${c('a')} acquisti, ${c('v')} vendite, ${c('m')} versamenti, ${c('w')} prelievi, ${c('d')} dividendi e ${c('b')} tra bolli e conguagli${o.length ? `, dal ${dmy(o[0][3])} al ${dmy(o[o.length - 1][3])}` : ''}. Quelle già presenti non si ripetono.</p>${no.length ? `<p class="sm mut" style="margin-top:8px">Non sono nell’elenco dell’app, li conto lo stesso: ${esc(no.join(', '))}.</p>` : ''}${BN.odd.length ? `<p class="sm" style="margin-top:8px">Voci che non conosco: ${esc([...new Set(BN.odd)].join(', '))}. Controllale in Operazioni.</p>` : ''}${man ? `<p class="sm dn" style="margin-top:8px">Nel registro ci sono già ${man} operazioni inserite in altro modo. Se sono le stesse del file, eliminale per non contarle due volte.</p>` : ''}<div class="qf" style="margin-top:14px"><button class="btn" id="bk-ok" ${o.length ? '' : 'disabled'}>Importa</button><button class="btn ghost" data-x>Annulla</button></div></div>`);
}
function bkGo() { const r = BN.r, ns = [...new Set(BN.out.map(x => x[2]).filter(Boolean))], nu = BN.nu; BN = null; $('dlg').close(); bkMerge({ at: new Date().toISOString(), r }); bkPut(); const C = conto(), l = ns.filter(n => { const s = byN(n), g = C.P[n]; return s && g && Math.abs((s.own ? s.q || 0 : 0) - g.q) > 1e-6; }); if (l.length) opSync(l); say('bk'); status(`Importate ${nu} righe nuove.`); }
function imRows() {
  const { R, col, to } = IX, g = (r, k) => col[k] == null ? '' : r[col[k]], us = R.some(r => { const m = /^(\d{1,2})[/.\-](\d{1,2})[/.\-]\d{2,4}/.exec(String(g(r, 'd'))); return m && +m[2] > 12; }), all = R.flatMap(r => ['q', 'p', 'k', 'e'].map(k => String(g(r, k)))), it = all.some(t => /,\d{1,2}$|,\d{4,}$/.test(t)) || !all.some(t => /\.\d{1,2}$|\.\d{4,}$/.test(t)), N = x => { if (typeof x === 'number') return x; let t = String(x ?? '').replace(/[^\d.,\-+]/g, ''); if (!t) return null; t = it ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''); const v = +t; return isFinite(v) ? v : null; }, seen = opList(), out = [], sk = { d: 0, k: 0, x: 0 };
  for (const r of R) { const d = imDate(g(r, 'd'), us), nome = String(g(r, 'n')).trim(), q0 = N(g(r, 'q')), p = N(g(r, 'p')), e0 = N(g(r, 'e')); if (!d || !nome) { sk.x++; continue; } let t = imKind(String(g(r, 't'))) || (col.t == null || !String(g(r, 't')).trim() ? q0 < 0 ? 'v' : q0 > 0 && p ? 'a' : null : null); if (!t) { sk.k++; continue; }
    const n = nome in to ? to[nome] : imFind(nome), s = byN(n), k = Math.abs(N(g(r, 'k')) || 0); if (t === 'd') { if (!e0) { sk.x++; continue; } out.push({ nome, t, n, d, q: null, p: null, c: 'EUR', f: null, k: 0, e: Math.abs(e0), x: '' }); continue; } if (!q0 || !p) { sk.x++; continue; }
    let c = String(g(r, 'c')).trim().toUpperCase().replace('GBP.', 'GBX').replace('GBPX', 'GBX').replace('GBX ', 'GBX'); if (!OCU.includes(c)) { c = 'EUR'; if (s && s.cur !== 'EUR') { const a = pxAt(s, d), b = pEur(s, d); if (a && b && Math.abs(Math.log(p / a)) < Math.abs(Math.log(p / b))) c = OCU.includes(s.cur) ? s.cur : 'EUR'; } } let f = N(g(r, 'f')); if (c === 'EUR' || !(f > 0)) f = null; else { const m = fxAt(c === 'GBX' ? 'GBP' : c, d); if (m) f = fxBest(f, m); } out.push({ nome, t, n, d, q: Math.abs(q0), p: Math.abs(p), c, f, k, e: null, x: '' }); }
  for (const o of out) o.dup = !!o.n && seen.some(z => z.t === o.t && z.n === o.n && z.d === o.d && (o.t === 'd' ? Math.abs(z.e - o.e) < .02 : Math.abs(z.q - o.q) < 1e-6 && Math.abs(z.p - o.p) < 1e-4 * o.p + 1e-9)); return { out, sk };
}
function imDraw() {
  const { out, sk } = imRows(), no = [...new Set(out.filter(o => !byN(o.n)).map(o => o.nome))], ok = out.filter(o => byN(o.n) && !o.dup), dup = out.filter(o => o.dup).length; IX.ok = ok;
  dlgSet('Controlla prima di importare', `${ok.length} operazioni pronte`, `<div class="agf"><details ${ok.length ? '' : 'open'}><summary>Colonne riconosciute</summary><div class="par" style="padding-top:10px">${IMF.map(([k, l]) => `<label>${l}<select class="fld" data-imc="${k}"><option value="">non c’è</option>${IX.H.map((h, i) => `<option value="${i}" ${IX.col[k] === i ? 'selected' : ''}>${esc(h || 'colonna ' + (i + 1))}</option>`).join('')}</select></label>`).join('')}</div></details>
  ${no.length ? `<div style="margin-top:14px"><h3>Titoli da abbinare</h3><p class="xs mut">Non li riconosco. Scegli a quale corrispondono, oppure lasciali fuori. Se non sono nell’app, aggiungili prima dalla pagina Titoli.</p>${no.slice(0, 40).map(x => `<label style="margin-top:10px">${esc(x)}<select class="fld" data-imt="${esc(x)}"><option value="">lascia fuori</option>${opPick('')}</select></label>`).join('')}</div>` : ''}
  <div style="margin-top:14px">${tbl('imt', [['Data', o => dmy(o.d), null], ['Tipo', o => OPK[o.t], null], ['Titolo', o => esc(o.n), null], ['Quantità', o => nf(o.q, 0, { maximumFractionDigits: 4 }), null, 'r'], ['Prezzo', o => o.t === 'd' ? '–' : price(o.p, o.c), null, 'r'], ['Commissioni', o => o.k ? eur(o.k, 2) : '–', null, 'r'], ['Netto', o => o.e ? eur(o.e, 2) : '–', null, 'r']], ok.slice(0, 200), { tall: 1, name: 'Anteprima' })}</div>
  <p class="sm mut" style="margin-top:8px">${[dup ? `${dup} già presenti, le salto` : '', sk.k ? `${sk.k} righe di altro tipo ignorate` : '', sk.x ? `${sk.x} righe incomplete ignorate` : ''].filter(Boolean).join('. ')}${dup || sk.k || sk.x ? '.' : ''}</p><p class="sm" id="im-m" role="status" style="min-height:22px"></p><div class="qf"><button class="btn" id="im-ok" ${ok.length ? '' : 'disabled'}>Importa ${ok.length} operazioni</button><button class="btn ghost" data-x>Annulla</button></div></div>`);
}

/* ----- tasse: stima ----- */
const CAT = { a: 'Azione, ETC o obbligazione', f: 'Fondo o ETF', c: 'Criptovaluta diretta' }, catOf = n => { const c = im().cat[n]; if (c) return c; const s = byN(n); return !s ? 'a' : s.type === 'Crypto' ? 'c' : s.type === 'ETF' && !/physical|etc\b/i.test(s.n) ? 'f' : 'a'; }, rateOf = (c, y) => c === 'c' && y >= 2026 ? .33 : .26;
function tasse_() {
  const C = conto(), I = im(), di = I.reg === 'di', yN = +today().slice(0, 4), B = { a: Object.entries(I.old).map(([y, v]) => ({ y: +y, v, o: 1 })).sort((a, b) => a.y - b.y), c: [] }, Y = {}, yr = y => Y[y] ||= { y, pl: 0, mi: 0, cap: 0, cri: 0, us: 0, tax: 0 }, eat = (b, g, y) => { let u = 0; for (const z of b) { if (z.v <= 0 || z.y + 4 < y || z.y > y) continue; const t = Math.min(z.v, g - u); z.v -= t; u += t; if (g - u < 1e-9) break; } return u; };
  const G = C.R.map(r => ({ ...r, y: +r.d.slice(0, 4), k: catOf(r.n), t: r.rev - (di ? r.li : r.cm) }));
  const one = (y, k, g) => { const o = yr(y), b = k === 'c' ? B.c : B.a; if (k === 'f' && g > 0) { o.cap += g; o.tax += g * .26; return; } if (g < 0) { o.mi -= g; b.push({ y, v: -g }); return; } o[k === 'c' ? 'cri' : 'pl'] += g; const u = eat(b, g, y); o.us += u; o.tax += (g - u) * rateOf(k, y); };
  if (!di) for (const g of G) one(g.y, g.k, g.t); else for (const y of [...new Set(G.map(g => g.y))]) { const L = G.filter(g => g.y === y), S = f => L.filter(f).reduce((t, g) => t + g.t, 0); for (const g of L.filter(g => g.k === 'f' && g.t > 0)) one(y, 'f', g.t); for (const k of ['a', 'c']) { const F = g => k === 'c' ? g.k === 'c' : g.k === 'a' || g.k === 'f' && g.t < 0, n = S(F); if (!L.some(F)) continue; const o = yr(y), pos = S(g => F(g) && g.t > 0), neg = -S(g => F(g) && g.t < 0); o[k === 'c' ? 'cri' : 'pl'] += pos; o.mi += neg; if (n < 0) { (k === 'c' ? B.c : B.a).push({ y, v: -n }); o.us += pos; } else { const u = eat(k === 'c' ? B.c : B.a, n, y); o.us += Math.min(pos, neg) + u; o.tax += (n - u) * rateOf(k, y); } } }
  const live = b => b.filter(z => z.v > .005 && z.y + 4 >= yN), za = live(B.a), zc = live(B.c), av = za.reduce((t, z) => t + z.v, 0), ac = zc.reduce((t, z) => t + z.v, 0);
  const op = C.T.filter(g => g.q && g.val != null).map(g => { const k = catOf(g.n), c = di ? g.lots.reduce((t, l) => t + l.e, 0) : g.ce, x = g.val - c, u = x > 0 ? k === 'a' ? Math.min(x, av) : k === 'c' ? Math.min(x, ac) : 0 : 0, t = Math.max(0, x - u) * rateOf(k, yN); return { g, k, x, u, t, net: g.val - t }; });
  const sum = (k, f) => op.filter(o => o.k === k && f(o.x)).reduce((t, o) => t + o.x, 0), ga = sum('a', x => x > 0), la = -sum('a', x => x < 0) - sum('f', x => x < 0), gf = sum('f', x => x > 0), gc = sum('c', () => true), all = Math.max(0, ga - la - av) * .26 + gf * .26 + Math.max(0, gc - ac) * rateOf('c', yN); return { Y: Object.values(Y).sort((a, b) => b.y - a.y), za, zc, av, op, all, yN, di };
}
function tasse() {
  const el = $('p-tasse'), C = conto(); if (!C.L.length) { el.innerHTML = ctEmpty(); return; } if (!CB) { el.innerHTML = '<p>Carico i cambi storici…</p>'; return; } const T = tasse_(), I = im(), y0 = T.Y.find(y => y.y === T.yN), ex = T.za.filter(z => z.y + 4 === T.yN).reduce((t, z) => t + z.v, 0);
  el.innerHTML = `<div class="tiles">${tile('Imposta sulle vendite del ' + T.yN, eur(y0 ? y0.tax : 0), 'stima, dividendi esclusi')}${C.c.y[T.yN] != null ? tile('Già trattenute dalla banca', eur(C.c.y[T.yN], 2), `sulle vendite del ${T.yN}`) : ''}${tile('Perdite da recuperare', eur(T.av), T.za.length ? `le prime scadono a fine ${Math.min(...T.za.map(z => z.y + 4))}` : 'nessuna')}${tile('Se vendessi tutto oggi', eur(C.val - T.all), `netto, dopo ${eur(T.all)} di imposte`)}${tile('Valore di adesso', eur(C.val), 'prima delle imposte')}</div>
  ${ex > 0 ? `<p class="note"><b>${eur(ex)} di perdite scadono il 31 dicembre ${T.yN}.</b> Dopo non si possono più usare. Conta la data di regolamento, di solito uno o due giorni di Borsa dopo la vendita.</p>` : ''}
  <div><h3>Come tieni le tasse</h3>${seg('tx-r', [['am', 'Amministrato'], ['di', 'Dichiarativo']], I.reg)}<p class="sm mut" style="max-width:80ch">${T.di ? 'Dichiarativo: calcoli e versi tu. Si considerano vendute per prime le quote comprate per ultime, e guadagni e perdite dello stesso anno si compensano fra loro.' : 'Amministrato: pensa a tutto la banca, con il costo medio. Una perdita compensa solo i guadagni che arrivano dopo.'}</p></div>
  <div>${h2('Se vendessi oggi, titolo per titolo')}${tbl('txo', [['Titolo', o => o.g.s ? nm(o.g.s) : esc(o.g.n), o => o.g.n], ['Valore €', ...num(o => o.g.val, 0)], ['Guadagno €', o => `<span class="${cl(o.x)}">${nf(o.x, 0, { signDisplay: 'exceptZero' })}</span>`, o => o.x, 'r'], ['Perdite usate', o => o.u ? eur(o.u) : '–', o => o.u, 'r'], ['Imposta', o => eur(o.t), o => o.t, 'r'], ['Netto', o => eur(o.net), o => o.net, 'r'], ['Tipo per il fisco', o => `<select class="fld" data-txc="${esc(o.g.n)}" aria-label="Tipo fiscale di ${esc(o.g.n)}" style="min-height:36px;min-width:190px">${Object.entries(CAT).map(c => `<option value="${c[0]}" ${c[0] === o.k ? 'selected' : ''}>${c[1]}</option>`).join('')}</select>`, o => o.k]], [...T.op].sort((a, b) => b.g.val - a.g.val), { name: 'Se vendessi oggi' })}<p class="xs mut" style="margin-top:8px">Ogni riga suppone di vendere solo quel titolo.</p></div>
  <div class="two"><div>${h2('Anno per anno')}${T.Y.length ? tbl('txy', [['Anno', y => y.y, y => y.y], ['Guadagni', y => eur(y.pl + y.cap + y.cri), y => y.pl + y.cap + y.cri, 'r'], ['Perdite', y => eur(y.mi), y => y.mi, 'r'], ['Compensati', y => eur(y.us), y => y.us, 'r'], ['Imposta', y => eur(y.tax), y => y.tax, 'r']], T.Y, { name: 'Imposte per anno' }) : '<p class="sm mut">Nessuna vendita nel registro.</p>'}</div>
  <div>${h2('Perdite da recuperare')}${T.za.length || T.zc.length ? tbl('txz', [['Nate nel', z => z.y + (z.o ? ' <span class="mut">scritte da te</span>' : ''), z => z.y], ['Restano', z => eur(z.v), z => z.v, 'r'], ['Scadono', z => '31/12/' + (z.y + 4), z => z.y, 'r'], ['Si usano con', z => T.zc.includes(z) ? 'criptovalute' : 'azioni, ETC, obbligazioni', null, 'l']], [...T.za, ...T.zc], { name: 'Perdite da recuperare' }) : '<p class="sm mut">Nessuna perdita da recuperare.</p>'}<h3 style="margin-top:18px">Perdite di prima del registro</h3><p class="xs mut">Le trovi nel sito della banca, alla voce zainetto fiscale o minusvalenze.</p><div class="par" style="margin-top:8px">${[4, 3, 2, 1, 0].map(k => T.yN - k).map(y => `<label>${y}, in €<input class="fld" inputmode="decimal" data-txo="${y}" value="${opIn(I.old[y] ?? null)}"></label>`).join('')}</div><p class="sm" id="tx-m" role="status" style="min-height:22px"></p></div></div>
  <details><summary>Regole usate e limiti</summary><p><b>Aliquote.</b> 26% su azioni, fondi, ETF ed ETC. 33% sulle criptovalute possedute direttamente, per le vendite dal 2026; prima era 26%.</p><p><b>Fondi ed ETF.</b> Un guadagno su un ETF europeo paga sempre il 26% pieno: le perdite non lo riducono. Una perdita su un ETF invece si può usare con i guadagni di azioni ed ETC.</p><p><b>Durata.</b> Le perdite valgono nell’anno in cui nascono e nei quattro successivi.</p><p><b>Cosa non c’è.</b> Titoli di Stato al 12,5%, bollo, imposta sulle transazioni, conti in più banche separate, partecipazioni importanti e casi particolari. È una stima per ragionare: per la dichiarazione valgono i documenti della banca e il commercialista.</p></details>`;
}

/* ----- diario delle decisioni ----- */
function diario() {
  const L = diList().sort((a, b) => ((b.r && b.r <= today() && !b.z) ? 1 : 0) - ((a.r && a.r <= today() && !a.z) ? 1 : 0) || b.d.localeCompare(a.d)), el = $('p-diario');
  el.innerHTML = `<div><div class="head"><h2>Diario delle decisioni</h2><button class="btn" id="di-new">Scrivi</button></div><p class="sm mut" style="max-width:75ch">Scrivi perché compri, vendi o tieni, e cosa ti farebbe cambiare idea. Quando arriva il giorno di rileggere, vedi com’è andata davvero.</p></div>${L.length ? `<div class="dil">${L.map(x => { const s = byN(x.n), a = s && s.p && x.p ? s.p / x.p - 1 : null, i = spyE(x.d), j = spyE(), f = s && fxS(s, x.d), g = s && fxS(s), ae = a != null && f && g ? (1 + a) * g / f - 1 : a, b = i && j ? j / i - 1 : null, due = x.r && x.r <= today() && !x.z; return `<article class="${due ? 'due' : ''}"><div class="head"><h3>${esc(x.n)} <span class="mut" style="font-weight:400">${DIK[x.t].toLowerCase()} il ${dmy(x.d)}</span></h3><button class="btn ghost" data-dim="${x.id}">${due ? 'Rileggi ora' : 'Modifica'}</button></div>${a != null ? `<p class="sm">Allora ${price(x.p, x.c)}, oggi ${price(s.p, s.cur)}: ${chg(ae)} in euro${b != null ? `, S&amp;P 500 ${chg(b)}` : ''}</p>` : ''}${x.w ? `<p><b>Perché</b><br>${esc(x.w).replace(/\n/g, '<br>')}</p>` : ''}${x.k ? `<p><b>Cambio idea se</b><br>${esc(x.k).replace(/\n/g, '<br>')}</p>` : ''}${x.z ? `<p><b>Com’è andata</b><br>${esc(x.z).replace(/\n/g, '<br>')}</p>` : x.r ? `<p class="xs ${due ? 'dn' : 'mut'}">${due ? 'Da rileggere dal ' : 'Da rileggere il '}${dmy(x.r)}</p>` : ''}</article>`; }).join('')}</div>` : '<p class="mut" style="margin-top:14px">Ancora niente. Comincia dall’ultimo titolo che hai comprato.</p>'}`;
}
function diForm(id, p = {}) {
  const a = id && cleanDi(DI[id]) || { n: (own()[0] || D.stocks[0]).n, t: 'c', d: today(), w: '', k: '', r: dAdd(today(), 182), z: '', ...p }; dlgSet(id ? 'Modifica nota' : 'Nuova nota', '', `<div class="agf dif" data-id="${esc(id || '')}"><div class="ag2"><label>Titolo<select class="fld" id="di-n">${opPick(a.n)}</select></label><label>Decisione<select class="fld" id="di-t">${Object.entries(DIK).map(k => `<option value="${k[0]}" ${k[0] === a.t ? 'selected' : ''}>${k[1]}</option>`).join('')}</select></label></div><div class="ag2"><label>Giorno<input class="fld" id="di-d" type="date" max="${today()}" value="${a.d}"></label><label>Rileggi il<input class="fld" id="di-r" type="date" value="${a.r || ''}"></label></div><label>Perché<textarea class="fld" id="di-w" rows="4" maxlength="1500">${esc(a.w)}</textarea></label><label>Cosa mi farebbe cambiare idea<textarea class="fld" id="di-k" rows="3" maxlength="1500">${esc(a.k)}</textarea></label>${id ? `<label>Com’è andata<textarea class="fld" id="di-z" rows="3" maxlength="1500">${esc(a.z)}</textarea></label>` : ''}<p class="sm" id="di-m" role="status" style="min-height:22px"></p><div class="qf"><button class="btn" id="di-ok">Salva</button>${id ? '<button class="btn ghost" id="di-del">Elimina</button>' : ''}</div></div>`);
}

/* ----- concentrazione e valuta ----- */
const SGD = { t: .15, s: .35, v: .7, p: .5 }, SGN = { t: 'Un titolo', s: 'Un settore', p: 'Un Paese (USA esclusi)', v: 'Una valuta estera' }, SUBK = [['rischio', 'Rischio'], ['concentra', 'Concentrazione'], ['crisi', 'Prova di crisi']];
function concentra() {
  const el = $('p-concentra'), o = own().filter(s => s.val), V = o.reduce((t, s) => t + s.val, 0); if (!V) { el.innerHTML = vuoto(); return; } const G = f => { const m = {}; for (const s of o) { const k = f(s) || 'non indicato'; (m[k] ||= { k, v: 0, n: 0 }).v += s.val; m[k].n++; } return Object.values(m).map(x => ({ ...x, w: x.v / V })).sort((a, b) => b.v - a.v); }, T = G(s => s.n), S = G(s => s.sec), P = G(s => s.country), C = G(s => fxOf(s)), sg = { ...SGD, ...im().sg };
  const eff = 1 / T.reduce((t, x) => t + x.w * x.w, 0), av = [...T.filter(x => x.w > sg.t).map(x => ['Titolo', x, sg.t]), ...S.filter(x => x.w > sg.s).map(x => ['Settore', x, sg.s]), ...P.filter(x => x.k !== 'USA' && x.w > sg.p).map(x => ['Paese', x, sg.p]), ...C.filter(x => x.k !== 'EUR' && x.w > sg.v).map(x => ['Valuta', x, sg.v])], fx = C.filter(x => x.k !== 'EUR'), ext = fx.reduce((t, x) => t + x.w, 0), CN = { EUR: 'Euro', USD: 'Dollaro USA', GBP: 'Sterlina', CAD: 'Dollaro canadese', AUD: 'Dollaro australiano', KRW: 'Won coreano' }, bar = (L, l, f = k => k) => `<div class="cnb">${L.slice(0, 8).map(x => `<div><span>${esc(f(x.k))}</span><span class="cnt"><i style="width:${x.w * 100}%;background:${l && x.w > l ? 'var(--dn)' : '#b7b9bd'}"></i>${l ? `<u style="left:${l * 100}%"></u>` : ''}</span><b>${pct(x.w, 0, false)}</b></div>`).join('')}${L.length > 8 ? `<p class="xs mut">e altri ${L.length - 8}, in tutto ${pct(L.slice(8).reduce((t, x) => t + x.w, 0), 0, false)}</p>` : ''}</div>`;
  el.innerHTML = `<div class="tiles">${tile('Titolo più pesante', pct(T[0].w, 0, false), esc(T[0].k))}${tile('Settore più pesante', pct(S[0].w, 0, false), esc(S[0].k))}${tile('In valuta estera', pct(ext, 0, false), fx[0] ? `soprattutto ${CN[fx[0].k] || fx[0].k}` : 'tutto in euro')}${tile('È come avere', nf(eff, 1) + ' titoli', `uguali tra loro, invece di ${o.length}`)}</div>
  <div>${av.length ? `${h2('Sopra le tue soglie')}<ul class="cvl">${av.map(([k, x, l]) => `<li><b>${k}: ${esc(CN[x.k] || x.k)} è al ${pct(x.w, 0, false)}</b>, la tua soglia è ${pct(l, 0, false)}. Se scendesse del 20%, il portafoglio perderebbe il ${pct(x.w * .2, 1, false)}, circa ${eur(x.v * .2)}.</li>`).join('')}</ul>` : `<p>Nessuna voce supera le tue soglie.</p>`}</div>
  <div class="two"><div>${h2('Titoli')}${bar(T, sg.t)}</div><div>${h2('Settori')}${bar(S, sg.s)}</div><div>${h2('Valute')}${bar(C, sg.v, k => CN[k] || k)}</div><div>${h2('Paesi')}${bar(P)}</div></div>
  ${fx.length ? `<div>${h2('Se la valuta si indebolisce', 'a prezzi dei titoli fermi')}${tbl('cnf', [['Valuta', x => esc(CN[x.k] || x.k), null], ['Investito', x => eur(x.v), x => x.v, 'r'], ['−5%', x => `<span class="dn">${eurS(-x.v * .05)}</span>`, null, 'r'], ['−10%', x => `<span class="dn">${eurS(-x.v * .1)}</span>`, null, 'r'], ['−20%', x => `<span class="dn">${eurS(-x.v * .2)}</span>`, null, 'r'], ['Oggi', x => { const a = fxAt(x.k); return a ? `1 € = ${nf(1 / a, x.k === 'KRW' ? 0 : 4)} ${x.k}` : '–'; }, null, 'r']], fx, { name: 'Effetto del cambio' })}<p class="xs mut" style="margin-top:8px;max-width:80ch">Conta la valuta in cui il titolo è quotato. Molte aziende americane incassano anche in altre valute, quindi l’effetto reale può essere più piccolo. Nelle crisi il dollaro a volte sale e attenua le perdite: guarda la Prova di crisi.</p></div>` : ''}
  <div>${h2('Le tue soglie')}<div class="par" style="max-width:820px">${['t', 's', 'v', 'p'].map(k => `<label>${SGN[k]}, al massimo %<input class="fld" inputmode="decimal" data-sg="${k}" value="${opIn(+(sg[k] * 100).toFixed(1))}"></label>`).join('')}</div><p class="sm" id="cn-m" role="status" style="min-height:22px"></p><p class="xs mut">I valori di partenza sono scelti da me per farti notare i pesi alti. Non sono una regola: cambiali come preferisci.</p></div>`;
}

/* ----- prova di crisi: cosa hanno fatto davvero gli stessi titoli ----- */
const CRN = [['Crisi finanziaria', '2007-2009', 'il fallimento di Lehman Brothers e la recessione mondiale'], ['Covid', 'febbraio-marzo 2020', 'le Borse crollano in un mese'], ['Inflazione e tassi', '2022', 'le banche centrali alzano i tassi, la tecnologia scende di più'], ['Dazi', 'febbraio-aprile 2025', 'gli Stati Uniti annunciano nuovi dazi']]; let crI = 2;
function crCalc(j) {
  const o = own().filter(s => s.val), V = o.reduce((t, s) => t + s.val, 0), B = betas(), sp = CR.r['NYSEARCA:SPY'][j], sec = {}; for (const s of D.stocks) { const r = (CR.r[(s.tk || '').toUpperCase()] || [])[j]; if (r != null && s.type === 'Azione') (sec[s.sec] ||= []).push(r); } const med = a => { a = [...a].sort((x, y) => x - y); return a.length % 2 ? a[a.length >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; };
  const L = o.map(s => { let r = (CR.r[(s.tk || '').toUpperCase()] || [])[j] ?? null, k = 'v'; if (r == null) { const a = sec[s.sec]; if (s.type === 'Azione' && a && a.length >= 4) { r = med(a); k = 's'; } else { const b = B && B.rows.find(x => x.n === s.n); r = Math.max(-.9, sp * (b ? Math.max(0, Math.min(2.5, b.b)) : 1)); k = 'b'; } } const c = fxOf(s), f = c === 'EUR' || (s.tk || '').endsWith('EUR') ? 0 : (CR.r['fx:' + c + 'EUR'] || [])[j]; return { s, r, k, f: f ?? 0, t: (1 + r) * (1 + (f ?? 0)) - 1, w: s.val / V }; }).map(x => ({ ...x, e: x.s.val * x.t }));
  const e = L.reduce((t, x) => t + x.e, 0); return { L: L.sort((a, b) => a.e - b.e), V, e, t: e / V, sp, spe: (1 + sp) * (1 + CR.r['fx:USDEUR'][j]) - 1, usd: CR.r['fx:USDEUR'][j], ver: L.filter(x => x.k === 'v').reduce((t, x) => t + x.w, 0) };
}
function crisi() {
  const el = $('p-crisi'); if (!CR) { el.innerHTML = '<p>Carico i dati delle crisi…</p>'; return; } if (!own().some(s => s.val)) { el.innerHTML = vuoto(); return; } const A = CRN.map((_, j) => crCalc(j)), x = A[crI], w = Math.max(...A.flatMap(a => [Math.abs(a.t), Math.abs(a.spe)]));
  el.innerHTML = `<div>${h2('E se succedesse di nuovo?')}<p style="max-width:80ch">Prendo i titoli che hai oggi e applico i cali di quattro crisi passate, cambio compreso. Uso i dati veri quando il titolo era già in Borsa, altrimenti una stima. Tocca una crisi per i dettagli.</p><div class="crg">${A.map((a, j) => `<button data-cr="${j}" aria-pressed="${j === crI}"><b>${CRN[j][0]}</b><span class="xs mut">${CRN[j][1]}</span><span class="crv dn">${pct(a.t, 0)}</span><span class="sm">${eurS(a.e)}</span><span class="crb"><i style="width:${Math.abs(a.t) / w * 100}%;background:var(--dn)"></i><i style="width:${Math.abs(a.spe) / w * 100}%;background:var(--mid)"></i></span><span class="xs mut">S&amp;P 500 in euro ${pct(a.spe, 0)}</span></button>`).join('')}</div></div>
  <div>${h2(CRN[crI][0], `dal ${dmy(CR.s[crI][0])} al ${dmy(CR.s[crI][1])}`)}<p style="max-width:80ch">${CRN[crI][2].replace(/^./, c => c.toUpperCase())}. Il tuo portafoglio passerebbe da <b>${eur(x.V)}</b> a <b>${eur(x.V + x.e)}</b>. In quei mesi il dollaro sull’euro ha fatto ${chg(x.usd)}: ${x.usd > .01 ? 'ha attenuato le perdite sui titoli americani' : x.usd < -.01 ? 'ha peggiorato le perdite sui titoli americani' : 'quasi nessun effetto'}. Per tornare al punto di partenza servirebbe un rialzo del <b>${pct(1 / (1 + x.t) - 1, 0, false)}</b>.</p><p class="sm mut" style="margin:6px 0 10px">${x.ver > .995 ? 'Tutti i titoli hanno dati veri di quel periodo.' : `Dati veri per il ${pct(x.ver, 0, false)} del portafoglio. Per gli altri, che non erano ancora in Borsa o senza prezzi, è una stima.`}</p>${tbl('crt', [['Titolo', q => nm(q.s), q => q.s.n], ['Peso', q => pct(q.w, 0, false), q => q.w, 'r'], ['Prezzo', ...per(q => q.r, 0)], ['Cambio', ...per(q => q.f, 0)], ['In euro', q => `<span class="${cl(q.e)}">${eurS(q.e)}</span>`, q => q.e, 'r'], ['Dato', q => q.k === 'v' ? 'vero' : `<span class="mut">stima: ${q.k === 's' ? 'come il suo settore' : 'da quanto segue la Borsa'}</span>`, q => q.k, 'l']], x.L, { attr: q => S_(q.s), name: 'Effetto sui titoli' })}</div>
  <details><summary>Come leggerla</summary><p>Uso i prezzi di inizio e fine di ogni crisi per ciascun titolo, dal punto più alto al più basso dello S&amp;P 500, e il cambio degli stessi giorni. Dividendi esclusi.</p><p>Se un titolo non era quotato uso il calo a metà classifica del suo settore. Se non basta, il calo della Borsa moltiplicato per quanto il titolo la segue oggi.</p><p>Il passato non si ripete uguale: aziende che allora erano piccole oggi sono grandi, e viceversa. Serve a capire l’ordine di grandezza, non a prevedere.</p></details>`;
}

/* ----- comandi ----- */
function ctClick(b, x) {
  if (b.id === 'op-new') { opForm(''); return true; } if (b.id === 'op-ini') { opIniForm(); return true; } if (b.id === 'oi-ok') { opIniGo(); return true; } if (b.id === 'op-imp') { imForm(); return true; } if (b.id === 'op-fix') { opSync(opDiff().map(q => q[0])); return true; }
  if (x.opm) { opForm(x.opm); return true; }
  if (b.id === 'op-ok') { const r = opSay(true); if (!r) return true; const f = document.querySelector('.opf'), id = f.dataset.id || ctId('o'), old = (opGet(id) || {}).n; $('dlg').close(); opSet([[id, r]]); if (old && old !== r.n) opSync([old]); status(`${OPK[r.t]} salvato${r.n ? ': ' + r.n : ''}.`.replace('Vendita salvato', 'Vendita salvata').replace('partenza salvato', 'partenza salvata')); return true; }
  if (b.id === 'op-del') { if (b.dataset.s !== '1') { b.dataset.s = '1'; b.textContent = 'Sicuro? Tocca ancora'; return true; } const id = document.querySelector('.opf').dataset.id, n = (opGet(id) || {}).n; $('dlg').close(); opSet([[id, { del: true }, n]]); return true; }
  if (x.dvy) { const v = opDivs().find(q => q.k === x.dvy); if (v) opForm('', { t: 'd', n: v.n, d: v.d, e: v.net ? +v.net.toFixed(2) : null }); return true; } if (x.dvn) { imSet({ ig: [...im().ig, x.dvn] }); operazioni(); return true; }
  if (b.id === 'bk-ok') { bkGo(); return true; }
  if (b.id === 'im-ok') { const l = IX.ok.map(({ nome, dup, ...o }) => [ctId('o'), o]); imSet({ mp: { ...im().mp, ...Object.fromEntries(Object.entries(IX.to).filter(q => q[1])) } }); $('dlg').close(); opSet(l); status(`Importate ${l.length} operazioni.`); IX = null; return true; }
  if (b.id === 'di-new') { diForm(''); return true; } if (x.dim) { diForm(x.dim); return true; }
  if (b.id === 'di-ok') { const id = document.querySelector('.dif').dataset.id, n = $('di-n').value, d = $('di-d').value, w = $('di-w').value.trim(), s = byN(n), o = id && cleanDi(DI[id]); if (!isD(d) || d > today() || !w) { $('di-m').innerHTML = `<span class="dn">${w ? 'Scegli un giorno fino a oggi.' : 'Scrivi almeno il perché.'}</span>`; return true; } const px = d === today() ? s.p : pxAt(s, d) * (PROXY[(s.tk || '').toUpperCase()] || 1); $('dlg').close(); diSet(id || ctId('n'), { n, t: $('di-t').value, d, w, k: $('di-k').value.trim(), r: $('di-r').value || null, z: id ? $('di-z').value.trim() : '', p: o && o.n === n && o.d === d ? o.p : px || null, c: s.cur }); return true; }
  if (b.id === 'di-del') { if (b.dataset.s !== '1') { b.dataset.s = '1'; b.textContent = 'Sicuro? Tocca ancora'; return true; } const id = document.querySelector('.dif').dataset.id; $('dlg').close(); diSet(id, { del: true }); return true; }
  if (x.cr) { crI = +x.cr; const y = scrollY; crisi(); scrollTo(0, y); return true; } return false;
}
document.addEventListener('input', e => { if (e.target.closest && e.target.closest('.opf')) opSay(); });
document.addEventListener('change', e => {
  const t = e.target, x = t.dataset || {}; if (t.id === 'im-file' && t.files[0]) return imLoad(t.files[0]); if (x.imc) { if (t.value === '') delete IX.col[x.imc]; else IX.col[x.imc] = +t.value; return imDraw(); } if (x.imt) { IX.to[x.imt] = t.value; return imDraw(); } if (t.id === 'op-n') { const s = byN(t.value); if (s && OCU.includes(s.cur) && !document.querySelector('.opf').dataset.id) $('op-c').value = s.cur; } if (t.closest && t.closest('.opf')) return void opSay();
  if (x.txc) { imSet({ cat: { ...im().cat, [x.txc]: t.value } }); const y = scrollY; tasse(); return scrollTo(0, y); } if (x.txo) { const v = itNum(t.value); if (v != null && !(v >= 0)) { $('tx-m').innerHTML = '<span class="dn">Scrivi un numero, per esempio 350.</span>'; return; } const o = { ...im().old }; if (v) o[x.txo] = v; else delete o[x.txo]; imSet({ old: o }); const y = scrollY; tasse(); return scrollTo(0, y); }
  if (x.sg) { const v = itNum(t.value) / 100; if (!(v >= .01 && v <= 1)) { $('cn-m').innerHTML = '<span class="dn">Scrivi una percentuale tra 1 e 100.</span>'; return; } imSet({ sg: { ...im().sg, [x.sg]: v } }); const y = scrollY; concentra(); return scrollTo(0, y); }
});
/* ---------- pannello a destra: l'analisi di Claude sul titolo scelto ---------- */
// AI: { titolo: { at, p, text, src:[{url,title}], chat:[{q,a,src}] } }, salvata nell'archivio e su questo dispositivo
let AI = {}, aiOn = false, aiN = '', aiRun = null, aiMsg = ''; try { AI = JSON.parse(localStorage.getItem('pm-ai')) || {}; } catch { }
const cleanSrc = a => (Array.isArray(a) ? a : []).filter(x => x && okUrl(x.url)).slice(0, 20).map(x => ({ url: x.url, title: String(x.title || '').slice(0, 140) }));
const cleanAi = x => x && typeof x === 'object' && typeof x.at === 'string' && typeof x.text === 'string' ? { at: x.at, p: typeof x.p === 'number' ? x.p : null, text: x.text.slice(0, 3e4), src: cleanSrc(x.src), chat: (Array.isArray(x.chat) ? x.chat : []).filter(c => c && typeof c.q === 'string' && typeof c.a === 'string').slice(-12).map(c => ({ q: c.q.slice(0, 1000), a: c.a.slice(0, 15e3), src: cleanSrc(c.src) })) } : null;
const aiLocal = () => { try { localStorage.setItem('pm-ai', JSON.stringify(Object.fromEntries(Object.entries(AI).sort((a, b) => String(b[1].at).localeCompare(a[1].at)).slice(0, 30)))); } catch { } };
function aiSave(n) { aiLocal(); if (ndb) ndb.collection('analisi').doc(selId(n)).set({ n, at: AI[n].at, json: JSON.stringify(AI[n]) }).catch(() => { aiMsg = 'Salvata solo su questo dispositivo.'; aiDraw(); }); }
function aiMerge(a) { let c = 0; for (const d of a) { try { const v = cleanAi(JSON.parse(d.json)); if (v && typeof d.n === 'string' && (!cleanAi(AI[d.n]) || AI[d.n].at < v.at)) { AI[d.n] = v; c = 1; } } catch { } } if (c) { aiLocal(); if (aiOn && !aiRun && !(document.activeElement && document.activeElement.id === 'ai-q')) aiDraw(); } }
// testo di Claude: prima reso innocuo, poi solo titoli, elenchi, grassetti e collegamenti https
function aiMd(t) {
  const il = x => x.replace(/\[([^\]\n]{1,120})\]\((https:\/\/[^\s)]+)\)/g, (m, a, u) => okUrl(u) ? `<a href="${u}" target="_blank" rel="noopener">${a}</a>` : a).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/(^|\s)\*([^*\n]+)\*(?=[\s.,;:)]|$)/g, '$1$2'); let h = '', ul = false; const cl = () => { if (ul) { h += '</ul>'; ul = false; } };
  for (const r of esc(t).split('\n')) { const l = r.trim(); if (!l || /^[-*_]{3,}$/.test(l)) { cl(); continue; } let m; if (m = /^#{1,4}\s+(.*)/.exec(l)) { cl(); h += `<h3>${il(m[1].replace(/\*\*/g, ''))}</h3>`; } else if (m = /^(?:[-*•]|\d+[.)])\s+(.*)/.exec(l)) { if (!ul) { h += '<ul>'; ul = true; } h += `<li>${il(m[1])}</li>`; } else { cl(); h += `<p>${il(l)}</p>`; } } cl(); return h;
}
// chat generale: come sopra, niente quantità, pesi o valore del portafoglio
const CHAT = '*', chatOf = () => cleanAi(AI[CHAT]) || { at: '', p: null, text: '', src: [], chat: [] };
function chatCtx() {
  const own = D.stocks.filter(s => s.own && s.p), oth = D.stocks.filter(s => !s.own && s.p), v = s => `${s.n} (${s.tk}): ${price(s.p, s.cur)}, seduta ${pct(s.d, 2)}, 1 mese ${pct(s.m1)}, 6 mesi ${pct(s.m6)}, dal massimo ${pct(s.off, 0)}${s.ratio ? `, P/E ${nf(s.ratio, 1)}` : ''}${s.t ? `, target medio ${pct(s.pot, 0)}` : ''}`;
  const cur = page === 'analisi' || page === 'doppio' || page === 'stato' || page === 'valore' ? byN(st.an) : null;
  return `Oggi è il ${today()}. Sei Claude, nella chat dentro l'app personale di mercati di un investitore privato. Rispondi in italiano semplice, breve e diretto, senza premesse; spiega in due parole i termini tecnici. Cerca sul web se serve un dato recente che qui manca. Usa solo fatti trovati o i dati qui sotto, e se un dato manca dillo. Resta equilibrato: su comprare o vendere dai gli elementi per decidere, non la decisione. Da qui non puoi modificare l'app né i suoi dati: se te lo chiede, digli di scriverlo nella conversazione di Claude dove l'app è stata creata. Quantità e valore del portafoglio non ti vengono inviati per riservatezza.

Dati dell'app, prezzi del ${when(D.at)}.
Titoli in portafoglio:
- ${own.map(v).join('\n- ')}
Altri titoli seguiti:
- ${oth.map(s => `${s.n} (${s.tk}): ${price(s.p, s.cur)}, seduta ${pct(s.d, 2)}, 6 mesi ${pct(s.m6)}`).join('\n- ')}${cur && cur.p ? `

Adesso sta guardando ${cur.n}:
- ${aiData(cur)}` : ''}`;
}
const aiCut = t => { const i = t.indexOf('## '); return i > 0 && i < 1500 ? t.slice(i) : t; };
const aiSrc = a => a.length ? `<details><summary>Fonti (${a.length})</summary><ul>${a.map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title || x.url.replace(/^https:\/\/(www\.)?/, '').slice(0, 60))}</a></li>`).join('')}</ul></details>` : '';
// i dati che l'app conosce già. Mai quantità, valore o altro sul portafoglio: la ricerca passa da servizi esterni
function aiData(s) {
  const o = [`Prezzo ${price(s.p, s.cur)}, ultima seduta ${pct(s.d, 2)}, 1 mese ${pct(s.m1)}, 6 mesi ${pct(s.m6)}`, `Minimo e massimo a 52 settimane: ${nf(s.lo)} e ${nf(s.hi)} (${pct(s.off, 0)} dal massimo)`], h = D.hist[s.n], L = a => a[a.length - 1];
  o.push(`Settore ${s.sec}${s.ind ? ', ' + s.ind : ''}, paese ${s.country || 'non indicato'}${s.cap ? `, capitalizzazione ${nf(s.cap, 1)} miliardi di dollari` : ''}${s.ratio ? `, P/E ${nf(s.ratio, 1)}` : ''}`);
  if (s.t) o.push(`Target medio degli analisti ${price(s.t, s.cur)} (${pct(s.pot, 0)})${s.tlo && s.thi ? `, forbice ${nf(s.tlo)}-${nf(s.thi)}` : ''}, consenso ${s.cons || 'n.d.'}, dato del ${dmy(s.td)}${s.ot ? `, target precedente ${nf(s.ot)}` : ''}`);
  if (h && h.c.length > 60) { const t = tech(h), hh = h.h && L(h.h) != null, V = hh && h.v && L(h.v) ? vap(h, 126) : null, k = (a, f) => f(...a.slice(-20).filter(x => x != null)); o.push(`Tecnica al ${dmy(last(h))}: media 20 ${nf(L(t.m20))}, media 50 ${nf(L(t.m50))}, media 200 ${nf(L(t.m200))}, RSI ${nf(L(t.rsi), 0)}, MACD ${nf(L(t.macd))} con segnale ${nf(L(t.sig))}, Bollinger ${nf(L(t.dw))}-${nf(L(t.up))}, supporto a 20 giorni ${nf(k(hh ? h.l : h.c, Math.min))}, resistenza ${nf(k(hh ? h.h : h.c, Math.max))}${V ? `, prezzo più scambiato in 6 mesi ${nf(V.poc)}` : ''}`); }
  if (coV(s)) { o.push(coLine(s)); const K = coCross(s); if (K.length) o.push('Incroci già calcolati: ' + K.map(x => `${x[1]}: ${x[2]}`).join('; ')); }
  const ex = EX[exSym(s)]; if (ex && !ex.err) for (const [k, l] of [['pre', 'Premarket'], ['post', 'Postmarket']]) if (ex[k]) o.push(`${l} del ${dmy(ex[k].d)}: ${price(ex[k].p, s.cur)} (${pct(ex[k].g, 2)} sulla chiusura)`);
  if (s.risk || s.wind) o.push(`Geopolitica: rischio ${s.risk || 'n.d.'}, vento ${s.wind || 'n.d.'}${s.why ? '. ' + s.why : ''}`);
  if (/^NYSEARCA:(GLD|SLV)/.test(s.tk || '')) o.push('Nota: è un ETC europeo; la tecnica usa l’ETF americano equivalente.'); return o.join('\n- ');
}
const aiAsk = s => `Oggi è il ${today()}. Sei l'analista dentro l'app personale di un investitore privato. Scrivi in italiano semplice, con frasi brevi, e spiega in due parole i termini tecnici. Analizza ${s.n} (${s.tk}).

Dati già presenti nell'app, aggiornati:
- ${aiData(s)}

Cerca sul web ciò che manca: ultima trimestrale (ricavi, utile, guidance), data della prossima, notizie delle ultime settimane, target recenti degli analisti, concorrenti. Usa solo fatti trovati nelle pagine o nei dati qui sopra; se un dato non si trova, dillo. Se una fonte e i dati dell'app non coincidono, segnalalo. Non inventare numeri o date.

Comincia subito con il primo titolo, senza premesse. Usa esattamente queste sezioni, con titoli "## ", poche righe ciascuna, circa ${s.type === 'Azione' ? 640 : 350} parole in tutto, niente tabelle:
## In breve
(3 punti: la situazione, il punto forte, il punto debole)
${s.type === 'Azione' ? '## Cosa fa\n## I conti\n## Concorrenza' : '## Che cosa segue'}
## Cosa dicono gli analisti
## Il grafico
${s.type === 'Azione' ? "## L'altro lato della medaglia\n(se il prezzo o il trend sono al ribasso: può essere uno sconto? Confronta il calo con utili, cassa, debito, crescita e valutazione. Di' se il mercato sembra punire i conti o solo l'umore, che cosa indicherebbe uno sconto vero e che cosa una trappola. Se invece il titolo sale, di' quanto dello scenario buono è già nel prezzo)\n" : ''}## I prossimi 2 mesi
(date ed eventi che possono muoverlo)
## Cosa può andare bene, cosa può andare male
## Da tenere d'occhio
(2 o 3 livelli di prezzo o fatti che cambierebbero il quadro)

Un trend al ribasso descrive il prezzo, non la qualità dell'azienda: non trattarlo da solo come un difetto. Sii equilibrato e critico. Non dire se comprare, vendere o tenere, e non fare previsioni di prezzo tue: riporta quelle degli analisti come loro.`;
async function aiGo(q, full) {
  const n = aiN, ch = n === CHAT, s = byN(n); if (aiRun || !D || (ch ? !q : !s || !s.p)) return; const old = ch ? chatOf() : cleanAi(AI[n]); if (q && !old && !full) return;
  const R = aiRun = { n, q: q || '', t: '', c: new AbortController() }; aiMsg = ''; aiDraw();
  try {
    const ask = window.claude && claude.use ? await limit(claude.use('sample'), 20000).catch(() => null) : null, lim = ask && ask.limits ? await ask.limits().catch(() => null) : null; if (!ask) throw new Error('Claude non è disponibile qui. Apri l’app da Claude con il tuo account');
    const web = !!(lim && lim.webSearch), opt = { signal: R.c.signal, onText: x => { const t = x && typeof x.text === 'string' ? x.text : ''; if (/^Thinking/.test(t) || R !== aiRun) return; R.t = t; aiLive(); }, ...(web ? { webSearch: true } : {}) };
    const inp = ch ? [{ role: 'user', content: chatCtx() }, { role: 'assistant', content: 'Va bene. Che cosa vuoi sapere?' }, ...old.chat.slice(-6).flatMap(c => [{ role: 'user', content: c.q }, { role: 'assistant', content: c.a }]), { role: 'user', content: q }] : full ? [{ role: 'user', content: full }] : q ? [{ role: 'user', content: aiAsk(s) }, { role: 'assistant', content: old.text || 'Va bene. Che cosa vuoi sapere?' }, ...old.chat.slice(-5).flatMap(c => [{ role: 'user', content: c.q }, { role: 'assistant', content: c.a }]), { role: 'user', content: q + '\n\n(Rispondi in italiano semplice, breve e diretto, senza premesse. Cerca sul web se serve un dato recente. Resta equilibrato: se chiedo se comprare o vendere, dammi gli elementi per decidere, non la decisione.)' }] : aiAsk(s);
    const r = await ask(inp, opt), tx = (r && r.text || '').trim(), src = cleanSrc(r && r.sources); if (tx.length < (q ? 1 : 200)) throw new Error('la risposta è arrivata vuota, riprova');
    const at = new Date().toISOString(), base = ch ? chatOf() : cleanAi(AI[n]); AI[n] = q ? { ...(base || old || { p: s.p, text: '', src: [], d: at }), at, chat: [...((base || old || {}).chat || []), { q, a: tx, src }].slice(-12) } : { at, p: s.p, text: aiCut(tx), src, chat: [] }; if (!q) AI[n].d = at;
    aiMsg = (r.truncated ? 'La risposta è stata troncata. ' : '') + (web ? '' : 'Fatta senza ricerca web: controlla i dati recenti.'); aiRun = null; aiSave(n);
  } catch (e) { aiRun = null; aiMsg = R.c.signal.aborted ? 'Fermata.' : 'Non riuscita: ' + why(e) + '.'; if (q && !R.c.signal.aborted) R.back = q; }
  aiDraw(); if (R.back && aiN === n && $('ai-q')) $('ai-q').value = R.back; if (q && aiN === n && !R.back) { const l = $('ai').querySelector('.aq:last-of-type'); if (l) l.scrollIntoView({ block: 'start' }); }
}
const aiLive = () => { const e = $('ai-live'); if (!e || !aiRun || aiRun.n !== aiN) return; const b = $('aib'), giu = b.scrollHeight - b.scrollTop - b.clientHeight < 80; e.innerHTML = aiMd(aiRun.q ? aiRun.t : aiCut(aiRun.t)); $('ai-st').textContent = 'Claude sta scrivendo…'; if (giu && aiRun.q) b.scrollTop = b.scrollHeight; };
function aiDraw() {
  const el = $('ai'); el.hidden = !aiOn; document.body.classList.toggle('ai', aiOn); if (!aiOn) { el.innerHTML = ''; return; }
  if (aiN === CHAT) return chatDraw(); const s = byN(aiN), v = cleanAi(AI[aiN]), run = aiRun && aiRun.n === aiN, alt = aiRun && !run; v && (v.d = AI[aiN].d || v.at);
  const live = run ? `<p class="sm mut" id="ai-st" role="status">Claude sta cercando e leggendo le fonti. Di solito serve circa un minuto…</p><div id="ai-live">${aiRun.t ? aiMd(aiRun.t) : ''}</div>` : '', dl = v && v.p && s && s.p ? s.p / v.p - 1 : null;
  el.innerHTML = `<div class="ah"><div><h2>${esc(aiN)}</h2><p class="xs mut">Analisi di Claude${v ? ' · ' + when(v.d) : ''}</p></div><button class="x" id="ai-x" aria-label="Chiudi l’analisi">×</button></div>
  <div class="ab" id="aib">${run && !aiRun.q ? live : !v && run ? `<div class="aq"><p class="q">${esc(aiRun.q)}</p>${live}</div>` : !v ? `<p>Claude legge i dati dell’app, cerca sul web conti, notizie e target, e scrive un quadro del titolo.</p><p class="xs mut">Non vengono inviati quantità, prezzi d’ingresso e valore del tuo portafoglio.</p>` : `${dl != null && Math.abs(dl) > .03 ? `<p class="note">Da quando è stata scritta il prezzo è cambiato del ${pct(dl)}: conviene rifarla.</p>` : ''}${aiMd(v.text)}${aiSrc(v.src)}${v.chat.map(c => `<div class="aq"><p class="q">${esc(c.q)}</p>${aiMd(c.a)}${aiSrc(c.src)}</div>`).join('')}${run ? `<div class="aq"><p class="q">${esc(aiRun.q)}</p>${live}</div>` : ''}`}
  ${aiMsg && !run ? `<p class="sm" role="status">${esc(aiMsg)}</p>` : ''}${alt ? `<p class="sm mut">${aiRun.n === CHAT ? 'Sto finendo di rispondere nella chat…' : `Sto finendo l’analisi di ${esc(aiRun.n)}…`}</p>` : ''}${v && !run ? '<p class="xs mut">È un quadro informativo scritto da un’intelligenza artificiale: può sbagliare e non è un consiglio di investimento. Conta nei tuoi limiti di utilizzo.</p>' : ''}</div>
  <div class="af">${run ? '<button class="btn ghost" id="ai-stop">Ferma</button>' : v ? `<div class="aw"><input class="fld" id="ai-q" maxlength="800" placeholder="Fai una domanda su ${esc(aiN)}" aria-label="Domanda"><button class="btn" id="ai-send" ${alt ? 'disabled' : ''}>Chiedi</button></div><button class="lk" id="ai-go" ${alt ? 'disabled' : ''}>${v.text ? 'Rifai l’analisi' : 'Fai l’analisi completa'}</button>` : `<button class="btn" id="ai-go" ${alt || !s || !s.p ? 'disabled' : ''}>Fai l’analisi</button>`}</div>`;
}
const CHATQ = ['Che cosa ha mosso i mercati oggi?', 'Quali miei titoli sono scesi di più e perché?', 'Che appuntamenti importanti ci sono questa settimana?'];
function chatDraw() {
  const v = chatOf(), run = aiRun && aiRun.n === CHAT, alt = aiRun && !run, old = $('ai-q') ? $('ai-q').value : '';
  $('ai').innerHTML = `<div class="ah"><div><h2>Chat con Claude</h2><p class="xs mut">Conosce prezzi e titoli dell’app e cerca sul web</p></div><button class="x" id="ai-x" aria-label="Chiudi la chat">×</button></div>
  <div class="ab" id="aib">${!v.chat.length && !run ? `<p>Chiedimi quello che vuoi sui mercati o sui tuoi titoli.</p><div class="cx">${CHATQ.map(q => `<button data-cq="${esc(q)}">${esc(q)}</button>`).join('')}</div><p class="xs mut">Non vengono inviati quantità, prezzi d’ingresso e valore del tuo portafoglio. Per far modificare l’app scrivimi invece nella conversazione di Claude.</p>` : ''}${v.chat.map((c, i) => `<div class="aq${i ? '' : ' c1'}"><p class="q">${esc(c.q)}</p>${aiMd(c.a)}${aiSrc(c.src)}</div>`).join('')}${run ? `<div class="aq${v.chat.length ? '' : ' c1'}"><p class="q">${esc(aiRun.q)}</p><p class="sm mut" id="ai-st" role="status">Claude sta pensando…</p><div id="ai-live">${aiRun.t ? aiMd(aiRun.t) : ''}</div></div>` : ''}
  ${aiMsg && !run ? `<p class="sm" role="status">${esc(aiMsg)}</p>` : ''}${alt ? `<p class="sm mut">Sto finendo l’analisi di ${esc(aiRun.n)}…</p>` : ''}</div>
  <div class="af">${run ? '<button class="btn ghost" id="ai-stop">Ferma</button>' : `<div class="aw"><input class="fld" id="ai-q" maxlength="800" autocomplete="off" placeholder="Scrivi a Claude" aria-label="Messaggio"><button class="btn" id="ai-send" ${alt ? 'disabled' : ''}>Invia</button></div>${v.chat.length ? '<button class="lk" id="ai-new">Nuova chat</button>' : ''}`}</div>`;
  if ($('ai-q')) $('ai-q').value = old; $('aib').scrollTop = $('aib').scrollHeight;
}
function chatOpen() { if (aiOn && aiN === CHAT) return aiClose(); const was = aiOn; if ($('ai-q')) $('ai-q').value = ''; if (aiN !== CHAT) aiMsg = ''; aiN = CHAT; aiOn = true; aiDraw(); if (!was) aiFit(); if ($('ai-q')) $('ai-q').focus({ preventScroll: true }); }
function chatNew() { AI[CHAT] = { at: new Date().toISOString(), p: null, text: '', src: [], chat: [] }; aiMsg = ''; aiSave(CHAT); aiDraw(); $('ai-q').focus(); }

/* ---------- schermo intero: via le barre del browser ---------- */
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
function fsMark() { const f = !!fsEl(); $('full').textContent = f ? 'Esci da schermo intero' : 'Schermo intero'; $('full').setAttribute('aria-pressed', f); }
async function fsGo() {
  const e = document.documentElement, d = document;
  try {
    if (fsEl()) return void await (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    const f = e.requestFullscreen || e.webkitRequestFullscreen; if (!f) throw 0; await f.call(e, { navigationUI: 'hide' }); if (e.requestFullscreen && !fsEl()) throw 0;
  } catch { fsHelp(); }
}
function fsHelp() {
  const mac = /Mac/i.test(navigator.platform || navigator.userAgent);
  $('dlg').innerHTML = `<div class="dh"><h2 id="dn">Schermo intero</h2><button class="x" data-x aria-label="Chiudi">×</button></div><div class="db"><p>Il browser non permette all’app di farlo da sola. Bastano i tasti:</p>${mac ? '<p><b>Control + Command + F</b> apre Chrome a schermo intero.</p><p>Se la barra resta visibile premi <b>Command + Maiuscole + F</b>: la nasconde. Gli stessi tasti la riportano.</p>' : '<p><b>F11</b> nasconde le barre di Chrome. Premilo di nuovo per farle tornare.</p>'}</div>`;
  if (!$('dlg').open) $('dlg').showModal();
}
for (const k of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(k, fsMark);
const aiFit = () => { simDraw(); for (const id of charts.keys()) draw(id); if (page === 'titoli') fitTitoli(); dopH(); };
function aiOpen(n, go1) { if (!byN(n)) return; const was = aiOn; if (aiN !== n) aiMsg = ''; aiN = n; aiOn = true; aiDraw(); if (!was) { aiFit(); $('ai-x').focus({ preventScroll: true }); } if (go1 && !(cleanAi(AI[n]) || {}).text && !aiRun) aiGo(); }
function aiClose() { aiOn = false; aiDraw(); aiFit(); }
function aiClick(b, x) {
  if (x.ai) { if ($('dlg').open) $('dlg').close(); aiOpen(x.ai, true); return true; }
  if (x.cq) { aiGo(x.cq); return true; } if (x.mv) { mvWhy(x.mv); return true; }
  const m = { chat: chatOpen, full: fsGo, 'ai-new': chatNew, 'ai-x': aiClose, 'ai-go': () => aiGo(), 'ai-stop': () => { if (aiRun) aiRun.c.abort(); }, 'ai-send': () => { const q = $('ai-q').value.trim(); if (q) aiGo(q); } }[b.id]; if (m) m(); return !!m;
}
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'ai-q') { e.preventDefault(); const q = e.target.value.trim(); if (q) aiGo(q); } else if (e.key === 'Escape' && aiOn && !$('dlg').open) aiClose(); });

/* ---------- navigazione ---------- */

/* ---------- pagina Stato economico (sottopagina di Analisi): i 37 modelli su un titolo ---------- */
let MOD = null, bbusy = false, bmsg = '', SC = null, SK = '';
const SHORT = { 1: 'Valore attuale', 3: 'Duration', 8: 'Tre fattori', 11: 'Moto browniano', 13: 'Binomiale', 14: 'Black-Scholes', 19: 'Nash', 20: 'Deterrenza', 21: 'Contrattazione', 22: 'Richardson', 23: 'Lanchester', 24: 'Gravità', 25: 'HHI', 26: 'CINC', 27: 'Banzhaf', 28: 'Reti', 29: 'Leontief', 31: 'Brier', 32: 'GPR', 34: 'Cambio', 35: 'Debito', 37: 'Scenari', 2: 'VAN e TIR', 4: 'DCF', 5: 'Volatilità', 6: 'Markowitz', 7: 'CAPM', 9: 'Sharpe', 10: 'VaR', 12: 'Monte Carlo', 15: 'EWMA/GARCH', 16: 'Kelly', 17: 'Merton', 18: 'Altman', 30: 'Bayes', 33: 'Rischio Paese', 36: 'Event study' };
const VOTE = v => v == null ? ['–', 'mut'] : v > .25 ? ['▲ favorevole', 'up'] : v < -.25 ? ['▼ sfavorevole', 'dn'] : ['= neutro', ''], vt = v => { const x = VOTE(v); return `<span class="${x[1]}">${x[0]}</span>`; };
const balMerge = m => { if (!MOD) return; for (const k in m || {}) { const a = MOD.bal[k], b = m[k]; if (b && b.at && (!a || !a.at || a.at < b.at)) MOD.bal[k] = b; } SK = ''; };
fetch('modelli.json').then(r => r.json()).then(v => { MOD = v; try { balMerge(JSON.parse(localStorage.getItem('pm-bal'))); } catch { } coFill(); if (D && page === 'valore') valore(); if (on('stato')) sperimentale(); dueShow(); }).catch(() => { });
async function balRefresh() {
  const s = D && D.stocks.find(x => x.n === st.an); if (bbusy || !s || !MOD) return; bbusy = true; bmsg = 'Cerco debito, cassa e Z-score sul web…'; sperimentale(true);
  try {
    const ask = window.claude && claude.use ? await limit(claude.use('sample'), 20000).catch(() => null) : null, lim = ask && ask.limits ? await ask.limits().catch(() => null) : null;
    if (!ask || !lim || !lim.webSearch) throw new Error('la ricerca sul web non è disponibile qui');
    const res = await ask(`Oggi è il ${new Date().toLocaleDateString('sv-SE')}. Cerca sul web i dati di bilancio più recenti di ${s.n} (${s.tk}), per esempio la pagina "statistics" di StockAnalysis. Usa solo numeri trovati nelle pagine. Importi in miliardi di ${s.cur === 'GBX' ? 'GBP' : s.cur}, ultimi 12 mesi. Rispondi solo con un oggetto JSON, null dove non trovi il dato:\n{"debt": debito totale, "cash": liquidità, "rev": ricavi, "fcf": free cash flow, "z": Altman Z-Score, "g": crescita annua attesa dei ricavi in decimali, "src":"sito principale", "u":"https://... pagina principale", "d":"AAAA-MM-GG data del dato"}`, { webSearch: true });
    const tx = res.text || '', o = JSON.parse(tx.slice(tx.indexOf('{'), tx.lastIndexOf('}') + 1)), n = (v, a, b) => typeof v === 'number' && isFinite(v) && v >= a && v <= b ? v : null;
    const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } }, hosts = new Set((res.sources || []).map(x => host(x.url)));
    if (!okUrl(o.u) || !hosts.has(host(o.u))) throw new Error('le fonti trovate non sono verificabili');
    const w = { debt: n(o.debt, 0, 2e3), cash: n(o.cash, 0, 2e3), rev: n(o.rev, 0, 2e3), fcf: n(o.fcf, -500, 500), z: n(o.z, -50, 300), g: n(o.g, -.9, 3), src: String(o.src || host(o.u)).slice(0, 60), u: o.u, d: /^\d{4}-\d\d-\d\d$/.test(o.d) ? o.d : null };
    if (w.debt == null && w.z == null) throw new Error('nessun dato di bilancio trovato');
    w.at = new Date().toISOString(); MOD.bal[s.tk] = w; SK = ''; bmsg = 'Bilancio aggiornato adesso.';
    const mine = JSON.stringify(Object.fromEntries(Object.entries(MOD.bal).filter(x => x[1].at))); try { localStorage.setItem('pm-bal', mine); } catch { }
    if (ndb) await ndb.doc('bal/latest').set({ json: mine }).catch(() => { });
  } catch (e) { const m = { not_granted: 'serve il tuo permesso', rate_limited: 'hai raggiunto il limite di utilizzo, riprova più tardi', timeout: 'Claude non risponde' }; bmsg = 'Ricerca non riuscita: ' + (m[e && e.code] || (e instanceof SyntaxError ? 'risposta non leggibile, riprova' : e && e.message) || 'errore') + '.'; }
  bbusy = false; if (on('stato')) sperimentale(true);
}
function sperAll() {
  const P = { ...MOD, ...(st.par || {}), all: !st.few }, key = D.at + D.histAt + xv + Object.keys(D.hist).length + JSON.stringify([st.par, st.few, Object.keys(PE.items).length, Object.values(PE.items).map(x => x.at)]); if (SC && SK === key) return SC;
  const K = SPER.common(D), F = { nf, pct, eur, chg, dmy, price: (x, c) => `${nf(x)} ${esc(c)}` };
  SC = new Map(); for (const s of D.stocks) if (D.hist[s.n] && D.hist[s.n].c.length > 100) { const r = SPER.run(s, D, PE.items[s.tk] || {}, MOD.bal[s.tk], P, F, K); if (r) SC.set(s.n, { s, ...r }); } SK = key; return SC;
}
const mark = m => { const v = VOTE(m.s); return `<span class="${v[1]}">${v[0][0]}</span>`; };
function sperimentale(keep) {
  const el = $('p-stato'); if (!MOD) { el.innerHTML = '<p>Carico i modelli…</p>'; return; }
  const all = sperAll(); if (!all.size) { el.innerHTML = '<p>Mancano le serie storiche. Premi Aggiorna.</p>'; return; }
  const list = [...all.values()].sort((a, b) => (b.s.own ? 1 : 0) - (a.s.own ? 1 : 0) || (b.s.val || 0) - (a.s.val || 0) || a.s.n.localeCompare(b.s.n, 'it')); if (!all.has(st.an)) { if (!xok && D.stocks.some(s => s.n === st.an)) { el.innerHTML = `<p>Carico lo storico di ${esc(st.an)}…</p>`; return; } st.an = list[0].s.n; }
  const r = all.get(st.an), s = r.s, P = { ...MOD, ...(st.par || {}) }, eq = s.type === 'Azione' && s.sec !== 'Finanza & Fintech', bl = MOD.bal[s.tk];
  const open = keep && el.querySelector('details[data-k=par]')?.open, C = 2 * Math.PI * 40; let off = 0;
  const parts = [['A favore', r.pos, 'var(--up)'], ['Neutri', r.neu, '#888b91'], ['Contro', r.neg, 'var(--dn)']], arc = parts.map(x => { const L = x[1] / r.nv * C, a = L ? `<circle cx="60" cy="60" r="40" fill="none" stroke="${x[2]}" stroke-width="22" stroke-dasharray="${Math.max(0, L - 1.5)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"/>` : ''; off += L; return a; }).join('');
  const x = v => Math.max(1, Math.min(99, (v + 1) * 50)), good = r.dims.filter(d => d.v > .25).map(d => d.d.toLowerCase()), bad = r.dims.filter(d => d.v != null && d.v < -.25).map(d => d.d.toLowerCase());
  const fld = (k, l) => `<label>${l}<input class="fld" inputmode="decimal" data-par="${k}" value="${nf(P[k] * 100, 2)}"></label>`;
  el.innerHTML = `
  <div><div class="aw"><select class="fld" id="ssel" aria-label="Titolo">${pickList(s => all.has(s.n))}</select>${page === 'doppio' ? '' : `<button class="btn" data-ai="${esc(st.an)}">Analisi di Claude</button>`}</div><div style="margin-top:8px">${seg('few', [[0, 'Votano tutti'], [1, 'Solo i 15 più diretti']], st.few || 0)}</div></div>
  <div>${h2('Stato economico attuale')}<div class="two" style="align-items:center"><div><p class="mut sm">${esc(s.n)} · ${price(s.p, s.cur)}</p><p class="big">${r.st}</p>
    <div class="sc" aria-hidden="true"><b style="left:${x(r.tot)}%"></b></div><div class="lab2"><span style="left:0">debole</span><span style="left:50%;transform:translateX(-50%)">neutro</span><span style="left:100%;transform:translateX(-100%)">buono</span></div>
    <p>${good.length ? `Punti a favore: ${good.join(', ')}. ` : ''}${bad.length ? `Punti contro: ${bad.join(', ')}.` : ''}${!good.length && !bad.length ? 'Nessun aspetto spicca in un senso o nell’altro.' : ''}</p>${(() => { const x = dueCalc(s); return x && x.C !== 'boh' ? `<p style="margin-top:8px"><b>L’azienda da sola:</b> i conti sono ${{ solida: 'solidi', mista: 'in parte buoni e in parte no', debole: 'deboli' }[x.C]} (${x.A.filter(q => q[1] > 0).length} controlli buoni su ${x.A.length}). <span class="mut">Il giudizio qui sopra conta anche trend, oscillazione, peso in portafoglio e geopolitica.</span></p>` : ''; })()}</div>
    <div class="pie" style="margin:0"><svg viewBox="0 0 120 120" role="img" aria-label="Voti dei modelli: ${parts.map(q => q[0] + ' ' + q[1]).join(', ')}">${arc}<text x="60" y="61" text-anchor="middle">${r.nv}</text><text x="60" y="71" text-anchor="middle" class="s">modelli votano</text></svg><ul>${parts.map(q => `<li><i style="background:${q[2]};border:0"></i><span>${q[0]}</span><b>${q[1]}</b></li>`).join('')}<li><span class="mut">Calcolati ${r.done} modelli su 37</span></li></ul></div></div></div>
  <div>${tbl('sst', [['Aspetto', q => q.d], ['Giudizio', q => vt(q.v)], ['Cosa dicono i modelli', q => q.t.length ? q.t.map(m => `<div style="margin:2px 0">${mark(m)} ${m.r.startsWith(SHORT[m.n].split(/[ \/]/)[0]) ? '' : `<b>${SHORT[m.n]}</b> `}${m.r}<span class="mut"> · ${m.l}</span></div>`).join('') : '<span class="mut">dati mancanti</span>', null, 'w wide'], ['Modelli', q => q.ms.join(', ')]], r.dims, { name: 'Stato economico del titolo', total: ['Nel complesso', r.st, `${r.pos} a favore, ${r.neu} neutri, ${r.neg} contro · copertura dei dati ${r.conf}`, `${r.nv}`] })}
    <p class="sm mut" style="margin-top:8px">È una fotografia dei numeri, non un consiglio: non dice se comprare o vendere.</p></div>
  ${coBox(s)}
  <div><h3>Aspetto per aspetto</h3>${barre(r.dims.map(d => [d.d, d.v ?? 0, d.v == null ? '<span class="mut">dati mancanti</span>' : vt(d.v)]))}</div>
  ${eq ? `<div><div class="head"><h3>Bilancio usato</h3><button class="btn ghost" id="bref" ${bbusy ? 'disabled' : ''}>${bl ? 'Aggiorna bilancio' : 'Cerca bilancio'}</button></div><p class="sm" role="status">${bmsg ? esc(bmsg) + ' ' : ''}${bl ? `<span class="mut">${[['debito', bl.debt, ' mld'], ['cassa', bl.cash, ' mld'], ['ricavi', bl.rev, ' mld'], ['indice di Altman', bl.z, '']].filter(q => q[1] != null).map(q => `${q[0]} ${nf(q[1], 2)}${q[2]}`).join(', ').replace(/^./, q => q.toUpperCase())}. Fonte: <a style="color:inherit" href="${esc(bl.u)}" target="_blank" rel="noopener">${esc(bl.src)}</a>, ${bl.d ? dmy(bl.d) : esc(bl.dn || 'data non indicata')}.</span>` : '<span class="mut">Per questo titolo il bilancio non è ancora stato cercato: i modelli 17, 18 e 35 restano fuori.</span>'}</p></div>` : ''}
  <div>${h2('I modelli che contano di più', 'su 37 in tutto')}${(() => { const C = [['Modello', m => `${m.n}. ${m.m}`, m => m.n], ['Risultato', m => m.k === 'Manca' ? `<span class="mut">${m.r}</span>` : m.r, null, 'l'], ['Lettura', m => m.l, null, 'l'], ['Voto', m => m.s == null ? '<span class="mut">non può votare</span>' : vt(m.s) + (m.w < 1 ? ' <span class="mut">½</span>' : ''), m => m.s], ['Come è usato qui', m => m.a, null, 'w'], ['Dati', m => m.k === 'Manca' ? '–' : m.k, m => m.k]], T = r.rows.filter(m => m.w >= 1 && m.s != null), V = [...T.filter(m => m.s), ...T.filter(m => !m.s)].slice(0, 8).sort((x, y) => x.n - y.n); return tbl('smo8', C.filter((_, i) => i < 4), V, { name: 'Modelli principali' }) + `<details data-k="m37"><summary>Mostra tutti i 37 modelli</summary>${tbl('smod', C, r.rows, { name: 'I 37 modelli', tall: true })}</details>`; })()}</div>
  ${coTab()}
  <div>${h2('Tutti i titoli a confronto')}${tbl('scmp', [['Titolo', q => esc(q.s.n), q => q.s.n], ['Stato', q => q.st, q => q.tot], ...r.dims.map((d, i) => [d.d, q => { const v = q.dims[i].v; return v == null ? '–' : `<span class="${VOTE(v)[1]}">${VOTE(v)[0][0]}</span>`; }, q => q.dims[i].v, 'r']), ['Prezzo e azienda', q => { const x = dueCalc(q.s); return x ? `<span class="${x.k}">${x.v}</span>` : '–'; }, q => { const x = dueCalc(q.s); return x ? x.rank : -1; }], ['Voti', q => `${q.pos}/${q.neu}/${q.neg}`, q => q.pos - q.neg, 'r'], ['Copertura dati', q => q.conf, q => q.nv]], [...list].sort((a, b) => b.tot - a.tot), { name: 'Confronto', attr: q => `data-sp="${esc(q.s.n)}"` })}</div>
  <details data-k="par" ${open ? 'open' : ''}><summary>Ipotesi che puoi cambiare</summary><div class="par">${fld('rf', 'Tasso senza rischio %')}${fld('erp', 'Premio per le azioni %')}${fld('g', 'Crescita per sempre %')}</div><p class="sm mut">Il tasso di partenza è il decennale USA del 21/12/2026 (5,01%). Il premio del 5% e la crescita del 2,5% sono scelte mie.</p></details>
  <details><summary>Come nasce il giudizio</summary><p>Ogni modello vota +1, 0 o −1. I 15 più diretti hanno un voto intero, gli altri mezzo (½), perché ripetono in parte le stesse informazioni o sono nati per Stati e guerre e qui sono solo analogie. Ogni aspetto è la media dei suoi voti e lo stato è la media dei sette aspetti. Le soglie sono scelte ragionevoli, non regole ufficiali.</p><p>Un modello «non può votare» quando manca il dato di base: per esempio i bilanci per oro e argento, o l’indice di Altman per le banche. Non viene riempito con numeri inventati.</p><p>Tutto si basa su un anno di prezzi: il passato non garantisce il futuro. Oro e argento usano lo storico degli ETF americani GLD e SLV.</p></details>`;
}
const RENDER = { cruscotto, simula, titoli: titoliInit, movers, news, settori, rischio, analisi, geopolitica, target, calendario, obbligazioni, rotazione, istituzioni, legenda: guida, stato: sperimentale, valore: () => { valore(); target(); }, doppio, rendimento, operazioni, tasse, diario, concentra, crisi };
const SUBS = { analisi: SUB, titoli: SUBT, obbligazioni: SUBR, rischio: SUBK, rendimento: SUBC }, SUBL = { analisi: 'Analisi', titoli: 'Titoli', obbligazioni: 'Rotazione', rischio: 'Rischio', rendimento: 'Rendimento' }, ALIAS = { sperimentale: 'stato', target: 'valore', settori: 'rotazione' };

function go(force) {
  const h0 = location.hash.slice(1), h = ALIAS[h0] || h0, p = RENDER[h] ? h === 'doppio' && innerWidth < 1000 ? 'analisi' : h : 'cruscotto', top = Object.keys(SUBS).find(k => SUBS[k].some(x => x[0] === p)) || p, vis = k => k === p || p === 'doppio' && (k === 'analisi' || k === 'stato') || p === 'valore' && k === 'target'; if (!D) return; if (selD !== D) relive();
  if (p !== page) scrollTo(0, 0); else if (!force) return;
  page = p; charts.clear();
  Object.keys(RENDER).filter(k => k !== 'doppio').forEach(k => { $('p-' + k).hidden = !vis(k); if (!vis(k) && k !== 'titoli') $('p-' + k).innerHTML = ''; });
  document.querySelector('main').classList.toggle('dop', p === 'doppio'); document.body.classList.toggle('tit', p === 'titoli');
  $('nav').innerHTML = PAGES.map(([k, l]) => `<button data-p="${k}" ${k === top ? 'aria-current="page"' : ''}>${l}</button>`).join('');
  $('sub').hidden = !SUBS[top]; $('sub').setAttribute('aria-label', 'Sezioni di ' + (SUBL[top] || 'Analisi')); $('sub').innerHTML = (SUBS[top] || SUB).map(([k, l]) => `<button class="${k === 'doppio' ? 'pc' : ''}" data-p="${k}" ${k === p ? 'aria-current="page"' : ''}>${l}</button>`).join('');
  RENDER[p](); if (h0 === 'target' && !force) setTimeout(() => $('p-target').scrollIntoView(), 60); if (p === 'news') newsAuto(); $('nav').querySelector('[aria-current]').scrollIntoView({ inline: 'center', block: 'nearest' });
}
function doppio() { analisi(); sperimentale(); dopH(); }
function dopH() { if (page !== 'doppio') return; for (const k of ['p-analisi', 'p-stato']) { const e = $(k); e.style.height = ''; e.style.height = Math.max(360, (innerHeight - e.getBoundingClientRect().top - scrollY - 8) / Z) + 'px'; } }
// cambia titolo in tutte le parti visibili e, se serve, sull'altro schermo
/* ---------- scorrimento con trackpad e tastiera: dove la pagina è ferma (Titoli, Affiancate) il gesto passa alla parte che scorre ---------- */
let scX = 0; const scEd = e => e && e.closest && e.closest('input,select,textarea,[contenteditable],svg[tabindex],[role=slider]');
const scMain = x => page === 'titoli' ? $('list').querySelector('.tw') : page === 'doppio' ? x > innerWidth / 2 ? $('p-stato') : $('p-analisi') : null;
const scCan = (e, d) => { for (; e && e !== document.body && e !== document.documentElement; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowY) && (d < 0 ? e.scrollTop > 0 : e.scrollTop + e.clientHeight < e.scrollHeight - 1)) return true; return false; };
addEventListener('pointermove', e => { scX = e.clientX; }, { passive: true });
addEventListener('wheel', e => {
  if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaY) <= Math.abs(e.deltaX) || $('dlg').open || !e.target.closest || e.target.closest('#ai') || document.documentElement.scrollHeight > innerHeight + 2 && page !== 'titoli' && page !== 'doppio') return;
  const m = scMain(e.clientX); if (m && !m.contains(e.target) && !scCan(e.target, e.deltaY)) m.scrollTop += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? m.clientHeight : 1);
}, { passive: true });
addEventListener('keydown', e => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || $('dlg').open || scEd(e.target) || e.target.closest && e.target.closest('#ai') || e.key === ' ' && e.target.closest && e.target.closest('button,a,summary')) return; const m = scMain(scX); if (!m) return; const p = m.clientHeight * .85, d = { ArrowDown: 60, ArrowUp: -60, PageDown: p, PageUp: -p, ' ': e.shiftKey ? -p : p, Home: -1e7, End: 1e7 }[e.key]; if (d == null) return; e.preventDefault(); m.scrollTop += d;
});
function setAn(n) { st.an = n; if (aiOn && aiN !== n && aiN !== CHAT) aiOpen(n); pmsg = ''; bmsg = ''; if (on('analisi')) analisi(); if (on('stato')) sperimentale(); if (page === 'valore') valore(1); if (role === 1) say('show', { n }); }

/* ---------- due schermi: due finestre della stessa app che si parlano ---------- */
const URL_APP = 'https://claude.ai/artifact/GZjGLh2FUHAgZevZ6QCjeF', ME = Math.random().toString(36).slice(2);
let role = 0, room = null, mate = 0, bc = null, seen = new Set(), mid = 0, waitN = null;
try { role = +sessionStorage.getItem('pm-role') || 0; } catch { }
try { bc = new BroadcastChannel('pm-schermi'); bc.onmessage = e => hear(e.data); } catch { }
function say(t, o = {}) { if (['sel', 'ed', 'ev', 'sim', 'ag', 'op', 'di', 'im', 'bk'].includes(t)) sSoon(); const m = { t, from: ME, id: ME + ':' + ++mid, role, ...o }; try { bc && bc.postMessage(m); } catch { } try { const r = room && room.emit('schermi', m); r && r.catch && r.catch(() => { }); } catch { } }
function hear(m) {
  if (!m || typeof m !== 'object' || m.from === ME || typeof m.id !== 'string' || seen.has(m.id)) return; seen.add(m.id); if (seen.size > 500) seen = new Set([...seen].slice(-100));
  if (m.t === 'hello') { if (role) say('here'); if (role && m.role && m.role !== role) mated(); }
  else if (m.t === 'here') { if (!role && !asked && m.role === 1 && big()) setRole(2); if (role && m.role && m.role !== role) mated(); }
  else if (m.t === 'bye') { if (role && m.role && m.role !== role) { mate = 0; badge(); } }
  else if (m.t === 'show' && role === 2 && D) { const s = D.stocks.find(x => x.n === m.n); if (!s) return; mated(); say('ok', { n: s.n }); if ($('dlg').open) $('dlg').close(); if (!D.hist[s.n]) return open(s.n); if (st.an !== s.n || !on('analisi')) { st.an = s.n; pmsg = ''; bmsg = ''; if (page === 'doppio' || page === 'analisi' || page === 'stato') go(1); else nav('doppio'); } }
  else if (m.t === 'ok' && role === 1) { mated(); if (waitN === m.n) waitN = null; status('Mostrato sullo schermo 2: ' + m.n); }
  else if (m.t === 'ed') { try { const o = JSON.parse(localStorage.getItem('pm-ed')) || {}, g = localStorage.getItem('pm-geo'); edMerge(Object.entries(o).map(([n, v]) => ({ n, ...v }))); if (g) geoMerge({ json: g }); } catch { } }
  else if (m.t === 'ev') { try { const o = JSON.parse(localStorage.getItem('pm-ev')) || {}; evMerge(Object.entries(o).map(([n, v]) => ({ n, ...v }))); } catch { } }
  else if (m.t === 'op') opMerge(Object.entries(lsJ('pm-op')).map(([id, v]) => ({ id, ...v }))); else if (m.t === 'di') diMerge(Object.entries(lsJ('pm-di')).map(([id, v]) => ({ id, ...v }))); else if (m.t === 'bk') bkMerge(lsJ('pm-bk')); else if (m.t === 'im') imMerge(localStorage.getItem('pm-im'));
  else if (m.t === 'sim') simMerge(localStorage.getItem('pm-sims'));
  else if (m.t === 'cal' || m.t === 'ag') { try { if (m.t === 'cal') calMerge(calClean((JSON.parse(localStorage.getItem('pm-cal')) || {}).t)); else agMerge(Object.entries(JSON.parse(localStorage.getItem('pm-ag')) || {}).map(([id, v]) => ({ id, ...v }))); } catch { } }
  else if (m.t === 'sel') { try { const o = JSON.parse(localStorage.getItem('pm-sel')) || {}; selMerge(Object.entries(o).map(([n, v]) => ({ n, ...v }))); } catch { } }
  else if (m.t === 'data' && D) { try { const o = JSON.parse(localStorage.getItem('pm-data2')); if (o && o.v === 2 && o.at > D.at) { const nw = !D.mkt || !o.mkt || o.hist && Object.keys(o.hist).some(n => D.hist[n] && last(o.hist[n]) > last(D.hist[n])); D = o; xmix(); relive(); redraw(); status(); if (nw) xload(); } } catch { } }
}
let asked = false; const big = () => innerWidth >= 900 && matchMedia('(pointer:fine)').matches;
const mated = () => { if (!mate) { mate = 1; badge(); } };
function badge() { $('two').textContent = role ? `Schermo ${role}${mate ? ' · collegato' : ''}` : 'Due schermi'; $('two').setAttribute('aria-pressed', !!role); }
function setRole(r) { if (role && r !== role) say('bye'); role = r; asked = true; mate = 0; try { sessionStorage.setItem('pm-role', r); } catch { } badge(); if (r) say('hello'); if (r === 2 && page !== 'doppio' && D) nav('doppio'); }
// schermo 1: il titolo va sull'altro schermo; se nessuno risponde si apre qui
function pick(n) { if (role !== 1) return open(n); waitN = n; say('show', { n }); setTimeout(() => { if (waitN === n) { waitN = null; mate = 0; badge(); open(n); } }, mate ? 1500 : 500); }
function twoBox() {
  const ext = window.screen && screen.isExtended === true, c = (r, t, d) => `<button class="rol ${role === r ? 'on' : ''}" data-role="${r}"><b>${t}</b><span class="sm mut">${d}</span></button>`;
  $('dlg').innerHTML = `<div class="dh"><h2 id="dn">Due schermi</h2><button class="x" data-x aria-label="Chiudi">×</button></div><div class="db"><p>${ext ? 'Vedo che hai due schermi collegati. ' : ''}Apri l’app in due finestre, una per schermo: scegli un titolo sul primo e il secondo ti mostra subito l’analisi completa.</p>
  <p><a class="btn lnk" href="${URL_APP}" target="_blank" rel="noopener">Apri la seconda finestra</a></p><p class="sm mut">Trascinala sull’altro schermo e ingrandiscila. Se non si apre, apri tu lo stesso link in un’altra finestra.</p>
  <div><h3 style="margin-bottom:8px">Questa finestra è</h3><div class="rols">${c(1, 'Schermo 1', 'cruscotto, elenchi, news')}${c(2, 'Schermo 2', 'analisi tecnica e stato economico affiancati')}${c(0, 'Schermo unico', 'le finestre non si parlano')}</div></div></div>`;
  if (!$('dlg').open) $('dlg').showModal();
}
addEventListener('pagehide', () => { if (role) say('bye'); });
if (window.claude && claude.use) claude.use('room').then(r => { if (!r) return; room = r; r.on('schermi', (d, i) => hear(d && d.t ? d : d && d.data)); say('hello'); }).catch(() => { });
const nav = p => { if (location.hash.slice(1) === p) go(1); else location.hash = p; };
addEventListener('hashchange', () => go());
document.addEventListener('click', e => {
  if (e.target.closest('.lnk') && !role) setTimeout(() => { setRole(1); $('dlg').close(); }, 50); // chi apre la seconda finestra diventa lo schermo 1
  let b = e.target.closest('button[data-sort],button[data-smx],button[data-an],tr[data-cd],tr[data-smr],tr[data-s],tr[data-sp],tr[data-sec],tr[data-ev],tr[data-opm],button'); if (!b) return;
  if (b.tagName === 'BUTTON' && !b.id && !Object.keys(b.dataset).length) b = b.closest('tr[data-s],tr[data-sp],tr[data-sec],tr[data-ev],tr[data-opm],tr[data-smr]') || b; // il nome nella riga vale come la riga
  const x = b.dataset;
  if (e.target.closest('a')) return; if (b.disabled) return; if (e.target.closest('select')) return; if (ctClick(b, x)) return;
  if (b.disabled) return; if (gestClick(b, x) || aiClick(b, x)) return;
  if (b.id === 'po-open') return posOpen(); if (b.id === 'po-ok') return posSave();
  if (b.id === 'ob-w') return obWeb(); if (simClick(b, x) || calClick(b, x)) return;
  if (x.evgo) return evGo(x.evgo); if (b.id === 'ev-calc') return evCalcP();
  if ('evx' in x) return evReset();
  if (b.id === 'nref') return newsRefresh();
  if (b.id === 'b-auto' || b.id === 'b-zoom') return bollBtn(b.id);
  if (x.mp) return mixMove(x.mp);
  if (x.mix) { const o = st.mix || []; if (mixOn(x.mix)) { if (o.length < MIX.length - 1) st.mix = [...o, x.mix]; } else st.mix = o.filter(k => k !== x.mix); b.setAttribute('aria-pressed', mixOn(x.mix)); return mixDraw(); }
  if (x.fav || x.mine || x.qs || x.qx || x.qr) return selClick(x);
  if (b.id === 'two') return twoBox();
  if (x.role) { setRole(+x.role); if (+x.role === 1) { if (!room && !bc) status('Questo browser non permette di collegare le finestre.'); } return $('dlg').close(); }
  if (b.id === 'pref') return peRefresh();
  if (b.id === 'bref') return balRefresh();
  if (b.id === 'dref') { balRefresh().then(dueShow); return dueShow(); }
  if (x.sp) { setAn(x.sp); $('p-stato').scrollTop = 0; return scrollTo(0, 0); }
  if (x.sort) sortBy(x.sort, +x.c);
  else if (x.p) nav(x.p);
  else if (x.an) { $('dlg').close(); st.an = x.an; if (role === 1 && mate) return pick(x.an); nav(role === 2 ? 'doppio' : 'analisi'); }
  else if (x.s) pick(x.s);
  else if (x.sec) { Object.assign(st, { sec: x.sec, set: 'all', q: '' }); nav('titoli'); }
  else if ('x' in x) $('dlg').close();
  else if (b.parentNode.dataset.seg) {
    const k = b.parentNode.dataset.seg; if (k === 'cal-v') { calV = x.v; return calendario(); } if (k === 'cal-w') { CF.w = x.v; calKeep(); return calendario(); } if (k === 'ob-h' || k === 'ob-p') { if (k === 'ob-h') { obH = +x.v; try { localStorage.setItem('pm-obh', obH); } catch { } } else obP = +x.v; const y = scrollY; obbligazioni(); return scrollTo(0, y); } if (k === 'op-fi') { opF = x.v; const y = scrollY; operazioni(); return scrollTo(0, y); } if (k === 'ct-p') { ctPer = x.v; const y = scrollY; rendimento(); return scrollTo(0, y); } if (k === 'tx-r') { imSet({ reg: x.v }); const y = scrollY; tasse(); return scrollTo(0, y); } if (k === 'ro-a') return roGo({ a: x.v }); if (k === 'ro-h') return roGo({ h: +x.v }); if (k === 'mv-s') { mvS = x.v; try { localStorage.setItem('pm-mv', mvS); } catch { } return movers(); } if (k === 'wh-h') return whGo({ h: +x.v }); if (k === 'wh-s') return whGo({ s: +x.v }); if (k === 'wh-e') return whGo({ e: +x.v }); if (k === 'wh-a') return whGo({ all: +x.v }); if (k === 'fv-q') return fvSet('q', +x.v); if (k === 'cv-m') return cvGo({ d: { ...CVS.d, [cvNow()]: cvIso(+x.v) } }); if (k === 'evm') return evHor(+x.v); if (/^sm-[mgy]$/.test(k)) { const y = scrollY; simSet({ [k[3]]: +x.v }, true); return scrollTo(0, y); } if (k === 'evy') return evPer(+x.v); if (k === 'epm') { epm = x.v; try { localStorage.setItem('pm-epm', epm); } catch { } return evpDraw(); } if (k === 'ap') { st.ap = x.v; const y = scrollY; analisi(); if (page === 'doppio') $('p-analisi').scrollTop = 0; else scrollTo(0, Math.min(y, 0)); const f = document.querySelector('.ind [aria-pressed=true]'); if (f) f.focus({ preventScroll: true }); return; } st[k] = k === 'set' || k === 'view' || k === 'nset' ? x.v : +x.v;
    b.parentNode.querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', q === b));
    if (k === 'mz' || k === 'mh') mixDraw(); else if (k === 'nset') news(); else if (k === 'few') sperimentale(true); else if (k === 'set' || k === 'view') titoli(); else if (k === 'bper' || k === 'bn') bollDraw(); else if (k === 'aper') { const y = scrollY; analisi(); scrollTo(0, y); } else page === 'rischio' ? riskCharts() : portChart();
  }
});
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) $('dlg').close(); });
$('q').addEventListener('input', e => { st.q = e.target.value; titoli(); });
$('fview').addEventListener('change', e => { st.view = e.target.value; titoli(); });
$('fsec').addEventListener('change', e => { st.sec = e.target.value; titoli(); });
document.addEventListener('change', e => { if (e.target.id === 'zsel') { Z = +e.target.value; try { localStorage.setItem('pm-zoom', Z); } catch { } setZ(); simDraw(); for (const id of charts.keys()) draw(id); if (page === 'titoli') fitTitoli(); dopH(); return; } if (e.target.id === 'asel' || e.target.id === 'ssel') setAn(e.target.value); if (e.target.dataset.par) { const k = e.target.dataset.par, v = parseFloat(e.target.value.replace(',', '.')), L = { rf: [0, 15], erp: [1, 12], g: [0, 4] }[k]; if (v >= L[0] && v <= L[1]) (st.par = st.par || {})[k] = v / 100; const y = scrollY; sperimentale(true); scrollTo(0, y); } });
let lastW = innerWidth; addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; if (page === 'calendario') calendario(); if (page === 'obbligazioni') obbligazioni(); if (page === 'istituzioni') istituzioni(); simDraw(); for (const id of charts.keys()) draw(id); if (page === 'titoli') fitTitoli(); if (page === 'doppio' && innerWidth < 1000) go(1); } dopH(); });

/* ---------- dati e aggiornamento da Google Drive ---------- */
const when = iso => new Date(iso).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
function status(msg) {
  const f = D && D.file, u = '';
  $('stat').innerHTML = (msg ? `<span style="color:var(--ink)">${esc(msg)}</span>` : f ? `<span>${D.mkt && D.at === D.mkt.at ? 'Prezzi e rischio' : 'Prezzi'} del ${when(D.at)}</span>` + (D.mkt && window.claude ? '<span>si aggiornano ogni 5 minuti</span>' : '') + (D.histAt !== D.at ? `<span>Rischio del ${when(D.histAt)}</span>` : '') : '') + `<span id="sinc" ${sErr ? '' : 'hidden'}>Modifiche non ancora sincronizzate, riprovo da solo</span>` + u + `<label class="zo">Dimensione <select id="zsel">${[.8, .9, 1].map(v => `<option value="${v}" ${v === Z ? 'selected' : ''}>${v * 100}%</option>`).join('')}</select></label>`;
}
const use = window.claude && claude.use ? claude.use('mcp').catch(() => null) : Promise.resolve(null);
const S = 'Google Drive', limit = (p, ms) => Promise.race([p, new Promise((_, j) => setTimeout(() => j({ code: 'timeout' }), ms))]);
// Il contenuto del file può arrivare in campi diversi: prende la stringa base64 che inizia come un .xlsx (zip)
function findB64(o, seen = 0) {
  if (typeof o === 'string') { if (o.startsWith('UEsD')) return o; if (o[0] === '{' && o.length > 1e3) { try { return findB64(JSON.parse(o), seen + 1); } catch { } } return null; }
  if (o && typeof o === 'object' && seen < 8) for (const v of Object.values(o)) { const r = findB64(v, seen + 1); if (r) return r; }
  return null;
}
function findFiles(o, seen = 0) {
  if (typeof o === 'string' && o[0] === '{') { try { o = JSON.parse(o); } catch { return null; } }
  if (o && typeof o === 'object' && seen < 8) { if (Array.isArray(o.files)) return o.files; for (const v of Object.values(o)) { const r = findFiles(v, seen + 1); if (r) return r; } }
  return null;
}
const lib = () => window.XLSX ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = ok; s.onerror = () => no(new Error('Non riesco a caricare il lettore del foglio')); document.head.append(s); });
/* ---------- sincronia: link di Claude, app web e revisioni si incontrano in un foglio Google privato ---------- */
// Il foglio contiene solo testo cifrato: la chiave (doc segreti/sincronia) sta nell'archivio privato dell'app e sul telefono, mai su Google.
// Scheda «Cifrata»: ognuno scrive solo nelle sue colonne (A-C app web, E-G link, I-K revisioni) tutto il proprio stato e legge le altre. Vale la modifica più recente.
// Ogni riga: impronta della chiave, vuoto, cifrato di {k, at, v}. Chiavi: sel| scelte e quantità, ed| dati dei titoli, ev| attesi, ag| agenda, geo, sim
const SINC = '1pxWWvyr0dak8GDdmXf1yq1G_B_FET8AxZIhA6ewun_Y', sWeb = document.documentElement.classList.contains('nativa'), sBase = '2000-01-01T00:00:00.000Z', sPm = s => s.pm ? { pm: s.pm, pc: s.pc } : { pm: null, pc: null };
let sBusy = false, sAt = 0, sOk = 0, sErr = false, sT = null, sN = 0;
/* cifratura AES-256-GCM: stesso contenuto, stesso cifrato, così si riscrive solo quando qualcosa cambia; ogni testo è allungato a multipli di 64 */
const sEn = new TextEncoder(), sDe = new TextDecoder(), sB = u => { let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t); }, sU = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), sHex = u => [...u].map(x => x.toString(16).padStart(2, '0')).join('');
let sK = null, sRaw = '';
async function sKey(k) {
  const b = sU(k); if (b.length !== 32) return; const h = await crypto.subtle.importKey('raw', b, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), d = async t => new Uint8Array(await crypto.subtle.sign('HMAC', h, sEn.encode(t)));
  sK = { a: await crypto.subtle.importKey('raw', await d('aes'), 'AES-GCM', false, ['encrypt', 'decrypt']), m: await crypto.subtle.importKey('raw', await d('mac'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), g: sHex(await d('google')) }; sRaw = k;
}
const sMac = async b => new Uint8Array(await crypto.subtle.sign('HMAC', sK.m, b)), sAd = sEn.encode('mercati1');
async function sEnc(o) { let t = sEn.encode(JSON.stringify(o)); const p = new Uint8Array(Math.ceil((t.length + 1) / 64) * 64).fill(32); p.set(t); const iv = (await sMac(p)).slice(0, 12), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: sAd }, sK.a, p)), z = new Uint8Array(12 + c.length); z.set(iv); z.set(c, 12); return 'c1.' + sB(z); }
async function sDec(t) { if (typeof t !== 'string' || !t.startsWith('c1.')) throw 0; const z = sU(t.slice(3)); return JSON.parse(sDe.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: z.subarray(0, 12), additionalData: sAd }, sK.a, z.subarray(12)))); }
const sRow = async (k, x) => ['r' + sHex(await sMac(sEn.encode('riga|' + k))).slice(0, 20), '', await sEnc({ k, at: x.at, v: x.v })];
function sMine() {
  const o = {}, put = (k, at, v) => { if (typeof at === 'string' && at) o[k] = { at, v }; };
  for (const n in SEL) { const x = cleanSel(SEL[n]), s = byN(n); if (x) put('sel|' + n, x.at, s ? { star: !!s.star, own: !!s.own, q: s.own ? s.q ?? null : null, ...sPm(s) } : { star: x.star, own: x.own, q: x.q, pm: x.pm, pc: x.pc }); }
  if (!sWeb) for (const s of D.stocks) if ((s.star || s.own) && !SEL[s.n]) put('sel|' + s.n, sBase, { star: !!s.star, own: !!s.own, q: s.own ? s.q ?? null : null, ...sPm(s) });
  for (const n in ED) { const x = cleanEd(ED[n]); if (x) put('ed|' + n, x.at, { f: x.f, add: x.add, del: x.del }); }
  for (const n in EVS) { const x = cleanEv(EVS[n]); if (x) { const { at, ...v } = x; put('ev|' + n, at, v); } }
  for (const id in AG) { const x = cleanAg(AG[id]); if (x) { const { at, ...v } = x; put('ag|' + id, at, v); } }
  for (const [t, O, f] of [['op', OP, cleanOp], ['di', DI, cleanDi]]) for (const id in O) { const x = f(O[id]); if (x && idOk(id)) { const { at, ...v } = x; put(t + '|' + id, at, v); } }
  if (BK.at) { const n = Math.ceil(BK.r.length / 120); for (let i = 0; i < n; i++) put('bk|' + i, BK.at, { n, r: BK.r.slice(i * 120, i * 120 + 120) }); }
  if (IM.at) { const { at, ...v } = im(); put('im', at, v); } if (GE && GE.at) { const { at, ...v } = GE; put('geo', at, v); } if (SS.at) { const { at, ...v } = SS; put('sim', at, v); }
  return o;
}
function sTake(best) { // porta qui le modifiche più recenti degli altri
  const L = { sel: [], ed: [], ev: [], ag: [], op: [], di: [] }, H = { sel: SEL, ed: ED, ev: EVS, ag: AG, op: OP, di: DI }; let n = 0;
  for (const k in best) {
    const { at, v } = best[k], i = k.indexOf('|'), t = i < 0 ? k : k.slice(0, i), id = i < 0 ? '' : k.slice(i + 1); if (at === sBase && !sWeb) continue;
    if (L[t]) { if (id && id.length < 160 && (!H[t][id] || H[t][id].at < at)) L[t].push(['ag', 'op', 'di'].includes(t) ? { id, ...v, at } : { n: id, ...v, at }); }
    else if (t === 'im') { if (!IM.at || IM.at < at) { imMerge(JSON.stringify({ ...v, at })); imPut(); n++; } }
    else if (t === 'geo') { if (!GE || GE.at < at) { geoMerge({ json: JSON.stringify({ ...v, at }) }); n++; if (ndb) ndb.doc('geo/latest').set({ json: JSON.stringify(GE), at: GE.at }).catch(() => { }); } }
    else if (t === 'sim' && SS.at < at) { simMerge(JSON.stringify({ ...v, at })); n++; if (ndb && SS.at === at) ndb.doc('simula/latest').set({ at, json: JSON.stringify(SS) }).catch(() => { }); }
  }
  const b0 = best['bk|0']; if (b0 && b0.v.n > 0 && b0.v.n < 80 && (!BK.at || BK.at < b0.at)) { const l = Array.from({ length: b0.v.n }, (_, i) => best['bk|' + i]); if (l.every(x => x && x.at === b0.at && Array.isArray(x.v.r)) && bkMerge({ at: b0.at, r: l.flatMap(x => x.v.r) })) { bkPut(); n++; } }
  // i titoli aggiunti vanno messi prima delle scelte che li riguardano
  if (L.ed.length) { edMerge(L.ed); for (const x of L.ed) if (ED[x.n]) edPut(x.n); }
  if (L.sel.length) { selMerge(L.sel); if (ndb) for (const x of L.sel) if (SEL[x.n]) ndb.collection('scelte').doc(selId(x.n)).set({ n: x.n, ...SEL[x.n] }).catch(() => { }); }
  if (L.ev.length) { evMerge(L.ev); for (const x of L.ev) if (EVS[x.n]) evPut(x.n); }
  if (L.ag.length) { agMerge(L.ag); for (const x of L.ag) if (AG[x.id]) agPut(x.id); }
  if (L.op.length) { opMerge(L.op); for (const x of L.op) if (OP[x.id]) opPut(x.id); } if (L.di.length) { diMerge(L.di); for (const x of L.di) if (DI[x.id]) diPut(x.id); }
  return n + Object.values(L).reduce((t, l) => t + l.length, 0);
}
async function sSync() {
  if (sBusy || !sK || !D || document.hidden) return; sBusy = true; sAt = Date.now(); let ok = false;
  try {
    const mcp = await limit(use, 20000).catch(() => null); if (!mcp) return;
    const R = rowsOf(await limit(mcp.callTool(GS, 'get_values', { spreadsheetId: SINC, range: "'Cifrata'!A2:K2000" }), 30000)); if (!R || !R.length) throw 0;
    const C = [{}, {}, {}], best = {}, top = new Date(Date.now() + 864e5).toISOString();
    for (const r of R.slice(1)) for (let b = 0; b < 3; b++) { if (!r[b * 4]) continue; try { const x = await sDec(r[b * 4 + 2]), k = x.k; if (typeof k !== 'string' || typeof x.at !== 'string' || !/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(x.at) || x.at > top || !x.v || typeof x.v !== 'object') continue; C[b][k] = x; if (!best[k] || best[k].at < x.at) best[k] = x; } catch { } }
    const got = sTake(best), m = sMine(), w = C[sWeb ? 0 : 1];
    if (Object.keys(m).some(k => !best[k] || best[k].at < m[k].at)) {
      const rows = (await Promise.all(Object.keys(m).sort().map(k => sRow(k, m[k])))).filter(r => r[2].length < 45000).slice(0, 1990);
      for (let i = rows.length, z = Object.keys(w).length; i < z; i++) rows.push(['', '', '']);
      await limit(mcp.callTool(GS, 'update_values', { spreadsheetId: SINC, range: `'Cifrata'!${sWeb ? 'A' : 'E'}3:${sWeb ? 'C' : 'G'}${rows.length + 2}`, values: rows }), 30000);
    }
    ok = true; sOk = Date.now(); if (got) { if (page === 'cruscotto' || page === 'titoli') redraw(); status(got === 1 ? 'Ricevuta una modifica fatta dall’altra app.' : `Ricevute ${got} modifiche fatte dall’altra app.`); setTimeout(() => status(), 6000); }
  } catch { } finally { sBusy = false; if (sErr === ok) { sErr = !ok; sDraw(); } }
}
// una modifica fatta qui parte dopo pochi secondi; quelle degli altri si leggono all'apertura, quando si torna sull'app e ogni 5 minuti
/* nascondi importi: copre euro, quantità e valori delle tabelle dappertutto, anche in quello che si disegna dopo */
let ocOn = false; try { ocOn = localStorage.getItem('pm-oc') === '1'; } catch { }
const OCH = new Set(['Valore €', 'Oggi in €', 'Guadagno €', 'Quantità', 'Prezzo medio', 'In euro']), OCR = /[+\-−]?\d[\d.]*(?:,\d+)?(?:\s|&nbsp;)?€(?!\w| in dollari)/g, OCQ = /\d[\d.]*(?:,\d+)?(?= (?:quote|azioni)\b)/g;
function ocHide(root) {
  if (!ocOn || !root || root.nodeType === 8) return; const w = document.createTreeWalker(root.nodeType === 3 ? root.parentNode || root : root, NodeFilter.SHOW_TEXT), L = []; while (w.nextNode()) L.push(w.currentNode);
  for (const n of L) { const v = n.nodeValue; if (!/[€]| quote| azioni/.test(v) || /^(STYLE|SCRIPT)$/.test(n.parentNode?.nodeName)) continue; const z = v.replace(OCR, '•••• €').replace(OCQ, '•••'); if (z !== v) n.nodeValue = z; }
  const T = root.nodeType === 1 ? [...root.querySelectorAll('table'), root.closest('table')].filter(Boolean) : root.parentNode?.closest?.('table') ? [root.parentNode.closest('table')] : [];
  for (const t of new Set(T)) { const h = t.tHead?.rows[t.tHead.rows.length - 1]; if (!h) continue; [...h.cells].forEach((c, i) => { if (!OCH.has(c.textContent.replace(/[▲▼↑↓]/g, '').trim())) return; for (const r of t.rows) { if (r.parentNode === t.tHead || r.cells.length !== h.cells.length) continue; const x = r.cells[i]; if (/\d/.test(x.textContent)) x.textContent = '••••'; } }); }
}
const ocMo = new MutationObserver(l => { const q = new Set(); for (const m of l) { if (m.type === 'characterData') q.add(m.target); else for (const n of m.addedNodes) q.add(n); } for (const n of q) if (n.isConnected) ocHide(n); });
function ocSet(v) {
  ocOn = v; try { localStorage.setItem('pm-oc', v ? '1' : ''); } catch { } const b = $('oc'); if (b) { b.setAttribute('aria-pressed', v); b.textContent = v ? 'Mostra €' : 'Nascondi €'; }
  ocMo.disconnect(); if (v) { ocMo.observe(document.body, { childList: true, subtree: true, characterData: true }); ocHide(document.body); } else if (D) { if ($('dlg').open) $('dlg').close(); const y = scrollY; go(1); scrollTo(0, y); }
}
if (matchMedia('(max-width:760px)').matches) $('q').placeholder = 'Cerca titolo';
$('tfo').addEventListener('click', () => { const o = $('p-titoli').classList.toggle('tfx'); $('tfo').setAttribute('aria-expanded', o); $('tfo').classList.toggle('ghost', !o); });
$('oc').addEventListener('click', () => ocSet(!ocOn)); ocSet(ocOn);
/* la chiave si legge solo dal link privato: va copiata una volta nell'app web */
function chiaveBox() {
  const c = (id, t, d) => `<p style="margin-top:12px"><b>${t}</b><br><span class="sm mut">${d}</span></p><p style="display:flex;gap:8px;margin-top:6px"><input id="${id}" readonly type="password" value="${id === 'ck-a' ? sRaw : sK.g}" aria-label="${t}" style="flex:1;border:1px solid var(--line);border-radius:8px;background:var(--bg);padding:9px"><button class="btn ghost" data-ck="${id}">Copia</button></p>`;
  $('dlg').innerHTML = `<div class="dh"><h2 id="dn">Chiavi dell’app web</h2><button class="x" data-x aria-label="Chiudi">×</button></div><div class="db">${sK ? `<p>Chi ha queste chiavi può leggere i tuoi dati. Incollale solo dove ti dico qui sotto, mai in una chat o in una email.</p>${c('ck-a', 'Chiave personale', 'Va nell’app web sul telefono. Non darla a Google.')}${c('ck-g', 'Codice per Google', 'Va nel servizio Google, alla voce SEGRETO. Da questo codice non si risale alla chiave.')}` : '<p>Chiave non ancora caricata. Chiudi e riprova tra qualche secondo.</p>'}</div>`; if (!$('dlg').open) $('dlg').showModal();
}
document.addEventListener('click', async e => { const t = e.target; if (t.id === 'ck') return chiaveBox(); const k = t.dataset && t.dataset.ck; if (!k) return; const i = $(k); try { await navigator.clipboard.writeText(i.value); t.textContent = 'Copiata'; } catch { i.type = 'text'; i.select(); t.textContent = 'Copia a mano'; } });
const sSoon = () => { clearTimeout(sT); sT = setTimeout(() => sBusy ? sSoon() : sSync(), 2500); };
function sDraw() { const e = $('sinc'); if (e) e.hidden = !sErr; }
setTimeout(sSync, sWeb ? 1500 : 7000); setInterval(() => { if (Date.now() - sAt > (sErr ? 6e4 : 3e5)) sSync(); }, 2e4);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - sAt > 3e4) sSync(); }); addEventListener('online', () => sSync());
const LIVE_ID = '1if9vc6wcXj2klknlZ6ZyP0mI0xpffOtKS8062Gt5M6c', EVERY = 5 * 6e4, XL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'; // Rischio in tempo quasi reale app Mercati
const sheet = async (mcp, id, tabs) => { const b = findB64(await mcp.callTool(S, 'download_file_content', { fileId: id, exportMimeType: XL })); if (!b) throw new Error('Google non ha restituito il foglio, riprova tra poco'); await new Promise(q => setTimeout(q, 30)); return XLSX.read(b, { type: 'base64', sheets: tabs, cellFormula: false, cellHTML: false }); };
const save = () => { try { localStorage.setItem('pm-data2', JSON.stringify(slim(D))); say('data'); } catch { } };
async function live(mcp, d) { const m = PM.parseLive(XLSX, await sheet(mcp, LIVE_ID, ['Adesso', 'Mercato'])); if (!m) return false; if (!d.mkt || m.at >= d.mkt.at) d.mkt = m; return true; }
async function hist25(mcp, d) { const w = await sheet(mcp, HIST_ID, ['Dati', 'Utili', 'Mini']), h = PM.parseHist(XLSX, w, d.stocks); PM.parseEps(w, d.stocks); const mi = PM.parseMini(XLSX, w, d.stocks); if (Object.keys(mi).length) d.mini = { ...(d.mini || {}), ...mi }; if (Object.keys(h).length) PM.addHist(d, h); }
// aggiornamento automatico: ogni 5 minuti, solo con l'app in vista
let busy = false, ticked = 0, htry = 0, xtry = 0;
async function tick() {
  if (busy || !D || document.hidden || Date.now() - ticked < EVERY - 5e3) return; busy = true; ticked = Date.now();
  try {
    const mcp = await limit(use, 20000).catch(() => null); if (!mcp) return; await lib();
    if (!await limit(live(mcp, D), 60000)) return; relive(); save(); redraw(); status();
    const K = D.mkt.m.spy.d, ref = K[K.length - 1], old = a => a.some(h => h && last(h) < ref);
    if (old(own().filter(s => !isX(s.n) && !/^CURRENCY/.test(s.tk || '')).map(s => D.hist[s.n])) && Date.now() - htry > 36e5) { htry = Date.now(); await limit(hist25(mcp, D), 90000); xmix(); relive(); save(); redraw(); }
    const nov = D.stocks.some(s => s.p && s.tk && !D.hist[s.n]); if (xok && (old([X.Apple, X.Microsoft]) && Date.now() - xtry > 36e5 || nov && Date.now() - xtry > 9e5)) { xtry = Date.now(); await xref(mcp, true); }
  } catch { } finally { busy = false; }
}
setInterval(tick, 3e4); document.addEventListener('visibilitychange', tick);
const HIST_ID = '1gsemGX_i0m1ZsRqMyS5-YoyHjmVUPLdSD6iH2hXv13U'; // Storico grafici app Mercati
// Aggiorna: prezzi di adesso, storico e indicatori. Il vecchio Excel non serve più
async function refresh() {
  const b = $('ref'); if (busy || !D) return; b.disabled = true; busy = true; let msg = '';
  try {
    status('Mi collego a Google…'); const mcp = await limit(use, 20000).catch(() => null); if (!mcp) throw new Error('Google Drive non è disponibile qui. Apri l’app da Claude con il tuo account'); await lib();
    status('Leggo i prezzi di adesso…'); if (!await limit(live(mcp, D), 60000)) throw new Error('Google non mi ha dato i prezzi, riprova tra poco'); ticked = Date.now(); relive(); save(); redraw();
    status('Leggo lo storico dei grafici…'); try { await limit(hist25(mcp, D), 90000); xmix(); relive(); save(); redraw(); } catch { msg = 'Prezzi aggiornati, ma non lo storico dei grafici: riprova tra poco.'; }
    await xref(mcp); relive(); redraw();
  } catch (e) { msg = 'Non aggiornato: ' + ({ server_not_connected: 'collega Google Drive a Claude, poi riprova', permission_denied: 'serve il tuo permesso per leggere Google Drive', timeout: 'Google Drive non risponde, riprova' }[e && e.code] || (e && e.message) || 'errore di Google Drive') + '.'; }
  finally { b.disabled = false; busy = false; status(msg); }
}
async function importa() {
  const b = $('ref'); if (busy) return; b.disabled = true; busy = true;
  try {
    status('Mi collego a Google Drive…');
    const mcp = await limit(use, 20000).catch(() => null);
    if (!mcp) throw new Error('Google Drive non è disponibile qui. Apri l’app da Claude con il tuo account');
    const r = await mcp.callTool(S, 'search_files', { query: "title contains 'Portafoglio_Mercati'", orderBy: 'modifiedTime desc', excludeContentSnippets: true, pageSize: 10 });
    const f = (findFiles(r) || []).filter(x => /sheet/.test(x.mimeType) && !x.trashed).sort((x, y) => String(y.modifiedTime).localeCompare(String(x.modifiedTime)))[0];
    if (!f) throw new Error('Non trovo il file Portafoglio_Mercati nel tuo Drive');
    status('Scarico ' + f.title + '…');
    const arg = { fileId: f.id }; if (/google-apps/.test(f.mimeType)) arg.exportMimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const [res] = await Promise.all([mcp.callTool(S, 'download_file_content', arg), lib()]);
    const b64 = findB64(res); if (!b64) throw new Error('Google Drive non ha restituito il file');
    status('Leggo il foglio…'); await new Promise(q => setTimeout(q, 30));
    const wb = XLSX.read(b64, { type: 'base64', sheets: PM.SHEETS, cellFormula: false, cellHTML: false });
    let nd = PM.parse(XLSX, wb, { name: f.title, id: f.id, mod: f.modifiedTime });
    const same = D && D.file.id === f.id && (D.sheetAt || D.at) === nd.at; nd.sheetAt = nd.at; if (D) nd.mkt = D.mkt;
    nd = PM.merge(nd, D);
    status('Leggo lo storico dei grafici…');
    try { await hist25(mcp, nd); } catch { }
    status('Leggo i prezzi di adesso…'); let fresh = false; try { fresh = await live(mcp, nd); ticked = Date.now(); } catch { }
    D = nd; xmix(); relive(); save();
    go(1); status(fresh ? 'Vecchio foglio riletto. Le modifiche fatte nell’app restano valide.' : same ? 'Nel foglio ci sono ancora i prezzi del ' + when(D.at) + ' e Google non mi ha dato quelli di adesso. Riprova tra poco.' : 'Non sono riuscito a leggere i prezzi di adesso: vedi quelli del ' + when(D.at) + '.');
    const after = $('stat').innerHTML; await xref(mcp); $('stat').innerHTML = after;
  } catch (e) {
    const m = { server_not_connected: 'Collega Google Drive a Claude, poi riprova', permission_denied: 'Serve il tuo permesso per leggere Google Drive', timeout: 'Google Drive non risponde, riprova' };
    status('Non aggiornato: ' + (m[e && e.code] || (e && e.message) || 'errore di Google Drive') + '.');
  } finally { b.disabled = false; busy = false; }
}
$('ref').addEventListener('click', refresh);

const hot = window.claude && claude.hot;
hot?.snapshot?.(() => ({ st }));
async function boot(saved) {
  if (saved && saved.st) Object.assign(st, saved.st);
  let old = null; try { old = JSON.parse(localStorage.getItem('pm-data2')); } catch { }
  try { D = await (await fetch('data.json')).json(); } catch { }
  if (old && old.v === 2 && (!D || old.at >= D.at)) D = old;
  if (D && old && D === old && !(D.series.spy || []).length) { try { const b = await (await fetch('data.json')).json(); if (b.histAt >= D.histAt) { D.series = b.series; D.risk = b.risk; D.histAt = b.histAt; } } catch { } }
  if (D && D === old && Object.keys(D.hist).length < 20) { try { const b = await (await fetch('data.json')).json(); for (const n in b.hist) { const a = D.hist[n], c = b.hist[n]; if (!a || !a.o || a.d[a.d.length - 1] <= c.d[c.d.length - 1]) D.hist[n] = c; } } catch { } }
  if (D && D === old && !D.bench) { try { D.bench = (await (await fetch('data.json')).json()).bench; } catch { } }
  if (D && D === old && !D.mini) { try { D.mini = (await (await fetch('data.json')).json()).mini; } catch { } }
  if (D) xload();
  if (!D) return status('Dati non disponibili. Premi Aggiorna per leggerli dal foglio.');
  if (role === 2 && !location.hash) history.replaceState(null, '', '#doppio');
  xmix(); relive(); status(); go(1); badge(); say('hello'); setTimeout(tick, 1500);
}
const toroVia = () => { const e = $('toro'); if (e) setTimeout(() => { e.classList.add('via'); setTimeout(() => e.remove(), 400); }, Math.max(0, 1300 - performance.now())); }, apri = async v => { try { await boot(v); } finally { toroVia(); } };
hot?.ready ? hot.ready(apri) : apri(hot?.data);
}
