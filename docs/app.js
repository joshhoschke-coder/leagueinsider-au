(function () {
// ---------- shared helpers ----------
const SYD = 'Australia/Sydney';
const fmtDay = new Intl.DateTimeFormat('en-AU', { timeZone: SYD, weekday: 'short', day: 'numeric', month: 'short' });
const fmtTime = new Intl.DateTimeFormat('en-AU', { timeZone: SYD, hour: 'numeric', minute: '2-digit', hour12: true });
const CLUB = { Broncos: '#8A1538', Raiders: '#8DC63F', Bulldogs: '#1D6FD1', Sharks: '#00A9D8', Dolphins: '#E3262E', Titans: '#2BA8E0', 'Sea Eagles': '#8E1F4F', Storm: '#7B3FB5', Knights: '#1F5FB8', Cowboys: '#F2C230', Eels: '#FFD200', Panthers: '#E3197E', Rabbitohs: '#00A651', Dragons: '#E2231A', Roosters: '#D71920', Warriors: '#9BA3AD', 'Wests Tigers': '#F57921', Bears: '#FF1E1E', Chiefs: '#CF2E2E' };
window.NRL_CLUB = CLUB; // one set of club colours for every tab
function text(el, v) { el.textContent = (v == null || v === '') ? '—' : String(v); }
function signed(n) { n = +n; return (n > 0 ? '+' : '') + n; }
function mk(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
// a player's name as a button that opens his bio pop-up; wrap: the element to put it in (keeps that element's styling)
function pname(name, club, wrap, cls) {
  if (!name) return wrap ? mk(wrap, cls, '') : document.createTextNode('');
  const b = mk('button', 'nrl-pname', name); b.type = 'button';
  b.dataset.player = name; if (club) b.dataset.club = club;
  b.setAttribute('aria-haspopup', 'dialog'); b.title = 'Bio and 2026 stats';
  if (!wrap) return b;
  const w = mk(wrap, cls); w.append(b); return w;
}
window.nrlPName = pname;
function clubDot(c) { const i = mk('i', 'nrl-cdot'); i.style.background = CLUB[c] || 'var(--nrl-muted)'; return i; }
function dotCell(td, c) { if (td && CLUB[c]) td.prepend(clubDot(c)); }
window.nrlUI = window.nrlUI || { league: 'nrl', section: 'home' };

// ---------- draws (NRL full draw, NRLW announced fixtures) ----------
dash.calc('draw_summary', {
  title: '2027 draw summary',
  description: 'Number of rounds, games and clubs in the 2027 NRL draw.',
  inputs: ['draw_2027'],
  fn: (draw) => [{
    rounds: new Set(draw.map(r => r.round)).size,
    games: draw.length,
    teams: new Set(draw.flatMap(r => [r.home, r.away])).size
  }]
});

function drawRows(id) {
  const d = dash.data(id);
  if (d.status !== 'ok' || !d.data.length) return null;
  return d.data.map(r => ({ ...r, round: +r.round, t: r.kickoff_utc ? Date.parse(r.kickoff_utc) : NaN, tbc: r.time_tbc === 'yes' }));
}
function nextGames(id, team) {
  let all = drawRows(id);
  if (all && team) all = all.filter(g => g.home === team || g.away === team);
  if (!all) return null;
  const now = Date.now();
  const up = all.filter(g => !isNaN(g.t) && g.t > now).sort((a, b) => a.t - b.t);
  if (!up.length) return null;
  return { target: up[0].t, games: up.filter(g => g.t === up[0].t) };
}
// byTeam: count down to the next game of the club picked under My team (any game until one is picked)
function countdown(p, id, byTeam, pick) {
  const nx = pick || (() => nextGames(id, byTeam ? favTeam() : ''));
  const units = { d: [86400000, Infinity], h: [3600000, 24], m: [60000, 60], s: [1000, 60] };
  Object.entries(units).forEach(([u, [size, mod]]) => {
    dash.draw(p + 'cd-' + u, {
      mount: (el) => {
        const tick = () => {
          const n = nx();
          if (!n) { el.textContent = '—'; return; }
          let v = Math.floor(Math.max(0, n.target - Date.now()) / size);
          if (mod !== Infinity) v = v % mod;
          el.textContent = mod === Infinity ? String(v) : String(v).padStart(2, '0');
        };
        tick();
        return { tick, timer: setInterval(tick, 1000) };
      },
      update: (el, made) => made.tick(),
      unmount: (el, made) => clearInterval(made.timer)
    });
  });
  dash.draw(p + 'next-match', el => { const n = nx(); el.textContent = n ? n.games.map(g => g.home + ' v ' + g.away).join(' & ') : '—'; });
  dash.draw(p + 'next-round', el => { const n = nx(); const t = byTeam ? favTeam() : '';
    if (n && n.label) { el.textContent = n.label; return; }
    el.textContent = !n ? (t ? 'No ' + t + ' games left' : '—') : t ? t + ' play next · Round ' + n.games[0].round : 'Round ' + n.games[0].round + ' kicks off'; });
  dash.draw(p + 'next-when', el => {
    const n = nx();
    if (!n) { el.textContent = '—'; return; }
    const g = n.games[0], day = fmtDay.format(new Date(g.t));
    el.textContent = g.tbc ? day + ', time TBC' : day + ', ' + fmtTime.format(new Date(g.t));
  });
  dash.draw(p + 'next-venue', el => { const n = nx(); el.textContent = n ? n.games[0].venue : '—'; });
}
countdown('h-', 'draw_2027', true);

// NSW Cup and Queensland Cup games on the same days as the next NRL round (Upcoming week layout), all in Sydney time
function sydLocalToUtc(date, time) { // a Sydney wall-clock time → epoch ms (AEDT or AEST, whichever matches)
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: SYD, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  for (const off of [11, 10]) { const t = Date.parse(date + 'T' + time + ':00+' + off + ':00'); if (f.format(new Date(t)) === time) return t; }
  return Date.parse(date + 'T' + time + ':00+10:00');
}
const CUP_NSW_TIME_VENUES = ['Preston Building Sports Complex']; // Tweed Seagulls' home ground is in NSW
const CUP_SHORT = { 'Bradford Bulls': 'Bradford', 'Castleford Tigers': 'Castleford', 'Catalans Dragons': 'Catalans', 'Huddersfield Giants': 'Huddersfield', 'Leeds Rhinos': 'Leeds', 'Leigh Leopards': 'Leigh', 'London Broncos': 'London', 'Toulouse Olympique': 'Toulouse', 'Wakefield Trinity': 'Wakefield', 'Warrington Wolves': 'Warrington', 'Wigan Warriors': 'Wigan', 'York Knights': 'York', 'Newtown Jets': 'Newtown', 'North Sydney Bears': 'North Sydney', 'Western Suburbs Magpies': 'Wests Magpies', 'Tweed Seagulls': 'Tweed', 'Western Clydesdales': 'Clydesdales', 'Northern Pride': 'Pride', 'Sunshine Coast Falcons': 'Falcons', 'Brisbane Tigers': 'Tigers', 'PNG Hunters': 'PNG Hunters', 'CQ Capras': 'Capras', 'Wynnum Manly Seagulls': 'Wynnum Manly', 'Ipswich Jets': 'Ipswich', 'Townsville Blackhawks': 'Blackhawks', 'Redcliffe Dolphins': 'Redcliffe', 'Norths Devils': 'Norths Devils', 'Souths Logan Magpies': 'Souths Logan', 'Mackay Cutters': 'Cutters', 'Burleigh Bears': 'Burleigh' };
const CUP_DOT = { 'Bradford Bulls': '#C8102E', 'Castleford Tigers': '#F7A800', 'Catalans Dragons': '#E4002B', 'Huddersfield Giants': '#8C1D40', 'Hull FC': '#E5E7EB', 'Hull KR': '#D2232A', 'Leeds Rhinos': '#F5B800', 'Leigh Leopards': '#1D9A4E', 'London Broncos': '#1C3F94', 'St Helens': '#E31837', 'Toulouse Olympique': '#7B2D8E', 'Wakefield Trinity': '#2554A6', 'Warrington Wolves': '#2B5DAE', 'Wigan Warriors': '#C8102E', 'York Knights': '#F2C300', 'Newtown Jets': '#2B6CC4', 'North Sydney Bears': '#D71920', 'Western Suburbs Magpies': '#C9CED6', 'Tweed Seagulls': '#2A7DE1', 'Western Clydesdales': '#2E9D57', 'Northern Pride': '#E87722', 'Sunshine Coast Falcons': '#F2C230', 'Brisbane Tigers': '#7B4BB7', 'PNG Hunters': '#E31B23', 'CQ Capras': '#0B6BCB', 'Wynnum Manly Seagulls': '#6CC4EE', 'Ipswich Jets': '#F26B21', 'Townsville Blackhawks': '#9AA3AE', 'Redcliffe Dolphins': '#E2231A', 'Norths Devils': '#B3122E', 'Souths Logan Magpies': '#D9DDE3', 'Mackay Cutters': '#A3264B', 'Burleigh Bears': '#E64B3C' };
function nrlCupGames(from, to) {
  const out = [];
  [['nswcup_2027', 'nsw'], ['qcup_2027', 'qld'], ['superleague_2027', 'sl']].forEach(([id, k]) => {
    const d = dash.data(id); if (d.status !== 'ok' || !d.data) return;
    d.data.forEach(r => {
      if (r.bye === 'yes' || !r.date || r.date < from || r.date > to) return;
      const syd = k === 'nsw' || k === 'sl' || CUP_NSW_TIME_VENUES.includes(r.venue), tbc = !r.time; // Super League times are stored in Sydney time
      const t = tbc ? Date.parse(r.date + 'T23:59:00+10:00') : syd ? sydLocalToUtc(r.date, r.time) : Date.parse(r.date + 'T' + r.time + ':00+10:00');
      out.push({ cup: k, round: +r.round, home: r.home, away: r.away, venue: r.venue || 'Venue TBA', t, tbc });
    });
  });
  return out;
}
const COMP_TAG = { nrl: 'NRL', nsw: 'NSW', qld: 'QLD', sl: 'SL' };
// Draw page: a small countdown to the next game of the competition picked above it. Games that kick off at the
// same time sit side by side.
const DCD_NAME = { nrl: 'NRL', nsw: 'NSW Cup', qld: 'Q Cup', sl: 'Super League' };
function dcdNext() {
  const comp = window.nrlComp ? window.nrlComp() : 'nrl';
  if (comp === 'nrl') { const n = nextGames('draw_2027', ''); return n ? { comp, target: n.target, games: n.games.map(g => ({ home: g.home, away: g.away, venue: g.venue })) } : { comp }; }
  const now = Date.now();
  const up = nrlCupGames('0000-00-00', '9999-12-31').filter(g => g.cup === comp && !g.tbc && g.t > now).sort((a, b) => a.t - b.t);
  return up.length ? { comp, target: up[0].t, games: up.filter(g => g.t === up[0].t) } : { comp };
}
dash.draw('draw-cd', {
  mount: el => {
    let key = '';
    const tick = () => {
      const n = dcdNext(), k = n.comp + ':' + (n.target || '') + ':' + (n.games || []).length;
      if (k !== key) {
        key = k; el.replaceChildren(); el.dataset.comp = n.comp;
        const top = mk('div', 'dcd-top');
        top.append(mk('span', 'nrl-comptag is-' + n.comp, COMP_TAG[n.comp]), mk('span', 'dcd-lbl', 'Next ' + DCD_NAME[n.comp] + (n.games && n.games.length > 1 ? ' games' : ' game')));
        if (n.target) top.append(mk('span', 'dcd-when', fmtDay.format(new Date(n.target)) + ', ' + fmtTime.format(new Date(n.target))));
        const clock = mk('span', 'dcd-clock'); clock.setAttribute('role', 'timer'); top.append(clock);
        el.append(top);
        if (!n.target) { clock.textContent = 'No upcoming games with a kick-off time'; return; }
        const row = mk('div', 'dcd-games');
        row.style.setProperty('--n', Math.min(n.games.length, 4)); row.style.setProperty('--n2', Math.min(n.games.length, 2));
        n.games.forEach(g => {
          const c = mk('div', 'dcd-game');
          const t = mk('div', 'dcd-teams');
          [g.home, g.away].forEach((name, i) => { if (i) t.append(mk('span', 'dcd-v', 'v')); const s = mk('span', 'dcd-team'); const d = mk('i'); d.style.background = CLUB[name] || CUP_DOT[name] || 'var(--nrl-accent)'; s.append(d, mk('b', null, CUP_SHORT[name] || name)); if (CUP_SHORT[name]) s.title = name; t.append(s); });
          c.append(t, mk('div', 'dcd-venue', g.venue || 'Venue TBA'));
          row.append(c);
        });
        el.append(row);
      }
      const clock = el.querySelector('.dcd-clock'); if (!n.target || !clock) return;
      let ms = Math.max(0, n.target - Date.now());
      const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60;
      clock.textContent = (d ? d + 'd ' : '') + String(h).padStart(2, '0') + 'h ' + String(m).padStart(2, '0') + 'm ' + String(sec).padStart(2, '0') + 's';
    };
    tick();
    return { tick, timer: setInterval(tick, 1000) };
  },
  update: (el, made) => made.tick(),
  unmount: (el, made) => clearInterval(made.timer)
});
function fixtureCard(g, timeOnly) {
  const card = mk('div', 'nrl-fx');
  const comp = g.comp; // set only in the Upcoming week layout, where NRL and the cups share a day
  if (comp) card.classList.add('is-' + comp);
  const k = mk('div', 'nrl-fx-k');
  if (comp) k.append(mk('span', 'nrl-comptag is-' + comp, COMP_TAG[comp]), document.createTextNode(' Round ' + g.round)); else k.textContent = 'Round ' + g.round;
  card.append(k);
  const d = mk('div', 'nrl-fx-d', timeOnly ? (isNaN(g.t) || g.tbc ? 'Time TBC' : fmtTime.format(new Date(g.t))) : isNaN(g.t) ? 'Date TBC' : fmtDay.format(new Date(g.t)) + ', ' + (g.tbc ? 'time TBC' : fmtTime.format(new Date(g.t))));
  if (comp) d.append(mk('span', 'nrl-comptag is-' + comp, COMP_TAG[comp]));
  card.append(d);
  [g.home, g.away].filter(Boolean).forEach(t => {
    const row = mk('div', 'nrl-fx-t');
    const bar = mk('i'); bar.style.background = CLUB[t] || CUP_DOT[t] || 'var(--nrl-accent)';
    const nm = mk('span', null, CUP_SHORT[t] || t); if (CUP_SHORT[t]) nm.title = t;
    row.append(bar, nm); card.append(row);
  });
  card.append(mk('div', 'nrl-fx-v', g.venue));
  if (timeOnly && (!comp || comp === 'nrl')) nrlGameLink(card, g);
  return card;
}
// Upcoming → Draw: opens this game's round on the Draw page, with its head to head & form open
function nrlOpenGame(g) {
  const S = window.s26; if (!S || !g) return;
  S.year = '2027'; S.round = +g.round; S.team = '';
  const nav = document.getElementById('nav-season26'); if (nav) nav.click();
  ['s26-round', 's26-team', 's26-heading', 's26-byes', 's26-games', 's26-year-title'].forEach(n => dash.draw(n));
  // the Draw page can redraw a few times as its data settles, so keep the game's panel open for a
  // moment, then scroll to it
  let tries = 0, moved = false;
  const go = () => {
    tries++;
    const pane = document.getElementById('season26');
    // the Draw page keys games differently, so find the card by its two clubs
    const li = pane && [...pane.querySelectorAll('li.s26-game')].find(x => { const n = [...x.querySelectorAll('.s26-name')].map(e => e.textContent); return n[0] === g.home && n[1] === g.away; });
    const h = li && li.querySelector('details.s26-h2h');
    if (h && !h.open) h.open = true;
    if (li && h && !moved && tries > 6) {
      moved = true;
      const y = li.getBoundingClientRect().top + window.scrollY - (window.innerWidth >= 1024 ? 90 : 128);
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      li.classList.add('s26-flash'); setTimeout(() => li.classList.remove('s26-flash'), 1800);
    }
    if (tries < 30) setTimeout(go, 80);
  };
  go();
}
function nrlGameLink(node, g) {
  node.classList.add('nrl-golink'); node.tabIndex = 0; node.setAttribute('role', 'link');
  node.setAttribute('aria-label', g.home + ' v ' + g.away + ': stats and head to head on the Draw page');
  node.title = 'Stats and head to head';
  node.onclick = () => nrlOpenGame(g);
  node.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nrlOpenGame(g); } };
}
// which competitions show in the Upcoming week layout (saved in this browser)
const STRIP_COMPS = [['nrl', 'NRL'], ['nsw', 'NSW Cup'], ['qld', 'Q Cup'], ['sl', 'Super League']];
function nrlStripComps() {
  let v = null; try { v = JSON.parse(localStorage.getItem('leagueinsider-upcoming-comps')); } catch (_) {}
  const on = { nrl: true, nsw: true, qld: true, sl: true };
  if (v && typeof v === 'object') STRIP_COMPS.forEach(([k]) => { if (typeof v[k] === 'boolean') on[k] = v[k]; });
  if (!STRIP_COMPS.some(([k]) => on[k])) on.nrl = true;
  return on;
}
// Upcoming tab countdown: the next game in any competition ticked in the week filter below it
const UP_COMP_NAME = { nrl: 'NRL', nsw: 'NSW Cup', qld: 'Q Cup', sl: 'Super League' };
function nextUpcoming() {
  const on = nrlStripComps(), now = Date.now(), all = [];
  if (on.nrl) (drawRows('draw_2027') || []).forEach(g => all.push({ ...g, comp: 'nrl' }));
  nrlCupGames('0000-00-00', '9999-12-31').forEach(g => { if (on[g.cup]) all.push({ ...g, comp: g.cup }); });
  let up = all.filter(g => !isNaN(g.t) && g.t > now);
  if (up.some(g => !g.tbc)) up = up.filter(g => !g.tbc); // a game with no time yet can't anchor a countdown
  if (!up.length) return null;
  up.sort((a, b) => a.t - b.t);
  const games = up.filter(g => g.t === up[0].t), onlyNrl = STRIP_COMPS.every(([k]) => k === 'nrl' ? on[k] : !on[k]);
  const label = [...new Set(games.map(g => g.comp))].map(c => {
    const r = games.find(g => g.comp === c).round;
    const started = all.some(g => g.comp === c && String(g.round) === String(r) && g.t < up[0].t);
    return (onlyNrl ? '' : UP_COMP_NAME[c] + ' ') + 'Round ' + r + (started ? ' continues' : ' kicks off');
  }).join(' & ');
  return { target: up[0].t, games, label };
}
countdown('', 'draw_2027', false, nextUpcoming);
const UP_CD_DRAWS = ['cd-d', 'cd-h', 'cd-m', 'cd-s', 'next-round', 'next-when', 'next-match', 'next-venue', 'up-cds'];
// More than one competition ticked: one countdown card per competition, side by side
function upCompNext(c) {
  const now = Date.now();
  const all = c === 'nrl' ? (drawRows('draw_2027') || []) : nrlCupGames('0000-00-00', '9999-12-31').filter(g => g.cup === c);
  let up = all.filter(g => !isNaN(g.t) && g.t > now);
  if (up.some(g => !g.tbc)) up = up.filter(g => !g.tbc);
  if (!up.length) return { comp: c };
  up.sort((a, b) => a.t - b.t);
  const games = up.filter(g => g.t === up[0].t), r = games[0].round;
  const started = all.some(g => String(g.round) === String(r) && g.t < up[0].t);
  return { comp: c, target: up[0].t, games, tbc: games[0].tbc, label: 'Round ' + r + (started ? ' continues' : ' kicks off') };
}
dash.draw('up-cds', {
  mount: el => {
    let key = '';
    const tick = () => {
      const on = nrlStripComps(), comps = STRIP_COMPS.map(([k]) => k).filter(k => on[k]);
      const multi = comps.length > 1;
      el.classList.toggle('is-multi', multi);
      if (!multi) { if (key) { key = ''; el.replaceChildren(); } return; }
      const ns = comps.map(upCompNext).sort((a, b) => (a.target || Infinity) - (b.target || Infinity));
      const k = ns.map(n => n.comp + ':' + (n.target || '') + ':' + (n.games || []).length).join('|');
      if (k !== key) {
        key = k; el.replaceChildren();
        el.style.setProperty('--n', ns.length);
        ns.forEach(n => {
          const card = mk('div', 'upcd is-' + n.comp); card.dataset.comp = n.comp;
          const top = mk('div', 'upcd-top');
          top.append(mk('span', 'nrl-comptag is-' + n.comp, COMP_TAG[n.comp]), mk('span', 'upcd-lbl', DCD_NAME[n.comp]));
          card.append(top, mk('div', 'upcd-round', n.target ? n.label : 'No upcoming games'));
          if (n.target) {
            card.append(mk('div', 'upcd-when', fmtDay.format(new Date(n.target)) + (n.tbc ? ', time TBC' : ', ' + fmtTime.format(new Date(n.target)))));
            const clock = mk('div', 'upcd-clock'); clock.setAttribute('role', 'timer'); clock.setAttribute('aria-label', 'Countdown to the next ' + DCD_NAME[n.comp] + ' game');
            [['d', 'days'], ['h', 'hrs'], ['m', 'mins'], ['s', 'secs']].forEach(([u, l]) => { const b = mk('div', 'upcd-unit'); b.append(mk('b', null, '—')); b.firstChild.dataset.u = u; b.append(mk('span', null, l)); clock.append(b); });
            card.append(clock);
            const m = mk('div', 'upcd-match');
            n.games.forEach(g => {
              const row = mk('div', 'upcd-game');
              const t = mk('div', 'dcd-teams');
              [g.home, g.away].forEach((name, i) => { if (i) t.append(mk('span', 'dcd-v', 'v')); const sp = mk('span', 'dcd-team'); const d = mk('i'); d.style.background = CLUB[name] || CUP_DOT[name] || 'var(--nrl-accent)'; sp.append(d, mk('b', null, CUP_SHORT[name] || name)); if (CUP_SHORT[name]) sp.title = name; t.append(sp); });
              row.append(t, mk('div', 'dcd-venue', g.venue || 'Venue TBA'));
              m.append(row);
            });
            card.append(m);
          }
          card._target = n.target;
          el.append(card);
        });
      }
      el.querySelectorAll('.upcd').forEach(card => {
        if (!card._target) return;
        const ms = Math.max(0, card._target - Date.now());
        const v = { d: Math.floor(ms / 86400000), h: Math.floor(ms / 3600000) % 24, m: Math.floor(ms / 60000) % 60, s: Math.floor(ms / 1000) % 60 };
        card.querySelectorAll('.upcd-unit b').forEach(b => { const x = v[b.dataset.u]; b.textContent = b.dataset.u === 'd' ? String(x) : String(x).padStart(2, '0'); });
      });
    };
    tick();
    return { tick, timer: setInterval(tick, 1000) };
  },
  update: (el, made) => made.tick(),
  unmount: (el, made) => clearInterval(made.timer)
});
// Upcoming: the 2027 season draw can switch between NRL, NSW Cup, Q Cup and Super League
const UPC = { nrl: 'NRL', nsw: 'NSW Cup', qld: 'Q Cup', sl: 'Super League' };
const UPC_SRC = { nsw: 'nswcup_2027', qld: 'qcup_2027', sl: 'superleague_2027' };
const upcState = { nsw: { round: null, team: '' }, qld: { round: null, team: '' }, sl: { round: null, team: '' } };
let upComp = 'nrl';
try { const v = localStorage.getItem('leagueinsider-upcomp'); if (UPC[v]) upComp = v; } catch (_) {}
const upcAll = k => nrlCupGames('0000-00-00', '9999-12-31').filter(g => g.cup === k);
const upcByes = k => { const d = dash.data(UPC_SRC[k]); return d && d.status === 'ok' ? d.data.filter(r => r.bye === 'yes').map(r => ({ round: +r.round, team: r.home })) : []; };
function upcRound(k) {
  const st = upcState[k]; if (st.round != null) return st.round;
  const all = upcAll(k); if (!all.length) return 1;
  const up = all.filter(g => g.t > Date.now());
  return up.length ? Math.min(...up.map(g => g.round)) : Math.max(...all.map(g => g.round));
}
const upcMax = k => Math.max(1, ...upcAll(k).map(g => g.round));
function upcRedraw() {
  ['upcomp', 'upc-sub', 'upc-round', 'upc-team', 'upc-heading', 'upc-rows'].forEach(n => dash.draw(n));
  if (upComp === 'nrl') return;
  const r = upcRound(upComp), team = upcState[upComp].team;
  document.querySelectorAll('#upc-prev').forEach(b => { b.disabled = !!team || r <= 1; });
  document.querySelectorAll('#upc-next').forEach(b => { b.disabled = !!team || r >= upcMax(upComp); });
}
dash.draw('upcomp', box => {
  box.replaceChildren(); box.dataset.comp = upComp;
  Object.entries(UPC).forEach(([k, lab]) => {
    const b = mk('button', 'nrl-comp-chip', lab); b.type = 'button'; b.setAttribute('aria-pressed', String(k === upComp));
    b.onclick = () => { if (k === upComp) return; upComp = k; try { localStorage.setItem('leagueinsider-upcomp', k); } catch (_) {} upcRedraw(); };
    box.append(b);
  });
});
dash.draw('upc-sub', e => {
  if (upComp === 'nrl') { e.textContent = ''; return; }
  const all = upcAll(upComp);
  const n = new Set(all.flatMap(g => [g.home, g.away])).size;
  e.textContent = all.length ? UPC[upComp] + ' 2027: ' + all.length + ' games over ' + upcMax(upComp) + ' rounds and ' + n + ' clubs. All times are Sydney time.' : '—';
});
dash.draw('upc-round', sel => {
  sel.replaceChildren(); if (upComp === 'nrl') return;
  const k = upComp, max = upcMax(k);
  for (let i = 1; i <= max; i++) { const o = mk('option', null, 'Round ' + i); o.value = String(i); sel.append(o); }
  sel.value = String(upcRound(k)); sel.disabled = !!upcState[k].team;
  sel.onchange = () => { upcState[k].round = +sel.value; upcRedraw(); };
});
dash.draw('upc-team', sel => {
  sel.replaceChildren(); if (upComp === 'nrl') return;
  const k = upComp, o0 = mk('option', null, 'All clubs'); o0.value = ''; sel.append(o0);
  [...new Set(upcAll(k).flatMap(g => [g.home, g.away]))].sort().forEach(t => { const o = mk('option', null, t); o.value = t; sel.append(o); });
  sel.value = upcState[k].team;
  sel.onchange = () => { upcState[k].team = sel.value; upcRedraw(); };
});
dash.draw('upc-heading', e => {
  if (upComp === 'nrl') { e.textContent = ''; return; }
  const k = upComp, team = upcState[k].team;
  if (team) { e.textContent = team + ': all ' + upcAll(k).filter(g => g.home === team || g.away === team).length + ' games'; return; }
  const r = upcRound(k), gs = upcAll(k).filter(g => g.round === r).sort((a, b) => a.t - b.t);
  const byes = upcByes(k).filter(b => b.round === r).map(b => b.team);
  e.textContent = 'Round ' + r + (gs.length ? ' · ' + fmtDay.format(new Date(gs[0].t)) + ' – ' + fmtDay.format(new Date(gs[gs.length - 1].t)) : '') + ' · ' + gs.length + ' games' + (byes.length ? ' · Bye: ' + byes.join(', ') : '');
});
dash.draw('upc-rows', tb => {
  tb.replaceChildren(); if (upComp === 'nrl') return;
  const k = upComp, team = upcState[k].team, now = Date.now();
  const gs = upcAll(k).filter(g => team ? g.home === team || g.away === team : g.round === upcRound(k)).sort((a, b) => a.t - b.t);
  tb.classList.toggle('nrl-draw-club', !!team);
  gs.forEach(g => {
    const tr = tb.insertRow(); if (g.t < now) tr.className = 'past';
    const when = new Date(g.t);
    [[g.round, 'n muted'], [fmtDay.format(when), ''], [g.tbc ? 'TBC' : fmtTime.format(when), 'muted'], [CUP_SHORT[g.home] || g.home, ''], [CUP_SHORT[g.away] || g.away, ''], [g.venue, 'muted']]
      .forEach(([v, c]) => { const td = tr.insertCell(); td.textContent = v; if (c) td.className = c; });
    const tm = mk('span', 'nrl-dtime', tr.cells[2].textContent); tr.cells[1].append(tm);
    [3, 4].forEach(i => { const name = i === 3 ? g.home : g.away; const col = CLUB[name] || CUP_DOT[name]; if (col) { const d = mk('i', 'nrl-cdot'); d.style.background = col; tr.cells[i].prepend(d); } if (CUP_SHORT[name]) tr.cells[i].title = name; });
  });
});
const upcStep = dir => { if (upComp === 'nrl' || upcState[upComp].team) return; const r = upcRound(upComp), to = Math.min(upcMax(upComp), Math.max(1, r + dir)); if (to === r) return; const go = () => { upcState[upComp].round = to; upcRedraw(); }; const box = document.querySelector('.up-cup .nrl-wrap'); window.nrlSlide && box ? window.nrlSlide(box, dir, go) : go(); };
document.querySelectorAll('#upc-prev').forEach(b => b.addEventListener('click', () => upcStep(-1)));
document.querySelectorAll('#upc-next').forEach(b => b.addEventListener('click', () => upcStep(1)));
dash.onData(() => upcRedraw());
dash.draw('strip-comps', box => {
  box.replaceChildren();
  const on = nrlStripComps();
  STRIP_COMPS.forEach(([k, label]) => {
    const b = mk('button', 'nrl-cf-chip is-' + k); b.type = 'button';
    b.setAttribute('aria-pressed', String(on[k]));
    b.append(mk('i'), mk('span', null, label));
    b.onclick = () => {
      const next = { ...nrlStripComps() }; next[k] = !next[k];
      if (!STRIP_COMPS.some(([c]) => next[c])) return; // keep at least one on
      try { localStorage.setItem('leagueinsider-upcoming-comps', JSON.stringify(next)); } catch (_) {}
      dash.draw('strip-comps'); dash.draw('strip'); UP_CD_DRAWS.forEach(n => dash.draw(n));
    };
    box.append(b);
  });
});
dash.draw('strip', el => {
  el.replaceChildren();
  const all = drawRows('draw_2027');
  if (!all) { el.textContent = dash.data('draw_2027').status === 'error' ? 'Could not load fixtures.' : '—'; return; }
  const now = Date.now();
  const up = all.filter(g => g.t > now).sort((a, b) => a.t - b.t);
  if (!up.length) { el.textContent = 'No upcoming games in the draw.'; return; }
  // one column per day across the page, that day's games stacked underneath in kick-off order
  const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: SYD, year: 'numeric', month: '2-digit', day: '2-digit' });
  const fmtWeekday = new Intl.DateTimeFormat('en-AU', { timeZone: SYD, weekday: 'long' });
  const fmtDate = new Intl.DateTimeFormat('en-AU', { timeZone: SYD, day: 'numeric', month: 'short' });
  const nrlGames = up.filter(g => g.round === up[0].round);
  const days = nrlGames.map(g => dayKey.format(new Date(g.t))).sort();
  // each other competition shows its own next round, which may fall in a different week from the NRL round
  const cupAll = nrlCupGames('0000-00-00', '9999-12-31').filter(g => g.t > now);
  const cups = ['nsw', 'qld', 'sl'].flatMap(k => {
    const mine = cupAll.filter(g => g.cup === k); if (!mine.length) return [];
    const r = Math.min(...mine.map(g => g.round));
    return mine.filter(g => g.round === r);
  });
  const on = nrlStripComps();
  const games = cups.length ? [...nrlGames.map(g => ({ ...g, comp: 'nrl' })), ...cups.map(g => ({ ...g, comp: g.cup }))].filter(g => on[g.comp]) : nrlGames;
  el.classList.toggle('has-cups', !!cups.length);
  if (!games.length) { el.textContent = 'No games for the competitions picked.'; return; }
  d3.groups(games, g => dayKey.format(new Date(g.t))).sort((a, b) => a[0].localeCompare(b[0])).forEach(([, list]) => {
    const col = mk('div', 'nrl-day'), d = new Date(list[0].t);
    const head = mk('div', 'nrl-day-head');
    head.append(mk('b', null, fmtWeekday.format(d)), mk('span', null, fmtDate.format(d) + ' · ' + list.length + (list.length === 1 ? ' game' : ' games')));
    const stack = mk('div', 'nrl-day-games');
    list.sort((a, b) => a.t - b.t || (a.comp === 'nrl' ? -1 : 0)).forEach(g => stack.append(fixtureCard(g, true)));
    col.append(head, stack); el.append(col);
  });
});
dash.draw('w-strip', el => {
  el.replaceChildren();
  const all = drawRows('w_draw_2027');
  if (!all) { el.textContent = dash.data('w_draw_2027').status === 'error' ? 'Could not load fixtures.' : '—'; return; }
  all.filter(g => g.away).sort((a, b) => a.round - b.round || (a.t || 0) - (b.t || 0)).forEach(g => el.append(fixtureCard(g)));
});
dash.draw('w-draw-rows', tb => {
  tb.replaceChildren();
  const all = drawRows('w_draw_2027');
  if (!all) { const td = tb.insertRow().insertCell(); td.colSpan = 6; td.className = 'muted'; td.textContent = dash.data('w_draw_2027').status === 'error' ? 'Could not load the NRLW fixtures.' : '—'; return; }
  all.sort((a, b) => a.round - b.round || (a.t || 0) - (b.t || 0)).forEach(g => {
    const tr = tb.insertRow(); tr.dataset.key = encodeURIComponent(g.id);
    [[String(g.round), 'n muted'], [isNaN(g.t) ? 'TBC' : fmtDay.format(new Date(g.t)), ''], [g.home, 'win'], [g.away || '', ''], [g.venue, 'muted'], [g.note || '', 'muted']]
      .forEach(([v, c]) => { const td = tr.insertCell(); td.textContent = v; if (c) td.className = c; });
  });
});

