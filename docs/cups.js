(function () {
// NSW Cup, Queensland Cup (Hostplus Cup) and Super League: a competition switch on the Ladder and Draw pages.
// Picking NSW Cup or Queensland Cup swaps the NRL draw or ladder for that competition's.
// Data: nswcup_2027 and qcup_2027 (round, date, time, home, away, venue, bye, home_score, away_score).
(function () {
  const COMPS = {
    nrl: { label: 'NRL' },
    nsw: { label: 'NSW Cup', full: 'The Knock-On Effect NSW Cup', src: 'nswcup_2027', link: 'https://www.nswrl.com.au/draw/', finals: 'The top eight make the finals.', times: 'Kick-off times are Sydney time.' },
    qld: { label: 'Queensland Cup', chip: 'Q Cup', full: 'Hostplus Cup (Queensland Cup)', src: 'qcup_2027', link: 'https://www.qrl.com.au/draw/', finals: 'The top eight make the finals.', times: 'Kick-off times are local times at each ground.' },
    sl: { label: 'Super League', full: 'Betfred Super League', src: 'superleague_2027', link: 'https://www.superleague.co.uk/match-centre', finals: '', times: 'Kick-off times are converted to Sydney time; some later games have no time yet.', noByePts: true },
  };
  const SRC = 'nswcup_2027 qcup_2027 superleague_2027';
  // colours for clubs that aren't NRL clubs (NRL clubs in the NSW Cup use their NRL colour)
  const COL = {
    'Newtown Jets': '#2B6CC4', 'North Sydney Bears': '#D71920', 'Western Suburbs Magpies': '#C9CED6',
    'Tweed Seagulls': '#2A7DE1', 'Western Clydesdales': '#2E9D57', 'Northern Pride': '#E87722', 'Sunshine Coast Falcons': '#F2C230',
    'Brisbane Tigers': '#7B4BB7', 'PNG Hunters': '#E31B23', 'CQ Capras': '#0B6BCB', 'Wynnum Manly Seagulls': '#6CC4EE',
    'Ipswich Jets': '#F26B21', 'Townsville Blackhawks': '#9AA3AE', 'Redcliffe Dolphins': '#E2231A', 'Norths Devils': '#B3122E',
    'Souths Logan Magpies': '#D9DDE3', 'Mackay Cutters': '#A3264B', 'Burleigh Bears': '#E64B3C',
    'Bradford Bulls': '#C8102E', 'Castleford Tigers': '#F7A800', 'Catalans Dragons': '#E4002B', 'Huddersfield Giants': '#8C1D40', 'Hull FC': '#E5E7EB', 'Hull KR': '#D2232A', 'Leeds Rhinos': '#F5B800',
    'Leigh Leopards': '#1D9A4E', 'London Broncos': '#1C3F94', 'St Helens': '#E31837', 'Toulouse Olympique': '#7B2D8E', 'Wakefield Trinity': '#2554A6', 'Warrington Wolves': '#2B5DAE', 'Wigan Warriors': '#C8102E', 'York Knights': '#F2C300',
    Broncos: '#8A1538', Raiders: '#8DC63F', Bulldogs: '#1D6FD1', Sharks: '#00A9D8', Dolphins: '#E3262E', Titans: '#2BA8E0', 'Sea Eagles': '#8E1F4F',
    Storm: '#7B3FB5', Knights: '#1F5FB8', Cowboys: '#F2C230', Eels: '#FFD200', Panthers: '#E3197E', Rabbitohs: '#00A651', Dragons: '#E2231A',
    Roosters: '#D71920', Warriors: '#9BA3AD', 'Wests Tigers': '#F57921'
  };
  const colour = t => COL[t] || 'var(--nrl-muted)';
  const KEY = 'leagueinsider-comp';
  let comp = 'nrl';
  try { const v = localStorage.getItem(KEY); if (COMPS[v]) comp = v; } catch (_) {}
  const state = { nsw: { round: null, team: '' }, qld: { round: null, team: '' }, sl: { round: null, team: '' } };
  window.nrlComp = () => comp;

  const mk2 = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const dot = t => { const i = mk2('i', 'nrl-cdot'); i.style.background = colour(t); return i; };
  function rows(c) {
    const d = dash.data(COMPS[c].src);
    if (!d || d.status !== 'ok' || !d.data.length) return null;
    return d.data.map(r => ({ ...r, round: +r.round, bye: r.bye === 'yes', hs: r.home_score === '' || r.home_score == null ? null : +r.home_score, as: r.away_score === '' || r.away_score == null ? null : +r.away_score }));
  }
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtDate = s => { if (!s) return 'Date to be confirmed'; const [y, m, d] = s.split('-').map(Number); const dt = new Date(Date.UTC(y, m - 1, d)); return DAYS[dt.getUTCDay()] + ' ' + d + ' ' + MON[m - 1]; };
  const fmtTime = s => { if (!s) return 'time TBC'; let [h, m] = s.split(':').map(Number); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return h + ':' + String(m).padStart(2, '0') + ' ' + ap; };
  const today = () => { const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); return p; };
  const teams = all => [...new Set(all.flatMap(g => g.bye ? [g.home] : [g.home, g.away]))].sort();
  function curRound(c, all) {
    const S = state[c];
    if (S.round != null) return S.round;
    const t = today(), up = all.filter(g => !g.bye && g.date && g.date >= t && g.hs == null);
    return up.length ? Math.min(...up.map(g => g.round)) : Math.max(...all.map(g => g.round));
  }
  const maxRound = all => Math.max(...all.map(g => g.round));

  function redrawAll() {
    ['comp-draw', 'comp-ladder', 'draw-cd', 'cupd-title', 'cupd-sub', 'cupd-round', 'cupd-team', 'cupd-heading', 'cupd-byes', 'cupd-games', 'cupl-title', 'cupl-sub', 'cupl-rows', 'cupl-key'].forEach(n => dash.draw(n));
    const b = (id, dis) => document.querySelectorAll('#' + id).forEach(x => { x.disabled = dis; });
    if (comp !== 'nrl') { const all = rows(comp); if (all) { const r = curRound(comp, all), team = state[comp].team; b('cupd-prev', !!team || r <= 1); b('cupd-next', !!team || r >= maxRound(all)); } }
  }
  function setComp(c) {
    if (!COMPS[c] || c === comp) return;
    comp = c; try { localStorage.setItem(KEY, c); } catch (_) {}
    redrawAll();
  }

  // the switch: NRL · NSW Cup · Queensland Cup
  function chips(box) {
    box.replaceChildren();
    box.dataset.comp = comp;
    Object.entries(COMPS).forEach(([k, v]) => {
      const b = mk2('button', 'nrl-comp-chip', v.chip || v.label); if (v.chip) b.title = v.label; b.type = 'button';
      b.setAttribute('aria-pressed', String(k === comp));
      b.onclick = () => setComp(k);
      box.append(b);
    });
  }
  dash.draw('comp-draw', chips);
  dash.draw('comp-ladder', chips);

  // ---------- Draw page ----------
  const isCup = () => comp !== 'nrl';
  dash.draw('cupd-title', e => { e.textContent = isCup() ? COMPS[comp].label + ' 2027 draw' : ''; });
  dash.draw('cupd-sub', e => {
    if (!isCup()) { e.textContent = ''; return; }
    const all = rows(comp); const st = dash.data(COMPS[comp].src).status;
    if (!all) { e.textContent = st === 'error' ? 'Could not load the draw.' : 'Loading the draw…'; return; }
    const g = all.filter(x => !x.bye).length;
    e.textContent = `${COMPS[comp].full}: ${g} games over ${maxRound(all)} rounds and ${teams(all).length} clubs. ${COMPS[comp].times} Pick a round, or a club to see its whole season.`;
  });
  dash.draw('cupd-round', sel => {
    sel.replaceChildren(); if (!isCup()) return;
    const all = rows(comp); if (!all) return;
    const n = maxRound(all), r = curRound(comp, all);
    for (let i = 1; i <= n; i++) { const o = mk2('option', null, 'Round ' + i); o.value = String(i); sel.append(o); }
    sel.value = String(r); sel.disabled = !!state[comp].team;
    sel.onchange = () => {
      const was = curRound(comp, all), to = +sel.value; if (to === was) return;
      const change = () => { state[comp].round = to; redrawAll(); };
      window.nrlSlide ? window.nrlSlide(document.querySelector('#cup-draw .cup-list'), to > was ? 1 : -1, change) : change();
    };
  });
  dash.draw('cupd-team', sel => {
    sel.replaceChildren(); if (!isCup()) return;
    const all = rows(comp); if (!all) return;
    const o0 = mk2('option', null, 'All clubs'); o0.value = ''; sel.append(o0);
    teams(all).forEach(t => { const o = mk2('option', null, t); o.value = t; sel.append(o); });
    sel.value = state[comp].team;
    sel.onchange = () => { state[comp].team = sel.value; redrawAll(); };
  });
  dash.draw('cupd-heading', e => {
    if (!isCup()) { e.textContent = ''; return; }
    const all = rows(comp); if (!all) { e.textContent = '—'; return; }
    const team = state[comp].team;
    e.textContent = team ? team + ': every game' : 'Round ' + curRound(comp, all);
  });
  dash.draw('cupd-byes', e => {
    if (!isCup()) { e.textContent = ''; return; }
    const all = rows(comp); if (!all || state[comp].team) { e.textContent = ''; return; }
    const r = curRound(comp, all), b = all.filter(g => g.round === r && g.bye).map(g => g.home);
    e.textContent = b.length ? 'Bye: ' + b.join(', ') : '';
  });
  function gameItem(g, showRound) {
    const li = mk2('li', 'cup-game');
    if (g.bye) {
      li.classList.add('is-bye');
      const top = mk2('div', 'cup-when', 'Round ' + g.round); li.append(top);
      const t = mk2('div', 'cup-teams'); const s = mk2('span', 'cup-team'); s.append(dot(g.home), mk2('b', null, g.home)); t.append(s, mk2('span', 'cup-v', 'has the bye')); li.append(t);
      return li;
    }
    const when = (showRound ? 'Round ' + g.round + ' · ' : '') + fmtDate(g.date) + (g.date ? ' · ' + fmtTime(g.time) : '');
    li.append(mk2('div', 'cup-when', when));
    const t = mk2('div', 'cup-teams');
    const side = (name, sc, win) => { const s = mk2('span', 'cup-team' + (win ? ' is-win' : '')); s.append(dot(name), mk2('b', null, name)); if (sc != null) s.append(mk2('span', 'cup-sc', String(sc))); return s; };
    const done = g.hs != null && g.as != null;
    t.append(side(g.home, done ? g.hs : null, done && g.hs > g.as), mk2('span', 'cup-v', 'v'), side(g.away, done ? g.as : null, done && g.as > g.hs));
    li.append(t);
    li.append(mk2('div', 'cup-venue', g.venue || 'Venue to be confirmed'));
    const hb = h2hBlock(g); if (hb) li.append(hb);
    return li;
  }
  // ----- head to head and recent form: results since 2024 (cup_history) plus this year's results -----
  function played(c) {
    const H = dash.data('cup_history'), out = [];
    if (H && H.status === 'ok') H.data.forEach(r => { if (r.comp === c && r.home_score !== '' && r.away_score !== '') out.push({ season: +r.season, stage: r.stage, date: r.date, home: r.home, away: r.away, hs: +r.home_score, as: +r.away_score }); });
    (rows(c) || []).forEach(g => { if (!g.bye && g.hs != null && g.as != null) out.push({ season: 2027, stage: 'Round ' + g.round, date: g.date || '', home: g.home, away: g.away, hs: g.hs, as: g.as }); });
    return out.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  }
  const shortStage = s => /^Round /.test(s) ? 'Rd ' + s.slice(6) : s === 'Grand final' ? 'GF' : s;
  function h2hBlock(g) {
    const H = dash.data('cup_history'); if (!H || H.status !== 'ok' || !g.date) return null;
    const all = played(comp).filter(r => r.date < g.date);
    const met = all.filter(r => (r.home === g.home && r.away === g.away) || (r.home === g.away && r.away === g.home)).slice(-5).reverse();
    const det = mk2('details', 's26-h2h'); det.dataset.source = 'cup_history';
    const sum = mk2('summary'); sum.append(mk2('b', null, 'Head to head & form'));
    const verdict = mk2('span', 's26-h2h-verdict');
    if (!met.length) verdict.textContent = 'No meetings since 2024';
    else {
      const w = t => met.filter(r => (r.home === t && r.hs > r.as) || (r.away === t && r.as > r.hs)).length;
      verdict.append(mk2('b', null, String(w(g.home))), '–', mk2('b', null, String(w(g.away))), ' in last ' + met.length);
    }
    sum.append(verdict); det.append(sum);
    const body = mk2('div', 's26-h2h-body');
    if (met.length) {
      const ol = mk2('ol', 's26-h2h-list');
      met.forEach(r => {
        const li = mk2('li');
        li.append(mk2('span', 's26-h2h-when', r.season + ' ' + shortStage(r.stage)));
        const res = mk2('span', 's26-h2h-res');
        res.append(mk2('span', r.hs > r.as ? 'is-win' : '', r.home), ' ', mk2('b', null, String(r.hs)), '–', mk2('b', null, String(r.as)), ' ', mk2('span', r.as > r.hs ? 'is-win' : '', r.away));
        li.append(res); ol.append(li);
      });
      body.append(ol);
    }
    [g.home, g.away].forEach(t => {
      const last = all.filter(r => r.home === t || r.away === t).slice(-5);
      const row = mk2('div', 's26-form');
      const name = mk2('span', 's26-form-team'); name.append(dot(t), mk2('span', null, t)); row.append(name);
      if (!last.length) { row.append(mk2('span', 's26-form-line', 'No games since 2024')); body.append(row); return; }
      const form = last.map(r => { const f = r.home === t ? r.hs : r.as, a = r.home === t ? r.as : r.hs; return f > a ? 'W' : f < a ? 'L' : 'D'; });
      const pills = mk2('span', 's26-form-pills'); pills.setAttribute('aria-label', 'Last ' + form.length + ', oldest first: ' + form.join(' '));
      form.forEach(c => pills.append(mk2('i', 's26-pill is-' + c.toLowerCase(), c)));
      row.append(pills); body.append(row);
    });
    const kk = mk2('p', 's26-key', 'Rd round · GF grand final · W win, L loss, D draw · last 5 results, oldest first'); body.append(kk);
    det.append(body);
    return det;
  }
  dash.draw('cupd-games', ul => {
    ul.replaceChildren(); if (!isCup()) return;
    const all = rows(comp);
    if (!all) { ul.append(mk2('li', 's26-empty', dash.data(COMPS[comp].src).status === 'error' ? 'Could not load the draw.' : '—')); return; }
    const team = state[comp].team;
    const list = team ? all.filter(g => g.home === team || g.away === team) : all.filter(g => g.round === curRound(comp, all) && !g.bye);
    list.sort((a, b) => a.round - b.round || (a.date || '9').localeCompare(b.date || '9') || (a.time || '').localeCompare(b.time || ''));
    list.forEach(g => ul.append(gameItem(g, !!team)));
  });
  // round arrows slide the games (and the list can be swiped, see nrlSwipe in app.js)
  const stepRound = (dir, from) => {
    if (!isCup()) return; const all = rows(comp); if (!all || state[comp].team) return;
    const r = curRound(comp, all), to = Math.min(maxRound(all), Math.max(1, r + dir)); if (to === r) return;
    const change = () => { state[comp].round = to; redrawAll(); };
    window.nrlSlide ? window.nrlSlide(document.querySelector('#cup-draw .cup-list'), dir, change, from) : change();
  };
  document.querySelectorAll('#cupd-prev').forEach(b => b.addEventListener('click', () => stepRound(-1)));
  document.querySelectorAll('#cupd-next').forEach(b => b.addEventListener('click', () => stepRound(1)));
  const canStep = dir => { const b = document.getElementById(dir > 0 ? 'cupd-next' : 'cupd-prev'); return !!b && !b.disabled; };
  const arm = () => { if (window.nrlSwipe) window.nrlSwipe(document.querySelector('#cup-draw .cup-list'), canStep, stepRound); };
  arm(); dash.onData(() => { arm(); redrawAll(); });

  // ---------- Ladder page ----------
  function ladder(all) {
    const T = {}; teams(all).forEach(t => { T[t] = { club: t, p: 0, w: 0, d: 0, l: 0, b: 0, pf: 0, pa: 0 }; });
    const roundDone = {};
    all.forEach(g => { if (!g.bye) { roundDone[g.round] = (roundDone[g.round] ?? true) && g.hs != null && g.as != null; } });
    all.forEach(g => {
      if (g.bye) { if (roundDone[g.round]) T[g.home].b++; return; }
      if (g.hs == null || g.as == null) return;
      const h = T[g.home], a = T[g.away]; h.p++; a.p++; h.pf += g.hs; h.pa += g.as; a.pf += g.as; a.pa += g.hs;
      if (g.hs > g.as) { h.w++; a.l++; } else if (g.hs < g.as) { a.w++; h.l++; } else { h.d++; a.d++; }
    });
    const byePts = COMPS[comp].noByePts ? 0 : 2;
    return Object.values(T).map(t => ({ ...t, diff: t.pf - t.pa, pts: 2 * t.w + t.d + byePts * t.b }))
      .sort((x, y) => y.pts - x.pts || y.diff - x.diff || y.pf - x.pf || x.club.localeCompare(y.club));
  }
  const pointsRule = () => COMPS[comp].noByePts ? 'Two points for a win and one for a draw; byes earn no points.' : 'Two points for a win, one for a draw and two for a bye.';
  dash.draw('cupl-title', e => { e.textContent = isCup() ? COMPS[comp].label + ' 2027 ladder' : ''; });
  dash.draw('cupl-sub', e => {
    if (!isCup()) { e.textContent = ''; return; }
    const all = rows(comp); if (!all) { e.textContent = dash.data(COMPS[comp].src).status === 'error' ? 'Could not load the ladder.' : 'Loading…'; return; }
    const played = all.filter(g => !g.bye && g.hs != null).length;
    const first = all.filter(g => !g.bye && g.date).map(g => g.date).sort()[0];
    e.textContent = played ? `${COMPS[comp].full}, after ${played} games. ${pointsRule()}`
      : `${COMPS[comp].full}. No games played yet: the season starts on ${fmtDate(first)}. Clubs are listed A to Z until then. ${pointsRule()}`;
  });
  dash.draw('cupl-rows', tb => {
    tb.replaceChildren(); if (!isCup()) return;
    const all = rows(comp); if (!all) return;
    ladder(all).forEach((t, i) => {
      const tr = tb.insertRow(); if (i < (COMPS[comp].noByePts ? 0 : 8)) tr.classList.add('is-top8');
      const cells = [[i + 1, 'c'], [t.club, ''], [t.p, 'n'], [t.w, 'n'], [t.d, 'n hide-sm'], [t.l, 'n'], [t.b, 'n hide-sm'], [t.pf, 'n hide-sm'], [t.pa, 'n hide-sm'], [(t.diff > 0 ? '+' : '') + t.diff, 'n'], [t.pts, 'n pts']];
      cells.forEach(([v, c], k) => { const td = tr.insertCell(); td.className = c; if (k === 1) { td.append(dot(t.club), mk2('span', null, v)); } else td.textContent = v; });
    });
  });
  dash.draw('cupl-key', e => { e.textContent = isCup() ? (COMPS[comp].finals ? COMPS[comp].finals + ' ' : '') + 'The ladder updates as results are added.' : ''; });
})();

})();
