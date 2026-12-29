{
// When shown inside claude.ai the page can't see its own public address, so it is written here.
const CLAUDE_URL = 'https://claude.ai/artifact/K2Reeg9CkPsoBYKKHwqubM';

const LETTERS = self.POSTMARKED_CARDS; // every card lives in letters.js
// Retired cards can no longer be picked, but letters already written on them still open.
const CARDS = Object.fromEntries(Object.entries(LETTERS).filter(([, L]) => !L.retired));
const COUNTRIES = {};
for (const k in CARDS) (COUNTRIES[LETTERS[k].country] ||= []).push(k);
for (const c in COUNTRIES) COUNTRIES[c].sort((a, b) => !!LETTERS[a].wonder - !!LETTERS[b].wonder); // everyday cards first
const NAMES = Object.keys(COUNTRIES).sort((a, b) => a.localeCompare(b));
const REGIONS = [...new Set(NAMES.map(n => LETTERS[COUNTRIES[n][0]].region))].sort();
const plain = t => t.normalize('NFD').replace(/[^a-z ]/gi, '').toLowerCase();
let region;
const FONTS = [
  ['Homemade Apple', 17], ['Caveat', 25], ['Reenie Beanie', 29], ['La Belle Aurore', 24],
  ['Pinyon Script', 26], ['Gaegu', 23], ['Special Elite', 17], ['EB Garamond', 21],
];
const INKS = [['Black', '#1f1d1a'], ['Navy', '#2a3a72'], ['Oxblood', '#8a2323'], ['Forest', '#2f5538'], ['Plum', '#6d3a68']];
const STAMPS = [['sakura', 'Blossom'], ['lily', 'Lily'], ['lace', 'Lace'], ['bunny', 'Bunny'], ['pagoda', 'Pagoda'],
  ['ghar', 'Green dome'], ['mosque', 'Mosque'], ['hood', 'Mountain'], ['rose', 'Rhododendron'], ['', 'Same as the card']];
// A song is kept as 's:track:<id>' (Spotify) or 'y:<id>' (YouTube), never as a raw address.
const SONG = /^(s:(track|album|playlist|episode):[A-Za-z0-9]{22}|y:[\w-]{11})$/;
const OWN = 9, MAX = 1500, KEY = 'digiletter-draft';

const app = document.getElementById('app');
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, calm() ? 0 : ms));
const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const fresh = () => ({ letter: 'sakura', font: 0, ink: 0, stamp: OWN, to: '', from: '', date: today(), msg: '', song: '' });

let d = fresh();
try { d = clean({ ...d, ...JSON.parse(localStorage.getItem(KEY)), date: today() }); } catch {}
const current = x => (Object.hasOwn(CARDS, x.letter) ? x : { ...x, letter: (COUNTRIES[LETTERS[x.letter].country] || ['sakura'])[0] });
d = current(d);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {} };

// Everything arriving from a link or storage is checked here before it is shown.
function clean(x) {
  const n = (v, len) => Number.isInteger(v) && v >= 0 && v < len ? v : 0;
  const s = (v, len) => typeof v === 'string' ? v.slice(0, len) : '';
  return { letter: Object.hasOwn(LETTERS, x.letter) ? x.letter : 'sakura', font: n(x.font, FONTS.length), ink: n(x.ink, INKS.length),
    stamp: n(x.stamp, STAMPS.length), to: s(x.to, 40), from: s(x.from, 40), date: s(x.date, 24), msg: s(x.msg, MAX), song: SONG.test(x.song) ? x.song : '' };
}

