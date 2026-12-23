{
  const $ = id => document.getElementById(id);
  const TAU = Math.PI * 2, Q = TAU / 4;
  const mod = (a, n) => ((a % n) + n) % n;
  let still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Zeichnet nur, solange das Element sichtbar ist
  const loop = (el, frame) => {
    let seen = false, last = 0, id = 0;
    const tick = t => {
      frame(Math.max(0, Math.min((t - last) / 1000, .05)));
      last = t;
      id = seen ? requestAnimationFrame(tick) : 0;
    };
    const io = new IntersectionObserver(es => {
      seen = es[es.length - 1].isIntersecting;
      if (seen && !id) { last = performance.now(); id = requestAnimationFrame(tick); }
    });
    io.observe(el);
  };
  const canvas = el => {
    const g = el.getContext('2d'), c = { g, w: 1, h: 1 };
    const fit = () => {
      const d = Math.min(devicePixelRatio || 1, 2);
      c.w = el.clientWidth; c.h = el.clientHeight; c.d = d;
      el.width = c.w * d; el.height = c.h * d;
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el); fit();
    return c;
  };
  const mix = (a, b, k) => `rgb(${a.map((n, i) => Math.round(n + (b[i] - n) * k))})`;
  const FULL = [230, 238, 255], EMPTY = [52, 57, 71];

  /* ---------- Stresstest ----------
     Einfaches Federmodell: Der Reifen sinkt umso tiefer ein, je mehr Last
     er trägt und je weniger Luft der Abschnitt am Boden noch hat. */
  const R = 116, RIM = 58, BASE = 9, MAX = 50, GY = 262, X = 200;
  // parts[Abschnitt][Lage] = Luftdruck 0..1
  const tyre = (id, many) => ({
    c: canvas($(id)), many, sink: BASE, v: 0, hist: [], puffs: [], sparks: [],
    parts: many ? Array.from({ length: 4 }, () => [1, 1, 1]) : [[1]],
    open: many ? Array.from({ length: 4 }, () => [false, false, false]) : [[false]],
  });
  const A = tyre('a', false), B = tyre('b', true), both = [A, B];
  let rot = 0, dist = 0, things = [], endless = false, test = '', clock = 0;
  const speed = () => [170, 280, 420][$('tempo').value - 1];
  const load = () => $('last').value / 100;
  const left = t => t.open.flat().filter(o => !o).length;

  // Unterstützung am Boden; an den Wänden geht ein Abschnitt weich in den nächsten über
  const support = t => {
    if (!t.many) return t.parts[0][0];
    const sum = q => t.parts[mod(q, 4)].reduce((a, b) => a + b) / 3;
    const p = mod(Math.PI / 2 - rot, TAU) / Q, q = Math.floor(p), f = p - q;
    if (f < .15) return sum(q - 1) * (.5 - f / .3) + sum(q) * (.5 + f / .3);
    if (f > .85) return sum(q) * (.5 + (1 - f) / .3) + sum(q + 1) * (.5 - (1 - f) / .3);
    return sum(q);
  };
  const pierce = (t, q) => {
    const s = t.many ? q : 0, l = t.open[s].indexOf(false);
    if (l < 0) return;
    t.open[s][l] = true;
    if (still) { t.parts[s][l] = 0; return; }
    for (let i = 0; i < 24; i++) t.puffs.push({ x: X + (Math.random() - .5) * 40, y: GY - 8, vx: -60 - Math.random() * 230, vy: -20 - Math.random() * 130, r: 3 + Math.random() * 6, t: 0 });
  };
  // Hindernis so weit entfernt aufstellen, dass es genau den gewünschten Abschnitt trifft
  const place = (kind, q) => {
    if (still) { both.forEach(t => pierce(t, q)); return; }
    let d = mod(Math.PI / 2 - (q + .5) * Q - rot, TAU) * R;
    while (d < 230) d += TAU * R;
    things.push({ kind, q, x: X + d, hit: false });
  };
  const fullest = () => B.open.map((o, q) => [o.filter(x => !x).length, -mod(Math.PI / 2 - (q + .5) * Q - rot, TAU), q]).sort((a, b) => b[0] - a[0] || b[1] - a[1])[0][2];
  const tell = () => {
    const a = left(A), b = left(B);
    $('nA').textContent = `${a} von 1 Luftraum`;
    $('nB').textContent = `${b} von 12 Kammern`;
    if (!test) return;
    $('say').textContent = b === 0 ? 'Nach zwölf Treffern ist auch mein Reifen leer. Beim normalen Reifen genügte einer.'
      : a === 0 ? `${test}: Der normale Reifen ist leer. Meiner hat noch ${b} von 12 Kammern${b < 12 && b > 3 ? ' und sackt nur an den beschädigten Stellen ab' : ''}.`
      : `${test} kommt …`;
  };
  const run = (name, fn) => { if (left(B) === 0) fresh(); endless = false; test = name; fn(); tell(); };
  const fresh = () => {
    things = []; endless = false; test = '';
    both.forEach(t => { t.open = t.open.map(o => o.map(() => false)); if (still) t.parts = t.parts.map(p => p.map(() => 1)); });
    $('say').textContent = 'Neue Reifen, voll aufgepumpt. Wählen Sie einen Test.';
    tell();
  };
  $('nagel').onclick = () => run('Nagel', () => place('nail', fullest()));
  $('brett').onclick = () => run('Nagelbrett', () => [0, 1, 2, 3].forEach(q => place('nail', q)));
  $('loch').onclick = () => run('Schlagloch', () => place('hole', fullest()));
  $('dauer').onclick = () => run('Dauertest', () => {
    if (still) while (left(B)) place('nail', fullest()); else endless = true;
  });
  $('neu').onclick = fresh;
  $('last').oninput = () => { $('lastO').textContent = `${$('last').value} %`; };
  $('tempo').oninput = () => { $('tempoO').textContent = ['langsam', 'mittel', 'schnell'][$('tempo').value - 1]; };

  const wheel = (t, dt) => {
    const { c } = t, g = c.g, k = Math.min(c.w / 262, c.h / 290);
    // Rad in der Mitte halten, Straße unten
    g.setTransform(c.d * k, 0, 0, c.d * k, c.d * (c.w / 2 - X * k), c.d * (c.h - 312 * k));
    const x0 = X - c.w / 2 / k, x1 = X + c.w / 2 / k, y0 = 312 - c.h / k;
    g.fillStyle = '#8fb4ff'; g.fillRect(x0, y0, x1 - x0, 400);
    // Hügel und Leitpfosten ziehen verschieden schnell vorbei
    g.fillStyle = '#5f8df0'; g.beginPath(); g.moveTo(x0, GY);
    for (let x = x0; x <= x1 + 8; x += 8) g.lineTo(x, 178 + 26 * Math.sin((x + dist * .08) / 74) + 12 * Math.sin((x + dist * .08) / 31));
    g.lineTo(x1, GY); g.fill();
    for (let x = x0 - mod(dist * .5 + x0, 170); x < x1 + 20; x += 170) {
      g.fillStyle = '#fff'; g.fillRect(x, 196, 9, GY - 196); g.fillStyle = '#12141a'; g.fillRect(x, 206, 9, 12);
    }
    g.fillStyle = '#23262f'; g.fillRect(x0, GY, x1 - x0, 60);
    g.fillStyle = '#e9ecf4';
    for (let x = x0 - mod(dist + x0, 120); x < x1; x += 120) g.fillRect(x, GY + 24, 62, 6);

    let inHole = false;
    for (const o of things) {
      if (o.kind === 'hole') {
        g.fillStyle = '#0b0c10';
        g.beginPath(); g.moveTo(o.x - 46, GY - 1); g.lineTo(o.x - 32, GY + 15); g.lineTo(o.x + 30, GY + 17); g.lineTo(o.x + 46, GY - 1); g.fill();
        if (Math.abs(o.x - X) < 30) inHole = true;
      } else if (!o.hit) {
        g.fillStyle = '#ff6b2c'; g.beginPath(); g.moveTo(o.x - 4, GY); g.lineTo(o.x, GY - 24); g.lineTo(o.x + 4, GY); g.fill();
        g.fillRect(o.x - 10, GY - 3, 20, 5);
      }
    }

    // Feder
    const goal = Math.min(MAX, BASE * load() / Math.max(.02, support(t))) + (inHole ? 13 : 0);
    if (still) { t.sink = goal; t.v = 0; }
    else {
      for (let n = 0; n < 2; n++) { t.v += ((goal - t.sink) * 420 - t.v * 17) * dt / 2; t.sink += t.v * dt / 2; }
      if (t.sink > MAX + 14) { t.sink = MAX + 14; t.v *= -.3; }
    }
    const flat = t.sink > 40 && !inHole;
    const cy = GY - R + t.sink, floor = GY + (inHole ? 13 : 0) - cy;
    // Punkt im Reifen; unten drückt die Straße ihn platt und zur Seite
    const pt = (r, a) => {
      let x = Math.cos(a) * r, y = Math.sin(a) * r;
      const lim = Math.max(floor - (R - r) * .5, RIM * .4);
      if (y > lim) { const over = y - lim; y = lim; x += Math.sign(x) * over * .35 * Math.abs(Math.cos(a)) * 2; }
      return [X + x, cy + y];
    };
    const arc = (r, a, b) => { const n = Math.max(6, Math.ceil(Math.abs(b - a) / .07)); for (let i = 0; i <= n; i++) g.lineTo(...pt(r, a + (b - a) * i / n)); };

    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(X, GY + 5, 92 + t.sink, 8, 0, 0, TAU); g.fill();
    g.fillStyle = '#12141a'; g.beginPath(); arc(R, 0, TAU); g.closePath(); g.fill();
    g.strokeStyle = '#4a5062'; g.lineWidth = 3;
    for (let i = 0; i < 40; i++) { const a = rot + i * TAU / 40; g.beginPath(); g.moveTo(...pt(R - 1, a)); g.lineTo(...pt(R - 8, a + .03)); g.stroke(); }

    const n = t.many ? 4 : 1;
    for (let q = 0; q < n; q++) {
      const a = rot + (t.many ? q * Q + .07 : 0), b = rot + (t.many ? (q + 1) * Q - .07 : TAU);
      const air = t.parts[q].reduce((x, y) => x + y) / t.parts[q].length;
      g.beginPath(); arc(R - 12, a, b);
      if (t.many) arc(RIM + 6, b, a); else { g.closePath(); g.moveTo(...pt(RIM + 6, 0)); arc(RIM + 6, TAU, 0); }
      g.closePath(); g.fillStyle = mix(EMPTY, FULL, air); g.fill('evenodd');
      // je ein Punkt pro Lage
      if (t.many) t.parts[q].forEach((p, l) => {
        const [x, y] = pt(87, rot + (q + .5) * Q + (l - 1) * .3);
        g.beginPath(); g.arc(x, y, 8, 0, TAU);
        g.fillStyle = p > .5 ? '#0b4be0' : '#ff6b2c'; g.fill();
        if (p <= .5) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - 3.5, y - 3.5); g.lineTo(x + 3.5, y + 3.5); g.moveTo(x + 3.5, y - 3.5); g.lineTo(x - 3.5, y + 3.5); g.stroke(); }
      });
    }
    // Felge
    g.fillStyle = '#c3cbdc'; g.beginPath(); g.arc(X, cy, RIM, 0, TAU); g.fill();
    g.fillStyle = '#7d879d';
    for (let i = 0; i < 5; i++) {
      const a = rot + i * TAU / 5;
      g.beginPath(); g.arc(X, cy, RIM - 8, a + .18, a + TAU / 5 - .18); g.arc(X, cy, 20, a + TAU / 5 - .4, a + .4, true); g.closePath(); g.fill();
    }
    g.fillStyle = '#12141a'; g.beginPath(); g.arc(X, cy, 8, 0, TAU); g.fill();

    if (flat && !still && Math.random() < dt * 40) t.sparks.push({ x: X - 10, y: GY - 3, vx: -140 - Math.random() * 260, vy: -30 - Math.random() * 150, t: 0 });
    t.sparks = t.sparks.filter(s => (s.t += dt) < .5);
    g.strokeStyle = '#ffd23c'; g.lineWidth = 3;
    for (const s of t.sparks) { s.vy += 500 * dt; s.x += s.vx * dt; s.y += s.vy * dt; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * .03, s.y - s.vy * .03); g.stroke(); }
    t.puffs = t.puffs.filter(p => (p.t += dt) < 1);
    for (const p of t.puffs) { p.x += p.vx * dt; p.y += p.vy * dt; g.fillStyle = `rgba(255,255,255,${.8 * (1 - p.t)})`; g.beginPath(); g.arc(p.x, p.y, p.r * (1 + 2 * p.t), 0, TAU); g.fill(); }
  };

  const gr = canvas($('graph'));
  const plot = () => {
    const { g, w, h, d } = gr;
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    g.strokeStyle = '#3a3e4a'; g.lineWidth = 1;
    [.12, .5, .88].forEach(y => { g.beginPath(); g.moveTo(0, h * y); g.lineTo(w, h * y); g.stroke(); });
    both.forEach((t, i) => {
      g.strokeStyle = i ? '#fff' : '#ff8a55'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath();
      t.hist.forEach((s, n) => g.lineTo(w - (t.hist.length - 1 - n) * w / 299, h * (.12 + .76 * Math.min(1.1, Math.max(-.1, (s - BASE) / (MAX - BASE))))));
      g.stroke();
    });
  };

  let first = false, wait = 0;
  loop($('b'), dt => {
    if (!still) {
      const s = speed();
      rot = mod(rot + s * dt / R, TAU); dist += s * dt;
      for (const o of things) {
        o.x -= s * dt;
        if (!o.hit && o.x <= X) { o.hit = true; both.forEach(t => { pierce(t, o.q); if (o.kind === 'hole') t.v -= 260; }); tell(); }
      }
      things = things.filter(o => o.x > -200);
      both.forEach(t => t.parts.forEach((p, q) => p.forEach((v, l) => { p[l] += ((t.open[q][l] ? 0 : 1) - v) * Math.min(1, dt * 5); })));
      if (endless && !things.some(o => !o.hit)) { if (left(B)) [0, 1, 2, 3].forEach(q => place('nail', q)); else endless = false; }
      // Ein Nagel zum Einstieg, falls noch niemand getippt hat
      if (!first && (wait += dt) > 1.2) { first = true; if (!test) $('nagel').click(); }
    }
    both.forEach(t => wheel(t, dt));
    if (still || (clock += dt) > 1 / 50) { clock = 0; both.forEach(t => { t.hist.push(t.sink); if (t.hist.length > 300) t.hist.shift(); }); }
    plot();
  });

  /* ---------- Aufbau in vier Schritten ---------- */
  const m = canvas($('model')), CX = 320, RX = 262, RY = 100, H = 62;
  const steps = [...document.querySelectorAll('.story li')];
  let step = 0, turn = .5, wall = 0, gap = H, hurt = 0, air = [];
  const pick = () => {
    const line = innerHeight * (innerWidth > 760 ? .5 : .68);
    let n = 0;
    steps.forEach((li, i) => { if (li.getBoundingClientRect().top < line) n = i; });
    if (n !== step) { step = n; steps.forEach((li, i) => li.classList.toggle('on', i === n)); }
  };
  loop($('model'), dt => {
    pick();
    const g = m.g, e = still ? 1 : Math.min(1, dt * 5);
    if (!still) turn = mod(turn + dt * .35, TAU);
    wall += ((step > 0 ? 1 : 0) - wall) * e;
    gap += ((step > 1 ? 164 : H) - gap) * e;
    if (step === 3 && hurt < .02 && !still) for (let i = 0; i < 26; i++) air.push({ n: i, vx: (Math.random() - .5) * 300, vy: -80 - Math.random() * 300, x: 0, y: 0, t: 0 });
    hurt += ((step === 3 ? 1 : 0) - hurt) * e;
    if (step === 3) hurt = Math.max(hurt, .03);
    g.setTransform(m.d * m.w / 640, 0, 0, m.d * m.w / 640, 0, 0); g.clearRect(0, 0, 640, 640);
    const ell = (r, y, a = 0, b = TAU, back = false) => g.ellipse(CX, y, RX * r, RY * r, 0, a, b, back);
    const yOf = l => 308 + (l - 1) * gap - H / 2;
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(CX, yOf(2) + H + 14, RX + 8, 86, 0, 0, TAU); g.fill();
    for (let l = 2; l >= 0; l--) {
      const y = yOf(l);
      const rub = g.createLinearGradient(CX - RX, 0, CX + RX, 0);
      rub.addColorStop(0, '#3a4052'); rub.addColorStop(.3, '#20232f'); rub.addColorStop(1, '#0c0e14');
      g.beginPath(); ell(1, y + H, 0, Math.PI); g.lineTo(CX - RX, y); ell(1, y, Math.PI, 0, true); g.closePath(); g.fillStyle = rub; g.fill();
      g.strokeStyle = '#05060a';
      for (let i = 0; i < 44; i++) {
        const a = mod(turn + i * TAU / 44, TAU), s = Math.sin(a);
        if (s < .06) continue;
        g.lineWidth = 1.5 + 4.5 * s; g.beginPath(); g.moveTo(CX + RX * Math.cos(a), y + RY * s + 11);
        g.lineTo(CX + RX * Math.cos(a + .05), y + RY * Math.sin(a + .05) + H - 11); g.stroke();
      }
      g.save(); g.beginPath(); ell(.46, y); g.clip(); g.beginPath(); ell(.46, y); ell(.46, y + H); g.fillStyle = '#8b93a7'; g.fill('evenodd'); g.restore();
      g.beginPath(); ell(1, y); g.moveTo(CX + RX * .46, y); ell(.46, y); g.fillStyle = '#3a4052'; g.fill('evenodd'); g.strokeStyle = '#6b748e'; g.lineWidth = 2; if (l === 0 || gap > H + 3) g.stroke();
      if (wall < .06) {
        // ein einziger, durchgehender Luftraum
        const hole = dy => { g.beginPath(); ell(.91, y + dy); g.moveTo(CX + RX * .55, y + dy); ell(.55, y + dy); };
        hole(0); g.fillStyle = '#12141c'; g.fill('evenodd'); g.save(); g.clip('evenodd'); hole(9); g.fillStyle = mix(FULL, FULL, 1); g.fill('evenodd'); g.restore();
      } else for (let q = 0; q < 4; q++) {
        const a = turn + q * Q, bad = l === 0 && q === 0 ? hurt : 0;
        const pocket = dy => { g.beginPath(); ell(.91, y + dy, a + .09 * wall - .002, a + Q - .09 * wall + .002); ell(.55, y + dy, a + Q - .15 * wall + .002, a + .15 * wall - .002, true); g.closePath(); };
        pocket(0); g.fillStyle = '#12141c'; g.fill();
        g.save(); g.clip(); pocket(9 + 13 * bad); g.fillStyle = mix(FULL, [70, 76, 92], bad); g.fill(); g.restore();
        if (bad > .3) {
          const x = CX + RX * .73 * Math.cos(a + Q / 2), z = y + RY * .73 * Math.sin(a + Q / 2) + 6;
          g.strokeStyle = '#ff6b2c'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 15, z - 9); g.lineTo(x + 15, z + 9); g.moveTo(x + 15, z - 9); g.lineTo(x - 15, z + 9); g.stroke(); g.lineCap = 'butt';
        }
      }
    }
    air = air.filter(p => (p.t += dt) < 1.1);
    const ax = CX + RX * .73 * Math.cos(turn + Q / 2), ay = yOf(0) + RY * .73 * Math.sin(turn + Q / 2);
    for (const p of air) { p.x += p.vx * dt; p.y += p.vy * dt; g.fillStyle = `rgba(150,180,245,${.8 * (1 - p.t / 1.1)})`; g.beginPath(); g.arc(ax + p.x, ay + p.y, 5 + 10 * p.t, 0, TAU); g.fill(); }
  });

  /* ---------- Einwegventil: Schnitt durch Hauptkammer und drei Lagen ---------- */
  const vc = canvas($('valve')), texts = [
    'Die Luft strömt in die Hauptkammer. Die Ventile öffnen und füllen von dort alle Kammern.',
    'Alle Kammern sind voll, die Ventile sind zu. Jede Kammer hält ihre Luft für sich.',
    'Die mittlere Kammer ist beschädigt und leer. Die Ventile der anderen Kammern bleiben zu, ihre Luft kann nicht zurückströmen.'];
  const box = [[62, 36, 142, 384], [176, 36, 590, 140], [176, 158, 590, 262], [176, 280, 590, 384]];
  const want = [12, 24, 24, 24], keep = 5;
  const cy = r => (box[r][1] + box[r][3]) / 2, inside = r => [box[r][0] + 14 + Math.random() * (box[r][2] - box[r][0] - 28), box[r][1] + 14 + Math.random() * (box[r][3] - box[r][1] - 28)];
  const vButtons = [...document.querySelectorAll('[data-s]')];
  let mode = 0, dots = [], flaps = [0, 0, 0, 0], vTime = 0, manual = false, pump = 0;
  const amount = r => dots.filter(o => o.r === r && !o.out).length;
  const dot = (r, x, y) => { const a = Math.random() * TAU; return { r, x, y, vx: Math.cos(a) * 55, vy: Math.sin(a) * 55, way: [], out: false }; };
  const fill = counts => { dots = counts.flatMap((n, r) => Array.from({ length: n }, () => dot(r, ...inside(r)))); };
  const show = s => {
    mode = s; vTime = 0; pump = 0;
    vButtons.forEach((b, i) => b.setAttribute('aria-pressed', i === s));
    $('vText').textContent = texts[s];
    if (still) fill(s === 2 ? [keep, 24, 0, 24] : want);
    else if (s === 0) dots = []; else fill(want);
  };
  vButtons.forEach((b, i) => { b.onclick = () => { manual = true; show(i); }; });
  loop($('valve'), dt => {
    if (still) { if (!dots.length) show(1); }
    else {
      vTime += dt; pump -= dt;
      if (!manual && vTime > [6.5, 3, 6.5][mode]) show((mode + 1) % 3);
      const send = r => {
        const o = dots.find(p => p.r === 0 && !p.way.length);
        if (o) { o.r = r; o.way = [[136, cy(r)], [200, cy(r)], inside(r)]; flaps[r] = 1; }
      };
      if (pump < 0) {
        pump = .055;
        if (mode === 0) {
          if (dots.length < 84) { const o = dot(0, 102, 410); o.way = [[102, 370], inside(0)]; dots.push(o); }
          const r = [1, 2, 3].filter(i => amount(i) < want[i]).sort((a, b) => amount(a) - amount(b))[0];
          if (r && amount(0) > 7) send(r);
        }
        if (mode === 2 && vTime > .5) {
          const o = dots.find(p => p.r === 2 && !p.way.length && !p.out);
          if (o) { o.out = true; o.way = [[575, cy(2)], [665, cy(2) + (Math.random() - .5) * 90]]; }
          // Auch die Hauptkammer gibt Luft ab, bis ihr Druck unter der Öffnungsschwelle liegt
          else if (amount(0) > keep) send(2);
        }
      }
      for (const o of dots) {
        if (o.way.length) {
          const [x, y] = o.way[0], dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy), s = 430 * dt;
          if (d <= s) { o.x = x; o.y = y; o.way.shift(); if (!o.way.length && o.out) o.gone = true; }
          else { o.x += dx / d * s; o.y += dy / d * s; }
        } else {
          const b = box[o.r]; o.x += o.vx * dt; o.y += o.vy * dt;
          if (o.x < b[0] + 9 || o.x > b[2] - 9) { o.vx *= -1; o.x = Math.min(b[2] - 9, Math.max(b[0] + 9, o.x)); }
          if (o.y < b[1] + 9 || o.y > b[3] - 9) { o.vy *= -1; o.y = Math.min(b[3] - 9, Math.max(b[1] + 9, o.y)); }
        }
      }
      dots = dots.filter(o => !o.gone);
      flaps = flaps.map(f => Math.max(0, f - dt * 3.5));
    }
    const g = vc.g, k = vc.w / 660;
    g.setTransform(vc.d * k, 0, 0, vc.d * k, 0, 0); g.clearRect(0, 0, 660, 440);
    g.fillStyle = '#12141a'; g.beginPath(); g.moveTo(40, 14); g.lineTo(580, 14); g.quadraticCurveTo(616, 14, 616, 50); g.lineTo(616, 370); g.quadraticCurveTo(616, 406, 580, 406); g.lineTo(40, 406); g.fill();
    box.forEach((b, r) => { g.fillStyle = mix([58, 64, 80], [205, 220, 255], Math.min(1, amount(r) / want[r])); g.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); });
    g.fillStyle = '#cddcff'; g.fillRect(94, 384, 16, 30);
    if (mode === 2) {
      g.fillStyle = '#3a4050'; g.fillRect(588, cy(2) - 11, 30, 22);
      g.fillStyle = '#ff6b2c'; g.beginPath(); g.moveTo(616, cy(2) - 24); g.lineTo(588, cy(2) - 11); g.lineTo(616, cy(2) - 11); g.moveTo(616, cy(2) + 24); g.lineTo(588, cy(2) + 11); g.lineTo(616, cy(2) + 11); g.fill();
    }
    for (let r = 1; r < 4; r++) {
      // Öffnung und Klappe, die nur zur Kammer hin aufgeht
      g.fillStyle = '#cddcff'; g.fillRect(141, cy(r) - 17, 36, 34);
      g.save(); g.translate(177, cy(r) - 22); g.rotate(-Math.min(1, flaps[r] * 1.6) * 1.05);
      g.fillStyle = '#ff6b2c'; g.fillRect(-4, 0, 9, 45); g.restore();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(177, cy(r) - 22, 6, 0, TAU); g.fill();
    }
    g.fillStyle = '#0b4be0';
    for (const o of dots) { g.beginPath(); g.arc(o.x, o.y, 6.5, 0, TAU); g.fill(); }
    g.font = '600 25px Archivo,Arial,sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
    const tag = (t, x, y) => { const w = g.measureText(t).width + 24; g.fillStyle = '#fff'; g.beginPath(); g.rect(x - w / 2, y - 19, w, 38); g.fill(); g.fillStyle = '#12141a'; g.fillText(t, x, y + 1); };
    [1, 2, 3].forEach(r => tag(mode === 2 && r === 2 && amount(2) < 4 ? 'leer' : amount(r) >= want[r] - 1 ? 'voll' : mode === 0 ? 'füllt sich' : 'verliert Luft', 400, cy(r)));
    g.save(); g.translate(102, 210); g.rotate(-Math.PI / 2); tag('Hauptkammer', 0, 0); g.restore();
  });
  show(still ? 1 : 0);

  const label = () => { $('pause').textContent = still ? 'Bewegung starten' : 'Bewegung anhalten'; };
  $('pause').onclick = () => { still = !still; if (still) { things = []; endless = false; } show(mode); label(); };
  label(); tell();
}
