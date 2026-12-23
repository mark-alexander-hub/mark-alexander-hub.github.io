// Mark Alexander · portfolio. Small touches only: the page reads fine without this file.
(function () {
  'use strict';
  var doc = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  // Screen-reader announcements (copy, filters).
  var announcer = document.getElementById('announce');
  function announce(msg) {
    if (!announcer) return;
    announcer.textContent = '';
    setTimeout(function () { announcer.textContent = msg; }, 40);
  }

  // 1. Night mode: the light switch in the top bar.
  var sw = document.querySelector('.switch');
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  function savedTheme() { try { return localStorage.getItem('theme'); } catch (e) { return null; } }
  function setTheme(t, save) {
    doc.setAttribute('data-theme', t);
    if (sw) sw.setAttribute('aria-pressed', String(t === 'dark'));
    if (themeMeta) themeMeta.setAttribute('content', t === 'dark' ? '#161a20' : '#fbf7ee');
    if (save) { try { localStorage.setItem('theme', t); } catch (e) { /* private mode: fine */ } }
  }
  setTheme(doc.getAttribute('data-theme') === 'dark' ? 'dark' : 'light', false);
  if (sw) {
    sw.addEventListener('click', function () {
      setTheme(doc.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', true);
    });
  }
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var follow = function (e) { if (!savedTheme()) setTheme(e.matches ? 'dark' : 'light', false); };
    if (mq.addEventListener) mq.addEventListener('change', follow); else if (mq.addListener) mq.addListener(follow);
  }

  // 2. Things that land when they scroll into view: stamps.
  function reveal(el) {
    el.classList.add('in');
  }
  var targets = $$('[data-reveal]');
  // each stamp lands only once it is fully on screen, so the thud is seen
  var stamps = $$('.stamp[data-thud]');
  if (reduce || !('IntersectionObserver' in window)) {
    targets.forEach(reveal);
    stamps.forEach(reveal);
  } else {
    var watch = function (list, options) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); }
        });
      }, options);
      list.forEach(function (t) { io.observe(t); });
    };
    watch(targets, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    watch(stamps, { rootMargin: '0px 0px -6% 0px', threshold: 0.6 });
  }

  // 3. Filters: show projects by kind.
  var bays = $$('.bay');
  var cards = $$('.board .card');
  var status = document.querySelector('.bay-status');
  bays.forEach(function (b) {
    b.addEventListener('click', function () {
      var want = b.getAttribute('data-bay');
      var n = 0;
      bays.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      cards.forEach(function (c) {
        var show = want === 'all' || c.getAttribute('data-bay').split(' ').indexOf(want) !== -1;
        c.hidden = !show;
        if (show) {
          n += 1;
          if (!reduce) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
        }
      });
      var name = b.firstChild.textContent.trim().replace(/^for\s+/i, '');
      var msg = want === 'all' ? 'All ' + n + ' things I made.' : n + (n === 1 ? ' thing' : ' things') + ' for ' + name + '.';
      if (status) status.textContent = msg;
    });
  });

  // On phones the later projects and the day-job stories fold up (see "phones" in site.css).
  // The headings, stamps and links always show; the button opens the rest.
  $$('.card-short, .entry').forEach(function (box) {
    var title = box.querySelector('h3, h4');
    var foot = box.querySelector('.card-foot') || box;
    var more = document.createElement('button');
    more.type = 'button';
    more.className = 'more';
    more.setAttribute('aria-expanded', 'false');
    more.setAttribute('aria-label', 'More about ' + title.textContent.trim());
    more.innerHTML = '<span class="more-sign" aria-hidden="true"></span>';
    more.addEventListener('click', function () {
      more.setAttribute('aria-expanded', String(box.classList.toggle('open')));
    });
    foot.appendChild(more);
  });
  doc.classList.add('folds');

  // 4. Copy buttons (the winget command).
  $$('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var text = btn.getAttribute('data-copy');
      var done = function (ok) {
        btn.setAttribute('data-msg', ok ? 'Copied!' : 'Select it and copy');
        btn.classList.add('copied');
        announce(ok ? 'Copied: ' + text : 'Could not copy. Select the text and copy it.');
        clearTimeout(btn._t);
        btn._t = setTimeout(function () { btn.classList.remove('copied'); }, 1800);
      };
      var fallback = function () {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        ta.remove();
        done(ok);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
      } else {
        fallback();
      }
    });
  });

  // 5. Email: put together here so simple scrapers don't find the address in the HTML.
  var mail = document.querySelector('.mail');
  if (mail) {
    var addr = mail.getAttribute('data-u') + '@' + mail.getAttribute('data-d');
    $$('.mail').forEach(function (a) { a.href = 'mailto:' + addr; });
    $$('.mail-text').forEach(function (s) { s.textContent = addr; });
  }

  // 6. Top bar gets a shadow once the page moves.
  var bar = document.querySelector('.topbar');
  var onScroll = function () { if (bar) bar.classList.toggle('scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // 7. This year, for the footer.
  $$('.year').forEach(function (y) { y.textContent = String(new Date().getFullYear()); });

  // 8. Hello to anyone who opens the console.
  if (window.console && console.log) {
    console.log('%cNamaskara! Looking under the hood?', 'font: 700 15px sans-serif; color: #c4362b', '\nThe code for my projects is on GitHub: https://github.com/mark-alexander-hub');
  }
})();

