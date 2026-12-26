// A draggable, zoomable globe drawn on a canvas. Countries that have cards are coloured in.
function makeGlobe({ letters, calm, onPick, onMiss }) {
  const pins = Object.values(Object.values(letters).reduce((m, L) => (m[L.country] ||= L, m), {}));
  const drawn = new Set(); // names that have a shape on the map; tiny countries only get a pin
  const wonders = new Set(Object.values(letters).filter(L => L.wonder).map(L => L.country));
  const byMap = Object.fromEntries(pins.map(L => [L.map, L]));
  const proj = d3.geoOrthographic().clipAngle(90).precision(.6);
  const graticule = d3.geoGraticule10();
  let world, cv, ctx, path, W = 0, H = 0, rot = [0, -20], k = 1, cur, hover, raf = 0, spin = false, flight, ro;
  const ptr = new Map();
  const img = {};
  const pic = key => { if (!img[key]) { img[key] = new Image(); img[key].onload = wake; img[key].src = `img/${key}.jpg`; } return img[key]; };
  const keyOf = L => Object.keys(letters).find(x => letters[x] === L);
  const front = p => d3.geoDistance(p, [-rot[0], -rot[1]]) < 1.45;

  function draw() {
    const R = Math.min(W, H) / 2 * .93;
    proj.translate([W / 2, H / 2]).scale(R * k).rotate(rot);
    const cut = k > 1 ? Math.min(R * k, Math.min(W, H) / 2) : R * k;
    ctx.clearRect(0, 0, W, H);
    ctx.save(); ctx.beginPath(); ctx.arc(W / 2, H / 2, Math.min(cut, R * 1.06), 0, 7); ctx.clip();
    const g = ctx.createRadialGradient(W * .38, H * .32, R * .1, W / 2, H / 2, R * 1.1);
    g.addColorStop(0, '#dfe9e6'); g.addColorStop(1, '#b7cbc9'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.lineWidth = 1; ctx.strokeStyle = '#ffffff80'; ctx.beginPath(); path(graticule); ctx.stroke();
    if (world) for (const f of world) {
      const L = byMap[f.properties.name];
      ctx.beginPath(); path(f);
      ctx.fillStyle = L && cur && L.country === cur.country ? '#b5667c' : L ? (hover === L ? '#93a375' : '#b9c59b') : '#f4f0da';
      ctx.fill(); ctx.strokeStyle = '#6b665980'; ctx.lineWidth = .7; ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath(); ctx.arc(W / 2, H / 2, Math.min(cut, R * 1.06), 0, 7); ctx.strokeStyle = '#4f5f3a'; ctx.lineWidth = 1; ctx.stroke();
    for (const L of pins) {
      if (cur && L.country === cur.country || !front(L.at)) continue;
      const [x, y] = proj(L.at); if (Math.hypot(x - W / 2, y - H / 2) > R * 1.02) continue;
      ctx.beginPath(); const r = Math.min(4.5, 1.9 + k * .8); ctx.arc(x, y, hover === L ? r + 2 : r, 0, 7); ctx.fillStyle = wonders.has(L.country) ? '#e8b84a' : '#f8f4e6'; ctx.fill(); ctx.lineWidth = Math.min(2, .8 + k * .4); ctx.strokeStyle = '#1b1a17'; ctx.stroke();
    }
    if (cur && front(cur.at)) {
      const [x, y] = proj(cur.at), i = pic(keyOf(cur)), w = Math.max(84, W * .17), h = w * .68;
      ctx.save(); ctx.translate(x, y); ctx.strokeStyle = '#1b1a17'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -18); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fillStyle = '#1b1a17'; ctx.fill();
      ctx.translate(0, -18 - h / 2); ctx.rotate(-.05);
      ctx.fillStyle = '#1b1a1733'; ctx.fillRect(-w / 2 - 2, -h / 2, w + 8, h + 6);
      ctx.fillStyle = '#fff9ee'; ctx.fillRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8);
      if (i.complete && i.naturalWidth) { const s = Math.min(i.naturalWidth / w, i.naturalHeight / h); ctx.drawImage(i, (i.naturalWidth - w * s) / 2, (i.naturalHeight - h * s) / 2, w * s, h * s, -w / 2, -h / 2, w, h); }
      ctx.restore();
    }
    if (hover && hover !== cur && front(hover.at)) {
      const [x, y] = proj(hover.at); ctx.font = "italic 400 18px 'EB Garamond',serif";
      const w = ctx.measureText(hover.country).width + 20, l = Math.max(2, Math.min(W - w - 2, x - w / 2));
      ctx.fillStyle = '#1b1a17'; ctx.beginPath(); ctx.rect(l, y - 40, w, 28); ctx.fill(); ctx.fillStyle = '#f8f4e6'; ctx.textBaseline = 'middle'; ctx.fillText(hover.country, l + 10, y - 25.5);
    }
  }
  let last = 0;
  function tick(t) {
    raf = 0; if (!cv?.isConnected) return;
    const dt = Math.min(50, t - last); last = t;
    if (flight) {
      flight.t = Math.min(1, flight.t + dt / 1100); const e = flight.t < .5 ? 4 * flight.t ** 3 : 1 - ((2 - 2 * flight.t) ** 3) / 2;
      const c = flight.go(e); rot = [-c[0], -c[1]]; k = flight.k0 + (flight.k1 - flight.k0) * e - Math.sin(e * Math.PI) * flight.dip;
      if (flight.t === 1) flight = null;
    } else if (spin) rot = [rot[0] + dt * .004, rot[1]];
    draw(); if (flight || spin) wake();
  }
  const wake = () => { if (!raf && cv?.isConnected) raf = requestAnimationFrame(tick); };
  function fly(L) {
    cur = L; spin = false; const from = [-rot[0], -rot[1]], to = [L.at[0], Math.max(-55, Math.min(62, L.at[1] + 6))];
    const go = d3.geoInterpolate(from, to), k1 = L.near || 1.25;
    if (calm()) { rot = [-to[0], -to[1]]; k = k1; flight = null; } else flight = { t: 0, go, k0: k, k1, dip: Math.min(.5, d3.geoDistance(from, to) * .2) };
    last = performance.now(); wake();
  }
  function zoom(f) { spin = false; flight = null; k = Math.max(1, Math.min(9, k * f)); wake(); }
  const at = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  function hit([x, y], r, tiny) {
    let best, bd = r;
    for (const L of pins) if (front(L.at) && !(tiny && drawn.has(L.map))) { const p = proj(L.at), q = Math.hypot(p[0] - x, p[1] - y); if (q < bd) { bd = q; best = L; } }
    return best;
  }
  function land([x, y]) {
    const R = Math.min(W, H) / 2 * .93 * Math.min(k, 1.06); if (Math.hypot(x - W / 2, y - H / 2) > R || !world) return;
    const p = proj.invert([x, y]); return world.find(f => d3.geoContains(f, p));
  }
  function listen() {
    let moved = 0, gap = 0;
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, at(e)); if (ptr.size === 1) moved = 0; spin = false; flight = null; cv.classList.add('drag'); gap = 0; };
    cv.onpointermove = e => {
      const p = at(e), o = ptr.get(e.pointerId);
      if (!o) { const f = land(p), h = hit(p, 9, true) || (f && byMap[f.properties.name]) || hit(p, 14); if (h !== hover) { hover = h; cv.classList.toggle('hit', !!h); wake(); } return; }
      ptr.set(e.pointerId, p);
      if (ptr.size === 2) { const [a, b] = [...ptr.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(g / gap); gap = g; moved = 99; return; }
      const dx = p[0] - o[0], dy = p[1] - o[1], s = 57.3 / proj.scale(); moved += Math.abs(dx) + Math.abs(dy);
      rot = [rot[0] + dx * s, Math.max(-85, Math.min(85, rot[1] - dy * s))]; wake();
    };
    cv.onpointerup = e => {
      const p = at(e); ptr.delete(e.pointerId); gap = 0; cv.classList.remove('drag');
      if (moved > 8 || ptr.size) return;
      const g = land(p), f = hit(p, 9, true) || (g && byMap[g.properties.name]) || hit(p, 14) || g;
      if (!f) return; const L = f.country ? f : byMap[f.properties.name];
      hover = null; L ? onPick(L.country) : onMiss(f.properties.name);
    };
    cv.onpointercancel = e => { ptr.delete(e.pointerId); gap = 0; cv.classList.remove('drag'); };
    cv.onpointerleave = () => { if (hover) { hover = null; wake(); } };
    cv.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); zoom(Math.exp(-e.deltaY * .01)); } }, { passive: false });
  }
  return {
    mount(canvas, L) {
      cv = canvas; ctx = cv.getContext('2d'); path = d3.geoPath(proj, ctx); ptr.clear(); hover = null; cur = L; k = 1; flight = null;
      rot = [-L.at[0], -Math.max(-40, Math.min(45, L.at[1]))]; spin = !calm();
      ro?.disconnect(); ro = new ResizeObserver(() => { const q = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * q; cv.height = H * q; ctx.setTransform(q, 0, 0, q, 0, 0); draw(); wake(); }); ro.observe(cv);
      listen(); last = performance.now();
      if (!world) fetch('vendor/countries.json').then(r => r.json()).then(t => { world = topojson.feature(t, t.objects.countries).features; world.forEach(f => drawn.add(f.properties.name)); wake(); }).catch(() => {});
      wake();
    },
    stop() { cancelAnimationFrame(raf); raf = 0; ro?.disconnect(); },
    fly, zoom,
  };
}
