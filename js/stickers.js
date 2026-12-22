// The stickers on the wall can be peeled off and stuck somewhere else.
// Pull one and it folds back from the far edge, following the pull; let go early and
// it sticks itself down again; pull far enough and it comes off, leaving a glue mark.
//
// The fold: the front is clipped along a line, and a paper-coloured copy of the
// sticker is mirrored over that line and clipped to the part that was cut away.
// Without JavaScript the stickers are plain list items. With "reduce motion" they can
// still be moved, but nothing curls, swings or bounces.
(function () {
  'use strict';
  var list = document.querySelector('.stickers');
  var hero = document.querySelector('.hero');
  if (!list || !hero || !window.PointerEvent) return;

  var RING = 6;            // the white edge around a sticker, px (same as the box-shadow in site.css)
  var FAR = 2000;          // "past the end of any sticker"
  var RAD = Math.PI / 180;
  var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var held = null, running = false, top = 5;

  function turn(x, y, deg) { var c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [x * c - y * s, x * s + y * c]; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function box(cls) { var d = document.createElement('div'); d.className = cls; return d; }

  var all = [].map.call(list.querySelectorAll('.sticker'), function (li) {
    var body = box('st-body'), face = box('st-face'), lift = box('st-lift'), back = box('st-back');
    while (li.firstChild) face.appendChild(li.firstChild);
    lift.appendChild(back); body.appendChild(face); body.appendChild(lift); li.appendChild(body);
    var s = {
      li: li, body: body, face: face, back: back,
      round: li.classList.contains('st-round'),
      tilt: parseFloat(li.style.getPropertyValue('--r')) || 0,
      x: 0, y: 0, to: null,                  // distance from home, and where it is gliding to
      rot: 0, vr: 0, size: 1, vs: 0,         // extra turn and scale, with their speeds
      nx: 1, ny: 0, next: null,              // which way the fold faces
      fold: 0, vf: 0, want: 0,               // how deep the fold is
      off: false                             // has it left the wall?
    };
    li.addEventListener('pointerdown', function (e) { if (e.button === 0) grab(s, e); });
    li.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' && !held) hover(s, e); });
    li.addEventListener('pointerleave', function () { if (held !== s) { s.want = 0; wake(); } });
    return s;
  });
  list.classList.add('peels');

  // the middle of the sticker's own place on the wall (site.js lets that place drift a little)
  function home(s) { var r = s.li.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  function local(s, x, y) { var h = home(s); return turn(x - h[0] - s.x, y - h[1] - s.y, -(s.tilt + s.rot)); }
  // how far the outline reaches from the middle in direction n
  function reach(s, nx, ny) {
    var w = s.face.offsetWidth / 2, h = s.face.offsetHeight / 2;
    return s.round ? w + RING : (w - 14) * Math.abs(nx) + (h - 14) * Math.abs(ny) + 14 + RING;
  }
  // keep the whole sticker on the painted wall: its tilted outline, plus room for the drift
  function onWall(s, x, y) {
    var b = hero.getBoundingClientRect(), h = home(s), r = s.li.getBoundingClientRect(), w = r.width / 2 + 22, t = r.height / 2 + 22;
    return [clamp(x, b.left + w - h[0], b.right - w - h[0]), clamp(y, b.top + t - h[1], b.bottom - t - h[1])];
  }
  // where it has to be for the grabbed spot to sit under the pointer
  function underPointer(s) {
    var h = home(s), g = turn(s.gx, s.gy, s.tilt + s.rot);
    return onWall(s, s.px - g[0] - h[0], s.py - g[1] - h[1]);
  }

  function hover(s, e) {
    if (motion.matches) return;
    var q = local(s, e.clientX, e.clientY);
    s.next = [q[0] < 0 ? -.76 : .76, q[1] < 0 ? -.65 : .65];
    s.want = 14;
    wake();
  }

  function grab(s, e) {
    if (held) return;
    var g = local(s, e.clientX, e.clientY);
    held = s; s.id = e.pointerId; s.grip = e.pointerType === 'mouse' ? 82 : 50;   // a thumb needs a shorter pull
    s.gx = g[0]; s.gy = g[1];
    s.px = s.x0 = s.lastX = e.clientX; s.py = s.y0 = e.clientY;
    s.off = false; s.to = null;
    s.li.style.zIndex = ++top;
    s.li.classList.add('held');
    if (e.pointerType === 'mouse') e.preventDefault();   // no text selection
    wake();
  }

  function release(e) {
    var s = held;
    if (!s || e.pointerId !== s.id) return;
    if (e.type === 'pointerup') { s.px = e.clientX; s.py = e.clientY; if (!s.off) step(s); }   // a quick pull still counts on a slow phone
    held = null; s.want = 0;
    s.li.classList.remove('held', 'up');
    if (s.off) {
      s.to = underPointer(s);
      if (Math.hypot(s.to[0], s.to[1]) < 34) s.to = [0, 0];   // near its glue mark: back in place
      if (!motion.matches) s.vs = -.035;                       // slapped down
    } else s.to = [s.x, s.y];                                  // not far enough: lie flat again
    wake();
  }

  addEventListener('pointermove', function (e) {
    if (held && e.pointerId === held.id) { held.px = e.clientX; held.py = e.clientY; wake(); }
  }, { passive: true });
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);

  function step(s) {
    var calm = motion.matches, mine = held === s, ease, p;

    if (mine && !s.off) {                    // still stuck: fold along the pull
      var mx = s.px - s.x0, my = s.py - s.y0, dist = Math.hypot(mx, my);
      if (dist > 3) {
        var n = turn(-mx / dist, -my / dist, -(s.tilt + s.rot)), k = s.fold < 12 ? 1 : .3;
        var ax = s.nx + (n[0] - s.nx) * k, ay = s.ny + (n[1] - s.ny) * k, m = Math.hypot(ax, ay) || 1;
        s.nx = ax / m; s.ny = ay / m; s.next = null;
        s.want = dist * .75;
        if (s.want > Math.min(s.grip, reach(s, s.nx, s.ny) * 1.05)) { s.off = true; s.li.classList.add('up'); s.want = 20; }
      }
    } else if (mine) {                       // in the hand
      p = underPointer(s); ease = calm ? 1 : .3;
      s.x += (p[0] - s.x) * ease; s.y += (p[1] - s.y) * ease;
      if (!calm) { s.vr += (clamp((s.px - s.lastX) * .7, -14, 14) - s.rot) * .12; s.vr *= .72; s.rot += s.vr; }
      s.lastX = s.px;
    } else if (s.to) {                       // gliding to where it was let go, or home
      ease = calm ? 1 : s.to[0] || s.to[1] ? .4 : .16;
      s.x += (s.to[0] - s.x) * ease; s.y += (s.to[1] - s.y) * ease; s.rot -= s.rot * ease;
      if (Math.hypot(s.to[0] - s.x, s.to[1] - s.y) < .4) { s.x = s.to[0]; s.y = s.to[1]; s.rot = s.vr = 0; s.to = null; s.off = false; }
    }

    var want = calm ? 0 : s.want;
    if (s.next && (s.next[0] !== s.nx || s.next[1] !== s.ny)) {   // one corner lies flat before another lifts
      if (s.fold < 1.5) { s.nx = s.next[0]; s.ny = s.next[1]; s.next = null; } else want = 0;
    }
    if (calm) s.fold = 0;
    else if (mine && !s.off) { s.fold += (want - s.fold) * .5; s.vf = 0; }
    else { s.vf = (s.vf + (want - s.fold) * .14) * .68; s.fold = Math.max(0, s.fold + s.vf); }

    var size = mine && s.off ? 1.07 : 1;
    if (calm) s.size = 1; else { s.vs = (s.vs + (size - s.size) * .16) * .74; s.size += s.vs; }

    draw(s);
    return mine || !!s.to || Math.abs(s.vf) + Math.abs(want - s.fold) > .05 || Math.abs(s.vs) + Math.abs(size - s.size) > .0005;
  }

  // a clip that keeps everything on the +n side of the line through (px, py)
  function side(px, py, nx, ny) {
    var tx = -ny * FAR, ty = nx * FAR, ox = nx * FAR, oy = ny * FAR;
    return 'polygon(' + [[px + tx, py + ty], [px - tx, py - ty], [px - tx + ox, py - ty + oy], [px + tx + ox, py + ty + oy]].map(function (c) {
      return c[0].toFixed(1) + 'px ' + c[1].toFixed(1) + 'px';
    }).join(',') + ')';
  }

  function draw(s) {
    var o = turn(s.x, s.y, -s.tilt), b = s.back.style;
    s.body.style.transform = 'translate(' + o[0].toFixed(1) + 'px,' + o[1].toFixed(1) + 'px) rotate(' + s.rot.toFixed(2) + 'deg) scale(' + s.size.toFixed(3) + ')';
    s.li.classList.toggle('away', Math.hypot(s.x, s.y) > 30);
    if (s.fold < .6) { s.face.style.clipPath = ''; b.visibility = ''; return; }

    var nx = s.nx, ny = s.ny, w = s.face.offsetWidth, h = s.face.offsetHeight, k = reach(s, nx, ny) - s.fold;
    var px = w / 2 + nx * k, py = h / 2 + ny * k;         // a point on the fold line
    s.face.style.clipPath = side(px, py, -nx, -ny);
    var qx = px + RING, qy = py + RING, t = 2 * (qx * nx + qy * ny);
    b.visibility = 'visible';
    b.clipPath = side(qx, qy, nx, ny);
    b.transform = 'matrix(' + [1 - 2 * nx * nx, -2 * nx * ny, -2 * nx * ny, 1 - 2 * ny * ny, t * nx, t * ny].map(function (v) { return v.toFixed(4); }).join(',') + ')';
    // shading: dark in the crease, light where the paper bends towards you
    var at = (Math.abs((w + 2 * RING) * nx) + Math.abs((h + 2 * RING) * ny)) / 2 + k;
    b.background = 'linear-gradient(' + Math.atan2(nx, -ny).toFixed(4) + 'rad,#b9b09c ' + at.toFixed(1) + 'px,#fffdf7 ' + (at + s.fold * .35).toFixed(1) + 'px,#e6dfcf ' + (at + s.fold).toFixed(1) + 'px)';
  }

  function wake() { if (!running) { running = true; requestAnimationFrame(loop); } }
  function loop() {
    var busy = false;
    all.forEach(function (s) { if (step(s)) busy = true; });
    if (!held) tidy.hidden = !all.some(function (s) { return s.to ? s.to[0] || s.to[1] : Math.hypot(s.x, s.y) > 1; });
    running = busy;
    if (busy) requestAnimationFrame(loop);
  }

  // "put them back" shows up once something has moved
  var tidy = document.createElement('button');
  tidy.type = 'button'; tidy.className = 'tidy'; tidy.textContent = 'put them back'; tidy.hidden = true;
  tidy.addEventListener('click', function () { all.forEach(function (s) { s.to = [0, 0]; }); wake(); });
  list.parentNode.appendChild(tidy);

  addEventListener('resize', function () {
    all.forEach(function (s) { if (s !== held && (s.x || s.y)) { var p = onWall(s, s.x, s.y); s.x = p[0]; s.y = p[1]; } });
    wake();
  }, { passive: true });

  // a small hint once they have landed: the first one lifts a corner by itself
  setTimeout(function () {
    var s = all[0];
    if (motion.matches || held || !s || s.want) return;
    s.next = [.76, .65]; s.want = 30; wake();
    setTimeout(function () { if (held !== s && s.want === 30) { s.want = 0; wake(); } }, 750);
  }, 1900);
})();