// ===================================================================
// Motion and paint layer: a pencil that draws as you scroll, the name
// dropping in, stickers that drift with the pointer, cards that glide in,
// filters that slide, swinging tags, tape strips and sketchbook doodles.
// Decoration only. With reduced motion the static parts stay and nothing moves.
// ===================================================================
(function () {
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  var root = document.documentElement;

  // ---- a pencil draws a line under the top bar as you read down the page
  var bar = document.querySelector('.topbar');
  if (bar) {
    var trip = document.createElement('div');
    trip.className = 'trip';
    trip.setAttribute('aria-hidden', 'true');
    trip.innerHTML = '<span class="trip-fill"></span><svg class="trip-pencil" viewBox="0 0 46 14"><path d="M2 7 L9 3.2 H40 Q44 3.2 44 7 Q44 10.8 40 10.8 H9 Z" fill="#f2b134" stroke="#24211c" stroke-width="1.4" stroke-linejoin="round"/><path d="M9 3.2 L2 7 L9 10.8 Z" fill="#f3d9b1" stroke="#24211c" stroke-width="1.4" stroke-linejoin="round"/><path d="M2 7 L4.6 5.6 V8.4 Z" fill="#1d3b8f"/><path d="M36 3.2 V10.8" stroke="#24211c" stroke-width="1.2"/><path d="M38 3.6 H43 Q44 3.6 44 7 Q44 10.4 43 10.4 H38 Z" fill="#f2a6a0"/><path d="M12 7 H34" stroke="#c98a12" stroke-width="1"/></svg>';
    bar.appendChild(trip);
  }

  // ---- the name, letter by letter (screen readers get the plain text)
  var name = document.querySelector('.name');
  if (name && !reduce) {
    var i = 0;
    (function split(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3 && n.textContent.trim()) {
          var frag = document.createDocumentFragment();
          var sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = n.textContent; frag.appendChild(sr);
          var vis = document.createElement('span'); vis.setAttribute('aria-hidden', 'true');
          n.textContent.split('').forEach(function (c) {
            if (c === ' ') { vis.appendChild(document.createTextNode(' ')); return; }
            var s = document.createElement('span'); s.className = 'ch'; s.style.setProperty('--i', i++); s.textContent = c; vis.appendChild(s);
          });
          frag.appendChild(vis);
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1) split(n);
      });
    })(name);
  }

  // ---- tape strips across the seams between sections
  var tapes = [];
  function tape(after, list, extra) {
    var sec = document.querySelector(after);
    if (!sec) return;
    var t = document.createElement('div');
    t.className = 'tape' + (extra ? ' ' + extra : '');
    t.setAttribute('aria-hidden', 'true');
    var html = '';
    for (var r = 0; r < 4; r++) list.forEach(function (w, k) { html += k % 2 ? '<b>' + w + '</b>' : '<span>' + w + '</span>'; });
    t.innerHTML = '<div class="tape-track">' + html + '</div>';
    sec.parentNode.insertBefore(t, sec.nextSibling);
    tapes.push({ track: t.firstChild, x: 0, dir: extra ? 1 : -1 });
  }
  tape('.projects', ['Made at home', 'Fixed, with a way back', 'Old phones, new jobs', 'Plain words, no account', 'Built in Bangalore', 'Checked, not hoped']);
  tape('.toolbox', ['Backups that restore', '11 pull requests merged', 'Four languages', 'Small, careful tools', 'Say hello'], 'tape-2');

  // ---- sketchbook doodles in the margins (pen lines, not pictures)
  var D = {
    star: '<path d="M50 8 L61 38 L93 39 L68 58 L77 90 L50 71 L23 90 L32 58 L7 39 L39 38 Z"/>',
    spiral: '<path d="M50 50 C 50 44, 58 44, 58 50 C 58 58, 44 60, 42 50 C 40 38, 60 34, 66 48 C 72 64, 52 74, 38 66 C 22 56, 28 30, 48 26 C 70 22, 84 40, 80 60"/>',
    bulb: '<path d="M50 10 C 28 10, 18 30, 28 46 C 34 56, 38 60, 38 70 H62 C 62 60, 66 56, 72 46 C 82 30, 72 10, 50 10 Z M40 78 H60 M42 86 H58 M46 70 V54 L50 48 L54 54 V70"/>',
    squiggle: '<path d="M6 60 C 16 30, 26 30, 30 50 S 46 76, 54 50 S 72 26, 78 48 S 92 64, 96 40"/>',
    heart: '<path d="M50 84 C 20 64, 8 46, 14 30 C 20 16, 40 14, 50 32 C 60 14, 80 16, 86 30 C 92 46, 80 64, 50 84 Z"/>',
    gear: '<path d="M44 8 H56 L58 20 L68 24 L78 16 L86 24 L78 34 L82 44 L94 46 V56 L82 58 L78 68 L86 78 L78 86 L68 78 L58 82 L56 94 H44 L42 82 L32 78 L22 86 L14 78 L22 68 L18 58 L6 56 V44 L18 42 L22 32 L14 24 L22 16 L32 22 L42 18 Z M50 36 A14 14 0 1 0 50.1 36 Z"/>'
  };
  var spots = {
    '.projects': [['star', 'right:2%;top:40px;width:70px', 160], ['squiggle', 'left:-40px;top:420px;width:120px', 0, 1], ['bulb', 'right:-30px;top:900px;width:90px', 0, 1]],
    '.upstream': [['gear', 'right:-50px;top:40px;width:200px', 420], ['spiral', 'right:-70px;bottom:-10px;width:150px', -300, 1]],
    '.work':     [['heart', 'right:1%;top:60px;width:64px', 0], ['star', 'left:-46px;bottom:80px;width:80px', -200, 1]],
    '.toolbox':  [['spiral', 'right:-40px;top:30px;width:180px', 360]],
    '.about':    [['star', 'left:-40px;top:50px;width:120px', 300, 1], ['bulb', 'right:3%;bottom:50px;width:110px', 0]]
  };
  Object.keys(spots).forEach(function (sel) {
    var sec = document.querySelector(sel);
    if (!sec) return;
    spots[sel].forEach(function (s) {
      var d = document.createElement('div');
      d.className = 'doodle' + (s[3] ? ' doodle-hide-sm' : '');
      d.setAttribute('aria-hidden', 'true');
      d.style.cssText = s[1] + ';--turn:' + s[2] + 'deg';
      d.innerHTML = '<svg viewBox="0 0 100 100">' + D[s[0]] + '</svg>';
      sec.insertBefore(d, sec.firstChild);
    });
  });

  // ---- cards, notes and frames glide in
  var glide = $$('.card, .challan, .sticky, .frame, .tool, .postcard');
  if (!reduce && 'IntersectionObserver' in window) {
    glide.forEach(function (el) { el.setAttribute('data-glide', ''); });
    var io = new IntersectionObserver(function (entries) {
      entries.filter(function (e) { return e.isIntersecting; }).forEach(function (e, k) {
        e.target.style.setProperty('--gd', (k * 0.08) + 's');
        e.target.classList.add('glided');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
    glide.forEach(function (el) { io.observe(el); });
  }

  // ---- filters: cards slide to their new places instead of jumping
  var board = document.querySelector('.board');
  var bays = document.querySelector('.bays');
  if (board && bays && !reduce) {
    bays.addEventListener('click', function (e) {
      if (!e.target.closest('.bay')) return;
      var cards = $$('.card', board), before = new Map();
      cards.forEach(function (c) { if (!c.hidden) before.set(c, c.getBoundingClientRect()); });
      requestAnimationFrame(function () {
        cards.forEach(function (c) {
          if (c.hidden) return;
          c.classList.remove('pop');
          var a = before.get(c), b = c.getBoundingClientRect();
          if (a) c.animate([{ transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px)' }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.9,.25,1.08)' });
          else c.animate([{ opacity: 0, transform: 'translateY(30px) scale(.94) rotate(3deg)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.2,.9,.25,1.1)' });
        });
      });
    }, true);
  }

  // ---- night mode spreads out from the light switch
  var sw = document.querySelector('.switch'), passing = false;
  if (sw && document.startViewTransition && !reduce) {
    sw.addEventListener('click', function (e) {
      if (passing) return;
      e.stopImmediatePropagation();
      var r = sw.getBoundingClientRect();
      root.style.setProperty('--sx', (r.left + r.width / 2) + 'px');
      root.style.setProperty('--sy', (r.top + r.height / 2) + 'px');
      document.startViewTransition(function () { passing = true; sw.click(); passing = false; });
    }, true);
  }

  if (reduce) return;

  // ---- one animation loop: scroll smoothing, drifting stickers and titles, tag physics, tapes
  var scrollY = window.scrollY, smooth = scrollY, maxScroll = 1, last = scrollY, vel = 0;
  var px = innerWidth / 2, py = innerHeight / 2, sx = 0, sy = 0, lastPx = px;
  var heads = $$('.section-head h2');
  var stickers = $$('.sticker');
  var tags = $$('.tag').map(function (t) { return { el: t, a: 0, v: 0 }; });
  var magnets = finePointer ? $$('.btn, .bay') : [];

  var drift = 46; // how far section titles slide; never past the page margin on a phone
  function measure() { drift = innerWidth <= 960 ? 16 : 46; maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight); }
  measure();
  addEventListener('resize', measure, { passive: true });
  addEventListener('load', measure);
  addEventListener('scroll', function () { scrollY = window.scrollY; }, { passive: true });
  if (finePointer) addEventListener('pointermove', function (e) { px = e.clientX; py = e.clientY; }, { passive: true });

  magnets.forEach(function (m) {
    m.addEventListener('pointermove', function (e) {
      var r = m.getBoundingClientRect();
      m.style.translate = ((e.clientX - r.left - r.width / 2) * 0.22).toFixed(1) + 'px ' + ((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1) + 'px';
    });
    m.addEventListener('pointerleave', function () { m.style.translate = ''; });
  });

  function frame() {
    smooth += (scrollY - smooth) * 0.14;
    root.style.setProperty('--p', Math.min(1, Math.max(0, smooth / maxScroll)).toFixed(4));

    for (var h = 0; h < heads.length; h++) {
      var r = heads[h].getBoundingClientRect();
      if (r.bottom < -50 || r.top > innerHeight + 50) continue;
      heads[h].style.translate = (((r.top + r.height / 2) / innerHeight - 0.5) * drift).toFixed(1) + 'px 0';
    }

    // stickers float at different depths: they follow the pointer and part as you scroll
    if (stickers.length && smooth < innerHeight * 1.2) {
      sx += ((px / innerWidth - 0.5) - sx) * 0.07; sy += ((py / innerHeight - 0.5) - sy) * 0.07;
      for (var s = 0; s < stickers.length; s++) {
        var depth = 10 + (s % 3) * 9;
        stickers[s].style.translate = (sx * depth).toFixed(1) + 'px ' + (sy * depth - smooth * (0.05 + (s % 3) * 0.06)).toFixed(1) + 'px';
      }
    }

    var dx = px - lastPx; lastPx = px;
    for (var k = 0; k < tags.length; k++) {
      var g = tags[k], tr = g.el.getBoundingClientRect();
      if (tr.bottom < 0 || tr.top > innerHeight) continue;
      if (px > tr.left && px < tr.right && py > tr.top - 30 && py < tr.bottom) g.v += dx * 0.06;
      g.v += -g.a * 0.045; g.v *= 0.94; g.a += g.v;
      if (Math.abs(g.a) > 0.01 || Math.abs(g.v) > 0.01) g.el.style.setProperty('--swing', g.a.toFixed(2) + 'deg');
    }

    vel += (Math.abs(scrollY - last) - vel) * 0.1; last = scrollY;
    for (var t = 0; t < tapes.length; t++) {
      var tp = tapes[t], half = tp.track.scrollWidth / 2;
      tp.x += tp.dir * (0.45 + vel * 0.35);
      if (tp.x < -half) tp.x += half;
      if (tp.x > 0) tp.x -= half;
      tp.track.style.transform = 'translate3d(' + tp.x.toFixed(1) + 'px,0,0)';
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
