{
  const $ = id => document.getElementById(id), TAU = Math.PI * 2, rad = d => d * Math.PI / 180;

  // ---------- Content, from config.js ----------
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const web = u => /^https:\/\//.test(u) ? u : '#';   // only secure web links
  const S = SITE, ev = S.event && S.event.on !== false ? S.event : null;
  // eventMs and makeIcs come from ics.js.
  const say = (local, o) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o }).format(Date.parse(local + 'Z'));
  const clock = l => say(l, { hour: 'numeric', minute: '2-digit' }).replace(':00', '').replace(/\s/g, '');
  if (ev && Date.now() < eventMs(ev.ends)) {
    $('upcoming').hidden = false; $('after').hidden = true;
    $('upcoming').classList.toggle('motion', ev.theme === 'motion');
    $('ev-title').textContent = ev.title; $('ev-line').textContent = ev.line;
    const date = say(ev.starts, { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', ''), hours = clock(ev.starts) + '–' + clock(ev.ends);
    $('ev-when').append(...[date, hours, ev.spot].map(w => el('span', { textContent: w })));
    $('ev-bill').append(...ev.lineup.map(([n, h]) => el('li', {}, el('a', { href: 'https://www.instagram.com/' + encodeURIComponent(h) + '/' }, el('b', { className: 'big', textContent: n }), '@' + h))));
    $('ev-door').textContent = ev.door + ' ' + ev.venue + '.';
    // Optional details: only the ones that are filled in.
    const extra = [['Cover', ev.coverPrice], ['Last entry', ev.lastEntry], ['Way home', ev.wayHome]].filter(([, v]) => String(v ?? '').trim()).map(([k, v]) => `${k}: ${String(v).trim()}`);
    $('ev-extra').append(...extra.map(t => el('li', { textContent: t }))); $('ev-extra').hidden = !extra.length;

    const link = web(S.address) !== '#' ? S.address : location.origin + location.pathname;
    const message = [ev.title, `${date}, ${hours}`, ev.venue, ev.lineup.map(p => p[0]).join(', '), ev.door, ...extra, '', link].join('\n');
    const tell = t => { $('said').textContent = ''; requestAnimationFrame(() => $('said').textContent = t); };
    // Copy, with an older method for in-app browsers that block the newer one.
    const copy = async text => {
      try { await navigator.clipboard.writeText(text); return true; } catch {}
      const box = $('copy'), from = document.activeElement; box.value = text; box.hidden = false; box.select(); box.setSelectionRange(0, text.length);
      let ok = false; try { ok = document.execCommand('copy'); } catch {}
      if (ok) { box.hidden = true; from?.focus({ preventScroll: true }); }
      return ok;   // if both fail, the message stays on screen to copy by hand
    };
    const send = async () => {
      if (navigator.share) try { await navigator.share({ text: message }); return; } catch (e) { if (e.name === 'AbortError') return; }
      tell(await copy(message) ? 'Copied. Paste it in the group chat.' : 'Press and hold the message to copy it.');
    };

    // iPhone calendar. event.ics is used when it matches the settings above, and a fresh copy is built when it doesn't.
    const file = makeIcs(ev), utc = d => new Date(eventMs(d)).toISOString().replace(/[-:]|\.\d+/g, ''), q = encodeURIComponent;
    const ics = el('a', { textContent: 'iPhone calendar', href: URL.createObjectURL(new Blob([file], { type: 'text/calendar' })), download: 'dj-rojas-event.ics' });
    fetch('event.ics').then(r => r.ok ? r.text() : '').then(t => { if (t === file) { ics.href = 'event.ics'; ics.removeAttribute('download'); } }).catch(() => {});
    ics.addEventListener('click', e => {
      if (!/Instagram|FBAN|FBAV/.test(navigator.userAgent)) return;   // in-app browsers don't open calendar files
      e.preventDefault(); tell('Instagram can’t open calendar files. Open this page in your browser from the ••• menu, or use Google Calendar.');
    });
    $('ev-go').append(
      el('button', { type: 'button', textContent: 'Send to the group chat', onclick: send }),
      el('a', { textContent: 'Google Calendar', href: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${q(ev.title + ' with DJ Rojas')}&dates=${utc(ev.starts)}/${utc(ev.ends)}&location=${q(ev.venue)}&details=${q(ev.line + ' ' + ev.door)}` }),
      ics,
      el('a', { textContent: 'Get directions', href: 'https://www.google.com/maps/search/?api=1&query=' + q(ev.venue) }),
      el('a', { textContent: 'See the flyer', href: web(ev.flyer) }));
  }
  $('rooms').append(...S.weekly.map(w => el('a', { href: web(w.url) }, el('h3', { textContent: w.place }), el('p', { textContent: w.when }))));
  $('links').append(...S.links.map(l => el('li', {}, el('a', { href: web(l.url) }, el('h3', { textContent: l.title }), el('span', { textContent: l.note })))));

  // ---------- Pictures ----------
  const stage = $('stage'), light = $('light'), L = light.getContext('2d');
  const runner = $('runner'), G1 = stage.getContext('2d'), G2 = runner.getContext('2d');
  let g = G1;   // the canvas being drawn on
  const INK = '#041821';
  const MOTION = { ink: INK, dot: '#fff', gauge: '#fff', read: INK, face: 'Anton, Impact, sans-serif', note: 'Archivo, Arial, sans-serif', gold: false };
  const GOLD = { ink: '#e3b766', dot: '#0d0a06', gauge: '#fffbf2', read: '#e3b766', face: "'Cormorant Garamond', Georgia, serif", note: 'Jost, Arial, sans-serif', gold: true };
  const bright = ev && ev.theme === 'motion';
  let C = GOLD;
  const still = matchMedia('(prefers-reduced-motion:reduce)'), touch = matchMedia('(pointer:coarse)').matches;
  let W, H, D, LW, LH, phase = .12, playing = !still.matches, drag = null, spin = 0, last = 0, frame = 0, seen = true, runSeen = false;

  // Only resize when something really changed: clearing a canvas is costly, and phones resize the window while scrolling.
  const fitTo = (c, w, h) => { w = Math.round(w); h = Math.round(h); if (c.width === w && c.height === h) return false; c.width = w; c.height = h; return true; };
  function size() {
    D = Math.min(devicePixelRatio || 1, 2);
    W = stage.clientWidth; H = stage.clientHeight;
    const a = fitTo(stage, W * D, H * D), b = fitTo(runner, runner.clientWidth * D, runner.clientHeight * D), c = fitTo(light, light.clientWidth, light.clientHeight);
    LW = light.width; LH = light.height;
    if (a) { place(); goldBall(); }
    if (b) eventRunner();
    if (c) throwLight();
  }

  // One leg of a running stride. Angles in degrees: hip from vertical (forward is positive), knee bend.
  const leg = p => {
    const s = Math.sin(TAU * p), c = Math.cos(TAU * p - .35);
    return { hip: 12 + 40 * s, knee: 16 + 92 * Math.pow((c + 1) / 2, 2.2) };
  };
  // Joint positions for a pose. amp 0 is standing still, 1 is a full run. Unit: body height.
  function pose(p, amp) {
    const mix = (a, b) => a + (b - a) * amp, lean = rad(mix(0, 11));
    const limb = (o, a1, a2, l1, l2) => {
      const m = [o[0] + Math.sin(a1) * l1, o[1] + Math.cos(a1) * l1];
      return [o, m, [m[0] + Math.sin(a2) * l2, m[1] + Math.cos(a2) * l2]];
    };
    const hip = [0, 0], neck = [Math.sin(lean) * .33, -Math.cos(lean) * .33];
    const legs = [0, .5].map((o, i) => {
      const q = leg(p + o), h = mix(i ? 4 : -4, q.hip), k = mix(2, q.knee);
      const r = limb(hip, rad(h), rad(h - k), .245, .25), a = rad(h - k + 82), f = r[2];
      r.push([f[0] + Math.sin(a) * .065, f[1] + Math.cos(a) * .065]);
      r.knee = 180 - k;
      return r;
    });
    const arms = [.5, 0].map((o, i) => {
      const s = Math.sin(TAU * (p + o)), a = mix(i ? 7 : -7, 4 + 46 * s), e = mix(6, 88 + 14 * s);
      return limb(neck, rad(a), rad(a + e), .165, .155);
    });
    const low = Math.max(...legs.map(l => Math.max(l[2][1], l[3][1])));
    const lift = low + amp * .035 * (1 + Math.cos(TAU * 2 * p + .6));
    const head = [neck[0] + Math.sin(lean) * .125, neck[1] - Math.cos(lean) * .125];
    return { hip, neck, legs, arms, head, lift };
  }

  function path(pts, x, y, s) { g.beginPath(); pts.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](x + q[0] * s, y + q[1] * s)); g.stroke(); }

  function figure(p, amp, x, ground, s, color, lead) {
    const f = pose(p, amp), y = ground - f.lift * s;
    g.strokeStyle = g.fillStyle = color; g.lineCap = g.lineJoin = 'round'; g.lineWidth = s * .026;
    path(f.arms[1], x, y, s); path(f.legs[1], x, y, s);
    path([f.hip, f.neck, f.head], x, y, s);
    path(f.legs[0], x, y, s); path(f.arms[0], x, y, s);
    const hx = x + f.head[0] * s, hy = y + f.head[1] * s, r = s * .112;
    if (!lead) { g.beginPath(); g.arc(hx, hy, r * .9, 0, TAU); g.fill(); return; }
    // Joint markers, as in the original stride studies.
    g.fillStyle = C.dot;
    [f.hip, f.neck, ...f.legs.flatMap(l => [l[1], l[2]]), ...f.arms.flatMap(a => [a[1], a[2]])].forEach(q => {
      g.beginPath(); g.arc(x + q[0] * s, y + q[1] * s, s * .0105, 0, TAU); g.fill();
    });
    gauge(f.legs[0], x, y, s);
    ball(hx, hy, r);
  }

  // The angle gauge on the near knee.
  function gauge(l, x, y, s) {
    const [h, k, a] = l, kx = x + k[0] * s, ky = y + k[1] * s, R = s * .13;
    const up = Math.atan2(h[1] - k[1], h[0] - k[0]), dn = Math.atan2(a[1] - k[1], a[0] - k[0]);
    let d = dn - up; while (d < 0) d += TAU;
    const start = d > Math.PI ? dn : up, sweep = d > Math.PI ? TAU - d : d;
    g.strokeStyle = C.gauge; g.lineWidth = Math.max(2, s * .008); g.lineCap = 'butt';
    g.beginPath(); g.arc(kx, ky, R, start, start + sweep); g.stroke();
    for (let t = 0; t <= sweep + .001; t += rad(15)) {
      const c = Math.cos(start + t), n = Math.sin(start + t);
      g.beginPath(); g.moveTo(kx + c * R, ky + n * R); g.lineTo(kx + c * (R + s * .022), ky + n * (R + s * .022)); g.stroke();
    }
    // The readout stays put so it can be read.
    if (C.gold) return;
    g.fillStyle = C.read; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
    const w = runner.clientWidth, fs = Math.max(40, s * .13), tx = w - 20, ty = 20 + fs * .9;
    g.font = `${fs}px ${C.face}`; g.fillText(Math.round(l.knee) + '°', tx, ty);
    g.font = `600 15px ${C.note}`; g.fillText('Knee', tx, ty + 21);
  }

  // Mirror ball: flat tiles on a turning sphere, each catching a hard light from upper left.
  const noise = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v); };
  const SHADES = 64, shades = f => Array.from({ length: SHADES + 1 }, (_, i) => `rgb(${f(i / SHADES).map(Math.round)})`);
  // Step through a row of colors, 0 to 1.
  const blend = (v, row) => { const p = Math.min(v, .999) * (row.length - 1), i = Math.floor(p); return row[i].map((c, k) => c + (row[i + 1][k] - c) * (p - i)); };
  const PAINT = {
    gold: shades(v => blend(v ** 1.15, [[33,23,4], [140,97,15], [227,183,102], [255,251,242]])),   // the four golds of the palette, dark to light
    violet: shades(v => blend(v, [[74,15,140], [160,102,227], [248,242,255]])),
    lime: shades(v => blend(v, [[70,140,15], [156,227,102], [248,255,242]])),
    silver: shades(v => blend(v, [[4,24,33], [111,131,140], [242,251,255]]))
  };
  const grids = {};
  const grid = rows => grids[rows] ||= Array.from({ length: rows }, (_, i) => {
    const a0 = -Math.PI / 2 + Math.PI * i / rows, a1 = a0 + Math.PI / rows * .9, am = (a0 + a1) / 2, n = Math.max(5, Math.round(rows * 2 * Math.cos(am)));
    return { y0: Math.sin(a0), c0: Math.cos(a0), y1: Math.sin(a1), c1: Math.cos(a1), ym: Math.sin(am), cm: Math.cos(am), st: TAU / n, f: Array.from({ length: n }, (_, j) => noise(i, j)) };
  });
  function ball(cx, cy, r, rows = 13) {
    g.fillStyle = C.gold ? '#0d0a06' : INK; g.beginPath(); g.arc(cx, cy, r * 1.03, 0, TAU); g.fill();
    for (const w of grid(rows)) for (let j = 0; j < w.f.length; j++) {
      const b0 = j * w.st + spin, bm = b0 + w.st * .45, nz = Math.cos(bm) * w.cm;
      if (nz < .06) continue;
      const f = w.f[j], lit = Math.max(0, -.55 * Math.sin(bm) * w.cm - .6 * w.ym + .58 * nz), wave = Math.max(0, Math.sin(spin * 5 + f * TAU));
      const v = Math.min(1, lit * .62 + f * .2 + wave ** 6 * .55), x0 = r * Math.sin(b0), x1 = r * Math.sin(b0 + w.st * .9);
      g.fillStyle = (C.gold ? PAINT.gold : f < .12 ? PAINT.violet : f > .9 ? PAINT.lime : PAINT.silver)[Math.round(v * SHADES)];
      g.beginPath(); g.moveTo(cx + x0 * w.c0, cy + r * w.y0); g.lineTo(cx + x1 * w.c0, cy + r * w.y0); g.lineTo(cx + x1 * w.c1, cy + r * w.y1); g.lineTo(cx + x0 * w.c1, cy + r * w.y1); g.fill();
    }
  }

  // Light thrown off the ball, drifting over the whole page.
  const spots = Array.from({ length: 46 }, (_, i) => ({ a: noise(i, 1) * TAU, y: noise(i, 2), z: .5 + noise(i, 3), t: noise(i, 4) }));
  function throwLight() {
    L.clearRect(0, 0, LW, LH);
    for (const s of spots) {
      const a = (s.a + spin * .55) % TAU, x = LW * (.5 + Math.sin(a) * .85), edge = Math.cos(a);
      if (edge < 0) continue;
      L.save(); L.translate(x, s.y * LH); L.rotate(Math.sin(a) * .5);
      L.fillStyle = `rgba(227,183,102,${.05 + .11 * edge * s.t})`;
      const w = 11 * s.z * (1 + Math.abs(Math.sin(a)) * 1.4), h = 11 * s.z;
      L.fillRect(-w / 2, -h / 2, w, h); L.restore();
    }
  }

  const hero = document.querySelector('.hero'), name = hero.querySelector('h1');
  // Black and gold: one large ball on a cord, over the name. The glow behind it is CSS, so it never needs redrawing.
  let bx, by, br;
  function place() {
    const room = name.offsetTop;
    br = Math.min(W * .37, room * .39, 250); bx = W / 2; by = room - br - Math.max(14, room * .06);
    hero.style.setProperty('--r', br + 'px'); hero.style.setProperty('--cy', by + 'px');
    g = G1; g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H);
  }
  function goldBall() {
    const r = br, cx = bx, cy = by, m = r * 1.1;
    g = G1; C = GOLD; g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(cx - m, 0, m * 2, cy + m);   // just the ball and its cord
    g.strokeStyle = '#8c610f'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, 0); g.lineTo(cx, cy - r); g.stroke();
    g.fillStyle = '#e3b766'; g.fillRect(cx - r * .09, cy - r * 1.07, r * .18, r * .1);
    ball(cx, cy, r, 21);
    // Star glints where tiles catch the light.
    g.fillStyle = '#fffbf2';
    [[-.42, -.5, .9], [.3, -.28, 1.9], [-.12, .22, 3.1]].forEach(([x, y, o]) => {
      const k = Math.pow(Math.max(0, Math.sin(spin * 2.2 + o * 2)), 5) * r * .24; if (k < 2) return;
      const X = cx + x * r, Y = cy + y * r, t = k * .07;
      g.beginPath(); [[0, -k], [t, -t], [k, 0], [t, t], [0, k], [-t, t], [-k, 0], [-t, -t]].forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](X + a, Y + b)); g.fill();
    });
  }
  function eventRunner() {
    const w = runner.clientWidth, h = runner.clientHeight; if (!w) return;
    g = G2; C = bright ? MOTION : GOLD; g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, w, h);
    const ground = h * .93, s = Math.min(h * .76, w * .84);
    const tones = bright ? ['#6097d1', '#596ebc', '#5243a6', '#4c1b92'] : ['#211704', '#362506', '#573c0a', '#8c610f'];
    const x1 = w * (w < 420 ? .56 : .62), x0 = w * .13;
    g.fillStyle = bright ? INK : '#e3b766'; g.fillRect(0, ground + s * .014, w, bright ? 3 : 1);
    tones.forEach((t, i) => figure(phase - (4 - i) * .09, i / 4, x0 + (x1 - x0) * i / 4, ground, s, t));
    figure(phase, 1, x1, ground, s, C.ink, true);
    g = G1; C = GOLD;
  }

  function paint() {
    if (seen) goldBall();
    if (runSeen) eventRunner();
    throwLight();
  }

  // Touch screens draw 30 times a second, which leaves room for smooth scrolling. Nothing runs while paused or hidden.
  function tick(t) {
    frame = 0;
    if (!playing || document.hidden) return;
    frame = requestAnimationFrame(tick);
    const gap = t - last; if (touch && !drag && gap < 30) return;
    const dt = Math.min(.05, gap / 1000); last = t;
    if (!drag) { spin += dt * .5; phase += dt * .62; }
    paint();
  }
  const go = () => { if (!frame && playing && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  document.addEventListener('visibilitychange', go);

  let queued = 0;
  stage.addEventListener('pointerdown', e => { drag = { x: e.clientX, p: phase, s: spin }; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', e => {
    if (!drag) return;
    const d = (e.clientX - drag.x) / Math.min(W, 700);
    phase = drag.p + d * 1.6; spin = drag.s + d * 3;
    if (!playing && !queued) queued = requestAnimationFrame(() => { queued = 0; paint(); });
  });
  for (const k of ['pointerup', 'pointercancel']) stage.addEventListener(k, () => drag = null);

  const label = () => $('hold').textContent = playing ? 'Pause' : 'Move';
  $('hold').addEventListener('click', () => { playing = !playing; label(); go(); });
  still.addEventListener?.('change', () => { playing = !still.matches; label(); go(); });
  label();

  // Desktop mouse only: a soft light that follows the pointer across the hero.
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    const f = $('follow'); let x = 0, y = 0, wait = 0;
    hero.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || still.matches) { f.classList.remove('on'); return; }
      const box = hero.getBoundingClientRect(); x = e.clientX - box.left; y = e.clientY - box.top;
      if (!wait) wait = requestAnimationFrame(() => { wait = 0; f.style.transform = `translate(${x}px,${y}px)`; f.classList.add('on'); });
    });
    hero.addEventListener('pointerleave', () => f.classList.remove('on'));
  }

  // Press feedback the instant a finger lands. :active alone waits to see if it's a scroll.
  let held = null;
  const drop = () => { if (held) { const h = held; held = null; setTimeout(() => h.classList.remove('down'), 90); } };
  addEventListener('pointerdown', e => { const t = e.target.closest?.('a,button'); if (t) { drop(); held = t; t.classList.add('down'); } }, { passive: true });
  for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, drop);

  // Draw only what is on screen.
  const eye = new IntersectionObserver(all => all.forEach(e => {
    if (e.target === stage) seen = e.isIntersecting; else runSeen = e.isIntersecting;
    if (e.isIntersecting && !playing) paint();
  }));
  eye.observe(stage); eye.observe(runner);

  const fit = new ResizeObserver(size); fit.observe(stage); fit.observe(runner);
  let wide = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; size(); } });
  document.fonts?.ready.then(() => { place(); goldBall(); eventRunner(); });
  size(); go();
}
