// Ponte dell'app web: cassaforte cifrata con PIN, servizio Google personale, dati di partenza cifrati. Dentro Claude questo file non c'è.
(() => {
  const H = document.documentElement; H.classList.add('nativa');
  const en = new TextEncoder(), de = new TextDecoder(), S = crypto.subtle, rnd = n => crypto.getRandomValues(new Uint8Array(n)), b64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), t64 = u => { let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t); }, esa = u => [...u].map(x => x.toString(16).padStart(2, '0')).join('');
  const GIRI = 1e6, FUORI = 18e4, FERMO = 6e5, $ = (s, r = document) => r.querySelector(s);
  /* ---- archivio sul telefono: ogni voce è cifrata, anche il suo nome ---- */
  let dbp; const apri = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open('mercati-cassaforte', 1); r.onupgradeneeded = () => r.result.createObjectStore('c'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (m, f) => { const d = await apri(); return new Promise((ok, no) => { const t = d.transaction('c', m), q = f(t.objectStore('c')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); };
  const daPin = async (pin, sale, uso, giri = GIRI) => S.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sale, iterations: giri }, await S.importKey('raw', en.encode(pin), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, uso);
  const cif = async (k, u) => { const iv = rnd(12); return { iv, c: new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, k, u)) }; }, dec = async (k, o) => new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: o.iv }, k, o.c));
  let KA, KM, V = new Map(), coda = Promise.resolve();
  const usa = async m => { KA = await S.importKey('raw', m, 'AES-GCM', false, ['encrypt', 'decrypt']); KM = await S.importKey('raw', m, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); };
  const nome = async k => 'v' + esa(new Uint8Array(await S.sign('HMAC', KM, en.encode(k)))).slice(0, 32);
  const scrivi = (k, v) => { if (v === undefined) V.delete(k); else V.set(k, v); const x = coda.then(async () => { const n = await nome(k), o = v === undefined ? null : await cif(KA, en.encode(JSON.stringify([k, v]))); await tx('readwrite', s => o ? s.put(o, n) : s.delete(n)); }); coda = x.catch(() => { }); return x; };
  async function carica() { const a = await tx('readonly', s => s.getAllKeys()), b = await tx('readonly', s => s.getAll()); V = new Map(); for (let i = 0; i < a.length; i++) if (a[i][0] === 'v') try { const [k, v] = JSON.parse(de.decode(await dec(KA, b[i]))); V.set(k, v); } catch { } }
  const cancella = async () => { await coda; await tx('readwrite', s => s.clear()); try { for (const k of await caches.keys()) await caches.delete(k); } catch { } location.reload(); };
  /* ---- l'app crede di usare localStorage: per lei è uguale, ma sul telefono resta solo testo cifrato ---- */
  const LS = { getItem: k => V.has('ls/' + k) ? V.get('ls/' + k) : null, setItem: (k, v) => { v = String(v); if (V.get('ls/' + k) !== v) scrivi('ls/' + k, v).catch(() => { }); }, removeItem: k => { if (V.has('ls/' + k)) scrivi('ls/' + k); } };
  Object.defineProperty(window, 'localStorage', { value: LS, configurable: true });
  /* ---- collegamento: C = { u: indirizzo del servizio, k: chiave personale, g: codice per Google, d: chiave dei dati } ---- */
  let C = {}; const buono = u => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u || ''), err = (code, message) => Object.assign(new Error(message), { code });
  async function chiavi(k) { let b; try { b = b64(k); } catch { } if (!b || b.length !== 32) throw err('chiave', 'la chiave personale non è completa: copiala di nuovo'); const h = await S.importKey('raw', b, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), d = async t => new Uint8Array(await S.sign('HMAC', h, en.encode(t))); return { g: esa(await d('google')), d: t64(await d('dati')) }; }
  async function chiedi(m, a, c = C) {
    if (!c.u) throw err('non_collegata', 'collega prima l’app');
    let r; try { r = await fetch(c.u, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ k: c.g, m, a }), credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch { throw err('rete', 'non c’è connessione, oppure l’indirizzo del servizio non è giusto'); }
    let o; try { o = await r.json(); } catch { throw err('risposta', 'il servizio Google non ha risposto come previsto'); } if (o.errore) throw err('servizio', o.errore); return o.r;
  }
  /* ---- stessi servizi che l'app trova dentro Claude ---- */
  const L = new Set(), snapD = v => ({ exists: v !== undefined, data: () => v, metadata: { fromCache: false } }), KS = 'segreti/sincronia';
  const leggi = p => p === KS ? C.k ? { k: C.k } : undefined : V.has('doc/' + p) ? structuredClone(V.get('doc/' + p)) : undefined, avvisa = p => { for (const l of [...L]) if (l.p === p || l.c && p.startsWith(l.p + '/')) l.f(); };
  const ascolta = l => { L.add(l); queueMicrotask(l.f); return () => L.delete(l); };
  const doc = p => ({ id: p.split('/').pop(), get: async () => snapD(leggi(p)), set: async v => { await scrivi('doc/' + p, JSON.parse(JSON.stringify(v))); avvisa(p); }, delete: async () => { await scrivi('doc/' + p); avvisa(p); }, onSnapshot: ok => ascolta({ p, f: () => ok(snapD(leggi(p))) }) });
  const tutti = p => ({ docs: [...V.keys()].filter(k => k.startsWith('doc/' + p + '/')).map(k => ({ id: k.split('/').pop(), ...snapD(leggi(k.slice(4))) })), metadata: { fromCache: false } });
  const collection = p => ({ doc: id => doc(p + '/' + id), get: async () => tutti(p), onSnapshot: ok => ascolta({ p, c: 1, f: () => ok(tutti(p)) }) });
  window.claude = { use: async n => n === 'db' ? { doc, collection } : n === 'mcp' && C.u ? { callTool: (_, m, a) => chiedi(m, a) } : null };
  /* ---- dati di partenza: un solo file cifrato ---- */
  const vero = window.fetch.bind(window); let pacco; const apriPacco = (d = C.d) => pacco ||= (async () => { const r = await vero('dati.bin'); if (!r.ok) throw err('dati', 'dati non trovati'); const b = new Uint8Array(await r.arrayBuffer()); let z; try { z = await S.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, await S.importKey('raw', b64(d), 'AES-GCM', false, ['decrypt']), b.subarray(12)); } catch { throw err('chiave', 'la chiave personale non è quella giusta'); } return JSON.parse(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).text()); })().catch(e => { pacco = null; throw e; });
  window.fetch = async (u, o) => { if (typeof u === 'string' && /^[\w-]+\.json$/.test(u)) { const p = await apriPacco(); return u in p ? new Response(p[u], { headers: { 'Content-Type': 'application/json' } }) : new Response('', { status: 404 }); } return vero(u, o); };
  if ('serviceWorker' in navigator) { const c = navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').catch(() => { }); navigator.serviceWorker.addEventListener('controllerchange', () => { if (c && !aperta && ![...document.querySelectorAll('#serratura input')].some(i => i.value)) location.reload(); }); } // versione nuova: se sei ancora al PIN la uso subito if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  /* ---- schermate ---- */
  const avvia = async () => { for (const s of document.querySelectorAll('script[data-dopo]')) await new Promise((ok, no) => { const n = document.createElement('script'); n.src = s.dataset.dopo; n.onload = ok; n.onerror = no; document.body.append(n); }); };
  let aperta = false, B;
  const mostra = h => { B.hidden = false; B.innerHTML = `<form autocomplete="off">${h}<p class="sm" id="sr-m" role="status"></p></form>`; const i = $('input', B); i && i.focus(); }, dire = t => { const e = $('#sr-m', B); if (e) e.textContent = t; };
  const cPin = (n, t) => `<label>${t}<input name="${n}" type="password" inputmode="numeric" maxlength="12" autocomplete="off"></label>`, valido = p => !/^\d{6,12}$/.test(p) ? 'Il PIN deve avere da 6 a 12 cifre.' : /^(\d)\1+$/.test(p) || '01234567890123'.includes(p) || '98765432109876'.includes(p) ? 'Troppo facile da indovinare: scegline un altro.' : '';
  const fatto = f => { const F = $('form', B); let q = false; F.onsubmit = async e => { e.preventDefault(); if (q) return; q = true; try { await f(F); } catch (x) { dire('Non riuscito: ' + (x && x.message || 'errore') + '.'); } finally { q = false; } }; };
  function crea() { mostra(`<h2>Scegli un PIN</h2><p class="mut">Da 6 a 12 cifre, diverso da quello del telefono. Più è lungo, più protegge. Nessuno può recuperarlo: se lo dimentichi ricolleghi l’app con la chiave personale.</p>${cPin('a', 'PIN')}${cPin('b', 'Ripeti il PIN')}<button class="btn">Continua</button>`); fatto(async F => { const p = F.a.value, v = valido(p); if (v) return dire(v); if (p !== F.b.value) return dire('I due PIN sono diversi.'); dire('Preparo la cassaforte…'); const m = rnd(32); await salvaTesta(p, m); await usa(m); collega(); }); }
  async function salvaTesta(p, m) { const sale = rnd(16), c = await cif(await daPin(p, sale, ['encrypt']), m); await tx('readwrite', s => { s.put({ sale, giri: GIRI, m: c }, 'testa'); return s.delete('prove'); }); }
  async function apriCon(p) { // dopo 5 errori l'attesa cresce da 30 secondi fino a un'ora
    const pr = await tx('readonly', s => s.get('prove')) || { n: 0, fino: 0 }, w = pr.fino - Date.now(); if (w > 0) throw err('attesa', `troppi tentativi, riprova tra ${w > 6e4 ? Math.ceil(w / 6e4) + ' minuti' : Math.ceil(w / 1e3) + ' secondi'}`);
    const T = await tx('readonly', s => s.get('testa')), n = pr.n + 1; await tx('readwrite', s => s.put({ n, fino: n >= 5 ? Date.now() + Math.min(36e5, 3e4 * 2 ** (n - 5)) : 0 }, 'prove'));
    let m; try { m = await dec(await daPin(p, T.sale, ['decrypt'], T.giri), T.m); } catch { throw err('pin', 'PIN sbagliato'); } await tx('readwrite', s => s.delete('prove')); return m;
  }
  function chiedePin() {
    mostra(`<h2>Mercati è bloccata</h2>${cPin('a', 'PIN')}<button class="btn">Apri</button><button class="btn ghost" type="button" data-no>Ho dimenticato il PIN</button>`);
    $('[data-no]', B).onclick = e => { const b = e.target; if (b.dataset.no !== 'si') { b.dataset.no = 'si'; b.textContent = 'Cancella da qui e ricollega'; return dire('Tolgo i dati da questo telefono. Quelli già sincronizzati tornano quando ricolleghi l’app. Tocca ancora per confermare.'); } cancella(); };
    fatto(async F => { const p = F.a.value; if (!p) return; dire('Apro…'); let m; try { m = await apriCon(p); } catch (x) { F.a.value = ''; throw x; } await usa(m); await carica(); C = V.get('collegamento') || {}; C.u ? entra() : collega(); });
  }
  function collega() {
    mostra(`<h2>Collega l’app</h2><p class="mut">Serve una volta sola. La chiave la trovi nell’app dentro Claude: Guida, «Mostra le chiavi».</p><label>Indirizzo del servizio Google<input name="u" type="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://script.google.com/macros/s/…/exec"></label><label>Chiave personale<input name="k" type="password" autocomplete="off"></label><button class="btn">Collega</button>`);
    fatto(async F => { const u = F.u.value.trim(), k = F.k.value.trim(); if (!buono(u)) return dire('L’indirizzo deve iniziare con https://script.google.com/macros/s/ e finire con /exec.'); dire('Provo il collegamento…'); const c = { u, k, ...await chiavi(k) }; await apriPacco(c.d); await chiedi('prova', {}, c); C = c; await scrivi('collegamento', c); entra(); });
  }
  async function entra() { B.hidden = true; B.innerHTML = ''; aperta = true; try { await avvia(); } catch { B.hidden = false; mostra('<h2>L’app non si è caricata</h2><p class="mut">Controlla la connessione, chiudila e riaprila.</p>'); } }
  /* ---- blocco: subito coperta quando esci, PIN dopo 3 minuti fuori o 10 senza toccarla ---- */
  const blocca = () => { B.hidden = false; B.innerHTML = ''; coda.finally(() => location.reload()); }; let via = 0, tocco = Date.now();
  for (const t of ['pointerdown', 'keydown', 'scroll']) addEventListener(t, () => { tocco = Date.now(); }, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => { if (!aperta) return; if (document.hidden) { via = Date.now(); H.classList.add('coperta'); } else if (via && Date.now() - via > FUORI) blocca(); else { tocco = Date.now(); H.classList.remove('coperta'); } });
  setInterval(() => { if (aperta && !document.hidden && Date.now() - tocco > FERMO) blocca(); }, 15e3);
  addEventListener('DOMContentLoaded', async () => {
    B = document.createElement('div'); B.id = 'serratura'; document.body.append(B);
    if (!window.isSecureContext || !S) return mostra('<h2>Qui non è sicura</h2><p>Apri l’app dal suo indirizzo https.</p>');
    const bar = $('.top .bar'), b = document.createElement('button'), P = document.createElement('dialog'); b.className = 'btn ghost'; b.id = 'sic'; b.textContent = 'Sicurezza'; bar.insertBefore(b, $('#ref')); P.id = 'pn'; P.setAttribute('aria-labelledby', 'pn-t'); document.body.append(P);
    const nota = t => { $('#pn-m', P).textContent = t; };
    b.onclick = () => { P.innerHTML = `<h2 id="pn-t">Sicurezza</h2><p class="sm mut">Si blocca da sola dopo 3 minuti fuori dall’app o 10 senza toccarla. Su questo telefono e sul foglio Google c’è solo testo cifrato.</p><div class="pnb"><button class="btn" data-f="blocca">Blocca adesso</button><button class="btn ghost" data-x>Chiudi</button></div><hr><h3>Cambia PIN</h3><form data-f="pin">${cPin('o', 'PIN di adesso')}${cPin('a', 'PIN nuovo')}<div class="pnb"><button class="btn ghost">Cambia</button></div></form><hr><h3>Copia di riserva cifrata</h3><form data-f="copia"><label>Password della copia, almeno 12 caratteri<input name="p" type="password" autocomplete="off"></label><div class="pnb"><button class="btn ghost" value="s">Salva una copia</button><button class="btn ghost" value="r">Riprendi da una copia</button></div><input type="file" accept="application/json,.json" hidden></form><hr><h3>Questo telefono</h3><div class="pnb"><button class="btn ghost" data-f="cancella">Cancella tutto da qui</button></div><p class="sm" id="pn-m" role="status"></p>`; P.showModal(); };
    P.addEventListener('click', e => { const t = e.target; if ('x' in t.dataset) P.close(); if (t.dataset.f === 'blocca') { P.close(); blocca(); } if (t.dataset.f === 'cancella') { if (t.dataset.s) return cancella(); t.dataset.s = 1; t.textContent = 'Sicuro? Tocca ancora'; nota('I dati già sincronizzati restano, cifrati, nel foglio.'); } });
    P.addEventListener('submit', async e => {
      e.preventDefault(); const F = e.target; try {
        if (F.dataset.f === 'pin') { const v = valido(F.a.value); if (v) return nota(v); nota('Controllo…'); const m = await apriCon(F.o.value); await salvaTesta(F.a.value, m); F.reset(); return nota('PIN cambiato.'); }
        const p = F.p.value; if (p.length < 12) return nota('La password deve avere almeno 12 caratteri.');
        if (e.submitter && e.submitter.value === 'r') { const i = $('input[type=file]', F); i.onchange = async () => { try { nota('Apro la copia…'); const o = JSON.parse(await i.files[0].text()); if (o.tipo !== 'portafoglio-mercati-cifrata' || !(o.giri >= 1e5 && o.giri <= 5e6)) throw 0; const v = JSON.parse(de.decode(await dec(await daPin(p, b64(o.sale), ['decrypt'], o.giri), { iv: b64(o.iv), c: b64(o.c) }))); for (const [k, x] of v) if (/^(ls|doc)\//.test(k)) scrivi(k, x); await coda; location.reload(); } catch { nota('Password sbagliata, oppure il file non è una copia dell’app.'); } i.value = ''; }; return i.click(); }
        nota('Cifro la copia…'); const sale = rnd(16), c = await cif(await daPin(p, sale, ['encrypt']), en.encode(JSON.stringify([...V].filter(([k]) => /^(ls|doc)\//.test(k) && k !== 'ls/pm-data2')))), Q = new File([JSON.stringify({ tipo: 'portafoglio-mercati-cifrata', v: 1, giri: GIRI, sale: t64(sale), iv: t64(c.iv), c: t64(c.c) })], 'copia-mercati-cifrata.json', { type: 'application/json' });
        if (navigator.canShare && navigator.canShare({ files: [Q] })) { try { await navigator.share({ files: [Q] }); } catch { } } else { const a = document.createElement('a'); a.href = URL.createObjectURL(Q); a.download = Q.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } nota('Copia pronta. Senza la password non si apre.');
      } catch (x) { nota('Non riuscito: ' + (x && x.message || 'errore') + '.'); }
    });
    try { await tx('readonly', s => s.get('testa')) ? chiedePin() : crea(); } catch { mostra('<h2>Archivio non disponibile</h2><p>La navigazione privata non permette di salvare i dati. Apri l’app dalla schermata Home.</p>'); }
  });
})();
