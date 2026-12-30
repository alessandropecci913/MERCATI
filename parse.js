// Legge il file Portafoglio_Mercati (.xlsx) e ne ricava i dati dell'app.
// Usato sia per i dati iniziali (data.json) sia dal pulsante "Aggiorna".
(function (root) {
  const SHEETS = ['Cruscotto', 'Rischio', 'Analisi titolo', 'Titoli', 'Geopolitica', 'Target precedenti', 'Legenda', 'Dati rischio'];

  function parse(XLSX, wb, file) {
    for (const s of ['Cruscotto', 'Rischio', 'Titoli', 'Dati rischio'])
      if (!wb.Sheets[s]) throw new Error('Nel file manca il foglio "' + s + '"');
    const cell = (s, a) => { const c = wb.Sheets[s] && wb.Sheets[s][a]; return !c || c.t === 'e' || c.v === '' || c.v == null ? null : c.v; };
    const num = (s, a) => { const x = cell(s, a); return typeof x === 'number' && isFinite(x) ? x : null; };
    const txt = (s, a) => { const x = cell(s, a); return x == null ? null : String(x).trim(); };
    const day = x => typeof x === 'number' ? new Date(Math.round((Math.floor(x) - 25569) * 864e5)).toISOString().slice(0, 10) : null;
    const last = s => XLSX.utils.decode_range(wb.Sheets[s]['!ref']).e.r + 1;
    const r5 = x => x == null ? null : +x.toPrecision(7);

    // Titoli
    const T = 'Titoli', stocks = [];
    for (let r = 3; r <= last(T); r++) {
      const n = txt(T, 'A' + r), sec = txt(T, 'C' + r);
      if (!n || !sec) continue;
      stocks.push({
        n, sec, type: txt(T, 'B' + r), ind: txt(T, 'D' + r), country: txt(T, 'E' + r), cur: txt(T, 'F' + r),
        p: num(T, 'G' + r), d: num(T, 'H' + r), pe: r5(num(T, 'I' + r)), lo: num(T, 'J' + r), hi: num(T, 'K' + r),
        off: r5(num(T, 'L' + r)), ratio: num(T, 'M' + r), t: num(T, 'N' + r), tlo: num(T, 'O' + r), thi: num(T, 'P' + r),
        pot: r5(num(T, 'Q' + r)), cons: txt(T, 'R' + r), na: num(T, 'S' + r), td: day(cell(T, 'T' + r)), note: txt(T, 'U' + r),
        risk: txt(T, 'V' + r), wind: txt(T, 'W' + r), star: !!txt(T, 'X' + r), own: !!txt(T, 'Y' + r), q: num(T, 'Z' + r),
        m1: r5(num(T, 'AA' + r)), cap: r5(num(T, 'AB' + r)), size: txt(T, 'AE' + r), idea: !!txt(T, 'AI' + r),
        val: r5(num(T, 'AK' + r)), why: txt(T, 'AL' + r), tk: txt(T, 'AM' + r)
      });
    }
    const by = new Map(stocks.map(s => [s.n, s]));

    // 6 mesi, dal Cruscotto
    for (let r = 12; r <= 46; r++) {
      const s = by.get(txt('Cruscotto', 'B' + r)), v = num('Cruscotto', 'F' + r);
      if (s && v != null) s.m6 = r5(v);
    }
    // Target precedenti
    if (wb.Sheets['Target precedenti']) for (let r = 2; r <= last('Target precedenti'); r++) {
      const P = 'Target precedenti', s = by.get(txt(P, 'A' + r));
      if (s) { s.ot = r5(num(P, 'C' + r)); s.od = day(cell(P, 'H' + r)); s.oc = txt(P, 'F' + r); s.olo = r5(num(P, 'D' + r)); s.ohi = r5(num(P, 'E' + r)); s.ona = num(P, 'G' + r); s.ono = txt(P, 'K' + r); s.tch = r5(num(P, 'J' + r)); }
    }

    // Dati rischio: serie giornaliere
    const D = 'Dati rischio', C = i => XLSX.utils.encode_col(i), I = a => XLSX.utils.decode_col(a);
    const heads = {}, sr = { date: [], port: [], var: [], vix: [], credit: [], ief: [], eur: [], stress: [], spy: [], pos: {} };
    for (let c = 0; c < 200; c++) { const h = txt(D, C(c) + '7'); if (h && !(h in heads)) heads[h] = C(c); }
    const col = { port: heads['Valore portafoglio €'], var: heads['VaR 95% mobile (20 g)'], vix: heads['VIX (o vol. S&P)'],
      credit: heads['credit · livello'], ief: heads['rate · livello'], eur: heads['eur · livello'], stress: 'EY', spy: heads['spy · livello'] };
    for (let c = I('ET'); c < 200; c++) if (txt(D, C(c) + '7') === 'Indice di stress') { col.stress = C(c); break; }
    // valore giornaliero in euro di ogni posizione, con le quantità di oggi
    const pcol = []; for (let i = 0; i < 20; i++) { const c = C(I('K') + i), n = txt(D, c + '1'); if (n) { pcol.push([n, c]); sr.pos[n] = []; } }
    for (let r = 8; r <= 400; r++) {
      const dt = day(cell(D, 'A' + r)); if (!dt) continue;
      sr.date.push(dt);
      for (const [n, c] of pcol) sr.pos[n].push(r5(num(D, c + r)));
      for (const k in col) sr[k].push(col[k] ? r5(num(D, col[k] + r)) : null);
    }
    // Chiusure dei titoli in portafoglio
    const hist = {};
    for (let i = 0; i < 20; i++) {
      const n = txt(D, C(I('K') + i) + '1'); if (!n) continue;
      const dc = C(I('BU') + 2 * i), pc = C(I('BU') + 2 * i + 1), h = { d: [], c: [] };
      for (let r = 8; r <= 900; r++) { const a = day(cell(D, dc + r)), b = num(D, pc + r); if (a && b != null) { h.d.push(a); h.c.push(b); } }
      if (h.c.length > 30) hist[n] = h;
    }
    // Titolo scelto nel foglio Analisi: serie completa (massimi, minimi, volumi)
    const A = 'Analisi titolo';
    if (wb.Sheets[A]) {
      const tk = (txt(A, 'AB2') || '').toUpperCase(), s = stocks.find(x => x.tk && x.tk.toUpperCase() === tk);
      const h = { d: [], o: [], c: [], h: [], l: [], v: [] };
      for (let r = 8; r <= 807; r++) {
        const a = day(cell(A, 'AA' + r)), c = num(A, 'AE' + r); if (!a || c == null) continue;
        h.d.push(a); h.o.push(num(A, 'AB' + r)); h.c.push(c); h.h.push(num(A, 'AC' + r)); h.l.push(num(A, 'AD' + r)); h.v.push(num(A, 'AF' + r));
      }
      const name = s ? s.n : tk;
      if (name && h.c.length > 30) hist[name] = h;
    }

    // Rischio
    const R = 'Rischio', k = a => num(R, a);
    const risk = {
      sub: txt(R, 'B2'), val: k('B5'), v95: k('D5'), v95p: k('D6'), v99: k('F5'), v99p: k('F6'), vix: k('H5'), vixPct: k('H6'),
      v95w: k('B9'), es: k('D9'), esp: k('D10'), worst: k('F9'), worstDay: day(cell(R, 'F10')), corr: k('H9'), corrT: txt(R, 'H10'),
      stress: k('L5'), stressT: txt(R, 'L6'), m1: k('M5'), m1p: k('M6'), m1b: k('O5'), m1bp: k('O6'), beta: k('Q5'), betaT: txt(R, 'Q6'),
      climate: [], signals: [], share: [], climateT: null
    };
    const find = (c, t) => { for (let r = 1; r <= 140; r++) if ((txt(R, c + r) || '').startsWith(t)) return r; return 0; };
    let r0 = find('B', 'Clima (VIX)');
    if (r0) { for (let r = r0 + 1; r < r0 + 4; r++) risk.climate.push([txt(R, 'B' + r), k('D' + r), k('F' + r), k('H' + r)]); risk.climateT = txt(R, 'B' + (r0 + 4)); }
    r0 = find('L', 'Indicatore');
    if (r0) for (let r = r0 + 1; r < r0 + 16; r++) { const n = txt(R, 'L' + r); if (!n || n[0] === '"') break;
      risk.signals.push({ n, now: k('M' + r), ch: k('N' + r), s: txt(R, 'O' + r), c: k('P' + r), a: k('Q' + r) }); }
    r0 = find('B', 'Titolo');
    if (r0) for (let r = r0 + 1; r < r0 + 21; r++) { const n = txt(R, 'B' + r); if (n && k('D' + r) != null) risk.share.push([n, k('D' + r), k('F' + r), k('H' + r)]); }
    const guide = (c, a, b) => { const o = []; for (let r = a; r <= b; r++) { const t = txt(R, c + r); if (t) o.push(t); } return o; };
    const g1 = find('B', 'COME LEGGERLA'), g2 = find('L', 'COME LEGGERE');
    risk.guide = [...(g1 ? guide('B', g1 + 1, g1 + 6) : []), ...(g2 ? guide('L', g2 + 1, g2 + 8) : [])];

    // Geopolitica
    const G = 'Geopolitica', geo = { note: txt(G, 'A2'), top: [], events: [] };
    if (wb.Sheets[G]) {
      let mode = '';
      for (let r = 5; r <= 60; r++) {
        const a = txt(G, 'A' + r); if (!a) { mode = ''; continue; }
        if (a === 'Nome') mode = 'top'; else if (a === 'Evento') mode = 'ev'; else if (a === 'Settore') break;
        else if (mode === 'top') geo.top.push({ n: a, why: txt(G, 'G' + r) });
        else if (mode === 'ev') { const w = cell(G, 'B' + r); geo.events.push({ n: a, when: typeof w === 'number' ? day(w) : txt(G, 'B' + r), up: txt(G, 'C' + r), down: txt(G, 'E' + r), what: txt(G, 'G' + r) }); }
      }
    }
    const legend = [];
    if (wb.Sheets.Legenda) for (let r = 2; r <= last('Legenda'); r++) { const a = txt('Legenda', 'A' + r), b = txt('Legenda', 'B' + r); if (a && b) legend.push([a, b]); }
    // Ora di calcolo scritta nel Cruscotto. Il file usa l'ora di Los Angeles; se fosse già quella locale la conversione cadrebbe nel futuro.
    const m = /(\d\d)\/(\d\d)\/(\d{4}) (\d\d):(\d\d)/.exec(txt('Cruscotto', 'B2') || '');
    let at = file.mod;
    if (m) {
      const loc = (tz) => { const u = Date.UTC(+m[3], m[2] - 1, +m[1], +m[4], +m[5]); const p = new Date(new Date(u).toLocaleString('en-US', { timeZone: tz }) + ' UTC').getTime(); return 2 * u - p; };
      const now = Date.now() + 6e5; let t = loc('America/Los_Angeles'); if (t > now) t = loc('Europe/Rome');
      if (t <= now) at = new Date(t).toISOString();
    }
    if (!stocks.length) throw new Error('Il foglio "Titoli" risulta vuoto');
    return { v: 2, file, at, histAt: at, legend, fx: num('Cruscotto', 'G5'), stocks, series: sr, hist, risk, geo };
  }
  // A volte Google non restituisce lo storico: in quel caso il foglio salvato ha prezzi nuovi ma rischio e grafici vuoti.
  // Si tengono allora l'ultimo storico e l'ultimo rischio validi, con la loro data.
  function merge(d, prev) {
    if (!prev) return d;
    const ok = d.series.date.length > 60 && d.risk.v95 != null;
    if (!ok) { d.series = prev.series; d.risk = prev.risk; d.histAt = prev.histAt; }
    for (const n in prev.hist) if (!d.hist[n] && (!ok || Object.keys(d.hist).length === 0)) d.hist[n] = prev.hist[n];
    const old = new Map(prev.stocks.map(s => [s.n, s]));
    for (const s of d.stocks) { const o = old.get(s.n); if (o && !ok) for (const k of ['m1', 'm6']) if (s[k] == null && o[k] != null) s[k] = o[k]; }
    if (!d.bench && prev.bench) d.bench = prev.bench;
    if (!d.mini && prev.mini) d.mini = prev.mini;
    for (const s of d.stocks) { const o = old.get(s.n); if (o && o.eps != null) s.eps = o.eps; }
    return d;
  }
  // Foglio di appoggio "Storico grafici app Mercati": scheda Dati, blocchi di 6 colonne (nome, codice, poi Date Open High Low Close Volume)
  function parseHist(XLSX, wb, stocks) {
    const ws = wb.Sheets.Dati, out = {}; if (!ws) return out;
    const C = i => XLSX.utils.encode_col(i), val = a => { const c = ws[a]; return c && c.t === 'n' ? c.v : null; };
    const by = new Map(stocks.filter(s => s.tk).map(s => [s.tk.toUpperCase(), s.n])); for (const k of ['SPY', 'IWM', 'IWD', 'IWF']) by.set('NYSEARCA:' + k, '#' + k);
    for (let b = 0; b < 50; b++) {
      const k = ws[C(b * 6) + '2'], n = k && by.get(String(k.v).trim().toUpperCase()); if (!n) continue;
      const h = { d: [], o: [], c: [], h: [], l: [], v: [] };
      for (let r = 4; r <= 440; r++) {
        const x = [0, 1, 2, 3, 4, 5].map(i => val(C(b * 6 + i) + r)); if (x[0] == null || x[4] == null) continue;
        h.d.push(new Date(Math.round((Math.floor(x[0]) - 25569) * 864e5)).toISOString().slice(0, 10)); h.o.push(x[1]); h.h.push(x[2]); h.l.push(x[3]); h.c.push(x[4]); h.v.push(x[5]);
      }
      if (h.c.length > 30) out[n] = h;
    }
    return out;
  }
  // Scheda Utili: utile per azione degli ultimi 12 mesi secondo Google
  function parseEps(wb, stocks) {
    const ws = wb.Sheets.Utili; if (!ws) return 0; let n = 0;
    const by = new Map(stocks.filter(s => s.tk).map(s => [s.tk.toUpperCase(), s]));
    for (let r = 5; r <= 44; r++) { const k = ws['B' + r], e = ws['D' + r], s = k && by.get(String(k.v).trim().toUpperCase()); if (s && e && e.t === 'n') { s.eps = e.v; n++; } }
    return n;
  }
  // Scheda Mini: chiusure settimanali degli ultimi 6 mesi per i titoli senza storico giornaliero
  function parseMini(XLSX, wb, stocks) {
    const ws = wb.Sheets.Mini, out = {}; if (!ws) return out; const by = new Map(stocks.filter(s => s.tk).map(s => [s.tk.toUpperCase(), s.n]));
    for (let r = 5; r <= 204; r++) { const k = ws['A' + r], n = k && by.get(String(k.v).trim().toUpperCase()); if (!n) continue; const v = []; for (let c = 2; c < 34; c++) { const x = ws[XLSX.utils.encode_col(c) + r]; if (x && x.t === 'n' && x.v > 0) v.push(+x.v.toPrecision(6)); } if (v.length > 4) out[n] = v; }
    return out;
  }
  // Unisce lo storico nuovo a quello già presente e ricalcola 1 e 6 mesi quando il foglio principale non li aveva
  function addHist(d, nh) {
    for (const n in nh) if (n[0] === '#') { (d.bench = d.bench || {})[n.slice(1)] = { d: nh[n].d, c: nh[n].c }; delete nh[n]; }
    for (const n in nh) {
      const a = d.hist[n], b = nh[n];
      if (a && a.d[a.d.length - 1] > b.d[b.d.length - 1]) continue;
      if (a && a.d[0] < b.d[0]) {
        const i = a.d.indexOf(b.d[0]), k = a.d.findIndex(x => x >= b.d[0]);
        if (i > 0 && Math.abs(a.c[i] / b.c[0] - 1) < .02) for (const f of ['d', 'o', 'c', 'h', 'l', 'v']) b[f] = [...(a[f] && a[f].length ? a[f].slice(0, k) : Array(k).fill(null)), ...b[f]];
      }
      d.hist[n] = b;
    }
    if (Object.keys(nh).length) d.graphAt = new Date().toISOString();
    if (d.histAt !== d.at) for (const s of d.stocks) {
      const h = nh[s.n]; if (!h) continue; const L = h.c.length - 1, back = g => { const t = new Date(Date.parse(h.d[L]) - g * 864e5).toISOString().slice(0, 10); let i = L; while (i > 0 && h.d[i] > t) i--; return h.d[i] <= t ? h.c[L] / h.c[i] - 1 : null; };
      const m = back(30), q = back(182); if (m != null) s.m1 = +m.toPrecision(6); if (q != null) s.m6 = +q.toPrecision(6);
    }
    return d;
  }
  // Foglio "Rischio in tempo quasi reale": prezzi di adesso (Adesso) e chiusure degli indicatori di mercato (Mercato)
  const MK = { 'NYSEARCA:SPY': 'spy', 'INDEXCBOE:VIX': 'vix', 'INDEXCBOE:VXN': 'vxn', 'INDEXCBOE:VIX3M': 'vix3m', 'NYSEARCA:HYG': 'hyg', 'NASDAQ:IEF': 'ief', 'NASDAQ:SMH': 'smh', 'NYSEARCA:USO': 'oil', 'CURRENCY:EURUSD': 'eur', 'CURRENCY:USDEUR': 'USD', 'CURRENCY:GBPEUR': 'GBP', 'CURRENCY:KRWEUR': 'KRW', 'CURRENCY:AUDEUR': 'AUD', 'CURRENCY:CADEUR': 'CAD' };
  function parseLive(XLSX, wb) {
    const a = wb.Sheets.Adesso, w = wb.Sheets.Mercato; if (!a || !w) return null;
    const n = (s, k) => { const c = s[k]; return c && c.t === 'n' && isFinite(c.v) ? c.v : null; }, iso = x => new Date(Math.round((Math.floor(x) - 25569) * 864e5)).toISOString().slice(0, 10), px = {}, m = {}, xx = {}, T = (s, k) => { const c = s[k]; return c && c.t === 's' && c.v.trim() ? c.v.trim() : null; };
    for (let r = 5; r <= 304; r++) { const c = a['A' + r]; if (!c || !String(c.v || '').trim()) continue; const v = n(a, 'B' + r), g = n(a, 'C' + r), t = n(a, 'D' + r); if (v > 0) px[String(c.v).trim().toUpperCase()] = [+v.toPrecision(8), g == null ? null : +(g / 100).toPrecision(6), t > 4e4 ? iso(t) : null]; if (v > 0 && T(a, 'F' + r)) xx[String(c.v).trim().toUpperCase()] = { c: T(a, 'F' + r), lo: n(a, 'G' + r), hi: n(a, 'H' + r), pe: n(a, 'I' + r), eps: n(a, 'J' + r), cap: n(a, 'K' + r) }; }
    for (let i = 0; i < 14; i++) { const X = q => XLSX.utils.encode_col(i * 2 + q), c = w[X(0) + '2'], k = c && MK[String(c.v).trim().toUpperCase()]; if (!k) continue; const h = { d: [], c: [] }; for (let r = 4; r <= 440; r++) { const d = n(w, X(0) + r), v = n(w, X(1) + r); if (d && v > 0) { h.d.push(iso(d)); h.c.push(+v.toPrecision(7)); } } if (h.c.length > 100) m[k] = h; }
    const now = n(a, 'B3'); if (!m.spy || !m.USD || !(px['NYSEARCA:SPY'] && now)) return null;
    // l'ora del foglio è quella di Roma
    const u = Math.round((now - 25569) * 864e5), off = new Date(new Date(u).toLocaleString('en-US', { timeZone: 'Europe/Rome' }) + ' UTC').getTime() - Math.floor(u / 1000) * 1000;
    return { at: new Date(u - off).toISOString(), px, m, x: xx };
  }
  root.PM = { parseLive, MK, parse, merge, parseEps, parseHist, parseMini, addHist, SHEETS };
})(typeof window === 'undefined' ? globalThis : window);
