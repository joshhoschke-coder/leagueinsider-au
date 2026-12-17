(function () {
// ---------- Instagram story/post graphics and captions for the signings tracker ----------
(function () {
  const NAVY = '#0A1A2F', PANEL = '#10243F', LINE = '#24406A', FG = '#F4F6F8', MUTED = '#A9B8CC', GOLD = '#F5B800', GREEN = '#12804A';
  const SHIELD = 'M66 4 L124 22 V78 C124 114 98 138 66 152 C34 138 8 114 8 78 V22 Z';
  const SIZES = {
    story: { w: 1080, h: 1920, note: '1080 × 1920 Instagram story.' },
    post: { w: 1080, h: 1350, note: '1080 × 1350 Instagram post (4:5).' }
  };
  const clubs = () => window.NRL_CLUB || {};
  const isNrl = (c) => !!(c && clubs()[c]);
  const the = (c) => (isNrl(c) ? 'the ' + c : c);
  const The = (c) => (isNrl(c) ? 'The ' + c : c);
  const untilTxt = (u) => (/^\d{4}$/.test(String(u || '').trim()) ? 'until the end of ' + u : 'until ' + u);
  // from_year is filled only when the deal's first season should be shown: "from 2029 until the end of 2030"
  const dealTxt = (r) => (r.from_year ? 'from ' + r.from_year + ' ' : '') + untilTxt(r.until);
  // "player option for 2030", "club options for 2031 and 2032"; blank when the deal has no option
  const optTxt = (r) => {
    const ys = String(r.option_year || '').split(';').map(s => s.trim()).filter(Boolean);
    if (!ys.length) return '';
    const t = r.option_type ? r.option_type + ' ' : '';
    return t + (ys.length > 1 ? 'options for ' + ys.slice(0, -1).join(', ') + ' and ' + ys[ys.length - 1] : 'option for ' + ys[0]);
  };
  window.nrlOptTxt = optTxt;
  function mk(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  function family() { const el = document.querySelector('.nrl') || document.body; return getComputedStyle(el).fontFamily || 'system-ui, sans-serif'; }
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
  function fit(ctx, text, style, start, min, maxW, fam) {
    for (let s = start; s > min; s -= 2) { ctx.font = `${style} ${s}px ${fam}`; if (ctx.measureText(text).width <= maxW) return s; }
    ctx.font = `${style} ${min}px ${fam}`; return min;
  }

  function moveInfo(r) {
    const m = r.move || '';
    if (m === 'Re-signed') return { kick: 'Re-signed', mode: 'one', label: 'Stays at', club: r.to_club || r.from_club };
    if (m === 'Retired') return { kick: 'Retired', mode: 'one', label: 'Retires from', club: r.from_club };
    if (m === 'Released' && !r.to_club) return { kick: 'Released', mode: 'one', label: 'Released by', club: r.from_club };
    if (!r.from_club) return { kick: m || 'Signed', mode: 'one', label: 'Joins', club: r.to_club };
    return { kick: m || 'Signed', mode: 'move', from: r.from_club, to: r.to_club };
  }

  // ---- "Signings Wrap" look ----
  // Fira Sans is the wrap's typeface; if it can't load, the page's own font is used.
  const FONT_FILES = [
    ['600', 'normal', '/_blob/ef1a61cd8dcb70cbbf435b60fc66861c'], ['700', 'normal', '/_blob/09e1e1d4db605a6e1e076c330b6357ff'],
    ['800', 'normal', '/_blob/a94a7bd536701f84cd95650837bd7732'], ['900', 'italic', '/_blob/9cd21953641944e3fa2a31998df3c646']
  ];
  let fontsReady = null;
  function loadFonts() {
    if (!fontsReady) fontsReady = Promise.all(FONT_FILES.map(async ([weight, style, url]) => {
      const f = new FontFace('NRL Wrap', `url(${url})`, { weight, style }); await f.load(); document.fonts.add(f);
    })).then(() => true, () => { fontsReady = null; return false; });
    return fontsReady;
  }
  const fmtLong = d3.utcFormat('%A %-d %B %Y');

  // Top-right stripes: always three, in the colour of the club signed for or re-signed with (never the club being left).
  function stripes(ctx, cols) {
    const n = 3, K = 440 / 297;
    for (let i = 0; i < n; i++) {
      const x = 783 + i * 56, w = 37;
      ctx.globalAlpha = 0.92; ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + w, 0); ctx.lineTo(1080, (1080 - x - w) * K); ctx.lineTo(1080, (1080 - x) * K); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function pill(ctx, x, top, txt, size, fam, bg, fg, outline) {
    ctx.font = `700 ${size}px ${fam}`; const w = ctx.measureText(txt).width + size * 1.3, h = Math.round(size * 1.78);
    rr(ctx, x, top, w, h, h / 2);
    if (outline) { ctx.lineWidth = 3; ctx.strokeStyle = bg; ctx.stroke(); } else { ctx.fillStyle = bg; ctx.fill(); }
    ctx.fillStyle = fg; ctx.fillText(txt, x + size * 0.65, top + h / 2 + size * 0.35);
    return w;
  }

  async function render(r, kind) {
    const S = SIZES[kind], W = S.w, H = S.h, story = kind === 'story';
    const fam = (await loadFonts() ? '"NRL Wrap", ' : '') + family();
    try { await document.fonts.ready; } catch (e) { /* draw with what is loaded */ }
    const C = clubs(), mi = moveInfo(r), rep = r.reported === 'yes', X = 88, MAXW = W - X * 2;
    const names = mi.mode === 'move' ? [mi.to, mi.from] : [mi.club];
    let cols = names.map(c => C[c]).filter(Boolean); cols = cols.length ? cols.slice(0, 1) : [GOLD];
    const main = cols[0];
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'); ctx.textBaseline = 'alphabetic';

    // background: navy, a glow in the lead club's colour, green rising from the bottom
    ctx.fillStyle = NAVY; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W, 130, 60, W, 130, 780);
    [[0, '50'], [0.4, '3B'], [0.72, '14'], [1, '00']].forEach(([o, a]) => g.addColorStop(o, main + a));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const g2 = ctx.createLinearGradient(0, story ? 1380 : 1000, 0, story ? 1810 : 1330);
    g2.addColorStop(0, 'rgba(12,54,54,0)'); g2.addColorStop(1, '#0C3636'); ctx.fillStyle = g2; ctx.fillRect(0, story ? 1380 : 1000, W, H);
    stripes(ctx, cols);

    // brand row
    const by = story ? 201 : 53;
    logo(ctx, X, by, 0.8);
    ctx.fillStyle = FG; ctx.font = `800 58px ${fam}`; ctx.fillText('League', X + 141, by + 67);
    let bx = X + 141 + ctx.measureText('League').width;
    ctx.fillStyle = GOLD; ctx.fillText('Insider', bx, by + 67); bx += ctx.measureText('Insider').width + 14;
    ctx.font = `800 30px ${fam}`; const auW = ctx.measureText('.au').width + 24;
    rr(ctx, bx, by + 31, auW, 44, 10); ctx.fillStyle = GREEN; ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.fillText('.au', bx + 12, by + 64);
    ctx.font = `600 24px ${fam}`; ctx.fillStyle = MUTED; ctx.fillText('NRL  ·  SIGNINGS TRACKER', X + 142, by + 109);

    // label + date
    const py = story ? 400 : 210;
    const kw = pill(ctx, X, py, rep ? 'REPORTED MOVE' : 'SIGNING UPDATE', 30, fam, GOLD, rep ? GOLD : NAVY, rep);
    const t = Date.parse((r.date || '') + 'T00:00:00Z');
    if (!isNaN(t)) { ctx.fillStyle = MUTED; ctx.font = `600 30px ${fam}`; ctx.fillText(fmtLong(new Date(t)).toUpperCase(), X + kw + 22, py + 37); }

    // headline: white word, gold word
    const two = { Signed: ['New', 'signing'], 'Re-signed': ['Player', 're-signed'], Released: ['Player', 'released'], Retired: ['Player', 'retired'] }[r.move] || ['Player', 'move'];
    const h1 = two.map(w => w.toUpperCase());
    ctx.save(); try { ctx.letterSpacing = '-3px'; } catch (e) { /* older browsers */ }
    let y;
    if (story) {
      ctx.font = `italic 900 136px ${fam}`;
      ctx.fillStyle = FG; ctx.fillText(h1[0], X, 588); ctx.fillStyle = GOLD; ctx.fillText(h1[1], X, 706); y = 750;
    } else {
      const s = fit(ctx, h1.join(' '), 'italic 900', 122, 60, 840, fam);
      ctx.fillStyle = FG; ctx.fillText(h1[0] + ' ', X, 312 + Math.round(s * 0.45)); const w0 = ctx.measureText(h1[0] + ' ').width;
      ctx.fillStyle = GOLD; ctx.fillText(h1[1], X + w0, 312 + Math.round(s * 0.45)); y = 400;
    }
    ctx.restore();
    ctx.fillStyle = GOLD; ctx.fillRect(X, y, 140, 8);

    // the player card
    const IX = X + 50, IW = MAXW - 50 - 36;
    const parts = String(r.player || '').trim().split(/\s+/);
    const last = (parts.length > 1 ? parts.slice(1).join(' ') : parts[0] || '').toUpperCase(), first = parts.length > 1 ? parts[0] : '';
    ctx.font = `italic 900 100px ${fam}`;
    const ls = fit(ctx, last, 'italic 900', story ? 168 : 150, 60, IW, fam);
    const hasDeal = r.until && r.move !== 'Retired', opt = hasDeal ? optTxt(r) : '';
    let ch = 42 + 54 + (first ? 76 : 14) + ls * 0.86 + 84 + (hasDeal ? 84 : 0) + (opt ? 58 : 0) + (rep ? 56 : 0) + 44;
    const top = y + 48, bottom = (story ? 1600 : H - 118) - 40, room = bottom - top;
    const air = Math.max(0, Math.min(90, (room - ch) / 3)); ch += air;
    const cy = top + Math.max(0, (room - ch) / 2) * 0.6;
    rr(ctx, X, cy, MAXW, ch, 28); ctx.fillStyle = PANEL; ctx.fill();
    ctx.save(); rr(ctx, X, cy, MAXW, ch, 28); ctx.clip(); ctx.fillStyle = main; ctx.fillRect(X, cy, 18, ch); ctx.restore();
    rr(ctx, X, cy, MAXW, ch, 28); ctx.lineWidth = 2; ctx.strokeStyle = LINE; ctx.stroke();
    const gap = air / 3;
    let ty = cy + 42 + gap * 0.5;
    const signed = r.move === 'Signed';
    pill(ctx, IX, ty, mi.kick.toUpperCase(), 30, fam, signed ? GOLD : GREEN, signed ? NAVY : '#FFFFFF');
    ty += 54;
    if (first) { ty += 64; ctx.font = `700 56px ${fam}`; ctx.fillStyle = MUTED; ctx.fillText(first, IX, ty); ty += 12; } else ty += 14;
    ctx.font = `italic 900 ${ls}px ${fam}`; ctx.fillStyle = FG; ty += ls * 0.82; ctx.fillText(last, IX - 2, ty); ty += ls * 0.04 + gap;

    // clubs
    ty += 80;
    const label = mi.mode === 'move' ? null : `${mi.label} ${the(mi.club)}`;
    const row = mi.mode === 'move' ? [[C[mi.from] || MUTED, mi.from], [C[mi.to] || MUTED, mi.to]] : [[C[mi.club] || MUTED, label]];
    let cs = 48;
    const rowW = () => { ctx.font = `600 ${cs}px ${fam}`; return row.reduce((a, q) => a + 46 + ctx.measureText(q[1]).width, 0) + (row.length > 1 ? 100 : 0); };
    while (cs > 26 && rowW() > IW) cs -= 2;
    rowW();
    let rx = IX;
    row.forEach((q, i) => {
      if (i) {
        ctx.strokeStyle = GOLD; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const ay = ty - cs * 0.33;
        ctx.beginPath(); ctx.moveTo(rx + 30, ay); ctx.lineTo(rx + 70, ay); ctx.moveTo(rx + 55, ay - 14); ctx.lineTo(rx + 70, ay); ctx.lineTo(rx + 55, ay + 14); ctx.stroke(); rx += 100;
      }
      ctx.beginPath(); ctx.arc(rx + 15, ty - cs * 0.33, 15, 0, Math.PI * 2); ctx.fillStyle = q[0]; ctx.fill();
      ctx.fillStyle = FG; ctx.fillText(q[1], rx + 46, ty); rx += 46 + ctx.measureText(q[1]).width;
    });
    ty += gap;

    // deal, option, status
    if (hasDeal) {
      const u = dealTxt(r), ut = u.charAt(0).toUpperCase() + u.slice(1);
      ty += 76; fit(ctx, ut, '600', 48, 26, IW, fam); ctx.fillStyle = GOLD; ctx.fillText(ut, IX, ty);
      if (opt) { const ot = '+ ' + opt.charAt(0).toUpperCase() + opt.slice(1); ty += 58; fit(ctx, ot, '700', 40, 24, IW, fam); ctx.fillText(ot, IX, ty); }
    }
    if (rep) { ty += 56; ctx.font = `600 30px ${fam}`; ctx.fillStyle = MUTED; ctx.fillText('Not yet confirmed by the club', IX, ty); }

    // footer (story: above Instagram's reply bar)
    const fy = story ? 1600 : H - 118;
    ctx.fillStyle = LINE; ctx.fillRect(X, fy, MAXW, 2);
    ctx.font = `600 29px ${fam}`; ctx.fillStyle = MUTED; ctx.fillText(r.source ? 'Via ' + r.source : 'NRL signings tracker', X, fy + 52);
    ctx.font = `800 29px ${fam}`; ctx.fillStyle = GOLD;
    const h = '@leagueinsider.au'; ctx.fillText(h, X + MAXW - ctx.measureText(h).width, fy + 52);
    return cv;
  }

  // ---- caption (max 5 hashtags) ----
  const tagOf = (c) => ({ Bears: '#PerthBears', Chiefs: '#PNGChiefs' })[c] || '#' + String(c).replace(/[^A-Za-z0-9]/g, '');
  function caption(r) {
    const p = r.player, from = r.from_club, to = r.to_club, rep = r.reported === 'yes', m = r.move;
    const deal = r.until ? ' ' + dealTxt(r) + (optTxt(r) ? ', with a ' + optTxt(r) : '') : '';
    let head, body, ask = 'Thoughts? Drop them below 👇';
    if (m === 'Re-signed') {
      head = '🔒 RE-SIGNED';
      body = rep ? `${p} is reportedly set to re-sign with ${the(to || from)}${deal}.` : `${p} is staying put, re-signing with ${the(to || from)}${deal}.`;
    } else if (m === 'Retired') {
      head = '🏉 RETIRED';
      body = `${p} has announced his retirement${from ? ', finishing up at ' + the(from) : ''}.`;
      ask = 'Thanks for the memories 👏';
    } else if (m === 'Released') {
      head = '👋 RELEASED';
      body = (rep ? `${The(from)} are reportedly set to release ${p}` : `${The(from)} have released ${p}`) + (to ? `, and he's ${rep ? 'tipped to head' : 'headed'} to ${the(to)}${deal}` : '') + '.';
    } else if (!from) {
      head = rep ? '🚨 REPORTED SIGNING' : '✍️ SIGNED';
      body = rep ? `${p} is reportedly set to join ${the(to)}${deal}.` : `${p} has signed with ${the(to)}${deal}.`;
    } else {
      head = rep ? '🚨 REPORTED SIGNING' : '✍️ SIGNED';
      body = rep ? `${p} is reportedly set to leave ${the(from)} for ${the(to)}${deal ? ' on a deal' + deal : ''}.` : `${p} has signed with ${the(to)}${deal}, leaving ${the(from)}.`;
    }
    const lines = [head + ': ' + p, '', body];
    const note = [r.source ? 'Via ' + r.source + '.' : '', rep ? 'Not yet confirmed by the club.' : ''].filter(Boolean);
    if (note.length) lines.push('', ...note);
    lines.push('', ask, '', 'Follow @leagueinsider.au for every NRL signing this off-season.', '');
    const tags = ['#NRL', isNrl(to) && tagOf(to), isNrl(from) && tagOf(from), '#NRLSignings', '#RugbyLeague', '#LeagueInsiderAU'].filter(Boolean);
    lines.push([...new Set(tags)].slice(0, 5).join(' '));
    return lines.join('\n');
  }

  // ---- panels ----
  async function showGraphic(r, kind, panel, close, current) {
    const note = mk('p', 'nrl-ig-note', 'Making the graphic…');
    panel.replaceChildren(note);
    let cv;
    try { cv = await render(r, kind); } catch (e) { note.textContent = 'Could not make the graphic.'; return; }
    if (!current()) return;
    const img = mk('img', 'nrl-ig-img' + (kind === 'post' ? ' is-post' : ''));
    img.src = cv.toDataURL('image/png');
    img.alt = 'Instagram ' + kind + ' graphic: ' + (r.player || '') + ' ' + (r.move || '');
    const row = mk('div', 'nrl-ig-actions');
    const save = mk('button', 'nrl-ig-save', 'Save image'); save.type = 'button';
    const shut = mk('button', 'nrl-ig-close', 'Close'); shut.type = 'button';
    row.append(save, shut);
    note.textContent = SIZES[kind].note;
    panel.replaceChildren(img, row, note);
    shut.addEventListener('click', close);
    let dl = null;
    try { dl = await claude.use('downloads'); } catch (e) { dl = null; }
    if (!dl) { save.hidden = true; note.textContent = SIZES[kind].note + ' Press and hold (or right-click) the image to save it.'; return; }
    save.addEventListener('click', () => {
      save.disabled = true;
      cv.toBlob(async (blob) => {
        const name = 'league-insider-signing-' + String(r.id || r.player || 'move').replace(/[^\w-]/g, '') + '-' + kind + '.png';
        try { await dl.save({ filename: name, data: blob }); note.textContent = 'Saved ' + name + '.'; }
        catch (e) { note.textContent = e && e.code === 'declined' ? 'Not saved.' : 'Could not save the image here: press and hold (or right-click) it to save.'; }
        save.disabled = false;
      }, 'image/png');
    });
  }
  function showCaption(r, panel, close) {
    const ta = mk('textarea', 'nrl-ig-cap'); ta.readOnly = true; ta.rows = 11; ta.value = caption(r);
    ta.setAttribute('aria-label', 'Instagram caption for ' + (r.player || 'this move'));
    const row = mk('div', 'nrl-ig-actions');
    const copy = mk('button', 'nrl-ig-save', 'Copy caption'); copy.type = 'button';
    const shut = mk('button', 'nrl-ig-close', 'Close'); shut.type = 'button';
    row.append(copy, shut);
    const note = mk('p', 'nrl-ig-note', 'Ready to paste into Instagram · 5 hashtags.');
    panel.replaceChildren(ta, row, note);
    shut.addEventListener('click', close);
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(ta.value); note.textContent = 'Copied.'; }
      catch (e) {
        ta.focus(); ta.select();
        let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
        note.textContent = ok ? 'Copied.' : 'Select the text above and copy it.';
      }
    });
  }

  const ICONS = {
    story: '<rect x="6" y="2" width="12" height="20" rx="3"/><circle cx="12" cy="12" r="3"/>',
    post: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1"/>',
    caption: '<path d="M5 6h14M5 10h14M5 14h9M5 18h6"/>'
  };
  const LABELS = { story: 'Story', post: 'Post', caption: 'Caption' };

  // Adds Story / Post / Caption buttons to `foot`, which open in `panel`.
  window.nrlSigningTools = function (r, foot, panel) {
    let open = '', seq = 0;
    const btns = {};
    const mark = () => Object.keys(btns).forEach(k => btns[k].setAttribute('aria-pressed', String(k === open)));
    const close = () => { open = ''; seq++; panel.replaceChildren(); panel.hidden = true; mark(); };
    ['story', 'post', 'caption'].forEach(kind => {
      const b = mk('button', 'nrl-ig-btn'); b.type = 'button';
      b.setAttribute('aria-label', (kind === 'caption' ? 'Instagram caption for ' : 'Instagram ' + kind + ' graphic for ') + (r.player || 'this move'));
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML = ICONS[kind];
      b.append(svg, mk('span', null, LABELS[kind]));
      b.addEventListener('click', () => {
        if (open === kind) { close(); return; }
        open = kind; const my = ++seq; mark(); panel.hidden = false;
        if (kind === 'caption') showCaption(r, panel, close);
        else showGraphic(r, kind, panel, close, () => my === seq);
      });
      btns[kind] = b; foot.append(b);
    });
    mark();
  };
})();

})();
