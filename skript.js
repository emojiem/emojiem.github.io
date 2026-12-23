{
  // Reifen: drei Lagen mit je vier Kammern, perspektivisch gezeichnet
  const cx = 320, RX = 270, RY = 104, H = 62;
  const pt = (r, deg, cy) => {
    const a = deg * Math.PI / 180;
    return [cx + RX * r * Math.cos(a), cy + RY * r * Math.sin(a)].map(n => n.toFixed(1)).join(' ');
  };
  const ring = (r, cy) => `M${pt(r, 0, cy)}A${RX * r} ${RY * r} 0 1 1 ${pt(r, 180, cy)}A${RX * r} ${RY * r} 0 1 1 ${pt(r, 0, cy)}Z`;
  const pocket = (q, cy) => {
    const a = q * 90 + 5, b = q * 90 + 85, o = .91, i = .55;
    return `M${pt(o, a, cy)}A${RX * o} ${RY * o} 0 0 1 ${pt(o, b, cy)}L${pt(i, b - 3, cy)}A${RX * i} ${RY * i} 0 0 0 ${pt(i, a + 3, cy)}Z`;
  };
  const places = ['vorne rechts', 'vorne links', 'hinten links', 'hinten rechts'];
  const layers = ['Untere', 'Mittlere', 'Obere'];

  const layer = (cy, l) => {
    const left = cx - RX, right = cx + RX, r = .46;
    let s = `<path d="M${left} ${cy}v${H}A${RX} ${RY} 0 0 0 ${right} ${cy + H}V${cy}Z" fill="url(#rubber)"/>`;
    // Profilrillen auf der Lauffläche
    for (let d = 8; d < 180; d += 8) {
      const [x, y] = pt(1, d, cy).split(' ').map(Number);
      s += `<path d="M${x} ${y + 12}l${(-6 * Math.cos(d * Math.PI / 180)).toFixed(1)} ${H - 22}" stroke="#05060a" stroke-width="${(2 + 4 * Math.sin(d * Math.PI / 180)).toFixed(1)}"/>`;
    }
    // Innenwand der Nabenöffnung (hinten sichtbar)
    s += `<clipPath id="h${l}"><path d="${ring(r, cy)}"/></clipPath><path clip-path="url(#h${l})" fill="#8b93a7" fill-rule="evenodd" d="${ring(r, cy)}${ring(r, cy + H)}"/>`;
    s += `<path d="${ring(1, cy)}${ring(r, cy)}" fill="#323745" fill-rule="evenodd" stroke="#59617a" stroke-width="2"/>`;
    for (let q = 0; q < 4; q++) {
      const id = `p${l}${q}`, d = pocket(q, cy);
      const [x, y] = pt(.73, q * 90 + 45, cy + 6).split(' ').map(Number);
      s += `<g class="ch" role="button" tabindex="0" aria-pressed="false" aria-label="${layers[l]} Lage, Kammer ${places[q]} durchstechen">
        <clipPath id="${id}"><path d="${d}"/></clipPath>
        <path d="${d}" fill="#161922"/><g clip-path="url(#${id})"><path class="air" d="${d}" transform="translate(0 12)"/></g>
        <path class="rim" d="${d}" fill="none" stroke="#0b0d13" stroke-width="2"/>
        <path class="flat" d="M${x - 15} ${y - 9}l30 18m0-18l-30 18" stroke="#ff6b2c" stroke-width="7" stroke-linecap="round"/></g>`;
    }
    return s;
  };

  const tyre = document.getElementById('tyre');
  tyre.innerHTML = `<defs><linearGradient id="rubber"><stop stop-color="#2c3040"/><stop offset=".3" stop-color="#1d202b"/><stop offset="1" stop-color="#0c0e14"/></linearGradient></defs>
    <ellipse cx="320" cy="546" rx="276" ry="90" fill="#000" opacity=".22"/>` + [462, 288, 114].map(layer).join('');

  const chambers = [...tyre.querySelectorAll('.ch')];
  const count = document.getElementById('count'), reset = document.getElementById('reset');
  const update = () => {
    const n = chambers.filter(c => !c.classList.contains('off')).length;
    count.textContent = `${n} von 12`;
    reset.disabled = n === 12;
  };
  const toggle = c => { c.setAttribute('aria-pressed', c.classList.toggle('off')); update(); };
  chambers.forEach(c => {
    c.addEventListener('click', () => toggle(c));
    c.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(c); }
    });
  });
  reset.addEventListener('click', () => {
    chambers.forEach(c => { c.classList.remove('off'); c.setAttribute('aria-pressed', 'false'); });
    update();
  });

  // Motorschema
  document.getElementById('engine').innerHTML = `
    <g fill="#c9d6f7"><path d="M138 34h124v14H138zM128 56h30v10h-30zM128 74h30v10h-30zM128 92h30v10h-30zM128 110h30v10h-30zM242 56h30v10h-30zM242 74h30v10h-30zM242 92h30v10h-30zM242 110h30v10h-30z"/><path d="M191 12h18v44h-18z" fill="#fff"/></g>
    <path d="M152 44h96v104a70 70 0 1 1-96 0z" fill="#12141a" stroke="#fff" stroke-width="8"/>
    <circle cx="200" cy="206" r="50" fill="#8ba6ec"/><path d="M200 206l-46 20a50 50 0 0 0 92 0z" fill="#5674c4"/>
    <path d="M200 106L224 184" stroke="#fff" stroke-width="15" stroke-linecap="round"/>
    <path d="M159 78h82v48h-82z" fill="#eef2ff"/><path d="M218 78h23v48h-23z" fill="#b9c8ef"/><path d="M159 88h82M159 97h82" stroke="#12141a" stroke-width="3"/>
    <circle cx="200" cy="110" r="7" fill="#12141a"/><circle cx="224" cy="184" r="8" fill="#ff6b2c"/><circle cx="200" cy="206" r="9" fill="#12141a"/>
    <g fill="#fff" font-size="16" font-family="Archivo,Arial,sans-serif"><text x="292" y="92">Kolben</text><text x="292" y="172">Pleuel</text><text x="292" y="236">Kurbelwelle</text></g>
    <path d="M286 87h-42M286 167h-60M286 231h-44" stroke="#fff" stroke-width="1.5"/>`;
}
