// Draws img/atlas.svg, the faded map across the top of every page. Run: node tools/build_atlas.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, 'vendor', f), 'utf8');
const box = {}; box.self = box.globalThis = box; vm.createContext(box);
for (const f of ['d3-array', 'd3-geo', 'topojson-client']) vm.runInContext(read(fs.readdirSync(path.join(root, 'vendor')).find(n => n.startsWith(f))), box);
const { d3, topojson } = box, world = JSON.parse(read('countries.json'));
const W = 1440, H = 330, TOP = 76; // 4px a degree, 76N to 6S
const proj = d3.geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, TOP * 4]).clipExtent([[0, 0], [W, H]]).precision(.3);
const draw = d3.geoPath(proj), short = d => d.replace(/\d+\.\d+/g, n => (+n).toFixed(1));
const geos = world.objects.countries.geometries, near = topojson.neighbors(geos), tint = [];
geos.forEach((g, i) => { const used = near[i].map(n => tint[n]); tint[i] = [0, 1, 2, 3, 4].find(t => !used.includes(t)) ?? 0; });
const inks = ['#b9c59b', '#e6c9a0', '#dfb0ac', '#ece0ae', '#b7bfcf'];
const land = inks.map((c, t) => `<path fill="${c}" d="${short(geos.map((g, i) => tint[i] === t && draw(topojson.feature(world, g)) || '').join(''))}"/>`).join('\n');
fs.writeFileSync(path.join(root, 'img/atlas.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#d3e2df"/>
<path fill="none" stroke="#8fa9a6" stroke-width=".6" d="${short(draw(d3.geoGraticule().step([15, 15])()))}"/>
<g stroke="#7d765f" stroke-width=".6" stroke-linejoin="round">${land}</g></svg>
`);