// NRL draw browser
window.nrlState = window.nrlState || { round: null, team: '' };
function nrlCurrentRound(all) {
  if (window.nrlState.round != null) return window.nrlState.round;
  const now = Date.now();
  const up = all.filter(g => g.t > now).sort((a, b) => a.t - b.t);
  return up.length ? up[0].round : d3.max(all, g => g.round);
}
function nrlButtons() {
  const all = drawRows('draw_2027');
  const r = all ? nrlCurrentRound(all) : null, maxR = all ? d3.max(all, g => g.round) : 0;
  const off = !all || !!window.nrlState.team;
  document.querySelectorAll('#round-prev').forEach(b => { b.disabled = off || r <= 1; });
  document.querySelectorAll('#round-next').forEach(b => { b.disabled = off || r >= maxR; });
}
function nrlRedraw() { ['round-select', 'team-select', 'round-heading', 'draw-rows'].forEach(n => dash.draw(n)); nrlButtons(); }
document.querySelectorAll('#round-prev').forEach(b => b.addEventListener('click', () => {
  const all = drawRows('draw_2027'); if (!all) return;
  window.nrlState.round = Math.max(1, nrlCurrentRound(all) - 1); nrlRedraw();
}));
document.querySelectorAll('#round-next').forEach(b => b.addEventListener('click', () => {
  const all = drawRows('draw_2027'); if (!all) return;
  window.nrlState.round = Math.min(d3.max(all, g => g.round), nrlCurrentRound(all) + 1); nrlRedraw();
}));
dash.onData(() => nrlButtons());
dash.draw('round-select', sel => {
  const all = drawRows('draw_2027');
  const rounds = all ? [...new Set(all.map(g => g.round))].sort((a, b) => a - b) : [];
  sel.replaceChildren(...rounds.map(r => new Option('Round ' + r + (r === 11 ? ' (Magic Round)' : ''), String(r))));
  if (all) sel.value = String(nrlCurrentRound(all));
  sel.disabled = !all || !!window.nrlState.team;
  sel.onchange = () => { window.nrlState.round = +sel.value; nrlRedraw(); };
});
dash.draw('team-select', sel => {
  const all = drawRows('draw_2027');
  const teams = all ? [...new Set(all.flatMap(g => [g.home, g.away]))].sort() : [];
  sel.replaceChildren(new Option('All teams', ''), ...teams.map(t => new Option(t + ' (full season)', t)));
  sel.value = window.nrlState.team;
  sel.onchange = () => { window.nrlState.team = sel.value; nrlRedraw(); };
});
dash.draw('round-heading', el => {
  const all = drawRows('draw_2027');
  if (!all) { el.textContent = '—'; return; }
  const team = window.nrlState.team;
  if (team) { el.textContent = team + ' · all ' + all.filter(g => g.home === team || g.away === team).length + ' games'; return; }
  const r = nrlCurrentRound(all), games = all.filter(g => g.round === r);
  el.textContent = 'Round ' + r + (r === 11 ? ' · Magic Round' : '') + ' · ' + fmtDay.format(new Date(d3.min(games, g => g.t))) + ' – ' + fmtDay.format(new Date(d3.max(games, g => g.t))) + ' · ' + games.length + ' games';
});
dash.draw('draw-rows', tb => {
  tb.replaceChildren();
  const all = drawRows('draw_2027');
  if (!all) { const td = tb.insertRow().insertCell(); td.colSpan = 6; td.className = 'muted'; td.textContent = dash.data('draw_2027').status === 'error' ? 'Could not load the 2027 draw.' : '—'; return; }
  const team = window.nrlState.team, now = Date.now();
  (team ? all.filter(g => g.home === team || g.away === team) : all.filter(g => g.round === nrlCurrentRound(all))).sort((a, b) => a.t - b.t).forEach(g => {
    const tr = tb.insertRow(); tr.dataset.key = encodeURIComponent(g.id);
    if (g.t < now) tr.className = 'past';
    [[String(g.round), 'n muted'], [fmtDay.format(new Date(g.t)), ''], [g.tbc ? 'TBC' : fmtTime.format(new Date(g.t)), 'muted'],
     [g.home, 'win' + (team === g.home ? ' hl' : '')], [g.away, team === g.away ? 'hl' : ''], [g.venue, 'muted']]
      .forEach(([v, c]) => { const td = tr.insertCell(); td.textContent = v; if (c) td.className = c; });
    // phones show the kick-off time under the date, in one compact column
    const tm = document.createElement('span'); tm.className = 'nrl-dtime'; tm.textContent = tr.cells[2].textContent; tr.cells[1].append(tm);
    dotCell(tr.cells[3], g.home); dotCell(tr.cells[4], g.away);
    nrlGameLink(tr, g);
  });
  tb.classList.toggle('nrl-draw-club', !!team);
});
['rounds', 'games', 'teams'].forEach(f => dash.draw('sum-' + f, el => { const d = dash.data('draw_summary'); text(el, d.status === 'ok' && d.data ? d.data[0][f] : null); }));

// ---------- 2027 ladder: worked out from the 2027 draw and its results ----------
const LAD_PLACE = { Broncos: 'Brisbane', Raiders: 'Canberra', Bulldogs: 'Canterbury-Bankstown', Sharks: 'Cronulla-Sutherland', Dolphins: 'Redcliffe', Titans: 'Gold Coast', 'Sea Eagles': 'Manly-Warringah', Storm: 'Melbourne', Knights: 'Newcastle', Cowboys: 'North Queensland', Eels: 'Parramatta', Panthers: 'Penrith', Rabbitohs: 'South Sydney', Dragons: 'St George Illawarra', Roosters: 'Sydney', Warriors: 'New Zealand', 'Wests Tigers': 'Wests', Bears: 'Perth' };
dash.calc('ladder_2027', {
  title: '2027 NRL ladder',
  description: 'Each club\'s 2027 record from the draw\'s results: 2 points a win, 1 a draw, 2 a bye (once every game in that round is played), sorted by points, then points difference, then points for. Games left, most points still possible, last five results and next game come from the same draw.',
  inputs: ['results_2027'],
  fn: (results) => {
    const games = results.map(r => {
      const played = r.home_score != null && r.home_score !== '' && r.away_score != null && r.away_score !== '';
      return { ...r, round: +r.round, played, hs: played ? +r.home_score : null, as: played ? +r.away_score : null, t: Date.parse(r.kickoff_utc) };
    }).sort((a, b) => a.t - b.t);
    const clubs = [...new Set(games.flatMap(g => [g.home, g.away]))];
    const L = {};
    clubs.forEach(c => { L[c] = { club: c, p: 0, w: 0, d: 0, l: 0, b: 0, pf: 0, pa: 0, left: 0, byes_left: 0, form: [], next: null }; });
    games.forEach(g => {
      if (!g.played) {
        [g.home, g.away].forEach(c => { L[c].left++; if (!L[c].next) L[c].next = g; });
        return;
      }
      const sides = [[g.home, g.hs, g.as], [g.away, g.as, g.hs]];
      sides.forEach(([c, f, a]) => {
        const x = L[c]; x.p++; x.pf += f; x.pa += a;
        if (f > a) { x.w++; x.form.push('W'); } else if (f < a) { x.l++; x.form.push('L'); } else { x.d++; x.form.push('D'); }
      });
    });
    [...new Set(games.map(g => g.round))].forEach(r => {
      const inRound = games.filter(g => g.round === r), on = new Set(inRound.flatMap(g => [g.home, g.away]));
      const done = inRound.every(g => g.played);
      clubs.filter(c => !on.has(c)).forEach(c => { if (done) L[c].b++; else L[c].byes_left++; });
    });
    const rows = Object.values(L).map(x => {
      const pts = x.w * 2 + x.d + x.b * 2, n = x.next;
      return {
        club: x.club, p: x.p, w: x.w, d: x.d, l: x.l, b: x.b, pf: x.pf, pa: x.pa, diff: x.pf - x.pa, pts,
        left: x.left, max: pts + 2 * (x.left + x.byes_left), form: x.form.slice(-5).join(''),
        next_opp: n ? (n.home === x.club ? n.away : n.home) : '', next_home: n ? (n.home === x.club ? 'yes' : 'no') : '',
        next_round: n ? n.round : '', next_kickoff: n ? n.kickoff_utc : '', next_venue: n ? n.venue : ''
      };
    });
    rows.sort((a, b) => b.pts - a.pts || b.diff - a.diff || b.pf - a.pf || a.club.localeCompare(b.club));
    rows.forEach((r, i) => { r.pos = i + 1; });
    return rows;
  }
});
dash.draw('lad27-sub', el => {
  const d = dash.data('ladder_2027'), r = dash.data('results_2027');
  if (d.status !== 'ok' || !d.data || r.status !== 'ok') { el.textContent = d.status === 'error' ? 'The ladder could not be loaded.' : '—'; return; }
  const total = r.data.length, played = r.data.filter(g => g.home_score != null && g.home_score !== '').length;
  if (!played) {
    const first = r.data.map(g => Date.parse(g.kickoff_utc)).filter(t => !isNaN(t)).sort((a, b) => a - b)[0];
    el.textContent = 'No games played yet: every club starts on zero.' + (first ? ' Round 1 kicks off on ' + fmtDay.format(new Date(first)) + '.' : '');
    return;
  }
  el.textContent = 'After ' + played + ' of ' + total + ' regular-season games. ' + d.data[0].club + ' lead on ' + d.data[0].pts + ' points.';
});
dash.draw('lad27-rows', tb => {
  tb.replaceChildren();
  const d = dash.data('ladder_2027');
  if (d.status !== 'ok' || !d.data) { const td = tb.insertRow().insertCell(); td.colSpan = 13; td.className = 'muted'; td.textContent = d.status === 'error' ? 'The ladder could not be loaded.' : '—'; return; }
  const signed = n => n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0';
  d.data.forEach((x, i) => {
    const tr = tb.insertRow(); tr.dataset.key = encodeURIComponent(x.club);
    tr.className = (i < 8 ? 'in' : '') + (i === 7 ? ' cut' : '') + (x.club === favTeam() ? ' is-mine' : '');
    const cell = (cls, txt) => { const td = tr.insertCell(); if (cls) td.className = cls; if (txt != null) td.textContent = txt; return td; };
    cell('c pos', String(x.pos));
    const club = cell('lclub'), btn = mk('button', null); btn.type = 'button';
    const bar = mk('i'); bar.style.background = CLUB[x.club] || 'var(--nrl-muted)';
    const nm = mk('span'); nm.append(mk('b', null, x.club), mk('small', null, LAD_PLACE[x.club] || ''));
    btn.append(bar, nm);
    btn.onclick = () => {
      window.nrlSquad.club = x.club; if (typeof nrlTeamCollapse === 'function') nrlTeamCollapse();
      document.querySelectorAll('#nav-teams').forEach(b => b.click());
      if (typeof nrlTeamRedraw === 'function') nrlTeamRedraw();
    };
    club.append(btn);
    cell('n', String(x.p)); cell('n', String(x.w)); cell('n hide-sm', String(x.d)); cell('n', String(x.l)); cell('n hide-sm', String(x.b));
    cell('n hide-sm', String(x.pf)); cell('n hide-sm', String(x.pa));
    cell('n diff ' + (x.diff > 0 ? 'up' : x.diff < 0 ? 'dn' : ''), x.p ? signed(x.diff) : '—');
    const pts = cell('n pts'); pts.append(mk('b', null, String(x.pts)));
    const form = cell('hide-sm form');
    if (x.form) [...x.form].forEach(r => { const s = mk('span', 'fm-' + r, r); s.title = r === 'W' ? 'Won' : r === 'L' ? 'Lost' : 'Drawn'; form.append(s); });
    else form.append(mk('span', 'muted', '—'));
    const nx = cell('hide-sm nxt');
    if (x.next_opp) {
      const t = Date.parse(x.next_kickoff);
      nx.append(mk('span', 'nxt-ha', x.next_home === 'yes' ? 'v' : '@'), clubDot(x.next_opp), mk('span', null, x.next_opp), mk('small', null, 'Rd ' + x.next_round + (isNaN(t) ? '' : ' · ' + fmtDay.format(new Date(t)))));
    } else nx.textContent = '—';
  });
});

// ---------- squads ----------
window.nrlSquad = window.nrlSquad || { club: '' };
function squadRows() { const d = dash.data('squads'); return d.status === 'ok' ? d.data : null; }
function squadClub() {
  const rows = squadRows(); if (!rows) return '';
  const clubs = [...new Set(rows.map(r => r.club))].sort();
  const fav = favTeam();
  return clubs.includes(window.nrlSquad.club) ? window.nrlSquad.club : clubs.includes(fav) ? fav : clubs[0];
}
window.nrlSquadClub = squadClub;
// "my team": kept in this browser only, so the Teams tab opens on it
const FAV_KEY = 'leagueinsider-my-team';
function favTeam() { try { return localStorage.getItem(FAV_KEY) || ''; } catch (e) { return ''; } }
window.nrlFavTeam = favTeam;
// home page "My team": news and signings for the chosen club (the latest across the NRL until one is picked)
function nrlMyTeamRedraw() { ['h-cd-d', 'h-cd-h', 'h-cd-m', 'h-cd-s', 'h-next-round', 'h-next-when', 'h-next-match', 'h-next-venue', 'mt-pick', 'mt-sub', 'mt-recap', 'mt-news-h', 'mt-moves-h', 'home-news', 'latest-moves'].forEach(n => dash.draw(n)); }
window.nrlMyTeamRedraw = nrlMyTeamRedraw;
function setFavTeam(c) { try { if (c) localStorage.setItem(FAV_KEY, c); else localStorage.removeItem(FAV_KEY); } catch (e) { /* storage blocked: choice lasts this visit only */ } }
function favButtons() {
  const c = squadClub(), mine = !!c && c === favTeam();
  document.querySelectorAll('#team-fav').forEach(b => {
    b.setAttribute('aria-pressed', String(mine));
    b.querySelectorAll('.fav-off').forEach(s => { s.hidden = mine; });
    b.querySelectorAll('.fav-on').forEach(s => { s.hidden = !mine; });
  });
}
dash.onData(() => favButtons());
document.querySelectorAll('#team-fav').forEach(b => b.addEventListener('click', () => {
  const c = squadClub(); if (!c) return;
  setFavTeam(c === favTeam() ? '' : c);
  favButtons(); dash.draw('team-list'); dash.draw('lad27-rows'); nrlMyTeamRedraw();
}));
// My team picker: the same club buttons as the Teams tab, opening from a button that shows your team
let mtOpen = false;
function mtSet(open) {
  mtOpen = open;
  const el = document.getElementById('mt-pick'); if (!el) return;
  el.classList.toggle('is-open', open);
  const b = el.querySelector('.mt-dd-btn'); if (b) b.setAttribute('aria-expanded', String(open));
  if (open) { const cur = el.querySelector('.mt-dd-list [aria-pressed="true"]') || el.querySelector('.mt-dd-list .nrl-team'); if (cur) setTimeout(() => cur.focus({ preventScroll: true }), 0); }
}
function mtPick(c) { setFavTeam(c); mtSet(false); favButtons(); dash.draw('team-list'); dash.draw('lad27-rows'); nrlMyTeamRedraw(); const b = document.querySelector('#mt-pick .mt-dd-btn'); if (b) b.focus({ preventScroll: true }); }
const mtPaint = (el, c) => { if (CLUB[c]) { el.style.setProperty('--team', CLUB[c]); el.style.setProperty('--team-ink', teamInk(CLUB[c])); } };
dash.draw('mt-pick', box => {
  box.replaceChildren();
  const rows = squadRows();
  const clubs = rows ? [...new Set(rows.map(r => r.club))].sort() : Object.keys(CLUB).sort();
  const fav = favTeam();
  if (fav && !clubs.includes(fav)) clubs.push(fav);
  const btn = mk('button', 'nrl-team mt-dd-btn' + (fav ? '' : ' is-empty')); btn.type = 'button';
  btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', String(mtOpen)); btn.setAttribute('aria-labelledby', 'mt-pick-lbl mt-pick-cur');
  const cur = mk('span', null, fav || 'Pick your team…'); cur.id = 'mt-pick-cur';
  const chev = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); chev.setAttribute('viewBox', '0 0 24 24'); chev.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', 'M6 9l6 6 6-6'); chev.append(path);
  btn.append(cur, chev);
  if (fav) { mtPaint(btn, fav); btn.setAttribute('aria-pressed', 'true'); }
  btn.onclick = () => mtSet(!mtOpen);
  const list = mk('div', 'mt-dd-list'); list.setAttribute('role', 'group'); list.setAttribute('aria-label', 'Pick your team');
  clubs.forEach(c => { const o = mk('button', 'nrl-team', c); o.type = 'button'; o.setAttribute('aria-pressed', String(c === fav)); mtPaint(o, c); o.onclick = () => mtPick(c); list.append(o); });
  if (fav) { const x = mk('button', 'mt-dd-clear', 'No team'); x.type = 'button'; x.onclick = () => mtPick(''); list.append(x); }
  box.append(btn, list);
  box.classList.toggle('is-open', mtOpen);
});
document.addEventListener('click', e => { const el = document.getElementById('mt-pick'); if (mtOpen && el && !el.contains(e.target)) mtSet(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && mtOpen) { mtSet(false); const b = document.querySelector('#mt-pick .mt-dd-btn'); if (b) b.focus(); } });
dash.draw('mt-sub', el => {
  const c = favTeam();
  el.textContent = c ? '' : "Pick your team for a recap of its last season, plus its news and signings. Until then, here's the latest across the NRL.";
});
// My team: a short recap of the club's last season, from the final ladder, finals results and player stats
dash.draw('mt-recap', el => {
  el.replaceChildren();
  const c = favTeam(); el.style.setProperty('--team', CLUB[c] || 'var(--nrl-accent)'); if (!c) return;
  const rows = id => { const d = dash.data(id); return d.status === 'ok' && d.data ? d.data : null; };
  const lad = rows('ladder'), fin = rows('finals'), ps = rows('player_stats');
  if (!lad) { el.append(mk('p', 'mt-rc-txt', dash.data('ladder').status === 'error' ? 'Could not load last season.' : 'Loading…')); return; }
  const yrs = [...new Set(lad.map(r => +r.season))].sort((a, b) => b - a), y = yrs[0];
  const me = lad.find(r => +r.season === y && r.team === c), prev = lad.find(r => +r.season === y - 1 && r.team === c);
  const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  const head = mk('div', 'mt-rc-head');
  const top = mk('div', 'mt-rc-top'); if (window.nrlTeamTag) top.append(window.nrlTeamTag(c)); top.append(mk('span', 'mt-rc-k', y + ' season')); head.append(top);
  el.append(head);
  if (!me) { el.append(mk('p', 'mt-rc-txt', 'The ' + c + " didn't play in " + y + '. ' + (c === 'Bears' ? 'The Perth Bears join the NRL in 2027.' : ''))); return; }
  const pos = +me.pos, w = +me.won, l = +me.lost, d = +me.drawn, pd = +me.pd;
  const chips = mk('div', 'mt-rc-chips');
  const chip = (big, small, cls) => { const b = mk('div', 'mt-rc-chip' + (cls ? ' ' + cls : '')); b.append(mk('b', null, big), mk('span', null, small)); chips.append(b); };
  chip(ord(pos), 'on the ladder', pos <= 8 ? 'is-good' : '');
  chip(w + '–' + l + (d ? '–' + d : ''), 'won–lost' + (d ? '–drawn' : ''));
  chip((pd > 0 ? '+' : '') + pd, 'points diff', pd > 0 ? 'is-good' : pd < 0 ? 'is-bad' : '');
  chip(me.finish || 'Missed finals', 'finish', me.finish === 'Premiers' ? 'is-gold' : '');
  head.append(chips);
  const bits = [];
  let s1 = 'The ' + c + ' finished ' + ord(pos) + ' with ' + w + (w === 1 ? ' win' : ' wins') + ' from ' + me.played + ' games';
  if (prev) { const pp = +prev.pos; s1 += pp === pos ? ', the same spot as ' + (y - 1) : ', ' + (pp > pos ? 'up' : 'down') + ' from ' + ord(pp) + ' in ' + (y - 1); }
  bits.push(s1 + '.');
  const games = (fin || []).filter(r => +r.season === y && (r.winner === c || r.loser === c)).sort((a, b) => (a.week || '').localeCompare(b.week || ''));
  if (games.length) {
    const lower = g => g.stage.charAt(0).toLowerCase() + g.stage.slice(1);
    const parts = games.map(g => g.winner === c ? 'beat the ' + g.loser + ' ' + g.winner_score + '–' + g.loser_score + ' in the ' + lower(g) : 'lost the ' + lower(g) + ' to the ' + g.winner + ' ' + g.winner_score + '–' + g.loser_score);
    const last = parts.pop();
    bits.push('In the finals they ' + (parts.length ? parts.join(', ') + ', then ' : '') + last + (me.finish === 'Premiers' ? ' to win the premiership.' : '.'));
  } else if (pos > 8) bits.push('They missed the finals' + (me.finish === 'Wooden spoon' ? ' and took the wooden spoon.' : '.'));
  const mine = (ps || []).filter(r => r.team_2026 === c && +r.gp);
  if (mine.length) {
    const top = k => mine.reduce((a, b) => (+b[k] || 0) > (+a[k] || 0) ? b : a);
    const tt = top('t'), tp = top('p');
    bits.push('Top try scorer: ' + tt.player + ' (' + tt.t + '). Top points: ' + tp.player + ' (' + tp.p + ').');
  }
  el.append(mk('p', 'mt-rc-txt', bits.join(' ')));
});
const mtHead = (el, c, word, none) => { el.replaceChildren(); if (c && window.nrlTeamTag) el.append(window.nrlTeamTag(c), word); else el.textContent = c ? c + ' ' + word : none; };
dash.draw('mt-news-h', el => mtHead(el, favTeam(), 'news', 'Latest NRL news'));
dash.draw('mt-moves-h', el => mtHead(el, favTeam(), 'signings', 'Latest signings'));
dash.draw('squad-club', sel => {
  const rows = squadRows();
  const clubs = rows ? [...new Set(rows.map(r => r.club))].sort() : [];
  sel.replaceChildren(...clubs.map(c => new Option(c, c)));
  sel.value = squadClub();
  sel.onchange = () => { window.nrlSquad.club = sel.value; ['squad-count', 'squad-head', 'squad-rows'].forEach(n => dash.draw(n)); };
});
dash.draw('squad-count', el => {
  const rows = squadRows(); if (!rows) { el.textContent = '—'; return; }
  const c = squadClub(), dev = window.nrlIsDevOnly || (r => !!r.contract_list), list = rows.filter(r => r.club === c && !dev(r));
  el.textContent = list.length + ' players · ' + list.filter(r => r.new_for_2027 === 'yes').length + ' new for 2027';
});
dash.draw('squad-head', el => {
  el.replaceChildren();
  const c = squadClub(); if (!c) { el.textContent = '—'; return; }
  const bar = mk('i'); bar.style.background = CLUB[c] || 'var(--nrl-accent)';
  el.append(bar, mk('b', null, c));
});
dash.draw('squad-list', ul => {
  ul.replaceChildren();
  const rows = squadRows();
  if (!rows) { ul.append(mk('li', 'nrl-player', dash.data('squads').status === 'error' ? 'Could not load the squads.' : '—')); return; }
  const c = squadClub();
  rows.filter(r => r.club === c).forEach(r => {
    const li = mk('li', 'nrl-player');
    if (r.new_for_2027 === 'yes') li.append(mk('span', 'nrl-new', 'New'));
    li.append(pname(r.player, r.club, 'b'));
    if (r.from) li.append(mk('span', null, 'From ' + r.from));
    ul.append(li);
  });
});

