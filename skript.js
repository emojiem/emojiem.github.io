{
  const $ = id => document.getElementById(id);
  const TAU = Math.PI * 2;
  let still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Zeichnet nur, solange das Element sichtbar ist
  const loop = (el, frame) => {
    let seen = false, last = 0, id = 0;
    const tick = t => {
      frame(Math.min((t - last) / 1000, .05));
      last = t;
      id = seen ? requestAnimationFrame(tick) : 0;
    };
    const io = new IntersectionObserver(es => {
      seen = es[es.length - 1].isIntersecting;
      if (seen && !id) { last = performance.now(); id = requestAnimationFrame(tick); }
    });
    io.observe(el);
  };
  // Leinwand scharf halten; gezeichnet wird in festen Koordinaten (w breit)
  const canvas = (el, w) => {
    const g = el.getContext('2d');
    const fit = () => {
      const d = Math.min(devicePixelRatio || 1, 2);
      el.width = el.clientWidth * d; el.height = el.clientHeight * d;
      g.setTransform(el.width / w, 0, 0, el.width / w, 0, 0);
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el); fit();
    return g;
  };
  const at = (el, e, w) => {
    const b = el.getBoundingClientRect(), k = w / b.width;
    return [(e.clientX - b.left) * k, (e.clientY - b.top) * k];
  };

  /* ---------- Reifen: drei Lagen mit je vier Kammern ---------- */
  const tyre = $('tyre'), g = canvas(tyre, 640);
  const CX = 320, RX = 262, RY = 100, H = 62;
  const names = ['Obere', 'Mittlere', 'Untere'];
  const cells = Array.from({ length: 12 }, (_, i) => ({ l: i / 4 | 0, q: i % 4, air: 1, off: false }));
  const bump = [0, 0, 0].map(() => ({ y: 0, v: 0 }));
  let turn = .5, spin = 3.2, gap = H, gapV = 0, puffs = [], focus = -1, drag = null;

  const layerY = l => 308 + (l - 1) * gap - H / 2 + bump[l].y;
  const ell = (r, y, a = 0, b = TAU, back = false) => g.ellipse(CX, y, RX * r, RY * r, 0, a, b, back);
  const pocket = (q, y) => {
    const a = turn + q * TAU / 4;
    g.beginPath();
    ell(.91, y, a + .09, a + TAU / 4 - .09);
    ell(.55, y, a + TAU / 4 - .15, a + .15, true);
    g.closePath();
  };
  const mix = (a, b, k) => `rgb(${a.map((n, i) => Math.round(n + (b[i] - n) * k))})`;

  const drawLayer = l => {
    const y = layerY(l);
    // Lauffläche mit Profil, das sich mitdreht
    const rub = g.createLinearGradient(CX - RX, 0, CX + RX, 0);
    rub.addColorStop(0, '#343949'); rub.addColorStop(.3, '#1d202b'); rub.addColorStop(1, '#0c0e14');
    g.beginPath(); ell(1, y + H, 0, Math.PI); g.lineTo(CX - RX, y); ell(1, y, Math.PI, 0, true); g.closePath();
    g.fillStyle = rub; g.fill();
    g.strokeStyle = '#05060a';
    for (let i = 0; i < 44; i++) {
      const a = (turn + i * TAU / 44) % TAU, s = Math.sin(a), c = Math.cos(a);
      if (s < .06) continue;
      g.lineWidth = 1.5 + 4.5 * s;
      g.beginPath();
      g.moveTo(CX + RX * c, y + RY * s + 11);
      g.lineTo(CX + RX * Math.cos(a + .05), y + RY * Math.sin(a + .05) + H - 11);
      g.stroke();
    }
    // Innenwand der Nabe
    g.save();
    g.beginPath(); ell(.46, y); g.clip();
    g.beginPath(); ell(.46, y); ell(.46, y + H); g.fillStyle = '#8b93a7'; g.fill('evenodd');
    g.restore();
    g.beginPath(); ell(1, y); g.moveTo(CX + RX * .46, y); ell(.46, y);
    g.fillStyle = '#323745'; g.fill('evenodd');
    g.strokeStyle = '#59617a'; g.lineWidth = 2; g.stroke();

    for (const c of cells) if (c.l === l) {
      pocket(c.q, y); g.fillStyle = '#12141c'; g.fill();
      g.save(); g.clip();
      g.translate(0, 9 + 13 * (1 - c.air));
      pocket(c.q, y); g.fillStyle = mix([43, 47, 58], [230, 238, 255], c.air); g.fill();
      g.restore();
      pocket(c.q, y);
      const on = cells.indexOf(c) === focus;
      g.strokeStyle = on ? '#ff6b2c' : '#0b0d13'; g.lineWidth = on ? 6 : 2; g.stroke();
      if (c.air < .5) {
        const [x, z] = mid(c);
        g.strokeStyle = '#ff6b2c'; g.lineWidth = 7; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x - 14, z - 8); g.lineTo(x + 14, z + 8); g.moveTo(x + 14, z - 8); g.lineTo(x - 14, z + 8); g.stroke();
        g.lineCap = 'butt';
      }
    }
  };
  const mid = c => {
    const a = turn + (c.q + .5) * TAU / 4;
    return [CX + RX * .73 * Math.cos(a), layerY(c.l) + RY * .73 * Math.sin(a) + 6];
  };

  const alive = () => cells.filter(c => !c.off).length;
  loop(tyre, dt => {
    // Drehung: ruhiges Rollen, Wischen gibt Schwung
    const cruise = still ? 0 : .12 + .03 * alive();
    if (!drag) { spin += (cruise - spin) * Math.min(1, dt * 1.3); turn = (turn + spin * dt + TAU) % TAU; }
    // Beim Scrollen fügen sich die Lagen wieder zu einem Reifen zusammen
    const p = Math.min(1, Math.max(0, scrollY / (innerHeight * .55)));
    const goal = 164 - (164 - H) * p;
    if (still) gap = goal;
    else { gapV += ((goal - gap) * 38 - gapV * 7) * dt; gap = Math.max(H, gap + gapV * dt); }
    bump.forEach(b => { b.v += (-b.y * 160 - b.v * 9) * dt; b.y += b.v * dt; });
    cells.forEach(c => { c.air += ((c.off ? 0 : 1) - c.air) * Math.min(1, dt * (still ? 60 : 6)); });

    g.clearRect(0, 0, 640, 640);
    g.fillStyle = 'rgba(0,0,0,.22)';
    g.beginPath(); g.ellipse(CX, layerY(2) + H + 18, RX + 8, 88, 0, 0, TAU); g.fill();
    for (let l = 2; l >= 0; l--) drawLayer(l);

    puffs = puffs.filter(f => (f.t += dt) < f.life);
    for (const f of puffs) {
      f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= .97; f.vy *= .97;
      g.fillStyle = `rgba(255,255,255,${.75 * (1 - f.t / f.life)})`;
      g.beginPath(); g.arc(f.x, f.y, f.r * (1 + 2.5 * f.t / f.life), 0, TAU); g.fill();
    }
  });

  const count = $('count'), reset = $('reset'), keys = $('keys');
  const update = () => {
    count.textContent = `${alive()} von 12`;
    reset.disabled = alive() === 12;
    [...keys.children].forEach((b, i) => b.setAttribute('aria-pressed', cells[i].off));
  };
  const toggle = i => {
    const c = cells[i];
    c.off = !c.off;
    if (c.off && !still) {
      const [x, y] = mid(c);
      for (let n = 0; n < 26; n++) puffs.push({ x, y, vx: (Math.random() - .5) * 340, vy: -80 - Math.random() * 330, r: 3 + Math.random() * 7, t: 0, life: .5 + Math.random() * .8 });
      bump[c.l].v += 210; spin *= .2;
    }
    // Der Knopf zum Stresstest hüpft bei jedem Loch mit
    if (c.off && !still) $('more').animate([{ translate: '0 0' }, { translate: '0 -12px' }, { translate: '0 0' }, { translate: '0 -5px' }, { translate: '0 0' }], { duration: 650, delay: 250 });
    update();
  };
  cells.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.id = `kammer-${i + 1}`;
    b.textContent = `${names[c.l]} Lage, Kammer ${c.q + 1} durchstechen`;
    b.onclick = () => toggle(i);
    b.onfocus = () => { focus = i; };
    b.onblur = () => { focus = -1; };
    keys.append(b);
  });
  reset.onclick = () => {
    cells.forEach(c => { c.off = false; });
    if (!still) { bump.forEach((b, i) => { b.v -= 130 + i * 40; }); spin = 5; }
    update();
  };
  const hit = (x, y) => {
    const cell = (l, u, v) => l * 4 + Math.floor(((Math.atan2(v, u) - turn) % TAU + TAU) % TAU / (TAU / 4)) % 4;
    for (let l = 0; l < 3; l++) {
      const u = (x - CX) / RX, v = (y - layerY(l)) / RY, r = Math.hypot(u, v);
      if (r < .46) continue;
      if (r <= 1) return cell(l, u, v);
      // Treffer auf der Lauffläche: Kammer dahinter
      if (Math.abs(u) <= 1 && v > 0 && y < layerY(l) + H + RY * Math.sqrt(1 - u * u)) return cell(l, u, Math.sqrt(1 - u * u));
    }
    return -1;
  };
  tyre.addEventListener('pointerdown', e => {
    const [x, y] = at(tyre, e, 640);
    drag = { x, far: 0, cell: hit(x, y), t: e.timeStamp };
    tyre.setPointerCapture(e.pointerId);
  });
  tyre.addEventListener('pointermove', e => {
    if (!drag) return;
    const [x] = at(tyre, e, 640), d = x - drag.x, dt = Math.max(8, e.timeStamp - drag.t) / 1000;
    drag.far += Math.abs(d); drag.x = x; drag.t = e.timeStamp;
    if (drag.far > 8) { turn = (turn - d / 190 + TAU) % TAU; spin = Math.max(-9, Math.min(9, -d / 190 / dt)); }
  });
  tyre.addEventListener('pointerup', () => {
    if (drag && drag.far <= 8 && drag.cell >= 0) toggle(drag.cell);
    drag = null;
  });
  tyre.addEventListener('pointercancel', () => { drag = null; });

  /* ---------- Radar ---------- */
  const radar = $('radar'), k = canvas(radar, 640);
  const OX = 320, OY = 366, R = 330;
  const things = [{ a: .62, d: .72, w: .1 }, { a: 1.75, d: .5, w: .08 }, { a: 2.5, d: .8, w: .13 }];
  let beam = .3, way = 1, guest = null, trail = [], said = 0;
  const probe = a => {
    let d = 1;
    for (const o of guest ? [...things, guest] : things) if (Math.abs(o.a - a) < o.w) d = Math.min(d, o.d);
    return d;
  };
  loop(radar, dt => {
    if (still) trail = Array.from({ length: 158 }, (_, i) => ({ a: i / 50, d: probe(i / 50), t: .5 }));
    else {
      const from = beam;
      beam += way * dt * 1.15;
      if (beam > Math.PI) { beam = Math.PI; way = -1; }
      if (beam < 0) { beam = 0; way = 1; }
      for (let a = from; Math.abs(a - beam) > .004; a += Math.sign(beam - a) * Math.min(.012, Math.abs(beam - a))) trail.push({ a, d: probe(a), t: 0 });
      trail = trail.filter(s => (s.t += dt) < 2.2);
    }
    k.clearRect(0, 0, 640, 384);
    const ray = (a, r0, r1) => { k.beginPath(); k.moveTo(OX + Math.cos(a) * r0 * .94, OY - Math.sin(a) * r0); k.lineTo(OX + Math.cos(a) * r1 * .94, OY - Math.sin(a) * r1); k.stroke(); };
    k.lineWidth = 5;
    for (const s of trail) {
      const o = 1 - s.t / 2.2;
      k.strokeStyle = `rgba(40,220,80,${.42 * o * o})`; ray(s.a, 0, R * s.d);
      if (s.d < 1) { k.strokeStyle = `rgba(255,60,50,${.9 * o})`; ray(s.a, R * s.d, R); }
    }
    k.strokeStyle = '#3f9a4e'; k.lineWidth = 1.5;
    for (let i = 1; i < 5; i++) { k.beginPath(); k.ellipse(OX, OY, R * .94 * i / 4, R * i / 4, 0, Math.PI, TAU); k.stroke(); }
    for (let i = 0; i < 7; i++) ray(i * Math.PI / 6, 0, R);
    if (!still) { k.strokeStyle = '#a6ffb0'; k.lineWidth = 4; ray(beam, 0, R * probe(beam)); }
    if ((said += dt) > .12 && !still) {
      said = 0;
      const d = probe(beam);
      $('angle').textContent = `Winkel ${Math.round(beam * 180 / Math.PI)}°`;
      $('dist').textContent = d < 1 ? `Hindernis bei ${Math.round(d * 40)} cm` : 'Kein Hindernis';
    }
  });
  const spot = e => {
    const [x, y] = at(radar, e, 640), dx = (x - OX) / .94, dy = OY - y, d = Math.hypot(dx, dy) / R;
    guest = d < 1 && dy > 0 ? { a: Math.atan2(dy, dx), d: Math.max(.08, d), w: .09 } : null;
  };
  radar.addEventListener('pointermove', spot);
  radar.addEventListener('pointerdown', spot);
  radar.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') guest = null; });

  /* ---------- Motor: läuft an, stottert, geht aus ---------- */
  const engine = $('engine'), start = $('start');
  engine.innerHTML = `
    <g id="shake">
    <g fill="#c9d6f7"><path d="M138 34h124v14H138zM128 56h30v10h-30zM128 74h30v10h-30zM128 92h30v10h-30zM128 110h30v10h-30zM242 56h30v10h-30zM242 74h30v10h-30zM242 92h30v10h-30zM242 110h30v10h-30z"/><path d="M191 12h18v36h-18z" fill="#fff"/></g>
    <path d="M152 44h96v108a72 72 0 1 1-96 0z" fill="#12141a" stroke="#fff" stroke-width="8"/>
    <path id="fire" d="M157 49h86v26q-43 22-86 0z" fill="#ff6b2c" opacity="0"/>
    <g id="crank"><circle cx="200" cy="214" r="46" fill="#8ba6ec"/><path d="M154 214a46 46 0 0 0 92 0z" fill="#5674c4"/></g>
    <path id="rod" stroke="#fff" stroke-width="14" stroke-linecap="round"/>
    <g id="piston"><path d="M158-28h84v42h-84z" fill="#eef2ff"/><path d="M220-28h22v42h-22z" fill="#b9c8ef"/><path d="M158-19h84M158-11h84" stroke="#12141a" stroke-width="3"/><circle cx="200" r="7" fill="#12141a"/></g>
    <circle id="pin" r="8" fill="#ff6b2c"/><circle cx="200" cy="214" r="9" fill="#12141a"/></g>
    <g id="smoke" fill="#fff"></g>
    <g fill="#fff" font-size="16" font-family="Archivo,Arial,sans-serif"><text x="296" y="112">Kolben</text><text x="296" y="172">Pleuel</text><text x="296" y="236">Kurbelwelle</text></g>
    <path d="M290 107h-44M290 167h-66M290 231h-50" stroke="#fff" stroke-width="1.5"/>`;
  let crank = .7, rate = 0, ran = -1, auto = false, smoke = [], next = 0;
  const pose = () => {
    const x = 200 + 26 * Math.sin(crank), y = 214 - 26 * Math.cos(crank);
    const py = y - Math.sqrt(84 * 84 - (x - 200) ** 2);
    $('crank').setAttribute('transform', `rotate(${crank * 360 / TAU} 200 214)`);
    $('rod').setAttribute('d', `M200 ${py}L${x} ${y}`);
    $('piston').setAttribute('transform', `translate(0 ${py})`);
    $('pin').setAttribute('cx', x); $('pin').setAttribute('cy', y);
  };
  pose();
  const go = () => { ran = 0; start.disabled = true; start.textContent = 'Läuft …'; };
  start.onclick = go;
  loop(engine, dt => {
    if (!auto && !still) { auto = true; go(); }
    if (ran >= 0) {
      ran += dt;
      // 0–6 s laufen, 6–8,5 s stottern, dann Stillstand
      const want = ran < 6 ? 15 : ran < 8.5 ? (Math.sin(ran * 11) > 0 ? 9 : 2) : 0;
      rate += (want - rate) * Math.min(1, dt * 3);
      if (ran > 8.5 && rate < .4) { ran = -1; rate = 0; start.disabled = false; start.textContent = 'Wieder aus. Noch mal starten'; }
      if (still && ran < 0) smoke = [];
      crank = (crank + rate * dt) % TAU;
      pose();
      const boom = crank < 1.1 && rate > 3 ? 1 - crank / 1.1 : 0;
      $('fire').setAttribute('opacity', boom);
      $('shake').setAttribute('transform', still ? '' : `translate(${(Math.sin(crank * 2) * rate * .09).toFixed(2)} ${(Math.cos(crank) * rate * .07).toFixed(2)})`);
      if ((next -= dt) < 0 && ran > .5 && !still) { next = ran > 6 ? .09 : .22; smoke.push({ x: 128, y: 150, r: 4, t: 0 }); }
    } else $('fire').setAttribute('opacity', 0);
    smoke = smoke.filter(s => (s.t += dt) < 1.8);
    smoke.forEach(s => { s.x -= 42 * dt; s.y -= 30 * dt; s.r += 11 * dt; });
    $('smoke').innerHTML = smoke.map(s => `<circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${s.r.toFixed(1)}" opacity="${(.5 * (1 - s.t / 1.8)).toFixed(2)}"/>`).join('');
  });

  /* ---------- Alles anhalten ---------- */
  const pause = $('pause');
  const label = () => {
    document.documentElement.classList.toggle('still', still); pause.textContent = still ? 'Bewegung starten' : 'Bewegung anhalten'; pause.removeAttribute('aria-pressed'); };
  pause.onclick = () => { still = !still; label(); };
  label(); update();
}
