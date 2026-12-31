(function () {
/* Instagram posts gallery for the Insider.au sites.
   insIG(el, { posts, url, handle }) draws every saved post, newest first,
   with its slides, the date it was made, its caption and a copy button. */
(function () {
  if (window.insIG) return;
  var CSS = '\
.igp{display:flex;flex-direction:column;gap:14px}\
.igp-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 14px}\
.igp-head p{margin:0;color:#A9B8CC;font-size:13.5px;line-height:1.45}\
.igp-head a{color:#F5B800;font-weight:700;text-decoration:none}\
.igp-filt{display:flex;flex-wrap:wrap;gap:6px}\
.igp-filt button{font:inherit;font-size:12.5px;font-weight:700;padding:6px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:transparent;color:#DCE4EE;cursor:pointer}\
.igp-filt button[aria-pressed="true"]{background:#F5B800;border-color:#F5B800;color:#0A1A2F}\
.igp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}\
.igp-card{display:flex;flex-direction:column;border-radius:14px;overflow:hidden;background:#0F2238;border:1px solid rgba(255,255,255,.09)}\
.igp-media{position:relative;aspect-ratio:4/5;background:#061222;overflow:hidden}\
.igp-track{display:flex;width:100%;height:100%;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain}\
.igp-track::-webkit-scrollbar{display:none}\
.igp-track img,.igp-media video{flex:0 0 100%;width:100%;height:100%;object-fit:contain;scroll-snap-align:start;display:block;background:#061222}\
.igp-nav{position:absolute;top:50%;transform:translateY(-50%);width:32px;height:32px;border-radius:50%;border:0;background:rgba(10,26,47,.78);color:#fff;font-size:18px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}\
.igp-nav[disabled]{opacity:0;pointer-events:none}\
.igp-prev{left:8px}.igp-next{right:8px}\
.igp-count{position:absolute;top:8px;right:8px;padding:3px 8px;border-radius:999px;background:rgba(10,26,47,.8);color:#fff;font-size:11.5px;font-weight:700;font-variant-numeric:tabular-nums}\
.igp-dots{position:absolute;left:0;right:0;bottom:8px;display:flex;justify-content:center;gap:5px;pointer-events:none}\
.igp-dots i{width:6px;height:6px;border-radius:50%;background:rgba(255,255,255,.45)}\
.igp-dots i.on{background:#F5B800}\
.igp-body{display:flex;flex-direction:column;gap:7px;padding:12px 14px 14px;flex:1}\
.igp-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:#A9B8CC}\
.igp-tag{padding:2px 8px;border-radius:6px;background:rgba(245,184,0,.14);color:#F5B800;font-weight:800;font-size:11px;letter-spacing:.04em;text-transform:uppercase}\
.igp-date{font-weight:600;font-variant-numeric:tabular-nums}\
.igp-title{margin:0;font-size:16px;font-weight:800;line-height:1.25;color:#F4F6F8}\
.igp-cap{margin:0;font-size:13.5px;line-height:1.5;color:#DCE4EE;white-space:pre-line;overflow-wrap:anywhere}\
.igp-cap.clamp{display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}\
.igp-cap .ht{color:#F5B800}\
.igp-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto;padding-top:4px}.igp-acts>*{white-space:nowrap}\
.igp-acts button{font:inherit;font-size:12.5px;font-weight:700;padding:7px 12px;border-radius:9px;border:1px solid rgba(255,255,255,.16);background:transparent;color:#F4F6F8;cursor:pointer}\
.igp-acts .igp-copy{background:#F5B800;border-color:#F5B800;color:#0A1A2F}\
.igp-more{align-self:center;font:inherit;font-size:13.5px;font-weight:700;padding:10px 18px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:#0F2238;color:#F4F6F8;cursor:pointer}\
.igp-media.emb{aspect-ratio:auto;background:#fff;padding:0}\
.igp-media.emb .instagram-media{margin:0!important;min-width:0!important;width:100%!important;max-width:none!important;border:0!important;border-radius:0!important;box-shadow:none!important}\
.igp-ph{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;width:100%;height:100%;padding:24px;text-align:center;color:#DCE4EE;text-decoration:none;background:linear-gradient(160deg,#12304F,#061222)}\
.igp-ph b{font-size:15px;color:#fff}.igp-ph span{font-size:13px;color:#F5B800;font-weight:700}\
.igp-ph svg{width:44px;height:44px}\
.igp-acts a{font-size:12.5px;font-weight:700;padding:7px 12px;border-radius:9px;border:1px solid rgba(255,255,255,.16);color:#F4F6F8;text-decoration:none}\
.igp-grid.emb{grid-template-columns:repeat(auto-fill,minmax(330px,1fr))}\
@media(max-width:600px){.igp-grid,.igp-grid.emb{grid-template-columns:minmax(0,1fr)}}';

  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var KIND = { post: 'Post', carousel: 'Carousel', story: 'Story', reel: 'Reel' };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtDate(at) {
    var p = at.split(/[- :]/).map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return DAYS[d.getUTCDay()] + ' ' + p[2] + ' ' + MONTHS[p[1] - 1] + ' ' + p[0];
  }
  function capHTML(c) {
    return esc(c).replace(/(^|\s)(#[A-Za-z0-9_]+)/g, '$1<span class="ht">$2</span>');
  }
  function copyText(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    return new Promise(function (res, rej) {
      var ta = document.createElement('textarea');
      ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? res() : rej(); } catch (e) { rej(e); }
      ta.remove();
    });
  }

  function card(p, url, opt) {
    var el = document.createElement('article');
    el.className = 'igp-card';
    var n = p.slides ? p.slides.length : 1;
    var tag = KIND[p.kind] + (p.kind === 'carousel' ? ' · ' + n : '');
    var media, emb = false;
    var link = p.code ? 'https://www.instagram.com/p/' + p.code + '/' : '';
    if (p.code && opt.embed) {
      emb = true;
      media = '<blockquote class="instagram-media" data-instgrm-permalink="' + link + '?utm_source=ig_embed" data-instgrm-version="14"><a href="' + link + '" target="_blank" rel="noopener">View this post on Instagram</a></blockquote>';
    } else if (!p.video && !(p.slides && p.slides.length)) {
      media = '<a class="igp-ph" href="' + link + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="none" stroke="#F5B800" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.1" fill="#F5B800" stroke="none"/></svg><b>' + esc(KIND[p.kind]) + ' on Instagram</b><span>View it on Instagram ↗</span></a>';
    } else if (p.video) {
      media = '<video controls playsinline preload="none" poster="' + esc(url(p.poster)) + '" src="' + esc(url(p.video)) + '" aria-label="' + esc(p.title) + '"></video>';
    } else {
      media = '<div class="igp-track">' + p.slides.map(function (s, i) {
        return '<img loading="lazy" decoding="async" src="' + esc(url(s)) + '" alt="' + esc((p.title || KIND[p.kind]) + (n > 1 ? ', slide ' + (i + 1) + ' of ' + n : '')) + '">';
      }).join('') + '</div>';
      if (n > 1) {
        media += '<button type="button" class="igp-nav igp-prev" aria-label="Previous slide" disabled>‹</button>' +
          '<button type="button" class="igp-nav igp-next" aria-label="Next slide">›</button>' +
          '<span class="igp-count">1/' + n + '</span>' +
          '<span class="igp-dots" aria-hidden="true">' + p.slides.map(function (_, i) { return '<i' + (i ? '' : ' class="on"') + '></i>'; }).join('') + '</span>';
      }
    }
    el.innerHTML = '<div class="igp-media' + (emb ? ' emb' : '') + '">' + media + '</div>' +
      '<div class="igp-body">' +
      '<div class="igp-meta"><span class="igp-tag">' + tag + '</span><span class="igp-date">' + (p.code ? 'Posted ' : 'Made ') + fmtDate(p.at) + '</span></div>' +
      (p.title ? '<h4 class="igp-title">' + esc(p.title) + '</h4>' : '') +
      '<p class="igp-cap clamp">' + capHTML(p.caption) + '</p>' +
      '<div class="igp-acts"><button type="button" class="igp-copy">Copy caption</button><button type="button" class="igp-full" hidden>Show all</button>' + (link ? '<a href="' + link + '" target="_blank" rel="noopener">Instagram ↗</a>' : '') + '</div>' +
      '</div>';

    var track = el.querySelector('.igp-track');
    if (track && n > 1) {
      var prev = el.querySelector('.igp-prev'), next = el.querySelector('.igp-next');
      var count = el.querySelector('.igp-count'), dots = el.querySelectorAll('.igp-dots i');
      var cur = 0;
      var go = function (i) { track.scrollTo({ left: i * track.clientWidth, behavior: 'smooth' }); };
      prev.addEventListener('click', function () { go(Math.max(0, cur - 1)); });
      next.addEventListener('click', function () { go(Math.min(n - 1, cur + 1)); });
      track.addEventListener('scroll', function () {
        var i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        if (i === cur) return;
        cur = i;
        count.textContent = (i + 1) + '/' + n;
        prev.disabled = i === 0; next.disabled = i === n - 1;
        for (var k = 0; k < dots.length; k++) dots[k].className = k === i ? 'on' : '';
      }, { passive: true });
    }
    var cap = el.querySelector('.igp-cap'), full = el.querySelector('.igp-full');
    // long captions start folded to four lines, with a button to open them
    if (p.caption.length > 150 || p.caption.split('\n').length > 4) full.hidden = false;
    else cap.classList.remove('clamp');
    full.addEventListener('click', function () {
      var open = cap.classList.toggle('clamp');
      full.textContent = open ? 'Show all' : 'Show less';
    });
    var cp = el.querySelector('.igp-copy');
    cp.addEventListener('click', function () {
      copyText(p.caption).then(function () { cp.textContent = 'Copied ✓'; }, function () { cp.textContent = 'Copy failed'; });
      setTimeout(function () { cp.textContent = 'Copy caption'; }, 1800);
    });
    return el;
  }

  function loadEmbeds() {
    if (window.instgrm && window.instgrm.Embeds) { window.instgrm.Embeds.process(); return; }
    if (document.getElementById('ig-embed-js')) return;
    var sc = document.createElement('script');
    sc.id = 'ig-embed-js'; sc.async = true; sc.src = 'https://www.instagram.com/embed.js';
    document.body.appendChild(sc);
  }

  window.insIG = function (el, opt) {
    if (!el || el.dataset.igpReady) return;
    el.dataset.igpReady = '1';
    if (!document.getElementById('igp-css')) {
      var st = document.createElement('style'); st.id = 'igp-css'; st.textContent = CSS;
      document.head.appendChild(st);
    }
    var posts = opt.posts.slice(), url = opt.url, STEP = 9, shown = 0, filter = 'all';
    var kinds = ['all'].concat(['post', 'carousel', 'story', 'reel'].filter(function (k) {
      return posts.some(function (p) { return p.kind === k; });
    }));
    el.classList.add('igp');
    el.innerHTML = '<div class="igp-head"><p>Every post made for <a href="https://www.instagram.com/' + esc(opt.handle) + '/" target="_blank" rel="noopener">@' + esc(opt.handle) + '</a>, newest first, with the date it was made and its caption.</p>' +
      '<div class="igp-filt" role="group" aria-label="Show">' + kinds.map(function (k) {
        return '<button type="button" data-k="' + k + '" aria-pressed="' + (k === 'all') + '">' + (k === 'all' ? 'All ' + posts.length : KIND[k] + 's') + '</button>';
      }).join('') + '</div></div>' +
      '<div class="igp-grid' + (opt.embed ? ' emb' : '') + '"></div><button type="button" class="igp-more" hidden>Show more posts</button>';
    var grid = el.querySelector('.igp-grid'), more = el.querySelector('.igp-more');
    var list = function () { return posts.filter(function (p) { return filter === 'all' || p.kind === filter; }); };
    var draw = function () {
      var l = list(), upto = Math.min(l.length, shown + STEP);
      for (var i = shown; i < upto; i++) grid.appendChild(card(l[i], url, opt));
      shown = upto;
      if (opt.embed) loadEmbeds();
      more.hidden = shown >= l.length;
      more.textContent = 'Show more posts (' + (l.length - shown) + ' more)';
    };
    more.addEventListener('click', draw);
    el.querySelector('.igp-filt').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-k]');
      if (!b) return;
      filter = b.dataset.k;
      el.querySelectorAll('.igp-filt button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      grid.innerHTML = ''; shown = 0; draw();
    });
    draw();
  };
})();

/* the Instagram posts section at the bottom of the More page */
(function () {
  var D = {"handle":"leagueinsider.au","posts":[{"code":"DhmC1camXiF","at":"2026-12-31 12:26","kind":"carousel","caption":"Milestone season incoming 🏉📈\nTedesco and Wighton both sit on 297 – 300 is just three games away. Cody Walker is 3 from 250, Reed Mahoney 3 from 200, and Leo Thompson needs just one more for his century.\nSwipe for every NRL player within 15 games of 50, 100, 150, 200, 250 and 300 in 2027 👉\nWho are you most excited to see get there? 👇\nCareer NRL games to the end of 2026.\nMore at leagueinsider.au\n#NRL #NRL2027 #Milestones #RugbyLeague #LeagueInsider","slides":["milestones-1.jpg","milestones-2.jpg","milestones-3.jpg","milestones-4.jpg","milestones-5.jpg"]},{"code":"Dhj_VH2mRJP","at":"2026-12-30 17:17","kind":"reel","caption":"Where they’ll play in 2027 🏟️\n216 games across 27 grounds. Suncorp tops the lot with 31: the Broncos, the Dolphins and Magic Round 🔥\nThen a five-way tie on 11, and road trips to Vegas, Dunedin, Darwin and Bathurst ✈️\nFind every ground your club plays at on leagueinsider.au (More → Venues) 👀\n#NRL #RugbyLeague #NRL2027 #NRLStats #LeagueInsider","video":"venues-reel.mp4","poster":"venues-reel.jpg"},{"code":"DhhPtmrma6k","at":"2026-12-29 15:42","kind":"carousel","caption":"One-game wonders 🏉\nThe biggest individual hauls in a single NRL game since 1998 👇\n🔥 Josh Addo-Carr’s 6 tries against Souths in 2021 is still the only six-try game of the NRL era.\n🎯 36 points is the record, shared by Terry Campese, Ryan Papenhuyzen and Sam Walker. Walker matched it this year with 3 tries and 12 goals.\n5️⃣ Nine players have bagged five in a game, and Alex Johnston has done it twice.\nSwipe for the full top 10s ➡️\nWho’s the next to crack six? 👀\n#NRL #RugbyLeague #NRLStats #LeagueInsider #NRLRecords","slides":["nrl-records-1.jpg","nrl-records-2.jpg","nrl-records-3.jpg"]},{"code":"Dhe0NhumVip","at":"2026-12-28 17:04","kind":"post","caption":"From premiers to 14th in 12 months 📉\nWe ranked all 28 title defences of the NRL era, and the Broncos’ 2026 season comes in last.\n🏆 2025: 15–9, premiers\n💔 2026: 8–16, 14th\nThey won just 2 of 12 at home, but somehow still beat the Storm and the Panthers away 🤯\nThe best defence? The Storm in 2021, going 21–3.\nRegular season results as played, ranked by win rate.\nCan the Broncos bounce back in 2027? 👇\n#NRL #Broncos #BrisbaneBroncos #RugbyLeague #LeagueInsiderAU","slides":["broncos-defence-1.jpg"]},{"code":"DhcbAkCGScr","at":"2026-12-27 18:45","kind":"post","caption":"Who wins when it matters most? 🏆\n29 seasons, 265 finals. Here’s every club’s finals wins since the NRL began in 1998.\n🥇 Storm: 39\n🥈 Roosters: 33\n🥉 Panthers and Broncos: 25\n👀 The Panthers got to 25 in 11 fewer games than the Broncos\n🐯 Wests Tigers have the best strike rate: 6 wins from 9\n⏳ The Bulldogs haven’t won a final since 2015\nResults as played, including the Storm’s 2007 and 2009 finals.\nWhere does your club sit? 👇\n#NRL #NRLFinals #RugbyLeague #NRLStats #LeagueInsiderAU"},{"code":"DhUdQ2VmUlE","at":"2026-12-24 16:31","kind":"carousel","caption":"Two games, one ground 🏉\nThere are 54 NSW Cup and NRL double headers in 2027, and we’ve put every one of them on a slide for your club: dates, grounds, opponents and both kick-off times.\n🥇 Sea Eagles: 12\n🥈 Warriors: 11\n🥉 Panthers: 10\nSwipe to find your team, then save this for the season 📌\nAll times are Sydney time. Draw correct as of 24 December and subject to change.\nWhich one are you getting to early? 👇\n#NRL #NSWCup #RugbyLeague #NRL2027 #LeagueInsiderAU","slides":["dh-teams-1.jpg","dh-teams-2.jpg","dh-teams-3.jpg","dh-teams-4.jpg","dh-teams-5.jpg","dh-teams-6.jpg","dh-teams-7.jpg","dh-teams-8.jpg","dh-teams-9.jpg","dh-teams-10.jpg","dh-teams-11.jpg","dh-teams-12.jpg","dh-teams-13.jpg","dh-teams-14.jpg"]},{"code":"DhMqRtXme9b","at":"2026-12-21 15:51","kind":"post","caption":"Who’s locked in for the long haul? 🔒\nEvery NRL head coach’s contract, and how long they’ve been at their club 📊\n🔹 Andrew Webster has the longest deal in the game, locked in at the Warriors until the end of 2032\n🔹 Cameron Ciraldo (Bulldogs) and Willie Peters (Chiefs, from 2028) both run to 2031\n🔹 Craig Bellamy starts his 25th and final season at the Storm. He’s been there since 2003\n🔹 Ivan Cleary’s last year at Penrith before Peter Wallace takes over in 2028\n🔹 Michael Maguire (Broncos) and Kristian Woolf (Dolphins) are also off contract after 2027\n🔹 Trent Robinson (since 2013) and Ricky Stuart (since 2014) are the longest-serving after Bellamy\nWhich coach does your club need to lock in next? 👇\n📲 Every coach’s deal is on each club’s Teams page at leagueinsider.au\n#NRL #RugbyLeague #NRLCoaches #NRL2027 #LeagueInsider","slides":["coaches-1.jpg"]},{"code":"DhKDfu1CJog","at":"2026-12-20 15:33","kind":"carousel","caption":"📉 From premiers to 10th: seven seasons of Melbourne Storm by the numbers.\nThe attack held up for years. The defence didn’t. The Storm conceded about 13 points a game in 2020 and 2021. That crept to 17–19 from 2022 to 2025, when 28-point attacks covered it and took them to back-to-back grand finals. In 2026 it hit 24 a game and the gap all but closed.\nWith Katoa and Coates out all year, Papenhuyzen gone and a seven-game losing streak early, Melbourne finished 11–13 and missed the finals for the first time since 2010.\n2027 is Craig Bellamy’s last season. Can the Storm bounce back? Drop your prediction below 👇\nFollow @leagueinsider.au for NRL stats, results and previews.\n#NRL #MelbourneStorm #Storm #RugbyLeague #LeagueInsiderAU"},{"code":"DhHrByaGfur","at":"2026-12-19 17:21","kind":"carousel","caption":"The Bulldogs will run out the tallest squad in 2027, averaging 187.1 cm, a whisker ahead of the Sharks (186.9). Souths are the shortest at 184.0. By position, props stand tallest at 189.0 cm, with Xavier Willison the giant at 205. Hookers are the shortest at 179.6. Swipe for every position and every club. #NRL #NRL2027 #NRLStats #RugbyLeague #LeagueInsider"},{"code":"DhE7N3CjAI6","at":"2026-12-18 15:45","kind":"carousel","caption":"The Raiders and Roosters will start 2027 with the youngest squads in the NRL, both with a median age of 24.9. Canberra have 10 players under 23. Souths are the oldest at 27.4, with eight players 30 or over, led by 37-year-old Cody Walker. And the new Perth Bears? Right in the middle at 26.1. Swipe for every club. Is your club too old or too green? #NRL #NRL2027 #NRLStats #RugbyLeague #LeagueInsider"},{"code":"DhCXYLWAo0C","at":"2026-12-17 15:53","kind":"post","caption":"0–3. Then 9–3. Then 0–6. Manly’s 2026 had everything. Kieran Foran took over a winless side and turned them into a top eight team, then Luke Brooks did his ACL in the Round 17 win over the Storm and they lost the next six. Brooks is on track to be back for Round 1. Swipe for every game. Which Manly turns up in 2027? #NRL #SeaEagles #ManlySeaEagles #NRL2027 #LeagueInsider"},{"code":"Dg_5Q7XmfG2","at":"2026-12-16 16:51","kind":"post","caption":"Five current clubs have joined the comp since 1995, and only one made the finals in year one: the 1998 Storm, who finished 3rd. The Cowboys? 2 wins and 20 losses in 1995.\nNow it’s the Bears’ turn, starting against Manly on 7 March.\n\nHow many wins do they get in year one? 🐻\n#NRL #PerthBears #NRL2027 #RugbyLeague LeagueInsideR"},{"code":"Dg9NUAukoxb","at":"2026-12-15 15:49","kind":"post","caption":"What does a Grade 1 actually cost? 🤔\nEvery NRL charge is graded, and the penalty climbs with the grade and the player’s record. A first Grade 1 careless high tackle is a $1,500 fine, but a reckless Grade 3 high tackle can mean an 8-match ban. 🚫\nSwipe for the full judiciary scale: every offence, every grade, and what an early guilty plea saves 👉\nSave this one for Round 1 📌\n#NRL #NRLJudiciary #RugbyLeague #LeagueInsiderAU #NRL2027"},{"code":"Dg62BIsmd0q","at":"2026-12-14 17:47","kind":"post","caption":"Errors plus penalties conceded, per game. The Cowboys gave away 17.6 a game, and the premiers were right behind them on 17.5. Melbourne and the Warriors were the cleanest at 14.8. Swipe for every club. Errors or penalties: which cost your club more?\n\n#NRL #LeagueInsider #NRLStats #RugbyLeague #NRL2027"},{"code":"Dg4DCUziE4k","at":"2026-12-13 15:43","kind":"carousel","caption":"Clutch or chokers? 🫣 62 games in 2026 were decided by 6 points or fewer. The premiers went 5–2 in tight ones, including the one-point grand final. The Sea Eagles went 1–7 and lost all three of their golden point games. Is your club clutch? 👇 #NRL #NRL2026 #RugbyLeague #GoldenPoint #LeagueInsider"},{"code":"Dg1fVkhCHc2","at":"2026-12-12 15:52","kind":"carousel","caption":"Who’s got the hardest start to 2027? 😬 The Raiders face four of last year’s finalists in their first five games, and their opponents finished 5th on average. The Panthers and Warriors aren’t far behind, while the Eels get the softest run of the lot. How’s your club’s start looking? 👇 #NRL #NRL2027 #RugbyLeague #NRLDraw #LeagueInsider"},{"code":"Dgy5oL9kpRh","at":"2026-12-11 15:44","kind":"carousel","caption":"Who owns September? 🏆 Since 2020 the Panthers have won four premierships and played in five grand finals in a row. Only four clubs have lifted the trophy in that time. The Dragons and Wests Tigers haven’t played a single finals game. Is your club in a drought? 👇 #NRL #NRLFinals #RugbyLeague #NRLPremiers #LeagueInsider"},{"code":"Dgwj7KzkimQ","at":"2026-12-10 17:56","kind":"carousel","caption":"What a difference a year makes 📈📉 Every club’s ladder finish, 2025 vs 2026\nThe Knights went from the wooden spoon to a grand final, the biggest climb in the comp. At the other end, all four of 2025’s top-four sides missed the 2026 finals, including the premiers, the Broncos, who dropped to 14th, and the minor premiers, the Raiders, who fell to 11th.\nWho’s your bolter for 2027? 👇\n#NRL #NRL2026 #RugbyLeague #NRLStats #LeagueInsider"},{"code":"DgtvghliHDA","at":"2026-12-09 15:40","kind":"carousel","caption":"When does your club come alive? ⏱️ Every NRL try from 2026, broken down by the minute 🏉\nThe last 10 minutes were the busiest of the game. The Dolphins owned the final stretch with 26 late tries, while the Knights were the fastest starters with 22 in the opening 10. And watch out after half-time: it’s the quietest 10 minutes in footy.\nFast starter or strong finisher? 👇\n#NRL #NRL2026 #RugbyLeague #NRLStats #LeagueInsider"},{"code":"Dgran7qmZQE","at":"2026-12-08 17:59","kind":"carousel","caption":"Fortress or road warriors? Every club’s home and away record from 2026 🏟️\nThe Rabbitohs turned Accor into a fortress, winning 9 of 11 at home and just 5 of 12 away. Up north it was the opposite: the Broncos won only 2 of 12 at Suncorp in front of the comp’s biggest crowds (41,161 a game), but went 6–5 on the road. The Dolphins were the best travellers at 8–3 away.\nWhere’s your club’s fortress? 👇\n#NRL #NRL2026 #RugbyLeague #NRLStats #LeagueInsider"},{"code":"DgpEx-GEsL8","at":"2026-12-07 20:09","kind":"carousel","caption":"Oldest & most capped at every NRL club for 2027 🏉\nAt 12 clubs, the veteran is also the games record-holder. Ben Hunt tops the lot with 373 NRL games, and Tyson Frizell isn’t far behind on 306.\nAt the other 6 clubs, two different blokes hold the titles. Cody Walker is the oldest player in the comp at 36, while Jack Wighton leads the Rabbitohs on 297 games.\nWho’s your club’s legend? 👇\n#NRL #NRL2027 #RugbyLeague #NRLStats #LeagueInsider"},{"code":"Dgod35DPHQ2","at":"2026-12-07 14:30","kind":"post","caption":"INJURY BLOW 🚨\n\nStorm recruit Bronson Xerri has torn his ACL in the preseason and is set to miss most of the 2027 season.\n\nThe 81-game centre joined Melbourne from the Bulldogs on a deal to 2029, but his first season in purple is now on hold before it has started. 💜\n\nWho steps up in the Storm centres? 👇\n\n#NRL #MelbourneStorm #BronsonXerri #NRL2027 #LeagueInsiderAU"},{"code":"DgjDFKviL_B","at":"2026-12-05 11:59","kind":"carousel","caption":"The last ladder 🐻\n1999 was the North Sydney Bears’ final season in the top grade, after 92 years in the comp since 1908.\nThey finished 14th with 8 wins and 16 losses. That’s the last line the Bears ever wrote on a ladder.\nCronulla were minor premiers, and Melbourne won their first premiership in only their second season.\nThey went out swinging too. In their last home game at North Sydney Oval, the Bears beat the eventual premiers 24–20. A week later they won in Townsville to sign off.\nIn 2000 they merged with Manly as the Northern Eagles. Now, 28 years later, the Bears are back as Perth in 2027 ❤️🖤\nWere you at North Sydney Oval for their last season? 👇\n#NRL #NorthSydneyBears #PerthBears #RugbyLeague #LeagueInsiderAU\n\nEvery game of the Bears’ final season 🐻\nIt started with 3 straight wins and finished with 2 more. In between was a rough winter, including 8 straight losses from Round 17 to Round 24.\n🔥 Biggest win: 64–12 against Balmain at North Sydney Oval 💔 Heaviest loss: 4–44 against Parramatta 🏉 Top tryscorer: Michael Buettner, 15 🏆 Last home game: 24–20 against the eventual premiers, Melbourne 🐻 Last ever game: 28–18 against the Cowboys in Townsville\nThe Bears finished on 8 wins and 16 losses, with Jason Taylor as captain. They won their final game ❤️🖤\nWhich game do you remember? 👇\n#NRL #NorthSydneyBears #PerthBears #RugbyLeague #LeagueInsiderAU"},{"code":"DghZpi8P5j8","at":"2026-12-04 20:43","kind":"post","caption":"2026 rewrote the record book 📖🏉\n\n👑 Alex Johnston passes Ken Irvine’s 53-year-old mark and becomes the greatest tryscorer the game has seen, with 213 and counting\n⚡ Tom Jenkins scores 12 tries in the first five rounds, then doubles in seven straight games\n💥 Roosters 82, Cowboys 12: the most points by a team since 1935\n📈 The highest-scoring season in premiership history, with 10,167 points\n🏟️ Anzac Round becomes the biggest round of crowds ever, in a season of 4M+ fans\n📺 The most-watched Origin series of all time\n\nAnd DCE signs off with a premiership, 15 years after his first 🏆\n\nWhich record impressed you most? 👇\n\n#NRL #RugbyLeague #NRLRecords #AlexJohnston #LeagueInsiderAU"},{"code":"DgedVyJvLiA","at":"2026-12-03 17:13","kind":"post","caption":"Plan your footy around the byes 📅\n\nEvery club gets 3 byes in 2027, all between Rounds 9 and 23 👇\n\n🟨 The Origin rounds (12, 15 & 18) are the big ones:\n• Rd 12 → 8 clubs off before Origin I (Wed 26 May)\n• Rd 15 → 6 clubs off before Origin II at Eden Park (Wed 16 June)\n• Rd 18 → 8 clubs off before Origin III (Wed 7 July)\n\n⚡ Broncos & Souths are off first, in Round 9\n⏳ Dolphins & Knights wait until Round 23\n🎯 Storm & Titans have their byes in all 3 Origin rounds\n\nWhich club’s bye run looks the best to you? Tell us below 👇\n\n#NRL #NRL2027 #StateOfOrigin #RugbyLeague #LeagueInsiderAU"},{"code":"DgYzT0tNvDJ","at":"2026-12-01 12:30","kind":"post","caption":"Two players will start 2027 on the sidelines 🚫\n🔵🟡 Spencer Leniu (Eels): 2 games. He misses Round 1 against the Titans in Las Vegas and Round 2 against the Bulldogs.\n🟤 Brandon Wakeham (Sea Eagles): 1 game. His striking ban came in Fiji’s last World Cup game, and Fiji missed the semis, so the ban carries over. He’s set to miss Round 1 against the Bears in Perth.\n✅ Michael Gabrael served his 2 games in the Sharks’ finals run, so he’s clear for Round 1.\nWhich absence hurts more? 👇\n#NRL #NRL2027 #ParramattaEels #ManlySeaEagles #LeagueInsiderAU"},{"code":"DgQ59TwyIQM","at":"2026-11-29 07:47","kind":"post","caption":"Who’s got the toughest road in 2027? 🛣️🏉\nEvery club plays seven teams twice. We counted how many of those double-ups are against last year’s top 4 and top 8.\n🔴 Broncos: 4 of last year’s top 4 twice (Panthers, Warriors, Dolphins, Roosters)\n🟣 Storm: 3 top-4 sides, 5 of the top 8\n🟡 Eels: 3 top-4 sides, 4 of the top 8\nAt the other end, the Raiders don’t face a single top-4 side twice 👀\nIs your club’s draw a gift or a nightmare? Drop it below 👇"},{"code":"DgMSuihCA_j","at":"2026-11-26 15:53","kind":"carousel","caption":"💸 Who paid the most at the judiciary in 2026?\nThe Sharks topped the fines list at $36,400, with the Bulldogs just $1,000 behind. Moeaki Fotuaika was the league’s most-fined player at $11,600 🧾\nSwipe for the full club-by-club breakdown ➡️\nDoes your club’s total surprise you? 👇\n#NRL #NRLJudiciary #RugbyLeague #NRL2027 #LeagueInsiderAU"},{"code":"DgLyYqGI9uM","at":"2026-11-26 11:11","kind":"post","caption":"Welcome to League Insider AU 🏉\nNRL news, stats and round previews: team lists, injuries, signings and everything in between. Every club, every round.\nFollow along for the 2027 season 👊\n#NRL #NRL2027 #RugbyLeague #LeagueInsiderAU"}],"blobs":{"broncos-defence-1.jpg":"fdf016cd9a10954373e9b8a70acab90c","broncos-defence-2.jpg":"fdf7a7b651d96ee5ce95a26d3dbe7cb8","broncos-defence-3.jpg":"6966437fdb68e9c2da80f4bd4b73ebc4","coaches-1.jpg":"1bd017a428af3e92a9eb846ffee318df","coaches-2.jpg":"2cbe9c65841ad5670ba132141391250a","dh-clubs-1.jpg":"e7eac06e7077824275313f283d1b87ae","dh-clubs-2.jpg":"f4872e8138cd383926ebb9c33f200fae","dh-clubs-3.jpg":"4afbe585cd746e5928a79d1af83e66c1","dh-clubs-4.jpg":"e1b81d4d98e58776b449d2c150271196","dh-clubs-5.jpg":"89b0641e7245bb9caada856b7696c3a3","dh-rounds-1.jpg":"1ca44723be4ab028c3ba85b49e8203f1","dh-rounds-2.jpg":"13ff525d904d47411a381787a3783fc7","dh-rounds-3.jpg":"1ddd8fcf096f38fe2d9ad49d5643c62c","dh-rounds-4.jpg":"f2667b3d66e08d3236167b3cdb3b645b","dh-rounds-5.jpg":"8ddc644240fedf263d1ce41f63d39c6c","dh-rounds-6.jpg":"1d78e7fa5a36dd2a01942bb11532eda9","dh-rounds-7.jpg":"ec34eeee0bcf0257e5d499f269f057fe","dh-teams-1.jpg":"f4f8a50964c3f598be63cba3a42183f3","dh-teams-10.jpg":"966550e0df5130bb9a05ac5a74cebbf4","dh-teams-11.jpg":"66123c9743b03a0eead5b2143d3601fa","dh-teams-12.jpg":"90da5d278c515c389da97ecc6959520e","dh-teams-13.jpg":"57c9e923537d7ae02d6ca0cb60785788","dh-teams-14.jpg":"aa268160d8fd735ec7fc839b0363690a","dh-teams-2.jpg":"1bcab7975df5917e4748ff2735622a29","dh-teams-3.jpg":"dcdcefa1f32d506acbad01931f112878","dh-teams-4.jpg":"014881fa6de5a2cae5bff0fb3b9a936d","dh-teams-5.jpg":"c08bca61ff5cbc364433c7abc703e8be","dh-teams-6.jpg":"c68631c9ada8af6de86495e0d5020d45","dh-teams-7.jpg":"3f3bf959a31ee49973b2f8373ed9d585","dh-teams-8.jpg":"6b3cdc2fccd2c28bc5d68204ab0c5bf2","dh-teams-9.jpg":"770b065ae13e6397851b5a633d414628","dolphins-exodus-1.jpg":"0a684479f44c0840d59fcb9fd52ad621","dragons-spine-1.jpg":"d04e074c84c414bbb9ec2ee17eaf0dec","gilbert-1.jpg":"5769b79eafa000d7095a2906f493b59d","gilbert-2.jpg":"5cafbb012c010f160a1a62fb8def7a9b","gilbert-3.jpg":"f19d9ccec7b953d85cd39725f25c0ccd","knights-records-1.jpg":"8c2f179773597412998c8256db345b03","knights-records-2.jpg":"114d2a30d0b3bbde18454b53154fd0b1","milestones-1.jpg":"a9c507d5375c2984480d9e79df51e8b5","milestones-2.jpg":"90077b6e1b6fb4e232836caeeb53941a","milestones-3.jpg":"04644e22516a5533bb9d8a370d847c9c","milestones-4.jpg":"5f992b562c60dca9466532251ff4d332","milestones-5.jpg":"fae97c77bd98695aec2830ceab1b9df2","nrl-records-1.jpg":"4476908e25aa890d22cf2f640375165c","nrl-records-2.jpg":"2f4e14f0e9628ee731275e1c1e96f2e8","nrl-records-3.jpg":"02c5c1b3655bba8c614a5672591a7e24","promo.jpg":"989e72f65f1cb952a20892dd5d531ebe","promo.mp4":"7e499c83ee82def84216cce1006e0da5","titans-spine-1.jpg":"8ccec23ef53ff9453a295506766b3e21","venues-post-1.jpg":"1fe50379802f63949b8eba93c8195b78","venues-reel.jpg":"94a34f8290d356a5e37a37f05137e28b","venues-reel.mp4":"a38aa5a4180f03071e12adf3177a84b1"},"real":true};
  var art = !/(^|\.)\w*insider\.au$/i.test(location.hostname) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var url = function (n) { return art && D.blobs && D.blobs[n] ? '/_blob/' + D.blobs[n] : "/ig/" + n; };
  var start = function () {
    var menu = document.querySelector("#more-menu");
    if (!menu || document.getElementById('igp-feed')) return;
    var h = document.createElement('h3');
    h.className = "nrl-mhead"; h.id = 'igp-head'; h.textContent = 'Instagram posts';
    var box = document.createElement('div'); box.id = 'igp-feed';
    menu.appendChild(h); menu.appendChild(box);
    window.insIG(box, { posts: D.posts, url: url, handle: D.handle, embed: D.real ? !art : undefined });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

})();