// ---------- Teams tab: one button per club in its colour; picking one shows its squad ----------
function teamInk(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return '#FFFFFF';
  const n = parseInt(m[1], 16), lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? '#0A1A2F' : '#FFFFFF';
}
dash.draw('team-list', el => {
  el.replaceChildren();
  const rows = squadRows();
  if (!rows) { el.textContent = dash.data('squads').status === 'error' ? 'Could not load the teams.' : '—'; return; }
  const cur = squadClub();
  [...new Set(rows.map(r => r.club))].sort().forEach(c => {
    const b = mk('button', 'nrl-team', c); b.type = 'button';
    const col = CLUB[c] || 'var(--nrl-muted)';
    b.style.setProperty('--team', col); b.style.setProperty('--team-ink', teamInk(CLUB[c]));
    b.setAttribute('aria-pressed', String(c === cur));
    if (c === favTeam()) { b.classList.add('is-fav'); b.title = 'My team'; }
    b.onclick = () => {
      window.nrlSquad.club = c; nrlTeamCollapse();
      nrlTeamRedraw();
      const top = document.getElementById('team-banner'); if (top) top.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    el.append(b);
  });
  // on a phone the clubs are one swipeable row: bring the chosen club into view
  const on = el.querySelector('[aria-pressed="true"]');
  if (on && el.scrollWidth > el.clientWidth) el.scrollLeft = Math.max(0, el.scrollLeft + on.getBoundingClientRect().left - el.getBoundingClientRect().left - 12);
});

// each list on the Teams tab shows its first five until its Show all button is pressed
const TEAM_TOP = 5;
window.nrlTeam = window.nrlTeam || { news: false, moves: false, squad: false, dev: false };
window.nrlTeamShown = (key, list) => window.nrlTeam[key] ? list : list.slice(0, TEAM_TOP);
function nrlTeamCollapse() { Object.keys(window.nrlTeam).forEach(k => { window.nrlTeam[k] = false; }); }
function nrlTeamRedraw() {
  ['team-list', 'team-banner', 'team-games', 'team-stats-sub', 'team-stats-games', 'team-stats-head', 'team-stats-rows', 'team-ins', 'team-outs', 'team-ins-count', 'team-outs-count', 'squad-count', 'squad-head', 'squad-rows', 'squad-dev-rows', 'squad-dev-count', 'squad-tiles', 'team-news-count', 'team-news-list', 'team-moves-count', 'team-moves-list', 'team-inj-count', 'team-inj-list', 'team-jud-charges', 'team-jud-suspensions', 'team-jud-games', 'team-jud-fines', 'team-jud-rows', 'team-bdays'].forEach(n => dash.draw(n));
  nrlTeamMore(); favButtons();
}
function nrlTeamNews() {
  const d = dash.data('news'); if (d.status !== 'ok') return null;
  const c = squadClub(); if (!c) return null;
  const isW = (r) => r.league ? r.league === 'NRLW' : /NRLW|Women/i.test(r.headline || '');
  return d.data.map(r => ({ ...r, teamList: (r.teams || '').split(';').map(t => t.trim()).filter(Boolean) }))
    .filter(r => !isW(r) && r.teamList.includes(c))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.id.localeCompare(b.id));
}
function nrlTeamMoves() {
  const d = dash.data('signings'); if (d.status !== 'ok') return null;
  const c = squadClub(); if (!c) return null;
  return d.data.filter(r => r.from_club === c || r.to_club === c)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.new === 'yes') - (a.new === 'yes') || b.id.localeCompare(a.id));
}
function nrlTeamSquadSize(dev) {
  const rows = squadRows(); if (!rows) return 0;
  const c = squadClub(), isDev = window.nrlIsDevOnly || (r => !!r.contract_list);
  return rows.filter(r => r.club === c && isDev(r) === dev).length;
}
const TEAM_DRAWS = { news: ['team-news-list'], moves: ['team-moves-list'], squad: ['squad-rows'], dev: ['squad-dev-rows'] };
function nrlTeamMore() {
  const n = nrlTeamNews(), m = nrlTeamMoves();
  const size = { news: n ? n.length : 0, moves: m ? m.length : 0, squad: nrlTeamSquadSize(false), dev: nrlTeamSquadSize(true) };
  document.querySelectorAll('#teams [data-more]').forEach(b => {
    const k = b.dataset.more, open = window.nrlTeam[k], many = size[k] > TEAM_TOP;
    b.hidden = !many || (b.dataset.expand === 'yes' ? open : !open);
  });
}
window.nrlTeamMore = nrlTeamMore;
dash.onData(() => nrlTeamMore());
document.querySelectorAll('#teams [data-more]').forEach(b => b.addEventListener('click', () => {
  const k = b.dataset.more; window.nrlTeam[k] = b.dataset.expand === 'yes';
  (TEAM_DRAWS[k] || []).forEach(n => dash.draw(n)); nrlTeamMore();
}));
// the team title, with the head coach (contract end and time at the club, 2027 season view) beside the name
dash.draw('team-banner', el => {
  el.replaceChildren();
  const c = squadClub(); if (!c) { el.textContent = '—'; return; }
  el.style.setProperty('--team', CLUB[c] || 'var(--nrl-accent)');
  el.append(mk('b', 'nrl-team-name', c));
  const d = dash.data('coaches'), r = d && d.status === 'ok' ? d.data.find(x => x.club === c) : null;
  if (!r) return;
  const since = +r.since, until = +r.until, SEASON = 2027;
  const box = mk('div', 'nrl-tb-coach');
  const who = mk('div', 'nrl-tb-who');
  who.append(mk('span', 'nrl-tb-lbl', 'Head coach'), mk('span', 'nrl-tb-name', r.coach));
  const facts = mk('div', 'nrl-tb-facts');
  const fact = (lbl, big, note) => { const f = mk('div', 'nrl-tb-fact'); f.append(mk('span', 'lbl', lbl), mk('span', 'big', big)); if (note) f.append(mk('span', 'note', note)); facts.append(f); };
  const left = until - SEASON + 1;
  fact('Contract', 'To end of ' + until,
    since > SEASON ? 'Starts ' + since + (until >= since ? ' · ' + (until - since + 1) + ' seasons' : '')
      : left <= 1 ? '2027 is his final season' : left + ' seasons left');
  if (since > SEASON) fact('At the club', 'From ' + since, 'Yet to coach a game');
  else {
    const n = SEASON - since + 1;
    const ord = n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'));
    fact('At the club', 'Since ' + since, n === 1 ? 'First season' : ord + ' season');
  }
  box.append(who, facts);
  if (r.note) box.append(mk('p', 'nrl-tb-note', r.note));
  el.append(box);
});
// Teams tab: every player's tries, conversions, try assists and tackle breaks in the club's last five games
window.nrlTStats = window.nrlTStats || { game: 'all', sort: 'pos', club: '' };
const tsRows = id => { const d = dash.data(id); return d && d.status === 'ok' ? d.data : null; };
const TS_COLS = [['t', 'T', 'Tries'], ['c', 'C', 'Conversions'], ['ta', 'TA', 'Try assists'], ['tb', 'TB', 'Tackle breaks']];
const TS_POS = { Fullback: ['FB', 0, 'b'], Winger: ['WG', 1, 'b'], Centre: ['CE', 2, 'b'], 'Five-eighth': ['FE', 3, 'h'], Halfback: ['HB', 4, 'h'], Hooker: ['HK', 5, 'h'], Prop: ['PR', 6, 'f'], 'Second-row': ['2R', 7, 'f'], Lock: ['LK', 8, 'f'], Interchange: ['INT', 9, 'i'] };
const TS_GROUP = { b: 'Backs', h: 'Halves and hooker', f: 'Forwards', i: 'Interchange' };
function tsData() {
  const d = dash.data('last5_2026'), c = squadClub();
  if (!d || d.status !== 'ok' || !c) return null;
  const mine = d.data.filter(r => r.team === c);
  const games = [...new Map(mine.map(r => [r.game_id, { id: r.game_id, round: r.round, date: r.date, opp: r.opponent, venue: r.venue }])).values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-5);
  const ids = new Set(games.map(g => g.id)), rows = mine.filter(r => ids.has(r.game_id));
  const st = window.nrlTStats;
  if (st.club !== c) { st.club = c; st.game = 'all'; }
  if (st.game !== 'all' && !games.some(g => g.id === st.game)) st.game = 'all';
  const res = tsRows('results_2026') || [];
  games.forEach(g => { const r = res.find(x => x.id === g.id); if (r) { const us = g.venue === 'home' ? +r.home_score : +r.away_score, them = g.venue === 'home' ? +r.away_score : +r.home_score; g.res = (us > them ? 'W' : us < them ? 'L' : 'D') + ' ' + us + '–' + them; } });
  return { c, rows, games, st };
}
const tsShort = r => r.replace('Round ', 'R').replace('Finals Week ', 'FW').replace('Grand Final', 'GF');
const tsRedraw = () => ['team-stats-games', 'team-stats-head', 'team-stats-rows'].forEach(n => dash.draw(n));
dash.draw('team-stats-sub', e => {
  const t = tsData(), c = squadClub();
  if (!t) { e.textContent = dash.data('last5_2026').status === 'error' ? 'Could not load the stats.' : '—'; return; }
  if (!t.games.length) { e.textContent = 'The ' + c + ' have no 2026 games yet: their first season is 2027.'; return; }
  e.textContent = 'Every player who played in the last five 2026 games for the ' + c + ' (' + tsShort(t.games[0].round) + ' to ' + tsShort(t.games[t.games.length - 1].round) + '), from NRL.com match stats, grouped by position. Pick one game, or All 5 for the totals.';
});
dash.draw('team-stats-games', box => {
  box.replaceChildren();
  const t = tsData(); if (!t || !t.games.length) return;
  const chip = (id, top, sub, cls) => {
    const b = mk('button', 'nrl-chip ts-gchip' + (cls ? ' ' + cls : '')); b.type = 'button';
    b.setAttribute('aria-pressed', String(t.st.game === id));
    b.append(mk('b', null, top)); if (sub) b.append(mk('span', null, sub));
    b.onclick = () => { window.nrlTStats.game = id; tsRedraw(); };
    box.append(b);
  };
  chip('all', 'All 5', 'totals');
  t.games.forEach(g => chip(g.id, tsShort(g.round) + ' ' + (g.venue === 'home' ? 'v' : '@') + ' ' + g.opp, g.res || '', g.res ? 'is-' + g.res[0].toLowerCase() : ''));
});
function tsCols(t) { return [['name', 'Player', 'Player', 'Player'], ['pos', 'Pos', 'Pos', 'Position'], ...(t.st.game === 'all' ? [['gp', 'GP', 'Games', 'Games played']] : []), ...TS_COLS.map(([k, s, f]) => [k, s, f, f])]; }
dash.draw('team-stats-head', th => {
  th.replaceChildren();
  const t = tsData(); if (!t || !t.games.length) return;
  const tr = th.insertRow();
  tsCols(t).forEach(([k, short, long, full]) => {
    const h = mk('th'); h.scope = 'col'; h.className = k === 'name' ? 'ts-hname' : k === 'pos' ? 'ts-hpos' : 'n';
    const b = mk('button', 'ts-sort' + (t.st.sort === k ? ' is-on' : '')); b.type = 'button'; b.title = 'Sort by ' + full.toLowerCase();
    b.append(mk('span', 'ts-short', short), mk('span', 'ts-long', long));
    if (t.st.sort === k) h.setAttribute('aria-sort', k === 'name' || k === 'pos' ? 'ascending' : 'descending');
    b.onclick = () => { window.nrlTStats.sort = k; ['team-stats-head', 'team-stats-rows'].forEach(n => dash.draw(n)); };
    h.append(b); tr.append(h);
  });
});
dash.draw('team-stats-rows', tb => {
  tb.replaceChildren();
  const t = tsData(); if (!t || !t.games.length) return;
  const all = t.st.game === 'all', by = new Map();
  t.rows.filter(r => all || r.game_id === t.st.game).forEach(r => {
    const p = by.get(r.player) || { name: r.player, pos: r.position || 'Interchange', gp: 0, t: 0, c: 0, ta: 0, tb: 0 };
    p.gp++; p.t += +r.tries || 0; p.c += +r.conversions || 0; p.ta += +r.try_assists || 0; p.tb += +r.tackle_breaks || 0;
    by.set(r.player, p);
  });
  const k = t.st.sort === 'gp' && !all ? 'pos' : t.st.sort;
  const po = p => (TS_POS[p.pos] || TS_POS.Interchange)[1];
  const list = [...by.values()].sort((a, b) => k === 'name' ? a.name.localeCompare(b.name) : k === 'pos' ? (po(a) - po(b)) || (b.gp - a.gp) || a.name.localeCompare(b.name) : (b[k] - a[k]) || (b.t - a.t) || (b.tb - a.tb) || a.name.localeCompare(b.name));
  const fields = all ? ['gp', 't', 'c', 'ta', 'tb'] : ['t', 'c', 'ta', 'tb'];
  const top = {}; ['t', 'c', 'ta', 'tb'].forEach(f => { top[f] = Math.max(0, ...list.map(p => p[f])); });
  const sq = tsRows('squads') || [], ncol = fields.length + 2;
  let grp = null;
  list.forEach(p => {
    const [ab, , g] = TS_POS[p.pos] || TS_POS.Interchange;
    if (k === 'pos' && g !== grp) {
      grp = g; const hr = tb.insertRow(); hr.className = 'ts-group';
      const hc = hr.insertCell(); hc.colSpan = ncol; hc.textContent = TS_GROUP[g];
    }
    const tr = tb.insertRow();
    const td = tr.insertCell(); td.className = 'ts-name';
    td.append(pname(p.name, t.c));
    const now = sq.find(x => x.player === p.name && x.club === t.c) ? '' : (sq.find(x => x.player === p.name) || {}).club;
    if (now) td.append(mk('span', 'ts-now', 'now ' + now));
    const pc = tr.insertCell(); pc.className = 'ts-pos';
    const pill = mk('span', 'ts-pill is-' + g, ab); pill.title = p.pos; pc.append(pill);
    fields.forEach(f => {
      const c = tr.insertCell(), v = p[f];
      c.className = 'n' + (v ? '' : ' is-zero') + (f !== 'gp' && v && v === top[f] ? ' is-top' : '') + (f === k ? ' is-sort' : '');
      c.textContent = v ? v : '–';
    });
  });
});
dash.draw('team-games', ul => {
  ul.replaceChildren();
  const games = drawRows('draw_2027'), c = squadClub();
  if (!games || !c) { ul.append(mk('li', 'nrl-tgame is-empty', dash.data('draw_2027').status === 'error' ? 'Could not load the draw.' : '—')); return; }
  const now = Date.now() - 3 * 3600e3;
  const next = games.filter(g => (g.home === c || g.away === c) && (isNaN(g.t) || g.t >= now))
    .sort((a, b) => a.round - b.round || (a.t || 0) - (b.t || 0)).slice(0, 5);
  if (!next.length) { ul.append(mk('li', 'nrl-tgame is-empty', 'No upcoming games in the draw for the ' + c + '.')); return; }
  next.forEach(g => {
    const home = g.home === c, opp = home ? g.away : g.home;
    const li = mk('li', 'nrl-tgame'); li.dataset.key = encodeURIComponent(g.id);
    const top = mk('div', 'nrl-tgame-top');
    top.append(mk('span', 'nrl-tgame-rd', 'Round ' + g.round), mk('span', 'nrl-ha ' + (home ? 'is-home' : 'is-away'), home ? 'Home' : 'Away'));
    const vs = mk('div', 'nrl-tgame-vs');
    const bar = mk('i'); bar.style.background = CLUB[opp] || 'var(--nrl-muted)';
    vs.append(mk('span', 'nrl-tgame-at', home ? 'vs' : '@'), bar, mk('b', null, opp));
    const when = isNaN(g.t) ? 'Date TBC' : fmtDay.format(new Date(g.t)) + (g.tbc ? ' · time TBC' : ' · ' + fmtTime.format(new Date(g.t)));
    li.append(top, vs, mk('div', 'nrl-tgame-when', when));
    if (g.venue) li.append(mk('div', 'nrl-tgame-venue', g.venue));
    ul.append(li);
  });
});
dash.draw('team-news-count', el => { const f = nrlTeamNews(); el.textContent = f ? f.length + (f.length === 1 ? ' story' : ' stories') : '—'; });
dash.draw('team-news-list', ul => {
  ul.replaceChildren();
  const f = nrlTeamNews();
  if (!f) { ul.append(mk('li', 'nrl-story', dash.data('news').status === 'error' ? 'Could not load the news.' : '—')); return; }
  if (!f.length) { ul.append(mk('li', 'nrl-story', 'No recent stories about the ' + squadClub() + ' yet.')); return; }
  window.nrlTeamShown('news', f).forEach(r => ul.append(nrlNewsItem(r)));
});
dash.draw('team-moves-count', el => { const f = nrlTeamMoves(); el.textContent = f ? f.length + (f.length === 1 ? ' move' : ' moves') : '—'; });
dash.draw('team-moves-list', ul => {
  ul.replaceChildren();
  const f = nrlTeamMoves();
  if (!f) { ul.append(mk('li', 'nrl-move', dash.data('signings').status === 'error' ? 'Could not load the signings.' : '—')); return; }
  if (!f.length) { ul.append(mk('li', 'nrl-move', 'No moves for the ' + squadClub() + ' yet.')); return; }
  window.nrlTeamShown('moves', f).forEach(r => { if (window.nrlMoveItem) ul.append(window.nrlMoveItem(r)); });
});

// ---------- Teams tab: ins and outs, from the signings tracker ----------
function nrlTeamInOut() {
  const d = dash.data('signings'); if (d.status !== 'ok') return null;
  const c = squadClub(); if (!c) return null;
  const order = (a, b) => (b.date || '').localeCompare(a.date || '');
  // a player released and then signed elsewhere shows once, as his move to the new club
  const key = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
  const signed = d.data.filter(r => r.move === 'Signed');
  const outs = [];
  d.data.filter(r => r.from_club === c && (r.move === 'Signed' || r.move === 'Released' || r.move === 'Retired')).forEach(r => {
    if (r.move !== 'Released') { outs.push(r); return; }
    const next = signed.find(s => key(s.player) === key(r.player) && s.to_club !== c && (s.date || '') >= (r.date || ''));
    if (!next) { outs.push(r); return; }
    if (next.from_club === c) return; // the signing is already listed
    outs.push(Object.assign({}, next, { from_club: c }));
  });
  return {
    // a player who joins after being released elsewhere shows the club that released him
    ins: d.data.filter(r => r.move === 'Signed' && r.to_club === c).map(r => {
      if (r.from_club) return r;
      const rel = d.data.find(x => x.move === 'Released' && key(x.player) === key(r.player) && x.from_club && x.from_club !== c);
      return rel ? Object.assign({}, r, { from_club: rel.from_club }) : r;
    }).sort(order),
    outs: outs.sort(order)
  };
}
const ioDay = new Intl.DateTimeFormat('en-AU', { timeZone: 'UTC', day: 'numeric', month: 'short' });
function nrlIoItem(r, isIn) {
  const li = mk('li', 'nrl-io-item'); li.dataset.key = encodeURIComponent(r.id);
  const top = mk('div', 'nrl-io-top');
  top.append(pname(r.player, isIn ? r.to_club : r.from_club, 'b'));
  if (r.reported === 'yes') top.append(mk('span', 'nrl-badge is-reported', 'Reported'));
  const t = Date.parse((r.date || '') + 'T00:00:00Z');
  if (!isNaN(t)) top.append(mk('span', 'nrl-io-d', ioDay.format(new Date(t))));
  const line = mk('div', 'nrl-io-l');
  const tag = (club) => window.nrlTeamTag ? window.nrlTeamTag(club) : mk('span', null, club);
  const later = (club) => club === 'Chiefs' ? ' · from ' + (r.from_year || 2028) : '';
  if (isIn) {
    if (r.from_club) line.append(mk('span', 'nrl-io-w', 'from'), tag(r.from_club));
    else line.append(mk('span', 'nrl-io-w', 'New signing'));
    if (r.until) line.append(mk('span', 'nrl-io-x', 'until ' + r.until + later(r.to_club)));
  } else if (r.move === 'Retired') line.append(mk('span', 'nrl-io-w', 'Retired'));
  else if (r.move === 'Released') {
    line.append(mk('span', 'nrl-io-w', r.to_club ? 'Released · joins' : 'Released'));
    if (r.to_club) line.append(tag(r.to_club));
  } else {
    line.append(mk('span', 'nrl-io-w', 'to'), tag(r.to_club));
    if (later(r.to_club)) line.append(mk('span', 'nrl-io-x', later(r.to_club).slice(3)));
  }
  li.append(top, line);
  return li;
}
['ins', 'outs'].forEach(k => {
  dash.draw('team-' + k + '-count', el => { const f = nrlTeamInOut(); el.textContent = f ? String(f[k].length) : '—'; });
  dash.draw('team-' + k, ul => {
    ul.replaceChildren();
    const f = nrlTeamInOut();
    if (!f) { ul.append(mk('li', 'nrl-io-item is-empty', dash.data('signings').status === 'error' ? 'Could not load the signings.' : '—')); return; }
    if (!f[k].length) { ul.append(mk('li', 'nrl-io-item is-empty', k === 'ins' ? 'No new players yet.' : 'Nobody has left yet.')); return; }
    f[k].forEach(r => ul.append(nrlIoItem(r, k === 'ins')));
  });
});