/* ---- letter <-> link: the whole letter is squeezed into the part after # ---- */
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
async function pack(l) {
  let b = new TextEncoder().encode(JSON.stringify([l.letter, l.font, l.ink, l.stamp, l.to, l.from, l.date, l.msg, ...(l.song ? [l.song] : [])])), tag = 'p-';
  if (self.CompressionStream) { b = await pipe(b, new CompressionStream('deflate-raw')); tag = 'z-'; }
  // only letters, digits and hyphens, so chat apps never cut the link short
  return tag + btoa(String.fromCharCode(...b)).replace(/=+$/, '').replace(/\+/g, '-0').replace(/\//g, '-1');
}
async function unpack(h) {
  let b = Uint8Array.from(atob(h.slice(2).replace(/-0/g, '+').replace(/-1/g, '/')), c => c.charCodeAt(0));
  if (h[0] === 'z') b = await pipe(b, new DecompressionStream('deflate-raw'));
  const [letter, font, ink, stamp, to, from, date, msg, song] = JSON.parse(new TextDecoder().decode(b));
  return clean({ letter, font, ink, stamp, to, from, date, msg, song });
}
const base = () => CLAUDE_URL && /claude/.test(location.hostname) ? CLAUDE_URL : location.href.split('#')[0];

/* ---- songs: a pasted Spotify or YouTube link becomes that service's own player ---- */
function findSong(t) {
  const s = t.match(/open\.spotify\.com\/(?:intl-[\w-]+\/)?(?:embed\/)?(track|album|playlist|episode)\/([A-Za-z0-9]{22})(?![A-Za-z0-9])/) || t.match(/spotify:(track|album|playlist|episode):([A-Za-z0-9]{22})(?![A-Za-z0-9])/);
  if (s) return `s:${s[1]}:${s[2]}`;
  const y = t.match(/youtu\.be\/([\w-]{11})(?![\w-])/) || t.match(/youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^\s#]*&)?v=|shorts\/|live\/|embed\/)([\w-]{11})(?![\w-])/);
  return y ? 'y:' + y[1] : '';
}
const songUrl = s => { const [a, b, c] = s.split(':'); return a === 's' ? `https://open.spotify.com/${b}/${c}` : `https://www.youtube.com/watch?v=${b}`; };
// claude.ai doesn't allow players inside its pages, so there the song is a link.
const PLAYERS = !/claude/.test(location.hostname);
function player(s) {
  const [a, b, c] = s.split(':'), spot = a === 's', name = spot ? 'Spotify' : 'YouTube';
  return (PLAYERS ? `<iframe class="${spot ? 'spot' : 'tube'}" title="${name} player" src="${spot ? `https://open.spotify.com/embed/${b}/${c}` : `https://www.youtube-nocookie.com/embed/${b}?playsinline=1&rel=0`}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>` : '')
    + `<a href="${songUrl(s)}" target="_blank" rel="noopener">${PLAYERS ? 'Open' : 'Play the song'} ${PLAYERS ? 'in' : 'on'} ${name}</a>`;
}
function songBox(typed = '') {
  const box = $('#songbox'), t = typed.trim();
  if (d.song) return box.innerHTML = `${player(d.song)}<button class="btn t" data-unsong>Remove song</button>`;
  if (/spotify\.(link|app\.link)\//.test(t)) return box.innerHTML = `<p class="by">That short link hides the song. <a href="${esc(t.match(/https?:\/\/\S+/)?.[0] || 'https://' + t.match(/spotify\.\S+/)[0])}" target="_blank" rel="noopener">Open it</a>, then copy the link that starts with open.spotify.com.</p>`;
  if (/https?:|www\.|\.com\/|youtu\.be/i.test(t)) return box.innerHTML = '<p class="by">That link isn\u2019t one song. Copy the link of a song on Spotify or YouTube.</p>';
  box.innerHTML = t ? `<div class="row"><a class="btn" href="https://open.spotify.com/search/${encodeURIComponent(t)}" target="_blank" rel="noopener">Find on Spotify</a><a class="btn" href="https://www.youtube.com/results?search_query=${encodeURIComponent(t)}" target="_blank" rel="noopener">Find on YouTube</a></div><p class="by">Pick the song there, tap Share, copy its link and paste it here.</p>` : '';
}

/* ---- pieces ---- */
const art = l => `<img src="img/${l}.jpg" alt="${LETTERS[l].name}">`;
const bunnies = '<div class="bun">' + [1, 2, 3].map(i => `<img src="img/bunny${i}.png" alt="">`).join('') + '</div>';
const pagoda = c => `<img class="pag ${c}" src="img/pagoda.png" alt="">`;
const stamp = (i, l) => `<span class="stamp"><img src="img/${i === OWN ? l : 'stamp-' + STAMPS[i][0]}.jpg" alt="${STAMPS[i][1]} stamp"></span>`;
const postmark = (l, word = LETTERS[l].country) => `<svg class="pm" viewBox="0 0 150 64" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="32" cy="32" r="29" stroke-width="2"/><circle cx="32" cy="32" r="19"/><path id="pmc" d="M9.500 32a22.500 22.500 0 0 1 45 0" stroke="none"/><text font-size="${Math.min(7, 108 / word.length).toFixed(1)}" font-family="DM Mono,monospace" fill="currentColor" stroke="none" letter-spacing="${word.length > 10 ? 0 : 1}"><textPath href="#pmc" startOffset="50%" text-anchor="middle">${word.toUpperCase()}</textPath></text><path d="M22 28h20M20 33h24M24 38h16M14 45q18 12 36 0"/><path stroke-width="1.6" d="${[14, 24, 34, 44].map(y => `M62 ${y}q10-8 20 0t20 0 20 0 20 0`).join('')}"/></svg>`;
const decor = (l, c = '') => LETTERS[l].head ? '' : l === 'sakura' ? pagoda(c) : bunnies;
const vars = l => `--f:'${FONTS[l.font][0]}',cursive;--s:${FONTS[l.font][1]}px;--i:${INKS[l.ink][1]};--p:${LETTERS[l.letter].paper};--e:${LETTERS[l.letter].env};--e2:${LETTERS[l.letter].env2};--et:${LETTERS[l.letter].text};--a:${LETTERS[l.letter].print || '#1b1a1799'}`;

function letterHTML(l, edit) {
  const L = LETTERS[l.letter], air = l.letter === 'sakura' ? 'airm' : '';
  const f = (k, lab, ph) => edit
    ? `<label><span>${lab}</span><input id="f-${k}" data-k="${k}" maxlength="${k === 'date' ? 24 : 40}" value="${esc(l[k])}" placeholder="${ph}" autocomplete="off"></label>`
    : l[k] ? `<div><span>${lab}</span><b>${esc(l[k])}</b></div>` : '';
  return `<div class="letter ${l.letter}" style="${vars(l)}"><div class="sheet">
    <div class="art ${air} top">${art(l.letter)}</div>
    <div class="fold ${air} bot"><div class="paper ${L.head ? 'vint' : ''}">
      ${L.head ? `<div class="head">${L.head}</div>` : ''}
      <div class="msg">${edit ? `<textarea id="f-msg" data-k="msg" maxlength="${MAX}" aria-label="Your letter" placeholder="Write your letter here...">${esc(l.msg)}</textarea>` : `<p>${esc(l.msg)}</p>`}</div>
      <div class="side"><div class="post">${postmark(l.letter)}${stamp(l.stamp, l.letter)}</div>
        <div class="adr">${L.note ? `<p class="note">${L.note}</p>` : ''}${f('to', 'To', 'their name')}${f('from', 'From', 'your name')}${f('date', 'Date', '')}</div>
        ${l.letter === 'sakura' ? pagoda('') : ''}</div>
      ${decor(l.letter, 'm')}${L.head ? `<div class="foot"><span class="edge">${L.edge}</span><span>${L.foot}</span></div>` : ''}
    </div></div></div></div>`;
}

const FLAP = 'M0 0H300L162 118Q150 128 138 118Z';
const envBody = (l, inner) => { const L = LETTERS[l]; return `
  <div class="inside"></div>${inner}
  <div class="pocket"><svg viewBox="0 0 300 200"><path fill="${L.env2}" d="M0 0L150 112 0 200zM300 0L150 112 300 200z"/><path fill="${L.env}" stroke="#0002" d="M0 200L138 98Q150 90 162 98L300 200z"/></svg></div>
  <div class="flap"><svg class="out" viewBox="0 0 300 124" style="filter:drop-shadow(0 2px 2px #0003)"><path fill="${L.env}" d="${FLAP}"/></svg>
  <svg class="in" viewBox="0 0 300 124"><clipPath id="fc"><path d="M14 0H286L160 108Q150 116 140 108Z"/></clipPath><g transform="translate(0 124) scale(1 -1)"><g transform="translate(0 124) scale(1 -1)"><path fill="${L.env2}" d="${FLAP}"/><image href="img/${l}.jpg" width="300" height="200" y="-38" clip-path="url(#fc)"/></g></g></svg></div>`; };
const seal = c => `<svg viewBox="0 0 84 84" aria-hidden="true"><path fill="${c}" style="filter:drop-shadow(0 2px 2px #0005)" d="M42 4c9-2 13 4 20 7s13 8 14 17 6 13 3 22-9 10-13 17-11 12-20 11-14 3-22-1S13 67 8 59 4 43 7 34s4-15 12-20S33 6 42 4z"/><circle cx="42" cy="42" r="26" fill="#0001" stroke="#0003" stroke-width="2"/><path d="M42 57C28 47 27 40 28 36c2-6 11-7 14 1 3-8 12-7 14-1 1 4 0 11-14 21z" fill="#0002" stroke="#fff5" stroke-width="1.2"/></svg>`;
const envFace = (l, tag) => `<${tag} class="face ${l.letter === 'sakura' ? 'edge airm' : ''}" ${tag === 'button' ? 'aria-label="Turn the envelope over"' : ''}><div><small>${esc(l.from)}</small>${postmark(l.letter)}${stamp(l.stamp, l.letter)}<p>${esc(l.to || 'For you')}</p></div></${tag}>`;

const maker = '<p class="by maker">Made by <a href="https://www.linkedin.com/in/mrithulavijay" target="_blank" rel="noopener">Mrithula Vijay</a></p>';
const logo = '<button class="logo" data-go="home">Postmarked</button>';
const press = v => `aria-pressed="${!!v}"`;

/* ---- screens ---- */
const screens = {
  home() {
    app.className = 'home';
    app.innerHTML = `<h1 class="big">Postmarked</h1><p class="by">Pick a postcard, write a letter, send it across the world</p>
      <div class="env open" style="${vars({ ...d, letter: 'lily' })}">${envBody('lily', ['lace', 'sakura', 'lily'].map((l, i) => `<img class="fan ${'abc'[i]}" style="z-index:1" src="img/${l}.jpg" alt="">`).join(''))}${postmark('sakura', 'Postmarked').replace('class="pm"', 'class="stampmark"')}</div>
      <div class="row"><button class="btn k" data-go="choose">Write a letter</button></div>${maker}`;
    $('.flap').classList.add('low');
  },
  choose() {
    app.className = 'choose';
    const L = LETTERS[d.letter];
    app.innerHTML = `${logo}<h2>Spin the globe, pick a letter</h2>
      <div class="globe"><canvas id="globe" aria-label="Globe. Drag to turn it and tap a country, or use the list of countries below."></canvas>
        <div class="zoom"><button data-zoom="1.35" aria-label="Zoom in">+</button><button data-zoom=".74" aria-label="Zoom out">&minus;</button></div></div>
      <div id="card" aria-live="polite"></div>
      <nav aria-label="Countries"><h2>${NAMES.length} places, ${Object.keys(CARDS).length} letters</h2>
        <div class="find"><input id="find" type="search" placeholder="Find a country" aria-label="Find a country" autocomplete="off"><button data-lucky class="btn t">Surprise me</button></div>
        <div class="strip tabs">${[...REGIONS, 'World wonders'].map(n => `<button data-region="${n}">${n}</button>`).join('')}</div>
        <div class="strip" id="names"></div>
        <details><summary>Picture credits</summary><ul>${Object.values(CARDS).filter(x => x.credit).map(x => { const [, t, u, l] = x.credit.match(/^\[(.+)\]\((\S+)\) \((.+)\)$/); return `<li>${esc(x.name)}: <a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>, ${esc(l)}</li>`; }).join('')}</ul></details>${maker}</nav>`;
    region = L.region; list(); showCard();
    Globe.mount($('#globe'), L);
  },
  write() {
    app.className = '';
    const order = [OWN, ...STAMPS.keys()].filter((x, i, a) => a.indexOf(x) === i);
    app.innerHTML = `${logo}<h2 class="top">A letter from ${esc(LETTERS[d.letter].country)}</h2><div class="write"><div class="tools">
      <div><p class="lab">Handwriting</p><div class="strip">${FONTS.map(([n, s], i) => `<button data-set="font" data-v="${i}" ${press(i === d.font)} aria-label="${n}" style="font:400 ${Math.round(s * .88)}px/1.2 '${n}',cursive">${esc(d.to || 'Dearest')}</button>`).join('')}</div></div>
      <div><p class="lab">Ink</p><div class="strip">${INKS.map(([n, c], i) => `<button class="ink" data-set="ink" data-v="${i}" ${press(i === d.ink)} aria-label="${n}"><i style="background:${c}"></i></button>`).join('')}</div></div>
      <div><p class="lab">Stamp</p><div class="strip">${order.map(i => `<button class="st" data-set="stamp" data-v="${i}" ${press(i === d.stamp)} aria-label="${STAMPS[i][1]}">${stamp(i, d.letter)}</button>`).join('')}</div></div></div>
      <div class="desk">${letterHTML(d, true)}<p class="count"></p>
      <div class="song"><label for="song">Tuck a song in with it</label><input id="song" value="${d.song ? songUrl(d.song) : ''}" placeholder="Paste a Spotify or YouTube link, or type a song" autocomplete="off"><div id="songbox" aria-live="polite"></div></div>
      <div class="row"><button class="btn" data-go="choose">Change card</button><button class="btn k" data-seal>Seal the letter</button></div></div></div>`;
    grow(); songBox();
  },
  async send() {
    if (!d.msg.trim()) return go('write');
    app.className = 'send';
    app.innerHTML = `${logo}<h2>Sealed and stamped</h2><div class="env" style="${vars(d)}">${envFace(d, 'div')}</div>
      <p class="sub">Send ${esc(d.to.trim() || 'them')} this link to deliver it.</p>
      <input class="link" id="link" readonly aria-label="Link to your letter">
      <div class="row"><button class="btn k" data-copy>Copy link</button><a class="btn" id="wa" target="_blank" rel="noopener">WhatsApp</a></div>
      <div class="row"><button class="btn t" data-peek>Preview</button><button class="btn t" data-go="write">Edit</button><button class="btn t" data-new>New letter</button></div>
      <p class="sub" style="font-size:16px">The letter lives inside the link itself, so anyone with the link can read it. Nothing is stored anywhere else.</p>`;
    const url = base() + '#' + await pack(d);
    if (!$('#link')) return;
    $('#link').value = url;
    $('#wa').href = 'https://wa.me/?text=' + encodeURIComponent('I wrote you a letter: ' + url);
  },
};

// The country list: one part of the world at a time, or whatever matches the search box.
function list() {
  const q = plain($('#find').value.trim()), won = region === 'World wonders';
  const on = d.letter, btn = (attr, v, label, sel) => `<button data-${attr}="${esc(v)}" ${press(sel)}>${esc(label)}</button>`;
  $('#names').innerHTML = !q && won
    ? Object.keys(CARDS).filter(k => LETTERS[k].wonder).map(k => btn('letter', k, LETTERS[k].name, k === on)).join('')
    : NAMES.filter(n => q ? plain(n).includes(q) : LETTERS[COUNTRIES[n][0]].region === region).map(n => btn('country', n, n, n === LETTERS[on].country)).join('') || '<p class="by">No country by that name</p>';
  document.querySelectorAll('[data-region]').forEach(b => b.setAttribute('aria-pressed', !q && b.dataset.region === region));
}
function showCard() {
  const L = LETTERS[d.letter], all = COUNTRIES[L.country], i = all.indexOf(d.letter);
  $('#card').innerHTML = `<button class="mini ${d.letter === 'sakura' ? 'airm' : ''}" data-write aria-label="Write on the ${esc(L.name)} card">${art(d.letter)}<div class="low ${L.head ? 'vint' : ''}" style="background:${L.paper};--a:${L.print || '#1b1a1799'}">${L.head ? `<div class="head">${L.head}</div>` : ''}<i></i>${decor(d.letter)}</div></button>
    <div class="about"><h2>${esc(L.country)}</h2>${L.wonder ? '<p class="won">&#9733; World wonder</p>' : ''}<p>${esc(L.name)}${L.year ? ', ' + esc(L.year) : ''}</p>
    ${all.length > 1 ? `<div class="more">${all.map(k => `<button data-letter="${k}" ${press(k === d.letter)} aria-label="${esc(LETTERS[k].name)}"><img src="img/${k}.jpg" alt=""></button>`).join('')}</div>` : ''}
    <button class="btn k" data-write>Write on this card</button></div>`;
}
function pick(k) { d.letter = k; save(); if (region !== 'World wonders') region = LETTERS[k].region; list(); showCard(); Globe.fly(LETTERS[k]); }
const Globe = makeGlobe({
  letters: CARDS, calm,
  onPick: c => pick(COUNTRIES[c][0]),
  onMiss: n => say(`No card from ${n} yet`),
});

function grow() { const t = $('#f-msg'); if (!t) return; t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; const left = MAX - d.msg.length; $('.count').textContent = left < 300 ? `${left} characters left` : ''; }

/* ---- opening a letter ---- */
function openLetter(l, mine) {
  app.className = 'read';
  app.innerHTML = `<h2>${l.from ? esc(l.from) + ' sent you a letter' : 'A letter for you'}</h2><p class="by">Posted from ${esc(LETTERS[l.letter].country)}</p>
    <div class="env" style="${vars(l)}">${envFace(l, 'button')}<div class="body">${envBody(l.letter, `<div class="slip">${art(l.letter)}</div>`)}<button class="seal" aria-label="Break the seal">${seal(LETTERS[l.letter].wax)}</button></div></div>
    <p class="by hint">Tap the envelope to turn it over</p>${mine ? '<button class="btn t" data-go="send">Back to your link</button>' : ''}`;
  const env = $('.env'), hint = $('.hint');
  $('.face').onclick = async () => { env.classList.add('turn'); await wait(340); env.classList.add('turned'); hint.textContent = 'Now break the seal'; $('.seal').focus({ preventScroll: true }); };
  $('.seal').onclick = async e => {
    e.currentTarget.disabled = true; hint.textContent = '\u00a0';
    const here = () => env.isConnected;
    env.classList.add('broke'); await wait(350); if (!here()) return;
    env.classList.add('open'); await wait(450); if (!here()) return;
    $('.flap').classList.add('low'); await wait(550); if (!here()) return;
    env.classList.add('up'); await wait(1150); if (!here()) return;
    env.classList.add('gone'); await wait(500); if (!here()) return;
    unfold(l, mine);
  };
}
async function unfold(l, mine) {
  app.className = '';
  app.innerHTML = `${l.song ? `<div class="song"><p class="by">${l.from ? esc(l.from) : 'They'} tucked a song in. Press play, then read.</p>${player(l.song)}</div>` : ''}${letterHTML(l)}<div class="after w"><div class="row">${mine
    ? '<button class="btn k" data-go="send">Back to your link</button>'
    : '<button class="btn k" data-reply>Write back</button>'}<button class="btn" data-again>Fold it away</button></div>${mine ? '' : logo + maker}</div>`;
  scrollTo(0, 0);
  const el = $('.letter'); el.classList.add('shut', 'arrive');
  $('[data-again]').onclick = () => { scrollTo(0, 0); openLetter(l, mine); };
  const r = $('[data-reply]');
  if (r) r.onclick = () => { d = current(clean({ ...fresh(), letter: l.letter, to: l.from, from: l.to })); save(); go('choose'); };
  await wait(1100); el.classList.add('opening'); el.classList.remove('shut');
  await wait(1500); $('.after')?.classList.remove('w');
}

/* ---- routing and events ---- */
function go(s) { if (location.hash === '#' + s) route(); else location.hash = s; }
async function route() {
  const h = location.hash.slice(1);
  Globe.stop();
  scrollTo(0, 0); $('#say').classList.remove('on');
  if (/^[zp]-/.test(h)) {
    try { openLetter(await unpack(h)); }
    catch { app.className = 'read'; app.innerHTML = `<h1>Lost in the post</h1><p class="sub">The link seems to have been cut short, so the letter can't be opened. Ask for it to be sent again.</p><button class="btn k" data-go="choose">Write a letter</button>`; }
  } else (Object.hasOwn(screens, h) ? screens[h] : screens.home)();
}
let timer;
function say(t) { const s = $('#say'); s.textContent = t; s.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => s.classList.remove('on'), 2200); }

document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const s = b.dataset;
  if (s.go) go(s.go);
  else if (s.region) { region = s.region; $('#find').value = ''; list(); }
  else if (s.letter) { pick(s.letter); if (b.closest('#names') && innerWidth < 900) scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); }
  else if (s.country) { pick(COUNTRIES[s.country][0]); if (innerWidth < 900) scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); }
  else if ('lucky' in s) { const o = Object.keys(CARDS).filter(k => LETTERS[k].country !== LETTERS[d.letter].country); pick(o[Math.random() * o.length | 0]); if (innerWidth < 900) scrollTo(0, 0); }
  else if (s.zoom) Globe.zoom(+s.zoom);
  else if ('write' in s) go('write');
  else if (s.set) {
    d[s.set] = +s.v; save();
    b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    if (s.set === 'stamp') $('.post .stamp').outerHTML = stamp(d.stamp, d.letter); else { $('.letter').style.cssText = vars(d); grow(); document.fonts.ready.then(grow); }
  }
  else if ('seal' in s) { if (d.msg.trim()) go('send'); else { say('Write a few words first'); $('#f-msg').focus(); } }
  else if ('copy' in s) {
    try { await navigator.clipboard.writeText($('#link').value); say('Link copied'); }
    catch { $('#link').select(); say('Press and hold the link to copy it'); }
  }
  else if ('peek' in s) { scrollTo(0, 0); openLetter(d, true); }
  else if ('unsong' in s) { d.song = ''; save(); $('#song').value = ''; songBox(); $('#song').focus(); }
  else if ('new' in s) { d = { ...fresh(), letter: d.letter }; save(); go('choose'); }
});
document.addEventListener('input', e => { if (e.target.id === 'find') return list(); if (e.target.id === 'song') { const was = d.song; d.song = findSong(e.target.value); save(); if (!was || was !== d.song) songBox(e.target.value); return; } const k = e.target.dataset.k; if (k) { d[k] = e.target.value; save(); if (k === 'msg') grow(); } });
addEventListener('resize', grow);
addEventListener('hashchange', route);
document.fonts?.ready.then(grow);
route();
}
