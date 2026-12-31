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
.igp-acts{display:flex;gap:8px;margin-top:auto;padding-top:4px}\
.igp-acts button{font:inherit;font-size:12.5px;font-weight:700;padding:7px 12px;border-radius:9px;border:1px solid rgba(255,255,255,.16);background:transparent;color:#F4F6F8;cursor:pointer}\
.igp-acts .igp-copy{background:#F5B800;border-color:#F5B800;color:#0A1A2F}\
.igp-more{align-self:center;font:inherit;font-size:13.5px;font-weight:700;padding:10px 18px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:#0F2238;color:#F4F6F8;cursor:pointer}\
@media(max-width:600px){.igp-grid{grid-template-columns:1fr}}';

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

  function card(p, url) {
    var el = document.createElement('article');
    el.className = 'igp-card';
    var n = p.slides ? p.slides.length : 1;
    var tag = KIND[p.kind] + (p.kind === 'carousel' ? ' · ' + n : '');
    var media;
    if (p.video) {
      media = '<video controls playsinline preload="none" poster="' + esc(url(p.poster)) + '" src="' + esc(url(p.video)) + '" aria-label="' + esc(p.title) + '"></video>';
    } else {
      media = '<div class="igp-track">' + p.slides.map(function (s, i) {
        return '<img loading="lazy" decoding="async" src="' + esc(url(s)) + '" alt="' + esc(p.title + (n > 1 ? ', slide ' + (i + 1) + ' of ' + n : '')) + '">';
      }).join('') + '</div>';
      if (n > 1) {
        media += '<button type="button" class="igp-nav igp-prev" aria-label="Previous slide" disabled>‹</button>' +
          '<button type="button" class="igp-nav igp-next" aria-label="Next slide">›</button>' +
          '<span class="igp-count">1/' + n + '</span>' +
          '<span class="igp-dots" aria-hidden="true">' + p.slides.map(function (_, i) { return '<i' + (i ? '' : ' class="on"') + '></i>'; }).join('') + '</span>';
      }
    }
    el.innerHTML = '<div class="igp-media">' + media + '</div>' +
      '<div class="igp-body">' +
      '<div class="igp-meta"><span class="igp-tag">' + tag + '</span><span class="igp-date">Made ' + fmtDate(p.at) + '</span></div>' +
      '<h4 class="igp-title">' + esc(p.title) + '</h4>' +
      '<p class="igp-cap clamp">' + capHTML(p.caption) + '</p>' +
      '<div class="igp-acts"><button type="button" class="igp-copy">Copy caption</button><button type="button" class="igp-full" hidden>Show all</button></div>' +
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
      '<div class="igp-grid"></div><button type="button" class="igp-more" hidden>Show more posts</button>';
    var grid = el.querySelector('.igp-grid'), more = el.querySelector('.igp-more');
    var list = function () { return posts.filter(function (p) { return filter === 'all' || p.kind === filter; }); };
    var draw = function () {
      var l = list(), upto = Math.min(l.length, shown + STEP);
      for (var i = shown; i < upto; i++) grid.appendChild(card(l[i], url));
      shown = upto;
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
  var D = {"handle":"leagueinsider.au","posts":[{"id":"roosters-team","title":"Roosters: pick your team","kind":"reel","at":"2026-12-30 22:27","video":"roosters-team.mp4","poster":"roosters-team.jpg","tall":false,"caption":"Picked my Roosters 1–19 for 2027 🐓 Build your own team from any club's squad on leagueinsider.au and share it.\n\n#NRL #Roosters #EastsToWin #NRL2027 #RugbyLeague"},{"id":"venues-post","title":"2027 NRL venues","kind":"post","at":"2026-12-30 10:40","slides":["venues-post-1.jpg"],"tall":false,"caption":"The 2027 NRL grounds, all on one page. Which one's your favourite place to watch footy?\n\n#NRL #NRL2027 #NRLVenues #RugbyLeague #LeagueInsider"},{"id":"venues-reel","title":"2027 venues reel","kind":"reel","at":"2026-12-30 07:00","video":"venues-reel.mp4","poster":"venues-reel.jpg","tall":false,"caption":"Every ground for 2027 🏟️ Who plays where, 2026 crowds and home records, in one reel. Find the full venue guide on leagueinsider.au.\n\n#NRL #NRL2027 #NRLVenues #RugbyLeague #LeagueInsider"},{"id":"signings-29","title":"Signings wrap, 29 December","kind":"post","at":"2026-12-29 20:00","slides":["signings-29-1.jpg"],"tall":false,"caption":"Tuesday's moves 📝 Kurt Donoghoe re-signs with the Dolphins for four years, and Mohamed Alameddine is reported to be joining the Bulldogs from the Eels for 2027.\n\n#NRL #NRLSignings #NRL2027 #RugbyLeague #LeagueInsider"},{"id":"nrl-records","title":"NRL single-game records","kind":"carousel","at":"2026-12-27 22:30","slides":["nrl-records-1.jpg","nrl-records-2.jpg","nrl-records-3.jpg"],"tall":false,"caption":"One-game wonders. Josh Addo-Carr's six tries against the Rabbitohs in 2021 is still the only six-try game of the NRL era, and Sam Walker matched the 36-point record in 2026.\n\nSwipe for the top 10 for tries and points 👉\n\n#NRL #NRLRecords #RugbyLeague #FootyStats #LeagueInsider"},{"id":"knights-records","title":"Knights single-game records","kind":"carousel","at":"2026-12-27 22:20","slides":["knights-records-1.jpg","knights-records-2.jpg"],"tall":false,"caption":"Knights single-game records 💙❤️ Edrick Lee and Greg Marzhew share the club's NRL-era record of five tries, and Andrew Johns's 34 points against the Raiders in 2001 still stands.\n\n#NRL #Knights #NewcastleKnights #AndrewJohns #RugbyLeague"},{"id":"milestones","title":"2027 milestone watch","kind":"carousel","at":"2026-12-27 21:50","slides":["milestones-1.jpg","milestones-2.jpg","milestones-3.jpg","milestones-4.jpg","milestones-5.jpg"],"tall":false,"caption":"Milestone watch for 2027 🎯 James Tedesco and Jack Wighton are both three games from 300. Every NRL player within 15 games of 50, 100, 150, 200, 250 or 300.\n\nSwipe to find your club's players 👉\n\n#NRL #NRL2027 #NRLMilestones #RugbyLeague #LeagueInsider"},{"id":"broncos-defence","title":"Broncos title defence","kind":"carousel","at":"2026-12-27 20:12","slides":["broncos-defence-1.jpg","broncos-defence-2.jpg","broncos-defence-3.jpg"],"tall":false,"caption":"The worst title defence of the NRL era. The Broncos finished 14th in 2026, a year after winning the comp: 8 wins, 16 losses and a points difference of −206.\n\nSwipe for all 28 defences and what went wrong 👉\n\n#NRL #Broncos #NRL2026 #RugbyLeague #LeagueInsider"},{"id":"dolphins-exodus","title":"Dolphins exodus","kind":"post","at":"2026-12-25 22:10","slides":["dolphins-exodus-1.jpg"],"tall":false,"caption":"Who's leaving Redcliffe? Five of the Dolphins' 2026 regulars are gone: Tom Gilbert and Kodi Nikorima before 2027, and three more after it.\n\nCan the Dolphins cover the losses?\n\n#NRL #Dolphins #NRLSignings #NRL2027 #RugbyLeague"},{"id":"signings-25","title":"Signings wrap, 25 December","kind":"post","at":"2026-12-25 20:00","slides":["signings-25-1.jpg"],"tall":false,"caption":"Christmas Day moves 🎄 Herbie Farnworth is reported to be joining the Roosters from 2028. The length of the deal hasn't been announced.\n\n#NRL #NRLSignings #Roosters #Dolphins #RugbyLeague"},{"id":"dh-teams","title":"Double headers: every NSW Cup club","kind":"carousel","at":"2026-12-24 15:40","slides":["dh-teams-1.jpg","dh-teams-2.jpg","dh-teams-3.jpg","dh-teams-4.jpg","dh-teams-5.jpg","dh-teams-6.jpg","dh-teams-7.jpg","dh-teams-8.jpg","dh-teams-9.jpg","dh-teams-10.jpg","dh-teams-11.jpg","dh-teams-12.jpg","dh-teams-13.jpg","dh-teams-14.jpg"],"tall":false,"caption":"Every NSW Cup club's 2027 double headers, with grounds and kick-off times for both games. Save the one for your team 📌\n\n#NRL #NSWCup #NRL2027 #RugbyLeague #LeagueInsider"},{"id":"dh-clubs","title":"NSW Cup and NRL double headers by club","kind":"carousel","at":"2026-12-24 15:38","slides":["dh-clubs-1.jpg","dh-clubs-2.jpg","dh-clubs-3.jpg","dh-clubs-4.jpg","dh-clubs-5.jpg"],"tall":false,"caption":"Which club gets the most double headers in 2027? The Sea Eagles, with 12, ahead of the Warriors on 11 and the Panthers on 10. Every NSW Cup club plays at least three.\n\nSwipe to find your team 👉\n\n#NRL #NSWCup #NRL2027 #RugbyLeague #LeagueInsider"},{"id":"dh-rounds","title":"Double headers round by round","kind":"carousel","at":"2026-12-23 20:50","slides":["dh-rounds-1.jpg","dh-rounds-2.jpg","dh-rounds-3.jpg","dh-rounds-4.jpg","dh-rounds-5.jpg","dh-rounds-6.jpg","dh-rounds-7.jpg"],"tall":false,"caption":"54 NSW Cup and NRL double headers in 2027: same ground, same day. The Warriors host the most, and 36 of them have the Cup game on first.\n\nSwipe for every date, round by round 👉\n\n#NRL #NSWCup #NRL2027 #RugbyLeague #LeagueInsider"},{"id":"signings-23","title":"Signings wrap, 23 December","kind":"post","at":"2026-12-23 20:10","slides":["signings-23-1.jpg"],"tall":false,"caption":"Wednesday's moves 📝 Tom Gilbert's three-year Cowboys deal is now signed, Liam Ison extends with the Sharks to the end of 2029, and Richard Whalebone is reported to be joining the Roosters from the Sharks pathways.\n\n#NRL #NRLSignings #NRL2027 #RugbyLeague #LeagueInsider"},{"id":"dragons-spine","title":"Dragons 2027 spine","kind":"post","at":"2026-12-23 15:25","slides":["dragons-spine-1.jpg"],"tall":false,"caption":"Red V reloaded ❤️🤍 Four new signings for four new spine spots. The Dragons start 2027 with a rebuilt 1, 6, 7 and 9, led by Scott Drinkwater at fullback and Kodi Nikorima at five-eighth.\n\nUpgrade or gamble?\n\n#NRL #Dragons #StGeorgeIllawarra #NRL2027 #RugbyLeague"},{"id":"signings-22","title":"Signings wrap, 22 December","kind":"post","at":"2026-12-22 20:00","slides":["signings-22-1.jpg"],"tall":false,"caption":"Tuesday's moves 📝 The Dolphins confirm Tom Gilbert's early release from the final two years of his deal. His Cowboys contract to the end of 2029 is reported but not yet confirmed.\n\n#NRL #NRLSignings #Dolphins #Cowboys #RugbyLeague"},{"id":"titans-spine","title":"Titans 2028 spine","kind":"post","at":"2026-12-22 15:10","slides":["titans-spine-1.jpg"],"tall":false,"caption":"Harry Grant joins a Titans spine that's already locked in long term. Keano Kini, Jayden Campbell, Zane Harrison and Grant are all signed to at least 2029.\n\nIs this the spine that finally gets the Titans winning?\n\n#NRL #Titans #GoldCoastTitans #HarryGrant #RugbyLeague"},{"id":"gilbert","title":"The Gilbert saga","kind":"carousel","at":"2026-12-21 20:40","slides":["gilbert-1.jpg","gilbert-2.jpg","gilbert-3.jpg"],"tall":false,"caption":"Two years left on his deal, a week away from training and one release fee later, Tom Gilbert is a Cowboy again. The Dolphins co-captain heads home to Townsville on a three-year deal.\n\nSwipe for how it unfolded, and who wins and loses from it.\n\n#NRL #Cowboys #Dolphins #NRLSignings #RugbyLeague"},{"id":"signings-21","title":"Signings wrap, 21 December","kind":"post","at":"2026-12-21 20:00","slides":["signings-21-1.jpg"],"tall":false,"caption":"Monday's moves 📝 Harry Grant signs with the Titans from 2028, James Tedesco re-signs with the Roosters to the end of 2028, and Tom Gilbert is reported to be heading from the Dolphins to the Cowboys.\n\n#NRL #NRLSignings #NRL2027 #RugbyLeague #LeagueInsider"},{"id":"promo","title":"LeagueInsider.au promo","kind":"reel","at":"2026-12-21 11:40","video":"promo.mp4","poster":"promo.jpg","tall":true,"caption":"Your new home for NRL stats, previews and team news. Ladders, draws, squads, signings and head to heads, all in one place.\n\nleagueinsider.au, link in bio.\n\n#NRL #RugbyLeague #NRL2027 #LeagueInsider #FootyStats"},{"id":"coaches","title":"NRL coaches contracts","kind":"carousel","at":"2026-12-20 21:30","slides":["coaches-1.jpg","coaches-2.jpg"],"tall":false,"caption":"Who's locked in? Every NRL head coach, how long his deal runs and how long he's been at his club. Andrew Webster has the longest contract in the comp, to 2032. Craig Bellamy starts his 25th and final season at the Storm, one of four coaches whose deals end after 2027.\n\nSwipe for every club 👉\n\n#NRL #NRL2027 #NRLCoaches #RugbyLeague #LeagueInsider"}],"blobs":{"broncos-defence-1.jpg":"fdf016cd9a10954373e9b8a70acab90c","broncos-defence-2.jpg":"fdf7a7b651d96ee5ce95a26d3dbe7cb8","broncos-defence-3.jpg":"6966437fdb68e9c2da80f4bd4b73ebc4","coaches-1.jpg":"1bd017a428af3e92a9eb846ffee318df","coaches-2.jpg":"2cbe9c65841ad5670ba132141391250a","dh-clubs-1.jpg":"e7eac06e7077824275313f283d1b87ae","dh-clubs-2.jpg":"f4872e8138cd383926ebb9c33f200fae","dh-clubs-3.jpg":"4afbe585cd746e5928a79d1af83e66c1","dh-clubs-4.jpg":"e1b81d4d98e58776b449d2c150271196","dh-clubs-5.jpg":"89b0641e7245bb9caada856b7696c3a3","dh-rounds-1.jpg":"1ca44723be4ab028c3ba85b49e8203f1","dh-rounds-2.jpg":"13ff525d904d47411a381787a3783fc7","dh-rounds-3.jpg":"1ddd8fcf096f38fe2d9ad49d5643c62c","dh-rounds-4.jpg":"f2667b3d66e08d3236167b3cdb3b645b","dh-rounds-5.jpg":"8ddc644240fedf263d1ce41f63d39c6c","dh-rounds-6.jpg":"1d78e7fa5a36dd2a01942bb11532eda9","dh-rounds-7.jpg":"ec34eeee0bcf0257e5d499f269f057fe","dh-teams-1.jpg":"f4f8a50964c3f598be63cba3a42183f3","dh-teams-10.jpg":"966550e0df5130bb9a05ac5a74cebbf4","dh-teams-11.jpg":"66123c9743b03a0eead5b2143d3601fa","dh-teams-12.jpg":"90da5d278c515c389da97ecc6959520e","dh-teams-13.jpg":"57c9e923537d7ae02d6ca0cb60785788","dh-teams-14.jpg":"aa268160d8fd735ec7fc839b0363690a","dh-teams-2.jpg":"1bcab7975df5917e4748ff2735622a29","dh-teams-3.jpg":"dcdcefa1f32d506acbad01931f112878","dh-teams-4.jpg":"014881fa6de5a2cae5bff0fb3b9a936d","dh-teams-5.jpg":"c08bca61ff5cbc364433c7abc703e8be","dh-teams-6.jpg":"c68631c9ada8af6de86495e0d5020d45","dh-teams-7.jpg":"3f3bf959a31ee49973b2f8373ed9d585","dh-teams-8.jpg":"6b3cdc2fccd2c28bc5d68204ab0c5bf2","dh-teams-9.jpg":"770b065ae13e6397851b5a633d414628","dolphins-exodus-1.jpg":"0a684479f44c0840d59fcb9fd52ad621","dragons-spine-1.jpg":"d04e074c84c414bbb9ec2ee17eaf0dec","gilbert-1.jpg":"5769b79eafa000d7095a2906f493b59d","gilbert-2.jpg":"5cafbb012c010f160a1a62fb8def7a9b","gilbert-3.jpg":"f19d9ccec7b953d85cd39725f25c0ccd","knights-records-1.jpg":"8c2f179773597412998c8256db345b03","knights-records-2.jpg":"114d2a30d0b3bbde18454b53154fd0b1","milestones-1.jpg":"a9c507d5375c2984480d9e79df51e8b5","milestones-2.jpg":"90077b6e1b6fb4e232836caeeb53941a","milestones-3.jpg":"04644e22516a5533bb9d8a370d847c9c","milestones-4.jpg":"5f992b562c60dca9466532251ff4d332","milestones-5.jpg":"fae97c77bd98695aec2830ceab1b9df2","nrl-records-1.jpg":"4476908e25aa890d22cf2f640375165c","nrl-records-2.jpg":"2f4e14f0e9628ee731275e1c1e96f2e8","nrl-records-3.jpg":"02c5c1b3655bba8c614a5672591a7e24","promo.jpg":"989e72f65f1cb952a20892dd5d531ebe","promo.mp4":"7e499c83ee82def84216cce1006e0da5","roosters-team.jpg":"1f6adfb731226ad21c9d7341bd5c92db","roosters-team.mp4":"3f7daf4e655e3f961efd367699e474be","signings-21-1.jpg":"77bde67b0ccd461bac78a8c53d10043b","signings-22-1.jpg":"6862b9820ec5fa4c8367d426b234e658","signings-23-1.jpg":"ca4a5b183010118767a2a60e95ef19db","signings-25-1.jpg":"28349237d293bebd702425809db6c7a6","signings-29-1.jpg":"f47b3a9c428ee4e56a8a0b0cad603ecb","titans-spine-1.jpg":"8ccec23ef53ff9453a295506766b3e21","venues-post-1.jpg":"1fe50379802f63949b8eba93c8195b78","venues-reel.jpg":"94a34f8290d356a5e37a37f05137e28b","venues-reel.mp4":"a38aa5a4180f03071e12adf3177a84b1"}};
  var art = !/(^|\.)\w*insider\.au$/i.test(location.hostname) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var url = function (n) { return art && D.blobs && D.blobs[n] ? '/_blob/' + D.blobs[n] : "/ig/" + n; };
  var start = function () {
    var menu = document.querySelector("#more-menu");
    if (!menu || document.getElementById('igp-feed')) return;
    var h = document.createElement('h3');
    h.className = "nrl-mhead"; h.id = 'igp-head'; h.textContent = 'Instagram posts';
    var box = document.createElement('div'); box.id = 'igp-feed';
    menu.appendChild(h); menu.appendChild(box);
    window.insIG(box, { posts: D.posts, url: url, handle: D.handle });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

})();