// ---------- Teams tab: the club's casualty ward and judiciary record ----------
dash.calc('inj_by_club', {
  title: 'Casualty ward by club',
  description: "Players on NRL.com's casualty ward for each club with at least one.",
  inputs: ['injuries'],
  fn: (injuries) => [...new Set(injuries.map(r => r.club))].map(club => ({ club, players: injuries.filter(r => r.club === club).length }))
});
const whereEnc = (v) => String(v).replace(/%/g, '%25').replace(/&/g, '%26').replace(/=/g, '%3D');
// one club's figure from a by-club source, marked to its row; a club with no row shows 0
function teamFigure(el, id, field, fmt) {
  el.replaceChildren();
  const d = dash.data(id), c = squadClub();
  if (d.status !== 'ok' || !d.data || !c) { el.textContent = '—'; return; }
  const row = d.data.find(r => r.club === c);
  if (!row) { el.textContent = fmt ? fmt(0) : '0'; return; }
  const s = mk('span', null, fmt ? fmt(row[field]) : String(row[field]));
  s.dataset.source = id; s.dataset.field = field; s.dataset.where = 'club=' + whereEnc(c);
  el.append(s);
}
dash.draw('team-inj-count', el => teamFigure(el, 'inj_by_club', 'players'));
dash.draw('team-jud-charges', el => teamFigure(el, 'jud_by_club', 'charges'));
dash.draw('team-jud-suspensions', el => teamFigure(el, 'jud_by_club', 'suspensions'));
dash.draw('team-jud-games', el => teamFigure(el, 'jud_by_club', 'games'));
dash.draw('team-jud-fines', el => teamFigure(el, 'jud_by_club', 'fines', v => '$' + d3.format(',')(+v || 0)));
// Birthdays in the next 7 days (today included), Sydney time: every squad player with a birth date, and the head coach
function sydToday() {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).split('-').map(Number);
  return new Date(Date.UTC(p[0], p[1] - 1, p[2]));
}
function nextBirthday(dob, today) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob || ''); if (!m) return null;
  const y = +m[1], mo = +m[2] - 1, d = +m[3];
  let yr = today.getUTCFullYear();
  // 29 February birthdays fall on 28 February in other years
  const on = (Y) => { const leap = (Y % 4 === 0 && Y % 100 !== 0) || Y % 400 === 0; return new Date(Date.UTC(Y, mo, mo === 1 && d === 29 && !leap ? 28 : d)); };
  let next = on(yr); if (next < today) next = on(++yr);
  return { date: next, days: Math.round((next - today) / 864e5), age: yr - y };
}
dash.draw('team-bdays', ul => {
  ul.replaceChildren();
  const sq = dash.data('squads'), ps = dash.data('player_stats'), co = dash.data('coaches'), c = squadClub();
  if ([sq, ps, co].some(d => d.status === 'error')) { ul.append(mk('li', 'is-empty', 'Could not load the birthdays.')); return; }
  if ([sq, ps, co].some(d => d.status !== 'ok') || !c) { ul.append(mk('li', 'is-empty', '—')); return; }
  const today = sydToday(), dob = new Map(ps.data.map(r => [r.player, r.dob])), list = [];
  sq.data.filter(r => r.club === c && !r.leaving_to).forEach(r => { const b = nextBirthday(dob.get(r.player), today); if (b && b.days < 7) list.push({ ...b, name: r.player, player: true }); });
  const coach = co.data.find(r => r.club === c);
  if (coach) { const b = nextBirthday(coach.dob, today); if (b && b.days < 7) list.push({ ...b, name: coach.coach, role: 'Head coach' }); }
  if (!list.length) { ul.append(mk('li', 'is-empty', 'No ' + c + ' birthdays in the next 7 days.')); return; }
  const fmt = new Intl.DateTimeFormat('en-AU', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
  list.sort((a, b) => a.days - b.days || a.name.localeCompare(b.name)).forEach(b => {
    const li = mk('li', b.days === 0 ? 'is-today' : null);
    const when = mk('span', 'bd-when', b.days === 0 ? 'Today' : b.days === 1 ? 'Tomorrow' : fmt.format(b.date));
    const who = mk('span', 'bd-who'); who.append(b.player ? pname(b.name, c) : mk('b', null, b.name));
    if (b.role) who.append(mk('span', 'bd-role', b.role));
    li.append(when, who, mk('span', 'bd-age', (b.days === 0 ? 'Turns ' : 'Turning ') + b.age));
    ul.append(li);
  });
});
// Home: every club's players and head coaches whose birthday is today (Sydney time); the section hides when there are none
dash.draw('home-bdays', ul => {
  ul.replaceChildren();
  const sec = ul.closest('.hm-bday'), home = document.getElementById('home');
  const show = (on) => { sec.classList.toggle('is-none', !on); if (home) home.classList.toggle('has-bday', on); };
  const sq = dash.data('squads'), ps = dash.data('player_stats'), co = dash.data('coaches');
  if ([sq, ps, co].some(d => d.status !== 'ok')) { show(false); return; }
  const today = sydToday(), dob = new Map(ps.data.map(r => [r.player, r.dob])), list = [];
  sq.data.filter(r => !r.leaving_to).forEach(r => { const b = nextBirthday(dob.get(r.player), today); if (b && b.days === 0) list.push({ ...b, name: r.player, club: r.club, player: true }); });
  co.data.forEach(r => { const b = nextBirthday(r.dob, today); if (b && b.days === 0) list.push({ ...b, name: r.coach, club: r.club, role: 'Head coach' }); });
  const foot = document.getElementById('hm-bday-foot'), panel = document.getElementById('hm-bday-panel');
  if (!list.length) { show(false); if (foot && window.nrlBdayTools) window.nrlBdayTools([], foot, panel); return; }
  list.sort((a, b) => a.club.localeCompare(b.club) || a.name.localeCompare(b.name));
  // Story / Post / Caption (the website hides these buttons)
  if (foot && panel && window.nrlBdayTools) window.nrlBdayTools(list.map(b => ({ name: b.name, club: b.club, age: b.age, role: b.role })), foot, panel);
  list.forEach(b => {
    const li = mk('li'), who = mk('span', 'hb-who');
    who.append(b.player ? pname(b.name, b.club) : mk('b', null, b.name));
    const meta = mk('span', 'hb-meta'); meta.append(clubDot(b.club), document.createTextNode(b.club + (b.role ? ' head coach' : '') + ' · turns ' + b.age));
    li.append(who, meta); ul.append(li);
  });
  show(true);
});
dash.draw('team-inj-list', ul => {
  ul.replaceChildren();
  const d = dash.data('injuries'), c = squadClub();
  if (d.status !== 'ok' || !c) { ul.append(mk('li', 'is-empty', d.status === 'error' ? 'Could not load the casualty ward.' : '—')); return; }
  const list = d.data.filter(r => r.club === c);
  if (!list.length) { ul.append(mk('li', 'is-empty', 'No reported injuries for the ' + c + '.')); return; }
  list.forEach(r => { const li = mk('li'); li.dataset.key = encodeURIComponent(r.id); li.append(pname(r.player, r.club, 'b'), mk('span', null, r.injury + ' · ' + r.expected_return)); ul.append(li); });
});
dash.draw('team-jud-rows', tb => {
  tb.replaceChildren();
  const d = dash.data('judiciary'), c = squadClub();
  const note = (t) => { const td = tb.insertRow().insertCell(); td.colSpan = 4; td.className = 'muted'; td.textContent = t; };
  if (d.status !== 'ok' || !c) { note(d.status === 'error' ? 'Could not load the judiciary report.' : '—'); return; }
  const list = d.data.filter(r => r.club === c);
  if (!list.length) { note('No charges for the ' + c + ' in 2026.'); return; }
  list.forEach(r => {
    const tr = tb.insertRow(); tr.dataset.key = encodeURIComponent(r.id);
    [[r.player, 'win'], [r.stage, 'muted'], [r.offence, ''], [r.penalty, r.outcome === 'Suspension' ? 'neg' : r.outcome === 'Warning' ? 'muted' : '']]
      .forEach(([v, cls], i) => { const td = tr.insertCell(); if (i === 0) td.append(pname(v, r.club)); else td.textContent = v; if (cls) td.className = cls; });
  });
});

// ---------- previous seasons (NRL and NRLW) ----------
function seasonModule(cfg) {
  const p = cfg.p;
  const season = () => String(dash.params()[cfg.param] || cfg.def);
  dash.calc(cfg.view, {
    title: cfg.title,
    description: cfg.description,
    inputs: [cfg.ladder, cfg.finals, cfg.awards],
    fn: (ladder, finals, awards) => {
      const s = String(dash.params()[cfg.param] || cfg.def);
      const lad = ladder.filter(r => String(r.season) === s).sort((a, b) => +a.pos - +b.pos);
      const gf = finals.find(r => String(r.season) === s && r.id === 'GF') || {};
      const aw = (name) => awards.find(r => String(r.season) === s && r.award === name) || {};
      const first = lad[0] || {}, last = lad[lad.length - 1] || {};
      const m = aw(cfg.medal);
      return [{
        season: s, premier: gf.winner || null, runner_up: gf.loser || null, gf_w: gf.winner_score || null, gf_l: gf.loser_score || null, gf_venue: gf.venue || null,
        minor: first.team || null, minor_pts: first.pts || null, minor_pd: first.pd || null,
        dally: aw('Dally M Medal').winner || null, dally_club: aw('Dally M Medal').club || null,
        medal: m.winner || null, medal_note: [m.club, m.detail].filter(Boolean).join(' · ') || null,
        spoon: last.team || null, spoon_won: last.won || null, spoon_played: last.played || null
      }];
    }
  });
  const sv = (f) => { const d = dash.data(cfg.view); return d.status === 'ok' && d.data && d.data[0] ? d.data[0][f] : null; };
  [['yr-title', 'season'], ['premier', 'premier'], ['runnerup', 'runner_up'], ['gfw', 'gf_w'], ['gfl', 'gf_l'], ['gfv', 'gf_venue'],
   ['t-premier', 'premier'], ['t-minor', 'minor'], ['t-minor-pts', 'minor_pts'], ['t-dallym', 'dally'], ['t-dallym-club', 'dally_club'],
   ['t-medal', 'medal'], ['t-medal-note', 'medal_note'], ['t-spoon', 'spoon'], ['t-spoon-w', 'spoon_won'], ['t-spoon-p', 'spoon_played']
  ].forEach(([name, f]) => dash.draw(p + name, el => {
    const v = sv(f), who = !p && (f === 'dally' || f === 'medal');
    if (who && v) el.replaceChildren(pname(v, f === 'dally' ? sv('dally_club') : String(sv('medal_note') || '').split(' · ')[0]));
    else text(el, v);
  }));
  dash.draw(p + 't-minor-pd', el => { const v = sv('minor_pd'); text(el, v == null ? null : signed(v)); });

  dash.draw(p + 'year-chips', el => {
    const d = dash.data(cfg.ladder);
    el.replaceChildren();
    if (d.status !== 'ok') { el.textContent = '—'; return; }
    const cur = season();
    [...new Set(d.data.map(r => String(r.season)))].sort((a, b) => b - a).forEach(y => {
      const b = mk('button', 'nrl-chipbtn', y); b.type = 'button';
      b.setAttribute('aria-pressed', String(y === cur));
      b.onclick = () => dash.setParams({ [cfg.param]: y });
      el.append(b);
    });
  });
  const rowsFor = (id) => {
    const d = dash.data(id);
    if (d.status !== 'ok') return { status: d.status, rows: null };
    const s = season();
    return { status: 'ok', rows: d.data.filter(r => String(r.season) === s) };
  };
  dash.draw(p + 'ladder-chart', el => {
    const d = rowsFor(cfg.ladder), f = rowsFor(cfg.finals);
    el.replaceChildren();
    if (d.status === 'error') { el.textContent = 'The ladder could not be loaded.'; return; }
    if (d.status !== 'ok') { el.textContent = '—'; return; }
    const rows = d.rows.map(r => ({ ...r, pos: +r.pos, pts: +r.pts, pd: +r.pd, won: +r.won, lost: +r.lost, drawn: +r.drawn })).sort((a, b) => a.pos - b.pos);
    const finalists = new Set((f.rows || []).flatMap(r => [r.winner, r.loser]));
    const cut = finalists.size || 8;
    const W = Math.max(280, el.clientWidth), rowH = 24, top = 4;
    const H = rows.length * rowH + top + 4;
    const svg = d3.select(el).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', 'Competition points by team, ' + season() + ' final ladder');
    const labels = svg.append('g');
    labels.selectAll('text').data(rows).join('text').attr('y', (r, i) => top + i * rowH + rowH / 2).attr('dy', '0.35em').text(r => r.pos + '. ' + r.team);
    let left = 0; labels.selectAll('text').each(function () { left = Math.max(left, this.getComputedTextLength()); });
    left += 10;
    labels.selectAll('text').attr('x', left - 8).attr('text-anchor', 'end');
    const right = 34;
    const x = d3.scaleLinear().domain([0, d3.max(rows, r => r.pts) || 1]).range([left, W - right]);
    const tip = d3.select(el).append('div').attr('class', 'nrl-tip').style('display', 'none');
    svg.append('g').selectAll('rect').data(rows).join('rect')
      .attr('x', left).attr('y', (r, i) => top + i * rowH + 4).attr('height', rowH - 8)
      .attr('width', r => Math.max(0, x(r.pts) - left)).attr('rx', 2)
      .style('fill', r => CLUB[r.team] || 'var(--nrl-accent)').style('fill-opacity', r => r.pos <= cut ? 1 : 0.35)
      .on('pointerenter pointermove', (ev, r) => {
        tip.style('display', null).text(`${r.team}: ${r.pts} pts · ${r.won}–${r.drawn ? r.drawn + '–' : ''}${r.lost} · PD ${signed(r.pd)}`);
        const [mx, my] = d3.pointer(ev, el);
        const tw = tip.node().offsetWidth;
        tip.style('left', Math.min(Math.max(0, mx + 12), el.clientWidth - tw) + 'px').style('top', (my + 12) + 'px');
      })
      .on('pointerleave', () => tip.style('display', 'none'));
    svg.append('g').selectAll('text').data(rows).join('text').attr('class', 'val')
      .attr('x', r => x(r.pts) + 4).attr('y', (r, i) => top + i * rowH + rowH / 2).attr('dy', '0.35em').text(r => r.pts);
    if (cut < rows.length) svg.append('line').attr('x1', left).attr('x2', W - right).attr('y1', top + cut * rowH).attr('y2', top + cut * rowH)
      .style('stroke', 'var(--nrl-muted)').style('stroke-dasharray', '3 3');
  });
  const rowsInto = (tbody, id, keys, cols, decorate) => {
    const d = rowsFor(id);
    tbody.replaceChildren();
    if (d.status !== 'ok') {
      const td = tbody.insertRow().insertCell(); td.colSpan = cols.length; td.className = 'muted';
      td.textContent = d.status === 'error' ? 'Could not load this table.' : '—';
      return;
    }
    d.rows.forEach((r, i) => {
      const tr = tbody.insertRow();
      tr.dataset.key = keys.map(k => encodeURIComponent(r[k])).join(',');
      cols.forEach(c => { const td = tr.insertCell(); td.textContent = r[c.f] == null ? '' : r[c.f]; if (c.cls) td.className = c.cls; });
      if (decorate) decorate(tr, r, i);
    });
  };
  dash.draw(p + 'ladder-rows', tb => {
    const f = rowsFor(cfg.finals);
    const cut = new Set((f.rows || []).flatMap(r => [r.winner, r.loser])).size || 8;
    rowsInto(tb, cfg.ladder, ['season', 'team'], [
      { f: 'pos', cls: 'n' }, { f: 'team', cls: 'win' }, { f: 'played', cls: 'n' }, { f: 'won', cls: 'n' }, { f: 'drawn', cls: 'n' }, { f: 'lost', cls: 'n' },
      { f: 'pd', cls: 'n' }, { f: 'pts', cls: 'n' }, { f: 'finish', cls: 'muted' }
    ], (tr, r) => {
      const pd = tr.cells[6]; pd.textContent = signed(r.pd); pd.classList.add(+r.pd >= 0 ? 'pos' : 'neg');
      if (+r.pos === cut) tr.className = 'cut';
      dotCell(tr.cells[1], r.team);
    });
  });
  dash.draw(p + 'finals-rows', tb => rowsInto(tb, cfg.finals, ['season', 'id'], [
    { f: 'stage', cls: 'muted' }, { f: 'winner', cls: 'win' }, { f: 'winner_score', cls: 'n win' }, { f: 'loser_score', cls: 'n' }, { f: 'loser' }, { f: 'venue', cls: 'muted' }
  ], (tr, r) => { dotCell(tr.cells[1], r.winner); dotCell(tr.cells[4], r.loser); }));
  dash.draw(p + 'award-rows', tb => rowsInto(tb, cfg.awards, ['season', 'award'], [
    { f: 'award', cls: 'muted' }, { f: 'winner', cls: 'win' }, { f: 'club' }, { f: 'detail', cls: 'muted' }
  ], (tr, r) => dotCell(tr.cells[2], r.club)));
}
seasonModule({ p: '', ladder: 'ladder', finals: 'finals', awards: 'awards', view: 'season_view', param: 'season', def: '2026', medal: 'Clive Churchill Medal',
  title: 'Chosen NRL season summary', description: 'Premier, runner-up, grand final, minor premier, Dally M, Clive Churchill and wooden spoon for the NRL season picked under Previous years.' });

// ---------- news ----------
window.nrlNews = window.nrlNews || { team: '', limit: 10 };
function nrlNewsRows() {
  const d = dash.data('news');
  if (d.status !== 'ok') return null;
  let rows = d.data.map(r => ({ ...r, teamList: (r.teams || '').split(';').map(t => t.trim()).filter(Boolean) }));
  const isW = (r) => r.league ? r.league === 'NRLW' : /NRLW|Women/i.test(r.headline || '');
  rows = rows.filter(r => window.nrlUI.league === 'nrlw' ? isW(r) : !isW(r));
  return rows.sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.id.localeCompare(b.id));
}
function nrlNewsFiltered() {
  const all = nrlNewsRows();
  if (!all) return null;
  const t = window.nrlNews.team;
  return t ? all.filter(r => r.teamList.includes(t)) : all;
}
function nrlNewsMore() {
  const f = nrlNewsFiltered();
  document.querySelectorAll('#news-more').forEach(b => { b.hidden = !f || f.length <= window.nrlNews.limit; });
}
document.querySelectorAll('#news-more').forEach(b => b.addEventListener('click', () => { window.nrlNews.limit += 10; dash.draw('news-list'); nrlNewsMore(); }));
dash.onData(() => nrlNewsMore());
dash.draw('news-team', sel => {
  const all = nrlNewsRows();
  const counts = {};
  (all || []).forEach(r => r.teamList.forEach(t => { counts[t] = (counts[t] || 0) + 1; }));
  sel.replaceChildren(new Option((window.nrlUI.league === 'nrlw' ? 'All NRLW news' : 'All NRL news') + (all ? ' (' + all.length + ')' : ''), ''),
    ...Object.keys(CLUB).sort().map(c => new Option(c + ' (' + (counts[c] || 0) + ')', c)));
  sel.value = window.nrlNews.team;
  sel.onchange = () => { window.nrlNews.team = sel.value; window.nrlNews.limit = 10; ['news-list', 'news-count'].forEach(n => dash.draw(n)); nrlNewsMore(); };
});
dash.draw('news-league', el => { el.textContent = window.nrlUI.league === 'nrlw' ? 'NRLW' : 'NRL'; });
dash.draw('news-count', el => { const f = nrlNewsFiltered(); el.textContent = f ? f.length + (f.length === 1 ? ' story' : ' stories') : '—'; });
const fmtNewsDay = d3.utcFormat('%a %-d %b');
function nrlNewsItem(r) {
  const li = mk('li', 'nrl-story');
  const meta = mk('div', 'nrl-story-meta');
  meta.append(mk('span', 'nrl-src ' + (r.source === 'NRL.com' ? 'is-nrl' : 'is-code'), r.source));
  const t = Date.parse((r.date || '') + 'T00:00:00Z');
  meta.append(mk('span', null, isNaN(t) ? '' : (r.date_exact === 'yes' ? '' : 'Seen ') + fmtNewsDay(new Date(t))));
  const hd = mk('details', 'nrl-story-more');
  const sm = mk('summary'); sm.append(mk('span', 'hd', r.headline)); hd.append(sm);
  const body = mk('div', 'nrl-story-body');
  if (r.summary) body.append(mk('p', 'nrl-story-sum', r.summary));
  if (/^https:\/\//.test(r.url || '')) { const a = mk('a', 'nrl-story-link', 'Read the full story on ' + (r.source || 'the source') + ' ↗'); a.href = r.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; body.append(a); }
  hd.append(body);
  const chips = mk('div', 'nrl-chips');
  (r.teamList.length ? r.teamList : ['General']).forEach(tm => {
    // the club label from the Teams tab, as on the signings
    const c = mk('span', 'nrl-team-tag', tm), hex = CLUB[tm];
    if (hex) { c.style.setProperty('--team', hex); c.style.setProperty('--team-ink', teamInk(hex)); } else c.classList.add('is-other');
    chips.append(c);
  });
  const foot = mk('div', 'nrl-story-foot');
  const ig = mk('button', 'nrl-ig-btn'); ig.type = 'button';
  ig.setAttribute('aria-label', 'Make an Instagram story graphic for: ' + (r.headline || 'this story'));
  const igIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); igIcon.setAttribute('viewBox', '0 0 24 24'); igIcon.setAttribute('aria-hidden', 'true');
  igIcon.innerHTML = '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1"/>';
  ig.append(igIcon, mk('span', null, 'Story graphic'));
  const panel = mk('div', 'nrl-ig-panel'); panel.hidden = true;
  ig.addEventListener('click', () => {
    if (!panel.hidden) { panel.hidden = true; panel.replaceChildren(); return; }
    panel.hidden = false;
    if (window.nrlStoryGraphic) window.nrlStoryGraphic(r, panel);
  });
  foot.append(chips, ig);
  li.append(meta, hd, foot, panel);
  return li;
}
dash.draw('news-list', ul => {
  ul.replaceChildren();
  const f = nrlNewsFiltered();
  if (!f) { ul.append(mk('li', 'nrl-story', dash.data('news').status === 'error' ? 'Could not load the news.' : '—')); return; }
  if (!f.length) { ul.append(mk('li', 'nrl-story', window.nrlNews.team ? 'No recent stories about the ' + window.nrlNews.team + ' yet.' : 'No recent stories yet.')); return; }
  f.slice(0, window.nrlNews.limit).forEach(r => ul.append(nrlNewsItem(r)));
});

// ---------- navigation: league switch + bottom menu ----------
function paneId(section, league) {
  if (['home', 'origin', 'news-pane', 'teams', 'compare', 'more', 'play', 'hilo', 'squadgame', 'coachgame', 'grid', 'scoreg', 'venueg', 'conn', 'originpick', 'ladderpred', 'guess', 'pickteam', 'coaches', 'venues', 'glossary', 'tcompare', 'career'].includes(section)) return section;
  return (league === 'nrlw' ? 'w-' : '') + section;
}
// tabs that live under More: the More button stays lit while one of them is open
const NRL_MORE = ['more', 'origin', 'previous', 'compare', 'coaches', 'venues', 'glossary', 'tcompare'];
// games and pickers live under Play: the Play button stays lit while one is open
const NRL_PLAY = ['play', 'hilo', 'squadgame', 'coachgame', 'grid', 'scoreg', 'venueg', 'conn', 'originpick', 'ladderpred', 'guess', 'pickteam', 'career'];
function nrlShow(push) {
  const { section, league } = window.nrlUI;
  const id = paneId(section, league);
  document.querySelectorAll('.nrl-pane').forEach(p => { p.hidden = p.id !== id; });
  const inMore = NRL_MORE.includes(section), inPlay = NRL_PLAY.includes(section);
  document.querySelectorAll('.nrl-nav').forEach(t => { t.setAttribute('aria-selected', String(t.dataset.tab === section || (t.dataset.tab === 'more' && inMore) || (t.dataset.tab === 'play' && inPlay))); });
  document.querySelectorAll('.nrl-lg').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.league === league)); });
  if (push) dash.setLink(id);
}
document.querySelectorAll('.nrl-nav, .nrl-mlink, .nrl-back, .hm-dg, .hm-tile, .hm-chip, .hm-g').forEach(t => t.addEventListener('click', () => {
  window.nrlUI.section = t.dataset.tab;
  nrlShow(true); window.scrollTo({ top: 0 });
}));
document.querySelectorAll('.nrl-lg').forEach(b => b.addEventListener('click', () => {
  window.nrlUI.league = b.dataset.league; window.nrlNews.team = ''; window.nrlNews.limit = 10;
  nrlShow(true); ['news-league', 'news-team', 'news-count', 'news-list'].forEach(n => dash.draw(n)); nrlNewsMore();
}));
// always open on the Home tab, whatever tab was open last time or is in the link,
// except a shared Pick your team link: #pickteam, or #pickteam-bears to open it on one club
(function () {
  window.nrlUI.league = 'nrl'; window.nrlUI.section = 'home';
  const m = /^#pickteam(?:-([a-z-]+))?$/.exec((location.hash || '').toLowerCase());
  if (m) { window.nrlUI.section = 'pickteam'; window.nrlPickSlug = m[1] || ''; }
  nrlShow(!!(location.hash || '').slice(1));
})();
window.addEventListener('beforeprint', () => { document.querySelectorAll('.nrl-pane').forEach(p => { p.hidden = false; }); });
window.addEventListener('afterprint', () => nrlShow(false));

// ---------- home page: five newest NRL stories ----------
dash.draw('home-news', ul => {
  ul.replaceChildren();
  const d = dash.data('news');
  if (d.status !== 'ok') { ul.append(mk('li', 'nrl-story', d.status === 'error' ? 'Could not load the news.' : '—')); return; }
  const fav = favTeam();
  const rows = d.data.filter(r => (r.league || 'NRL') === 'NRL')
    .filter(r => !fav || (r.teams || '').split(';').map(s => s.trim()).includes(fav))
    .filter(r => (r.teams || '').split(';').filter(t => t.trim()).length <= 3) // round-ups tagging lots of clubs stay on the News tab
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.id.localeCompare(b.id)).slice(0, 3);
  if (!rows.length) { ul.append(mk('li', 'nrl-story', fav ? 'No recent stories about the ' + fav + ' yet.' : 'No recent stories yet.')); return; }
  rows.forEach(r => {
    const li = mk('li', 'nrl-story');
    const meta = mk('div', 'nrl-story-meta');
    meta.append(mk('span', 'nrl-src ' + (r.source === 'NRL.com' ? 'is-nrl' : 'is-code'), r.source));
    const t = Date.parse((r.date || '') + 'T00:00:00Z');
    meta.append(mk('span', null, isNaN(t) ? '' : (r.date_exact === 'yes' ? '' : 'Seen ') + fmtNewsDay(new Date(t))));
    const hd = mk('details', 'nrl-story-more');
    const sm = mk('summary'); sm.append(mk('span', 'hd', r.headline)); hd.append(sm);
    const body = mk('div', 'nrl-story-body');
    if (r.summary) body.append(mk('p', 'nrl-story-sum', r.summary));
    if (/^https:\/\//.test(r.url || '')) { const a = mk('a', 'nrl-story-link', 'Read the full story on ' + (r.source || 'the source') + ' ↗'); a.href = r.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; body.append(a); }
    hd.append(body);
    const chips = mk('div', 'nrl-chips');
    const tms = (r.teams || '').split(';').map(s => s.trim()).filter(Boolean);
    if (tms.length > 3) {
      // more than three clubs: a coloured circle for each, named on hover and for screen readers
      chips.classList.add('is-dots');
      tms.forEach(tm => {
        const c = mk('span', 'nrl-team-dot');
        c.style.setProperty('--team', CLUB[tm] || 'var(--nrl-muted)');
        c.title = tm; c.setAttribute('role', 'img'); c.setAttribute('aria-label', tm);
        chips.append(c);
      });
      chips.append(mk('span', 'nrl-dots-n', tms.length + ' clubs'));
    } else tms.forEach(tm => {
      const c = mk('span', 'nrl-team-tag', tm), hex = CLUB[tm];
      if (hex) { c.style.setProperty('--team', hex); c.style.setProperty('--team-ink', teamInk(hex)); } else c.classList.add('is-other');
      chips.append(c);
    });
    li.append(meta, hd, chips); ul.append(li);
  });
});
document.querySelectorAll('#home-news-all').forEach(b => b.addEventListener('click', () => {
  // open the News tab filtered to my team, if one is picked
  window.nrlNews.team = favTeam(); window.nrlNews.limit = 10;
  ['news-team', 'news-list', 'news-count'].forEach(n => dash.draw(n)); nrlNewsMore();
  const nav = document.getElementById('nav-news'); if (nav) nav.click();
}));

