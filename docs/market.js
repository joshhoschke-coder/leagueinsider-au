(function () {
// ---------- market (free agency + signings) and team news (team lists, injuries, judiciary) ----------
(function () {
  const CLUB = window.NRL_CLUB || { Broncos: '#8A1538', Raiders: '#8DC63F', Bulldogs: '#1D6FD1', Sharks: '#00A9D8', Dolphins: '#E3262E', Titans: '#2BA8E0', 'Sea Eagles': '#8E1F4F', Storm: '#7B3FB5', Knights: '#1F5FB8', Cowboys: '#F2C230', Eels: '#FFD200', Panthers: '#E3197E', Rabbitohs: '#00A651', Dragons: '#E2231A', Roosters: '#D71920', Warriors: '#9BA3AD', 'Wests Tigers': '#F57921', Bears: '#FF1E1E', Chiefs: '#CF2E2E' };
  function mk(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function text(el, v) { el.textContent = (v == null || v === '') ? '—' : String(v); }
  function rowsOf(id) { const d = dash.data(id); return d.status === 'ok' ? d.data : null; }
  function fail(id, what) { return dash.data(id).status === 'error' ? 'Could not load ' + what + '.' : '—'; }
  function dot(club) { const i = mk('i'); i.style.background = CLUB[club] || 'var(--nrl-muted)'; return i; }
  const fmtDate = d3.utcFormat('%-d %b');
  const st = window.nrlMarket = window.nrlMarket || { faStatus: '', faClub: '', sgClub: '', injClub: '', judClub: '', judOutcome: '' };
  function clubSelect(name, id, getClubs, key, allLabel, redraw) {
    dash.draw(name, sel => {
      const rows = rowsOf(id);
      const clubs = rows ? [...new Set(getClubs(rows))].filter(Boolean).sort() : [];
      sel.replaceChildren(new Option(allLabel, ''), ...clubs.map(c => new Option(c, c)));
      sel.value = clubs.includes(st[key]) ? st[key] : '';
      sel.onchange = () => { st[key] = sel.value; redraw.forEach(n => dash.draw(n)); };
    });
  }

  // ---- free agency 2028 ----
  dash.calc('fa_summary', {
    title: 'Top 2028 free agents: how many are signed',
    description: "Counts of Full Set's top free agents for 2028 who have re-signed, signed elsewhere, are reported to be close to a deal, or are still available.",
    inputs: ['free_agents'],
    fn: (agents) => {
      const n = (g) => agents.filter(a => a.status_group === g).length;
      return [{ total: agents.length, signed: n('Re-signed') + n('Signed elsewhere'), resigned: n('Re-signed'), moved: n('Signed elsewhere'), reported: n('Reported'), available: n('Available') }];
    }
  });
  const fs = (f) => { const d = dash.data('fa_summary'); return d.status === 'ok' && d.data && d.data[0] ? d.data[0][f] : null; };
  ['signed', 'total', 'resigned', 'moved', 'reported', 'available'].forEach(f => dash.draw('fa-' + f, el => text(el, fs(f))));
  dash.draw('fa-bar', el => { const s = fs('signed'), t = fs('total'); el.style.width = (s != null && t) ? (100 * s / t) + '%' : '0'; });

  const faMatch = (a) => (!st.faStatus || (st.faStatus === 'Signed' ? (a.status_group === 'Re-signed' || a.status_group === 'Signed elsewhere') : a.status_group === st.faStatus)) && (!st.faClub || a.club === st.faClub);
  const faRedraw = ['fa-tier', 'fa-tier-count', 'fa-shown'];
  document.querySelectorAll('#fa-status').forEach(sel => sel.addEventListener('change', () => { st.faStatus = sel.value; faRedraw.forEach(n => dash.draw(n)); }));
  clubSelect('fa-club', 'free_agents', rows => rows.map(r => r.club), 'faClub', 'All clubs', faRedraw);
  dash.draw('fa-shown', el => { const rows = rowsOf('free_agents'); el.textContent = rows ? rows.filter(faMatch).length + ' shown' : '—'; });
  dash.draw('fa-tier-count', el => {
    const rows = rowsOf('free_agents'); if (!rows) { el.textContent = '—'; return; }
    const tier = rows.filter(r => r.tier === el.dataset.tier);
    el.textContent = tier.filter(r => r.status_group === 'Re-signed' || r.status_group === 'Signed elsewhere').length + ' of ' + tier.length + ' signed';
  });
  const badgeCls = { 'Re-signed': 'is-signed', 'Signed elsewhere': 'is-moved', Reported: 'is-reported', Available: 'is-avail' };
  dash.draw('fa-tier', ul => {
    ul.replaceChildren();
    const rows = rowsOf('free_agents');
    if (!rows) { ul.append(mk('li', 'nrl-player', fail('free_agents', 'the free agents'))); return; }
    const list = rows.filter(r => r.tier === ul.dataset.tier && faMatch(r));
    if (!list.length) { ul.append(mk('li', 'nrl-player nrl-empty', 'No players in this group match.')); return; }
    list.forEach(r => {
      const li = mk('li', 'nrl-player nrl-fa' + (r.status_group === 'Re-signed' || r.status_group === 'Signed elsewhere' ? ' is-done' : ''));
      li.dataset.key = encodeURIComponent(r.id);
      li.append(mk('span', 'nrl-badge ' + (badgeCls[r.status_group] || 'is-avail'), r.status));
      li.append(window.nrlPName ? window.nrlPName(r.player, r.club, 'b') : mk('b', null, r.player));
      const who = mk('span', 'nrl-who'); who.append(dot(r.club), mk('span', null, r.position + ' · ' + r.club)); li.append(who);
      if (r.linked) li.append(mk('span', null, 'Linked: ' + r.linked.split(';').join(', ')));
      if (r.note) li.append(mk('span', 'nrl-fa-note', r.note));
      ul.append(li);
    });
  });

  // ---- signings tracker ----
  const sgRedraw = ['sg-list', 'sg-count'];
  clubSelect('sg-club', 'signings', rows => rows.flatMap(r => [r.from_club, r.to_club]), 'sgClub', 'All clubs', sgRedraw);
  const sgRows = () => { const rows = rowsOf('signings'); if (!rows) return null; return rows.filter(r => !st.sgClub || r.from_club === st.sgClub || r.to_club === st.sgClub).sort((a, b) => b.date.localeCompare(a.date) || (b.new === 'yes') - (a.new === 'yes') || b.id.localeCompare(a.id)); };
  dash.draw('sg-count', el => { const r = sgRows(); el.textContent = r ? r.length + (r.length === 1 ? ' move' : ' moves') : '—'; });
  // the club label from the Teams tab: the club's name on its own colour
  function teamTag(club) {
    const t = mk('span', 'nrl-team-tag', club || '');
    const hex = CLUB[club];
    if (hex) {
      const n = parseInt(hex.slice(1), 16), lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
      t.style.setProperty('--team', hex); t.style.setProperty('--team-ink', lum > 0.6 ? '#0A1A2F' : '#FFFFFF');
    } else t.classList.add('is-other');
    return t;
  }
  function moveItem(r) {
    const li = mk('li', 'nrl-move'); li.dataset.key = encodeURIComponent(r.id);
    const tc = CLUB[r.to_club || r.from_club]; if (tc) { li.classList.add('has-team'); li.style.setProperty('--team', tc); }
    const t = Date.parse(r.date + 'T00:00:00Z');
    li.append(mk('div', 'nrl-move-d', isNaN(t) ? '' : fmtDate(new Date(t))));
    const body = mk('div', 'nrl-move-b');
    const top = mk('div', 'nrl-move-top');
    top.append(window.nrlPName ? window.nrlPName(r.player, r.to_club || r.from_club, 'b') : mk('b', null, r.player), mk('span', 'nrl-badge ' + (r.move === 'Signed' ? 'is-moved' : r.move === 'Re-signed' ? 'is-signed' : 'is-avail'), r.move));
    if (r.reported === 'yes') top.append(mk('span', 'nrl-badge is-reported', 'Reported'));
    if (r.new === 'yes') top.append(mk('span', 'nrl-new', 'New'));
    const line = mk('div', 'nrl-move-l');
    let where;
    if (r.move === 'Retired') where = 'Retires from ' + r.from_club;
    else if (r.move === 'Released') where = 'Released by the ' + r.from_club + (r.to_club ? ' · joins ' + r.to_club : '');
    else if (r.move === 'Re-signed') where = 'Stays at ' + r.to_club;
    else if (!r.from_club) where = 'Joins ' + r.to_club;
    else where = r.from_club + ' → ' + r.to_club;
    line.append(teamTag(r.to_club || r.from_club), mk('span', null, where + (r.until ? ' · until ' + r.until : '') + (window.nrlOptTxt && window.nrlOptTxt(r) ? ' · ' + window.nrlOptTxt(r) : '')));
    const foot = mk('div', 'nrl-sg-foot');
    const panel = mk('div', 'nrl-ig-panel'); panel.hidden = true;
    if (window.nrlSigningTools) window.nrlSigningTools(r, foot, panel);
    body.append(top, line);
    if (r.source) body.append(mk('div', 'nrl-move-src', 'Via ' + r.source));
    body.append(foot); li.append(body, panel);
    return li;
  }
  window.nrlMoveItem = moveItem;
  window.nrlTeamTag = teamTag;
  dash.draw('sg-list', ul => {
    ul.replaceChildren();
    const rows = sgRows();
    if (!rows) { ul.append(mk('li', 'nrl-move', fail('signings', 'the signings'))); return; }
    if (!rows.length) { ul.append(mk('li', 'nrl-move', 'No moves for this club yet.')); return; }
    rows.forEach(r => ul.append(moveItem(r)));
  });

  // ---- team lists ----
  dash.calc('r1_lists', {
    title: 'Round 1 team lists named',
    description: 'Number of Round 1 2027 games in the draw, and how many of them have team lists named on NRL.com.',
    inputs: ['draw_2027', 'team_lists'],
    fn: (draw, lists) => {
      const games = draw.filter(g => +g.round === 1);
      const named = new Set(lists.filter(r => r.match === 'Round 1').map(r => r.team));
      return [{ games: games.length, named: games.filter(g => named.has(g.home)).length }];
    }
  });
  ['games', 'named', 'games-h', 'named-h'].forEach(n => { const f = n.replace('-h', ''); dash.draw('r1-' + n, el => { const d = dash.data('r1_lists'); text(el, d.status === 'ok' && d.data && d.data[0] ? d.data[0][f] : null); }); });
  const fmtDay = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', weekday: 'short', day: 'numeric', month: 'short' });
  dash.draw('r1-rows', tb => {
    tb.replaceChildren();
    const draw = rowsOf('draw_2027'), lists = rowsOf('team_lists');
    if (!draw || !lists) { const td = tb.insertRow().insertCell(); td.colSpan = 4; td.className = 'muted'; td.textContent = fail('draw_2027', 'the draw'); return; }
    const named = new Set(lists.filter(r => r.match === 'Round 1').map(r => r.team));
    draw.filter(g => +g.round === 1).sort((a, b) => (a.kickoff_utc || '').localeCompare(b.kickoff_utc || '')).forEach(g => {
      const tr = tb.insertRow(); tr.dataset.key = encodeURIComponent(g.id);
      const t = Date.parse(g.kickoff_utc);
      [[isNaN(t) ? 'TBC' : fmtDay.format(new Date(t)), 'muted'], [g.home, 'win'], [g.away, ''], [named.has(g.home) ? 'Named' : 'Not named yet', named.has(g.home) ? 'pos' : 'muted']]
        .forEach(([v, c]) => { const td = tr.insertCell(); td.textContent = v; if (c) td.className = c; });
      [[1, g.home], [2, g.away]].forEach(([i, c]) => { if (CLUB[c]) { const d = dot(c); d.className = 'nrl-cdot'; tr.cells[i].prepend(d); } });
    });
  });
  dash.draw('tl-rows', tb => {
    tb.replaceChildren();
    const rows = rowsOf('team_lists');
    if (!rows) { const td = tb.insertRow().insertCell(); td.colSpan = 3; td.className = 'muted'; td.textContent = fail('team_lists', 'the team list'); return; }
    rows.filter(r => r.team === tb.dataset.team).sort((a, b) => +a.slot - +b.slot).forEach(r => {
      const tr = tb.insertRow(); tr.dataset.key = encodeURIComponent(r.id);
      if (+r.slot === 14) tr.className = 'nrl-bench';
      [[r.jersey, 'n muted'], [r.player, r.role === 'Starting' ? 'win' : ''], [r.position, 'muted']]
        .forEach(([v, c], i) => { const td = tr.insertCell(); if (i === 1 && window.nrlPName) td.append(window.nrlPName(v, r.team)); else td.textContent = v; if (c) td.className = c; });
    });
  });

  // ---- judiciary ----
  dash.calc('jud_by_club', {
    title: '2026 judiciary charges by club',
    description: 'Charges, suspensions, matches banned and dollar fines for each club in the 2026 NRL judiciary report.',
    inputs: ['judiciary'],
    fn: (j) => [...new Set(j.map(r => r.club))].map(c => {
      const rows = j.filter(r => r.club === c);
      return { club: c, charges: rows.length, suspensions: rows.filter(r => r.outcome === 'Suspension').length, games: d3.sum(rows, r => +r.games || 0), fines: d3.sum(rows, r => +r.fine_aud || 0) };
    }).sort((a, b) => b.charges - a.charges || a.club.localeCompare(b.club))
  });
})();

})();
