(function () {
// ---------- 2027 squads as a contract grid: one row per player, one column per season ----------
(function () {
  const CLUB = window.NRL_CLUB || { Broncos: '#8A1538', Raiders: '#8DC63F', Bulldogs: '#1D6FD1', Sharks: '#00A9D8', Dolphins: '#E3262E', Titans: '#2BA8E0', 'Sea Eagles': '#8E1F4F', Storm: '#7B3FB5', Knights: '#1F5FB8', Cowboys: '#F2C230', Eels: '#FFD200', Panthers: '#E3197E', Rabbitohs: '#00A651', Dragons: '#E2231A', Roosters: '#D71920', Warriors: '#9BA3AD', 'Wests Tigers': '#F57921', Bears: '#FF1E1E', Chiefs: '#CF2E2E' };
  function mk(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  window.nrlSquad = window.nrlSquad || { club: '' };

  dash.calc('contract_years', {
    title: 'Seasons covered by 2027 squad contracts',
    description: 'The first season (2027) and the furthest season any player in a 2027 squad is contracted to, which set the year columns.',
    inputs: ['squads'],
    fn: (rows) => {
      const ends = rows.flatMap(r => [+r.last_year || 0, ...String(r.option_year || '').split(';').map(Number).filter(Boolean)]);
      return [{ first: 2027, last: Math.max(2027, ...ends) }];
    }
  });
  function span() { const d = dash.data('contract_years'); return d.status === 'ok' && d.data && d.data[0] ? d.data[0] : null; }
  function years() { const s = span(); if (!s) return []; const out = []; for (let y = s.first; y <= s.last; y++) out.push(y); return out; }
  function club(rows) {
    const clubs = [...new Set(rows.map(r => r.club))].sort();
    const shown = window.nrlSquadClub ? window.nrlSquadClub() : '';
    return clubs.includes(window.nrlSquad.club) ? window.nrlSquad.club : clubs.includes(shown) ? shown : clubs[0];
  }

  // ---- main squad: a list by position with each player's contract end, sortable and filterable ----
  window.nrlSquadView = window.nrlSquadView || { sort: 'pos', until: 'all' };
  const POS_ORDER = ['Fullback', 'Winger', 'Centre', 'Five-eighth', 'Halfback', 'Hooker', 'Prop', 'Second-row', 'Lock', 'Utility'];
  const POS_NAME = { fullback: 'Fullback', winger: 'Winger', wing: 'Winger', centre: 'Centre', 'five-eighth': 'Five-eighth', 'five eighth': 'Five-eighth', halfback: 'Halfback', hooker: 'Hooker', prop: 'Prop', 'second-row': 'Second-row', 'second row': 'Second-row', lock: 'Lock', utility: 'Utility', interchange: 'Utility', bench: 'Utility' };
  const POS_PLURAL = { Fullback: 'Fullbacks', Winger: 'Wingers', Centre: 'Centres', 'Five-eighth': 'Five-eighths', Halfback: 'Halfbacks', Hooker: 'Hookers', Prop: 'Props', 'Second-row': 'Second-rowers', Lock: 'Locks', Utility: 'Utilities' };
  const optsOfR = r => String(r.option_year || '').split(';').map(Number).filter(Boolean);
  function posOf(name) {
    const d = dash.data('player_stats'); if (d.status !== 'ok') return '';
    const st = d.data.find(x => x.player === name); if (!st) return '';
    const p = String(st.position || st.pos_2026 || '').trim().toLowerCase();
    return POS_NAME[p] || (p ? p.charAt(0).toUpperCase() + p.slice(1) : '');
  }
  function mainList() {
    const d = dash.data('squads'); if (d.status !== 'ok') return null;
    const c = club(d.data);
    return d.data.filter(r => r.club === c && !isDevOnly(r));
  }
  const untilKey = r => +r.last_year ? String(+r.last_year) : 'unknown';
  dash.draw('squad-sort', sel => {
    const v = window.nrlSquadView;
    if (!sel.options.length) [['pos', 'By position'], ['long', 'Contract: longest first'], ['short', 'Contract: shortest first']].forEach(([k, t]) => { const o = mk('option', null, t); o.value = k; sel.append(o); });
    sel.value = v.sort;
    sel.onchange = () => { v.sort = sel.value; dash.draw('squad-years'); dash.draw('squad-rows'); };
  });
  dash.draw('squad-until', sel => {
    const v = window.nrlSquadView, list = mainList();
    sel.replaceChildren();
    const add = (k, t) => { const o = mk('option', null, t); o.value = k; sel.append(o); };
    add('all', 'Contracted until: any year');
    if (list) {
      const ys = [...new Set(list.map(r => +r.last_year).filter(Boolean))].sort((a, b) => a - b);
      ys.forEach(y => add(String(y), 'Until the end of ' + y + ' (' + list.filter(r => +r.last_year === y).length + ')'));
      const unk = list.filter(r => !(+r.last_year)).length;
      if (unk) add('unknown', 'Length not reported (' + unk + ')');
    }
    if (![...sel.options].some(o => o.value === v.until)) v.until = 'all';
    sel.value = v.until;
    sel.onchange = () => { v.until = sel.value; dash.draw('squad-rows'); };
  });
  dash.draw('squad-years', thead => {
    thead.replaceChildren();
    const tr = mk('tr');
    tr.append(mk('th', 'ct-name', 'Player'));
    if (window.nrlSquadView.sort !== 'pos') tr.append(mk('th', 'ct-pos', 'Position'));
    tr.append(mk('th', 'ct-end', 'Contract'));
    thead.append(tr);
  });
  function fillList(tb) {
    tb.replaceChildren();
    const d = dash.data('squads'), list0 = mainList();
    const cols = window.nrlSquadView.sort === 'pos' ? 2 : 3;
    const note = t => { const td = tb.insertRow().insertCell(); td.colSpan = cols; td.className = 'muted'; td.textContent = t; };
    if (!list0) { note(d.status === 'error' ? 'Could not load the squads.' : '—'); return; }
    const c = club(d.data), v = window.nrlSquadView;
    let list = list0.filter(r => v.until === 'all' || untilKey(r) === v.until).map(r => ({ r, pos: posOf(r.player), end: +r.last_year || 0 }));
    if (!list.length) { note(list0.length ? 'No players match.' : 'No players listed yet.'); return; }
    const pi = p => { const i = POS_ORDER.indexOf(p); return i < 0 ? (p ? POS_ORDER.length : POS_ORDER.length + 1) : i; };
    const byEnd = (a, b) => v.sort === 'short' ? (a.end || 9999) - (b.end || 9999) : b.end - a.end;
    if (v.sort === 'pos') list.sort((a, b) => pi(a.pos) - pi(b.pos) || a.pos.localeCompare(b.pos) || b.end - a.end || a.r.player.localeCompare(b.r.player));
    else list.sort((a, b) => byEnd(a, b) || pi(a.pos) - pi(b.pos) || a.r.player.localeCompare(b.r.player));
    let group = null;
    list.forEach(({ r, pos, end }) => {
      if (v.sort === 'pos' && pos !== group) {
        group = pos;
        const n = list.filter(x => x.pos === pos).length;
        const g = tb.insertRow(); g.className = 'ct-group'; const td = g.insertCell(); td.colSpan = cols;
        td.textContent = (pos ? (POS_PLURAL[pos] || pos) : 'Position not listed') + ' · ' + n;
      }
      const tr = tb.insertRow(); tr.dataset.key = encodeURIComponent(r.id);
      const name = tr.insertCell(); name.className = 'ct-name';
      const top = mk('div', 'ct-who');
      { const pb = mk('button', 'ct-pbtn', r.player); pb.type = 'button'; pb.dataset.id = r.id; pb.setAttribute('aria-haspopup', 'dialog'); pb.title = 'Bio and 2026 stats'; top.append(pb); }
      if (r.update_tag === 'resigned') top.append(mk('span', 'nrl-new is-up', 'Re-signed'));
      else if (r.new_for_2027 === 'yes' || r.update_tag === 'new') top.append(mk('span', 'nrl-new', 'New'));
      else if (r.new_for_2027 === 'upgraded') top.append(mk('span', 'nrl-new is-up', 'Upgraded'));
      name.append(top);
      const first = +r.first_year;
      const sub = [];
      if (first > 2027) sub.push('Joins in ' + first);
      if (r.leaving_to) sub.push('Leaving for the ' + r.leaving_to);
      if (r.note) sub.push(r.note);
      if (sub.length) name.append(mk('span', 'ct-sub', sub.join(' · ')));
      if (v.sort !== 'pos') { const pc = tr.insertCell(); pc.className = 'ct-pos muted'; pc.textContent = pos || '—'; }
      const ec = tr.insertCell(); ec.className = 'ct-end';
      const opts = optsOfR(r), optKind = r.option_type === 'player' ? 'player option' : r.option_type === 'club' ? 'club option' : 'option';
      if (end) {
        const b = mk('b', null, String(end)); b.style.setProperty('--team', CLUB[c] || 'var(--nrl-accent)'); ec.append(b);
        ec.append(mk('span', 'ct-endlen', (end - Math.max(2027, first || 2027) + 1) + (end - Math.max(2027, first || 2027) + 1 === 1 ? ' season' : ' seasons')));
      } else ec.append(mk('span', 'muted', 'Not reported'));
      if (opts.length) ec.append(mk('span', 'ct-endopt', '+ ' + optKind + (opts.length > 1 ? 's ' + opts[0] + '–' + opts[opts.length - 1] : ' ' + opts[0])));
    });
  }

  // train-and-trial and development players get their own table, unless their deal already moves them into the top 30 in a later season
  const isDevOnly = r => !!r.contract_list && !/top 30/i.test(r.note || '');
  window.nrlIsDevOnly = isDevOnly;
  dash.draw('squad-rows', tb => fillList(tb));
  dash.draw('squad-dev-rows', tb => fillSquad(tb, true));
  dash.draw('squad-dev-years', thead => {
    thead.replaceChildren();
    const tr = mk('tr');
    tr.append(mk('th', 'ct-name', 'Player'));
    years().forEach(y => { const th = mk('th', 'ct-y', "'" + String(y).slice(2)); th.title = String(y); tr.append(th); });
    thead.append(tr);
  });
  dash.draw('squad-dev-count', el => {
    const d = dash.data('squads'); if (d.status !== 'ok') { el.textContent = '—'; return; }
    const c = club(d.data), n = d.data.filter(r => r.club === c && isDevOnly(r)).length;
    el.textContent = n + (n === 1 ? ' player' : ' players');
  });
  function fillSquad(tb, devTable) {
    tb.replaceChildren();
    const d = dash.data('squads');
    const ys = years();
    if (d.status !== 'ok' || !ys.length) {
      const td = tb.insertRow().insertCell(); td.colSpan = ys.length + 1 || 2; td.className = 'muted';
      td.textContent = d.status === 'error' ? 'Could not load the squads.' : '—';
      return;
    }
    const c = club(d.data);
    const colour = CLUB[c] || 'var(--nrl-accent)';
    const optsOf = r => String(r.option_year || '').split(';').map(Number).filter(Boolean);
    const endOf = r => +r.last_year || Math.max(0, ...optsOf(r));
    const list = d.data.filter(r => r.club === c && isDevOnly(r) === devTable).sort((a, b) => endOf(b) - endOf(a) || a.player.localeCompare(b.player));
    if (!list.length) {
      const td = tb.insertRow().insertCell(); td.colSpan = ys.length + 1; td.className = 'muted';
      td.textContent = devTable ? 'No development or train-and-trial players listed for the ' + c + ' yet.' : 'No players listed yet.';
      return;
    }
    (window.nrlTeamShown ? window.nrlTeamShown(devTable ? 'dev' : 'squad', list) : list).forEach(r => {
      const tr = tb.insertRow(); tr.dataset.key = encodeURIComponent(r.id);
      if (r.contract_list && !devTable) tr.classList.add('ct-upgrade');
      const name = tr.insertCell(); name.className = 'ct-name';
      const top = mk('div', 'ct-who');
      { const pb = mk('button', 'ct-pbtn', r.player); pb.type = 'button'; pb.dataset.id = r.id; pb.setAttribute('aria-haspopup', 'dialog'); pb.title = 'Bio and 2026 stats'; top.append(pb); }
      if (r.update_tag === 'resigned') top.append(mk('span', 'nrl-new is-up', 'Re-signed'));
      else if (r.new_for_2027 === 'yes' || r.update_tag === 'new') top.append(mk('span', 'nrl-new', 'New'));
      else if (r.new_for_2027 === 'upgraded') top.append(mk('span', 'nrl-new is-up', 'Upgraded'));
      name.append(top);
      const first = +r.first_year, last = +r.last_year || 0, opts = optsOf(r), opt = opts.length;
      const optKind = r.option_type === 'player' ? 'player option' : r.option_type === 'club' ? 'club option' : 'option';
      const optText = opts.length > 1 ? opts.length + '-year ' + optKind + ' ' + opts[0] + '–' + opts[opts.length - 1] : optKind + ' ' + opts[0];
      // where a player joining from 2028 or later spends the seasons before he arrives
      let fromClub = '', fromRow = null;
      if (first > 2027) {
        fromRow = d.data.find(x => x.player === r.player && x.club !== c && x.leaving_to === c) || null;
        if (fromRow) fromClub = fromRow.club;
        else {
          const sg = dash.data('signings');
          const mv = sg.status === 'ok' ? sg.data.find(x => x.player === r.player && x.to_club === c && x.move === 'Signed') : null;
          if (mv && mv.from_club) fromClub = mv.from_club;
        }
      }
      const fromCovers = y => {
        if (!fromClub || y >= first) return false;
        if (!fromRow) return y === first - 1;
        const f0 = +fromRow.first_year || 2027, l0 = +fromRow.last_year || f0;
        return y >= f0 && y <= l0;
      };
      let sub = '';
      if (first > 2027) sub = 'Joins ' + first + (fromClub ? ' from the ' + fromClub : '');
      if (r.note) sub = r.note;
      else if (last) sub = (sub ? sub + ' · ' : '') + 'to ' + last + (opt ? ' + ' + optText : '');
      else if (opt) sub = (sub ? sub + ' · ' : '') + optText;
      const nextDeal = r.leaving_to ? d.data.find(x => x.player === r.player && x.club === r.leaving_to) : null;
      const leaveYear = r.leaving_to ? Math.max(Math.max(last, ...opts, first) + 1, nextDeal ? +nextDeal.first_year || 0 : 0) : 0;
      if (r.leaving_to) sub = (sub ? sub + ' · ' : '') + 'Leaving for the ' + r.leaving_to + ' in ' + leaveYear;
      if (sub) name.append(mk('span', 'ct-sub', sub));
      ys.forEach(y => {
        const td = tr.insertCell(); td.className = 'ct-y';
        if (y === leaveYear) {
          const tag = mk('span', 'ct-leave', 'Leaving');
          tag.style.borderColor = CLUB[r.leaving_to] || 'var(--nrl-muted)';
          tag.title = r.player + ' joins the ' + r.leaving_to + ' in ' + y;
          td.classList.add('ct-leave-cell'); td.append(tag); return;
        }
        const box = mk('i', 'ct-box');
        if (fromCovers(y)) {
          box.classList.add('is-on', 'is-from'); box.style.background = CLUB[fromClub] || 'var(--nrl-muted)';
          box.title = r.player + ', ' + y + ': with the ' + fromClub;
          td.append(box); return;
        }
        if (y >= first && last && y <= last) { box.classList.add('is-on'); box.style.background = colour; }
        else if (opts.includes(y)) { box.classList.add('is-opt'); box.style.backgroundColor = colour; }
        else if (!last && !opt && y === first) { box.classList.add('is-on'); box.style.background = colour; }
        else if (!last && !opt && y === first + 1) { box.classList.add('is-unk'); box.textContent = '?'; }
        box.title = r.player + ', ' + y + (box.classList.contains('is-on') ? ': contracted' : box.classList.contains('is-opt') ? ': ' + optKind : box.classList.contains('is-unk') ? ': length not reported' : ': not contracted');
        td.append(box);
      });
    });
  }

  // ---- top-30 filled and off contract after 2027, for the chosen club ----
  dash.draw('squad-tiles', el => {
    el.replaceChildren();
    const d = dash.data('squads');
    if (d.status !== 'ok') return;
    const c = club(d.data);
    const optsOf = r => String(r.option_year || '').split(';').map(Number).filter(Boolean);
    const top = d.data.filter(r => r.club === c && !r.contract_list && (+r.first_year || 2027) <= 2027);
    const on27 = top.filter(r => { const last = +r.last_year || 0; return last ? last >= 2027 : !optsOf(r).length; });
    const optOnly = top.filter(r => !(+r.last_year) && optsOf(r).includes(2027));
    const known = on27.filter(r => +r.last_year);
    const off = known.filter(r => +r.last_year === 2027);
    const offOpt = off.filter(r => optsOf(r).includes(2028)).length;
    const offLeave = off.filter(r => r.leaving_to).length;
    const unk = on27.length - known.length;
    const tile = (lbl, big, note) => {
      const t = mk('div', 'nrl-tile');
      t.append(mk('div', 'lbl', lbl), mk('div', 'big', big));
      if (note) t.append(mk('div', 'note', note));
      el.append(t);
    };
    const n1 = [30 - on27.length > 0 ? (30 - on27.length) + ' spot' + (30 - on27.length === 1 ? '' : 's') + ' open' : on27.length > 30 ? (on27.length - 30) + ' over' : 'Full'];
    if (optOnly.length) n1.push('plus ' + optOnly.length + ' on a 2027 option');
    tile('Top 30 filled', on27.length + '/30', n1.join(' · '));
    const n2 = [];
    if (offOpt) n2.push(offOpt + ' with a 2028 option');
    if (offLeave) n2.push(offLeave + ' already leaving');
    if (unk) n2.push(unk + ' with length not reported');
    const pct = on27.length ? Math.round(off.length / on27.length * 100) : 0;
    n2.unshift(pct + '% of the ' + on27.length + ' signed top-30 players');
    tile('Off contract after 2027', off.length + ' (' + pct + '%)', n2.join(' · '));
  });

  // ---- five latest signings on the Upcoming page ----
  const fmtMoveDay = d3.utcFormat('%-d %b');
  dash.draw('latest-moves', ul => {
    ul.replaceChildren();
    const d = dash.data('signings');
    if (d.status !== 'ok') { ul.append(mk('li', 'nrl-move', d.status === 'error' ? 'Could not load the signings.' : '—')); return; }
    const fav = window.nrlFavTeam ? window.nrlFavTeam() : '';
    const rows = d.data.map((r, i) => ({ r, i })).filter(x => !fav || x.r.to_club === fav || x.r.from_club === fav)
      .sort((a, b) => b.r.date.localeCompare(a.r.date) || a.i - b.i).slice(0, 3).map(x => x.r);
    if (!rows.length) { ul.append(mk('li', 'nrl-move', fav ? 'No signings or re-signings for the ' + fav + ' yet.' : 'No signings yet.')); return; }
    rows.forEach(r => {
      // the same move card as the signings tracker on the News tab
      if (window.nrlMoveItem) { ul.append(window.nrlMoveItem(r)); return; }
      const li = mk('li', 'nrl-move'); li.dataset.key = encodeURIComponent(r.id);
      const t = Date.parse(r.date + 'T00:00:00Z');
      li.append(mk('div', 'nrl-move-d', isNaN(t) ? '' : fmtMoveDay(new Date(t))));
      const body = mk('div', 'nrl-move-b');
      const top = mk('div', 'nrl-move-top');
      top.append(mk('b', null, r.player), mk('span', 'nrl-badge ' + (r.move === 'Signed' ? 'is-moved' : r.move === 'Re-signed' ? 'is-signed' : 'is-avail'), r.move));
      if (r.reported === 'yes') top.append(mk('span', 'nrl-badge is-reported', 'Reported'));
      if (r.new === 'yes') top.append(mk('span', 'nrl-new', 'New'));
      let where;
      if (r.move === 'Retired') where = 'Retires from ' + r.from_club;
      else if (r.move === 'Released') where = 'Released by the ' + r.from_club + (r.to_club ? ' · joins ' + r.to_club : '');
      else if (r.move === 'Re-signed') where = 'Stays at ' + r.to_club;
      else if (!r.from_club) where = 'Joins ' + r.to_club;
      else where = r.from_club + ' → ' + r.to_club;
      const line = mk('div', 'nrl-move-l');
      const dot = mk('i'); dot.style.background = CLUB[r.to_club || r.from_club] || 'var(--nrl-muted)';
      line.append(window.nrlTeamTag ? window.nrlTeamTag(r.to_club || r.from_club) : dot, mk('span', null, where + (r.until ? ' · until ' + r.until : '')));
      body.append(top, line); li.append(body); ul.append(li);
    });
  });
  document.querySelectorAll('#latest-all').forEach(b => b.addEventListener('click', () => {
    const nav = document.getElementById('nav-news'); if (nav) nav.click();
    const box = document.querySelector('#signings-tracker details'); if (box) box.open = true;
    const sec = document.getElementById('signings-tracker'); if (sec) setTimeout(() => sec.scrollIntoView({ block: 'start' }), 50);
  }));

  // ---- toughest roads: 2026 top-6 / top-12 sides each club plays twice in 2027 ----
  dash.calc('toughest_roads', {
    title: 'Toughest roads in the 2027 draw',
    description: "For each club, how many of the opponents it plays twice in 2027 finished in 2026's top four and top eight, ranked by top four then top eight.",
    inputs: ['draw_2027', 'ladder'],
    fn: (draw, ladder) => {
      const lad = ladder.filter(r => String(r.season) === '2026');
      const pos = {}; lad.forEach(r => { pos[r.team] = +r.pos; });
      const teams = [...new Set(draw.flatMap(g => [g.home, g.away]))].filter(Boolean);
      const rows = teams.map(t => {
        const n = {};
        draw.forEach(g => { if (g.home === t && g.away) n[g.away] = (n[g.away] || 0) + 1; else if (g.away === t && g.home) n[g.home] = (n[g.home] || 0) + 1; });
        const twice = Object.keys(n).filter(o => n[o] >= 2).sort((a, b) => (pos[a] || 99) - (pos[b] || 99) || a.localeCompare(b));
        const t6 = twice.filter(o => (pos[o] || 99) <= 4), t12 = twice.filter(o => (pos[o] || 99) <= 8);
        const label = o => o + (pos[o] ? ' (' + pos[o] + ')' : ' (new)');
        return { team: t, top4: t6.length, top8: t12.length, doubles: twice.length, finished_2026: pos[t] || null,
          top4_opps: t6.map(label).join(', '), other_opps: twice.filter(o => !t6.includes(o)).map(label).join(', ') };
      });
      rows.sort((a, b) => b.top4 - a.top4 || b.top8 - a.top8 || a.team.localeCompare(b.team));
      rows.forEach((r, i) => { r.rank = i + 1; });
      return rows;
    }
  });
  dash.draw('roads-chart', el => {
    const d = dash.data('toughest_roads');
    el.replaceChildren();
    if (d.status !== 'ok' || !d.data) { el.textContent = d.status === 'error' ? 'The chart could not be loaded.' : '—'; return; }
    const rows = d.data;
    const W = Math.max(280, el.clientWidth), rowH = 26, top = 4, H = rows.length * rowH + top + 4;
    const svg = d3.select(el).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', 'Top-four and top-eight sides each club plays twice in 2027');
    const labels = svg.append('g');
    labels.selectAll('text').data(rows).join('text').attr('y', (r, i) => top + i * rowH + rowH / 2).attr('dy', '0.35em').text(r => r.rank + '. ' + r.team);
    let left = 0; labels.selectAll('text').each(function () { left = Math.max(left, this.getComputedTextLength()); });
    left += 10; labels.selectAll('text').attr('x', left - 8).attr('text-anchor', 'end');
    const right = 46;
    const max = d3.max(rows, r => r.doubles) || 7;
    const x = d3.scaleLinear().domain([0, max]).range([left, W - right]);
    const g = svg.append('g').selectAll('g').data(rows).join('g');
    g.append('rect').attr('x', left).attr('y', (r, i) => top + i * rowH + 4).attr('height', rowH - 8).attr('rx', 2)
      .attr('width', r => Math.max(0, x(r.top8) - left)).style('fill', r => CLUB[r.team] || 'var(--nrl-muted)').style('fill-opacity', 0.35);
    g.append('rect').attr('x', left).attr('y', (r, i) => top + i * rowH + 4).attr('height', rowH - 8).attr('rx', 2)
      .attr('width', r => Math.max(0, x(r.top4) - left)).style('fill', r => CLUB[r.team] || 'var(--nrl-accent)');
    svg.append('g').selectAll('line').data(d3.range(1, max + 1)).join('line')
      .attr('x1', v => x(v)).attr('x2', v => x(v)).attr('y1', top).attr('y2', H - 4).style('stroke', 'var(--nrl-bg)').style('stroke-width', 2);
    svg.append('g').selectAll('text').data(rows).join('text').attr('class', 'val')
      .attr('x', r => x(r.top8) + 6).attr('y', (r, i) => top + i * rowH + rowH / 2).attr('dy', '0.35em').text(r => r.top4 + ' · ' + r.top8);
    const tip = d3.select(el).append('div').attr('class', 'nrl-tip').style('display', 'none');
    g.append('rect').attr('x', 0).attr('y', (r, i) => top + i * rowH).attr('height', rowH).attr('width', W).style('fill', 'transparent')
      .on('pointerenter pointermove', (ev, r) => {
        tip.style('display', null).text(`${r.team}: ${r.top4} top-4 and ${r.top8} top-8 sides twice · top 4: ${r.top4_opps || 'none'}`);
        const [mx, my] = d3.pointer(ev, el); const tw = tip.node().offsetWidth;
        tip.style('left', Math.min(Math.max(0, mx + 12), el.clientWidth - tw) + 'px').style('top', (my + 12) + 'px');
      })
      .on('pointerleave', () => tip.style('display', 'none'));
  });
  dash.draw('roads-rows', tb => {
    tb.replaceChildren();
    const d = dash.data('toughest_roads');
    if (d.status !== 'ok' || !d.data) { const td = tb.insertRow().insertCell(); td.colSpan = 6; td.className = 'muted'; td.textContent = d.status === 'error' ? 'Could not load the draw.' : '—'; return; }
    d.data.forEach(r => {
      const tr = tb.insertRow(); tr.dataset.key = encodeURIComponent(r.team);
      [[r.rank, 'n muted', null], [r.team, 'win', 'team'], [r.top4, 'n', 'top4'], [r.top8, 'n', 'top8'], [r.top4_opps || '—', 'rd-opps', 'top4_opps'], [r.other_opps || '—', 'rd-opps muted', 'other_opps']]
        .forEach(([v, c, f]) => { const td = tr.insertCell(); td.textContent = v; td.className = c; if (f) td.dataset.field = f; });
      const dot = mk('i', 'nrl-cdot'); dot.style.background = CLUB[r.team] || 'var(--nrl-muted)'; tr.cells[1].prepend(dot);
    });
  });

  // the club picker in app.js redraws its own pieces; redraw the grid with it
  document.querySelectorAll('[data-draw="squad-club"]').forEach(sel => sel.addEventListener('change', () => { window.nrlSquad.club = sel.value; ['squad-rows', 'squad-dev-rows', 'squad-dev-count', 'squad-tiles'].forEach(n => dash.draw(n)); }));
})();

})();