/* ---------- Teams tab: player pop-up with bio and 2026 per-match stats (Zero Tackle) ---------- */
(function () {
  const dlg = document.getElementById('player-pop');
  if (!dlg) return;
  let cur = null, opener = null;
  const num = v => v === '' || v == null ? null : +v;
  const rowsOf = id => { const d = dash.data(id); return d.status === 'ok' ? d.data : null; };
  const age = dob => {
    const b = new Date(dob + 'T00:00:00'); if (isNaN(b)) return null;
    const n = new Date(); let a = n.getFullYear() - b.getFullYear();
    if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
    return a;
  };
  const fmtDob = dob => { const b = new Date(dob + 'T00:00:00'); return isNaN(b) ? '' : b.toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' }); };
  const one = v => (Math.round(v * 10) / 10).toLocaleString('en-AU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  // [label, total column, best-game column, per-match base]
  const STATS = [
    ['Points', 'p', 'hi_p'], ['Tries', 't', 'hi_t'], ['Goals', 'g', 'hi_g'], ['Minutes', 'mins', null],
    ['Runs', 'ar', 'hi_ar'], ['Run metres', 'arm', 'hi_arm'], ['Line breaks', 'lb', 'hi_lb'], ['Line break assists', 'lba', null],
    ['Try assists', 'ta', 'hi_ta'], ['Offloads', 'ol', 'hi_ol'], ['Tackle breaks', 'tb', 'hi_tb'], ['Tackles', 'tk', 'hi_tk'],
    ['Missed tackles', 'mt', null], ['Kick metres', 'km', 'hi_km', 'log_games'], ['Errors', 'er', null], ['Penalties', 'pe', null]
  ];
  function fact(dl, k, v) { if (!v) return; const d = mk('div', 'pp-fact'); d.append(mk('dt', null, k), mk('dd', null, v)); dl.append(d); }
  function render(box) {
    box.replaceChildren();
    if (!cur) return;
    const hd = mk('div', 'pp-head'), head = mk('div', 'pp-head-txt'); head.id = 'pp-title';
    const x = mk('button', 'pp-close', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = () => close();
    hd.append(head, x);
    const body = mk('div', 'pp-body');
    box.append(hd, body);
    const sq = cur.row, hex = CLUB[sq.club] || 'var(--nrl-accent)';
    box.style.setProperty('--team', hex);
    const ps = rowsOf('player_stats'), st = ps && ps.find(r => r.player === sq.player);
    const tag = sq.club ? (window.nrlTeamTag ? window.nrlTeamTag(sq.club) : mk('span', null, sq.club)) : mk('span');
    const pos = (st && (st.position || st.pos_2026)) || '';
    head.append(mk('h2', 'pp-name', sq.player));
    const sub = mk('div', 'pp-sub'); sub.append(tag); if (pos) sub.append(mk('span', null, pos)); head.append(sub);
    if (!ps) { body.append(mk('p', 'pp-note', dash.data('player_stats').status === 'error' ? 'Could not load the player stats.' : 'Loading…')); return; }
    // bio
    const dl = mk('dl', 'pp-facts');
    const a = st && st.dob ? age(st.dob) : null;
    fact(dl, 'Age', a != null ? a + ' (born ' + fmtDob(st.dob) + ')' : '');
    fact(dl, 'Height', st && st.height_cm ? st.height_cm + ' cm' : '');
    fact(dl, 'Weight', st && st.weight_kg ? st.weight_kg + ' kg' : '');
    fact(dl, 'Born in', st && st.birthplace);
    fact(dl, 'Eligible for', st && st.eligibility);
    const end = +sq.last_year, opt = window.nrlOptTxt ? window.nrlOptTxt(sq) : '';
    if (!sq.id) fact(dl, '2027', 'Not in a 2027 NRL squad');
    else fact(dl, 'Contract', (sq.club + ': ' + (+sq.first_year > 2027 ? 'from ' + sq.first_year + ', ' : '') + (end ? 'until the end of ' + end : 'end year not reported')) + (opt ? ' · ' + opt : '') + (sq.leaving_to ? ' · leaving for the ' + sq.leaving_to : ''));
    body.append(dl);
    // signings, casualty ward, judiciary
    const notes = mk('ul', 'pp-notes');
    const sg = rowsOf('signings'), mv = sg && sg.filter(r => r.player === sq.player).sort((x, y) => (y.date || '').localeCompare(x.date || ''))[0];
    if (mv) notes.append(mk('li', null, 'Latest move: ' + mv.move + (mv.from_club && mv.to_club && mv.from_club !== mv.to_club ? ', ' + mv.from_club + ' → ' + mv.to_club : '') + (mv.until ? ', until ' + mv.until : '') + (mv.reported === 'yes' ? ' (reported)' : '')));
    const inj = rowsOf('injuries'), ij = inj && inj.find(r => r.player === sq.player);
    if (ij) notes.append(mk('li', 'is-warn', 'Casualty ward: ' + ij.injury + (ij.expected_return ? ', expected back ' + ij.expected_return : '')));
    const jd = rowsOf('judiciary'), js = jd && jd.filter(r => r.player === sq.player);
    if (js && js.length) {
      const g = js.reduce((s, r) => s + (+r.games || 0), 0), f = js.reduce((s, r) => s + (+r.fine_aud || 0), 0);
      notes.append(mk('li', null, '2026 judiciary: ' + js.length + (js.length === 1 ? ' charge' : ' charges') + (g ? ', ' + g + (g === 1 ? ' game' : ' games') + ' banned' : '') + (f ? ', $' + f.toLocaleString('en-AU') + ' in fines' : '')));
    }
    if (notes.children.length) body.append(notes);
    // 2026 stats
    const gp = st ? num(st.gp) : null;
    const sec = mk('div', 'pp-stats');
    const h = mk('h3', null, '2026 season'); sec.append(h);
    if (!gp) {
      sec.append(mk('p', 'pp-note', st && st.zt_slug ? "Didn't play an NRL game in 2026." : 'No NRL stats on record for 2026.'));
      body.append(sec); return;
    }
    const fin = num(st.finals_gp) || 0;
    sec.append(mk('p', 'pp-line', gp + (gp === 1 ? ' game' : ' games') + (fin ? ' (including ' + fin + ' finals)' : '') + (st.team_2026 && st.team_2026 !== sq.club ? ' for the ' + st.team_2026 : '') + ' · ' + Math.round(num(st.mins) / gp) + ' minutes a game'));
    const wrap = mk('div', 'pp-tablewrap');
    const tb = mk('table', 'pp-table');
    const thr = mk('tr'); ['', 'Season', 'Best game'].forEach((t, i) => { const th = mk('th', i ? 'n' : null, t); th.scope = 'col'; thr.append(th); });
    const thead = mk('thead'); thead.append(thr); tb.append(thead);
    const tbody = mk('tbody');
    STATS.forEach(([lab, k, hk, base]) => {
      if (k === 'mins') return;
      const tot = num(st[k]); if (tot == null) return;
      const den = base ? num(st[base]) : gp; if (!den) return;
      const tr = mk('tr'); const th = mk('th', null, lab); th.scope = 'row'; tr.append(th);
      tr.append(mk('td', 'n', tot.toLocaleString('en-AU')));
      const hi = hk ? num(st[hk]) : null, td = mk('td', 'n pp-hi');
      if (hi) { td.append(mk('b', null, hi.toLocaleString('en-AU')), mk('span', null, st[hk + '_vs'] || '')); } else td.textContent = hk ? '—' : '';
      tr.append(td); tbody.append(tr);
    });
    tb.append(tbody); wrap.append(tb); sec.append(wrap);
    sec.append(mk('p', 'pp-src', 'Stats from Zero Tackle. Season totals include finals; best games are from the regular season. Kick metres are regular season only.'));
    body.append(sec);
  }
  // Quick view: the bio grows out of the name you tapped, and shrinks back into it when closed
  const still = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let anim = null;
  function fromTo(el) {
    const a = el && el.isConnected ? el.getBoundingClientRect() : null, d = dlg.getBoundingClientRect();
    if (!a || !a.width || !d.width) return null;
    const sx = Math.max(0.08, a.width / d.width), sy = Math.max(0.04, a.height / d.height);
    return `translate(${a.left + a.width / 2 - (d.left + d.width / 2)}px, ${a.top + a.height / 2 - (d.top + d.height / 2)}px) scale(${sx}, ${sy})`;
  }
  function grow() {
    if (still() || !dlg.animate) return;
    const t = fromTo(opener); if (!t) return;
    if (anim) anim.cancel();
    anim = dlg.animate([{ transform: t, opacity: 0.4, borderRadius: '12px' }, { transform: 'none', opacity: 1, borderRadius: '18px' }], { duration: 340, easing: 'cubic-bezier(.2,.85,.25,1)' });
    const inner = dlg.querySelector('.pp-inner');
    if (inner) inner.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], { duration: 340, easing: 'ease-out' });
  }
  window.nrlPlayerPop = (row, btn) => {
    const fresh = !dlg.open;
    cur = { row }; opener = btn || null;
    if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); }
    dash.draw('player-pop');
    if (fresh) grow();
    setTimeout(() => { const x = dlg.querySelector('.pp-close'); if (x) x.focus({ preventScroll: true }); }, 60);
  };
  dash.draw('player-pop', box => render(box));
  function shut() { if (dlg.open) { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); } }
  function close() {
    if (!dlg.open) return;
    const t = still() || !dlg.animate ? null : fromTo(opener);
    if (!t) { shut(); return; }
    if (anim) anim.cancel();
    anim = dlg.animate([{ transform: 'none', opacity: 1 }, { transform: t, opacity: 0 }], { duration: 240, easing: 'cubic-bezier(.4,0,.7,.2)', fill: 'forwards' });
    anim.onfinish = () => { shut(); anim.cancel(); anim = null; };
  }
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
  dlg.addEventListener('close', () => { cur = null; dash.draw('player-pop'); if (opener && opener.isConnected) opener.focus(); });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.ct-pbtn, .nrl-pname'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const rows = rowsOf('squads') || [], name = b.dataset.player, club = b.dataset.club;
    const r = b.dataset.id ? rows.find(x => x.id === b.dataset.id)
      : rows.find(x => x.player === name && x.club === club) || rows.find(x => x.player === name) || { player: name, club: club || '' };
    if (r) window.nrlPlayerPop(r, b);
  }, true);
})();

// Collapsible sections slide open and shut instead of snapping. Works for every <details> in the
// dashboard (section folds, story "more", head to head and stats panels). Tapping anywhere on the
// heading row toggles it. Skipped when the reader has asked their device for reduced motion.
(function () {
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const busy = new WeakMap();
  document.addEventListener('click', e => {
    const sum = e.target.closest && e.target.closest('summary');
    const det = sum && sum.parentElement;
    if (!det || det.tagName !== 'DETAILS' || !det.closest('.nrl') || reduce() || !det.animate) return;
    const ia = e.target.closest('a, button, select, input, label'); if (ia && ia !== sum && sum.contains(ia)) return;
    e.preventDefault();
    const prev = busy.get(det); if (prev) prev.cancel();
    const opening = !det.open;
    const start = det.getBoundingClientRect().height;
    if (opening) det.open = true;
    const sumH = sum.getBoundingClientRect().height + (parseFloat(getComputedStyle(sum).marginTop) || 0);
    const end = opening ? det.scrollHeight : sumH;
    const full = opening ? det.getBoundingClientRect().height : end;
    const dur = Math.max(220, Math.min(480, Math.abs(full - start) * 0.6));
    det.style.overflow = 'hidden';
    const a = det.animate({ height: [start + 'px', (opening ? full : end) + 'px'] }, { duration: dur, easing: opening ? 'cubic-bezier(.2,.8,.2,1)' : 'cubic-bezier(.4,0,.6,1)' });
    // the contents fade as they slide
    [...det.children].forEach(c => { if (c !== sum) c.animate({ opacity: opening ? [0, 1] : [1, 0] }, { duration: dur * 0.8, easing: 'ease-out', fill: 'none' }); });
    busy.set(det, a);
    a.onfinish = a.oncancel = () => { if (busy.get(det) === a) { busy.delete(det); det.style.overflow = ''; if (!opening && a.playState === 'finished') det.open = false; } };
  });
})();

// Changing round slides the games: the old round moves off one side while the new one comes in from
// the other, inside a clipped frame (the mask). On touch screens the games can also be dragged
// sideways: they follow the finger, and a long enough drag changes round.
(function () {
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const strip = el => { [el, ...el.querySelectorAll('*')].forEach(n => { ['id', 'data-draw', 'data-source', 'data-row-key'].forEach(a => n.removeAttribute(a)); }); };
  function nrlSlide(box, dir, change, from) {
    if (!box || !dir || reduce() || !box.animate || box.offsetParent === null) { if (box) box.style.transform = ''; change(); return; }
    const host = box.parentElement, W = box.getBoundingClientRect().width || 1, off = from || 0;
    const hr = host.getBoundingClientRect(), br = box.getBoundingClientRect();
    const ghost = box.cloneNode(true); strip(ghost); ghost.setAttribute('aria-hidden', 'true'); ghost.inert = true;
    Object.assign(ghost.style, { position: 'absolute', left: (br.left - hr.left - off) + 'px', top: (br.top - hr.top) + 'px', width: br.width + 'px', margin: '0', pointerEvents: 'none', transform: `translateX(${off}px)` });
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.style.overflowX = 'clip'; host.classList.add('nrl-sliding');
    host.append(ghost);
    box.style.transform = '';
    change();
    const ease = 'cubic-bezier(.22,.8,.24,1)', dur = 420;
    const out = ghost.animate([{ transform: `translateX(${off}px)`, opacity: 1 }, { transform: `translateX(${-dir * W}px)`, opacity: 0.2 }], { duration: dur, easing: ease, fill: 'forwards' });
    box.animate([{ transform: `translateX(${dir * W + off}px)`, opacity: 0.2 }, { transform: 'translateX(0)', opacity: 1 }], { duration: dur, easing: ease });
    out.onfinish = () => { ghost.remove(); host.style.overflowX = ''; host.classList.remove('nrl-sliding'); };
  }
  window.nrlSlide = nrlSlide;
  // drag to change round: box = the games, can(dir) = is there a round that way, go(dir, from) = change it
  function nrlSwipe(box, can, go) {
    if (!box || box.dataset.swipe) return; box.dataset.swipe = '1';
    let x0 = 0, y0 = 0, dx = 0, on = false, axis = '', id = null, moved = false;
    box.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || reduce()) return; x0 = e.clientX; y0 = e.clientY; dx = 0; on = true; axis = ''; id = e.pointerId; moved = false; });
    box.addEventListener('pointermove', e => {
      if (!on || e.pointerId !== id) return;
      const mx = e.clientX - x0, my = e.clientY - y0;
      if (!axis) { if (Math.abs(mx) < 8 && Math.abs(my) < 8) return; axis = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; if (axis === 'x') { try { box.setPointerCapture(id); } catch (_) {} } }
      if (axis !== 'x') return;
      moved = true; const dir = mx < 0 ? 1 : -1;
      dx = can(dir) ? mx : mx * 0.25;   // resists at the first and last round
      box.style.transform = `translateX(${dx}px)`; box.style.transition = 'none';
    });
    const end = e => {
      if (!on || (e && e.pointerId !== id)) return; on = false;
      if (axis !== 'x') return;
      const dir = dx < 0 ? 1 : -1, W = box.getBoundingClientRect().width;
      if (Math.abs(dx) > Math.min(90, W * 0.22) && can(dir)) go(dir, dx);
      else { box.style.transition = 'transform .3s cubic-bezier(.22,.8,.24,1)'; box.style.transform = ''; setTimeout(() => { box.style.transition = ''; }, 320); }
    };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    box.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  }
  window.nrlSwipe = nrlSwipe;
  // Upcoming: 2027 draw table
  const upBox = () => document.querySelector('#season-2027 .nrl-wrap');
  const upCan = dir => { const b = document.getElementById(dir > 0 ? 'round-next' : 'round-prev'); return !!b && !b.disabled; };
  const upGo = (dir, from) => {
    const all = drawRows('draw_2027'); if (!all) return;
    const r = nrlCurrentRound(all), n = Math.min(d3.max(all, g => g.round), Math.max(1, r + dir));
    if (n === r) return;
    nrlSlide(upBox(), dir, () => { window.nrlState.round = n; nrlRedraw(); }, from);
  };
  // replace the plain round buttons and picker with sliding versions
  ['round-prev', 'round-next'].forEach((id, k) => document.querySelectorAll('#' + id).forEach(b => {
    const nb = b.cloneNode(true); b.replaceWith(nb); nb.addEventListener('click', () => upGo(k ? 1 : -1));
  }));
  nrlButtons();
  document.addEventListener('change', e => {
    const s = e.target; if (!s.matches || !s.matches('#season-2027 [data-draw="round-select"]')) return;
    const all = drawRows('draw_2027'); if (!all) return;
    const was = nrlCurrentRound(all), n = +s.value; if (n === was) return;
    e.stopImmediatePropagation(); s.value = String(was);
    nrlSlide(upBox(), n > was ? 1 : -1, () => { window.nrlState.round = n; nrlRedraw(); });
  }, true);
  const arm = () => { nrlSwipe(upBox(), upCan, upGo); };
  arm(); dash.onData(arm);
})();

// Dropdowns open as our own menu that grows out of the box you tapped (origin-aware): below it when
// there's room, above it when there isn't, scaling from the edge nearest the box. The real <select>
// stays in place as the button and keeps the value, so everything that listens for changes still works.
(function () {
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SEL = 'select.dash-select, select#site-lang-select';
  let cur = null, lastTouch = 0;
  function close(focusBack) {
    if (!cur) return; const { menu, sel, onDoc, onWin } = cur; cur = null;
    document.removeEventListener('pointerdown', onDoc, true); window.removeEventListener('resize', onWin); window.removeEventListener('scroll', onWin, true);
    sel.removeAttribute('data-dd-open');
    const done = () => menu.remove();
    if (reduce() || !menu.animate) done();
    else menu.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.96)' }], { duration: 120, easing: 'ease-in', fill: 'forwards' }).onfinish = done;
    if (focusBack && Date.now() - lastTouch > 1500) sel.focus({ preventScroll: true });
  }
  function pick(sel, v) {
    close(true);
    if (sel.value === v) return;
    sel.value = v; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function open(sel) {
    if (sel.disabled || !sel.options.length) return;
    if (cur && cur.sel === sel) { close(true); return; }
    close(false);
    const host = sel.closest('.nrl') || document.body;
    const menu = document.createElement('div');
    menu.className = 'nrl-dd'; menu.setAttribute('role', 'listbox'); menu.tabIndex = -1;
    menu.setAttribute('aria-label', sel.getAttribute('aria-label') || 'Options');
    let active = Math.max(0, sel.selectedIndex);
    let grp = null;
    const items = [...sel.options].map((o, i) => {
      // a heading for each <optgroup>, and an option's data-tag shown as a small tag after its name
      const g = o.parentElement && o.parentElement.tagName === 'OPTGROUP' ? o.parentElement : null;
      if (g && g !== grp) { const h = document.createElement('div'); h.className = 'nrl-dd-grp'; h.setAttribute('role', 'presentation'); h.textContent = g.label; menu.append(h); }
      grp = g;
      const it = document.createElement('div');
      it.className = 'nrl-dd-opt'; it.setAttribute('role', 'option'); it.id = 'nrl-dd-' + i;
      if (o.dataset.tag) {
        const nm = document.createElement('span'); nm.className = 'nrl-dd-txt'; nm.textContent = o.dataset.label || o.textContent;
        const tg = document.createElement('span'); tg.className = 'nrl-dd-tag' + (o.dataset.tagKind ? ' is-' + o.dataset.tagKind : ''); tg.textContent = o.dataset.tag;
        it.append(nm, tg); it.setAttribute('aria-label', o.textContent);
      } else it.textContent = o.textContent;
      it.setAttribute('aria-selected', String(i === sel.selectedIndex));
      if (o.disabled) it.setAttribute('aria-disabled', 'true');
      it.addEventListener('click', () => { if (!o.disabled) pick(sel, o.value); });
      it.addEventListener('pointermove', () => setActive(i, false));
      menu.append(it); return it;
    });
    function setActive(i, scroll) {
      items[active] && items[active].classList.remove('is-active');
      active = Math.max(0, Math.min(items.length - 1, i));
      items[active].classList.add('is-active'); menu.setAttribute('aria-activedescendant', items[active].id);
      if (scroll) items[active].scrollIntoView({ block: 'nearest' });
    }
    host.append(menu);
    // place it: below the box if it fits (or has more room), else above; grow from that edge
    const r = sel.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight, gap = 6, pad = 10;
    // stop above the floating bottom menu on phones, and below the sticky top bar
    const nav = [...document.querySelectorAll('.nrl-bottomnav, .smx-bottomnav, .app > .nav')].find(n => getComputedStyle(n).position === 'fixed' && n.getClientRects().length);
    const floor = nav ? Math.min(vh, nav.getBoundingClientRect().top) : vh;
    let ceil = 0, top = document.elementFromPoint(vw / 2, 4);
    for (let n = top; n && n !== document.body; n = n.parentElement) { const ps = getComputedStyle(n).position; if ((ps === 'sticky' || ps === 'fixed') && !menu.contains(n)) { ceil = Math.max(0, n.getBoundingClientRect().bottom); break; } }
    const below = floor - r.bottom - gap - pad, above = r.top - gap - pad - ceil;
    const natural = Math.min(menu.scrollHeight, 380);
    const down = below >= natural || below >= above;
    const h = Math.max(120, Math.min(natural, down ? below : above));
    const w = Math.min(vw - 2 * pad, Math.max(r.width, +sel.dataset.ddMin || 200));
    const left = Math.max(pad, Math.min(r.left, vw - pad - w));
    Object.assign(menu.style, { left: left + 'px', width: w + 'px', maxHeight: h + 'px', top: down ? (r.bottom + gap) + 'px' : '', bottom: down ? '' : (vh - r.top + gap) + 'px' });
    menu.style.zIndex = '90';
    const ox = Math.max(12, Math.min(w - 12, r.left + r.width / 2 - left));
    menu.style.transformOrigin = `${ox}px ${down ? 'top' : 'bottom'}`;
    menu.dataset.side = down ? 'below' : 'above';
    setActive(active, false); items[active].scrollIntoView({ block: 'center' });
    if (!reduce() && menu.animate) menu.animate([{ opacity: 0, transform: `translateY(${down ? -6 : 6}px) scale(.92)` }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.9,.3,1.15)' });
    sel.setAttribute('data-dd-open', '');
    menu.addEventListener('keydown', e => {
      const k = e.key;
      if (k === 'ArrowDown') { e.preventDefault(); setActive(active + 1, true); }
      else if (k === 'ArrowUp') { e.preventDefault(); setActive(active - 1, true); }
      else if (k === 'Home') { e.preventDefault(); setActive(0, true); }
      else if (k === 'End') { e.preventDefault(); setActive(items.length - 1, true); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); const o = sel.options[active]; if (o && !o.disabled) pick(sel, o.value); }
      else if (k === 'Escape') { e.preventDefault(); close(true); }
      else if (k === 'Tab') close(false);
    });
    const onDoc = e => { if (!menu.contains(e.target) && target(e) !== sel) close(false); };
    const onWin = e => { if (e.type === 'scroll' && menu.contains(e.target)) return; close(false); };
    document.addEventListener('pointerdown', onDoc, true); window.addEventListener('resize', onWin); window.addEventListener('scroll', onWin, true);
    cur = { menu, sel, onDoc, onWin };
    menu.focus({ preventScroll: true });
  }
  // the select stays the button: stop its own picker and open ours instead
  /* iPhone fix: the real <select> ignores taps (so its own picker can never open); we find which box was tapped from where the finger landed */
  (function () { var st = document.createElement('style'); st.textContent = SEL.split(',').map(function (x) { return x.trim(); }).join(',') + '{pointer-events:none}'; document.head.appendChild(st); })();
    var target = function (e) {
    if (cur && cur.menu.contains(e.target)) return null;
    var p = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e; var x = p.clientX, y = p.clientY; if (x == null) return null;
    var under = document.elementFromPoint(x, y), all = document.querySelectorAll(SEL);
    for (var i = 0; i < all.length; i++) { var s = all[i]; if (s.tagName !== 'SELECT' || s.hidden) continue; var r = s.getBoundingClientRect(); if (r.width && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && under && (under === s || under.contains(s))) return s; }
    return null;
  };
  document.addEventListener('mousedown', e => { const s = target(e); if (s && e.button === 0) { e.preventDefault(); open(s); } }, true);
  // a click on a <label> around the box would also open the browser's own list: stop it
  document.addEventListener('click', e => { if (target(e)) e.preventDefault(); }, true);
  let tStart = null;
  document.addEventListener('touchstart', e => { lastTouch = Date.now(); const s = target(e); if (!s) return; e.preventDefault(); const t = e.touches[0]; tStart = { s, x: t.clientX, y: t.clientY }; }, { capture: true, passive: false });
  document.addEventListener('touchend', e => {
    if (!tStart) return; const t = e.changedTouches[0], s = tStart.s; const moved = Math.abs(t.clientX - tStart.x) > 10 || Math.abs(t.clientY - tStart.y) > 10; tStart = null;
    if (!moved) { e.preventDefault(); open(s); }
  }, { capture: true, passive: false });
  document.addEventListener('keydown', e => {
    const s = e.target.matches && e.target.matches(SEL) ? e.target : null; if (!s) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp' || (e.altKey && e.key === 'ArrowDown')) { e.preventDefault(); open(s); }
  }, true);
})();

