// One pencil line that draws itself as you scroll: from the first button, down the margins,
// through the day-job booklet (where it draws the rules) to a ring around "Email me".
// Decoration only: without this file the page is complete, and with reduced motion the
// line is simply there.
(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!window.ResizeObserver || !$('.booklet') || !$('.postcard')) return;
  var NS = 'http://www.w3.org/2000/svg';
  var line = null, cur = 0, side = 0;

  // ---- layout box in page coordinates, ignoring tilts and glide-in movement
  function box(el) {
    var x = 0, y = 0, n = el;
    while (n) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; if (n) { x += n.clientLeft; y += n.clientTop; } }
    return { l: x, t: y, r: x + el.offsetWidth, b: y + el.offsetHeight, w: el.offsetWidth, h: el.offsetHeight };
  }

  // ---- the hand: straight runs with round corners, curls, and a slight wobble
  function Hand(x, y) { this.p = [[x, y]]; this.at = [x, y]; this.todo = [[x, y]]; }
  Hand.prototype.to = function (x, y) { this.todo.push([x, y]); return this; };
  Hand.prototype.flush = function (radius) {
    var c = this.todo, out = this.p, i, k;
    for (i = 1; i < c.length; i++) {
      var a = c[i - 1], b = c[i], n = c[i + 1];
      var d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      if (!n) { out.push(b); break; }
      var e = Math.hypot(n[0] - b[0], n[1] - b[1]) || 1;
      var r = Math.min(radius, d / 2, e / 2);
      var s = [b[0] - (b[0] - a[0]) / d * r, b[1] - (b[1] - a[1]) / d * r];
      var f = [b[0] + (n[0] - b[0]) / e * r, b[1] + (n[1] - b[1]) / e * r];
      for (k = 0; k <= 8; k++) {
        var t = k / 8, u = 1 - t;
        out.push([u * u * s[0] + 2 * u * t * b[0] + t * t * f[0], u * u * s[1] + 2 * u * t * b[1] + t * t * f[1]]);
      }
    }
    this.at = out[out.length - 1];
    this.todo = [this.at];
    return this;
  };
  // a curl on the way: dx,dy is the direction of travel, r its size
  Hand.prototype.curl = function (dx, dy, r, radius) {
    this.flush(radius);
    var x = this.at[0], y = this.at[1], k;
    for (k = 1; k <= 28; k++) {
      var t = k / 28 * Math.PI * 2, along = Math.sin(t) * r + k / 28 * r * 0.9, up = (1 - Math.cos(t)) * r;
      this.p.push([x + dx * along + dy * up, y + dy * along - Math.abs(dx) * up]);
    }
    this.at = this.p[this.p.length - 1];
    this.todo = [this.at];
    return this;
  };
  Hand.prototype.ring = function (cx, cy, rx, ry) {
    this.flush(20);
    for (var k = 0; k <= 60; k++) {
      var t = Math.PI + k / 60 * Math.PI * 2.25, g = 1 + k / 60 * 0.07;
      this.p.push([cx + Math.cos(t) * rx * g, cy + Math.sin(t) * ry * g]);
    }
    this.at = this.p[this.p.length - 1];
    this.todo = [this.at];
    return this;
  };
  Hand.prototype.done = function (radius, wobble) {
    this.flush(radius);
    var pts = [], len = 0, i, k, prev = null, top = -Infinity;
    var add = function (x, y) {
      var w = wobble == null ? 1.7 : wobble;
      x += (Math.sin(len / 41) + Math.sin(len / 17 + 1.3) * 0.45) * w;
      y += (Math.sin(len / 53 + 2) + Math.sin(len / 19) * 0.4) * w;
      if (prev) len += Math.hypot(x - prev[0], y - prev[1]);
      top = Math.max(top, y);
      prev = [x, y];
      pts.push({ x: x, y: y, len: len, top: top });
    };
    add(this.p[0][0], this.p[0][1]);
    for (i = 1; i < this.p.length; i++) {
      var a = this.p[i - 1], b = this.p[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 7));
      for (k = 1; k <= n; k++) add(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n);
    }
    return pts;
  };

  function rowsOf(els) {
    var rows = [];
    els.forEach(function (el) {
      var b = box(el), last = rows[rows.length - 1];
      if (last && Math.abs(last.t - b.t) < 12) { last.items.push(b); last.b = Math.max(last.b, b.b); }
      else rows.push({ t: b.t, b: b.b, items: [b] });
    });
    return rows;
  }

  // ---- inside the booklet the line becomes the rules between the entries
  function rules(h, R, L, rad, small) {
    var log = box($('.log')), rows = rowsOf($$('.entry')), off = small ? 9 : 20, turn = small ? 9 : 20;
    var two = rows[0].items.length > 1, x = R;
    h.to(R, rows[0].b).flush(rad);
    rows.forEach(function (r, i) {
      var dir = i % 2 ? 1 : -1;
      if (i) h.to(x, r.b);
      if (two) h.to(log.l + log.w / 2 - dir * 5, r.b).curl(dir, 0, 8, turn);
      x = dir > 0 ? log.r + off : log.l - off;
      if (i === rows.length - 1) x = dir > 0 ? R : L;   // and out again, on whichever side it ends
      h.to(x, r.b);
    });
    h.to(x, rows[rows.length - 1].b + 40).flush(turn);
  }

  // ---- the route: first button, down the page, through the day-job booklet, to the postcard
  function plan() {
    var small = innerWidth <= 640, names = ['.projects', '.upstream', '.work', '.toolbox', '.about', '.contact'];
    var hero = $('.hero'), hb = box(hero), first = box($('.projects'));
    var out = Math.min((innerWidth - first.w) / 2 * 0.5, 30), L = first.l - out, R = first.r + out, rad = small ? 14 : 40;
    var btns = $$('.cta .btn'), last = box(btns[btns.length - 1]);
    var h, x = R;
    if (innerWidth > 960) {
      h = new Hand(last.r + 18, (last.t + last.b) / 2);
      h.to(last.r + 80, (last.t + last.b) / 2).curl(1, 0, 17, rad);
      h.to(last.r + 190, (last.t + last.b) / 2).to(last.r + 190, hb.b - 20);
    } else {
      h = new Hand(last.l + 6, last.b + 14);
      h.to(R, last.b + 14);
    }
    var tops = names.map(function (n) {
      var el = $(n), head = $('.section-head', el) || el, b = box(head);
      return { el: el, b: box(el), y: b.t - parseFloat(getComputedStyle(head).marginTop) * 0.42 };
    });
    tops.forEach(function (t, i) {
      var to = i % 2 ? L : R, dir = to > h.todo[h.todo.length - 1][0] ? 1 : -1;
      var from = h.todo[h.todo.length - 1][0];
      h.to(from, t.y);
      if (from !== to && Math.abs(to - from) > 60) {
        h.to(from + (to - from) * 0.52, t.y + 6).curl(dir, 0, small ? 9 : 17, rad);
        h.to(to, t.y);
      }
      if (names[i] === '.work') { rules(h, R, L, rad, small); return; }
      var next = tops[i + 1];
      if (next && !small && innerWidth > 1240) {
        // a curl or two in the margin, outwards, on the long stretches
        var span = next.y - t.y;
        [0.36, 0.7].forEach(function (f, k) {
          if (k && span < 1500) return;
          h.to(to, t.y + span * f).curl(0, 1, to === R ? 12 : -12, rad);
          h.to(to, h.at[1] + 40);
        });
      }
    });
    // the postcard: ring the e-mail button (the card itself is tilted by one degree on wide screens)
    var pc = box($('.postcard')), em = box($('.pc-actions .btn')), a = small ? 0 : -Math.PI / 180;
    var ox = (em.l + em.r) / 2 - (pc.l + pc.r) / 2, oy = (em.t + em.b) / 2 - (pc.t + pc.b) / 2;
    var cx = (pc.l + pc.r) / 2 + ox * Math.cos(a) - oy * Math.sin(a), cy = (pc.t + pc.b) / 2 + ox * Math.sin(a) + oy * Math.cos(a);
    var rx = em.w / 2 + (small ? 5 : 8), ry = em.h / 2 + (small ? 5 : 10);
    h.to(L, cy).to(cx - rx, cy).ring(cx, cy, rx, ry);
    var hosts = [{ el: hero, from: hb.t, to: hb.b + 6 }];
    tops.forEach(function (t, i) {
      var band = /upstream|toolbox|about/.test(names[i]), before = i ? tops[i - 1].b.b : hb.b, after = tops[i + 1];
      hosts.push({ el: t.el, from: band ? t.b.t - 14 : before + 22, to: band ? t.b.b + 24 : after ? after.b.t : t.b.b + 20 });
    });
    var bk = $('.booklet'), b = box(bk);
    hosts.push({ el: bk, from: b.t, to: b.b, clip: [b.l, b.r] });   // ink on this paper only
    return { pts: h.done(rad), hosts: hosts };
  }

  // ---- put the line on the page: every section shows its own stretch, in its own colour
  var parts = [];
  function build(jump) {
    var p = plan(), pts = p.pts, total = pts[pts.length - 1].len, W = root.clientWidth;
    var d = pts.map(function (q, i) { return (i ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1); }).join('');
    cur = reduce ? total : Math.min(cur, total);
    p.hosts.forEach(function (host, i) {
      var part = parts[i], hb = box(host.el), H = Math.max(1, Math.round(host.to - host.from));
      if (!part) {
        var s = document.createElementNS(NS, 'svg');
        s.setAttribute('class', 'trail');
        s.setAttribute('aria-hidden', 'true');
        s.setAttribute('focusable', 'false');
        part = parts[i] = { svg: s, ps: ['soft', 'ink'].map(function (c) {
          var q = document.createElementNS(NS, 'path');
          q.setAttribute('class', c);
          s.appendChild(q);
          return q;
        }) };
        host.el.appendChild(s);
      }
      part.from = host.from;
      part.to = host.to;
      part.off = null;
      part.svg.setAttribute('viewBox', '0 ' + host.from + ' ' + W + ' ' + H);
      part.svg.style.cssText = 'left:' + (-hb.l - host.el.clientLeft) + 'px;top:' + (host.from - hb.t - host.el.clientTop) + 'px;width:' + W + 'px;height:' + H + 'px' +
        (host.clip ? ';clip-path:inset(0 ' + (W - host.clip[1]) + 'px 0 ' + host.clip[0] + 'px)' : '');
    });
    line = { pts: pts, total: total, parts: parts };
    if (jump && !reduce) cur = target();
    parts.forEach(function (q) {
      q.ps.forEach(function (n) {
        n.setAttribute('d', d);
        n.style.strokeDasharray = total + ' ' + (total + 50);
        n.style.strokeDashoffset = (total - cur).toFixed(1);
      });
    });
  }

  function find(key, v) {
    var a = line.pts, lo = 0, hi = a.length - 1;
    while (lo < hi) { var m = (lo + hi + 1) >> 1; if (a[m][key] <= v) lo = m; else hi = m - 1; }
    return lo;
  }
  // how much of the line should be drawn: down to a point a bit below the middle of the
  // screen, sliding to the bottom edge at the end of the page so the line can finish
  function target() {
    var left = root.scrollHeight - innerHeight - scrollY;
    var f = 0.6 + 0.38 * Math.max(0, 1 - left / (innerHeight * 0.8));
    var y = scrollY + innerHeight * f;
    return y < line.pts[0].top ? 0 : line.pts[find('top', y)].len;
  }
  function ink() {
    var off = (line.total - cur).toFixed(1);
    line.parts.forEach(function (p) {
      if (p.off === off || p.to < scrollY - 200 || p.from > scrollY + innerHeight + 200) return;
      p.off = off;
      p.ps.forEach(function (n) { n.style.strokeDashoffset = off; });
    });
  }

  var pencil = document.createElement('div');
  pencil.className = 'trail-pencil';
  pencil.setAttribute('aria-hidden', 'true');
  pencil.hidden = true;
  pencil.innerHTML = '<svg viewBox="0 0 46 14"><path d="M2 7 L9 3.2 H40 Q44 3.2 44 7 Q44 10.8 40 10.8 H9 Z" fill="#f2b134" stroke="#24211c" stroke-width="1.4" stroke-linejoin="round"/><path d="M9 3.2 L2 7 L9 10.8 Z" fill="#f3d9b1" stroke="#24211c" stroke-width="1.4" stroke-linejoin="round"/><path d="M2 7 L4.6 5.6 V8.4 Z" fill="#1d3b8f"/><path d="M36 3.2 V10.8" stroke="#24211c" stroke-width="1.2"/><path d="M38 3.6 H43 Q44 3.6 44 7 Q44 10.4 43 10.4 H38 Z" fill="#f2a6a0"/><path d="M12 7 H34" stroke="#c98a12" stroke-width="1"/></svg>';
  document.body.appendChild(pencil);

  function frame() {
    if (line) {
      var want = target(), gap = want - cur;
      cur = Math.abs(gap) < 0.4 ? want : cur + gap * 0.11;
      ink();
      var p = line.pts[find('len', cur)], on = cur > 2 && cur < line.total - 1 && p.y > scrollY - 40 && p.y < scrollY + innerHeight + 40;
      pencil.hidden = !on;
      if (on) {
        side += ((p.x > innerWidth - 60 ? 1 : 0) - side) * 0.12;   // lean inwards at the right edge
        var shake = Math.min(1, Math.abs(gap) / 60) * Math.sin(cur / 9) * 5;
        pencil.style.transform = 'translate(' + (p.x - 2).toFixed(1) + 'px,' + (p.y - pencil.offsetHeight / 2).toFixed(1) + 'px) rotate(' + (-42 - side * 96 + shake).toFixed(1) + 'deg)';
      }
    }
    requestAnimationFrame(frame);
  }

  // ---- rebuild when the page changes shape (fonts, filters, opened cards, rotation)
  var timer;
  function later() { clearTimeout(timer); timer = setTimeout(function () { build(false); }, 120); }

  build(true);
  root.classList.add('inked');
  new ResizeObserver(later).observe($('main'));
  if (document.fonts) document.fonts.ready.then(later);
  if (!reduce) requestAnimationFrame(frame);
})();
