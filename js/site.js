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

  // 1. Night shift: the light switch in the top bar.
  var sw = document.querySelector('.switch');
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  function savedTheme() { try { return localStorage.getItem('theme'); } catch (e) { return null; } }
  function setTheme(t, save) {
    doc.setAttribute('data-theme', t);
    if (sw) sw.setAttribute('aria-pressed', String(t === 'dark'));
    if (themeMeta) themeMeta.setAttribute('content', t === 'dark' ? '#161a20' : '#efe6d4');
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

  // 2. Odometer: turn "27.2M" into rolling digit wheels. The text stays for screen readers.
  $$('[data-odo]').forEach(function (el) {
    var text = el.textContent.trim();
    var digits = text.replace(/\D/g, '').length;
    var seen = 0;
    var sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = text;
    var wheels = document.createElement('span');
    wheels.className = 'odo-wheels';
    wheels.setAttribute('aria-hidden', 'true');
    text.split('').forEach(function (ch) {
      if (/\d/.test(ch)) {
        seen += 1;
        var last = seen === digits;
        var wheel = document.createElement('span');
        wheel.className = 'wheel' + (last ? ' last' : '');
        var strip = document.createElement('span');
        strip.className = 'strip';
        var html = '';
        for (var i = 0; i < 30; i++) html += '<span>' + (i % 10) + '</span>';
        strip.innerHTML = html;
        // the last wheel turns one extra lap, like a real odometer
        strip.setAttribute('data-to', String((last ? 20 : 10) + Number(ch)));
        wheel.appendChild(strip);
        wheels.appendChild(wheel);
      } else {
        var sym = document.createElement('span');
        sym.className = 'odo-sym';
        sym.textContent = ch;
        wheels.appendChild(sym);
      }
    });
    el.textContent = '';
    el.appendChild(sr);
    el.appendChild(wheels);
  });
  function spin(root) {
    $$('.odo-num', root).forEach(function (num) {
      $$('.strip', num).forEach(function (s, i) {
        s.style.transitionDelay = (i * 0.09) + 's';
        s.style.setProperty('--to', s.getAttribute('data-to'));
      });
    });
  }

  // 3. Things that land when they scroll into view: stamps, handwriting, odometer.
  function reveal(el) {
    el.classList.add('in');
    if (el.classList.contains('odo')) spin(el);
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

  // 4. Bays: filter the job cards.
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
      var name = b.firstChild.textContent.trim();
      var msg = want === 'all' ? 'All ' + n + ' jobs are on the board.' : n + (n === 1 ? ' job' : ' jobs') + ' in ' + name + '.';
      if (status) status.textContent = msg;
    });
  });

  // 5. Copy buttons (the winget command).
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

  // 6. Email: put together here so simple scrapers don't find the address in the HTML.
  var mail = document.querySelector('.mail');
  if (mail) {
    var addr = mail.getAttribute('data-u') + '@' + mail.getAttribute('data-d');
    $$('.mail').forEach(function (a) { a.href = 'mailto:' + addr; });
    $$('.mail-text').forEach(function (s) { s.textContent = addr; });
  }

  // 7. Horn OK Please: two short honks, made with Web Audio (no sound file).
  var ctx = null;
  function beep(t, len) {
    var out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.2, t + 0.015);
    out.gain.setValueAtTime(0.2, t + len - 0.05);
    out.gain.exponentialRampToValueAtTime(0.0001, t + len);
    var bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    bp.Q.value = 0.9;
    [415, 523].forEach(function (f) {
      var o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.connect(bp);
      o.start(t);
      o.stop(t + len + 0.02);
    });
    bp.connect(out);
    out.connect(ctx.destination);
  }
  var horn = document.querySelector('.horn');
  if (horn) {
    horn.addEventListener('click', function () {
      horn.classList.remove('honk');
      void horn.offsetWidth;
      horn.classList.add('honk');
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = ctx || new AC();
        if (ctx.state === 'suspended') ctx.resume();
        var t0 = ctx.currentTime + 0.02;
        beep(t0, 0.18);
        beep(t0 + 0.26, 0.34);
      } catch (e) { /* no sound: the wiggle is enough */ }
    });
  }

  // 8. Top bar gets a shadow once the page moves.
  var bar = document.querySelector('.topbar');
  var onScroll = function () { if (bar) bar.classList.toggle('scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // 9. This year, for the footer.
  $$('.year').forEach(function (y) { y.textContent = String(new Date().getFullYear()); });

  // 10. Hello to anyone who opens the console.
  if (window.console && console.log) {
    console.log('%cNamaskara! Looking under the hood?', 'font: 700 15px sans-serif; color: #c4362b', '\nThe code for my projects is on GitHub: https://github.com/mark-alexander-hub');
  }
})();