/* ---------- Compare tab: two players side by side (2026 per-game averages, contracts, NRL careers) ---------- */
(function () {
  const ia = document.getElementById('cmp-a'), ib = document.getElementById('cmp-b');
  if (!ia || !ib) return;
  const KEY = 'leagueinsider-compare';
  const rows = id => { const d = dash.data(id); return d.status === 'ok' && d.data ? d.data : null; };
  const num = v => v === '' || v == null || isNaN(+v) ? null : +v;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) {}
  ia.value = typeof saved.a === 'string' ? saved.a : 'Nathan Cleary';
  ib.value = typeof saved.b === 'string' ? saved.b : 'Jahrome Hughes';
  function names() {
    const out = new Map();
    (rows('squads') || []).forEach(r => { if (r.player && !out.has(r.player)) out.set(r.player, r.club); });
    (rows('player_stats') || []).forEach(r => { if (r.player && num(r.gp) && !out.has(r.player)) out.set(r.player, r.team_2026 || ''); });
    return out;
  }
  const pick = v => { const n = names(), k = (v || '').trim().toLowerCase(); for (const name of n.keys()) if (name.toLowerCase() === k) return name; return ''; };
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ a: ia.value.trim(), b: ib.value.trim() })); } catch (_) {} }
  [ia, ib].forEach(inp => {
    inp.addEventListener('input', () => { if (pick(inp.value) || !inp.value.trim()) { save(); dash.draw('cmp-out'); } });
    inp.addEventListener('change', () => { save(); dash.draw('cmp-out'); });
  });
  document.getElementById('cmp-swap').addEventListener('click', () => { const t = ia.value; ia.value = ib.value; ib.value = t; save(); dash.draw('cmp-out'); });
  dash.draw('cmp-names', el => {
    el.replaceChildren();
    [...names().entries()].sort((x, y) => x[0].localeCompare(y[0])).forEach(([n, club]) => { const o = mk('option'); o.value = n; if (club) o.label = club; el.append(o); });
  });
  const age = dob => {
    const b = new Date(dob + 'T00:00:00'); if (isNaN(b)) return null;
    const n = new Date(); let a = n.getFullYear() - b.getFullYear();
    if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
    return a;
  };
  function contract(name) {
    const sq = (rows('squads') || []).filter(r => r.player === name);
    if (!sq.length) return { text: 'Not in a 2027 NRL squad', club: '' };
    const now = sq.find(r => !(+r.first_year > 2027)) || null, later = sq.filter(r => +r.first_year > 2027).sort((x, y) => +x.first_year - +y.first_year)[0];
    const parts = [];
    if (now) {
      const opt = window.nrlOptTxt ? window.nrlOptTxt(now) : '';
      parts.push((+now.last_year ? 'Until the end of ' + now.last_year : 'End year not reported') + (opt ? ' · ' + opt : ''));
      if (now.leaving_to && !later) parts.push('Leaving for the ' + now.leaving_to);
    }
    if (later) parts.push((now ? 'Then the ' : 'Joins the ') + later.club + ' from ' + later.first_year + (+later.last_year ? ' to ' + later.last_year : ''));
    return { text: parts.join('. '), club: (now || later).club, years: now && +now.last_year ? +now.last_year - 2026 : null };
  }
  // [label, column, per (column or 'gp'), lower is better, decimals]
  const STATS = [
    ['Minutes', 'mins', 'gp', false, 0], ['Points', 'p', 'gp', false, 1], ['Tries', 't', 'gp', false, 2], ['Goals', 'g', 'gp', false, 1],
    ['Try assists', 'ta', 'gp', false, 2], ['Line breaks', 'lb', 'gp', false, 2], ['Line break assists', 'lba', 'gp', false, 2],
    ['Runs', 'ar', 'gp', false, 1], ['Run metres', 'arm', 'gp', false, 0], ['Tackle breaks', 'tb', 'gp', false, 1], ['Offloads', 'ol', 'gp', false, 1],
    ['Tackles', 'tk', 'gp', false, 1], ['Missed tackles', 'mt', 'gp', true, 1], ['Kick metres', 'km', 'log_games', false, 0],
    ['Errors', 'er', 'gp', true, 1], ['Penalties', 'pe', 'gp', true, 1]
  ];
  const fmt = (v, d) => v == null ? '–' : v.toLocaleString('en-AU', { minimumFractionDigits: d, maximumFractionDigits: d });
  function info(name) {
    const st = (rows('player_stats') || []).find(r => r.player === name) || null;
    const cr = (rows('careers') || []).find(r => r.player === name) || null;
    const ct = contract(name);
    return { name, st, cr, ct, club: ct.club || (st && st.team_2026) || '', pos: st ? (st.position || st.pos_2026 || '') : '', age: st && st.dob ? age(st.dob) : null, gp: st ? num(st.gp) || 0 : 0 };
  }
  function avg(p, k, per) { if (!p.st || !p.gp) return null; const tot = num(p.st[k]); const den = per === 'gp' ? p.gp : num(p.st[per]); return tot == null || !den ? null : tot / den; }
  dash.draw('cmp-out', el => {
    el.replaceChildren();
    if (!rows('player_stats') || !rows('squads')) { el.append(mk('p', 'sub', ['player_stats', 'squads'].some(id => dash.data(id).status === 'error') ? 'Could not load the player data.' : 'Loading…')); return; }
    const a = pick(ia.value), b = pick(ib.value);
    if (!a || !b) { el.append(mk('p', 'cmp-empty', !a && !b ? 'Pick two players above to compare them.' : 'Pick ' + (a ? 'a second' : 'a first') + ' player to compare.')); return; }
    const P = [info(a), info(b)];
    // player cards
    const heads = mk('div', 'cmp-heads');
    P.forEach((p, i) => {
      const c = mk('div', 'cmp-head ' + (i ? 'is-b' : 'is-a'));
      c.style.setProperty('--team', CLUB[p.club] || 'var(--nrl-line)');
      c.append(mk('div', 'cmp-name', p.name));
      const sub = mk('div', 'cmp-sub');
      if (p.club) sub.append(window.nrlTeamTag ? window.nrlTeamTag(p.club) : mk('span', null, p.club));
      if (p.pos) sub.append(mk('span', null, p.pos));
      if (p.age != null) sub.append(mk('span', null, 'Age ' + p.age));
      c.append(sub);
      heads.append(c);
    });
    el.append(heads);
    // contract and career
    const facts = mk('div', 'cmp-facts');
    const fact = (label, vals) => { const r = mk('div', 'cmp-fact'); r.append(mk('div', 'cmp-fv is-a', vals[0]), mk('div', 'cmp-fl', label), mk('div', 'cmp-fv is-b', vals[1])); facts.append(r); };
    fact('Contract', P.map(p => p.ct.text));
    fact('NRL debut', P.map(p => p.cr ? String(p.cr.nrl_debut) : 'Yet to debut'));
    fact('Seasons in the NRL', P.map(p => p.cr ? p.cr.nrl_seasons + (+p.cr.nrl_seasons === 1 ? ' season' : ' seasons') + (+p.cr.nrl_seasons !== 2026 - +p.cr.nrl_debut + 1 ? ' (since ' + p.cr.nrl_debut + ')' : '') : '–'));
    fact('NRL games', P.map(p => p.cr ? (+p.cr.nrl_games).toLocaleString('en-AU') : '0'));
    fact('2026 games', P.map(p => p.gp ? p.gp + (p.st && num(p.st.finals_gp) ? ' (' + p.st.finals_gp + ' finals)' : '') + (p.st && p.st.team_2026 && p.st.team_2026 !== p.club ? ' for the ' + p.st.team_2026 : '') : 'None'));
    el.append(facts);
    // per-game averages
    const sec = mk('div', 'cmp-stats');
    sec.append(mk('h3', null, '2026 averages per game'));
    if (!P[0].gp && !P[1].gp) { sec.append(mk('p', 'sub', 'Neither player played an NRL game in 2026.')); el.append(sec); return; }
    STATS.forEach(([label, k, per, low, d]) => {
      const v = P.map(p => avg(p, k, per));
      if (v[0] == null && v[1] == null) return;
      const max = Math.max(v[0] || 0, v[1] || 0);
      const r = mk('div', 'cmp-row');
      const better = v[0] == null || v[1] == null || v[0] === v[1] ? -1 : (low ? (v[0] < v[1] ? 0 : 1) : (v[0] > v[1] ? 0 : 1));
      [0, 1].forEach(i => {
        const side = mk('div', 'cmp-side ' + (i ? 'is-b' : 'is-a') + (better === i ? ' is-best' : ''));
        const bar = mk('span', 'cmp-bar'); bar.style.setProperty('--w', max ? Math.round((v[i] || 0) / max * 100) + '%' : '0%');
        side.append(mk('b', 'cmp-v', fmt(v[i], d)), bar);
        r.append(side);
        if (!i) r.append(mk('div', 'cmp-l', label));
      });
      sec.append(r);
    });
    sec.append(mk('p', 'pp-src', '2026 stats from Zero Tackle, including finals; kick metres are regular season only. NRL debut, seasons and games (1998–2026) from the Rugby League Project. The better average is highlighted; for missed tackles, errors and penalties, lower is better.'));
    el.append(sec);
  });
})();

/* ---------- Search: players, teams and words in news headlines ---------- */
(function () {
  const wrap = document.getElementById('nrl-search'), q = document.getElementById('srch-q'), panel = document.getElementById('srch-panel');
  if (!wrap || !q || !panel) return;
  // the results sit outside the header (its sticky bar clips anything below it), lined up under the box
  const place = () => { const r = wrap.getBoundingClientRect(); panel.style.top = Math.round(r.bottom + 6) + 'px'; panel.style.left = Math.round(r.left) + 'px'; panel.style.width = Math.round(r.width) + 'px'; };
  const rows = id => { const d = dash.data(id); return d.status === 'ok' && d.data ? d.data : null; };
  const norm = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const TEAM_ALIAS = { Broncos: 'Brisbane', Raiders: 'Canberra', Bulldogs: 'Canterbury Bankstown', Sharks: 'Cronulla Sutherland', Dolphins: 'Redcliffe', Titans: 'Gold Coast', 'Sea Eagles': 'Manly Warringah', Storm: 'Melbourne', Knights: 'Newcastle', Cowboys: 'North Queensland', Eels: 'Parramatta', Panthers: 'Penrith', Rabbitohs: 'South Sydney Souths', Dragons: 'St George Illawarra Saints', Roosters: 'Sydney Easts Eastern Suburbs', Warriors: 'New Zealand Auckland', 'Wests Tigers': 'Wests Balmain', Bears: 'Perth North Sydney' };
  let term = '';
  const open = on => { wrap.classList.toggle('is-open', on); panel.classList.toggle('is-open', on); q.setAttribute('aria-expanded', String(on)); if (on) place(); };
  ['scroll', 'resize'].forEach(ev => window.addEventListener(ev, () => { if (panel.classList.contains('is-open')) place(); }, { passive: true }));
  q.addEventListener('input', () => { term = q.value; open(!!norm(term)); dash.draw('search-results'); });
  q.addEventListener('focus', () => { if (norm(q.value)) open(true); });
  q.addEventListener('keydown', e => { if (e.key === 'Escape') { if (q.value) { q.value = ''; term = ''; dash.draw('search-results'); } open(false); } });
  document.addEventListener('click', e => { if (!wrap.contains(e.target) && !panel.contains(e.target)) open(false); });
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') { open(false); q.focus(); } });
  [wrap, panel].forEach(el => el.addEventListener('keydown', e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = [...panel.querySelectorAll('.srch-item')]; if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement);
    const n = e.key === 'ArrowDown' ? (i < 0 ? 0 : Math.min(items.length - 1, i + 1)) : (i <= 0 ? -1 : i - 1);
    (n < 0 ? q : items[n]).focus();
  }));
  const done = () => { open(false); q.blur(); };
  // every typed word must start a word of the name, the team or the story's headline, summary or clubs
  const wordsHit = (toks, text) => { const w = text.split(' '); return toks.every(t => w.some(x => x.startsWith(t))); };
  function group(box, title, n) { const g = mk('div', 'srch-group'); const h = mk('div', 'srch-gh'); h.append(mk('span', null, title), mk('span', 'srch-n', String(n))); g.append(h); box.append(g); return g; }
  dash.draw('search-results', box => {
    box.replaceChildren();
    const s = norm(term); if (!s) return;
    const toks = s.split(' ').filter(Boolean);
    const sq = rows('squads') || [], ps = rows('player_stats') || [], news = rows('news') || [];
    // players: 2027 squads first, then anyone who played in 2026
    const seen = new Map();
    sq.forEach(r => { if (r.player && !seen.has(r.player) && !(+r.first_year > 2027 && sq.some(x => x.player === r.player && !(+x.first_year > 2027)))) seen.set(r.player, { row: r, club: r.club, pos: '' }); });
    ps.forEach(r => { if (!r.player || !+r.gp) return; const e = seen.get(r.player); if (e) e.pos = r.position || r.pos_2026 || ''; else seen.set(r.player, { row: { player: r.player, club: '' }, club: r.team_2026 || '', pos: r.position || r.pos_2026 || '', past: true }); });
    const players = [...seen.values()].filter(p => wordsHit(toks, norm(p.row.player))).sort((a, b) => (norm(b.row.player).startsWith(s) - norm(a.row.player).startsWith(s)) || a.row.player.localeCompare(b.row.player));
    const clubs = [...new Set(sq.map(r => r.club))].filter(Boolean);
    const teams = clubs.filter(c => wordsHit(toks, norm(c + ' ' + (TEAM_ALIAS[c] || '')))).sort();
    const stories = news.filter(r => wordsHit(toks, norm(r.headline + ' ' + (r.summary || '') + ' ' + (r.teams || '').replace(/;/g, ' ')))).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    if (!players.length && !teams.length && !stories.length) { box.append(mk('p', 'srch-none', 'Nothing found for “' + term.trim() + '”.')); return; }
    if (teams.length) {
      const g = group(box, 'Teams', teams.length);
      teams.slice(0, 6).forEach(c => {
        const b = mk('button', 'srch-item srch-team'); b.type = 'button';
        const dot = mk('i'); dot.style.background = CLUB[c] || 'var(--nrl-accent)';
        b.append(dot, mk('b', null, c), mk('span', 'srch-meta', TEAM_ALIAS[c] ? TEAM_ALIAS[c].split(' ').slice(0, 2).join(' ') : ''));
        b.onclick = () => { done(); window.nrlSquad.club = c; nrlTeamCollapse(); document.querySelectorAll('#nav-teams').forEach(n => n.click()); nrlTeamRedraw(); };
        g.append(b);
      });
    }
    if (players.length) {
      const g = group(box, 'Players', players.length);
      players.slice(0, 8).forEach(p => {
        const b = mk('button', 'srch-item srch-player'); b.type = 'button';
        const dot = mk('i'); dot.style.background = CLUB[p.club] || 'var(--nrl-muted)';
        b.append(dot, mk('b', null, p.row.player), mk('span', 'srch-meta', [p.past ? (p.club ? p.club + ' in 2026' : '') : p.club, p.pos].filter(Boolean).join(' · ')));
        b.onclick = () => { done(); window.nrlPlayerPop(p.row, q); };
        g.append(b);
      });
      if (players.length > 8) g.append(mk('p', 'srch-more', players.length - 8 + ' more: keep typing to narrow it down.'));
    }
    if (stories.length) {
      const g = group(box, 'News', stories.length);
      stories.slice(0, 8).forEach(r => {
        const a = mk('a', 'srch-item srch-story'); a.href = r.url; a.target = '_blank'; a.rel = 'noopener';
        a.append(mk('b', null, r.headline), mk('span', 'srch-meta', [r.source, r.date ? fmtDay.format(new Date(r.date + 'T12:00:00')) : ''].filter(Boolean).join(' · ')));
        a.onclick = () => done();
        g.append(a);
      });
      if (stories.length > 8) g.append(mk('p', 'srch-more', stories.length - 8 + ' older stories also match.'));
    }
  });
})();


/* ---------- More: shared helpers for Guess the player, Pick your team, Coaches and Venues ---------- */
const moreRows = id => { const d = dash.data(id); return d && d.status === 'ok' && d.data ? d.data : null; };
const moreErr = ids => ids.some(id => dash.data(id).status === 'error');
const moreNum = v => v === '' || v == null || isNaN(+v) ? null : +v;
// each player's 2027 club and contract row (players with a later deal keep their 2027 club)
function moreSquad27() {
  const sq = moreRows('squads'); if (!sq) return null;
  const out = new Map();
  sq.forEach(r => {
    if (!r.player || +r.first_year > 2027 || (r.last_year && +r.last_year < 2027)) return;
    if (!out.has(r.player)) out.set(r.player, r);
  });
  return out;
}
function morePos(st) { return st ? (st.position || (st.pos_2026 && st.pos_2026 !== 'Interchange' ? st.pos_2026 : '') || '') : ''; }
function moreStatMap() { const m = new Map(); (moreRows('player_stats') || []).forEach(r => { if (r.player) m.set(r.player, r); }); return m; }
function moreTag(c) { return window.nrlTeamTag ? window.nrlTeamTag(c) : mk('span', null, c); }
// shared with games.js, which runs in its own scope on the site
window.LI = { mk, CLUB, moreRows, moreErr, moreSquad27, moreStatMap, moreTag, morePos };

