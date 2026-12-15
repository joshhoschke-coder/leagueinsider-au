(function () {
// ---------- Instagram post graphic (1080 x 1350) for the 2027 ladder ----------
(function () {
  const W = 1080, H = 1350, X = 64;
  const NAVY = '#0A1A2F', PANEL = '#10243F', LINE = '#24406A', FG = '#F4F6F8', MUTED = '#A9B8CC', GOLD = '#F5B800', GREEN = '#12804A', LGREEN = '#2FBF71';
  const SHIELD = 'M66 4 L124 22 V78 C124 114 98 138 66 152 C34 138 8 114 8 78 V22 Z';
  const CLUB = window.NRL_CLUB || { Broncos: '#8A1538', Raiders: '#8DC63F', Bulldogs: '#1D6FD1', Sharks: '#00A9D8', Dolphins: '#E3262E', Titans: '#2BA8E0', 'Sea Eagles': '#8E1F4F', Storm: '#7B3FB5', Knights: '#1F5FB8', Cowboys: '#F2C230', Eels: '#FFD200', Panthers: '#E3197E', Rabbitohs: '#00A651', Dragons: '#E2231A', Roosters: '#D71920', Warriors: '#9BA3AD', 'Wests Tigers': '#F57921', Bears: '#FF1E1E' };
  const family = () => getComputedStyle(document.querySelector('.nrl') || document.body).fontFamily || 'system-ui, sans-serif';
  const signed = n => n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0';
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  // which round the ladder is after: the last round with every game played
  function lastRound(results) {
    const rounds = [...new Set(results.map(g => +g.round))].sort((a, b) => a - b);
    let last = 0;
    rounds.forEach(r => { const gs = results.filter(g => +g.round === r); if (gs.length && gs.every(g => g.home_score != null && g.home_score !== '')) last = r; });
    return last;
  }
  function info() {
    const lad = dash.data('ladder_2027'), res = dash.data('results_2027');
    if (lad.status !== 'ok' || !lad.data || !lad.data.length || res.status !== 'ok') return null;
    const played = res.data.filter(g => g.home_score != null && g.home_score !== '').length;
    return { rows: lad.data, played, round: lastRound(res.data) };
  }
  function caption(d) {
    const L = [d.played ? (d.round ? `2027 NRL ladder after Round ${d.round} 🏉` : `2027 NRL ladder after ${d.played} games 🏉`) : '2027 NRL ladder: everyone starts on zero 🏉', ''];
    d.rows.forEach((x, i) => { L.push(`${x.pos}. ${x.club} · ${x.pts} pts${x.p ? ` (${signed(x.diff)})` : ''}`); if (i === 7) L.push('— top eight make the finals —'); });
    L.push('');
    if (d.played) L.push(`${d.rows[0].club} lead the way on ${d.rows[0].pts} points.`);
    L.push('Who finishes on top? 👇', '', '#NRL #NRLLadder #NRL2027 #RugbyLeague #LeagueInsiderAU');
    return L.join('\n');
  }
  async function render(d) {
    const fam = family();
    try { await document.fonts.ready; } catch (e) { /* draw with what is loaded */ }
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    // League background: navy to olive, faint shield, corner chevrons, green and gold stripes
    const ang = 165 * Math.PI / 180, dx = Math.sin(ang), dy = -Math.cos(ang), half = (Math.abs(W * dx) + Math.abs(H * dy)) / 2;
    const g = ctx.createLinearGradient(W / 2 - dx * half, H / 2 - dy * half, W / 2 + dx * half, H / 2 + dy * half);
    g.addColorStop(0, '#0A1A2F'); g.addColorStop(0.52, '#102238'); g.addColorStop(1, '#2E3A1E');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalAlpha = 0.06; ctx.translate(W + 90 - 760, 300 + (900 - 760 * 156 / 132) / 2); ctx.scale(760 / 132, 760 / 132); ctx.fillStyle = FG; ctx.fill(new Path2D(SHIELD)); ctx.restore();
    ctx.save(); ctx.translate(W - 220, 0);
    ctx.fillStyle = GOLD; ctx.fill(new Path2D('M120 0 H160 L220 60 V100 Z'));
    ctx.fillStyle = GREEN; ctx.fill(new Path2D('M170 0 H200 L220 20 V50 Z'));
    ctx.globalAlpha = 0.5; ctx.fillStyle = '#5B6B7E'; ctx.fill(new Path2D('M80 0 H105 L220 115 V140 Z')); ctx.restore();
    ctx.fillStyle = GREEN; ctx.fillRect(0, 0, W / 2, 12); ctx.fillStyle = GOLD; ctx.fillRect(W / 2, 0, W / 2, 12);
    ctx.fillStyle = GOLD; ctx.fillRect(0, H - 12, W / 2, 12); ctx.fillStyle = GREEN; ctx.fillRect(W / 2, H - 12, W / 2, 12);

    ctx.textBaseline = 'alphabetic';
    const track = (t, px, y, color, font, sp) => { ctx.font = font; ctx.fillStyle = color; let x = px; for (const ch of t) { ctx.fillText(ch, x, y); x += ctx.measureText(ch).width + sp; } };
    track('LEAGUE INSIDER AU', X, 98, GOLD, `800 24px ${fam}`, 7.5);
    const kick = d.played ? (d.round ? `2027 NRL · AFTER ROUND ${d.round}` : `2027 NRL · AFTER ${d.played} GAMES`) : '2027 NRL · LADDER';
    track(kick, X, 140, LGREEN, `800 24px ${fam}`, 6);
    const head = d.played ? `${d.rows[0].club} on top` : 'The 2027 ladder';
    let hs = 92; ctx.font = `italic 900 ${hs}px ${fam}`;
    while (ctx.measureText(head.toUpperCase()).width > W - 2 * X && hs > 56) { hs -= 4; ctx.font = `italic 900 ${hs}px ${fam}`; }
    ctx.fillStyle = FG; ctx.fillText(head.toUpperCase(), X, 140 + 24 + hs * 0.86);

    // table
    const top = 290, rowH = 48, gap = 4, cols = [['P', 'p'], ['W', 'w'], ['D', 'd'], ['L', 'l'], ['+/−', 'diff'], ['PTS', 'pts']];
    const colX = [640, 702, 764, 826, 905, 990];
    ctx.font = `800 17px ${fam}`; ctx.fillStyle = MUTED;
    ctx.textAlign = 'left'; ctx.fillText('#', X + 14, top); ctx.fillText('CLUB', X + 74, top);
    ctx.textAlign = 'center'; cols.forEach(([t], i) => { ctx.fillStyle = t === 'PTS' ? GOLD : MUTED; ctx.fillText(t, colX[i], top); });
    let y = top + 16;
    d.rows.forEach((x, i) => {
      rr(ctx, X, y, W - 2 * X, rowH, 12); ctx.fillStyle = i < 8 ? 'rgba(22,48,82,0.92)' : 'rgba(16,36,63,0.85)'; ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = LINE; ctx.stroke();
      const mid = y + rowH / 2 + 8;
      ctx.textAlign = 'center'; ctx.font = `900 22px ${fam}`; ctx.fillStyle = i < 8 ? GOLD : MUTED; ctx.fillText(String(x.pos), X + 22, mid);
      rr(ctx, X + 50, y + 9, 7, rowH - 18, 3); ctx.fillStyle = CLUB[x.club] || MUTED; ctx.fill();
      ctx.textAlign = 'left'; ctx.font = `italic 900 24px ${fam}`; ctx.fillStyle = FG; ctx.fillText(x.club.toUpperCase(), X + 74, mid);
      ctx.textAlign = 'center';
      cols.forEach(([t, k], j) => {
        const v = k === 'diff' ? (x.p ? signed(x.diff) : '0') : String(x[k]);
        ctx.font = (k === 'pts' ? '900 26px ' : '700 21px ') + fam;
        ctx.fillStyle = k === 'pts' ? GOLD : k === 'diff' ? (x.diff > 0 ? '#4ADE80' : x.diff < 0 ? '#F87171' : FG) : FG;
        ctx.fillText(v, colX[j], mid);
      });
      y += rowH + gap;
      if (i === 7) { ctx.save(); ctx.setLineDash([10, 8]); ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X, y - gap / 2); ctx.lineTo(W - X, y - gap / 2); ctx.stroke(); ctx.restore(); y += 6; }
    });
    // footer
    ctx.textAlign = 'left'; ctx.font = `800 24px ${fam}`; ctx.fillStyle = FG;
    ctx.fillText('Top eight make the finals', X, H - 52);
    ctx.textAlign = 'right'; ctx.font = `500 22px ${fam}`; ctx.fillStyle = MUTED;
    ctx.fillText('@leagueinsider.au', W - X, H - 52);
    ctx.textAlign = 'left';
    return cv;
  }

  // The panel under the ladder: built when Post graphic is pressed
  dash.draw('lad27-ig', {
    mount: (el) => {
      el.replaceChildren();
      const btns = document.querySelectorAll('#lad27-post');
      const open = async () => {
        const d = info();
        el.replaceChildren();
        const note = document.createElement('p'); note.className = 'nrl-ig-note'; note.textContent = d ? 'Making the graphic…' : 'The ladder hasn’t loaded yet.';
        el.append(note); if (!d) return;
        let cv; try { cv = await render(d); } catch (e) { note.textContent = 'Could not make the graphic.'; return; }
        const img = document.createElement('img'); img.className = 'nrl-ig-img lad27-ig-img'; img.src = cv.toDataURL('image/png'); img.alt = 'Instagram post graphic of the 2027 NRL ladder';
        const cap = document.createElement('textarea'); cap.className = 'lad27-cap'; cap.value = caption(d); cap.rows = 8; cap.setAttribute('aria-label', 'Caption');
        const row = document.createElement('div'); row.className = 'nrl-ig-actions';
        const mkb = (cls, t) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = t; return b; };
        const save = mkb('nrl-ig-save', 'Save image'), copy = mkb('nrl-ig-close', 'Copy caption'), close = mkb('nrl-ig-close', 'Close');
        row.append(save, copy, close);
        note.textContent = '1080 × 1350 Instagram post.';
        el.replaceChildren(img, row, cap, note);
        close.addEventListener('click', () => { el.replaceChildren(); });
        copy.addEventListener('click', async () => {
          try { await navigator.clipboard.writeText(cap.value); note.textContent = 'Caption copied.'; }
          catch (e) { cap.select(); note.textContent = 'Select the caption and copy it.'; }
        });
        let dl = null; try { dl = await claude.use('downloads'); } catch (e) { dl = null; }
        if (!dl) { save.hidden = true; note.textContent = 'Press and hold (or right-click) the image to save it.'; return; }
        save.addEventListener('click', () => {
          save.disabled = true;
          cv.toBlob(async (blob) => {
            const name = 'league-insider-ladder-' + (d.round ? 'r' + d.round : 'preseason') + '.png';
            try { await dl.save({ filename: name, data: blob }); note.textContent = 'Saved ' + name + '.'; }
            catch (e) { note.textContent = e && e.code === 'declined' ? 'Not saved.' : 'Could not save here: press and hold (or right-click) the image.'; }
            save.disabled = false;
          }, 'image/png');
        });
      };
      btns.forEach(b => b.addEventListener('click', open));
      return { btns, open };
    },
    update: () => {},
    unmount: (el, made) => { if (made) made.btns.forEach(b => b.removeEventListener('click', made.open)); }
  });
})();

})();
