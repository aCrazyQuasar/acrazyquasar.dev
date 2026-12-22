(function () {
  'use strict';
  const root = document.documentElement, $ = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const ease = x => { x = clamp(x, 0, 1); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const lerp = (a, b, t) => a + (b - a) * t;

  // Runs fn(dt, t) each frame, only while el is on screen and the tab is visible.
  function whileVisible(el, fn) {
    let raf = 0, last = 0, seen = false;
    const tick = t => { raf = requestAnimationFrame(tick); const dt = Math.min(.1, (t - last) / 1000 || 0); last = t; fn(dt, t / 1000); };
    const sync = () => {
      const go = seen && !document.hidden;
      if (go && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
      if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
    };
    new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; sync(); }).observe(el);
    document.addEventListener('visibilitychange', sync);
  }

  /* ---------- Black hole ---------- */
  (function hole() {
    const canvas = $('hero-canvas'), hint = $('hint');
    const finishPage = () => { root.classList.remove('booting'); try { sessionStorage.setItem('booted', '1'); } catch (e) {} };
    let bh = null;
    try { bh = createBlackHole(canvas); } catch (e) { console.warn('Black hole unavailable:', e); }
    if (!bh) { root.classList.add('no-gl'); finishPage(); return; }

    const s = bh.state, REST = { pitch: .2, yaw: .6 };
    const restY = () => innerHeight < 700 ? .26 : innerHeight > innerWidth && innerWidth > 600 ? .4 : .3;
    let boot = root.classList.contains('booting') ? 0 : -1;
    let bootAt = 0, vy = 0, vp = 0, dragging = false, moved = 0, px = 0, py = 0, eaten = 0, touched = false;
    const falling = [];
    window.__bootStarted = true;
    if (matchMedia('(pointer: coarse)').matches) hint.textContent = 'Drag sideways to look around. Tap to throw a star in.';

    function pose(t) { // startup, t in seconds: a line of light draws out, then the camera rises over the disc
      const line = ease((t - .25) / 1.35), rise = ease((t - 1.15) / 1.75);
      s.reveal = line; s.pitch = lerp(.004, REST.pitch, rise); s.yaw = lerp(REST.yaw - .9, REST.yaw, ease(t / 2.9));
      s.cy = lerp(.5, restY(), rise); s.size = lerp(.72, 1, rise); s.stars = ease((t - .9) / 1.6); s.fade = rise;
      s.flash = Math.max(0, 1 - Math.abs(t - .55) / .5) * .8;
    }
    function endBoot() { if (boot < 0) return; boot = -1; pose(9); finishPage(); }
    if (boot === 0) {
      pose(0);
      ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(e => addEventListener(e, endBoot, { once: true, passive: true }));
    } else { pose(9); }

    function feed(x, y) {
      if (falling.length >= 6) return;
      const p = bh.pick(x, y);
      falling.push({ a: p.angle, r: p.r, age: 0 });
      if (calm) loopOnce();
    }
    function swallow() {
      eaten++; s.flash = 1;
      hint.textContent = eaten === 1 ? '1 star eaten.' : eaten + ' stars eaten.';
    }
    function step(dt) {
      s.time += dt;
      if (boot >= 0) {
        bootAt = bootAt || performance.now(); boot = (performance.now() - bootAt) / 1000; pose(boot);
        if (boot > 2.15) root.classList.remove('booting');
        if (boot > 3) endBoot();
      } else {
        s.flash = Math.max(0, s.flash - dt * 1.1); s.cy = restY();
        if (!dragging) {
          s.yaw += vy * dt; s.pitch += vp * dt;
          const k = Math.exp(-dt * 2.6); vy *= k; vp *= k;
          if (!touched) s.yaw += dt * .025;
        }
        s.pitch = clamp(s.pitch, -1.35, 1.35);
        s.size = 1 - .3 * Math.max(0, Math.abs(Math.sin(s.pitch)) - .2);
      }
      s.spots.fill(0);
      for (let i = falling.length - 1; i >= 0; i--) {
        const f = falling[i]; f.age += dt;
        f.a += 2.6 * Math.pow(f.r, -1.5) * 1.7 * dt;
        f.r -= (.55 + 9 / (f.r * f.r)) * dt;
        if (f.r < 2.3) { falling.splice(i, 1); swallow(); }
      }
      falling.forEach((f, i) => s.spots.set([f.a, f.r, Math.min(1, f.age * 4), Math.min(1.9, .1 + f.age * .22 + 1.4 / f.r)], i * 4));
    }
    function loopOnce() { // reduced motion: no drift, but a thrown star still gets eaten
      falling.length = 0; swallow(); s.flash = 0; bh.render();
    }

    canvas.addEventListener('pointerdown', e => {
      if (e.button) return;
      dragging = true; moved = 0; px = e.clientX; py = e.clientY; vy = vp = 0;
      canvas.setPointerCapture(e.pointerId); canvas.classList.add('drag');
    });
    canvas.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved < 6) return;
      touched = true;
      s.yaw += dx * .006; s.pitch = clamp(s.pitch + dy * .005, -1.35, 1.35);
      vy = lerp(vy, dx * .25, .4); vp = lerp(vp, dy * .2, .4);
      if (calm) bh.render();
    });
    const release = e => {
      if (!dragging) return;
      dragging = false; canvas.classList.remove('drag');
      if (e.type === 'pointerup' && moved < 6) { const b = canvas.getBoundingClientRect(); feed(e.clientX - b.left, e.clientY - b.top); }
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('keydown', e => {
      const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (k) { touched = true; if (calm) { s.yaw += k[0] * .12; s.pitch = clamp(s.pitch + k[1] * .1, -1.35, 1.35); bh.render(); } else { vy += k[0] * .5; vp += k[1] * .4; } }
      else if (e.key === 'Enter' || e.key === ' ') feed(canvas.clientWidth * (.25 + Math.random() * .5), canvas.clientHeight * s.cy + 40);
      else return;
      e.preventDefault();
    });

    if (calm) {
      bh.render(); addEventListener('resize', () => { s.cy = restY(); bh.render(); });
      canvas.addEventListener('webglcontextrestored', () => bh.render());
      return;
    }
    // If the device can't keep up, use bigger (so fewer) dots.
    let slow = 0, frames = 0, wait = 0, since = 1e9, ms = 0;
    pose(9); ms = bh.cost();
    while (ms > 14 && bh.coarser()) ms = bh.cost();
    if (ms > 24) wait = ms * 1.8 / 1000; // still heavy: draw less often so the page stays responsive
    if (boot === 0) pose(0);
    whileVisible(canvas, dt => {
      step(dt); since += dt;
      if (since >= wait) { bh.render(); since = 0; }
      frames++; slow += dt;
      if (frames === 45) { if (slow / frames > .026) bh.coarser(); frames = slow = 0; }
    });
  })();

  /* ---------- Quasar-OS preview ---------- */
  $('os-launch').addEventListener('click', e => {
    const on = $('os-screen').classList.toggle('on');
    e.currentTarget.setAttribute('aria-pressed', on);
  });

  /* ---------- Canvas helper ---------- */
  function fit(c) {
    const d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    return [g, w, h];
  }

  /* ---------- Snake on a dot grid: plays itself, click to place food ---------- */
  (function snake() {
    const c = $('snake'), CELL = 14;
    let W = 0, H = 0, body, food, acc = 0;
    const same = (a, b) => a[0] === b[0] && a[1] === b[1];
    const hit = p => body.some(b => same(b, p));
    function place() { let n = 0; do { food = [Math.random() * W | 0, Math.random() * H | 0]; } while (hit(food) && n++ < 50); }
    function reset() { const y = H >> 1; body = []; for (let i = 0; i < 7; i++) body.push([(W >> 1) - i, y]); place(); }
    function move() {
      // Shortest path to the food; otherwise any free neighbour; otherwise start over.
      const D = [[1, 0], [0, 1], [-1, 0], [0, -1]], head = body[0], key = p => p[1] * W + p[0];
      const free = p => p[0] >= 0 && p[1] >= 0 && p[0] < W && p[1] < H && !hit(p);
      const from = new Map([[key(head), null]]), q = [head]; let next = null;
      for (let i = 0; i < q.length && !next; i++) for (const d of D) {
        const p = [q[i][0] + d[0], q[i][1] + d[1]], k = key(p);
        if (!free(p) || from.has(k)) continue;
        from.set(k, q[i]); q.push(p);
        if (same(p, food)) { let n = p; while (!same(from.get(key(n)), head)) n = from.get(key(n)); next = n; break; }
      }
      if (!next) next = D.map(d => [head[0] + d[0], head[1] + d[1]]).find(free);
      if (!next) return reset();
      body.unshift(next);
      if (same(next, food)) { if (body.length > 26) body.length = 8; place(); } else body.pop();
    }
    function draw() {
      const [g, w, h] = fit(c), nw = Math.max(8, Math.floor(w / CELL)), nh = Math.max(6, Math.floor(h / CELL));
      if (nw !== W || nh !== H) { W = nw; H = nh; reset(); }
      const ox = (w - W * CELL) / 2 + CELL / 2, oy = (h - H * CELL) / 2 + CELL / 2;
      const dot = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(ox + x * CELL, oy + y * CELL, r, 0, 7); g.fill(); };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) dot(x, y, 1.5, '#1d2745');
      body.forEach((b, i) => { const t = i / body.length; dot(b[0], b[1], 5.6 - 2.6 * t, `rgb(${lerp(190, 24, t) | 0},${lerp(228, 70, t) | 0},${lerp(255, 215, t) | 0})`); });
      dot(food[0], food[1], 4.5, '#fff');
    }
    c.addEventListener('pointerdown', e => {
      const b = c.getBoundingClientRect(), p = [Math.floor((e.clientX - b.left - (b.width - W * CELL) / 2) / CELL), Math.floor((e.clientY - b.top - (b.height - H * CELL) / 2) / CELL)];
      if (p[0] >= 0 && p[1] >= 0 && p[0] < W && p[1] < H && !hit(p)) { food = p; if (calm) draw(); }
    });
    if (calm) { draw(); addEventListener('resize', draw); return; }
    whileVisible(c, dt => { acc += dt; if (acc > .085) { if (W) move(); acc = 0; draw(); } });
  })();

  /* ---------- A rotating four-dimensional cube ---------- */
  (function tesseract() {
    const c = $('tess'), V = [], E = [];
    for (let i = 0; i < 16; i++) V.push([i & 1, i >> 1 & 1, i >> 2 & 1, i >> 3 & 1].map(b => b * 2 - 1));
    for (let i = 0; i < 16; i++) for (let b = 0; b < 4; b++) if (!(i >> b & 1)) E.push([i, i | 1 << b]);
    let a = .6, tx = 0, ty = 0, rx = 0, ry = 0;
    function draw() {
      const [g, w, h] = fit(c), S = Math.min(w, h) * .86 / 2;
      const rot = (p, i, j, t) => { const x = p[i], y = p[j], k = Math.cos(t), s = Math.sin(t); p[i] = x * k - y * s; p[j] = x * s + y * k; };
      const P = V.map(v => {
        const p = v.slice(); rot(p, 0, 3, a); rot(p, 1, 2, a * .6); rot(p, 0, 2, .5 + rx); rot(p, 1, 2, .35 + ry);
        const k = 1 / (3.1 - p[3]), z = p[2] * k, f = S * k / (1 - z * .35);
        return [w / 2 + p[0] * f, h / 2 + p[1] * f, (p[3] + 2) / 4];
      });
      g.lineCap = 'round';
      E.map(([i, j]) => [P[i], P[j], (P[i][2] + P[j][2]) / 2]).sort((m, n) => m[2] - n[2]).forEach(([m, n, d]) => {
        g.strokeStyle = `rgb(${lerp(22, 160, d) | 0},${lerp(48, 215, d) | 0},${lerp(140, 255, d) | 0})`; g.lineWidth = lerp(1, 2.4, d);
        g.beginPath(); g.moveTo(m[0], m[1]); g.lineTo(n[0], n[1]); g.stroke();
      });
      P.forEach(p => { g.fillStyle = p[2] > .5 ? '#eaf6ff' : '#3d6fd0'; g.beginPath(); g.arc(p[0], p[1], 1.5 + p[2] * 2, 0, 7); g.fill(); });
    }
    c.addEventListener('pointermove', e => { const b = c.getBoundingClientRect(); tx = ((e.clientX - b.left) / b.width - .5) * 2.4; ty = ((e.clientY - b.top) / b.height - .5) * 1.8; if (calm) { rx = tx; ry = ty; draw(); } });
    c.addEventListener('pointerleave', () => { tx = ty = 0; });
    if (calm) { draw(); addEventListener('resize', draw); return; }
    whileVisible(c, dt => { a += dt * .45; const k = 1 - Math.exp(-dt * 5); rx += (tx - rx) * k; ry += (ty - ry) * k; draw(); });
  })();

  /* ---------- Avatar: the pointer reveals the picture under the dots ---------- */
  (function portrait() {
    const box = $('portrait'), img = box.querySelector('.real');
    let r = 0, goal = 0, raf = 0;
    const tick = () => { r = calm ? goal : r + (goal - r) * .16; if (Math.abs(goal - r) < .5) r = goal; img.style.setProperty('--r', r + 'px'); raf = r === goal ? 0 : requestAnimationFrame(tick); };
    const to = v => { goal = v; if (!raf) raf = requestAnimationFrame(tick); };
    const at = e => { const b = box.getBoundingClientRect(); img.style.setProperty('--x', e.clientX - b.left + 'px'); img.style.setProperty('--y', e.clientY - b.top + 'px'); to(b.width * .36); };
    box.addEventListener('pointermove', at); box.addEventListener('pointerdown', at);
    box.addEventListener('pointerleave', () => to(0));
  })();

  /* ---------- Dock ---------- */
  (function dock() {
    const hi = $('hi'), panel = $('panel'), copy = $('copy');
    const open = v => { panel.hidden = !v; hi.setAttribute('aria-expanded', v); };
    hi.addEventListener('click', () => open(panel.hidden));
    document.addEventListener('pointerdown', e => { if (!$('dock').contains(e.target)) open(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { open(false); hi.focus(); } });
    copy.addEventListener('click', async () => {
      let ok = true;
      try { await navigator.clipboard.writeText('acrazyquasar@gmail.com'); } catch (e) { ok = false; }
      copy.textContent = ok ? 'Copied' : 'Couldn’t copy'; setTimeout(() => { copy.textContent = 'Copy'; }, 1800);
    });
    const links = [...document.querySelectorAll('.dock nav a')], secs = links.map(a => document.querySelector(a.hash));
    links.forEach(a => a.addEventListener('click', () => open(false)));
    let queued = false;
    const mark = () => {
      queued = false; let cur = -1;
      secs.forEach((x, i) => { if (x.getBoundingClientRect().top < innerHeight * .5) cur = i; });
      if ($('contact').getBoundingClientRect().top < innerHeight * .45) cur = -1;
      links.forEach((a, i) => { a.classList.toggle('on', i === cur); if (i === cur) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(mark); } }, { passive: true });
    mark();
  })();
})();
