// Draws img/atlas.jpg, the antique map across the top of every page.
// Run: node tools/build_atlas.js (needs Playwright, and the internet for the script font)
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const root = path.join(__dirname, '..'), vendor = f => path.join(root, 'vendor', f);
const W = 1600, H = 620;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1.6 });
  await p.setContent(`<link href="https://fonts.googleapis.com/css2?family=Pinyon+Script&family=EB+Garamond:ital@1&display=block" rel="stylesheet"><style>body{margin:0}svg{display:block}</style><div id="m"></div>`, { waitUntil: 'networkidle' });
  for (const f of ['d3-array.min.js', 'd3-geo.min.js', 'topojson-client.min.js']) await p.addScriptTag({ path: vendor(f) });
  await p.evaluate(async ({ world, W, H }) => {
    const proj = d3.geoNaturalEarth1().rotate([-12, 0]).scale(322).translate([W / 2, 470]).precision(.2), draw = d3.geoPath(proj);
    const geos = world.objects.countries.geometries, near = topojson.neighbors(geos), tint = [];
    geos.forEach((g, i) => { const used = near[i].map(n => tint[n]); tint[i] = [0, 1, 2, 3, 4].find(t => !used.includes(t)) ?? 0; });
    const inks = ['#8fa274', '#d59a68', '#c47f7f', '#cfae55', '#7f9aa3'], sea = '#e3e6d6', ink = '#6d6248';
    const land = draw(topojson.merge(world, geos));
    const ripples = [26, 19, 13, 8, 4].map((w, i) => `<path d="${land}" stroke="#7d9a97" stroke-opacity="${.3 + i * .13}" stroke-width="${w + 1.1}"/><path d="${land}" stroke="${sea}" stroke-width="${w}"/>`).join('');
    const shapes = geos.map((g, i) => { const d = draw(topojson.feature(world, g)); return d ? `<clipPath id="c${i}"><path d="${d}"/></clipPath><g clip-path="url(#c${i})"><path d="${d}" fill="#f6edd3"/><path d="${d}" fill="${inks[tint[i]]}" fill-opacity=".2" stroke="${inks[tint[i]]}" stroke-opacity=".75" stroke-width="11" filter="url(#soft)"/></g>` : ''; }).join('');
    const line = (...pts) => draw({ type: 'LineString', coordinates: pts });
    const NY = [-74, 41], LON = [0, 51], IST = [29, 41], DEL = [77, 28], TYO = [139, 36], SF = [-122, 38], RIO = [-43, -23], CAI = [31, 30], SYD = [151, -34];
    const routes = [[SF, NY], [NY, LON], [LON, IST], [IST, DEL], [DEL, TYO], [LON, RIO], [IST, CAI], [DEL, SYD]].map(r => line(...r)).join('');
    const towns = [NY, LON, IST, DEL, TYO, SF, CAI].map(c => { const [x, y] = proj(c); return `<circle cx="${x}" cy="${y}" r="3.4" fill="#f8f4e6" stroke="#a4506a" stroke-width="1.6"/>`; }).join('');
    const rose = (x, y, r) => `<g transform="translate(${x} ${y})" stroke="${ink}" stroke-width=".8"><circle r="${r * .62}" fill="none"/><circle r="${r * .56}" fill="none"/>` +
      [[45, .55], [0, 1]].map(([a, k]) => [0, 90, 180, 270].map(t => `<g transform="rotate(${a + t})"><path d="M0 0L${-r * .13} ${-r * .13}L0 ${-r * k}Z" fill="#f8f4e6"/><path d="M0 0L${r * .13} ${-r * .13}L0 ${-r * k}Z" fill="${k === 1 ? '#a4506a' : ink}"/></g>`).join('')).join('') +
      `</g><text x="${x}" y="${y - r - 6}" font-size="17" font-family="EB Garamond" font-style="italic" fill="${ink}" text-anchor="middle">N</text>`;
    const label = (id, d, t, s) => `<path id="${id}" d="${d}" fill="none"/><text font-family="Pinyon Script" font-size="${s}" fill="#4f6f70" letter-spacing="2"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${t}</textPath></text>`;
    document.getElementById('m').innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <filter id="soft"><feGaussianBlur stdDeviation="2.6"/></filter>
      <filter id="paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .016" numOctaves="5" seed="8"/><feColorMatrix values="0 0 0 0 .55  0 0 0 0 .42  0 0 0 0 .22  .9 .5 0 0 -.52"/></filter>
      <rect width="${W}" height="${H}" fill="${sea}"/>
      <g fill="none" stroke-linejoin="round">${ripples}</g>
      <path d="${draw(d3.geoGraticule().step([15, 15])())}" fill="none" stroke="#7d9a97" stroke-opacity=".5" stroke-width=".7"/>
      ${shapes}
      <path d="${draw(topojson.mesh(world, world.objects.countries, (a, b) => a !== b))}" fill="none" stroke="${ink}" stroke-width=".7" stroke-dasharray="3 1.5"/>
      <path d="${land}" fill="none" stroke="${ink}" stroke-width="1"/>
      <path d="${routes}" fill="none" stroke="#a4506a" stroke-width="1.7" stroke-dasharray="1 5" stroke-linecap="round"/>${towns}
      ${label('l1', 'M25 262Q95 236 175 262', 'Pacific', 34)}${label('l2', 'M500 312Q585 284 670 316', 'Atlantic', 32)}${label('l3', 'M1040 505Q1130 475 1220 510', 'Indian Ocean', 32)}${label('l4', 'M1375 330Q1460 300 1570 340', 'Pacific', 34)}
      ${rose(150, 350, 52)}
      <rect width="${W}" height="${H}" filter="url(#paper)" opacity=".5"/></svg>`;
    await document.fonts.ready;
  }, { world: JSON.parse(fs.readFileSync(vendor('countries.json'))), W, H });
  await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(root, 'img/atlas.jpg'), type: 'jpeg', quality: 80 });
  await b.close();
})();
