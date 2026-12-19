(function () {
// ---------- Instagram story graphic (1080 x 1920) for a news story ----------
(function () {
  const W = 1080, H = 1920;
  const NAVY = '#0A1A2F', PANEL = '#10243F', LINE = '#24406A', FG = '#F4F6F8', MUTED = '#A9B8CC', GOLD = '#F5B800', GREEN = '#12804A';
  const SHIELD = 'M66 4 L124 22 V78 C124 114 98 138 66 152 C34 138 8 114 8 78 V22 Z';
  const fmtDay = d3.utcFormat('%a %-d %B %Y');

  function family() {
    const el = document.querySelector('.nrl') || document.body;
    return getComputedStyle(el).fontFamily || 'system-ui, sans-serif';
  }
  function wrap(ctx, text, maxW) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const lines = []; let line = '';
    words.forEach(w => {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width <= maxW || !line) line = t; else { lines.push(line); line = w; }
    });
    if (line) lines.push(line);
    return lines;
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function logo(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const p = new Path2D(SHIELD);
    ctx.fillStyle = GREEN; ctx.fill(p); ctx.lineWidth = 7; ctx.strokeStyle = GOLD; ctx.stroke(p);
    ctx.fillStyle = GOLD; ctx.fillRect(36, 88, 14, 30); ctx.fillRect(82, 46, 14, 72);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(59, 68, 14, 50);
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(66, 34, 20, 11, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(58, 34); ctx.lineTo(74, 34); ctx.stroke();
    ctx.restore();
  }

  // Draws the story onto a new canvas and returns it.
  async function render(r) {
    const fam = family();
    try { await document.fonts.ready; } catch (e) { /* draw with what is loaded */ }
    const clubs = window.NRL_CLUB || {};
    const teams = (r.teamList && r.teamList.length) ? r.teamList : [];
    const cols = teams.map(t => clubs[t]).filter(Boolean);
    const main = cols[0] || GOLD;

    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');

    // background
    ctx.fillStyle = NAVY; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W * 0.85, H * 0.12, 40, W * 0.85, H * 0.12, 1100);
    g.addColorStop(0, main + '55'); g.addColorStop(1, main + '00');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const g2 = ctx.createLinearGradient(0, H * 0.55, 0, H);
    g2.addColorStop(0, 'rgba(18,128,74,0)'); g2.addColorStop(1, 'rgba(18,128,74,0.28)');
    ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
    // diagonal club stripes, top right
    ctx.save(); ctx.translate(W - 60, -40); ctx.rotate(Math.PI / 5);
    (cols.length ? cols : [GOLD]).slice(0, 3).forEach((c, i) => { ctx.globalAlpha = 0.85 - i * 0.2; ctx.fillStyle = c; ctx.fillRect(-20 + i * 56, -200, 36, 640); });
    ctx.restore(); ctx.globalAlpha = 1;
    // faint shield watermark
    ctx.save(); ctx.globalAlpha = 0.05; ctx.translate(W - 560, H - 980); ctx.scale(5, 5); ctx.fillStyle = '#FFFFFF'; ctx.fill(new Path2D(SHIELD)); ctx.restore();
    // left club bar
    const bar = cols.length ? cols : [GOLD];
    const top = 420, barH = 1080;
    bar.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, top + (barH / bar.length) * i, 18, barH / bar.length); });

    const X = 88, MAXW = W - X * 2;

    // brand row (kept below Instagram's top bar)
    logo(ctx, X, 200, 0.82);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = FG; ctx.font = `900 58px ${fam}`;
    ctx.fillText('League', X + 140, 268);
    let bx = X + 140 + ctx.measureText('League').width;
    ctx.fillStyle = GOLD; ctx.fillText('Insider', bx, 268);
    bx += ctx.measureText('Insider ').width;
    ctx.font = `900 30px ${fam}`; const auW = ctx.measureText('.au').width + 24;
    rr(ctx, bx, 232, auW, 44, 10); ctx.fillStyle = GREEN; ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.fillText('.au', bx + 12, 265);
    ctx.font = `700 24px ${fam}`; ctx.fillStyle = MUTED;
    ctx.fillText('NRL  ·  NEWS  ·  PREVIEWS  ·  FORM', X + 142, 310);

    // kicker
    let y = 470;
    const t = Date.parse((r.date || '') + 'T00:00:00Z');
    ctx.font = `800 30px ${fam}`;
    const kick = 'NRL NEWS';
    const kw = ctx.measureText(kick).width + 40;
    rr(ctx, X, y - 38, kw, 54, 27); ctx.fillStyle = GOLD; ctx.fill();
    ctx.fillStyle = NAVY; ctx.fillText(kick, X + 20, y - 1);
    if (!isNaN(t)) { ctx.fillStyle = MUTED; ctx.font = `700 30px ${fam}`; ctx.fillText(fmtDay(new Date(t)).toUpperCase(), X + kw + 22, y - 1); }

    // headline, sized to fit
    y += 70;
    let hs = 100, hl;
    for (; hs >= 60; hs -= 4) { ctx.font = `900 ${hs}px ${fam}`; hl = wrap(ctx, r.headline, MAXW); if (hl.length <= 5) break; }
    const hLead = Math.round(hs * 1.1);
    ctx.fillStyle = FG;
    hl.forEach((ln, i) => ctx.fillText(ln, X, y + hs + i * hLead));
    y += hs + (hl.length - 1) * hLead + 48;

    // gold rule
    ctx.fillStyle = GOLD; ctx.fillRect(X, y, 140, 8); y += 70;

    // summary: whole sentences only, sized to fit above the byline.
    // Tries the full summary at shrinking sizes, then drops the last sentence and tries again,
    // so the graphic never stops mid-sentence.
    const sumBottom = 1330;
    if (r.summary) {
      const raw = String(r.summary).replace(/\s+/g, ' ').trim();
      // a sentence ends at . ! or ? followed by a space and a capital (so numbers like "$1.2m" stay whole)
      const sents = raw.split(new RegExp("(?<=[.!?][\"'\u2019\u201d)]*)\\s+(?=[\"'\u2018\u201c(]?[A-Z0-9])")).map(s => s.trim()).filter(Boolean);
      const ends = (s) => /[.!?]["'’”)]*$/.test(s);
      // never finish on a fragment: cut back to the last complete sentence when there is one
      let n = sents.length;
      while (n > 1 && !ends(sents[n - 1])) n--;
      let ss = 46, sl = [], fit = false;
      for (; n >= 1 && !fit; n--) {
        const txt = sents.slice(0, n).join(' ');
        for (ss = 46; ss >= 32; ss -= 2) {
          ctx.font = `500 ${ss}px ${fam}`; sl = wrap(ctx, txt, MAXW);
          if (y + sl.length * ss * 1.4 <= sumBottom) { fit = true; break; }
        }
      }
      if (!fit) { ss = 32; ctx.font = `500 ${ss}px ${fam}`; }
      const sLead = ss * 1.4;
      ctx.fillStyle = '#DCE4EE';
      sl.forEach((ln, i) => { if (y + (i + 1) * sLead <= sumBottom + sLead * 0.3) ctx.fillText(ln, X, y + ss + i * sLead); });
      y += Math.min(sl.length * sLead, sumBottom - y + sLead * 0.3) + 50;
    }

    // byline
    y = Math.max(y, 1380);
    const author = (r.author || '').trim();
    const src = r.source || '';
    // credit: "John Smith via CODE Sports", or "Via CODE Sports" when the writer isn't known
    // shrink to fit one line (down to 26px); if still too long, put "via …" on a second line
    const parts = [];
    if (author && author !== src) { parts.push([author, FG, 800]); if (src) parts.push([' via ', MUTED, 700], [src, FG, 800]); }
    else if (src) parts.push(['Via ', MUTED, 700], [src, FG, 800]);
    const widthAt = (z, list) => list.reduce((w, [t, , wt]) => { ctx.font = `${wt} ${z}px ${fam}`; return w + ctx.measureText(t).width; }, 0);
    const draw = (list, z, yy) => { let ax = X; list.forEach(([t, c, wt]) => { ctx.font = `${wt} ${z}px ${fam}`; ctx.fillStyle = c; ctx.fillText(t, ax, yy); ax += ctx.measureText(t).width; }); };
    let bz = 32; while (bz > 26 && widthAt(bz, parts) > MAXW) bz -= 1;
    if (widthAt(bz, parts) <= MAXW || parts.length < 3) {
      while (bz > 18 && widthAt(bz, parts) > MAXW) bz -= 1;
      draw(parts, bz, y);
    } else {
      const l1 = [parts[0]], l2 = [['Via ', MUTED, 700], parts[2]];
      bz = 32; while (bz > 18 && Math.max(widthAt(bz, l1), widthAt(bz, l2)) > MAXW) bz -= 1;
      draw(l1, bz, y); y += Math.round(bz * 1.3); draw(l2, bz, y);
    }
    y += 46;

    // club tags
    ctx.font = `800 30px ${fam}`;
    let px = X;
    (teams.length ? teams : ['General']).forEach(tm => {
      const w = ctx.measureText(tm).width + 82;
      if (px + w > X + MAXW) { px = X; y += 76; }
      rr(ctx, px, y, w, 60, 30); ctx.fillStyle = PANEL; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = LINE; ctx.stroke();
      ctx.beginPath(); ctx.arc(px + 32, y + 30, 11, 0, Math.PI * 2); ctx.fillStyle = clubs[tm] || MUTED; ctx.fill();
      ctx.fillStyle = FG; ctx.fillText(tm, px + 54, y + 41);
      px += w + 14;
    });

    // footer (above Instagram's reply bar)
    ctx.fillStyle = LINE; ctx.fillRect(X, 1600, MAXW, 2);
    ctx.font = `700 28px ${fam}`; ctx.fillStyle = MUTED;
    ctx.fillText('Full story at ' + (src || 'the source'), X, 1652);
    ctx.font = `900 30px ${fam}`; ctx.fillStyle = GOLD;
    const h = '@leagueinsider.au';
    ctx.fillText(h, X + MAXW - ctx.measureText(h).width, 1652);
    return cv;
  }

  // Fills `panel` (an element inside a story) with a preview and a save button.
  window.nrlStoryGraphic = async function (r, panel) {
    panel.replaceChildren();
    const note = document.createElement('p'); note.className = 'nrl-ig-note'; note.textContent = 'Making the graphic…';
    panel.append(note);
    let cv;
    try { cv = await render(r); } catch (e) { note.textContent = 'Could not make the graphic.'; return; }
    const url = cv.toDataURL('image/png');
    const img = document.createElement('img'); img.className = 'nrl-ig-img'; img.src = url;
    img.alt = 'Instagram story graphic: ' + (r.headline || '');
    const row = document.createElement('div'); row.className = 'nrl-ig-actions';
    const save = document.createElement('button'); save.type = 'button'; save.className = 'nrl-ig-save'; save.textContent = 'Save image';
    const close = document.createElement('button'); close.type = 'button'; close.className = 'nrl-ig-close'; close.textContent = 'Close';
    row.append(save, close);
    note.textContent = '1080 × 1920 Instagram story.';
    panel.replaceChildren(img, row, note);
    close.addEventListener('click', () => { panel.replaceChildren(); panel.hidden = true; });
    let dl = null;
    try { dl = await claude.use('downloads'); } catch (e) { dl = null; }
    if (!dl) { save.hidden = true; note.textContent = 'Saving isn’t available here: press and hold (or right-click) the image to save it.'; return; }
    save.addEventListener('click', () => {
      save.disabled = true;
      cv.toBlob(async (blob) => {
        const name = 'league-insider-story-' + String(r.id || 'news').replace(/[^\w-]/g, '') + '.png';
        try { await dl.save({ filename: name, data: blob }); note.textContent = 'Saved ' + name + '.'; }
        catch (e) { note.textContent = e && e.code === 'declined' ? 'Not saved.' : 'Could not save the image here: press and hold (or right-click) it to save.'; }
        save.disabled = false;
      }, 'image/png');
    });
  };
})();

})();