/* ---------- Guess the player: a daily mystery player from the 2027 squads ---------- */
(function () {
  const q = document.getElementById('gp-q'), go = document.getElementById('gp-go'), err = document.getElementById('gp-err');
  if (!q || !go) return;
  const KEY = 'leagueinsider-guess', MAX = 8, START = Date.UTC(2026, 11, 29);
  const GROUP = { Fullback: 'b', Winger: 'b', Centre: 'b', 'Five-eighth': 'h', Halfback: 'h', Hooker: 'h', Prop: 'f', 'Second-row': 'f', Lock: 'f' };
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: SYD, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const gameNo = day => Math.round((Date.parse(day + 'T00:00:00Z') - START) / 86400000) + 1;
  let st = {};
  try { st = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { st = {}; }
  st.stats = st.stats || { played: 0, won: 0, streak: 0, best: 0 };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (_) { /* storage blocked: this visit only */ } };
  function fresh() { const d = today(); if (st.day !== d) { st.day = d; st.guesses = []; st.done = ''; save(); } }
  fresh();
  let poolCache = null, poolKey = '';
  function pool() {
    const sq = moreSquad27(), cr = moreRows('careers'), ps = moreRows('player_stats');
    if (!sq || !cr || !ps) return null;
    const key = sq.size + ':' + cr.length + ':' + ps.length;
    if (poolCache && poolKey === key) return poolCache;
    const C = new Map(cr.map(r => [r.player, r])), S = moreStatMap();
    const all = [];
    sq.forEach((r, name) => {
      const c = C.get(name), s = S.get(name);
      all.push({ name, club: r.club, pos: morePos(s), debut: c ? +c.nrl_debut : null, games: c ? +c.nrl_games : 0, until: moreNum(r.last_year), born: s && s.birthplace ? s.birthplace : '' });
    });
    all.sort((a, b) => a.name.localeCompare(b.name));
    poolCache = { all, byName: new Map(all.map(p => [p.name.toLowerCase(), p])), answers: all.filter(p => p.games >= 60 && p.pos && p.debut && p.until) };
    poolKey = key;
    return poolCache;
  }
  function answer(P) {
    let h = 2166136261; const s = 'li-guess-' + st.day;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return P.answers[h % P.answers.length];
  }
  function score(g, a) {
    const num = (x, y, near) => x == null || y == null ? ['n', ''] : x === y ? ['g', ''] : [Math.abs(x - y) <= near ? 'y' : 'n', y > x ? '↑' : '↓'];
    return [
      [g.club === a.club ? 'g' : 'n', ''],
      [g.pos && g.pos === a.pos ? 'g' : g.pos && GROUP[g.pos] === GROUP[a.pos] ? 'y' : 'n', ''],
      num(g.debut, a.debut, 2), num(g.games, a.games, 50), num(g.until, a.until, 1)
    ];
  }
  function guess() {
    const P = pool(); if (!P || st.done) return;
    const v = q.value.trim(), p = P.byName.get(v.toLowerCase());
    if (!v) { err.textContent = 'Type a player first.'; return; }
    if (!p) { err.textContent = 'Pick a player from the list: they need to be in a 2027 NRL squad.'; return; }
    if (st.guesses.includes(p.name)) { err.textContent = 'You’ve already guessed ' + p.name + '.'; return; }
    err.textContent = '';
    st.guesses.push(p.name);
    const a = answer(P);
    if (p.name === a.name || st.guesses.length >= MAX) {
      st.done = p.name === a.name ? 'won' : 'lost';
      st.stats.played++;
      if (st.done === 'won') { st.stats.won++; st.stats.streak = st.stats.last === gameNo(st.day) - 1 ? st.stats.streak + 1 : 1; st.stats.best = Math.max(st.stats.best, st.stats.streak); }
      else st.stats.streak = 0;
      st.stats.last = gameNo(st.day);
    }
    save(); q.value = ''; dash.draw('gp-board'); ['dg-guess-dots', 'dg-guess-st', 'dg-guess-play'].forEach(k => dash.draw(k));
  }
  go.addEventListener('click', guess);
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); guess(); } });
  q.addEventListener('input', () => { err.textContent = ''; });
  // a 1080×1920 story image of the result: coloured squares only, so it never gives away the answer
  function storyImage(rows, note) {
    const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'), F = getComputedStyle(document.body).fontFamily || 'sans-serif';
    const won = st.done === 'won', n = rows.length;
    x.fillStyle = '#0A1A2F'; x.fillRect(0, 0, W, H);
    let g = x.createRadialGradient(W, 160, 0, W, 160, 900); g.addColorStop(0, 'rgba(18,128,74,.34)'); g.addColorStop(1, 'rgba(18,128,74,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    g = x.createLinearGradient(0, H - 700, 0, H); g.addColorStop(0, 'rgba(12,54,54,0)'); g.addColorStop(1, '#0C3636'); x.fillStyle = g; x.fillRect(0, H - 700, W, 700);
    [['#F5B800', 783, 385], ['#12804A', 839, 302], ['#F5B800', 895, 219]].forEach(([c, x0, y1]) => { x.fillStyle = c; x.globalAlpha = .92; x.beginPath(); x.moveTo(x0, 0); x.lineTo(x0 + 37, 0); x.lineTo(W, y1); x.lineTo(W, y1 + 55); x.closePath(); x.fill(); });
    x.globalAlpha = 1;
    // logo shield and wordmark
    x.save(); x.translate(88, 110); x.scale(106 / 132, 125 / 156);
    x.fillStyle = '#12804A'; x.strokeStyle = '#F5B800'; x.lineWidth = 7; const sh = new Path2D('M66 4 L124 22 V78 C124 114 98 138 66 152 C34 138 8 114 8 78 V22 Z'); x.fill(sh); x.stroke(sh);
    x.fillStyle = '#F5B800'; x.fillRect(36, 88, 14, 30); x.fillRect(82, 46, 14, 72); x.fillStyle = '#FFFFFF'; x.fillRect(59, 68, 14, 50);
    x.strokeStyle = '#FFFFFF'; x.lineWidth = 4; x.beginPath(); x.ellipse(66, 34, 20, 11, 0, 0, Math.PI * 2); x.stroke(); x.restore();
    x.font = '800 58px ' + F; x.fillStyle = '#F4F6F8'; x.fillText('League', 224, 182); let w = x.measureText('League').width;
    x.fillStyle = '#F5B800'; x.fillText('Insider', 224 + w, 182); w += x.measureText('Insider').width;
    x.fillStyle = '#12804A'; x.beginPath(); x.roundRect(224 + w + 14, 146, 64, 44, 10); x.fill(); x.fillStyle = '#FFFFFF'; x.font = '800 30px ' + F; x.fillText('.au', 224 + w + 26, 178);
    x.fillStyle = '#DCE4EE'; x.font = '600 24px ' + F; x.fillText('NRL  ·  DAILY GAME', 226, 220);
    // title and score
    x.fillStyle = '#F5B800'; x.beginPath(); x.roundRect(88, 330, 330, 58, 29); x.fill();
    x.fillStyle = '#0A1A2F'; x.font = '800 30px ' + F; x.fillText('GUESS THE PLAYER', 110, 370);
    x.fillStyle = '#A9B8CC'; x.font = '700 32px ' + F; x.fillText('#' + gameNo(st.day) + '  ·  ' + new Date(st.day + 'T00:00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }), 444, 370);
    x.fillStyle = won ? '#F5B800' : '#F4F6F8'; x.font = 'italic 900 170px ' + F; x.fillText((won ? n : 'X') + '/' + MAX, 80, 560);
    x.fillStyle = '#F4F6F8'; x.font = 'italic 900 56px ' + F;
    x.fillText(won ? (n <= 2 ? 'Genius!' : n <= 4 ? 'Got him!' : n <= 6 ? 'Nice work!' : 'Phew, just!') : 'Stumped me today', 88 + (won ? 0 : 0), 640);
    // the grid
    const sz = 92, gap = 12, cols = 5, gw = cols * sz + (cols - 1) * gap, gx = (W - gw) / 2, gy = 724;
    x.font = '800 16px ' + F; x.fillStyle = '#A9B8CC'; x.textAlign = 'center';
    ['CLUB', 'POSITION', 'DEBUT', 'GAMES', 'CONTRACT'].forEach((h, i) => x.fillText(h, gx + i * (sz + gap) + sz / 2, gy - 18));
    for (let r = 0; r < MAX; r++) for (let c = 0; c < cols; c++) {
      const v = rows[r] ? rows[r][c][0] : '', px = gx + c * (sz + gap), py = gy + r * (sz + gap);
      x.beginPath(); x.roundRect(px, py, sz, sz, 16);
      if (v) { x.fillStyle = v === 'g' ? '#12804A' : v === 'y' ? '#F5B800' : '#1B3355'; x.fill(); if (v === 'n') { x.strokeStyle = '#2C4A75'; x.lineWidth = 2; x.stroke(); } }
      else { x.strokeStyle = 'rgba(169,184,204,.22)'; x.lineWidth = 2; x.setLineDash([8, 8]); x.stroke(); x.setLineDash([]); }
      if (v && rows[r][c][1]) { x.fillStyle = v === 'y' ? '#3A2A00' : '#FFFFFF'; x.font = '900 42px ' + F; x.fillText(rows[r][c][1], px + sz / 2, py + sz / 2 + 15); }
      if (v === 'g') { x.strokeStyle = '#FFFFFF'; x.lineWidth = 9; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(px + 28, py + 48); x.lineTo(px + 41, py + 61); x.lineTo(px + 66, py + 35); x.stroke(); }
    }
    x.textAlign = 'left';
    // stats and call to action
    const by = gy + MAX * (sz + gap) + 24;
    [['PLAYED', st.stats.played], ['WON', st.stats.won], ['STREAK', st.stats.streak], ['BEST', st.stats.best]].forEach(([k, v], i) => {
      const bx = 88 + i * 232; x.fillStyle = '#10243F'; x.strokeStyle = '#24406A'; x.lineWidth = 2; x.beginPath(); x.roundRect(bx, by, 212, 104, 20); x.fill(); x.stroke();
      x.fillStyle = '#F5B800'; x.font = 'italic 900 54px ' + F; x.fillText(String(v), bx + 24, by + 58); x.fillStyle = '#A9B8CC'; x.font = '800 20px ' + F; x.fillText(k, bx + 24, by + 88);
    });
    x.strokeStyle = '#24406A'; x.lineWidth = 2; x.beginPath(); x.moveTo(88, by + 136); x.lineTo(W - 88, by + 136); x.stroke();
    x.fillStyle = '#F4F6F8'; x.font = '800 36px ' + F; x.fillText('Can you beat me? Play at leagueinsider.au', 88, by + 196);
    x.fillStyle = '#F5B800'; x.font = '800 30px ' + F; x.fillText('@leagueinsider.au', 88, by + 242);
    cv.toBlob(b => {
      if (!b) { note.textContent = 'Could not make the image here.'; return; }
      const file = new File([b], 'guess-the-player-' + gameNo(st.day) + '.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return; }
      const ln = document.createElement('a'); ln.href = URL.createObjectURL(b); ln.download = file.name; document.body.append(ln); ln.click(); ln.remove();
      setTimeout(() => URL.revokeObjectURL(ln.href), 4000);
      note.textContent = 'Saved ' + file.name + '. Add it to your story from your photos.';
    }, 'image/png');
  }
  // the Daily games banner on Home: game number, one dot per guess, and the button
  const dgDraw = () => {
    fresh();
    const P = pool(), n = (st.guesses || []).length, a = P ? answer(P) : null;
    return { n, a };
  };
  dash.draw('dg-guess-k', el => { fresh(); el.textContent = 'Daily game · #' + gameNo(st.day); });
  dash.draw('dg-guess-dots', el => {
    const { a } = dgDraw(); el.replaceChildren();
    for (let i = 0; i < MAX; i++) { const g = st.guesses[i]; el.append(mk('i', g ? (a && g === a.name ? 'is-ok' : 'is-miss') : '')); }
  });
  dash.draw('dg-guess-st', el => { const { n } = dgDraw(); el.textContent = st.done === 'won' ? 'Solved in ' + n : st.done ? 'Out of guesses' : n ? (MAX - n) + ' guesses left' : 'Not played yet'; });
  dash.draw('dg-guess-play', el => { fresh(); el.textContent = st.done ? (st.done === 'won' ? 'Solved ✓' : 'See answer') : (st.guesses || []).length ? 'Continue' : 'Play'; el.classList.toggle('is-done', !!st.done); });
  dash.draw('gp-names', el => {
    el.replaceChildren(); const P = pool(); if (!P) return;
    P.all.forEach(p => { const o = document.createElement('option'); o.value = p.name; o.label = p.club; el.append(o); });
  });
  dash.draw('gp-board', el => {
    fresh(); el.replaceChildren();
    const P = pool();
    if (!P) { el.append(mk('p', 'sub', moreErr(['squads', 'careers', 'player_stats']) ? 'Could not load the player data.' : 'Loading…')); return; }
    const a = answer(P), n = st.guesses.length;
    q.disabled = go.disabled = !!st.done;
    const top = mk('div', 'gp-top');
    const myst = mk('div', 'gp-myst');
    const face = mk('div', 'gp-face', st.done ? '' : '?');
    if (st.done) { face.style.background = CLUB[a.club] || ''; face.textContent = a.name.split(' ').map(w => w[0]).join('').slice(0, 2); face.style.color = teamInk(CLUB[a.club] || '#24406A'); }
    const txt = mk('div', 'gp-myst-txt');
    txt.append(mk('b', null, st.done ? a.name : 'Today’s mystery player'));
    if (st.done) { const s = mk('span'); s.append(moreTag(a.club), ' ' + a.pos + ' · debut ' + a.debut + ' · ' + a.games + ' games · contract to ' + a.until); txt.append(s); }
    else txt.append(mk('span', null, n >= 5 && a.born ? 'Clue: born in ' + a.born + '.' : 'Clue unlocks after guess 5: where he was born.'));
    myst.append(face, txt);
    const cnt = mk('div', 'gp-count');
    cnt.append(mk('span', null, '#' + gameNo(st.day)), mk('b', null, st.done ? (st.done === 'won' ? 'Got it in ' + n : 'Out of guesses') : 'Guess ' + Math.min(n + 1, MAX) + ' of ' + MAX));
    top.append(myst, cnt); el.append(top);
    if (st.done) {
      const res = mk('div', 'gp-result ' + (st.done === 'won' ? 'is-won' : 'is-lost'));
      res.append(mk('b', null, st.done === 'won' ? 'Nice one! You got ' + a.name + ' in ' + n + (n === 1 ? ' guess.' : ' guesses.') : 'Unlucky. It was ' + a.name + '.'));
      res.append(mk('span', null, 'Played ' + st.stats.played + ' · Won ' + st.stats.won + ' · Streak ' + st.stats.streak + ' · Best ' + st.stats.best + '. A new player at midnight, Sydney time.'));
      const sh = mk('button', 'pk-btn is-main', 'Share result'); sh.type = 'button';
      const note = mk('span', 'gp-copied'); note.setAttribute('aria-live', 'polite');
      sh.onclick = () => {
        const grid = st.guesses.map(g => score(P.byName.get(g.toLowerCase()), a).map(([c]) => c === 'g' ? '🟩' : c === 'y' ? '🟨' : '⬛').join('')).join('\n');
        const t = 'LeagueInsider.au Guess the player #' + gameNo(st.day) + ' ' + (st.done === 'won' ? n : 'X') + '/' + MAX + '\n' + grid + '\nleagueinsider.au';
        if (navigator.share) navigator.share({ text: t }).catch(() => {});
        else if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => { note.textContent = 'Copied. Paste it anywhere.'; }, () => { note.textContent = 'Could not copy here.'; });
      };
      const story = mk('button', 'pk-btn', 'Share to story'); story.type = 'button';
      story.onclick = () => storyImage(st.guesses.map(g => score(P.byName.get(g.toLowerCase()), a)), note);
      const row = mk('div', 'gp-share'); row.append(sh, story, note); res.append(row);
      el.append(res);
    }
    if (!n) { el.append(mk('p', 'gp-empty', 'Start typing a name above. Every player in a 2027 NRL squad counts as a guess.')); return; }
    const head = mk('div', 'gp-row gp-head');
    ['Club', 'Position', 'Debut', 'Games', 'Contract'].forEach(h => head.append(mk('span', null, h)));
    el.append(head);
    st.guesses.slice().reverse().forEach(name => {
      const g = P.byName.get(name.toLowerCase()); if (!g) return;
      const sc = score(g, a);
      el.append(mk('div', 'gp-name', g.name));
      const row = mk('div', 'gp-row');
      [g.club, g.pos || '?', g.debut || 'None', g.games, g.until || '?'].forEach((v, i) => {
        const c = mk('div', 'gp-c is-' + sc[i][0]);
        c.append(mk('span', null, String(v)));
        if (sc[i][1]) c.append(mk('i', null, sc[i][1]));
        c.setAttribute('aria-label', ['Club', 'Position', 'Debut', 'Games', 'Contract'][i] + ' ' + v + ': ' + (sc[i][0] === 'g' ? 'match' : sc[i][0] === 'y' ? 'close' : 'no match') + (sc[i][1] === '↑' ? ', answer is higher' : sc[i][1] === '↓' ? ', answer is lower' : ''));
        row.append(c);
      });
      el.append(row);
    });
  });
})();

/* ---------- Pick your team: a 1–19 from one club's 2027 squad, or from every club ---------- */
(function () {
  const sel = document.getElementById('pk-club'), msg = document.getElementById('pk-msg');
  if (!sel) return;
  const KEY = 'leagueinsider-pickteam';
  const SLOTS = [[1, 'Fullback'], [2, 'Winger'], [3, 'Centre'], [4, 'Centre'], [5, 'Winger'], [6, 'Five-eighth'], [7, 'Halfback'], [8, 'Prop'], [9, 'Hooker'], [10, 'Prop'], [11, 'Second-row'], [12, 'Second-row'], [13, 'Lock'], [14, 'Interchange'], [15, 'Interchange'], [16, 'Interchange'], [17, 'Interchange'], [18, 'Reserve'], [19, 'Reserve']];
  const LINES = [[1], [2, 3, 4, 5], [6, 7], [8, 9, 10], [11, 13, 12], [14, 15, 16, 17], [18, 19]];
  const LINE_HEAD = { 5: 'Interchange', 6: 'Reserves' };
  const PLURAL = { Fullback: 'Fullbacks', Winger: 'Wingers', Centre: 'Centres', 'Five-eighth': 'Five-eighths', Halfback: 'Halfbacks', Hooker: 'Hookers', Prop: 'Props', 'Second-row': 'Second-rowers', Lock: 'Locks', Interchange: 'Forwards and hookers' };
  const BENCH = ['Prop', 'Second-row', 'Lock', 'Hooker'];
  const BACKS = ['Fullback', 'Winger', 'Centre', 'Five-eighth', 'Halfback'], FWDS = ['Hooker', 'Prop', 'Second-row', 'Lock'];
  const POS_ORDER = [...BACKS, ...FWDS];
  const ABBR = { Fullback: 'FB', Winger: 'WG', Centre: 'CE', 'Five-eighth': 'FE', Halfback: 'HB', Hooker: 'HK', Prop: 'PR', 'Second-row': '2R', Lock: 'LK' };
  let st = {};
  try { st = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { st = {}; }
  st.teams = st.teams || {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (_) { /* storage blocked */ } };
  const ALL = '*';
  function club() {
    if (window.nrlPickSlug) {
      const sq = moreSquad27();
      if (sq) {
        const want = window.nrlPickSlug; window.nrlPickSlug = '';
        for (const r of sq.values()) if (String(r.club).toLowerCase().replace(/[^a-z]+/g, '-') === want) { st.club = r.club; save(); break; }
      }
    }
    if (st.club == null) st.club = favTeam() || ALL; return st.club;
  }
  function pool() {
    const sq = moreSquad27(); if (!sq || !moreRows('player_stats')) return null;
    const S = moreStatMap(), c = club(), out = [];
    sq.forEach((r, name) => { if (c !== ALL && r.club !== c) return; const s = S.get(name); out.push({ name, club: r.club, pos: morePos(s), gp: s ? +s.gp || 0 : 0 }); });
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }
  const team = () => { const c = club(); st.teams[c] = st.teams[c] || {}; return st.teams[c]; };
  dash.draw('pk-club', el => {
    const sq = moreSquad27(); el.replaceChildren(); if (!sq) return;
    const o = document.createElement('option'); o.value = ALL; o.textContent = 'Dream team (every club)'; el.append(o);
    [...new Set([...sq.values()].map(r => r.club))].sort().forEach(c => { const x = document.createElement('option'); x.value = c; x.textContent = c; el.append(x); });
    el.value = club();
  });
  sel.addEventListener('change', () => { st.club = sel.value; save(); msg.textContent = ''; dash.draw('pk-field'); });
  dash.draw('pk-field', el => {
    el.replaceChildren();
    const P = pool();
    if (!P) { el.append(mk('p', 'sub', moreErr(['squads', 'player_stats']) ? 'Could not load the squads.' : 'Loading…')); return; }
    const T = team(), names = new Map(P.map(p => [p.name, p])), all = club() === ALL;
    Object.keys(T).forEach(k => { if (!names.has(T[k])) delete T[k]; });
    LINES.forEach((line, li) => {
      const row = mk('div', 'pk-line' + (LINE_HEAD[li] ? ' is-bench' : ''));
      if (LINE_HEAD[li]) el.append(mk('h3', 'pk-bench-h', LINE_HEAD[li]));
      line.forEach(n => {
        const pos = SLOTS[n - 1][1], cur = T[n] ? names.get(T[n]) : null;
        const card = mk('label', 'pk-slot' + (cur ? ' is-set' : ''));
        if (cur && CLUB[cur.club]) card.style.setProperty('--team', CLUB[cur.club]);
        const top = mk('span', 'pk-slot-top'); top.append(mk('b', 'pk-no', String(n)), mk('span', 'pk-pos', pos));
        const s = document.createElement('select'); s.className = 'dash-select pk-sel'; s.dataset.ddMin = '330';
        s.setAttribute('aria-label', n + ' ' + pos);
        const blank = document.createElement('option'); blank.value = ''; blank.textContent = 'Pick a player'; s.append(blank);
        // backs and forwards in their own groups, the group that suits this spot first; each player tagged with his position
        const ord = p => p.pos === pos ? -1 : POS_ORDER.indexOf(p.pos) < 0 ? 99 : POS_ORDER.indexOf(p.pos);
        const sorted = list => list.slice().sort((a, b) => ord(a) - ord(b) || a.name.localeCompare(b.name));
        const backs = sorted(P.filter(p => BACKS.includes(p.pos))), fwds = sorted(P.filter(p => FWDS.includes(p.pos))), other = sorted(P.filter(p => !BACKS.includes(p.pos) && !FWDS.includes(p.pos)));
        const groups = BACKS.includes(pos) || (pos === 'Reserve' && n === 18) ? [['Backs', backs], ['Forwards', fwds]] : [['Forwards', fwds], ['Backs', backs]];
        groups.push(['Position not listed', other]);
        groups.forEach(([lab, list]) => {
          if (!list.length) return;
          const g = document.createElement('optgroup'); g.label = lab;
          list.forEach(p => {
            const o = document.createElement('option'); o.value = p.name;
            o.dataset.label = p.name + (all ? ' · ' + p.club : '');
            if (p.pos) { o.dataset.tag = ABBR[p.pos] || p.pos; o.dataset.tagKind = BACKS.includes(p.pos) ? 'back' : 'fwd'; }
            // a player already picked at another number can't be picked again
            const at = Object.keys(T).find(k => T[k] === p.name && +k !== n);
            if (at) { o.disabled = true; o.dataset.label += ' · picked at ' + at; }
            o.textContent = o.dataset.label + (p.pos ? ' · ' + p.pos : '');
            g.append(o);
          });
          s.append(g);
        });
        s.value = cur ? cur.name : '';
        s.addEventListener('change', () => {
          const v = s.value;
          if (v) Object.keys(T).forEach(k => { if (T[k] === v && +k !== n) { delete T[k]; msg.textContent = v + ' moved to number ' + n + '.'; } });
          if (v) T[n] = v; else delete T[n];
          save(); dash.draw('pk-field');
        });
        card.append(top, s);
        if (cur && all) card.append(moreTag(cur.club));
        row.append(card);
      });
      el.append(row);
    });
  });
  document.getElementById('pk-fill').addEventListener('click', () => {
    const P = pool(); if (!P) return;
    const T = team(), used = new Set(Object.values(T));
    const best = list => list.filter(p => !used.has(p.name)).sort((a, b) => b.gp - a.gp || a.name.localeCompare(b.name))[0];
    let filled = 0;
    SLOTS.forEach(([n, pos]) => {
      if (T[n]) return;
      const p = best(P.filter(x => (pos === 'Interchange' ? BENCH : pos === 'Reserve' ? (n === 18 ? BACKS : BENCH) : [pos]).includes(x.pos))) || best(P);
      if (p) { T[n] = p.name; used.add(p.name); filled++; }
    });
    save(); msg.textContent = filled ? 'Filled ' + filled + ' spots with the players who played the most games in 2026. Change any of them.' : 'Every spot is already picked.';
    dash.draw('pk-field');
  });
  document.getElementById('pk-clear').addEventListener('click', () => { st.teams[club()] = {}; save(); msg.textContent = 'Cleared.'; dash.draw('pk-field'); });
  document.getElementById('pk-save').addEventListener('click', () => {
    const P = pool(); if (!P) return;
    const T = team(), names = new Map(P.map(p => [p.name, p]));
    if (Object.keys(T).length < SLOTS.length) { msg.textContent = 'Pick all ' + SLOTS.length + ' players first (' + Object.keys(T).length + ' of ' + SLOTS.length + ' so far). "Fill empty spots" can do the rest.'; return; }
    const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'), F = getComputedStyle(document.body).fontFamily || 'sans-serif';
    x.fillStyle = '#0A1A2F'; x.fillRect(0, 0, W, H);
    [['#F5B800', 0], ['#12804A', 56], ['#F5B800', 112]].forEach(([c, o]) => { x.fillStyle = c; x.beginPath(); x.moveTo(800 + o, 0); x.lineTo(837 + o, 0); x.lineTo(W, 240 - o * 1.4); x.lineTo(W, 290 - o * 1.4); x.closePath(); x.fill(); });
    const c = club(), all = c === ALL;
    x.fillStyle = '#F5B800'; x.font = '800 30px ' + F; x.fillText('MY 2027 TEAM', 80, 110);
    x.fillStyle = '#F4F6F8'; x.font = 'italic 900 76px ' + F; x.fillText((all ? 'Dream team' : c).toUpperCase(), 80, 190);
    const col = (n, cx, cy) => {
      const p = names.get(T[n]);
      x.fillStyle = all && CLUB[p.club] ? CLUB[p.club] : '#12804A'; x.beginPath(); x.arc(cx + 26, cy - 10, 26, 0, Math.PI * 2); x.fill();
      x.fillStyle = all && CLUB[p.club] ? teamInk(CLUB[p.club]) : '#FFFFFF'; x.font = '800 24px ' + F; x.textAlign = 'center'; x.fillText(String(n), cx + 26, cy - 2); x.textAlign = 'left';
      x.fillStyle = '#F4F6F8'; x.font = '800 32px ' + F; x.fillText(p.name, cx + 70, cy - 4);
      x.fillStyle = '#A9B8CC'; x.font = '600 21px ' + F; x.fillText((n > 13 && p.pos ? p.pos : SLOTS[n - 1][1]) + (all ? ' · ' + p.club : ''), cx + 70, cy + 24);
    };
    // starting 13 down the left (1–10) and top right (11–13), then the four interchange and two reserves
    for (let i = 0; i < 10; i++) col(i + 1, 80, 290 + i * 94);
    for (let i = 10; i < 13; i++) col(i + 1, 560, 290 + (i - 10) * 94);
    x.fillStyle = '#F5B800'; x.font = '800 22px ' + F; x.fillText('INTERCHANGE', 560, 580);
    for (let i = 13; i < 17; i++) col(i + 1, 560, 630 + (i - 13) * 94);
    x.fillStyle = '#F5B800'; x.font = '800 22px ' + F; x.fillText('RESERVES', 560, 1012);
    for (let i = 17; i < 19; i++) col(i + 1, 560, 1062 + (i - 17) * 94);
    x.strokeStyle = '#24406A'; x.lineWidth = 2; x.beginPath(); x.moveTo(80, 1250); x.lineTo(1000, 1250); x.stroke();
    x.fillStyle = '#A9B8CC'; x.font = '600 28px ' + F; x.fillText('Pick yours at leagueinsider.au', 80, 1300);
    x.fillStyle = '#F5B800'; x.font = '800 28px ' + F; x.textAlign = 'right'; x.fillText('@leagueinsider.au', 1000, 1300); x.textAlign = 'left';
    cv.toBlob(b => {
      if (!b) { msg.textContent = 'Could not make the image here.'; return; }
      const file = new File([b], 'my-2027-team.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: 'My 2027 team' }).catch(() => {}); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'my-2027-team.png'; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      msg.textContent = 'Saved my-2027-team.png.';
    }, 'image/png');
  });
})();

/* ---------- Coaches: every club's head coach, contract and results ---------- */
dash.draw('co-grid', el => {
  el.replaceChildren();
  const co = moreRows('coaches'), hh = moreRows('h2h_history'), r26 = moreRows('results_2026');
  if (!co || !hh || !r26) { el.append(mk('p', 'sub', moreErr(['coaches', 'h2h_history', 'results_2026']) ? 'Could not load the coaches.' : 'Loading…')); return; }
  const games = [...hh.map(g => ({ y: +g.season, h: g.home, a: g.away, hs: moreNum(g.home_score), as: moreNum(g.away_score) })),
    ...r26.map(g => ({ y: 2026, h: g.home, a: g.away, hs: moreNum(g.home_score), as: moreNum(g.away_score) }))].filter(g => g.hs != null && g.as != null);
  const rec = (club, from) => {
    let w = 0, l = 0, d = 0;
    games.forEach(g => { if (g.y < from || (g.h !== club && g.a !== club)) return; const us = g.h === club ? g.hs : g.as, them = g.h === club ? g.as : g.hs; if (us > them) w++; else if (us < them) l++; else d++; });
    return { w, l, d, n: w + l + d };
  };
  co.slice().sort((a, b) => (+a.since > 2027) - (+b.since > 2027) || a.club.localeCompare(b.club)).forEach(r => {
    const since = +r.since, until = +r.until, card = mk('div', 'co-card');
    if (CLUB[r.club]) card.style.setProperty('--team', CLUB[r.club]);
    const hd = mk('div', 'co-head'); hd.append(moreTag(r.club));
    if (until === 2027) hd.append(mk('span', 'co-flag', 'Contract ends 2027'));
    card.append(hd, mk('div', 'co-name', r.coach));
    const facts = mk('div', 'co-facts');
    const fact = (k, v) => { const f = mk('div', 'co-fact'); f.append(mk('span', null, k), mk('b', null, v)); facts.append(f); };
    if (since > 2027) fact('Starts', String(since));
    else fact('In charge', since === 2027 ? 'New for 2027' : 'Since ' + since + ' · 2027 is season ' + (2027 - since + 1));
    fact('Contract', 'To the end of ' + until);
    const interim = /interim/i.test(r.note || '');
    if (since <= 2026) {
      const from = interim ? 2026 : Math.max(since, 2022), x = rec(r.club, from);
      if (x.n) fact(interim ? 'Club in 2026' : since < 2022 ? 'Record 2022–26' : 'Record at club', x.w + '–' + x.l + (x.d ? '–' + x.d : '') + ' · ' + Math.round(x.w / x.n * 100) + '% won');
    }
    card.append(facts);
    if (r.note) card.append(mk('p', 'co-note', r.note));
    el.append(card);
  });
});

/* ---------- Venues: every ground on the 2027 draw ---------- */
(function () {
  const sel = document.getElementById('vn-club'); if (!sel) return;
  let pick = '';
  const ALIAS = { 'QLD Country Bank Stadium': 'Queensland Country Bank Stadium', 'Campbelltown Stadium': 'Campbelltown Sports Stadium', 'St George Venues Stadium': 'St George Venues Jubilee Stadium' };
  const CITY = { 'Forsyth Barr Stadium': 'Dunedin', 'Allegiant Stadium': 'Las Vegas' };
  const key = v => { const k = String(v || '').replace(/\s*\(.*?\)/g, '').replace(/,.*$/, '').trim(); return ALIAS[k] || k; };
  dash.draw('vn-club', el => {
    const d = moreRows('draw_2027'); el.replaceChildren(); if (!d) return;
    const o = document.createElement('option'); o.value = ''; o.textContent = 'All clubs'; el.append(o);
    [...new Set(d.flatMap(g => [g.home, g.away]))].filter(Boolean).sort().forEach(c => { const x = document.createElement('option'); x.value = c; x.textContent = c; el.append(x); });
    el.value = pick;
  });
  sel.addEventListener('change', () => { pick = sel.value; dash.draw('vn-grid'); });
  dash.draw('vn-grid', el => {
    el.replaceChildren();
    const d = moreRows('draw_2027'), r = moreRows('results_2026');
    if (!d || !r) { el.append(mk('p', 'sub', moreErr(['draw_2027', 'results_2026']) ? 'Could not load the venues.' : 'Loading…')); return; }
    const V = new Map(), get = k => { if (!V.has(k)) V.set(k, { name: k, city: CITY[k] || '', g27: [], g26: [] }); return V.get(k); };
    d.forEach(g => { if (g.venue) { const v = get(key(g.venue)); v.g27.push(g); } });
    r.forEach(g => { const k = key(g.venue); if (!V.has(k)) return; const v = V.get(k); v.g26.push(g); if (!v.city && g.city) v.city = g.city.replace(/,.*$/, ''); });
    let list = [...V.values()];
    if (pick) list = list.filter(v => v.g27.some(g => g.home === pick || g.away === pick));
    list.sort((a, b) => b.g27.length - a.g27.length || a.name.localeCompare(b.name));
    if (!list.length) { el.append(mk('p', 'sub', 'No venues found.')); return; }
    list.forEach(v => {
      const card = mk('div', 'vn-card');
      const hd = mk('div', 'vn-head'), nm = mk('div', 'vn-name');
      nm.append(mk('b', null, v.name), mk('span', null, v.city || ' '));
      const big = mk('div', 'vn-big'); big.append(mk('b', null, String(v.g27.length)), mk('span', null, v.g27.length === 1 ? 'game in 2027' : 'games in 2027'));
      hd.append(nm, big); card.append(hd);
      const homes = {}; v.g27.filter(g => !/magic round/i.test(g.venue)).forEach(g => { homes[g.home] = (homes[g.home] || 0) + 1; });
      const tags = mk('div', 'vn-tags');
      Object.entries(homes).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).forEach(([c, n]) => { const t = mk('span', 'vn-tag'); t.append(moreTag(c), mk('span', null, '×' + n)); tags.append(t); });
      if (tags.childElementCount) card.append(mk('div', 'vn-lbl', 'Home team'), tags);
      const extra = [];
      const magic = v.g27.filter(g => /magic round/i.test(g.venue)).length; if (magic) extra.push(magic + ' Magic Round games');
      if (pick) { const mine = v.g27.filter(g => g.home === pick || g.away === pick), h = mine.filter(g => g.home === pick).length; extra.push('The ' + pick + ' play ' + mine.length + ' here' + (h && h !== mine.length ? ' (' + h + ' at home)' : h ? ' at home' : '')); }
      if (extra.length) card.append(mk('p', 'vn-extra', extra.join(' · ')));
      const s = mk('div', 'vn-stats');
      const stat = (k, val) => { const f = mk('div', 'vn-stat'); f.append(mk('b', null, val), mk('span', null, k)); s.append(f); };
      const played = v.g26.filter(g => moreNum(g.home_score) != null);
      if (played.length) {
        const crowds = played.map(g => moreNum(g.attendance)).filter(n => n);
        stat('2026 games', String(played.length));
        if (crowds.length) { stat('Average crowd', Math.round(crowds.reduce((a, b) => a + b, 0) / crowds.length).toLocaleString('en-AU')); stat('Biggest crowd', Math.max(...crowds).toLocaleString('en-AU')); }
        const hw = played.filter(g => +g.home_score > +g.away_score).length;
        stat('Home team won', Math.round(hw / played.length * 100) + '%');
      } else s.append(mk('p', 'vn-none', 'No NRL games here in 2026.'));
      card.append(s);
      el.append(card);
    });
  });
})();

/* ---------- Compare teams: two clubs' 2026 seasons side by side ---------- */
(function () {
  const sa = document.getElementById('tcmp-a'), sb = document.getElementById('tcmp-b');
  if (!sa || !sb) return;
  const KEY = 'leagueinsider-tcompare';
  const ordinal = n => { const v = n % 100; return n + (v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); };
  let st = {};
  try { st = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { st = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ a: st.a, b: st.b })); } catch (_) { /* storage blocked */ } };
  const clubs = () => { const sq = moreSquad27(); return sq ? [...new Set([...sq.values()].map(r => r.club))].sort() : null; };
  const fill = (el, side) => {
    const cs = clubs(); el.replaceChildren(); if (!cs) return;
    if (!st.a) st.a = favTeam() && cs.includes(favTeam()) ? favTeam() : cs[0];
    if (!st.b) st.b = cs.find(c => c !== st.a);
    cs.forEach(c => { const o = document.createElement('option'); o.value = c; o.textContent = c; el.append(o); });
    el.value = st[side];
  };
  dash.draw('tcmp-a', el => fill(el, 'a'));
  dash.draw('tcmp-b', el => fill(el, 'b'));
  sa.addEventListener('change', () => { st.a = sa.value; save(); dash.draw('tcmp-out'); });
  sb.addEventListener('change', () => { st.b = sb.value; save(); dash.draw('tcmp-out'); });
  document.getElementById('tcmp-swap').addEventListener('click', () => { [st.a, st.b] = [st.b, st.a]; sa.value = st.a; sb.value = st.b; save(); dash.draw('tcmp-out'); });
  const pair = v => { const m = /^(\d+)\/(\d+)$/.exec(String(v || '')); return m ? [+m[1], +m[2]] : null; };
  // [label, how to read one game for this team, decimals, lower is better]
  const STATS = [
    ['Points scored', (g, s) => moreNum(g[s + '_score']), 1],
    ['Points conceded', (g, s, o) => moreNum(g[o + '_score']), 1, true],
    ['Tries', (g, s) => moreNum(g[s + '_tries']), 1],
    ['Completion rate', (g, s) => { const p = pair(g[s + '_completions']); return p && p[1] ? p[0] / p[1] * 100 : null; }, 0, false, '%'],
    ['Possession', (g, s) => moreNum(g[s + '_possession']), 0, false, '%'],
    ['Run metres', (g, s) => moreNum(g[s + '_run_metres']), 0],
    ['Line breaks', (g, s) => moreNum(g[s + '_line_breaks']), 1],
    ['Tackle breaks', (g, s) => moreNum(g[s + '_tackle_breaks']), 1],
    ['Offloads', (g, s) => moreNum(g[s + '_offloads']), 1],
    ['Kick metres', (g, s) => moreNum(g[s + '_kick_metres']), 0],
    ['Missed tackles', (g, s) => moreNum(g[s + '_missed_tackles']), 1, true],
    ['Errors', (g, s) => moreNum(g[s + '_errors']), 1, true],
    ['Penalties conceded', (g, s) => moreNum(g[s + '_penalties']), 1, true]
  ];
  const fmt = (v, d, u) => v == null ? '–' : v.toFixed(d) + (u || '');
  const played = g => moreNum(g.home_score) != null && moreNum(g.away_score) != null;
  dash.draw('tcmp-out', el => {
    el.replaceChildren();
    const R = moreRows('results_2026'), L = moreRows('ladder'), Hh = moreRows('h2h_history'), Co = moreRows('coaches');
    if (!R || !L || !Hh || !Co || !moreSquad27()) { el.append(mk('p', 'sub', moreErr(['results_2026', 'ladder', 'h2h_history', 'coaches', 'squads']) ? 'Could not load the team data.' : 'Loading…')); return; }
    const A = st.a, B = st.b;
    if (!A || !B) return;
    if (A === B) { el.append(mk('p', 'cmp-empty', 'Pick two different clubs to compare.')); return; }
    const sq = moreSquad27();
    const info = c => {
      const games = R.filter(g => played(g) && (g.home === c || g.away === c)).sort((x, y) => String(x.kickoff_utc).localeCompare(String(y.kickoff_utc)));
      const res = g => { const s = g.home === c ? 'home' : 'away', o = s === 'home' ? 'away' : 'home', d = +g[s + '_score'] - +g[o + '_score']; return d > 0 ? 'W' : d < 0 ? 'L' : 'D'; };
      const rec = list => { const r = { W: 0, L: 0, D: 0 }; list.forEach(g => r[res(g)]++); return r.W + '–' + r.L + (r.D ? '–' + r.D : ''); };
      const lad = L.filter(r => r.team === c).sort((x, y) => +y.season - +x.season)[0];
      const co = Co.find(r => r.club === c && +r.since <= 2027);
      return { c, games, res, lad, co, home: rec(games.filter(g => g.home === c && !/magic|las vegas/i.test(g.venue + ' ' + g.city))), away: rec(games.filter(g => g.away === c)),
        form: games.slice(-5).map(res), squad: [...sq.values()].filter(r => r.club === c).length };
    };
    const P = [info(A), info(B)];
    const heads = mk('div', 'cmp-heads');
    P.forEach((p, i) => {
      const c = mk('div', 'cmp-head ' + (i ? 'is-b' : 'is-a'));
      c.style.setProperty('--team', CLUB[p.c] || 'var(--nrl-line)');
      c.append(mk('div', 'cmp-name', p.c));
      const sub = mk('div', 'cmp-sub'); sub.append(moreTag(p.c));
      if (p.lad) sub.append(mk('span', null, ordinal(+p.lad.pos) + ' in 2026'));
      else sub.append(mk('span', null, 'New for 2027'));
      c.append(sub); heads.append(c);
    });
    el.append(heads);
    const facts = mk('div', 'cmp-facts');
    const fact = (label, vals) => { const r = mk('div', 'cmp-fact'); r.append(mk('div', 'cmp-fv is-a', vals[0]), mk('div', 'cmp-fl', label), mk('div', 'cmp-fv is-b', vals[1])); facts.append(r); };
    fact('2026 finish', P.map(p => p.lad ? ordinal(+p.lad.pos) + (p.lad.finish ? ' · ' + p.lad.finish : '') : '–'));
    fact('2026 record', P.map(p => p.lad ? p.lad.won + '–' + p.lad.lost + (+p.lad.drawn ? '–' + p.lad.drawn : '') + ' (' + p.lad.pts + ' pts)' : '–'));
    fact('Points difference', P.map(p => p.lad ? (+p.lad.pd > 0 ? '+' : '') + p.lad.pd : '–'));
    fact('Home / away', P.map(p => p.games.length ? p.home + ' / ' + p.away : '–'));
    fact('Last 5 games', P.map(p => p.form.length ? p.form.join(' ') : '–'));
    fact('Head coach', P.map(p => p.co ? p.co.coach + ' (since ' + p.co.since + ')' : '–'));
    fact('2027 squad', P.map(p => p.squad + ' players'));
    el.append(facts);
    // head to head, 2022 to 2026
    const hh = [...Hh.map(g => ({ y: +g.season, n: +g.round || 0, round: g.stage || g.round, h: g.home, a: g.away, hs: moreNum(g.home_score), as: moreNum(g.away_score), when: g.date || g.kickoff_utc || '' })),
      ...R.map(g => ({ y: 2026, n: 0, round: g.stage || g.round, h: g.home, a: g.away, hs: moreNum(g.home_score), as: moreNum(g.away_score), when: g.kickoff_utc || '' }))]
      .filter(g => g.hs != null && g.as != null && ((g.h === A && g.a === B) || (g.h === B && g.a === A)))
      .sort((x, y) => x.y - y.y || (x.n && y.n ? x.n - y.n : String(x.when).localeCompare(String(y.when))));
    const h2 = mk('div', 'cmp-stats');
    h2.append(mk('h3', null, 'Head to head since 2022'));
    if (!hh.length) h2.append(mk('p', 'sub', 'They haven’t played each other since 2022.'));
    else {
      const wins = [A, B].map(t => hh.filter(g => (g.h === t ? g.hs > g.as : g.as > g.hs)).length), draws = hh.length - wins[0] - wins[1];
      const sum = mk('div', 'tcmp-h2h');
      [0, 1].forEach(i => { const b = mk('div', 'tcmp-h2h-n ' + (i ? 'is-b' : 'is-a')); b.style.setProperty('--team', CLUB[[A, B][i]] || 'var(--nrl-line)'); b.append(mk('b', null, String(wins[i])), mk('span', null, (wins[i] === 1 ? 'win' : 'wins') + ' · ' + [A, B][i])); sum.append(b); if (!i) sum.append(mk('div', 'tcmp-h2h-mid', hh.length + (hh.length === 1 ? ' game' : ' games') + (draws ? ' · ' + draws + (draws === 1 ? ' draw' : ' draws') : ''))); });
      h2.append(sum);
      const list = mk('ul', 'tcmp-games');
      hh.slice(-5).reverse().forEach(g => {
        const li = mk('li');
        const w = g.hs > g.as ? g.h : g.as > g.hs ? g.a : '';
        li.append(mk('span', 'tcmp-when', g.y + ' · ' + (/^\d+$/.test(String(g.round)) ? 'Round ' + g.round : (g.round || ''))), mk('span', 'tcmp-score', g.h + ' ' + g.hs + ' – ' + g.as + ' ' + g.a), mk('span', 'tcmp-win', w ? w + ' won' : 'Draw'));
        list.append(li);
      });
      h2.append(mk('p', 'tcmp-lbl', 'Last ' + Math.min(5, hh.length) + ' meetings'), list);
    }
    el.append(h2);
    const sec = mk('div', 'cmp-stats');
    sec.append(mk('h3', null, '2026 averages per game'));
    if (!P[0].games.length && !P[1].games.length) { sec.append(mk('p', 'sub', 'Neither club played in 2026.')); el.append(sec); return; }
    STATS.forEach(([label, get, d, low, u]) => {
      const v = P.map(p => { const xs = p.games.map(g => { const s = g.home === p.c ? 'home' : 'away'; return get(g, s, s === 'home' ? 'away' : 'home'); }).filter(x => x != null); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; });
      if (v[0] == null && v[1] == null) return;
      const max = Math.max(v[0] || 0, v[1] || 0), r = mk('div', 'cmp-row');
      const better = v[0] == null || v[1] == null || v[0].toFixed(d) === v[1].toFixed(d) ? -1 : (low ? (v[0] < v[1] ? 0 : 1) : (v[0] > v[1] ? 0 : 1));
      [0, 1].forEach(i => {
        const side = mk('div', 'cmp-side ' + (i ? 'is-b' : 'is-a') + (better === i ? ' is-best' : ''));
        const bar = mk('span', 'cmp-bar'); bar.style.setProperty('--w', max ? Math.round((v[i] || 0) / max * 100) + '%' : '0%');
        side.append(mk('b', 'cmp-v', fmt(v[i], d, u)), bar); r.append(side);
        if (!i) r.append(mk('div', 'cmp-l', label));
      });
      sec.append(r);
    });
    sec.append(mk('p', 'pp-src', '2026 NRL games including finals, from NRL.com match stats. Head to head covers NRL games from 2022 to 2026. Home records leave out Magic Round and Las Vegas. The better average is highlighted; for points conceded, missed tackles, errors and penalties, lower is better.'));
    el.append(sec);
  });
})();

