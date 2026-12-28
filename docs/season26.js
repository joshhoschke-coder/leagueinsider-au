(function () {
// ---------- 2026 season: results, scorers and match stats ----------
  const SYD = 'Australia/Sydney';
  const fDay = new Intl.DateTimeFormat('en-AU', { timeZone: SYD, weekday: 'short', day: 'numeric', month: 'short' });
  const fTime = new Intl.DateTimeFormat('en-AU', { timeZone: SYD, hour: 'numeric', minute: '2-digit', hour12: true });
  const fNum = d3.format(',');
  const CLUB = window.NRL_CLUB || { Broncos: '#8A1538', Raiders: '#8DC63F', Bulldogs: '#1D6FD1', Sharks: '#00A9D8', Dolphins: '#E3262E', Titans: '#2BA8E0', 'Sea Eagles': '#8E1F4F', Storm: '#7B3FB5', Knights: '#1F5FB8', Cowboys: '#F2C230', Eels: '#FFD200', Panthers: '#E3197E', Rabbitohs: '#00A651', Dragons: '#E2231A', Roosters: '#D71920', Warriors: '#9BA3AD', 'Wests Tigers': '#F57921', Bears: '#FF1E1E' };
  const STATS = [
    ['possession', 'Possession %'], ['completions', 'Completions'], ['run_metres', 'Run metres'], ['line_breaks', 'Line breaks'],
    ['tackle_breaks', 'Tackle breaks'], ['offloads', 'Offloads'], ['kick_metres', 'Kick metres'], ['missed_tackles', 'Missed tackles', true],
    ['errors', 'Errors', true], ['penalties', 'Penalties conceded', true], ['sin_bins', 'Sin bins', true]
  ];
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const dot = (c) => { const i = el('i', 'nrl-cdot'); i.style.background = CLUB[c] || 'var(--nrl-muted)'; return i; };
  const mark = (e, src, field, where) => { e.dataset.source = src; e.dataset.field = field; if (where) e.dataset.where = where; return e; };
  window.s26 = window.s26 || { year: '2027', round: null, team: '' };
  window.s26.year = '2027'; // the Draw tab shows the 2027 season only
  const SRC = () => 'results_' + window.s26.year;

  function games(S = window.s26) {
    const src = 'results_' + S.year, d = dash.data(src);
    if (d.status !== 'ok' || !d.data.length) return null;
    return d.data.map(r => {
      const played = r.home_score != null && r.home_score !== '';
      return { ...r, _src: src, played, round: +r.round, home_score: played ? +r.home_score : null, away_score: played ? +r.away_score : null, t: Date.parse(r.kickoff_utc) };
    });
  }
  function events() {
    const d = dash.data('scoring_2026');
    if (d.status !== 'ok') return null;
    const by = new Map();
    d.data.forEach(e => { const k = e.game_id; if (!by.has(k)) by.set(k, []); by.get(k).push({ ...e, minute: +e.minute }); });
    return by;
  }
  const rounds = (all) => [...new Map(all.map(g => [g.round, g.stage])).entries()].sort((a, b) => a[0] - b[0]);
  const curRound = (all, S = window.s26) => {
    if (S.round != null && all.some(g => g.round === S.round)) return S.round;
    const up = all.filter(g => !g.played && g.t > Date.now()).sort((a, b) => a.t - b.t);
    return up.length ? up[0].round : d3.max(all, g => g.round);
  };

  // ----- season summary + leaders (worked out from the two files) -----
  dash.calc('s26_leaders', {
    title: '2026 point scorers',
    description: 'Tries, goals, field goals and points for every player who scored in the 2026 NRL season, finals included (try 4, goal 2, field goal 1, 2-point field goal 2).',
    inputs: ['scoring_2026'],
    fn: (scoring) => {
      const m = new Map();
      scoring.forEach(e => {
        if (e.type === 'Sin bin' || e.type === 'Send off') return;
        const k = e.player + '|' + e.team;
        if (!m.has(k)) m.set(k, { player: e.player, team: e.team, tries: 0, goals: 0, field_goals: 0, points: 0 });
        const r = m.get(k);
        if (e.type === 'Try') r.tries += 1;
        else if (e.type === 'Conversion' || e.type === 'Penalty goal') r.goals += 1;
        else if (e.type === 'Field goal' || e.type === '2-point field goal') r.field_goals += 1;
        else return;
        r.points += ({ 'Try': 4, 'Conversion': 2, 'Penalty goal': 2, 'Field goal': 1, '2-point field goal': 2 })[e.type] || 0;
      });
      return [...m.values()];
    }
  });
  dash.calc('s26_summary', {
    title: '2026 season summary',
    description: 'Grand final result, games played, total tries and points, and the season\'s top try scorer and point scorer.',
    inputs: ['results_2026', 's26_leaders'],
    fn: (results, leaders) => {
      const gf = results.find(r => r.stage === 'Grand Final') || {};
      const hs = +gf.home_score, as = +gf.away_score;
      const tt = leaders.slice().sort((a, b) => b.tries - a.tries || b.points - a.points)[0] || {};
      const tp = leaders.slice().sort((a, b) => b.points - a.points || b.tries - a.tries)[0] || {};
      return [{
        premier: hs > as ? gf.home : gf.away, runner_up: hs > as ? gf.away : gf.home,
        gf_w: Math.max(hs, as), gf_l: Math.min(hs, as), gf_venue: gf.venue || null,
        games: results.length,
        tries: d3.sum(results, r => +r.home_tries + +r.away_tries),
        golden_point: results.filter(r => r.golden_point === 'yes').length,
        top_try: tt.player || null, top_try_n: tt.tries || null, top_try_team: tt.team || null,
        top_pts: tp.player || null, top_pts_n: tp.points || null, top_pts_team: tp.team || null
      }];
    }
  });
  dash.calc('s27_summary', {
    title: '2027 draw summary',
    description: 'Number of games and rounds in NRL.com\'s 2027 draw, and when and where the season starts.',
    inputs: ['results_2027'],
    fn: (draw) => {
      const first = draw.slice().sort((a, b) => a.kickoff_utc.localeCompare(b.kickoff_utc))[0] || {};
      return [{ games: draw.length, rounds: new Set(draw.map(r => r.round)).size, clubs: new Set(draw.flatMap(r => [r.home, r.away])).size, first_kickoff: first.kickoff_utc || null, first_city: first.city || null }];
    }
  });
  // ----- head to head and recent form (worked out from every result since 2022) -----
  dash.calc('all_results', {
    title: 'Every NRL result since 2022',
    description: 'Every played NRL premiership game from 2022 on in one list, from the 2022–2025 results file and the 2026 and 2027 results, in the order they were played.',
    inputs: ['h2h_history', 'results_2026', 'results_2027'],
    fn: (history, results2026, results2027) => {
      const out = [];
      const add = (r, season, src) => {
        if (r.home_score == null || r.home_score === '' || r.away_score == null || r.away_score === '') return;
        out.push({ key: season + '|' + r.id, season: +season, round: +r.round, stage: r.stage, home: r.home, away: r.away, home_score: +r.home_score, away_score: +r.away_score, src, src_id: r.id });
      };
      history.forEach(r => add(r, r.season, 'h2h_history'));
      results2026.forEach(r => add(r, 2026, 'results_2026'));
      results2027.forEach(r => add(r, 2027, 'results_2027'));
      return out.sort((a, b) => (a.season * 100 + a.round) - (b.season * 100 + b.round));
    }
  });
  dash.calc('h2h_games', {
    title: 'Last five meetings',
    description: 'For each 2026 and 2027 game, the last five times the two clubs met before it, most recent first (2022 onwards).',
    inputs: ['all_results', 'results_2026', 'results_2027'],
    fn: (all, results2026, results2027) => {
      const out = [];
      const each = (g, season) => {
        const before = season * 100 + +g.round;
        const met = all.filter(r => r.season * 100 + r.round < before && ((r.home === g.home && r.away === g.away) || (r.home === g.away && r.away === g.home)));
        met.slice(-5).reverse().forEach((r, i) => out.push({ game: season + '|' + g.id, n: i + 1, season: r.season, stage: r.stage, home: r.home, home_score: r.home_score, away: r.away, away_score: r.away_score }));
      };
      results2026.forEach(g => each(g, 2026));
      results2027.forEach(g => each(g, 2027));
      return out;
    }
  });
  dash.calc('h2h_summary', {
    title: 'Head-to-head record',
    description: 'For each 2026 and 2027 game, how many of the two clubs\' last five meetings before it each club won, and how many were drawn.',
    inputs: ['h2h_games'],
    fn: (meetings) => {
      const m = new Map();
      meetings.forEach(r => {
        if (!m.has(r.game)) m.set(r.game, { game: r.game, meetings: 0, wins: {}, draws: 0 });
        const s = m.get(r.game); s.meetings += 1;
        if (r.home_score === r.away_score) s.draws += 1;
        else { const w = r.home_score > r.away_score ? r.home : r.away; s.wins[w] = (s.wins[w] || 0) + 1; }
      });
      return [...m.values()].flatMap(s => Object.entries(s.wins).map(([team, wins]) => ({ game: s.game, team, wins, meetings: s.meetings, draws: s.draws })).concat(Object.keys(s.wins).length ? [] : [{ game: s.game, team: '', wins: 0, meetings: s.meetings, draws: s.draws }]));
    }
  });
  dash.calc('form_last5', {
    title: 'Recent form',
    description: 'For each club in each 2026 and 2027 game, its last five games before it (any opponent, finals included): results oldest to newest, wins, losses, draws, and average points scored and conceded.',
    inputs: ['all_results', 'results_2026', 'results_2027'],
    fn: (all, results2026, results2027) => {
      const out = [];
      const each = (g, season) => {
        const before = season * 100 + +g.round;
        [g.home, g.away].forEach(team => {
          const last = all.filter(r => r.season * 100 + r.round < before && (r.home === team || r.away === team)).slice(-5);
          let wins = 0, losses = 0, draws = 0, pf = 0, pa = 0, form = '';
          last.forEach(r => {
            const f = r.home === team ? r.home_score : r.away_score, a = r.home === team ? r.away_score : r.home_score;
            pf += f; pa += a;
            if (f > a) { wins++; form += 'W'; } else if (f < a) { losses++; form += 'L'; } else { draws++; form += 'D'; }
          });
          const n = last.length;
          out.push({ game: season + '|' + g.id, team, games: n, form, wins, losses, draws, avg_for: n ? Math.round(pf / n * 10) / 10 : null, avg_against: n ? Math.round(pa / n * 10) / 10 : null });
        });
      };
      results2026.forEach(g => each(g, 2026));
      results2027.forEach(g => each(g, 2027));
      return out;
    }
  });
  const s27 = (f) => { const d = dash.data('s27_summary'); return d.status === 'ok' && d.data && d.data[0] ? d.data[0][f] : null; };
  [['s27-games', 'games'], ['s27-rounds', 'rounds'], ['s27-clubs', 'clubs'], ['s27-city', 'first_city']].forEach(([name, f]) => dash.draw(name, e => { const v = s27(f); e.textContent = v == null ? '—' : String(v); }));
  dash.draw('s27-start', e => { const v = s27('first_kickoff'); e.textContent = v ? fDay.format(new Date(v)) : '—'; });
  const sum = (f) => { const d = dash.data('s26_summary'); return d.status === 'ok' && d.data && d.data[0] ? d.data[0][f] : null; };
  [['s26-premier', 'premier'], ['s26-runnerup', 'runner_up'], ['s26-gfw', 'gf_w'], ['s26-gfl', 'gf_l'], ['s26-gfv', 'gf_venue'],
   ['s26-games-n', 'games'], ['s26-gp-n', 'golden_point'], ['s26-top-try', 'top_try'], ['s26-top-try-n', 'top_try_n'], ['s26-top-try-team', 'top_try_team'],
   ['s26-top-pts', 'top_pts'], ['s26-top-pts-n', 'top_pts_n'], ['s26-top-pts-team', 'top_pts_team']
  ].forEach(([name, f]) => dash.draw(name, e => {
    const v = sum(f);
    if (v != null && (f === 'top_try' || f === 'top_pts') && window.nrlPName) e.replaceChildren(window.nrlPName(String(v), sum(f + '_team')));
    else e.textContent = v == null ? '—' : String(v);
  }));
  dash.draw('s26-tries-n', e => { const v = sum('tries'); e.textContent = v == null ? '—' : fNum(v); });

  // ----- one game browser per tab: the Draw tab (2027) and Previous years (2026) -----
  function browser(P, S) {
  // ----- controls -----
  function redraw() { [P + '-round', P + '-team', P + '-heading', P + '-byes', P + '-games', P + '-year-title'].forEach(n => dash.draw(n)); buttons(); mineState(); }
  // "My team": shows every game of the club picked on the Teams tab; again for the whole round
  const fav = () => (window.nrlFavTeam ? window.nrlFavTeam() : '');
  function mineState() {
    const f = fav();
    document.querySelectorAll('#' + P + '-mine').forEach(b => { b.setAttribute('aria-pressed', String(!!f && S.team === f)); });
  }
  document.querySelectorAll('#' + P + '-mine').forEach(b => b.addEventListener('click', () => {
    const f = fav();
    if (!f) { document.querySelectorAll('#nav-teams').forEach(n => n.click()); return; }
    S.team = S.team === f ? '' : f; S.round = null; redraw();
  }));
  dash.onData(() => mineState());
  function buttons() {
    const all = games(S);
    const rs = all ? rounds(all).map(r => r[0]) : [];
    const r = all ? curRound(all, S) : null, off = !all || !!S.team;
    document.querySelectorAll('#' + P + '-prev').forEach(b => { b.disabled = off || r <= rs[0]; });
    document.querySelectorAll('#' + P + '-next').forEach(b => { b.disabled = off || r >= rs[rs.length - 1]; });
  }
  // the round's games slide off one side and the next round's slide in (see nrlSlide in app.js)
  const listBox = () => document.querySelector('#' + P + '-results .s26-list');
  const slide = (dir, change, from) => (window.nrlSlide ? window.nrlSlide(listBox(), dir, change, from) : change());
  const step = (dir, from) => {
    const all = games(S); if (!all) return;
    const rs = rounds(all).map(r => r[0]); const i = rs.indexOf(curRound(all, S));
    const n = rs[Math.min(rs.length - 1, Math.max(0, i + dir))];
    if (n === rs[i]) return;
    slide(dir, () => { S.round = n; redraw(); }, from);
  };
  const can = dir => { const b = document.getElementById(P + (dir > 0 ? '-next' : '-prev')); return !!b && !b.disabled; };
  const arm = () => { if (window.nrlSwipe) window.nrlSwipe(listBox(), can, step); };
  arm(); dash.onData(arm);
  document.querySelectorAll('#' + P + '-prev').forEach(b => b.addEventListener('click', () => step(-1)));
  document.querySelectorAll('#' + P + '-next').forEach(b => b.addEventListener('click', () => step(1)));
  dash.onData(() => buttons());
  dash.draw(P + '-round', sel => {
    const all = games(S);
    sel.replaceChildren(...(all ? rounds(all) : []).map(([r, s]) => new Option(s, String(r))));
    if (all) sel.value = String(curRound(all, S));
    sel.disabled = !all || !!S.team;
    sel.onchange = () => {
      const was = all ? curRound(all, S) : null, n = +sel.value;
      if (was == null || n === was) { S.round = n; redraw(); return; }
      const rs = rounds(all).map(r => r[0]);
      slide(rs.indexOf(n) > rs.indexOf(was) ? 1 : -1, () => { S.round = n; redraw(); });
    };
  });
  dash.draw(P + '-team', sel => {
    const all = games(S);
    const teams = all ? [...new Set(all.flatMap(g => [g.home, g.away]))].sort() : [];
    sel.replaceChildren(new Option('All teams', ''), ...teams.map(t => new Option(t + ' (full season)', t)));
    if (S.team && !teams.includes(S.team)) S.team = '';
    sel.value = S.team;
    sel.onchange = () => { S.team = sel.value; redraw(); };
  });
  function shown(all) {
    const t = S.team;
    return (t ? all.filter(g => g.home === t || g.away === t) : all.filter(g => g.round === curRound(all, S))).sort((a, b) => a.t - b.t);
  }
  dash.draw(P + '-heading', e => {
    const all = games(S); if (!all) { e.textContent = '—'; return; }
    const t = S.team, list = shown(all);
    if (t) {
      const done = list.filter(g => g.played);
      const w = done.filter(g => (g.home === t ? g.home_score > g.away_score : g.away_score > g.home_score)).length;
      e.textContent = t + ' · ' + list.length + ' games' + (done.length ? ' · ' + w + ' wins' : '');
      return;
    }
    const s = list[0] ? list[0].stage : '';
    e.textContent = s + ' · ' + fDay.format(new Date(list[0].t)) + (list.length > 1 ? ' – ' + fDay.format(new Date(list[list.length - 1].t)) : '') + ' · ' + list.length + (list.length === 1 ? ' game' : ' games');
  });

  dash.draw(P + '-byes', e => {
    const all = games(S);
    if (!all || S.team) { e.textContent = ''; return; }
    const r = curRound(all, S), clubs = [...new Set(all.flatMap(g => [g.home, g.away]))];
    const on = new Set(all.filter(g => g.round === r).flatMap(g => [g.home, g.away]));
    const bye = clubs.filter(c => !on.has(c)).sort();
    e.textContent = bye.length ? 'Bye: ' + bye.join(', ') : '';
  });
  dash.draw(P + '-year-title', e => { e.textContent = S.year + ' season'; });

  // ----- match cards -----
  const EV = { 'Try': ['Try', 4], 'Conversion': ['Conversion', 2], 'Penalty goal': ['Penalty goal', 2], 'Field goal': ['Field goal', 1], '2-point field goal': ['2-point field goal', 2], 'Sin bin': ['Sin bin', 0], 'Send off': ['Send off', 0] };
  const ORDER = { 'Try': 0, 'Conversion': 1, 'Penalty goal': 1, 'Field goal': 1, '2-point field goal': 1, 'Sin bin': 2, 'Send off': 2 };
  function timeline(g, evs) {
    const box = el('div', 's26-tl'); box.dataset.source = 'scoring_2026';
    const head = el('div', 's26-tl-row s26-tl-head');
    const hh = el('span', 's26-tl-h'); hh.append(dot(g.home), g.home);
    const ah = el('span', 's26-tl-a'); ah.append(g.away, dot(g.away));
    head.append(hh, el('span', 's26-tl-m', 'Min'), ah); box.append(head);
    let hs = 0, as = 0, htDone = false;
    const divider = (label) => { const d = el('div', 's26-tl-div'); d.append(el('span', null, label)); box.append(d); };
    const list = evs.filter(e => EV[e.type]).slice().sort((a, b) => a.minute - b.minute || (ORDER[a.type] - ORDER[b.type]));
    list.forEach(e => {
      if (!htDone && e.minute >= 40) { divider('Half-time ' + g.home_ht + '–' + g.away_ht); htDone = true; }
      const isHome = e.team === g.home;
      const [label, pts] = EV[e.type];
      if (isHome) hs += pts; else as += pts;
      const row = el('div', 's26-tl-row' + (e.type === 'Sin bin' || e.type === 'Send off' ? ' is-card' : e.type === 'Try' ? ' is-try' : ''));
      const txt = () => { const t = el('span', 's26-tl-ev'); t.append(el('b', null, label), window.nrlPName ? window.nrlPName(e.player, e.team, 'span') : el('span', null, e.player)); return t; };
      const mid = el('span', 's26-tl-m'); mid.append(el('b', null, e.minute + "'"));
      if (pts) mid.append(el('small', null, hs + '–' + as));
      row.append(isHome ? txt() : el('span'), mid, isHome ? el('span') : txt());
      box.append(row);
    });
    if (!htDone) divider('Half-time ' + g.home_ht + '–' + g.away_ht);
    divider((g.golden_point === 'yes' ? 'Full-time (golden point) ' : 'Full-time ') + g.home_score + '–' + g.away_score);
    return box;
  }
  function statsBox(g) {
    const det = el('details', 's26-stats');
    det.append(el('summary', null, 'Match stats'));
    const grid = el('div', 's26-sgrid');
    STATS.forEach(([k, label, lowGood]) => {
      const hv = g['home_' + k], av = g['away_' + k];
      if ((hv === '' || hv == null) && (av === '' || av == null)) return;
      const num = (v) => { const p = String(v).split('/'); return p.length === 2 ? +p[0] / (+p[1] || 1) : +v; };
      const hn = num(hv), an = num(av);
      const row = el('div', 's26-srow');
      const a = hv === '' ? el('b', null, '0') : mark(el('b', null, hv), g._src, 'home_' + k, 'id=' + g.id);
      const b = av === '' ? el('b', null, '0') : mark(el('b', null, av), g._src, 'away_' + k, 'id=' + g.id);
      if (hn !== an && !isNaN(hn) && !isNaN(an)) ((lowGood ? hn < an : hn > an) ? a : b).classList.add('s26-lead');
      row.append(a, el('span', null, label), b);
      grid.append(row);
    });
    det.append(grid);
    return det;
  }
  // ----- head to head + recent form: a collapsed panel on each game card -----
  const encK = (s) => encodeURIComponent(s);
  const shortStage = (s) => /^Round /.test(s) ? 'Rd ' + s.slice(6) : s === 'Grand Final' ? 'GF' : s.replace('Finals Week ', 'Finals wk ');
  function h2hBlock(g) {
    const key = g._src.slice(-4) + '|' + g.id;
    const H = dash.data('h2h_games'), S = dash.data('h2h_summary'), F = dash.data('form_last5');
    if (H.status !== 'ok' || S.status !== 'ok' || F.status !== 'ok') return null;
    const games = H.data.filter(r => r.game === key);
    const sums = S.data.filter(r => r.game === key);
    const det = el('details', 's26-h2h'); det.dataset.source = 'h2h_games h2h_summary form_last5';
    const sum = el('summary');
    sum.append(el('b', null, 'Head to head & form'));
    const verdict = el('span', 's26-h2h-verdict');
    if (!games.length) verdict.append(g.home === 'Bears' || g.away === 'Bears' ? 'First meeting' : 'No meetings since 2022');
    else {
      [g.home, g.away].forEach((t, i) => {
        if (i) verdict.append('–');
        const r = sums.find(x => x.team === t);
        verdict.append(r ? mark(el('b', null, String(r.wins)), 'h2h_summary', 'wins', 'game=' + encK(key) + '&team=' + encK(t)) : el('b', null, '0'));
      });
      verdict.append(' in last ', mark(el('span', null, String(sums[0].meetings)), 'h2h_summary', 'meetings', 'game=' + encK(key) + '&team=' + encK(sums[0].team)));
    }
    sum.append(verdict);
    det.append(sum);
    const body = el('div', 's26-h2h-body');
    if (games.length) {
      const ol = el('ol', 's26-h2h-list');
      games.forEach(r => {
        const w = 'game=' + encK(key) + '&n=' + r.n;
        const li = el('li');
        li.append(el('span', 's26-h2h-when', r.season + ' ' + shortStage(r.stage)));
        const res = el('span', 's26-h2h-res');
        res.append(el('span', r.home_score > r.away_score ? 'is-win' : '', r.home), ' ', mark(el('b', null, String(r.home_score)), 'h2h_games', 'home_score', w), '–', mark(el('b', null, String(r.away_score)), 'h2h_games', 'away_score', w), ' ', el('span', r.away_score > r.home_score ? 'is-win' : '', r.away));
        li.append(res);
        ol.append(li);
      });
      body.append(ol);
    }
    [g.home, g.away].forEach(t => {
      const r = F.data.find(x => x.game === key && x.team === t);
      const w = 'game=' + encK(key) + '&team=' + encK(t);
      const row = el('div', 's26-form');
      const name = el('span', 's26-form-team'); name.append(dot(t), el('span', null, t));
      row.append(name);
      if (!r || !r.games) { row.append(el('span', 's26-form-line', 'No NRL games yet')); body.append(row); return; }
      const pills = mark(el('span', 's26-form-pills'), 'form_last5', 'form', w);
      pills.setAttribute('aria-label', 'Last 5: ' + r.form.split('').join(' '));
      r.form.split('').forEach(c => pills.append(el('i', 's26-pill is-' + c.toLowerCase(), c)));
      row.append(pills);
      body.append(row);
    });
    body.append(el('p', 's26-key', 'Rd round · GF grand final · W win, L loss, D draw · last 5 results, oldest first'));
    det.append(body);
    return det;
  }
  function card(g, evs) {
    const li = el('li', 's26-game' + (g.played ? '' : ' is-future')); li.id = 'g-' + g.id;
    const top = el('div', 's26-c');
    const meta = el('div', 's26-meta');
    meta.append(el('span', 's26-stage', g.stage), el('span', null, fDay.format(new Date(g.t)) + ' · ' + fTime.format(new Date(g.t))));
    if (g.golden_point === 'yes') meta.append(el('span', 's26-gp', 'Golden point'));
    const line = el('div', 's26-line1');
    const side = (s, win) => { const t = el('span', 's26-side s26-' + s + (win ? ' is-win' : '')); const n = el('span', 's26-name', g[s]); if (s === 'home') t.append(dot(g[s]), n); else t.append(n, dot(g[s])); return t; };
    const mid = el('span', 's26-mid');
    if (g.played) {
      mid.append(mark(el('b', g.home_score > g.away_score ? 'is-win' : '', String(g.home_score)), g._src, 'home_score', 'id=' + g.id), el('i', null, '–'), mark(el('b', g.away_score > g.home_score ? 'is-win' : '', String(g.away_score)), g._src, 'away_score', 'id=' + g.id));
    } else mid.append(el('em', null, 'v'));
    line.append(side('home', g.played && g.home_score > g.away_score), mid, side('away', g.played && g.away_score > g.home_score));
    const info = el('div', 's26-info');
    if (g.played) {
      info.append('HT ', mark(el('span', null, g.home_ht), g._src, 'home_ht', 'id=' + g.id), '–', mark(el('span', null, g.away_ht), g._src, 'away_ht', 'id=' + g.id), ' · ');
    }
    info.append(g.venue + (g.city && !g.venue.includes(g.city) ? ', ' + g.city : ''));
    if (g.played && g.attendance) { info.append(' · '); info.append(mark(el('span', null, fNum(+g.attendance)), g._src, 'attendance', 'id=' + g.id)); }
    top.append(meta, line, info);
    const link = () => { if (!/^https:\/\//.test(g.url || '')) return null; const a = el('a', 's26-link', 'NRL.com match centre ↗'); a.href = g.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
    if (!g.played) { li.append(top); const hb = h2hBlock(g); if (hb) li.append(hb); const a = link(); if (a) li.append(a); return li; }
    const det = el('details', 's26-more');
    const sum = el('summary'); sum.append(top, el('span', 's26-hint', 'Tap for scorers & timeline'));
    det.append(sum);
    const body = el('div', 's26-body');
    body.append(timeline(g, evs));
    const hb = h2hBlock(g); if (hb) body.append(hb);
    if (g.referee) body.append(el('div', 's26-info', 'Referee ' + g.referee));
    body.append(statsBox(g));
    const a = link(); if (a) body.append(a);
    det.append(body);
    li.append(det);
    // Instagram graphics for a played 2026 game (Previous years tab)
    if (P === 'p26' && window.nrlGameTools) {
      const foot = el('div', 'nrl-sg-foot s26-ig-foot'), panel = el('div', 'nrl-ig-panel'); panel.hidden = true;
      window.nrlGameTools(g, evs, foot, panel);
      li.append(foot, panel);
    }
    return li;
  }
  dash.draw(P + '-games', ul => {
    ul.replaceChildren();
    const all = games(S), ev = events();
    const st = dash.data('results_' + S.year).status;
    if (!all || !ev) { ul.append(el('li', 's26-empty', st === 'error' || dash.data('scoring_2026').status === 'error' ? 'Could not load the ' + S.year + ' draw.' : '—')); return; }
    shown(all).forEach(g => ul.append(card(g, ev.get(g.id) || [])));
  });

  }
  browser('s26', window.s26);
  window.p26 = window.p26 || { year: '2026', round: null, team: '' };
  browser('p26', window.p26);

  // ----- leaders: podium for the top three, table for 4th to 10th -----
  const ranked = (rows, key) => rows.slice().sort((a, b) => b[key] - a[key] || b.points - a.points || a.player.localeCompare(b.player));
  const encW = (s) => encodeURIComponent(s);
  function podium(box, key, unit) {
    box.replaceChildren();
    const d = dash.data('s26_leaders');
    if (d.status !== 'ok' || !d.data) { box.textContent = d.status === 'error' ? 'Could not load the scorers.' : '—'; return; }
    const top = ranked(d.data, key).slice(0, 3);
    const PLACE = ['1st', '2nd', '3rd'];
    [1, 0, 2].forEach(i => {
      const r = top[i]; if (!r) return;
      const c = CLUB[r.team] || 'var(--nrl-accent)';
      const step = el('div', 's26-pod s26-pod-' + (i + 1));
      step.style.setProperty('--club', c);
      const who = el('div', 's26-pod-who');
      who.append(el('span', 's26-pod-place', PLACE[i]), window.nrlPName ? window.nrlPName(r.player, r.team, 'b', 's26-pod-name') : el('b', 's26-pod-name', r.player));
      const club = el('span', 's26-pod-club'); club.append(dot(r.team), r.team); who.append(club);
      const block = el('div', 's26-pod-block');
      const v = mark(el('b', 's26-pod-val', String(r[key])), 's26_leaders', key, 'player=' + encW(r.player) + '&team=' + encW(r.team));
      block.append(v, el('span', null, unit));
      step.append(who, block);
      box.append(step);
    });
  }
  dash.draw('s26-try-podium', box => podium(box, 'tries', 'tries'));
  dash.draw('s26-pts-podium', box => podium(box, 'points', 'points'));
  function leaderRows(tb, sortKey, cols) {
    tb.replaceChildren();
    const d = dash.data('s26_leaders');
    if (d.status !== 'ok' || !d.data) { const td = tb.insertRow().insertCell(); td.colSpan = cols.length + 1; td.className = 'muted'; td.textContent = d.status === 'error' ? 'Could not load the scorers.' : '—'; return; }
    ranked(d.data, sortKey).slice(3, 10).forEach((r, i) => {
      const tr = tb.insertRow(); tr.dataset.key = encodeURIComponent(r.player) + ',' + encodeURIComponent(r.team);
      const n = tr.insertCell(); n.className = 'n muted'; n.textContent = String(i + 4);
      cols.forEach(([f, cls]) => { const td = tr.insertCell(); if (f === 'player' && window.nrlPName) td.append(window.nrlPName(r[f], r.team)); else td.textContent = r[f]; if (cls) td.className = cls; });
      const c = tr.cells[2]; c.prepend(dot(r.team));
    });
  }
  dash.draw('s26-try-rows', tb => leaderRows(tb, 'tries', [['player', 'win'], ['team', ''], ['tries', 'n win']]));
  dash.draw('s26-pts-rows', tb => leaderRows(tb, 'points', [['player', 'win'], ['team', ''], ['tries', 'n'], ['goals', 'n'], ['field_goals', 'n'], ['points', 'n win']]));
  // scorer tables live under Previous years and show only for the 2026 season there
  dash.onData(() => { const yr = String(dash.params().season || '2026'); document.querySelectorAll('#s26-leaders, #p26-season').forEach(n => { n.hidden = yr !== '2026'; }); });

  function showYear() {
    const y = window.s26.year;
    document.querySelectorAll('#s26-years [data-year]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.year === y)));
    document.querySelectorAll('[data-only-year]').forEach(n => { n.hidden = n.dataset.onlyYear !== y; });
  }
  document.querySelectorAll('#s26-years [data-year]').forEach(b => b.addEventListener('click', () => {
    if (window.s26.year === b.dataset.year) return;
    window.s26.year = b.dataset.year; window.s26.round = null;
    showYear(); redraw();
  }));
  showYear();

})();
