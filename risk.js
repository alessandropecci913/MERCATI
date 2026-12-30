// Calcolo del rischio: le stesse formule dei fogli "Rischio" e "Dati rischio", con i prezzi più recenti.
(function (root) {
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length, ok = x => typeof x === 'number' && isFinite(x);
  const sdS = a => { if (a.length < 2) return null; const m = avg(a); return Math.sqrt(a.reduce((t, x) => t + (x - m) ** 2, 0) / (a.length - 1)); };
  const covP = (a, b) => { const x = avg(a), y = avg(b); return a.reduce((t, v, i) => t + (v - x) * (b[i] - y), 0) / a.length; };
  const pairs = (a, b) => { const x = [], y = []; a.forEach((v, i) => { if (ok(v) && ok(b[i])) { x.push(v); y.push(b[i]); } }); return [x, y]; };
  const cor = (a, b) => { const [x, y] = pairs(a, b); if (x.length < 5) return null; const r = covP(x, y) / Math.sqrt(covP(x, x) * covP(y, y)); return ok(r) ? r : null; };
  const slope = (a, m) => { const [x, y] = pairs(a, m); if (x.length < 5) return null; const r = covP(x, y) / covP(y, y); return ok(r) ? r : null; };
  const perc = (a, p) => { const s = [...a].sort((x, y) => x - y), i = p * (s.length - 1), k = Math.floor(i); return s[k] + ((s[k + 1] ?? s[k]) - s[k]) * (i - k); };
  const Z95 = 1.6448536269514722, fix = (x, d) => x.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
  // ultimo valore noto a una certa data, come CERCA.VERT approssimato
  const at = h => { if (!h) return () => null; const { d, c } = h; return t => { let a = 0, b = d.length; while (a < b) { const m = (a + b) >> 1; if (d[m] <= t) a = m + 1; else b = m; } return a ? c[a - 1] : null; }; };
  const SG = [['vix', 'VIX · paura S&P 500', 1, 0], ['vxn', 'VXN · paura Nasdaq', 1, 0], ['term', 'Curva VIX (VIX ÷ VIX 3 mesi)', 1, 0], ['credit', 'Credito alto rendimento (HYG ÷ IEF)', -1, 1], ['ief', 'Treasury 7-10 anni (prezzo IEF)', -1, 1], ['eur', 'Euro / dollaro', 1, 1], ['smh', 'Semiconduttori (SMH)', -1, 1], ['spy', 'S&P 500 (SPY)', -1, 1], ['oil', 'Petrolio (USO)', 1, 1], ['gold', 'Oro (GLD)', 0, 1]], STR = ['vix', 'vxn', 'term', 'credit', 'ief', 'eur'];
  /* M: chiusure di mercato {spy, vix, vxn, vix3m, hyg, ief, smh, oil, gold, eur}, ognuna {d, c}
     P: posizioni {n, q, k, h:{d,c}, fx:{d,c}|null}; val = q × k × chiusura × cambio
     live: {date, m:{…}, val:{titolo: valore in €}} aggiunge il punto di oggi */
  function table(M, P, from, live) {
    const date = M.spy.d.filter(d => d >= from), N0 = date.length, g = {}; for (const k in M) g[k] = at(M[k]);
    const L = { }, col = f => date.map(f), div = (a, b) => a != null && b ? a / b : null;
    for (const k of ['spy', 'vix', 'vxn', 'smh', 'oil', 'gold', 'eur', 'ief']) L[k] = col(d => g[k] ? g[k](d) : null);
    L.term = col((d, i) => div(L.vix[i], g.vix3m && g.vix3m(d))); L.credit = col((d, i) => div(g.hyg && g.hyg(d), L.ief[i]));
    const pos = {}; for (const p of P) { const c = at(p.h), f = p.fx ? at(p.fx) : () => 1; pos[p.n] = col(d => { const a = c(d), b = f(d); return a == null || b == null ? null : p.q * p.k * a * b; }); }
    if (live && live.date > date[N0 - 1]) {
      const m = live.m, y = k => m[k] ?? L[k][N0 - 1]; date.push(live.date); const v3 = m.vix3m, hy = m.hyg;
      for (const k of ['spy', 'vix', 'vxn', 'smh', 'oil', 'gold', 'eur', 'ief']) L[k].push(y(k)); L.term.push(div(m.vix, v3) ?? L.term[N0 - 1]); L.credit.push(div(hy, m.ief) ?? L.credit[N0 - 1]);
      for (const p of P) pos[p.n].push(live.val[p.n] ?? pos[p.n][N0 - 1]);
    }
    const N = date.length, port = date.map((_, i) => { let t = 0; for (const p of P) { const v = pos[p.n][i]; if (v == null) return null; t += v; } return P.length ? t : null; });
    const ret = port.map((v, i) => i && ok(v) && ok(port[i - 1]) ? v / port[i - 1] - 1 : null);
    const vr = ret.map((_, i) => { const w = ret.slice(Math.max(0, i - 19), i + 1).filter(ok); return w.length < 20 ? null : Z95 * sdS(w); });
    const S = {}; for (const [k, , sign, rel] of SG) { const l = L[k], ch = n => l.map((v, i) => i >= n && ok(v) && ok(l[i - n]) ? rel ? v / l[i - n] - 1 : v - l[i - n] : null), d1 = ch(1), d20 = ch(20), q = d20.filter(ok), m = q.length ? avg(q) : 0, s = sdS(q); S[k] = { l, d1, d20, z: d20.map(v => ok(v) && s > 0 ? (sign || 1) * (v - m) / s : null) }; }
    const stress = date.map((_, i) => { const w = STR.map(k => S[k].z[i]).filter(ok); return w.length ? avg(w) : null; }), fwd = port.map((v, i) => i + 20 < N && ok(v) && ok(port[i + 20]) ? port[i + 20] / v - 1 : null);
    return { N, date, port, ret, vr, L, S, pos, stress, fwd };
  }
  function run(M, P, o) {
    const T = table(M, P, o.from), U = o.live ? table(M, P, o.from, o.live) : T, e = T.N - 1, u = U.N - 1, R = T.ret.filter(ok); if (R.length < 60) return null;
    const val = o.val, vix = o.vix ?? U.L.vix[u], q5 = perc(R, .05), l60 = a => a.slice(Math.max(0, e - 59), e + 1), beta = slope(l60(T.ret), l60(T.S.spy.d1)), bs = slope(l60(T.ret), l60(T.S.smh.d1)), r = {};
    r.sub = `VaR storico su ${R.length} giorni di Borsa, con le quantità di oggi  ·  posizioni incluse: ${P.length} su ${o.tot}`;
    r.val = val; r.v95p = -q5; r.v95 = -q5 * val; r.v99p = -perc(R, .01); r.v99 = r.v99p * val; r.vix = vix;
    const vx = T.L.vix.filter(ok); r.vixPct = vx.filter(x => x < vix).length / vx.length; r.v95w = r.v95 * Math.sqrt(10);
    r.esp = -avg(R.filter(x => x <= q5)); r.es = r.esp * val; r.worst = Math.min(...R); r.worstDay = T.date[T.ret.indexOf(r.worst)];
    r.corr = cor(T.ret, T.S.vix.d1); r.corrT = r.corr == null ? null : r.corr <= -.6 ? 'forte: VIX su, portafoglio giù' : r.corr <= -.3 ? 'media' : 'debole';
    const s = U.stress[u], s5 = U.stress[u - 5]; r.stress = s; r.stressT = s == null ? null : (s > 1.5 ? 'allarme' : s > .5 ? 'attenzione' : s < -.5 ? 'rischio in calo' : 'normale') + (s5 == null ? '' : s - s5 > 0 ? '  ·  ▲ in salita da 1 settimana' : '  ·  ▼ in calo da 1 settimana');
    r.m1p = Z95 * sdS(l60(T.ret).filter(ok)) * (vix / avg(l60(T.L.vix).filter(ok))) * Math.sqrt(21); r.m1 = r.m1p * val;
    r.beta = beta; r.betaT = bs == null ? null : 'verso i semiconduttori: ' + fix(bs, 2); r.m1bp = beta == null ? null : Z95 * beta * vix / 100 * Math.sqrt(21 / 252); r.m1b = r.m1bp == null ? null : r.m1bp * val;
    r.climate = [['Calmo · sotto 15', x => x < 15], ['Normale · 15–25', x => x >= 15 && x < 25], ['Teso · sopra 25', x => x >= 25]].map(([n, f]) => { const a = T.vr.filter((v, i) => ok(v) && ok(T.L.vix[i]) && f(T.L.vix[i])), m = a.length ? avg(a) : null; return [n, a.length, m, m == null ? null : m * val]; });
    r.climateT = `Oggi il clima è ${vix < 15 ? 'calmo' : vix < 25 ? 'normale' : 'teso'} (VIX ${fix(vix, 1)}).`;
    r.signals = SG.map(([k, n, sign]) => { const x = U.S[k], z = x.z[u]; return { n, now: x.l[u], ch: x.d20[u], s: z == null ? 'storico non disponibile' : sign === 0 ? z > 1 ? '↑ salita forte' : z < -1 ? '↓ calo forte' : '= normale' : z > 2 ? '▲▲ allarme' : z > 1 ? '▲ attenzione' : z < -1 ? '▼ in miglioramento' : '= normale', c: cor(l60(T.S[k].d1), l60(T.ret)), a: (c => c == null ? null : -(sign || 1) * c)(cor(T.S[k].d20, T.fwd)) }; });
    const pl = T.port.map((v, i) => i && ok(v) && ok(T.port[i - 1]) ? v - T.port[i - 1] : null), ix = pl.map((v, i) => i).filter(i => ok(pl[i])), PL = ix.map(i => pl[i]), vp = covP(PL, PL), last = n => U.pos[n][u], tot = P.reduce((t, p) => t + last(p.n), 0);
    r.share = P.map(p => { const x = T.pos[p.n]; return [p.n, last(p.n), last(p.n) / tot, covP(ix.map(i => x[i] - x[i - 1]), PL) / vp]; }).sort((a, b) => b[1] - a[1]);
    const r7 = a => a.map(x => ok(x) ? +x.toPrecision(7) : null), ps = {}; for (const p of P) ps[p.n] = r7(U.pos[p.n]);
    return { risk: r, series: { date: U.date, port: r7(U.port), var: r7(U.vr), vix: r7(U.L.vix), credit: r7(U.L.credit), ief: r7(U.L.ief), eur: r7(U.L.eur), stress: r7(U.stress), spy: r7(U.L.spy), pos: ps }, live: U.N > T.N, closed: T.date[e] };
  }
  root.RISK = { run };
})(typeof window === 'undefined' ? globalThis : window);
