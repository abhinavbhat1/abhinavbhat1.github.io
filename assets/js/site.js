/* Abhinav Bhat: theme toggle, section tracking in the bar, and the five research figures.
   Each figure builds its SVG once and then only moves what changes. It runs once, as it enters view, and stays operable. */
(function () {
  'use strict';
  const root = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── Theme ──
  const themeBtn = $('theme');
  const label = () => themeBtn.setAttribute('aria-label', root.getAttribute('data-theme') === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  label();
  themeBtn.addEventListener('click', () => {
    const t = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', t);
    try { localStorage.setItem('theme', t); } catch (e) {}
    label();
    redraw.forEach((fn) => fn());
  });

  // ── Bar: a quiet edge once the page scrolls, and the current section marked ──
  const bar = document.querySelector('.bar');
  const onScroll = () => bar.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const navLinks = Array.from(document.querySelectorAll('.bar nav a[href^="#"]'));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) navLinks.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    navLinks.forEach((a) => { const s = document.querySelector(a.getAttribute('href')); if (s) io.observe(s); });
  }

  // ── Figure helpers ──
  const css = (n) => getComputedStyle(root).getPropertyValue(n).trim();
  const redraw = [];
  const AUTO = {};
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  const erf = (x) => { const s = Math.sign(x); x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x); return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)); };
  const Phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2));
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const setA = (e, attrs) => { for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]); };
  const fmtN = (n) => n >= 1e9 ? (n / 1e9).toFixed(1) + ' billion' : n >= 1e6 ? Math.round(n / 1e6) + ' million' : n >= 1e3 ? Math.round(n / 1e3).toLocaleString('en-US') + ' thousand' : String(Math.round(n));
  const tween = (from, to, ms, step) => { let raf = 0; const t0 = performance.now(); const f = (now) => { const k = Math.max(0, Math.min(1, (now - t0) / ms)); step(from + (to - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf); };
  const seq = (steps) => { const ts = steps.map(([ms, fn]) => setTimeout(fn, ms)); return () => ts.forEach(clearTimeout); };

  // ── Figure 1. Masked prediction: hide blocks of an image, predict them from the rest ──
  (function () {
    const svg = $('jepa-svg'); if (!svg) return;
    const G = 8, C = 22, r0 = rng(7);
    const img = [];
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const x = i / (G - 1), y = j / (G - 1);
      const v = 0.42 + 0.22 * Math.sin(3 * x + 1) * Math.cos(2.3 * y) + 0.55 * Math.exp(-((x - 0.6) ** 2 + (y - 0.4) ** 2) / 0.03) - 0.2 * Math.exp(-((x - 0.2) ** 2 + (y - 0.75) ** 2) / 0.06);
      img.push(Math.max(0, Math.min(1, v + 0.03 * gauss(r0))));
    }
    const targets = new Set();
    { const r = rng(101); let g = 0; while (targets.size < 18 && g++ < 100) { const w = 2 + Math.floor(r() * 2), h = 2 + Math.floor(r() * 2), x0 = Math.floor(r() * (G - w + 1)), y0 = Math.floor(r() * (G - h + 1)); for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (targets.size < 18) targets.add(y * G + x); } }
    const guess = []; { const r = rng(900); for (let k = 0; k < G * G; k++) guess.push(0.5 + 0.35 * gauss(r)); }
    let prog = 0;
    const shade = (v) => { const a = Math.round(30 + v * 200); return `rgb(${a},${a},${a})`; };
    svg.setAttribute('viewBox', `0 0 ${G * C * 2 + 44} ${G * C + 18}`);
    el('text', { x: 0, y: 10 }, svg).textContent = 'Input';
    const tR = el('text', { x: G * C + 44, y: 10 }, svg);
    const left = [], right = [];
    for (let k = 0; k < G * G; k++) {
      const x = (k % G) * C, y = Math.floor(k / G) * C + 16, hid = targets.has(k);
      left.push(el('rect', { x, y, width: C - 2, height: C - 2, rx: 3, 'stroke-width': 1.5, 'stroke-dasharray': hid ? '3 2' : null }, svg));
      right.push(el('rect', { x: x + G * C + 44, y, width: C - 2, height: C - 2, rx: 3, 'stroke-width': 1.2, fill: shade(img[k]) }, svg));
    }
    const arrow = el('path', { d: `M${G * C + 8},${G * C / 2 + 16} h26 m-6,-6 l6,6 l-6,6`, 'stroke-width': 2, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    function paint() {
      const bg = css('--panel-2'), hl = css('--accent');
      arrow.setAttribute('stroke', css('--muted'));
      for (let k = 0; k < G * G; k++) { const hid = targets.has(k); setA(left[k], { fill: hid ? bg : shade(img[k]), stroke: hid ? hl : 'none' }); setA(right[k], { stroke: hid ? hl : 'none' }); }
    }
    function draw() {
      tR.textContent = `Prediction, ${Math.round(prog * 100)}%`;
      const m = Math.min(1, prog * 1.15);
      targets.forEach((k) => right[k].setAttribute('fill', shade(Math.max(0, Math.min(1, guess[k] + (img[k] - guess[k]) * m)))));
      $('jepa-val').textContent = Math.round(prog * 100) + '%';
      $('jepa-out').innerHTML = prog < 0.05 ? 'Untrained: the hidden blocks are guesses.' : prog < 0.85 ? 'Training: the model learns what the hidden region should contain from its surroundings.' : 'Trained: the hidden blocks are predicted from context alone.';
    }
    $('jepa-prog').addEventListener('input', (e) => { stop(); prog = +e.target.value; draw(); });
    let stop = () => {};
    AUTO.jepa = (instant) => { if (instant) { prog = 0.92; $('jepa-prog').value = prog; draw(); return; } prog = 0; draw(); stop = tween(0, 0.92, 2200, (v) => { prog = v; $('jepa-prog').value = v.toFixed(2); draw(); }); };
    paint(); draw(); redraw.push(paint);
  })();

  // ── Figure 2. Thompson sampling restricted to the clinician-approved set ──
  (function () {
    const host = $('bandit-svg'); if (!host) return;
    const ARMS = ['SMS reminder', 'Pharmacist call', 'App nudge', 'Caregiver alert'], TRUE = [0.52, 0.47, 0.71, 0.38];
    const approved = [true, true, true, true];
    let ab, rounds, rnd;
    const W = 440, H = 112, X0 = 148, BW = 200;
    host.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const rows = ARMS.map((a, i) => {
      const y = 4 + i * 27;
      const name = el('text', { x: 0, y: y + 12 }, host); name.textContent = a;
      const bg = el('rect', { x: X0, y: y + 3, width: BW, height: 12, rx: 6 }, host);
      const bar = el('rect', { x: X0, y: y + 3, width: BW * 0.5, height: 12, rx: 6 }, host);
      const sd = el('rect', { x: X0, y: y + 8, width: 0, height: 2, rx: 1 }, host);
      const val = el('text', { x: W, y: y + 12, 'text-anchor': 'end' }, host);
      return { name, bg, bar, sd, val };
    });
    function paint() { rows.forEach((r) => { r.bg.setAttribute('fill', css('--panel-2')); r.bar.setAttribute('fill', css('--accent')); r.sd.setAttribute('fill', css('--ink')); }); }
    function reset() { ab = ARMS.map(() => [1, 1]); rounds = 0; rnd = rng((Date.now() & 0xffff) + 1); draw(); }
    function beta(a, b) {
      const g = (k) => { if (k < 1) return g(k + 1) * Math.pow(rnd(), 1 / k); const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d); for (;;) { let x, v; do { x = gauss(rnd); v = 1 + c * x; } while (v <= 0); v = v * v * v; const u = rnd(); if (u < 1 - 0.0331 * x ** 4) return d * v; if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v; } };
      const x = g(a), y = g(b); return x / (x + y);
    }
    function play(n) {
      for (let t = 0; t < n; t++) {
        const allowed = ARMS.map((_, i) => i).filter((i) => approved[i]); if (!allowed.length) break;
        let best = -1, bv = -1; allowed.forEach((i) => { const v = beta(ab[i][0], ab[i][1]); if (v > bv) { bv = v; best = i; } });
        ab[best][rnd() < TRUE[best] ? 0 : 1]++; rounds++;
      }
      draw();
    }
    function draw() {
      let bestI = -1, bestM = -1;
      ARMS.forEach((a, i) => {
        const [al, be] = ab[i]; const m = al / (al + be), k = al + be - 2, ok = approved[i];
        if (ok && k > 0 && m > bestM) { bestM = m; bestI = i; }
        const r = rows[i];
        r.name.setAttribute('opacity', ok ? 1 : 0.45); r.val.setAttribute('opacity', ok ? 1 : 0.45);
        setA(r.bar, { width: BW * m, opacity: ok ? 1 : 0.25 });
        const sd = Math.sqrt(al * be / ((al + be) ** 2 * (al + be + 1))); const lo = Math.max(0, m - sd), hi = Math.min(1, m + sd);
        setA(r.sd, { x: X0 + BW * lo, width: BW * (hi - lo), opacity: ok ? 0.6 : 0.1 });
        r.val.textContent = ok ? `${Math.round(m * 100)}%, n=${k}` : 'off';
      });
      const none = !approved.some(Boolean);
      $('bandit-out').innerHTML = none ? 'No options are approved, so the system chooses nothing.' : rounds === 0 ? 'Every option starts equally uncertain. Bars show the estimated adherence rate; the dark line shows the remaining uncertainty.' : `After <b>${rounds}</b> simulated patients the system favours <b>${bestI >= 0 ? ARMS[bestI] : 'none yet'}</b>. Options outside the approved set are never chosen.`;
      $('bandit-play').disabled = none;
    }
    document.querySelectorAll('#bandit-ok input').forEach((c) => c.addEventListener('change', (e) => { stop(); approved[+e.target.dataset.i] = e.target.checked; draw(); }));
    let stop = () => {};
    $('bandit-play').addEventListener('click', () => { stop(); play(40); });
    $('bandit-reset').addEventListener('click', () => { stop(); reset(); });
    AUTO.bandit = (instant) => { reset(); if (instant) { play(40); return; } const steps = []; for (let i = 0; i < 10; i++) steps.push([300 + i * 160, () => play(4)]); stop = seq(steps); };
    paint(); reset(); redraw.push(paint);
  })();

  // ── Figure 3. Archive volume: minute-level readings against one value per patient per day ──
  (function () {
    const svg = $('vol-svg'); if (!svg) return;
    let n = 1000;
    const W = 440, H = 72, X0 = 150;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const lmax = Math.log10(5.3e10), x = (v) => X0 + (Math.log10(Math.max(1, v)) / lmax) * (W - X0);
    const rows = [['Raw archive', '--accent-soft'], ['Daily derivation', '--accent']].map(([lab, c], i) => {
      const y = 6 + i * 26;
      el('text', { x: 0, y: y + 13 }, svg).textContent = lab;
      const bg = el('rect', { x: X0, y, width: W - X0, height: 16, rx: 8 }, svg);
      const bar = el('rect', { x: X0, y, width: 6, height: 16, rx: 8 }, svg);
      const t = el('text', { x: X0 + 6, y: y + 13, 'font-weight': 600 }, svg);
      return { c, bg, bar, t };
    });
    el('text', { x: X0, y: H - 2 }, svg).textContent = 'Rows per year, log scale';
    function paint() { rows.forEach((r) => { r.bg.setAttribute('fill', css('--panel-2')); r.bar.setAttribute('fill', css(r.c)); }); draw(); }
    function draw() {
      const raw = n * 525600, daily = n * 365;
      [raw, daily].forEach((v, i) => {
        const r = rows[i], xe = x(v), inside = xe > W - 120;
        r.bar.setAttribute('width', Math.max(6, xe - X0));
        setA(r.t, { x: inside ? xe - 10 : xe + 8, 'text-anchor': inside ? 'end' : 'start' });
        r.t.textContent = fmtN(v);
        r.t.style.fill = inside ? (i === 0 ? css('--ink') : css('--accent-ink')) : css('--ink');
      });
      $('vol-val').textContent = n.toLocaleString('en-US');
      $('vol-out').innerHTML = `For ${n.toLocaleString('en-US')} patients, minute-level heart rate alone is <b>${fmtN(raw)}</b> rows a year. The archive keeps every reading as delivered; the daily derivation keeps one value per patient, metric and day, which is what enters the OMOP record.`;
    }
    $('vol-n').addEventListener('input', (e) => { stop(); n = Math.max(10, Math.round(Math.pow(10, +e.target.value) / 10) * 10); draw(); });
    let stop = () => {};
    AUTO.vol = (instant) => { const set = (v) => { n = Math.round(Math.pow(10, v) / 10) * 10; $('vol-n').value = v.toFixed(2); draw(); }; if (instant) { set(4.3); return; } stop = tween(2, 4.3, 2200, set); };
    paint(); redraw.push(paint);
  })();

  // ── Figure 4. Threshold: accuracy against the share of depressed patients found ──
  (function () {
    const host = $('metrics-svg'); if (!host) return;
    let thr = 0.79; const prev = 0.30, mn = 0.42, mp = 0.58, sd = 0.14;
    const W = 440, H = 124, M = { l: 6, r: 6, t: 18, b: 22 };
    host.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const x = (t) => M.l + t * (W - M.l - M.r), pdf = (mu) => (t) => Math.exp(-0.5 * ((t - mu) / sd) ** 2), ymax = (1 - prev) * 1.05, y = (v) => H - M.b - (v / ymax) * (H - M.t - M.b);
    const curves = [[mn, 1 - prev, '--muted', 'not depressed', mn, 1 - prev, ''], [mp, prev, '--accent', 'depressed', 0.665, 0.34, 'lab-accent']].map(([mu, w, c, lab, lx, ly, cls]) => {
      let d = ''; for (let t = 0; t <= 1.0001; t += 0.01) d += (t === 0 ? 'M' : 'L') + x(t).toFixed(1) + ',' + y(w * pdf(mu)(t)).toFixed(1) + ' ';
      const fill = el('path', { d: d + `L${x(1)},${y(0)} L${x(0)},${y(0)} Z`, opacity: 0.14 }, host);
      const line = el('path', { d, fill: 'none', 'stroke-width': 2 }, host);
      el('text', { x: x(lx), y: y(ly) - 4, 'text-anchor': 'middle', class: cls || null }, host).textContent = lab;
      return { c, fill, line };
    });
    const base = el('line', { x1: x(0), x2: x(1), y1: y(0), y2: y(0), 'stroke-width': 1 }, host);
    const cut = el('line', { y1: M.t - 8, y2: H - M.b, 'stroke-width': 2 }, host);
    const cutT = el('text', { y: H - 3 }, host);
    function paint() { curves.forEach((c) => { c.fill.setAttribute('fill', css(c.c)); c.line.setAttribute('stroke', css(c.c)); }); cut.setAttribute('stroke', css('--ink')); base.setAttribute('stroke', css('--panel-2')); }
    function draw() {
      setA(cut, { x1: x(thr), x2: x(thr) });
      const flip = thr > 0.55;
      setA(cutT, { x: x(thr) + (flip ? -6 : 6), 'text-anchor': flip ? 'end' : 'start' });
      cutT.textContent = `threshold ${thr.toFixed(2)}`;
      const tpr = 1 - Phi((thr - mp) / sd), fpr = 1 - Phi((thr - mn) / sd), acc = prev * tpr + (1 - prev) * (1 - fpr);
      $('m-acc').textContent = (acc * 100).toFixed(0) + '%'; $('m-rec').textContent = (tpr * 100).toFixed(0) + '%';
      $('metrics-out').innerHTML = tpr < 0.2
        ? 'Accuracy still looks acceptable, yet the model labels almost everyone as not depressed.'
        : 'Most depressed patients are now found, and accuracy has barely moved. Accuracy alone cannot tell these models apart; per-class recall can.';
      $('m-rec').className = tpr < 0.2 ? 'bad' : 'good';
    }
    $('m-thr').addEventListener('input', (e) => { stop(); thr = +e.target.value; draw(); });
    let stop = () => {};
    AUTO.metrics = (instant) => { const set = (v) => { thr = Math.round(v * 100) / 100; $('m-thr').value = thr.toFixed(2); draw(); }; if (instant) { set(0.79); return; } set(0.5); stop = tween(0.5, 0.79, 2000, set); };
    paint(); draw(); redraw.push(paint);
  })();

  // ── Figure 5. Silent data corruption: today's batch against last month's, and the checks that catch it ──
  (function () {
    const host = $('drift-svg'); if (!host) return;
    let mode = 'none';
    const r = rng(3), ref = Array.from({ length: 1500 }, () => 50 + 10 * gauss(r));
    function batch() { const q = rng(99), out = { vals: [], nulls: 0 }; for (let i = 0; i < 400; i++) { let v = 50 + 10 * gauss(q); if (mode === 'unit') v *= 1000; if (mode === 'shift') v += 14; if (mode === 'null' && q() < 0.3) { out.nulls++; continue; } out.vals.push(v); } return out; }
    const sorted = ref.slice().sort((a, b) => a - b), edges = Array.from({ length: 11 }, (_, i) => sorted[Math.min(sorted.length - 1, Math.floor(i / 10 * sorted.length))]);
    function shares(vals) { const c = new Array(10).fill(0); vals.forEach((v) => { let b = 0; while (b < 9 && v >= edges[b + 1]) b++; c[b]++; }); const n = vals.length || 1; return c.map((x) => Math.max(x / n, 1e-4)); }
    const pr = shares(ref);
    const W = 320, H = 90, NB = 20, X0 = 0, PW = W - 34, bw = PW / NB, OX = X0 + PW + 8;
    host.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const hist = (vals) => { const c = new Array(NB + 1).fill(0); vals.forEach((v) => { c[v < 0 || v > 100 ? NB : Math.min(NB - 1, Math.floor(v / 100 * NB))]++; }); const n = vals.length || 1; return c.map((x) => x / n); };
    const hr = hist(ref), ymax = Math.max(...hr) || 1, top = H - 20;
    const bh = (p) => Math.min(top - 2, p / ymax * (top - 8));
    const bars = [];
    for (let k = 0; k <= NB; k++) {
      const x0 = k < NB ? X0 + k * bw : OX;
      const a = el('rect', { x: x0 + 1, y: top - bh(hr[k]), width: bw / 2 - 1.5, height: bh(hr[k]), rx: 1.5 }, host);
      const b = el('rect', { x: x0 + bw / 2, y: top, width: bw / 2 - 1.5, height: 0, rx: 1.5 }, host);
      bars.push([a, b]);
    }
    const kA = el('rect', { x: 0, y: H - 9, width: 8, height: 8, rx: 1.5 }, host); el('text', { x: 12, y: H - 1 }, host).textContent = 'last month';
    const kB = el('rect', { x: 96, y: H - 9, width: 8, height: 8, rx: 1.5 }, host); el('text', { x: 108, y: H - 1 }, host).textContent = 'today';
    el('text', { x: OX + bw / 2, y: H - 1, 'text-anchor': 'middle' }, host).textContent = 'off scale';
    const ICON = { pass: '<svg viewBox="0 0 16 16"><path d="m3.5 8.5 3 3 6-7"/></svg>', fail: '<svg viewBox="0 0 16 16"><path d="m4 4 8 8M12 4l-8 8"/></svg>' };
    const checks = $('drift-checks');
    const CHK = ['No missing values', 'Values within 0 to 100', 'Same distribution as last month'].map((l) => {
      const d = document.createElement('div'); d.innerHTML = `<span class="ic" aria-hidden="true"></span><span class="l">${l}</span><span class="v"></span>`; checks.appendChild(d);
      return { d, ic: d.querySelector('.ic'), v: d.querySelector('.v') };
    });
    function paint() { const a = css('--muted'), b = css('--accent'); bars.forEach(([x, y]) => { x.setAttribute('fill', a); x.setAttribute('opacity', 0.45); y.setAttribute('fill', b); }); kA.setAttribute('fill', a); kA.setAttribute('opacity', 0.45); kB.setAttribute('fill', b); }
    function draw() {
      const bt = batch(), q = shares(bt.vals), psi = pr.reduce((a, p, i) => a + (p - q[i]) * Math.log(p / q[i]), 0), hb = hist(bt.vals);
      bars.forEach(([, bar], k) => setA(bar, { y: top - bh(hb[k]), height: bh(hb[k]) }));
      const inRange = bt.vals.every((v) => v >= 0 && v <= 100);
      [[bt.nulls / 400 < 0.01, (bt.nulls / 4).toFixed(1) + '% missing'], [inRange, inRange ? 'all in range' : 'out of range'], [psi < 0.2, 'PSI ' + psi.toFixed(2)]].forEach(([ok, v], i) => {
        const c = CHK[i]; c.d.className = ok ? 'pass' : 'fail'; c.ic.innerHTML = ok ? ICON.pass : ICON.fail; c.v.textContent = (ok ? '' : 'fails, ') + v;
      });
      $('drift-out').innerHTML = mode === 'none' ? 'A healthy batch: every check passes.'
        : mode === 'unit' ? 'An upstream unit change. Nothing crashes and nothing is missing, so only the range and distribution checks notice.'
        : mode === 'null' ? 'A spike of missing values, caught by the simplest check before it reaches a report or a model.'
        : 'Values drift upward. Only the distribution check fires; a model trained on last month would now be wrong without any error.';
    }
    const setMode = (m) => { document.querySelectorAll('#drift-mode button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === m ? 'true' : 'false')); mode = m; draw(); };
    let stop = () => {};
    document.querySelectorAll('#drift-mode button').forEach((b) => b.addEventListener('click', () => { stop(); setMode(b.dataset.v); }));
    AUTO.drift = (instant) => { if (instant) { setMode('unit'); return; } setMode('none'); stop = seq([[1200, () => setMode('unit')]]); };
    paint(); draw(); redraw.push(paint);
  })();

  // ── Figure labels: set from the rendered width so they read at about 12.5px at every size ──
  const svgs = Array.from(document.querySelectorAll('.fig-live svg'));
  const fit = () => svgs.forEach((sv) => { const vb = sv.viewBox.baseVal, w = sv.getBoundingClientRect().width; if (vb && vb.width && w) sv.style.setProperty('--fs', (12.5 * vb.width / w).toFixed(2) + 'px'); });
  fit();
  if ('ResizeObserver' in window) { const ro = new ResizeObserver(fit); svgs.forEach((sv) => ro.observe(sv)); } else window.addEventListener('resize', fit);

  // ── Run each figure once as it enters view ──
  const figs = Array.from(document.querySelectorAll('.fig[data-fig]'));
  if (!('IntersectionObserver' in window)) { figs.forEach((f) => AUTO[f.dataset.fig] && AUTO[f.dataset.fig](true)); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const f = e.target; io.unobserve(f);
      const run = AUTO[f.dataset.fig]; if (run) setTimeout(() => run(reduced), reduced ? 0 : 250);
    });
  }, { threshold: 0.35 });
  figs.forEach((f) => io.observe(f));
})();
