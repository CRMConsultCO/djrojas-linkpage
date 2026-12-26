{
  const $ = id => document.getElementById(id), TAU = Math.PI * 2, rad = d => d * Math.PI / 180;

  // ---------- Content, from config.js ----------
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const web = u => /^https:\/\//.test(u) ? u : '#';   // only secure web links
  const S = SITE, ev = S.event && S.event.on !== false ? S.event : null;
  // Event times are written as Savannah wall-clock time, such as 2027-01-09T21:00.
  const ET = 'America/New_York';
  const ms = local => {
    const t = Date.parse(local + 'Z'), p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: ET, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(t).map(x => [x.type, +x.value]));
    return t + (t - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute));
  };
  const say = (local, o) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o }).format(Date.parse(local + 'Z'));
  const clock = l => say(l, { hour: 'numeric', minute: '2-digit' }).replace(':00', '').replace(/\s/g, '');
  if (ev && Date.now() < ms(ev.ends)) {
    $('upcoming').hidden = false; $('after').hidden = true;
    $('upcoming').classList.toggle('motion', ev.theme === 'motion');
    $('ev-title').textContent = ev.title; $('ev-line').textContent = ev.line;
    $('ev-when').append(...[say(ev.starts, { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', ''), clock(ev.starts) + '–' + clock(ev.ends), ev.spot].map(w => el('span', { textContent: w })));
    $('ev-bill').append(...ev.lineup.map(([n, h]) => el('li', {}, el('a', { href: 'https://www.instagram.com/' + encodeURIComponent(h) + '/' }, el('b', { className: 'big', textContent: n }), '@' + h))));
    $('ev-door').textContent = ev.door + ' ' + ev.venue + '.';
    const utc = d => new Date(d).toISOString().replace(/[-:]|\.\d+/g, ''), q = encodeURIComponent;
    $('ev-go').append(
      el('a', { textContent: 'Add to calendar', href: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${q(ev.title + ' with DJ Rojas')}&dates=${utc(ms(ev.starts))}/${utc(ms(ev.ends))}&location=${q(ev.venue)}&details=${q(ev.line + ' ' + ev.door)}` }),
      el('a', { textContent: 'Get directions', href: 'https://www.google.com/maps/search/?api=1&query=' + q(ev.venue) }),
      el('a', { textContent: 'See the flyer', href: web(ev.flyer) }));
  }
  $('rooms').append(...S.weekly.map(w => el('a', { href: web(w.url) }, el('h3', { textContent: w.place }), el('p', { textContent: w.when }))));
  $('links').append(...S.links.map(l => el('li', {}, el('a', { href: web(l.url) }, el('h3', { textContent: l.title }), el('span', { textContent: l.note })))));

  // ---------- Pictures ----------
  const stage = $('stage'), light = $('light'), L = light.getContext('2d');
  const runner = $('runner'), G1 = stage.getContext('2d'), G2 = runner.getContext('2d');
  let g = G1;   // the canvas being drawn on
  const INK = '#07161f';
  const MOTION = { ink: INK, dot: '#fff', gauge: '#fff', read: INK, face: 'Anton, Impact, sans-serif', note: 'Archivo, Arial, sans-serif', gold: false };
  const GOLD = { ink: '#ecd49c', dot: '#0b0a08', gauge: '#f3ecdf', read: '#ecd49c', face: "'Cormorant Garamond', Georgia, serif", note: 'Jost, Arial, sans-serif', gold: true };
  const bright = ev && ev.theme === 'motion';
  let C = GOLD;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let W, H, D, LW, LH, phase = .12, playing = !calm, drag = null, spin = 0, last = 0, seen = true, runSeen = true;

  function size() {
    D = Math.min(devicePixelRatio || 1, 2);
    W = stage.clientWidth; H = stage.clientHeight;
    stage.width = W * D; stage.height = H * D;
    runner.width = runner.clientWidth * D; runner.height = runner.clientHeight * D;
    LW = light.width = innerWidth; LH = light.height = innerHeight;
    paint(true);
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
  function ball(cx, cy, r, rows = 13) {
    g.fillStyle = C.gold ? '#0b0a08' : INK; g.beginPath(); g.arc(cx, cy, r * 1.03, 0, TAU); g.fill();
    for (let i = 0; i < rows; i++) {
      const a0 = -Math.PI / 2 + Math.PI * i / rows, a1 = a0 + Math.PI / rows * .9, am = (a0 + a1) / 2;
      const n = Math.max(5, Math.round(rows * 2 * Math.cos(am))), st = TAU / n;
      for (let j = 0; j < n; j++) {
        const b0 = j * st + spin, bm = b0 + st * .45;
        if (Math.cos(bm) * Math.cos(am) < .06) continue;
        const nx = Math.sin(bm) * Math.cos(am), ny = Math.sin(am), nz = Math.cos(bm) * Math.cos(am);
        const lit = Math.max(0, -.55 * nx - .6 * ny + .58 * nz), f = noise(i, j);
        const flash = Math.pow(Math.max(0, Math.sin(spin * 5 + f * TAU)), 6);
        const v = Math.min(1, lit * .62 + f * .2 + flash * .55);
        if (C.gold) {   // deep bronze through gold to near white
          const b = Math.pow(v, 1.25);
          g.fillStyle = b < .6 ? `rgb(${34 + 278 * b},${23 + 222 * b},${10 + 126 * b})` : `rgb(${201 + 135 * (b - .6)},${156 + 235 * (b - .6)},${86 + 380 * (b - .6)})`;
        } else if (f < .12) g.fillStyle = `rgb(${90 + 130 * v},${45 + 165 * v},${190 + 65 * v})`;
        else g.fillStyle = f > .9 ? `rgb(${110 + 90 * v},${170 + 80 * v},${70 + 60 * v})` : `rgb(${22 + 228 * v},${46 + 208 * v},${64 + 191 * v})`;
        g.beginPath();
        [[a0, b0], [a0, b0 + st * .9], [a1, b0 + st * .9], [a1, b0]].forEach(([a, b], q) =>
          g[q ? 'lineTo' : 'moveTo'](cx + r * Math.sin(b) * Math.cos(a), cy + r * Math.sin(a)));
        g.fill();
      }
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
      L.fillStyle = `rgba(236,205,140,${.05 + .11 * edge * s.t})`;
      const w = 11 * s.z * (1 + Math.abs(Math.sin(a)) * 1.4), h = 11 * s.z;
      L.fillRect(-w / 2, -h / 2, w, h); L.restore();
    }
  }

  const who = document.querySelector('.who'), name = document.querySelector('.hero h1');
  // Black and gold: one large ball on a cord, over the name.
  function goldBall() {
    const room = name.offsetTop, r = Math.min(W * .37, room * .39, 250), cx = W / 2, cy = room - r - Math.max(14, room * .06);
    const glow = g.createRadialGradient(cx, cy, r * .8, cx, cy, r * 2.3);
    glow.addColorStop(0, 'rgba(214,168,88,.34)'); glow.addColorStop(1, 'rgba(214,168,88,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#8a7044'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, 0); g.lineTo(cx, cy - r); g.stroke();
    g.fillStyle = '#c9a564'; g.fillRect(cx - r * .09, cy - r * 1.07, r * .18, r * .1);
    ball(cx, cy, r, 21);
    // Star glints where tiles catch the light.
    g.fillStyle = '#fffaf0';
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
    const tones = bright ? ['#5f9fe2', '#6283dc', '#6263d6', '#6040cb'] : ['#2b2110', '#413218', '#5b4722', '#7d6331'];
    const x1 = w * (w < 420 ? .56 : .62), x0 = w * .13;
    g.fillStyle = bright ? INK : '#c9a564'; g.fillRect(0, ground + s * .014, w, bright ? 3 : 1);
    tones.forEach((t, i) => figure(phase - (4 - i) * .09, i / 4, x0 + (x1 - x0) * i / 4, ground, s, t));
    figure(phase, 1, x1, ground, s, C.ink, true);
    g = G1; C = GOLD;
  }

  function paint(all) {
    if (!W) return;
    if (seen || all) { g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); goldBall(); }
    if (runSeen || all) eventRunner();
    throwLight();
  }

  function tick(t) {
    const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
    if (playing && !document.hidden) {
      spin += dt * .5;
      if (!drag) phase += dt * .62;
      paint();
    }
    requestAnimationFrame(tick);
  }

  stage.addEventListener('pointerdown', e => { drag = { x: e.clientX, p: phase, s: spin }; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', e => {
    if (!drag) return;
    const d = (e.clientX - drag.x) / Math.min(W, 700);
    phase = drag.p + d * 1.6; spin = drag.s + d * 3; paint();
  });
  for (const k of ['pointerup', 'pointercancel']) stage.addEventListener(k, () => drag = null);

  const label = () => $('hold').textContent = playing ? 'Pause' : 'Move';
  $('hold').addEventListener('click', () => { playing = !playing; label(); });
  label();

  const view = new IntersectionObserver(e => seen = e[0].isIntersecting); view.observe(stage);
  const view2 = new IntersectionObserver(e => runSeen = e[0].isIntersecting); view2.observe(runner);

  $('preview').hidden = !S.preview;

  const fit = new ResizeObserver(size); fit.observe(stage);
  addEventListener('resize', size);
  document.fonts?.ready.then(() => paint(true));
  size(); requestAnimationFrame(tick);
}
