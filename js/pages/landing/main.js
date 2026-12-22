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
      s.yaw += -dx * .006; s.pitch = clamp(s.pitch + dy * .005, -1.35, 1.35);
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
})();
