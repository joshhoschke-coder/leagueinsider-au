(function () {
// ---------- last updated + manual refresh, in the header ----------
(function () {
  const TRIGGER_ID = 'trig_01UgNeurcGebWHgBionTn1Sc';
  const SERVER = 'Claude Code Remote';
  const WATCHED = ['news', 'signings', 'squads'];
  const fmt = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const ago = ms => { const m = Math.round(ms / 60000); if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; const h = Math.round(m / 60); return h < 24 ? h + (h === 1 ? ' hour ago' : ' hours ago') : ''; };

  dash.draw('last-updated', {
    mount(el) {
      el.textContent = '—';
      const st = { stamps: {}, unsubs: [], alive: true, timer: 0 };
      const show = () => {
        const ts = Object.values(st.stamps).filter(Boolean).map(s => Date.parse(s)).filter(n => !isNaN(n));
        if (!ts.length) { el.textContent = '—'; return; }
        const t = Math.max(...ts);
        const rel = ago(Date.now() - t);
        el.textContent = fmt.format(new Date(t)) + (rel ? ' · ' + rel : '');
        el.title = 'Latest change to the news, signings or squads, Sydney time';
      };
      (async () => {
        const db = await claude.use('db');
        if (!db || !st.alive) return;
        WATCHED.forEach(id => {
          try {
            st.unsubs.push(db.doc('datasets/' + id).onSnapshot(snap => {
              const d = snap.exists ? snap.data() : null;
              st.stamps[id] = d && d.updated && typeof d.updated.at === 'string' ? d.updated.at : null;
              show();
            }, () => {}));
          } catch (e) { /* leave the dash */ }
        });
        st.timer = setInterval(show, 60000);
      })();
      return st;
    },
    update() {},
    unmount(el, st) { if (!st) return; st.alive = false; clearInterval(st.timer); st.unsubs.forEach(u => { try { u(); } catch (e) {} }); }
  });

  // Saves what happened on the last press to the viewer's own private doc, so Claude can see why a refresh failed.
  async function logRun(entry) {
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
      if (!db || !user) return;
      const id = await user.id();
      if (!id) return;
      await db.doc('data/users/' + id + '/refresh').set(Object.assign({ at: new Date().toISOString() }, entry));
    } catch (e) { /* diagnostics only */ }
  }

  dash.draw('refresh-msg', {
    mount(el) {
      el.textContent = '';
      const st = { busy: false, btns: [] };
      const say = t => { el.textContent = t; };
      const onClick = async () => {
        if (st.busy) return;
        st.busy = true; st.btns.forEach(b => { b.disabled = true; });
        say('Starting…');
        let stage = 'use-mcp', servers = null;
        try {
          const mcp = await claude.use('mcp');
          if (!mcp) { say('Refreshing isn’t available in this view (no connector access).'); logRun({ ok: false, stage, code: 'mcp-null' }); return; }
          stage = 'list';
          try { const l = await mcp.listTools(); servers = (l.servers || []).map(s => s.server + ' | ' + (s.authStatus || '') + ' | ' + (s.tools || []).length + ' tools'); } catch (e) { servers = ['list-failed: ' + (e && e.code)]; }
          stage = 'call';
          const tried = [];
          let done = false, lastErr = null;
          for (const name of [SERVER, 'Claude Code', 'Claude_Code_Remote', 'claude-code-remote']) {
            try { await mcp.callTool(name, 'fire_trigger', { trigger_id: TRIGGER_ID }, { cache: false }); done = true; servers = (servers || []).concat(['used: ' + name]); break; }
            catch (e) { lastErr = e; tried.push(name + ': ' + (e && e.code)); if (!(e && (e.code === 'server_not_connected' || e.code === 'server_not_found' || e.code === 'not_in_manifest'))) break; }
          }
          servers = (servers || []).concat(tried);
          if (!done) throw lastErr;
          say('Refresh started. It takes a few minutes and needs Josh’s Mac awake; the time above changes if anything new is found.');
          logRun({ ok: true, stage, servers });
        } catch (e) {
          const c = (e && e.code) || 'unknown';
          const m = e && e.message ? String(e.message).slice(0, 300) : '';
          logRun({ ok: false, stage, code: c, message: m, servers });
          if (c === 'server_not_connected') say('Add the Claude Code Remote connector in claude.ai Settings → Connectors to refresh from here.');
          else if (c === 'needs_reauth') say('Reconnect Claude Code Remote in claude.ai Settings → Connectors.');
          else if (c === 'not_in_manifest' || c === 'approval_required' || c === 'consent_required') say('Refresh needs your OK for Claude Code Remote on this page (' + c + ').');
          else if (c === 'blocked_by_policy') say('Your organisation doesn’t allow refreshing from here.');
          else say('Couldn’t start the refresh (' + c + ')' + (m ? ': ' + m.slice(0, 140) : '.'));
        } finally {
          setTimeout(() => { st.busy = false; st.btns.forEach(b => { b.disabled = false; }); }, 15000);
        }
      };
      document.querySelectorAll('#refresh-now').forEach(b => { b.addEventListener('click', onClick); st.btns.push(b); });
      return st;
    },
    update() {},
    unmount() {}
  });
})();

})();
