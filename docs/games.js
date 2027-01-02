(function () {
/* ---------- More daily games and two pick-'em tools ----------
   Higher or lower, Name the squad, Who's the coach, the Grid, Guess the score,
   Mystery venue, Connections, Origin picker and Ladder predictor.
   Uses the helpers app.js exposes on window.LI. */
/* Story graphic for any daily game: a 1080×1920 picture built from the game's share text.
   Coloured squares only, so it never gives the answer away. Shared by all three Insider sites. */
window.insStoryText = function (o) {
  var TILE = { '🟩': 'g', '🟨': 'y', '🟥': 'r', '⬛': 'n', '⬜': 'e', '🟦': 'b', '🟪': 'p' };
  var FILL = { g: '#12804A', y: '#F5B800', r: '#C23B3B', n: '#1B3355', b: '#3B82F6', p: '#9B5DE5' };
  // ---- read the share text ----
  var lines = String(o.text || '').replace(/\uFE0F/g, '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
  var head = (lines.shift() || '').replace(/^[A-Za-z]+Insider\.au\s*(·\s*)?/i, '');
  var title = head, sub = o.sub || '', big = null, m;
  if (head.indexOf(' · ') > 0) { var parts = head.split(' · '); title = parts[0]; if (!sub && /^\d{4}-\d{2}-\d{2}$/.test(parts[1] || '')) { var d = parts[1].split('-').map(Number); sub = new Date(d[0], d[1] - 1, d[2]).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }); } }
  else if ((m = /^(.*?)\s+#(\d+)\s*(.*)$/.exec(head))) { title = m[1]; sub = sub || ('#' + m[2] + '  ·  ' + new Date().toLocaleDateString('en-AU', { timeZone: 'Australia/Sydney', day: 'numeric', month: 'short', year: 'numeric' })); if (/^(X|\d+)\/\d+$/.test(m[3])) big = m[3]; else if (m[3]) lines.unshift(m[3]); }
  var rows = [];
  lines.forEach(function (l) {
    if (/^[a-z]+insider\.au$/i.test(l)) return;
    l = l.replace(/\s*·?\s*[a-z]+insider\.au$/i, '').trim(); if (!l) return;
    if (!big && (m = /^((?:X|\d+)\/\d+)(?:\s+(.*))?$/.exec(l)) && (!m[2] || Array.from(m[2].replace(/\s/g, '')).every(function (c) { return TILE[c]; }))) { big = m[1]; l = m[2] || ''; if (!l) return; }
    var ch = Array.from(l.replace(/\s/g, ''));
    if (ch.length && ch.every(function (c) { return TILE[c]; })) rows.push({ t: ch.map(function (c) { return TILE[c]; }) });
    else rows.push({ s: l });
  });
  if (!big) rows.some(function (r) { var k = r.s && (/((?:X|\d+)\/\d+)/.exec(r.s) || /(\d+) in a row/.exec(r.s)); if (k) { big = k[1]; return true; } return false; });
  var won = o.won != null ? o.won : big ? !/^X/.test(big) : true;
  // ---- draw ----
  var W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  var x = cv.getContext('2d'), F = getComputedStyle(document.body).fontFamily || 'sans-serif';
  function rr(px, py, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(px, py, w, h, r); else x.rect(px, py, w, h); }
  function wrap(txt, max) { var out = [], cur = ''; String(txt).split(/\s+/).forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t; }); if (cur) out.push(cur); return out; }
  function paint(logo) {
    x.fillStyle = '#0A1A2F'; x.fillRect(0, 0, W, H);
    var g = x.createRadialGradient(W, 160, 0, W, 160, 900); g.addColorStop(0, 'rgba(18,128,74,.34)'); g.addColorStop(1, 'rgba(18,128,74,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    g = x.createLinearGradient(0, H - 700, 0, H); g.addColorStop(0, 'rgba(12,54,54,0)'); g.addColorStop(1, '#0C3636'); x.fillStyle = g; x.fillRect(0, H - 700, W, 700);
    [['#F5B800', 783, 385], ['#12804A', 839, 302], ['#F5B800', 895, 219]].forEach(function (s) { x.fillStyle = s[0]; x.globalAlpha = .92; x.beginPath(); x.moveTo(s[1], 0); x.lineTo(s[1] + 37, 0); x.lineTo(W, s[2]); x.lineTo(W, s[2] + 55); x.closePath(); x.fill(); });
    x.globalAlpha = 1;
    if (logo) x.drawImage(logo, 88, 110, 106, 125);
    x.font = '800 58px ' + F; x.fillStyle = '#F4F6F8'; x.fillText(o.brand[0], 224, 182); var w = x.measureText(o.brand[0]).width;
    x.fillStyle = '#F5B800'; x.fillText(o.brand[1], 224 + w, 182); w += x.measureText(o.brand[1]).width;
    x.fillStyle = '#12804A'; rr(224 + w + 14, 146, 64, 44, 10); x.fill(); x.fillStyle = '#FFFFFF'; x.font = '800 30px ' + F; x.fillText('.au', 224 + w + 26, 178);
    x.fillStyle = '#DCE4EE'; x.font = '600 24px ' + F; x.fillText(o.tag, 226, 220);
    // game name pill and date
    var T = title.toUpperCase(); x.font = '800 30px ' + F; var tw = Math.min(x.measureText(T).width, 560);
    x.fillStyle = '#F5B800'; rr(88, 330, tw + 44, 58, 29); x.fill();
    x.fillStyle = '#0A1A2F'; x.fillText(T, 110, 370, 560);
    x.fillStyle = '#A9B8CC'; x.font = '700 32px ' + F; x.fillText(sub, 88 + tw + 70, 370, W - 88 - (88 + tw + 70));
    // score and headline
    var y = 470;
    if (big) { x.fillStyle = won ? '#F5B800' : '#F4F6F8'; x.font = 'italic 900 170px ' + F; x.fillText(big, 80, 560); y = 640; }
    var hs = big ? 56 : 72; x.fillStyle = '#F4F6F8'; x.font = 'italic 900 ' + hs + 'px ' + F;
    var hl = wrap(o.headline || '', W - 176);
    while (hl.length > 3 && hs > 40) { hs -= 4; x.font = 'italic 900 ' + hs + 'px ' + F; hl = wrap(o.headline || '', W - 176); }
    if (!big) y = 470 + hs;
    hl.slice(0, 3).forEach(function (l, i) { x.fillText(l, 88, y + i * hs * 1.15); });
    y += (Math.min(hl.length, 3) - 1) * hs * 1.15 + 90;
    // rows of squares and lines of text, centred, scaled to fit above the footer
    var cols = Math.max.apply(null, rows.map(function (r) { return r.t ? r.t.length : 0; }).concat([1])), gap = 14;
    var sz = Math.min(120, Math.floor((W - 176 - (cols - 1) * gap) / cols)), TS = rows.some(function (r) { return r.t; }) ? 44 : 56;
    var room = H - 330 - y, need = function () { return rows.reduce(function (a, r) { return a + (r.t ? sz + gap : TS * 1.5); }, 0); };
    while (need() > room && sz > 36) { sz -= 4; gap = Math.max(8, Math.round(sz * .12)); TS = Math.max(30, TS - 1); }
    y += Math.max(0, (room - need()) / 2 - 40);
    rows.forEach(function (r) {
      if (r.s) {
        x.font = '800 ' + TS + 'px ' + F; x.fillStyle = '#F4F6F8'; x.textAlign = 'center';
        wrap(r.s, W - 176).slice(0, 2).forEach(function (l, i) { x.fillText(l, W / 2, y + TS + i * TS * 1.2); if (i) y += TS * 1.2; });
        x.textAlign = 'left'; y += TS * 1.5; return;
      }
      var gw = r.t.length * sz + (r.t.length - 1) * gap, gx = (W - gw) / 2;
      r.t.forEach(function (v, c) {
        var px = gx + c * (sz + gap); rr(px, y, sz, sz, Math.round(sz * .17));
        if (v === 'e') { x.strokeStyle = 'rgba(169,184,204,.35)'; x.lineWidth = 3; x.setLineDash([10, 9]); x.stroke(); x.setLineDash([]); return; }
        x.fillStyle = FILL[v]; x.fill(); if (v === 'n') { x.strokeStyle = '#2C4A75'; x.lineWidth = 2; x.stroke(); }
        var k = sz / 92; x.lineCap = 'round'; x.lineJoin = 'round';
        if (v === 'g') { x.strokeStyle = '#FFFFFF'; x.lineWidth = 9 * k; x.beginPath(); x.moveTo(px + 28 * k, y + 48 * k); x.lineTo(px + 41 * k, y + 61 * k); x.lineTo(px + 66 * k, y + 35 * k); x.stroke(); }
        if (v === 'r') { x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 8 * k; x.beginPath(); x.moveTo(px + 32 * k, y + 32 * k); x.lineTo(px + 60 * k, y + 60 * k); x.moveTo(px + 60 * k, y + 32 * k); x.lineTo(px + 32 * k, y + 60 * k); x.stroke(); }
      });
      y += sz + gap;
    });
    // footer
    var fy = H - 290;
    x.strokeStyle = '#24406A'; x.lineWidth = 2; x.beginPath(); x.moveTo(88, fy); x.lineTo(W - 88, fy); x.stroke();
    x.fillStyle = '#F4F6F8'; x.font = '800 38px ' + F; x.fillText(o.cta, 88, fy + 66, W - 176);
    x.fillStyle = '#F5B800'; x.font = '800 32px ' + F; x.fillText(o.handle, 88, fy + 116);
    x.fillStyle = '#A9B8CC'; x.font = '700 26px ' + F; x.fillText('A new game every day at midnight, Sydney time.', 88, fy + 164);
    cv.toBlob(function (b) {
      var say = function (t) { if (o.note) o.note.textContent = t; };
      if (!b) { say('Could not make the image here.'); return; }
      var file = new File([b], o.file, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(function () {}); return; }
      var plain = function () {
        var ln = document.createElement('a'); ln.href = URL.createObjectURL(b); ln.download = o.file; document.body.append(ln); ln.click(); ln.remove();
        setTimeout(function () { URL.revokeObjectURL(ln.href); }, 4000);
        say('Saved ' + o.file + '. Add it to your story from your photos.');
      };
      if (typeof claude !== 'undefined' && claude.use) claude.use('downloads').then(function (dl) {
        if (!dl) { plain(); return; }
        return dl.save({ filename: o.file, data: b }).then(function () { say('Saved ' + o.file + '. Add it to your story from your photos.'); }, function (e) { say(e && e.code === 'declined' ? 'Not saved.' : 'Could not save here.'); });
      }).catch(plain);
      else plain();
    }, 'image/png');
  }
  var svg = o.mark && o.mark.cloneNode(true);
  if (!svg) { paint(null); return; }
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', '132'); svg.setAttribute('height', '156');
  var img = new Image();
  img.onload = function () { paint(img); };
  img.onerror = function () { paint(null); };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
};

(function () {
  const L = window.LI;
  if (!L || !window.dash) return;
  const { mk, CLUB, moreRows, moreErr, moreSquad27, moreStatMap, moreTag, morePos } = L;
  const SYD = 'Australia/Sydney';
  const START = Date.UTC(2026, 11, 31);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: SYD, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const gameNo = day => Math.round((Date.parse(day + 'T00:00:00Z') - START) / 86400000) + 1;
  const NRL_CLUBS = Object.keys(CLUB).filter(c => c !== 'Chiefs');

  // ---------- shared helpers ----------
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
  function rng(seed) { let a = hash(seed); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const pick = (arr, r) => arr[Math.floor(r() * arr.length)];
  function shuffle(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'`.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
  const fmt = n => Math.round(n).toLocaleString('en-AU');
  const btn = (txt, cls) => { const b = mk('button', cls || 'pk-btn', txt); b.type = 'button'; return b; };

  // saved progress for one daily game: resets each new Sydney day, keeps the stats
  function store(key, blank) {
    let st = {};
    try { st = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (_) { st = {}; }
    st.stats = st.stats || { played: 0, won: 0, streak: 0, best: 0 };
    const S = {
      get st() { return st; },
      save() { try { localStorage.setItem(key, JSON.stringify(st)); } catch (_) { /* storage blocked: this visit only */ } },
      fresh() { const d = today(); if (st.day !== d) { Object.assign(st, JSON.parse(JSON.stringify(blank)), { day: d, done: '' }); S.save(); } return st; },
      finish(won) {
        if (st.counted) return;
        st.counted = true; st.stats.played++;
        if (won) { st.stats.won++; st.stats.streak = st.stats.last === gameNo(st.day) - 1 ? st.stats.streak + 1 : 1; st.stats.best = Math.max(st.stats.best, st.stats.streak); } else st.stats.streak = 0;
        st.stats.last = gameNo(st.day); S.save();
      }
    };
    S.fresh();
    return S;
  }
  // a share row: the native share sheet where there is one, the clipboard otherwise
  // a story picture of any finished daily game, from its share text
  function story(text, headline, note, won) {
    const slug = (String(text).split('\n')[0].replace(/^LeagueInsider\.au\s*/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'daily-game');
    window.insStoryText({ mark: document.querySelector('.nrl-mark svg'), brand: ['League', 'Insider'], tag: 'NRL  ·  DAILY GAME', text, headline, won, cta: 'Can you beat me? Play at leagueinsider.au', handle: '@leagueinsider.au', file: 'leagueinsider-' + slug + '.png', note });
  }
  L.story = story;
  function shareRow(text, headline, won) {
    const row = mk('div', 'gp-share'), b = btn('Share result', 'pk-btn is-main'), note = mk('span', 'gp-copied');
    const sb = btn('Share to story', 'pk-btn'); sb.onclick = () => story(text(), headline, note, won);
    note.setAttribute('aria-live', 'polite');
    b.onclick = () => {
      const t = text();
      if (navigator.share) navigator.share({ text: t }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => { note.textContent = 'Copied. Paste it anywhere.'; }, () => { note.textContent = 'Could not copy here.'; });
    };
    row.append(b, sb, note); return row;
  }
  function result(won, title, line, text) {
    const r = mk('div', 'gp-result ' + (won ? 'is-won' : 'is-lost'));
    r.append(mk('b', null, title), mk('span', null, line));
    if (text) r.append(shareRow(text, title, won));
    return r;
  }
  const statLine = (s, extra) => 'Played ' + s.played + (extra ? ' · ' + extra : ' · Won ' + s.won + ' · Streak ' + s.streak + ' · Best ' + s.best) + '. A new game at midnight, Sydney time.';
  // draws a game into its box once its data is in, then leaves it to run
  function mount(name, ids, build) {
    dash.draw(name, el => {
      if (el._gx) { if (el._gx.redraw) el._gx.redraw(); return; }
      if (ids.some(id => !moreRows(id))) {
        el.replaceChildren(mk('p', 'sub', moreErr(ids) ? 'Could not load the game.' : 'Loading…'));
        return;
      }
      el.replaceChildren();
      el._gx = build(el) || {};
    });
  }
  function head(el, label, status) {
    const h = mk('div', 'cp-head');
    h.append(mk('span', 'cp-no', label), mk('b', null, status));
    el.append(h);
  }
  function datalist(id, names) {
    let dl = document.getElementById(id);
    if (!dl) { dl = document.createElement('datalist'); dl.id = id; document.body.append(dl); }
    dl.replaceChildren(...names.map(n => { const o = document.createElement('option'); o.value = n; return o; }));
    return id;
  }
  // ---------- name dropdown ----------
  // Every game's name box opens a list of every name as soon as it's tapped, narrowing as you type.
  // Picking a name enters it as your guess. It reads the names from the box's datalist.
  let ddN = 0;
  function combo(q) {
    if (q._combo) return; const listId = q.getAttribute('list'); if (!listId) return;
    q._combo = true; q.removeAttribute('list');
    q.setAttribute('role', 'combobox'); q.setAttribute('aria-autocomplete', 'list'); q.setAttribute('aria-expanded', 'false');
    const box = mk('ul', 'gx-dd'); box.id = 'gx-dd-' + (++ddN); box.setAttribute('role', 'listbox'); box.hidden = true;
    q.setAttribute('aria-controls', box.id);
    const lab = q.closest('.gp-in') || q.parentNode; lab.classList.add('has-dd'); lab.append(box);
    let items = [], act = -1;
    const sq = () => { try { return moreSquad27(); } catch (_) { return null; } };
    const open = o => { box.hidden = !o; q.setAttribute('aria-expanded', String(o)); if (!o) { act = -1; q.removeAttribute('aria-activedescendant'); } };
    const mark = () => { [...box.children].forEach((li, i) => li.classList.toggle('is-act', i === act)); const li = box.children[act]; if (li && li.id) { q.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); } };
    const choose = n => { q.value = n; open(false); const go = q.closest('.gp-form') && q.closest('.gp-form').querySelector('button'); if (go) go.click(); };
    const render = () => {
      if (q.disabled) return;
      const dl = document.getElementById(listId), all = dl ? [...dl.options].map(o => o.value) : [];
      const v = norm(q.value), S = sq();
      if (v) {
        const rank = n => { const k = norm(n); return k.startsWith(v) ? 0 : k.split(' ').some(w => w.startsWith(v)) ? 1 : 2; };
        items = all.filter(n => norm(n).includes(v)).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
      } else items = all.slice();
      act = -1;
      box.replaceChildren(...items.map((n, i) => {
        const li = mk('li', 'gx-dd-o'); li.id = box.id + '-' + i; li.setAttribute('role', 'option');
        li.append(mk('b', null, n));
        const r = S && S.get && S.get(n);
        if (r && r.club) { const c = mk('span', 'gx-dd-c', r.club); c.style.setProperty('--c', CLUB[r.club] || '#A9B8CC'); li.append(c); }
        li.addEventListener('pointerdown', e => e.preventDefault());
        li.addEventListener('mousedown', e => e.preventDefault());
        li.addEventListener('click', () => choose(n));
        return li;
      }));
      if (!items.length) box.append(mk('li', 'gx-dd-none', all.length ? 'No names match' : 'Loading names…'));
      open(true);
    };
    const reveal = () => setTimeout(() => { const r = lab.getBoundingClientRect(), need = Math.min(340, innerHeight * 0.52) + 16; if (r.bottom + need > innerHeight) scrollBy({ top: r.top - Math.max(96, innerHeight * 0.3), behavior: 'smooth' }); }, 60);
    q.addEventListener('focus', () => { render(); reveal(); });
    q.addEventListener('click', () => { if (box.hidden) render(); });
    q.addEventListener('input', render);
    q.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== q) open(false); }, 120));
    q.addEventListener('keydown', e => {
      if (box.hidden) { if (e.key === 'ArrowDown') { render(); e.preventDefault(); } return; }
      if (e.key === 'ArrowDown') { act = Math.min(items.length - 1, act + 1); mark(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { act = Math.max(0, act - 1); mark(); e.preventDefault(); }
      else if (e.key === 'Escape') { open(false); e.preventDefault(); }
      else if (e.key === 'Enter') {
        const exact = items.find(n => norm(n) === norm(q.value));
        const n = act >= 0 ? items[act] : exact || (items.length === 1 ? items[0] : null);
        if (n) { q.value = n; open(false); } else open(false);
      }
    }, true);
    if (document.activeElement === q) { render(); reveal(); }
  }
  document.addEventListener('focusin', e => { const q = e.target; if (q && q.matches && q.matches('.gp-form input[list]')) combo(q); });
  document.addEventListener('pointerdown', e => { document.querySelectorAll('.gx-dd:not([hidden])').forEach(b => { const lab = b.parentNode; if (!lab.contains(e.target)) { b.hidden = true; const q = lab.querySelector('input'); if (q) q.setAttribute('aria-expanded', 'false'); } }); });
  L.combo = combo;

  function guessInput(listId, placeholder, onGuess) {
    const wrap = mk('div', 'gp-form'), lab = mk('label', 'gp-in'), q = document.createElement('input');
    q.type = 'search'; q.setAttribute('list', listId); q.placeholder = placeholder; q.autocomplete = 'off'; q.spellcheck = false;
    lab.append(q);
    const go = btn('Guess', 'pk-btn is-main'), err = mk('p', 'gp-err'); err.setAttribute('aria-live', 'polite');
    const fire = () => { const msg = onGuess(q.value.trim()); if (msg) err.textContent = msg; else { err.textContent = ''; q.value = ''; } };
    go.onclick = fire;
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); fire(); } });
    q.addEventListener('input', () => { err.textContent = ''; });
    wrap.append(lab, go);
    return { wrap, err, q, go };
  }

  // player facts used by several games
  let PL = null, PLkey = '';
  function players() {
    const sq = moreSquad27(), cr = moreRows('careers'), cc = moreRows('career_clubs'), ps = moreRows('player_stats');
    if (!sq || !cr || !cc || !ps) return null;
    const key = sq.size + ':' + cr.length + ':' + cc.length + ':' + ps.length;
    if (PL && PLkey === key) return PL;
    const C = new Map(cr.map(r => [r.player, r])), S = moreStatMap();
    const split = r => String(r.clubs || '').split('|').filter(Boolean).map(x => x.slice(0, x.lastIndexOf(':')));
    // Wikipedia histories (50+ games) drive today's puzzles; season-by-season histories (2022-2026 team lists) widen the answers
    const paths = new Map(cc.filter(r => r.src !== 'season').map(r => [r.player, split(r)]));
    const more = new Map(cc.filter(r => r.src === 'season').map(r => [r.player, split(r)]));
    const all = new Map();
    sq.forEach((r, name) => {
      const c = C.get(name), s = S.get(name) || {};
      const clubs = new Set((paths.get(name) || []).filter(x => CLUB[x]));
      if (r.club && CLUB[r.club]) clubs.add(r.club);
      const clubsAll = new Set([...clubs, ...(more.get(name) || []).filter(x => CLUB[x])]);
      const born = String(s.birthplace || '').split(',').pop().trim();
      all.set(name, {
        name, club27: r.club, clubs, clubsAll, hasPath: paths.has(name), hasAny: paths.has(name) || more.has(name),
        games: c ? num(c.nrl_games) : 0, debut: c ? num(c.nrl_debut) : 0,
        pos: morePos(s), elig: String(s.eligibility || ''), gp: num(s.gp),
        t: num(s.t), p: num(s.p), tk: num(s.tk), rm: num(s.arm), lb: num(s.lb),
        born: { QLD: 'Queensland', NSW: 'New South Wales', NZ: 'New Zealand', VIC: 'Victoria', WA: 'Western Australia', ACT: 'the ACT', NT: 'the Northern Territory', SA: 'South Australia', TAS: 'Tasmania' }[born] || born
      });
    });
    PL = all; PLkey = key;
    return PL;
  }
  const PLAYER_IDS = ['squads', 'careers', 'career_clubs', 'player_stats'];

  // =====================================================================
  // 1. Higher or lower
  // =====================================================================
  (function () {
    const S = store('leagueinsider-hilo', { n: 0, last: null, miss: 0 });
    const LIVES = 1; // mistakes allowed before the run ends
    const STATS = [
      ['career NRL games', p => p.games, 'to the end of 2026'],
      ['tries in 2026', p => p.t, ''],
      ['points in 2026', p => p.p, ''],
      ['tackles in 2026', p => p.tk, ''],
      ['run metres in 2026', p => p.rm, ''],
      ['line breaks in 2026', p => p.lb, '']
    ];
    function chain(P) {
      const r = rng('li-hilo-' + S.st.day);
      const pool = [...P.values()].filter(p => p.gp >= 8 && p.games >= 10 && p.pos).sort((a, b) => a.name.localeCompare(b.name));
      const steps = []; let a = pick(pool, r);
      for (let i = 0; i < 40; i++) {
        const s = Math.floor(r() * STATS.length), f = STATS[s][1];
        let b = null;
        for (let k = 0; k < 50 && !b; k++) { const c = pick(pool, r); if (c !== a && f(c) !== f(a) && !steps.some(x => x.b === c)) b = c; }
        steps.push({ a, b, s }); a = b;
      }
      return steps;
    }
    mount('gx-hilo', PLAYER_IDS, el => {
      const draw = () => {
        const st = S.fresh(), P = players(); el.replaceChildren();
        const steps = chain(P), n = st.n, used = st.miss || 0, at = n + used, lives = used < LIVES ? ' · 1 mistake allowed' : ' · no mistakes left';
        head(el, 'Higher or lower #' + gameNo(st.day), st.done ? 'Run over: ' + n + ' right' : (at ? n + ' right so far' : 'Get as many right as you can') + lives);
        // after an answer, keep the pair just answered on screen until Next
        const step = steps[Math.min(st.last && !st.done ? at - 1 : at, steps.length - 1)], [label, f, note] = STATS[step.s];
        const showB = !!st.done || !!st.last;
        const card = (p, val, hide) => {
          const c = mk('div', 'gx-hl-card'); if (CLUB[p.club27]) c.style.setProperty('--team', CLUB[p.club27]);
          c.append(moreTag(p.club27), mk('b', 'gx-hl-name', p.name), mk('span', 'gx-hl-val', hide ? '?' : fmt(val)), mk('span', 'gx-hl-lbl', label + (note ? ' (' + note + ')' : '')));
          return c;
        };
        const pair = mk('div', 'gx-hl');
        pair.append(card(step.a, f(step.a)), mk('span', 'gx-hl-vs', 'v'), card(step.b, f(step.b), !showB));
        el.append(pair);
        if (!st.done && !st.last) {
          el.append(mk('p', 'gx-q', 'Does ' + step.b.name + ' have more or fewer ' + label + '?'));
          const row = mk('div', 'gx-btns'), hi = btn('Higher ▲', 'pk-btn is-main'), lo = btn('Lower ▼', 'pk-btn is-main');
          const answer = up => { const ok = up ? f(step.b) > f(step.a) : f(step.b) < f(step.a); st.last = { ok }; if (ok) st.n++; else if (used < LIVES) st.miss = used + 1; else { st.done = 'lost'; S.finish(st.n >= 5); st.stats.bestRun = Math.max(st.stats.bestRun || 0, st.n); } S.save(); draw(); };
          hi.onclick = () => answer(true); lo.onclick = () => answer(false);
          row.append(hi, lo); el.append(row);
        } else if (st.last && !st.done) {
          el.append(mk('p', st.last.ok ? 'gx-ok' : 'gx-q', (st.last.ok ? '✓ Right. ' : '✗ Wrong. ') + step.b.name + ' had ' + fmt(f(step.b)) + '.' + (st.last.ok ? '' : ' That’s your one mistake, so keep going.')));
          const nx = btn('Next pair ›', 'pk-btn is-main');
          nx.onclick = () => { st.last = null; if (st.n + (st.miss || 0) >= steps.length) { st.done = 'won'; S.finish(true); st.stats.bestRun = Math.max(st.stats.bestRun || 0, st.n); } S.save(); draw(); };
          el.append(nx);
        }
        if (st.done) {
          el.append(result(st.n >= 5, st.done === 'won' ? 'You made it to the end: ' + st.n + ' right!' : 'Run over with ' + st.n + ' right.', statLine(st.stats, 'Best run ' + (st.stats.bestRun || st.n)),
            () => 'LeagueInsider.au Higher or lower #' + gameNo(st.day) + '\n🔥 ' + st.n + ' right\nleagueinsider.au'));
        }
      };
      draw();
      return { redraw: () => { if (S.st.day !== today()) draw(); } };
    });
  })();

  // =====================================================================
  // 2. Name the squad
  // =====================================================================
  (function () {
    const S = store('leagueinsider-squadgame', { found: [], t0: 0 });
    const SECS = 60;
    let timer = null;
    mount('gx-squad', ['squads'], el => {
      const draw = () => {
        const st = S.fresh(), sq = moreSquad27(); el.replaceChildren();
        if (timer) { clearInterval(timer); timer = null; }
        // top-30 contracts only: no development or train-and-trial players
        const top30 = [...sq.entries()].filter(([, r]) => !r.contract_list);
        const clubs = NRL_CLUBS.filter(c => top30.filter(([, r]) => r.club === c).length >= 20).sort();
        const club = clubs[hash('li-squad-' + st.day) % clubs.length];
        const names = top30.filter(([, r]) => r.club === club).map(([n]) => n).sort((a, b) => a.split(' ').pop().localeCompare(b.split(' ').pop()) || a.localeCompare(b));
        if (st.total !== names.length) { st.total = names.length; S.save(); }
        const left = () => Math.max(0, SECS - (Date.now() - st.t0) / 1000);
        if (st.t0 && !st.done && left() <= 0) { st.done = 'time'; S.finish(st.found.length >= names.length / 2); }
        head(el, 'Name the squad #' + gameNo(st.day), st.done ? st.found.length + ' of ' + names.length : st.t0 ? 'Go!' : names.length + ' players to find');
        const top = mk('div', 'gx-sq-top'); top.append(moreTag(club), mk('span', null, 'Name as many of the ' + club + '’ 2027 top-30 squad as you can in ' + SECS + ' seconds.'));
        el.append(top);
        const clock = mk('div', 'gx-sq-clock'), cnt = mk('span'), tm = mk('b');
        clock.append(tm, cnt); el.append(clock);
        const grid = mk('ol', 'gx-sq-grid');
        const slotFor = new Map();
        names.forEach(n => { const li = mk('li', st.found.includes(n) ? 'is-found' : st.done ? 'is-missed' : '', st.found.includes(n) || st.done ? n : '•••'); slotFor.set(n, li); grid.append(li); });
        const paint = () => { cnt.textContent = st.found.length + ' / ' + names.length; tm.textContent = st.done ? 'Time’s up' : st.t0 ? Math.ceil(left()) + 's' : SECS + 's'; };
        paint();
        if (!st.t0) {
          const go = btn('Start the clock', 'pk-btn is-main');
          go.onclick = () => { st.t0 = Date.now(); S.save(); draw(); };
          el.append(go);
        } else if (!st.done) {
          const lab = mk('label', 'gp-in gx-sq-in'), q = document.createElement('input');
          q.type = 'text'; q.placeholder = 'Type a name: first and last, or just the surname'; q.autocomplete = 'off'; q.spellcheck = false;
          lab.append(q); el.append(lab);
          const bySur = new Map(); names.forEach(n => { const k = norm(n.split(' ').pop()); bySur.set(k, bySur.has(k) ? null : n); });
          const byFull = new Map(names.map(n => [norm(n), n]));
          q.addEventListener('input', () => {
            const v = norm(q.value); const hit = byFull.get(v) || (bySur.get(v) || null);
            if (hit && !st.found.includes(hit)) { st.found.push(hit); S.save(); const li = slotFor.get(hit); li.textContent = hit; li.className = 'is-found'; q.value = ''; paint(); if (st.found.length === names.length) { st.done = 'all'; S.finish(true); S.save(); draw(); } }
          });
          setTimeout(() => q.focus(), 50);
          timer = setInterval(() => { if (left() <= 0) { st.done = 'time'; S.finish(st.found.length >= names.length / 2); S.save(); draw(); } else paint(); }, 250);
        }
        el.append(grid);
        if (st.done) el.append(result(st.found.length >= names.length / 2, st.done === 'all' ? 'The whole squad! ' + names.length + ' of ' + names.length + '.' : 'You named ' + st.found.length + ' of ' + names.length + '.', statLine(st.stats, 'Half or better ' + st.stats.won + ' times'),
          () => 'LeagueInsider.au Name the squad #' + gameNo(st.day) + '\n' + club + ': ' + st.found.length + '/' + names.length + ' in ' + SECS + 's\nleagueinsider.au'));
      };
      draw();
      return { redraw: () => { if (S.st.day !== today()) draw(); } };
    });
  })();

  // =====================================================================
  // 3. Who's the coach?
  // =====================================================================
  (function () {
    const S = store('leagueinsider-coachgame', { guesses: [] });
    const MAX = 5;
    mount('gx-coach', ['coaches', 'ladder', 'h2h_history'], el => {
      const coaches = moreRows('coaches').filter(r => r.coach && r.club);
      const names = [...new Set(coaches.map(r => r.coach))].sort();
      const listId = datalist('gx-coach-names', names);
      const draw = () => {
        const st = S.fresh(); el.replaceChildren();
        const a = coaches[hash('li-coach-' + st.day) % coaches.length];
        const lad = moreRows('ladder').find(r => String(r.season) === '2026' && r.team === a.club);
        const from = Math.max(2022, num(a.since));
        let w = 0, l = 0, d = 0;
        moreRows('h2h_history').forEach(g => {
          if (num(g.season) < from || (g.home !== a.club && g.away !== a.club)) return;
          const us = g.home === a.club ? num(g.home_score) : num(g.away_score), them = g.home === a.club ? num(g.away_score) : num(g.home_score);
          if (us > them) w++; else if (us < them) l++; else d++;
        });
        const note = String(a.note || '').split(a.club).join('the club');
        const clues = [
          ['In charge since', num(a.since) >= 2027 ? a.since + ' (his first season)' : a.since + (a.until ? ', signed until ' + a.until : '')],
          ['Club’s 2026 finish', lad ? ordinal(num(lad.pos)) + (lad.finish ? ' · ' + lad.finish : '') : 'No 2026 season: a new club'],
          ['His record there, 2022–26', num(a.since) >= 2027 ? 'No games yet' : w + ' wins, ' + l + ' losses' + (d ? ', ' + d + ' draws' : '') + (num(a.since) < 2022 ? ' (since 2022 only)' : '')],
          ['Did you know?', note || 'Contract ' + (a.until ? 'to the end of ' + a.until : 'length not reported')],
          ['The club', a.club]
        ];
        const n = st.guesses.length, open = st.done ? clues.length : Math.min(clues.length, n + 1);
        head(el, 'Who’s the coach? #' + gameNo(st.day), st.done ? (st.done === 'won' ? 'Got it in ' + n : 'Out of guesses') : 'Guess ' + (n + 1) + ' of ' + MAX);
        const box = mk('div', 'cp-clues');
        clues.forEach(([k, v], i) => {
          const c = mk('div', 'cp-clue' + (i < open ? ' is-open' : ''));
          c.append(mk('span', null, k));
          if (i < open && k === 'The club') { const b = mk('b'); b.append(moreTag(v)); c.append(b); } else c.append(mk('b', null, i < open ? String(v) : 'A wrong guess reveals this'));
          box.append(c);
        });
        el.append(box);
        if (!st.done) {
          const f = guessInput(listId, 'Type a coach’s name', v => {
            const name = names.find(x => norm(x) === norm(v));
            if (!v) return 'Type a coach first.';
            if (!name) return 'Pick a coach from the list.';
            if (st.guesses.includes(name)) return 'You’ve already guessed ' + name + '.';
            st.guesses.push(name);
            if (name === a.coach || st.guesses.length >= MAX) { st.done = name === a.coach ? 'won' : 'lost'; S.finish(st.done === 'won'); }
            S.save(); draw(); return '';
          });
          el.append(f.wrap, f.err);
        }
        if (st.guesses.length) {
          const g = mk('div', 'gx-chips'); st.guesses.forEach(x => g.append(mk('span', x === a.coach ? 'is-ok' : 'is-miss', (x === a.coach ? '✓ ' : '✗ ') + x))); el.append(g);
        }
        if (st.done) el.append(result(st.done === 'won', st.done === 'won' ? 'Yes! It’s ' + a.coach + ', ' + a.club + '.' : 'It was ' + a.coach + ' (' + a.club + ').', statLine(st.stats),
          () => 'LeagueInsider.au Who’s the coach? #' + gameNo(st.day) + ' ' + (st.done === 'won' ? n : 'X') + '/' + MAX + '\n' + st.guesses.map(x => x === a.coach ? '🟩' : '🟥').join('') + '\nleagueinsider.au'));
      };
      draw();
      return { redraw: () => { if (S.st.day !== today()) draw(); } };
    });
  })();
  function ordinal(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }

  // =====================================================================
  // 4. The Grid
  // =====================================================================
  (function () {
    const S = store('leagueinsider-grid', { cells: {}, used: 0, wrong: [] });
    const MAXG = 11; // nine squares, with two mistakes allowed
    const CONDS = [
      { k: 'g100', l: '100+ NRL games', f: p => p.games >= 100 },
      { k: 'g200', l: '200+ NRL games', f: p => p.games >= 200 },
      { k: 'd20', l: 'NRL debut in 2020 or later', f: p => p.debut >= 2020 },
      { k: 'd14', l: 'NRL debut before 2015', f: p => p.debut > 0 && p.debut < 2015 },
      { k: 'qld', l: 'Eligible for Queensland', f: p => /Queensland/.test(p.elig) },
      { k: 'nsw', l: 'Eligible for NSW', f: p => /New South Wales/.test(p.elig) },
      { k: 'nz', l: 'Eligible for New Zealand', f: p => /New Zealand/.test(p.elig) },
      { k: 't10', l: '10+ tries in 2026', f: p => p.t >= 10 },
      { k: 'pF', l: 'Fullback', f: p => p.pos === 'Fullback' }, { k: 'pW', l: 'Winger', f: p => p.pos === 'Winger' },
      { k: 'pC', l: 'Centre', f: p => p.pos === 'Centre' }, { k: 'pH', l: 'Halfback or five-eighth', f: p => p.pos === 'Halfback' || p.pos === 'Five-eighth' },
      { k: 'pK', l: 'Hooker', f: p => p.pos === 'Hooker' }, { k: 'pP', l: 'Prop', f: p => p.pos === 'Prop' }, { k: 'pS', l: 'Second-row or lock', f: p => p.pos === 'Second-row' || p.pos === 'Lock' }
    ];
    const clubCond = c => ({ k: 'c' + c, l: c, club: c, f: p => (p.clubsAll || p.clubs).has(c) });
    function build(pool, day) {
      const r = rng('li-grid-' + day);
      for (let t = 0; t < 800; t++) {
        const clubs = shuffle(NRL_CLUBS.filter(c => c !== 'Bears'), r);
        const rows = clubs.slice(0, 3).map(clubCond);
        const nClub = r() < 0.5 ? 1 : 0;
        const cols = clubs.slice(3, 3 + nClub).map(clubCond).concat(shuffle(CONDS, r).slice(0, 3 - nClub));
        const sets = rows.map(a => cols.map(b => pool.filter(p => a.f(p) && b.f(p)).map(p => p.name)));
        if (sets.every(row => row.every(s => s.length >= 3))) return { rows, cols: shuffle(cols, r), sets: null };
      }
      return null;
    }
    mount('gx-grid', PLAYER_IDS, el => {
      const P = players();
      // the grid is built from well-known players; any 2027 squad player with an NRL game counts as an answer
      const core = [...P.values()].filter(p => p.hasPath && p.games >= 20);
      const pool = [...P.values()].filter(p => p.hasAny && p.games >= 1).sort((a, b) => b.games - a.games);
      const listId = datalist('gx-grid-names', pool.map(p => p.name).sort((a, b) => a.localeCompare(b)));
      let sel = -1;
      const draw = () => {
        const st = S.fresh(); el.replaceChildren();
        const g = build(core, st.day);
        if (!g) { el.append(mk('p', 'sub', 'Today’s grid could not be made. Check back tomorrow.')); return; }
        const ok = (i, p) => g.rows[Math.floor(i / 3)].f(p) && g.cols[i % 3].f(p);
        const filled = Object.keys(st.cells).length;
        if (!st.done && (filled === 9 || st.used >= MAXG)) { st.done = filled === 9 ? 'won' : 'lost'; S.finish(filled >= 5); }
        head(el, 'The Grid #' + gameNo(st.day), st.done ? filled + ' of 9' : (MAXG - st.used) + ' guesses left');
        const tbl = mk('div', 'gx-grid');
        tbl.append(mk('span', 'gx-gc gx-corner'));
        const hd = c => { const h = mk('span', 'gx-gc gx-gh'); if (c.club) h.append(moreTag(c.club)); else h.append(mk('b', null, c.l)); return h; };
        g.cols.forEach(c => tbl.append(hd(c)));
        g.rows.forEach((rw, ri) => {
          tbl.append(hd(rw));
          for (let ci = 0; ci < 3; ci++) {
            const i = ri * 3 + ci, name = st.cells[i], b = btn('', 'gx-gc gx-cell' + (name ? ' is-ok' : '') + (sel === i ? ' is-sel' : ''));
            if (name) b.append(mk('b', null, name));
            else if (st.done) { const ex = pool.find(p => ok(i, p)); b.classList.add('is-miss'); b.append(mk('span', null, ex ? 'e.g. ' + ex.name : '')); }
            else b.append(mk('span', null, '+'));
            b.disabled = !!name || !!st.done;
            b.setAttribute('aria-label', g.rows[ri].l + ' and ' + g.cols[ci].l + (name ? ': ' + name : ''));
            b.onclick = () => { sel = i; draw(); };
            tbl.append(b);
          }
        });
        el.append(tbl);
        if (!st.done) {
          if (sel < 0 || st.cells[sel]) el.append(mk('p', 'sub gx-pick', 'Tap a square to fill it.'));
          else {
            const f = guessInput(listId, 'Player for ' + g.rows[Math.floor(sel / 3)].l + ' × ' + g.cols[sel % 3].l, v => {
              const p = pool.find(x => norm(x.name) === norm(v));
              if (!v) return 'Type a player first.';
              if (!p) return 'Pick a player from the list.';
              if (Object.values(st.cells).includes(p.name)) return p.name + ' is already on your grid.';
              st.used++;
              if (ok(sel, p)) { st.cells[sel] = p.name; sel = -1; } else st.wrong.push(sel);
              S.save(); draw();
              return '';
            });
            el.append(f.wrap, f.err);
            setTimeout(() => f.q.focus(), 30);
          }
        }
        if (st.done) el.append(result(filled >= 5, filled === 9 ? 'Full grid! 9 of 9.' : filled + ' of 9 filled.', statLine(st.stats, '5+ squares ' + st.stats.won + ' times'),
          () => { let t = ''; for (let i = 0; i < 9; i++) { t += st.cells[i] ? '🟩' : '⬜'; if (i % 3 === 2) t += '\n'; } return 'LeagueInsider.au The Grid #' + gameNo(st.day) + ' ' + filled + '/9\n' + t + 'leagueinsider.au'; }));
      };
      draw();
      return { redraw: () => { if (S.st.day !== today()) { sel = -1; draw(); } } };
    });
  })();

  // =====================================================================
  // 5. Guess the score
  // =====================================================================
  (function () {
    const S = store('leagueinsider-scoreg', { g: null });
    mount('gx-score', ['h2h_history'], el => {
      const games = moreRows('h2h_history').filter(g => g.home_score !== '' && g.home_score != null && CLUB[g.home] && CLUB[g.away]);
      const draw = () => {
        const st = S.fresh(); el.replaceChildren();
        const g = games[hash('li-score-' + st.day) % games.length];
        const when = new Intl.DateTimeFormat('en-AU', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(g.date + 'T00:00:00Z'));
        head(el, 'Guess the score #' + gameNo(st.day), st.done ? 'Full time' : 'One guess');
        const card = mk('div', 'gx-sc');
        card.append(mk('span', 'gx-sc-k', g.season + ' · ' + (g.stage || 'Round ' + g.round) + ' · ' + when));
        const row = mk('div', 'gx-sc-row');
        const side = (club, score, inId) => {
          const s = mk('div', 'gx-sc-side'); s.style.setProperty('--team', CLUB[club]); s.append(moreTag(club));
          if (st.done) s.append(mk('b', 'gx-sc-n', score));
          else { const i = document.createElement('input'); i.type = 'number'; i.min = '0'; i.max = '99'; i.inputMode = 'numeric'; i.id = inId; i.className = 'gx-sc-in'; i.setAttribute('aria-label', club + ' score'); s.append(i); }
          return s;
        };
        row.append(side(g.home, g.home_score, 'gx-sc-h'), mk('span', 'gx-hl-vs', 'v'), side(g.away, g.away_score, 'gx-sc-a'));
        card.append(row); el.append(card);
        const H = num(g.home_score), A = num(g.away_score);
        if (!st.done) {
          const go = btn('Lock in my score', 'pk-btn is-main'), err = mk('p', 'gp-err');
          go.onclick = () => {
            const h = document.getElementById('gx-sc-h').value, a = document.getElementById('gx-sc-a').value;
            if (h === '' || a === '') { err.textContent = 'Enter a score for both teams.'; return; }
            st.g = [Math.max(0, Math.round(+h)), Math.max(0, Math.round(+a))]; st.done = 'yes';
            const right = Math.sign(st.g[0] - st.g[1]) === Math.sign(H - A), off0 = Math.abs(st.g[0] - H) + Math.abs(st.g[1] - A);
            st.res = off0 === 0 ? 'Spot on' : (right ? 'Right winner' : 'Wrong winner') + ' · ' + off0 + ' off'; st.won = right;
            S.finish(right); if (st.g[0] === H && st.g[1] === A) st.stats.exact = (st.stats.exact || 0) + 1;
            S.save(); draw();
          };
          el.append(go, err);
        } else {
          const off = Math.abs(st.g[0] - H) + Math.abs(st.g[1] - A), right = Math.sign(st.g[0] - st.g[1]) === Math.sign(H - A);
          const verdict = off === 0 ? '🎯 Spot on!' : right && off <= 8 ? '✅ Great call' : right ? '👍 Right winner' : '❌ Wrong winner';
          el.append(result(right, verdict + ' You said ' + st.g[0] + '–' + st.g[1] + ', it finished ' + H + '–' + A + (off ? ' (' + off + ' points off).' : '.'), statLine(st.stats, 'Right winner ' + st.stats.won + ' · Exact ' + (st.stats.exact || 0)),
            () => 'LeagueInsider.au Guess the score #' + gameNo(st.day) + '\n' + g.home + ' v ' + g.away + ', ' + g.season + '\n' + verdict + (off ? ' · ' + off + ' off' : '') + '\nleagueinsider.au'));
        }
      };
      draw();
      return { redraw: () => { if (S.st.day !== today()) draw(); } };
    });
  })();

  // =====================================================================
  // 6. Mystery venue
  // =====================================================================
  (function () {
    const S = store('leagueinsider-venueg', { guesses: [] });
    const MAX = 6;
    mount('gx-venue', ['results_2027', 'results_2026'], el => {
      const V = new Map();
      moreRows('results_2027').forEach(g => {
        if (!g.venue) return;
        if (!V.has(g.venue)) V.set(g.venue, { name: g.venue, city: g.city || '', n: 0, home: new Map(), crowd: [] });
        const v = V.get(g.venue); v.n++; v.home.set(g.home, (v.home.get(g.home) || 0) + 1);
      });
      moreRows('results_2026').forEach(g => { const v = V.get(g.venue); if (v && num(g.attendance)) v.crowd.push(num(g.attendance)); });
      const venues = [...V.values()].sort((a, b) => a.name.localeCompare(b.name));
      const listId = datalist('gx-venue-names', venues.map(v => v.name));
      const draw = () => {
        const st = S.fresh(); el.replaceChildren();
        const a = venues[hash('li-venue-' + st.day) % venues.length];
        const homes = [...a.home.entries()].sort((x, y) => y[1] - x[1]).map(([c, k]) => c + ' (' + k + ')').join(', ');
        const avg = a.crowd.length ? fmt(a.crowd.reduce((s, x) => s + x, 0) / a.crowd.length) + ' a game across ' + a.crowd.length + ' NRL game' + (a.crowd.length > 1 ? 's' : '') : 'No NRL games there in 2026';
        const clues = [
          ['NRL games there in 2027', String(a.n)],
          ['2026 crowds', avg],
          ['Home teams in 2027', homes],
          ['City', a.city || 'Not listed'],
          ['First letters', a.name.split(/\s+/).map(w => w[0] + '…').join(' ')]
        ];
        const n = st.guesses.length, open = st.done ? clues.length : Math.min(clues.length, n + 1);
        head(el, 'Mystery venue #' + gameNo(st.day), st.done ? (st.done === 'won' ? 'Got it in ' + n : 'Out of guesses') : 'Guess ' + (n + 1) + ' of ' + MAX);
        const box = mk('div', 'cp-clues');
        clues.forEach(([k, v], i) => { const c = mk('div', 'cp-clue' + (i < open ? ' is-open' : '')); c.append(mk('span', null, k), mk('b', null, i < open ? v : 'A wrong guess reveals this')); box.append(c); });
        el.append(box);
        if (!st.done) {
          const f = guessInput(listId, 'Type a ground’s name', v => {
            const ven = venues.find(x => norm(x.name) === norm(v));
            if (!v) return 'Type a ground first.';
            if (!ven) return 'Pick a ground from the list: every 2027 NRL venue is there.';
            if (st.guesses.includes(ven.name)) return 'You’ve already guessed ' + ven.name + '.';
            st.guesses.push(ven.name);
            if (ven.name === a.name || st.guesses.length >= MAX) { st.done = ven.name === a.name ? 'won' : 'lost'; S.finish(st.done === 'won'); }
            S.save(); draw(); return '';
          });
          el.append(f.wrap, f.err);
        }
        if (st.guesses.length) { const g = mk('div', 'gx-chips'); st.guesses.forEach(x => g.append(mk('span', x === a.name ? 'is-ok' : 'is-miss', (x === a.name ? '✓ ' : '✗ ') + x))); el.append(g); }
        if (st.done) el.append(result(st.done === 'won', st.done === 'won' ? 'Yes! It’s ' + a.name + (a.city ? ', ' + a.city : '') + '.' : 'It was ' + a.name + (a.city ? ', ' + a.city : '') + '.', statLine(st.stats),
          () => 'LeagueInsider.au Mystery venue #' + gameNo(st.day) + ' ' + (st.done === 'won' ? n : 'X') + '/' + MAX + '\n' + st.guesses.map(x => x === a.name ? '🟩' : '🟥').join('') + '\nleagueinsider.au'));
      };
      draw();
      return { redraw: () => { if (S.st.day !== today()) draw(); } };
    });
  })();

  // =====================================================================
  // 7. Connections
  // =====================================================================
  (function () {
    const S = store('leagueinsider-conn', { solved: [], mistakes: 0, tries: [] });
    const COLORS = ['#F5B800', '#4ADE80', '#60A5FA', '#C084FC'], EMO = ['🟨', '🟩', '🟦', '🟪'];
    const POS = { Fullback: 'Fullbacks', Winger: 'Wingers', Centre: 'Centres', 'Five-eighth': 'Five-eighths', Halfback: 'Halfbacks', Hooker: 'Hookers', Prop: 'Props', 'Second-row': 'Second-rowers', Lock: 'Locks' };
    function puzzle(P, day) {
      const r = rng('li-conn-' + day);
      const pool = [...P.values()].filter(p => p.games >= 40 && p.pos);
      const debuts = [...new Set(pool.map(p => p.debut).filter(Boolean))], born = [...new Set(pool.map(p => p.born).filter(Boolean))];
      const make = {
        past: () => { const c = pick(NRL_CLUBS, r); return { l: 'Have played for the ' + c, f: p => p.clubs.has(c) && p.club27 !== c, id: 'past' + c }; },
        now: () => { const c = pick(NRL_CLUBS, r); return { l: 'In the ' + c + '’ 2027 squad', f: p => p.club27 === c, id: 'now' + c }; },
        pos: () => { const k = pick(Object.keys(POS), r); return { l: POS[k], f: p => p.pos === k, id: 'pos' + k }; },
        debut: () => { const y = pick(debuts, r); return { l: 'NRL debut in ' + y, f: p => p.debut === y, id: 'deb' + y }; },
        born: () => { const b = pick(born, r); return { l: 'Born in ' + b, f: p => p.born === b, id: 'born' + b }; }
      };
      for (let t = 0; t < 600; t++) {
        const types = shuffle(Object.keys(make), r).slice(0, 4);
        const cats = types.map(k => make[k]());
        if (new Set(cats.map(c => c.id)).size < 4) continue;
        const groups = cats.map(c => shuffle(pool.filter(p => c.f(p) && cats.filter(o => o.f(p)).length === 1), r));
        if (groups.some(g => g.length < 4)) continue;
        return cats.map((c, i) => ({ l: c.l, names: groups[i].slice(0, 4).map(p => p.name) }));
      }
      return null;
    }
    let sel = [], order = null, orderDay = '';
    mount('gx-conn', PLAYER_IDS, el => {
      const draw = (msg) => {
        const st = S.fresh(), G = puzzle(players(), st.day); el.replaceChildren();
        if (!G) { el.append(mk('p', 'sub', 'Today’s puzzle could not be made. Check back tomorrow.')); return; }
        if (orderDay !== st.day || !order) { order = shuffle(G.flatMap(g => g.names), rng('li-conn-o-' + st.day)); orderDay = st.day; sel = []; }
        const groupOf = n => G.findIndex(g => g.names.includes(n));
        head(el, 'Connections #' + gameNo(st.day), st.done ? (st.done === 'won' ? 'Solved' : 'Out of mistakes') : 'Find four groups of four');
        const solvedIdx = st.done === 'lost' ? st.solved.concat([0, 1, 2, 3].filter(i => !st.solved.includes(i))) : st.solved;
        solvedIdx.forEach(i => { const b = mk('div', 'gx-cn-solved'); b.style.background = COLORS[i]; b.append(mk('b', null, G[i].l), mk('span', null, G[i].names.join(', '))); el.append(b); });
        if (!st.done) {
          const board = mk('div', 'gx-cn');
          order.filter(n => !st.solved.includes(groupOf(n))).forEach(n => {
            const b = btn(n, 'gx-cn-t' + (sel.includes(n) ? ' is-sel' : ''));
            b.setAttribute('aria-pressed', String(sel.includes(n)));
            b.onclick = () => { if (sel.includes(n)) sel = sel.filter(x => x !== n); else if (sel.length < 4) sel.push(n); draw(); };
            board.append(b);
          });
          el.append(board);
          const ms = mk('div', 'gx-cn-ms'); ms.append(mk('span', null, 'Mistakes left:'));
          for (let i = 0; i < 4; i++) ms.append(mk('i', i < 4 - st.mistakes ? 'is-on' : ''));
          el.append(ms);
          if (msg) el.append(mk('p', 'gx-ok', msg));
          const row = mk('div', 'gx-btns'), sh = btn('Shuffle'), de = btn('Deselect'), go = btn('Submit', 'pk-btn is-main');
          go.disabled = sel.length !== 4;
          sh.onclick = () => { order = shuffle(order, Math.random); draw(); };
          de.onclick = () => { sel = []; draw(); };
          go.onclick = () => {
            const gs = sel.map(groupOf); st.tries.push(gs);
            const same = gs.every(x => x === gs[0]);
            let note = '';
            if (same) { st.solved.push(gs[0]); if (st.solved.length === 4) { st.done = 'won'; S.finish(true); } }
            else {
              st.mistakes++;
              const most = Math.max(...[0, 1, 2, 3].map(i => gs.filter(x => x === i).length));
              note = most === 3 ? 'One away…' : 'Not quite.';
              if (st.mistakes >= 4) { st.done = 'lost'; S.finish(false); }
            }
            sel = []; S.save(); draw(note);
          };
          row.append(sh, de, go); el.append(row);
        }
        if (st.done) el.append(result(st.done === 'won', st.done === 'won' ? 'Solved with ' + st.mistakes + ' mistake' + (st.mistakes === 1 ? '' : 's') + '.' : 'Out of mistakes. The groups are above.', statLine(st.stats),
          () => 'LeagueInsider.au Connections #' + gameNo(st.day) + '\n' + st.tries.map(t => t.map(i => EMO[i]).join('')).join('\n') + '\nleagueinsider.au'));
      };
      draw();
      return { redraw: () => { if (S.st.day !== today()) draw(); } };
    });
  })();

  // =====================================================================
  // share images for the two pick-'em tools
  // =====================================================================
  function cardImage(title, sub, cols) {
    const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350;
    const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, 1350); g.addColorStop(0, '#10243F'); g.addColorStop(1, '#0A1A2F');
    c.fillStyle = g; c.fillRect(0, 0, 1080, 1350);
    c.fillStyle = '#F5B800'; c.fillRect(0, 0, 1080, 12);
    c.font = '800 64px Inter, Arial, sans-serif'; c.fillStyle = '#F4F6F8'; c.fillText(title, 60, 120);
    c.font = '600 30px Inter, Arial, sans-serif'; c.fillStyle = '#A9B8CC'; c.fillText(sub, 60, 170);
    const w = (1080 - 120 - 30 * (cols.length - 1)) / cols.length;
    cols.forEach((col, k) => {
      const x = 60 + k * (w + 30); let y = 230;
      c.fillStyle = col.color; c.fillRect(x, y, w, 64);
      c.font = '800 34px Inter, Arial, sans-serif'; c.fillStyle = col.ink || '#fff'; c.fillText(col.head, x + 20, y + 44);
      y += 84;
      const rh = Math.min(96, (1210 - y) / col.rows.length), fs = Math.round(Math.min(40, Math.max(26, rh * 0.48)));
      col.rows.forEach(([n, t, dot]) => {
        if (dot) { c.fillStyle = dot; c.beginPath(); c.arc(x + 22, y + rh / 2 - fs * 0.3, 10, 0, Math.PI * 2); c.fill(); }
        c.font = '800 ' + fs + 'px Inter, Arial, sans-serif'; c.fillStyle = '#F5B800'; c.fillText(String(n), x + (dot ? 42 : 12), y + rh / 2 + fs * 0.15);
        c.font = '600 ' + fs + 'px Inter, Arial, sans-serif'; c.fillStyle = t ? '#F4F6F8' : '#5D7290';
        let s = t || '—'; while (c.measureText(s).width > w - 110 && s.length > 4) s = s.slice(0, -2) + '…';
        c.fillText(s, x + (dot ? 42 + fs * 1.6 : 70), y + rh / 2 + fs * 0.15);
        y += rh;
      });
    });
    c.font = '800 34px Inter, Arial, sans-serif'; c.fillStyle = '#F4F6F8'; c.fillText('LeagueInsider', 60, 1300);
    c.fillStyle = '#F5B800'; c.fillText('.au', 60 + c.measureText('LeagueInsider').width, 1300);
    return cv;
  }
  function imageRow(box, cv, file) {
    box.replaceChildren();
    const img = document.createElement('img'); img.src = cv.toDataURL('image/png'); img.alt = 'Share image'; img.className = 'gx-img';
    const row = mk('div', 'gp-share'), note = mk('span', 'gp-copied');
    const sh = btn('Share image', 'pk-btn is-main');
    sh.onclick = () => cv.toBlob(b => {
      const f = new File([b], file, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f] }).catch(() => {});
      else { const a = document.createElement('a'); a.href = img.src; a.download = file; document.body.append(a); a.click(); a.remove(); note.textContent = 'If nothing downloaded, press and hold (or right-click) the image to save it.'; }
    });
    row.append(sh, note); box.append(img, row);
  }

  // =====================================================================
  // 8. Origin picker
  // =====================================================================
  (function () {
    const KEY = 'leagueinsider-originpick';
    let st = {}; try { st = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { st = {}; }
    st.NSW = st.NSW || []; st.QLD = st.QLD || []; st.side = st.side || 'NSW';
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ NSW: st.NSW, QLD: st.QLD, side: st.side })); } catch (_) { /* storage blocked */ } };
    const SLOTS = ['Fullback', 'Winger', 'Centre', 'Centre', 'Winger', 'Five-eighth', 'Halfback', 'Prop', 'Hooker', 'Prop', 'Second-row', 'Second-row', 'Lock', 'Interchange', 'Interchange', 'Interchange', 'Interchange'];
    const ORDER = ['Fullback', 'Winger', 'Centre', 'Five-eighth', 'Halfback', 'Hooker', 'Prop', 'Second-row', 'Lock', ''];
    const STATE = { NSW: { l: 'New South Wales', c: '#3EA1DD', ink: '#06223B' }, QLD: { l: 'Queensland', c: '#8E1C3F', ink: '#fff' } };
    mount('gx-origin', PLAYER_IDS, el => {
      const P = players();
      const elig = s => [...P.values()].filter(p => p.elig.includes(STATE[s].l)).sort((a, b) => a.name.localeCompare(b.name));
      const draw = () => {
        el.replaceChildren();
        const side = st.side, list = elig(side), picks = st[side];
        const tabs = mk('div', 'gx-tabs');
        ['NSW', 'QLD'].forEach(s => { const b = btn((s === 'NSW' ? 'NSW Blues' : 'QLD Maroons') + ' · ' + st[s].filter(Boolean).length + '/17', 'gx-tab' + (s === side ? ' is-on' : '')); b.style.setProperty('--team', STATE[s].c); b.setAttribute('aria-pressed', String(s === side)); b.onclick = () => { st.side = s; save(); draw(); }; tabs.append(b); });
        el.append(tabs);
        el.append(mk('p', 'sub', list.length + ' players in 2027 NRL squads are eligible for ' + STATE[side].l + ', from their player profiles. Pick your 1 to 17.'));
        const grid = mk('ol', 'gx-op');
        SLOTS.forEach((pos, i) => {
          const li = mk('li', 'gx-op-row'), lab = mk('label');
          lab.append(mk('span', 'gx-op-n', String(i + 1)), mk('span', 'gx-op-p', pos));
          const s = document.createElement('select'); s.className = 'dash-select gx-op-sel';
          s.append(new Option('Pick a player', ''));
          const groups = new Map(); list.forEach(p => { const k = ORDER.includes(p.pos) ? p.pos : ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); });
          ORDER.forEach(k => { const ps = groups.get(k); if (!ps) return; const og = document.createElement('optgroup'); og.label = k || 'Other'; ps.forEach(p => { const o = new Option(p.name + (p.club27 ? ' · ' + p.club27 : ''), p.name); o.disabled = picks.includes(p.name) && picks[i] !== p.name; og.append(o); }); s.append(og); });
          s.value = picks[i] || '';
          s.onchange = () => { picks[i] = s.value; save(); draw(); };
          lab.append(s); li.append(lab); grid.append(li);
        });
        el.append(grid);
        const row = mk('div', 'gx-btns'), clr = btn('Clear ' + side), mkimg = btn('Make share image', 'pk-btn is-main'), imgBox = mk('div', 'gx-imgbox');
        clr.onclick = () => { st[side] = []; save(); draw(); };
        mkimg.onclick = () => {
          const cols = ['NSW', 'QLD'].map(s => ({ head: s === 'NSW' ? 'NSW BLUES' : 'QLD MAROONS', color: STATE[s].c, ink: STATE[s].ink, rows: SLOTS.map((_, i) => [i + 1, st[s][i] || '']) }));
          imageRow(imgBox, cardImage('My Origin teams', 'State of Origin 2027 · picked on leagueinsider.au', cols), 'my-origin-teams.png');
        };
        row.append(clr, mkimg); el.append(row, imgBox);
      };
      draw();
      return {};
    });
  })();

  // =====================================================================
  // 9. Ladder predictor
  // =====================================================================
  (function () {
    const KEY = 'leagueinsider-ladderpred';
    let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { saved = null; }
    const save = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (_) { /* storage blocked */ } };
    mount('gx-ladder', ['draw_2027', 'ladder'], el => {
      const draw27 = moreRows('draw_2027');
      const teams = [...new Set(draw27.flatMap(g => [g.home, g.away]))].filter(Boolean);
      const l26 = new Map(moreRows('ladder').filter(r => String(r.season) === '2026').map(r => [r.team, num(r.pos)]));
      const start = Math.min(...draw27.map(g => Date.parse(g.kickoff_utc)).filter(isFinite));
      let order = saved && saved.order && saved.order.length === teams.length && saved.order.every(t => teams.includes(t)) ? saved.order.slice() : teams.slice().sort((a, b) => (l26.get(a) || 99) - (l26.get(b) || 99));
      const live = moreRows('ladder').filter(r => String(r.season) === '2027');
      const actual = new Map(live.map(r => [r.team, num(r.pos)]));
      let dragFrom = -1;
      const draw = () => {
        const locked = Date.now() >= start;
        el.replaceChildren();
        el.append(mk('p', 'sub', locked ? 'Predictions locked when Round 1 kicked off. Your saved ladder is below.' : 'Put the 18 clubs in the order you think they’ll finish the 2027 regular season. Drag them, or use the arrows. Your ladder saves on this device and locks when Round 1 kicks off.'));
        const ol = mk('ol', 'gx-ld');
        let total = 0, exact = 0;
        order.forEach((t, i) => {
          const li = mk('li', 'gx-ld-row'); li.style.setProperty('--team', CLUB[t] || '#5D7290');
          li.draggable = !locked;
          li.append(mk('span', 'gx-ld-n', String(i + 1)), moreTag(t));
          if (actual.size && actual.has(t)) { const a = actual.get(t), d = Math.abs(a - (i + 1)); total += d; if (!d) exact++; li.append(mk('span', 'gx-ld-act' + (d ? '' : ' is-ok'), 'Now ' + ordinal(a) + (d ? ' (' + d + ' off)' : ' ✓'))); }
          else if (l26.has(t)) li.append(mk('span', 'gx-ld-was', '2026: ' + ordinal(l26.get(t))));
          else li.append(mk('span', 'gx-ld-was', 'New club'));
          if (!locked) {
            const up = btn('▲', 'gx-ld-mv'), dn = btn('▼', 'gx-ld-mv');
            up.setAttribute('aria-label', 'Move ' + t + ' up'); dn.setAttribute('aria-label', 'Move ' + t + ' down');
            up.disabled = i === 0; dn.disabled = i === order.length - 1;
            const mv = d => { const j = i + d; [order[i], order[j]] = [order[j], order[i]]; save({ order }); draw(); };
            up.onclick = () => mv(-1); dn.onclick = () => mv(1);
            li.append(up, dn);
            li.addEventListener('dragstart', e => { dragFrom = i; e.dataTransfer.effectAllowed = 'move'; li.classList.add('is-drag'); });
            li.addEventListener('dragover', e => { e.preventDefault(); li.classList.add('is-over'); });
            li.addEventListener('dragleave', () => li.classList.remove('is-over'));
            li.addEventListener('drop', e => { e.preventDefault(); if (dragFrom < 0 || dragFrom === i) return; const [m] = order.splice(dragFrom, 1); order.splice(i, 0, m); dragFrom = -1; save({ order }); draw(); });
            li.addEventListener('dragend', () => { dragFrom = -1; li.classList.remove('is-drag'); });
          }
          ol.append(li);
        });
        el.append(ol);
        if (actual.size) el.append(result(true, 'Your ladder is ' + total + ' places off in total, with ' + exact + ' clubs exactly right.', 'Scored against the live 2027 ladder. Lower is better.'));
        else el.append(mk('p', 'pp-src', 'Your ladder will be scored against the real one once the 2027 season starts.'));
        const row = mk('div', 'gx-btns'), mkimg = btn('Make share image', 'pk-btn is-main'), imgBox = mk('div', 'gx-imgbox');
        if (!locked) { const rs = btn('Reset to 2026 order'); rs.onclick = () => { order = teams.slice().sort((a, b) => (l26.get(a) || 99) - (l26.get(b) || 99)); save({ order }); draw(); }; row.append(rs); }
        mkimg.onclick = () => {
          const rows = order.map((t, i) => [i + 1, t, CLUB[t]]);
          imageRow(imgBox, cardImage('My 2027 ladder', 'NRL 2027 prediction · made on leagueinsider.au', [{ head: 'TOP 9', color: '#F5B800', ink: '#0A1A2F', rows: rows.slice(0, 9) }, { head: '10 TO 18', color: '#24406A', rows: rows.slice(9) }]), 'my-2027-ladder.png');
        };
        row.append(mkimg); el.append(row, imgBox);
      };
      draw();
      return {};
    });
  })();

  // =====================================================================
  // Home: how today's go at each daily game went
  // =====================================================================
  (function () {
    const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
    const guesses = (st, max) => {
      const n = (st.guesses || []).length;
      if (st.done === 'won') return ['won', 'Solved in ' + n + (n === 1 ? ' guess' : ' guesses')];
      if (st.done) return ['lost', 'Out of guesses'];
      return n ? ['go', (max - n) + ' of ' + max + ' guesses left'] : null;
    };
    const GAMES = {
      guess: ['leagueinsider-guess', st => guesses(st, 8)],
      career: ['leagueinsider-career', st => guesses(st, 6)],
      coachgame: ['leagueinsider-coachgame', st => guesses(st, 5)],
      venueg: ['leagueinsider-venueg', st => guesses(st, 6)],
      hilo: ['leagueinsider-hilo', st => st.done ? [st.n >= 5 ? 'won' : 'lost', st.n + ' right'] : st.n || st.miss ? ['go', st.n + ' right so far'] : null],
      squadgame: ['leagueinsider-squadgame', st => { const f = (st.found || []).length, t = st.total ? '/' + st.total : ''; return st.done ? [st.total && f >= st.total / 2 ? 'won' : 'lost', 'Named ' + f + t] : st.t0 ? ['go', f + t + ' named'] : null; }],
      grid: ['leagueinsider-grid', st => { const f = Object.keys(st.cells || {}).length; return st.done ? [f >= 5 ? 'won' : 'lost', f + ' of 9 filled'] : st.used ? ['go', f + ' of 9 · ' + (11 - st.used) + ' guesses left'] : null; }],
      scoreg: ['leagueinsider-scoreg', st => st.done ? [st.won === false ? 'lost' : 'won', st.res || 'Score locked in'] : null],
      conn: ['leagueinsider-conn', st => { const k = (st.solved || []).length; return st.done === 'won' ? ['won', 'Solved · ' + st.mistakes + ' mistake' + (st.mistakes === 1 ? '' : 's')] : st.done ? ['lost', k + ' of 4 groups found'] : (k || st.mistakes) ? ['go', k + ' of 4 groups · ' + (4 - st.mistakes) + ' mistakes left'] : null; }]
    };
    function paint() {
      const day = today();
      let played = 0, total = 0;
      Object.keys(GAMES).forEach(id => {
        const card = document.querySelector('.hm-g[data-g="' + id + '"]');
        if (!card) return;
        total++;
        const [key, f] = GAMES[id], st = read(key);
        const r = st && st.day === day ? f(st) : null;
        const state = r ? r[0] : 'new';
        if (r && r[0] !== 'go') played++;
        card.dataset.state = state;
        card.querySelector('[data-g-st]').textContent = r ? r[1] : 'Not played yet';
        card.querySelector('[data-g-play]').textContent = state === 'won' ? 'Done ✓' : state === 'lost' ? 'Done' : state === 'go' ? 'Continue' : 'Play';
        card.setAttribute('aria-label', card.querySelector('b').textContent + ': ' + (r ? r[1] : 'not played yet'));
      });
      const sum = document.getElementById('hm-games-sum');
      if (sum && total) sum.textContent = played === total ? 'All ' + total + ' done today. New games at midnight.' : played + ' of ' + total + ' done today';
    }
    paint();
    // refresh when coming back to Home, when another tab plays, and at midnight
    document.addEventListener('click', e => { if (e.target.closest('.nrl-nav, .nrl-back, .nrl-mlink, .hm-g')) setTimeout(paint, 60); });
    window.addEventListener('storage', paint);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) paint(); });
    setInterval(() => { const h = document.getElementById('home'); if (h && !h.hidden) paint(); }, 5000);
  })();
})();

})();