/* ---------- Share a comparison as a 1080×1350 post, drawn from what the comparison shows ---------- */
(function () {
  function draw(out, kind, note) {
    const heads = [...out.querySelectorAll('.cmp-head')];
    if (heads.length < 2) { note.textContent = kind === 'teams' ? 'Pick two clubs first.' : 'Pick two players first.'; return; }
    const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'), F = getComputedStyle(document.body).fontFamily || 'sans-serif';
    const col = el => (getComputedStyle(el).getPropertyValue('--team') || '').trim();
    // dark club colours (Broncos maroon, say) are lifted so they show on navy
    const lift = hex => { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, l = 0.299 * r + 0.587 * g + 0.114 * b; if (l > 110) return hex; const k = Math.min(.6, (110 - l) / 140 + .2); return 'rgb(' + [r, g, b].map(v => Math.round(v + (255 - v) * k)).join(',') + ')'; };
    const sides = heads.map(h => ({ name: (h.querySelector('.cmp-name') || h).textContent.trim(), sub: [...h.querySelectorAll('.cmp-sub > *')].map(e => e.textContent.trim()).filter(Boolean).join(' · '), c: /^#[0-9a-f]{6}$/i.test(col(h)) ? lift(col(h)) : '#5B7BA6' }));
    const facts = [...out.querySelectorAll('.cmp-fact')].slice(0, kind === 'teams' ? 5 : 4).map(r => [...r.children].map(e => e.textContent.trim()));
    const h2h = [...out.querySelectorAll('.tcmp-h2h-n b')].map(b => b.textContent.trim());
    const h2hMid = out.querySelector('.tcmp-h2h-mid');
    let stats = [...out.querySelectorAll('.cmp-row')].map(r => {
      const sd = [...r.querySelectorAll('.cmp-side')];
      return { l: (r.querySelector('.cmp-l') || {}).textContent || '', v: sd.map(s => (s.querySelector('.cmp-v') || {}).textContent || '–'), w: sd.map(s => parseFloat(s.querySelector('.cmp-bar') ? s.querySelector('.cmp-bar').style.getPropertyValue('--w') : '0') || 0), best: sd.map(s => s.classList.contains('is-best')) };
    });
    const top = 400 + facts.length * 46 + (h2h.length === 2 ? 86 : 0) + 60, rh = 60, room = Math.floor((1222 - top) / rh);
    stats = stats.slice(0, Math.max(0, room));
    const ink = hex => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.6 ? '#0A1A2F' : '#FFFFFF'; };
    const rr = (px, py, w, h, r) => { x.beginPath(); if (x.roundRect) x.roundRect(px, py, w, h, r); else x.rect(px, py, w, h); };
    const fit = (t, max, size, weight) => { let s = size; do { x.font = weight + ' ' + s + 'px ' + F; s -= 2; } while (x.measureText(t).width > max && s > 20); };
    const paint = logo => {
      x.fillStyle = '#0A1A2F'; x.fillRect(0, 0, W, H);
      let g = x.createRadialGradient(W, 130, 0, W, 130, 780); g.addColorStop(0, 'rgba(18,128,74,.31)'); g.addColorStop(1, 'rgba(18,128,74,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      [['#F5B800', 783, 385], ['#12804A', 839, 302], ['#F5B800', 895, 219]].forEach(([c, a, b]) => { x.fillStyle = c; x.globalAlpha = .92; x.beginPath(); x.moveTo(a, 0); x.lineTo(a + 37, 0); x.lineTo(W, b); x.lineTo(W, b + 55); x.closePath(); x.fill(); });
      x.globalAlpha = 1;
      if (logo) x.drawImage(logo, 88, 53, 106, 125);
      x.font = '800 58px ' + F; x.fillStyle = '#F4F6F8'; x.fillText('League', 224, 125); let w = x.measureText('League').width;
      x.fillStyle = '#F5B800'; x.fillText('Insider', 224 + w, 125); w += x.measureText('Insider').width;
      x.fillStyle = '#12804A'; rr(224 + w + 14, 89, 64, 44, 10); x.fill(); x.fillStyle = '#FFFFFF'; x.font = '800 30px ' + F; x.fillText('.au', 224 + w + 26, 121);
      x.fillStyle = '#DCE4EE'; x.font = '600 24px ' + F; x.fillText(kind === 'teams' ? 'NRL  ·  TEAM COMPARISON' : 'NRL  ·  PLAYER COMPARISON', 226, 163);
      // the two sides
      sides.forEach((sd, i) => {
        const bx = i ? 552 : 88, bw = 440;
        x.fillStyle = '#10243F'; rr(bx, 214, bw, 150, 22); x.fill();
        x.fillStyle = sd.c; rr(bx, 214, bw, 10, 5); x.fill();
        x.textAlign = i ? 'right' : 'left'; const tx = i ? bx + bw - 24 : bx + 24;
        fit(sd.name.toUpperCase(), bw - 48, 50, 'italic 900'); x.fillStyle = '#F4F6F8'; x.fillText(sd.name.toUpperCase(), tx, 292);
        fit(sd.sub, bw - 48, 24, '700'); x.fillStyle = '#A9B8CC'; x.fillText(sd.sub, tx, 334);
        x.textAlign = 'left';
      });
      x.fillStyle = '#F5B800'; x.beginPath(); x.arc(540, 289, 30, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#0A1A2F'; x.font = 'italic 900 26px ' + F; x.textAlign = 'center'; x.fillText('VS', 540, 298);
      // facts
      let y = 400;
      facts.forEach(([a, l, b]) => {
        x.strokeStyle = '#24406A'; x.lineWidth = 2; x.beginPath(); x.moveTo(88, y); x.lineTo(992, y); x.stroke();
        x.fillStyle = '#A9B8CC'; x.font = '800 17px ' + F; x.textAlign = 'center'; x.fillText(l.toUpperCase(), 540, y + 29);
        fit(a, 330, 23, '700'); x.fillStyle = '#F4F6F8'; x.textAlign = 'left'; x.fillText(a, 88, y + 30);
        fit(b, 330, 23, '700'); x.textAlign = 'right'; x.fillText(b, 992, y + 30);
        y += 46;
      });
      x.textAlign = 'left';
      if (h2h.length === 2) {
        y += 14;
        x.fillStyle = '#10243F'; rr(88, y, 904, 66, 18); x.fill();
        x.fillStyle = sides[0].c; x.font = 'italic 900 46px ' + F; x.fillText(h2h[0], 112, y + 50);
        x.fillStyle = sides[1].c; x.textAlign = 'right'; x.fillText(h2h[1], 968, y + 50);
        x.fillStyle = '#DCE4EE'; x.font = '800 20px ' + F; x.textAlign = 'center'; x.fillText('HEAD TO HEAD SINCE 2022' + (h2hMid ? '  ·  ' + h2hMid.textContent.trim().toUpperCase() : ''), 540, y + 41);
        x.textAlign = 'left'; y += 72;
      }
      // per-game averages
      y += 40;
      x.fillStyle = '#F5B800'; x.font = '800 22px ' + F; x.fillText('2026 AVERAGES PER GAME', 88, y); y += 14;
      stats.forEach(r => {
        x.fillStyle = '#DCE4EE'; x.font = '800 18px ' + F; x.textAlign = 'center'; x.fillText(r.l.toUpperCase(), 540, y + 24);
        x.font = '900 28px ' + F; x.textAlign = 'left'; x.fillStyle = r.best[0] ? '#F4F6F8' : '#A9B8CC'; x.fillText(r.v[0], 88, y + 26);
        x.textAlign = 'right'; x.fillStyle = r.best[1] ? '#F4F6F8' : '#A9B8CC'; x.fillText(r.v[1], 992, y + 26); x.textAlign = 'left';
        const L = 430, by = y + 36;
        x.fillStyle = 'rgba(255,255,255,.07)'; rr(88, by, L, 12, 6); x.fill(); rr(992 - L, by, L, 12, 6); x.fill();
        x.globalAlpha = r.best[0] ? 1 : .45; x.fillStyle = sides[0].c; const wa = L * r.w[0] / 100; if (wa > 0) { rr(88 + L - wa, by, wa, 12, 6); x.fill(); }
        x.globalAlpha = r.best[1] ? 1 : .45; x.fillStyle = sides[1].c; const wb = L * r.w[1] / 100; if (wb > 0) { rr(992 - L, by, wb, 12, 6); x.fill(); }
        x.globalAlpha = 1; y += rh;
      });
      x.strokeStyle = '#24406A'; x.lineWidth = 2; x.beginPath(); x.moveTo(88, 1250); x.lineTo(992, 1250); x.stroke();
      x.fillStyle = '#A9B8CC'; x.font = '600 28px ' + F; x.fillText('Compare any two at leagueinsider.au', 88, 1300);
      x.fillStyle = '#F5B800'; x.font = '800 28px ' + F; x.textAlign = 'right'; x.fillText('@leagueinsider.au', 992, 1300); x.textAlign = 'left';
      const name = (kind === 'teams' ? 'team' : 'player') + '-comparison-' + sides.map(s => s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')).join('-v-') + '.png';
      cv.toBlob(b => {
        if (!b) { note.textContent = 'Could not make the image here.'; return; }
        const file = new File([b], name, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return; }
        const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        note.textContent = 'Saved ' + name + '.';
      }, 'image/png');
    };
    const svg = document.querySelector('.nrl-mark svg');
    if (!svg) { paint(null); return; }
    const c = svg.cloneNode(true); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', '132'); c.setAttribute('height', '156');
    const img = new Image(); img.onload = () => paint(img); img.onerror = () => paint(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c));
  }
  ['cmp-img', 'tcmp-img'].forEach(id => {
    const b = document.getElementById(id); if (!b) return;
    b.addEventListener('click', () => { const sec = b.closest('section'), note = sec.querySelector('.cmp-note'); note.textContent = ''; draw(sec.querySelector('.cmp-out'), b.dataset.kind, note); });
  });
})();

/* ---------- Career path: a daily game, name the player from the clubs he's played for ---------- */
(function () {
  const q = document.getElementById('cp-q'), go = document.getElementById('cp-go'), err = document.getElementById('cp-err');
  if (!q || !go) return;
  const KEY = 'leagueinsider-career', MAX = 6, START = Date.UTC(2026, 11, 31);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: SYD, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const gameNo = day => Math.round((Date.parse(day + 'T00:00:00Z') - START) / 86400000) + 1;
  let st = {};
  try { st = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { st = {}; }
  st.stats = st.stats || { played: 0, won: 0, streak: 0, best: 0 };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (_) { /* storage blocked */ } };
  const fresh = () => { const d = today(); if (st.day !== d) { st.day = d; st.guesses = []; st.done = ''; save(); } };
  fresh();
  const yrs = (a, b) => a === b ? String(a) : a + '–' + String(b).slice(-2);
  let cache = null, cacheKey = '';
  function data() {
    const cc = moreRows('career_clubs'), sq = moreSquad27(), cr = moreRows('careers'), ps = moreRows('player_stats');
    if (!cc || !sq || !cr || !ps) return null;
    const key = cc.length + ':' + sq.size + ':' + cr.length;
    if (cache && cacheKey === key) return cache;
    const C = new Map(cr.map(r => [r.player, r])), S = moreStatMap();
    // answers come from the Wikipedia histories only, so the daily answer doesn't move when season-list histories are added
    const paths = new Map(cc.filter(r => r.src !== 'season').map(r => [r.player, String(r.clubs || '').split('|').filter(Boolean).map(x => { const i = x.lastIndexOf(':'), [a, b] = x.slice(i + 1).split('-').map(Number); return { club: x.slice(0, i), a, b }; })]));
    const all = [...sq.keys()].sort((a, b) => a.localeCompare(b));
    const answers = [];
    paths.forEach((p, name) => {
      const r = sq.get(name), c = C.get(name), s = S.get(name);
      if (!r || !c || +c.nrl_games < 50 || !p.length) return;
      const path = p.slice(), last = path[path.length - 1];
      if (r.club && last && r.club !== last.club && CLUB[r.club]) path.push({ club: r.club, a: 2027, b: 2027, next: true });
      if (path.length < 2) return;
      answers.push({ name, path, club27: r.club, pos: morePos(s), debut: c.nrl_debut, games: c.nrl_games, born: s && s.birthplace ? s.birthplace : '', initials: name.split(/\s+/).map(w => w[0]).join('.') + '.' });
    });
    answers.sort((a, b) => a.name.localeCompare(b.name));
    cache = { all, byLow: new Map(all.map(n => [n.toLowerCase(), n])), paths, answers }; cacheKey = key;
    return cache;
  }
  function answer(D) {
    let h = 2166136261; const s = 'li-career-' + st.day;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return D.answers[h % D.answers.length];
  }
  const CLUES = [['Position', a => a.pos || 'Not listed'], ['NRL debut', a => a.debut], ['NRL games', a => a.games + ' (to the end of 2026)'], ['Born in', a => a.born || 'Not listed'], ['Initials', a => a.initials]];
  function guess() {
    const D = data(); if (!D || st.done) return;
    const v = q.value.trim(), name = D.byLow.get(v.toLowerCase());
    if (!v) { err.textContent = 'Type a player first.'; return; }
    if (!name) { err.textContent = 'Pick a player from the list: they need to be in a 2027 NRL squad.'; return; }
    if (st.guesses.includes(name)) { err.textContent = 'You’ve already guessed ' + name + '.'; return; }
    err.textContent = ''; st.guesses.push(name);
    const a = answer(D);
    if (name === a.name || st.guesses.length >= MAX) {
      st.done = name === a.name ? 'won' : 'lost'; st.stats.played++;
      if (st.done === 'won') { st.stats.won++; st.stats.streak = st.stats.last === gameNo(st.day) - 1 ? st.stats.streak + 1 : 1; st.stats.best = Math.max(st.stats.best, st.stats.streak); } else st.stats.streak = 0;
      st.stats.last = gameNo(st.day);
    }
    save(); q.value = ''; dash.draw('cp-board'); dash.draw('cp-guesses'); ['dg-career-dots', 'dg-career-st', 'dg-career-play'].forEach(k => dash.draw(k));
  }
  go.addEventListener('click', guess);
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); guess(); } });
  q.addEventListener('input', () => { err.textContent = ''; });
  dash.draw('cp-names', el => { el.replaceChildren(); const D = data(); if (!D) return; D.all.forEach(n => { const o = document.createElement('option'); o.value = n; el.append(o); }); });
  dash.draw('dg-career-k', el => { fresh(); el.textContent = 'Daily game · #' + gameNo(st.day); });
  dash.draw('dg-career-dots', el => {
    fresh(); el.replaceChildren(); const D = data(), a = D ? answer(D) : null;
    for (let i = 0; i < MAX; i++) { const g = st.guesses[i]; el.append(mk('i', g ? (a && g === a.name ? 'is-ok' : 'is-miss') : '')); }
  });
  dash.draw('dg-career-st', el => { fresh(); const n = st.guesses.length; el.textContent = st.done === 'won' ? 'Solved in ' + n : st.done ? 'Out of guesses' : n ? (MAX - n) + ' guesses left' : 'Not played yet'; });
  dash.draw('dg-career-play', el => { fresh(); el.textContent = st.done ? (st.done === 'won' ? 'Solved ✓' : 'See answer') : st.guesses.length ? 'Continue' : 'Play'; el.classList.toggle('is-done', !!st.done); });
  dash.draw('cp-board', el => {
    fresh(); el.replaceChildren();
    const D = data();
    if (!D) { el.append(mk('p', 'sub', moreErr(['career_clubs', 'squads', 'careers', 'player_stats']) ? 'Could not load the game.' : 'Loading…')); return; }
    const a = answer(D), n = st.guesses.length, wrong = st.done === 'won' ? n - 1 : n;
    q.disabled = go.disabled = !!st.done;
    const head = mk('div', 'cp-head');
    head.append(mk('span', 'cp-no', 'Career path #' + gameNo(st.day)), mk('b', null, st.done ? (st.done === 'won' ? 'Got it in ' + n : 'Out of guesses') : 'Guess ' + Math.min(n + 1, MAX) + ' of ' + MAX));
    el.append(head);
    const path = mk('ol', 'cp-path');
    a.path.forEach(s => {
      const li = mk('li', 'cp-step' + (s.next ? ' is-next' : ''));
      if (CLUB[s.club]) li.style.setProperty('--team', CLUB[s.club]);
      li.append(CLUB[s.club] ? moreTag(s.club) : mk('span', 'cp-ext', s.club), mk('span', 'cp-yrs', s.next ? 'Signed for 2027' : yrs(s.a, s.b)));
      path.append(li);
    });
    el.append(path);
    const clues = mk('div', 'cp-clues');
    CLUES.forEach(([k, f], i) => {
      const open = st.done || i < wrong, c = mk('div', 'cp-clue' + (open ? ' is-open' : ''));
      c.append(mk('span', null, k), mk('b', null, open ? String(f(a)) : 'Wrong guess ' + (i + 1) + ' reveals this'));
      clues.append(c);
    });
    el.append(clues);
    if (st.done) {
      const res = mk('div', 'gp-result ' + (st.done === 'won' ? 'is-won' : 'is-lost'));
      res.append(mk('b', null, st.done === 'won' ? 'Nice one! It was ' + a.name + (n === 1 ? ', first guess.' : ', in ' + n + ' guesses.') : 'Unlucky. It was ' + a.name + '.'));
      res.append(mk('span', null, 'Played ' + st.stats.played + ' · Won ' + st.stats.won + ' · Streak ' + st.stats.streak + ' · Best ' + st.stats.best + '. A new player at midnight, Sydney time.'));
      const sh = mk('button', 'pk-btn is-main', 'Share result'); sh.type = 'button';
      const note = mk('span', 'gp-copied'); note.setAttribute('aria-live', 'polite');
      sh.onclick = () => {
        const sq = st.guesses.map((g, i) => g === a.name ? '🟩' : '🟥').join('') + '⬜'.repeat(MAX - n);
        const t = 'LeagueInsider.au Career path #' + gameNo(st.day) + ' ' + (st.done === 'won' ? n : 'X') + '/' + MAX + '\n' + sq + '\n' + a.path.length + ' clubs · leagueinsider.au';
        if (navigator.share) navigator.share({ text: t }).catch(() => {});
        else if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => { note.textContent = 'Copied. Paste it anywhere.'; }, () => { note.textContent = 'Could not copy here.'; });
      };
      const story = mk('button', 'pk-btn', 'Share to story'); story.type = 'button';
      story.onclick = () => {
        const sq = st.guesses.map(g => g === a.name ? '🟩' : '🟥').join('') + '⬜'.repeat(MAX - n);
        const t = 'LeagueInsider.au Career path #' + gameNo(st.day) + ' ' + (st.done === 'won' ? n : 'X') + '/' + MAX + '\n' + sq + '\n' + a.path.length + ' clubs';
        if (window.LI && window.LI.story) window.LI.story(t, st.done === 'won' ? (n <= 2 ? 'Genius! Named him from his clubs.' : 'Got him from his clubs!') : 'Stumped me today', note, st.done === 'won');
      };
      const row = mk('div', 'gp-share'); row.append(sh, story, note); res.append(row);
      el.append(res);
    }
  });
  dash.draw('cp-guesses', el => {
    el.replaceChildren(); const D = data(); if (!D || !st.guesses.length) return;
    const a = answer(D), mine = new Set(a.path.map(s => s.club));
    el.append(mk('h3', 'cp-gh', 'Your guesses'));
    st.guesses.slice().reverse().forEach(g => {
      const ok = g === a.name, row = mk('div', 'cp-g' + (ok ? ' is-ok' : ''));
      row.append(mk('span', 'cp-mark', ok ? '✓' : '✗'), mk('b', null, g));
      const p = D.paths.get(g);
      if (!ok && p) { const shared = [...new Set(p.map(s => s.club))].filter(c => mine.has(c)); row.append(mk('span', 'cp-shared', shared.length ? 'Also played for ' + shared.join(', ') : 'No clubs in common')); }
      el.append(row);
    });
  });
})();


// ---------- State of Origin tab ----------
(function () {
  // days until Game I, 26 May 2027, counted in Sydney dates
  const days = document.getElementById('so-days'), dl = document.getElementById('so-dl');
  if (days) {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).split('-').map(Number);
    const n = Math.round((Date.UTC(2027, 4, 26) - Date.UTC(parts[0], parts[1] - 1, parts[2])) / 864e5);
    if (n > 0) { days.textContent = n; dl.textContent = n === 1 ? 'day to Game I' : 'days to Game I'; }
    else if (n === 0) { days.textContent = 'Today'; dl.textContent = 'Game I'; }
    else { days.textContent = '2027'; dl.textContent = 'series under way'; }
  }
  // the last 10 series, newest first
  const ten = document.getElementById('so-ten');
  if (ten) {
    [['2026', 'NSW'], ['2025', 'QLD'], ['2024', 'NSW'], ['2023', 'QLD'], ['2022', 'QLD'], ['2021', 'NSW'], ['2020', 'QLD'], ['2019', 'NSW'], ['2018', 'NSW'], ['2017', 'QLD']].forEach(([y, w]) => {
      const c = mk('div', 'so-yr ' + (w === 'NSW' ? 'so-nsw' : 'so-qld'));
      c.append(mk('b', null, y), mk('span', null, w));
      ten.append(c);
    });
  }
  // the NRL clubs with a bye in each Origin round, from the 2027 draw
  dash.draw('so-byes', el => {
    const d = moreRows('draw_2027');
    if (!d) { el.textContent = ''; return; }
    const rd = el.dataset.round, all = new Set(), play = new Set();
    d.forEach(g => { all.add(g.home); all.add(g.away); if (String(g.round) === rd) { play.add(g.home); play.add(g.away); } });
    const off = [...all].filter(t => t && !play.has(t)).sort();
    el.textContent = off.length ? 'NRL Round ' + rd + ' byes (' + off.length + '): ' + off.join(', ') : '';
  });
})();

})();
