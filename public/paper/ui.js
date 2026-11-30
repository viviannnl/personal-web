// public/paper/ui.js — the book's interface as stationery: torn-edge sticky notes held by washi tape, die-cut stickers,
// a handwritten face. Chapter header (top left), time-of-day stickers (top right), the table of contents with page-turn
// arrows (bottom), and the page's note card (right). Content: /api/paper-content (the VivOS data); AMA: /api/qa.
// User-written text is only ever set with textContent; innerHTML is used for the static sticker SVGs below.

// ---- stickers: small hand-drawn SVGs with a white die-cut outline ---------------------------------------------------
const cut = 'stroke="#fffaf0" stroke-width="5" paint-order="stroke" stroke-linejoin="round" stroke-linecap="round"';
const ink = '#4a3530';
const SVG = (body, vb = '0 0 48 48') => `<svg viewBox="${vb}" aria-hidden="true" focusable="false">${body}</svg>`;
const STICK = {
  home: SVG(`<g ${cut}><path d="M8 22 24 9l16 13v17H8z" fill="#f2c9b8"/><path d="M5 23 24 7l19 16" fill="none" stroke="${ink}" stroke-width="3"/></g><path d="M8 22 24 9l16 13v17H8z" fill="#f2c9b8"/><rect x="19" y="27" width="10" height="12" rx="2" fill="#6c8a3c"/><path d="M5 23 24 7l19 16" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`),
  about: SVG(`<g ${cut}><path d="M8 20h28c0 10-6 17-14 17S8 30 8 20z" fill="#8ea44e"/><path d="M36 23c5 0 6 6 0 7" fill="none" stroke="#8ea44e" stroke-width="3"/></g><path d="M8 20h28c0 10-6 17-14 17S8 30 8 20z" fill="#8ea44e"/><path d="M10 21h24" stroke="#c5cf7c" stroke-width="3" stroke-linecap="round"/><path d="M36 23c5 0 6 6 0 7" fill="none" stroke="#6c8a3c" stroke-width="3" stroke-linecap="round"/><path d="M17 8c-3 3 3 5 0 8M25 6c-3 3 3 5 0 8" fill="none" stroke="#c9b9a6" stroke-width="2.5" stroke-linecap="round"/>`),
  builds: SVG(`<g ${cut}><path d="M12 36 30 18" stroke="#9a6a42" stroke-width="6"/><circle cx="33" cy="15" r="7" fill="#b9ae99"/></g><path d="M12 36 30 18" stroke="#9a6a42" stroke-width="6" stroke-linecap="round"/><circle cx="33" cy="15" r="7" fill="#b9ae99"/><rect x="31" y="9" width="5" height="7" rx="1" fill="#fffaf0"/><path d="M14 13l21 21" stroke="#d1684d" stroke-width="5" stroke-linecap="round"/><path d="M11 10l5 5" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`),
  piano: SVG(`<g ${cut}><rect x="7" y="13" width="34" height="22" rx="4" fill="#fffaf0"/></g><rect x="7" y="13" width="34" height="22" rx="4" fill="#fffaf0" stroke="${ink}" stroke-width="2.5"/><path d="M15.5 13v22M24 13v22M32.5 13v22" stroke="${ink}" stroke-width="2"/><rect x="12.5" y="13" width="5" height="12" rx="1" fill="${ink}"/><rect x="21.5" y="13" width="5" height="12" rx="1" fill="${ink}"/><rect x="30" y="13" width="5" height="12" rx="1" fill="${ink}"/>`),
  podcast: SVG(`<g ${cut}><rect x="17" y="6" width="14" height="22" rx="7" fill="#9b80c2"/></g><rect x="17" y="6" width="14" height="22" rx="7" fill="#9b80c2"/><path d="M20 13h8M20 18h8" stroke="#cdbbe2" stroke-width="2.5" stroke-linecap="round"/><path d="M12 22c0 7 5 12 12 12s12-5 12-12M24 34v7M17 42h14" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`),
  yap: SVG(`<g ${cut}><rect x="9" y="7" width="26" height="33" rx="3" fill="#fff3b8"/></g><rect x="9" y="7" width="26" height="33" rx="3" fill="#fff3b8"/><path d="M14 16h16M14 22h16M14 28h10" stroke="#c9a55a" stroke-width="2.5" stroke-linecap="round"/><path d="M33 33l9-9 3 3-9 9-4 1z" fill="#d1684d" ${cut}/><path d="M33 33l9-9 3 3-9 9-4 1z" fill="#d1684d"/>`),
  picks: SVG(`<g ${cut}><path d="M9 17h30l-3 23H12z" fill="#e6a947"/></g><path d="M9 17h30l-3 23H12z" fill="#e6a947"/><path d="M17 17v-4a7 7 0 0 1 14 0v4" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/><path d="M24 33c-6-4-6-9-2-9 1 0 2 1 2 2 0-1 1-2 2-2 4 0 4 5-2 9z" fill="#d1684d"/>`),
  ama: SVG(`<g ${cut}><rect x="6" y="13" width="36" height="24" rx="3" fill="#f6dfe6"/></g><rect x="6" y="13" width="36" height="24" rx="3" fill="#f6dfe6"/><path d="M7 15l17 13 17-13" fill="none" stroke="#c98aa0" stroke-width="2.5" stroke-linejoin="round"/><path d="M24 34c-5-3-5-7-2-7 1 0 2 1 2 2 0-1 1-2 2-2 3 0 3 4-2 7z" fill="#d1684d"/>`),
  bunny: SVG(`<g ${cut}><ellipse cx="17" cy="12" rx="5" ry="11" fill="#fffaf0"/><ellipse cx="31" cy="12" rx="5" ry="11" fill="#fffaf0"/><ellipse cx="24" cy="30" rx="15" ry="13" fill="#fffaf0"/></g><ellipse cx="17" cy="12" rx="5" ry="11" fill="#fffaf0" stroke="${ink}" stroke-width="2"/><ellipse cx="31" cy="12" rx="5" ry="11" fill="#fffaf0" stroke="${ink}" stroke-width="2"/><ellipse cx="17" cy="13" rx="2" ry="6" fill="#f6c6d2"/><ellipse cx="31" cy="13" rx="2" ry="6" fill="#f6c6d2"/><ellipse cx="24" cy="30" rx="15" ry="13" fill="#fffaf0" stroke="${ink}" stroke-width="2"/><circle cx="19" cy="29" r="1.8" fill="${ink}"/><circle cx="29" cy="29" r="1.8" fill="${ink}"/><ellipse cx="15" cy="34" rx="2.6" ry="1.6" fill="#f6c6d2"/><ellipse cx="33" cy="34" rx="2.6" ry="1.6" fill="#f6c6d2"/><path d="M22 33q2 2 4 0" fill="none" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>`),
  sparkle: SVG(`<path d="M24 4c2 12 8 18 20 20-12 2-18 8-20 20-2-12-8-18-20-20 12-2 18-8 20-20z" fill="#f2c45a" ${cut}/><path d="M24 4c2 12 8 18 20 20-12 2-18 8-20 20-2-12-8-18-20-20 12-2 18-8 20-20z" fill="#f2c45a"/>`),
  flower: SVG(`<g ${cut}>${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="24" cy="13" rx="7" ry="10" fill="#cdbbe2" transform="rotate(${a} 24 24)"/>`).join('')}</g>${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="24" cy="13" rx="7" ry="10" fill="#cdbbe2" transform="rotate(${a} 24 24)"/>`).join('')}<circle cx="24" cy="24" r="6" fill="#e6a947"/>`),
  sprig: SVG(`<path d="M10 42C18 30 24 18 38 6" fill="none" stroke="#6c8a3c" stroke-width="3" stroke-linecap="round"/>${[[16, 33, -40], [22, 25, -35], [28, 18, -30], [33, 11, -25]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="3.4" fill="#8ea44e" transform="rotate(${a} ${x} ${y})"/><ellipse cx="${x + 3}" cy="${y + 5}" rx="6" ry="3" fill="#9b80c2" transform="rotate(${a + 70} ${x + 3} ${y + 5})"/>`).join('')}`),
  heart: SVG(`<path d="M24 40C10 31 6 23 10 16c3-6 11-6 14 1 3-7 11-7 14-1 4 7 0 15-14 24z" fill="#f2a7b8" ${cut}/><path d="M24 40C10 31 6 23 10 16c3-6 11-6 14 1 3-7 11-7 14-1 4 7 0 15-14 24z" fill="#f2a7b8"/>`),
  prev: SVG(`<path d="M30 10 16 24l14 14" fill="none" stroke="${ink}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`),
  next: SVG(`<path d="M18 10l14 14-14 14" fill="none" stroke="${ink}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`),
  day: SVG(`<circle cx="24" cy="24" r="8" fill="#f2c45a"/>${Array.from({ length: 8 }, (_, i) => `<path d="M24 6v6" stroke="#e6a947" stroke-width="3.5" stroke-linecap="round" transform="rotate(${i * 45} 24 24)"/>`).join('')}`),
  dusk: SVG(`<circle cx="24" cy="24" r="13" fill="#cdbbe2"/><path d="M24 11a13 13 0 0 1 0 26z" fill="#9b80c2"/>`),
  night: SVG(`<path d="M30 8a16 16 0 1 0 10 26A13 13 0 0 1 30 8z" fill="#f2c45a"/><circle cx="12" cy="12" r="1.8" fill="#e6a947"/><circle cx="38" cy="16" r="1.4" fill="#e6a947"/>`),
  close: SVG(`<path d="M15 15l18 18M33 15 15 33" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`),
  open: SVG(`<path d="M20 10H10v28h28V28M26 10h12v12M38 10 22 26" fill="none" stroke="${ink}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`),
};
const sticker = (name, cls = '') => { const s = document.createElement('span'); s.className = `pw-st ${cls}`; s.innerHTML = STICK[name]; return s; };

const META = {
  home:    { icon: 'home',    tab: 'contents',     kicker: 'welcome',          app: 'matcha hill' },
  about:   { icon: 'about',   tab: 'tea house',    kicker: 'the tea house',    app: 'about.me' },
  builds:  { icon: 'builds',  tab: 'workshop',     kicker: 'the workshop',     app: 'builds' },
  piano:   { icon: 'piano',   tab: 'recital hall', kicker: 'the recital hall', app: 'piano' },
  podcast: { icon: 'podcast', tab: 'radio shack',  kicker: 'the radio shack',  app: 'podcast.fm' },
  yap:     { icon: 'yap',     tab: 'yap board',    kicker: 'the yap board',    app: 'yap.txt' },
  picks:   { icon: 'picks',   tab: 'picks stall',  kicker: 'the picks stall',  app: 'picks' },
  ama:     { icon: 'ama',     tab: 'ask-me box',   kicker: 'the ask-me box',   app: 'AMA' },
};
const PICK_EMPTY = {
  matcha: 'the matcha map is being whisked up. check back soon.',
  eats: 'the eats list is still simmering. check back soon.',
  bakeries: 'fresh bakery picks are still proofing. check back soon.',
  classical: 'the classical shortlist is being tuned. check back soon.',
};

// a tiny safe element builder: h('div.cls', { attr }, ...children); strings become text nodes
function h(tag, attrs, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
// torn paper: a jagged clip-path made per note (px jitter, so the tear keeps its size at any width)
let tearSeed = 7;
const rnd = () => { tearSeed = (tearSeed * 16807) % 2147483647; return tearSeed / 2147483647; };
function tear(depth = 3) {
  const pts = [], n = 22, j = () => (rnd() * depth).toFixed(1);
  for (let i = 0; i <= n; i++) pts.push(`${(i / n * 100).toFixed(1)}% ${j()}px`);
  for (let i = 1; i <= n; i++) pts.push(`calc(100% - ${j()}px) ${(i / n * 100).toFixed(1)}%`);
  for (let i = n - 1; i >= 0; i--) pts.push(`${(i / n * 100).toFixed(1)}% calc(100% - ${j()}px)`);
  for (let i = n - 1; i > 0; i--) pts.push(`${j()}px ${(i / n * 100).toFixed(1)}%`);
  return `polygon(${pts.join(',')})`;
}
// a sticky note: torn paper + optional washi tape + stickers
function note(cls, { tape = null, deco = [] } = {}, ...kids) {
  const el = h(`div.pw-note.${cls}`);
  const paper = h('div.pw-paper'); paper.style.clipPath = tear(); el.append(paper);
  if (tape) el.append(h(`span.pw-tape.pw-tape-${tape}`));
  for (const [name, c] of deco) el.append(sticker(name, `pw-deco ${c}`));
  el.append(...kids);
  return el;
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let content = null;
const contentP = fetch('/api/paper-content').then((r) => (r.ok ? r.json() : null)).catch(() => null).then((c) => (content = c));

// ---- chrome ---------------------------------------------------------------------------------------------------------
const root = h('div.pw-ui'); document.body.append(root);
const loader = h('div.pw-loader', { role: 'status' }, note('pw-loader-note', { tape: 'lilac' }, h('span.pw-hand', null, 'opening the book…')));
root.append(loader);

const nameTag = note('pw-name', { tape: 'lilac', deco: [['bunny', 'pw-deco-bunny'], ['sparkle', 'pw-deco-spark']] },
  h('div.pw-title', null, 'Vivian Li'),
  h('div.pw-sub', null, 'software engineer · builder · matcha-powered'),
  h('a.pw-back', { href: '/desktop' }, '← VivOS desktop'));
const chapter = note('pw-chapter', { tape: 'mint', deco: [['sprig', 'pw-deco-sprig']] },
  h('div.pw-kicker', { id: 'pw-ch-kicker' }),
  h('div.pw-ch-title', { id: 'pw-ch-title' }),
  h('button.pw-read', { id: 'pw-read', onclick: () => openCard() }, 'read this page ', sticker('open', 'pw-ico-s')));
root.append(h('div.pw-topleft', null, nameTag, chapter));

const moods = h('div.pw-moods', { role: 'group', 'aria-label': 'time of day' });
for (const id of ['day', 'dusk', 'night']) moods.append(h('button.pw-sticker-btn.pw-mood', { 'data-mood': id, 'aria-pressed': String(id === 'day'), 'aria-label': id, title: id, onclick: () => setMood(id) }, sticker(id)));
root.append(moods);

const prevBtn = h('button.pw-sticker-btn.pw-arrow', { 'aria-label': 'previous page', onclick: () => step(-1) }, sticker('prev'));
const nextBtn = h('button.pw-sticker-btn.pw-arrow', { 'aria-label': 'next page', onclick: () => step(1) }, sticker('next'));
const tabs = h('nav.pw-tabs', { 'aria-label': 'chapters' });
root.append(h('div.pw-bottom', null, prevBtn, tabs, nextBtn));

const here = h('button.pw-here', { hidden: true, onclick: () => openCard() });
root.append(here);
const hint = h('div.pw-hint.pw-hand', null, 'walk with WASD · turn the pages below');
root.append(hint);

const card = note('pw-card', { tape: 'pink', deco: [['flower', 'pw-deco-flower']] });
card.setAttribute('role', 'dialog'); card.setAttribute('aria-labelledby', 'pw-card-title'); card.tabIndex = -1; card.hidden = true;
const cardBody = h('div.pw-card-inner');
card.append(cardBody);
root.append(card);
// the harness walks the hero on window keydown (preventDefault on WASD / arrows): typing in the card stays in the card
card.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });

function setMood(id) {
  window.__paperWorld?.setMood(id);
  for (const b of moods.querySelectorAll('.pw-mood')) b.setAttribute('aria-pressed', String(b.dataset.mood === id));
  document.documentElement.dataset.mood = id;
}

// ---- the book hook --------------------------------------------------------------------------------------------------
let W = null, idx = 0, near = false, moved = false;
const spreadId = () => W?.spreads[idx]?.id;
function step(d) { if (!W) return; W.turnTo(Math.max(0, Math.min(W.spreads.length - 1, idx + d))); }
function onWorld() {
  W = window.__paperWorld; if (!W) return;
  W.spreads.forEach((s, i) => {
    const m = META[s.id] || { icon: 'heart', tab: s.title };
    tabs.append(h('button.pw-tab', { 'data-i': i, 'aria-label': `chapter ${i + 1}: ${m.tab}`, onclick: () => W.turnTo(i) }, sticker(m.icon, 'pw-ico'), h('span', null, m.tab)));
  });
  setChapter(0);
  W.onChange((type, i) => {
    if (type === 'turnstart') { closeCard(); setChapter(i); return; }
    idx = i; setChapter(i);
    if (i !== 0) setTimeout(() => { if (idx === i && !W.busy()) openCard(); }, reduced ? 50 : 900);   // the contents page waits for 'read this page'
  });
  const hero = () => W.H.hero?.group.position;
  const start = hero()?.clone();
  W.H.onStep(() => {
    const p = hero(); if (!p) return;
    if (!moved && start && Math.hypot(p.x - start.x, p.z - start.z) > 0.6 && !W.busy()) { moved = true; hint.classList.add('pw-gone'); }
    const [dx, dz] = W.door(), isNear = !W.busy() && Math.hypot(dx - p.x, dz - p.z) < 3.2 && card.hidden;
    if (isNear !== near) {
      near = isNear; here.hidden = !near;
      if (near) { const m = META[spreadId()]; here.replaceChildren(note('pw-here-note', {}, sticker(m.icon, 'pw-ico'), h('span', null, `open ${m.app}`), h('kbd', null, 'E'))); hint.classList.add('pw-gone'); }
    }
  });
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea')) return;
    if (e.key === 'Escape' && !card.hidden) { closeCard(); return; }
    if ((e.code === 'KeyE' || e.key === 'Enter') && near && !e.target.closest?.('button, a')) openCard();
    if (e.key === 'PageDown' || e.key === ']') step(1);
    if (e.key === 'PageUp' || e.key === '[') step(-1);
  });
  const ready = () => { if (window.__papercraft?.ready) { loader.classList.add('pw-gone'); setTimeout(() => loader.remove(), 700); } else setTimeout(ready, 120); };
  ready();
  const q = new URLSearchParams(location.search);
  if (q.get('mood')) setMood(q.get('mood'));
  if (q.get('page')) { const i = W.spreads.findIndex((s) => s.id === q.get('page')); if (i > 0) W.turnTo(i); }
}
if (window.__paperWorld) onWorld(); else addEventListener('paperworld:ready', onWorld, { once: true });

function setChapter(i) {
  const s = W.spreads[i];
  document.getElementById('pw-ch-kicker').textContent = `chapter ${String(i + 1).padStart(2, '0')} / ${String(W.spreads.length).padStart(2, '0')}`;
  document.getElementById('pw-ch-title').textContent = s.title;
  for (const b of tabs.children) b.setAttribute('aria-current', b.dataset.i == i ? 'page' : 'false');
  prevBtn.disabled = i === 0; nextBtn.disabled = i === W.spreads.length - 1;
  tabs.children[i]?.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
}

// ---- the page's note card -------------------------------------------------------------------------------------------
let lastFocus = null;
async function openCard() {
  const id = spreadId(), m = META[id]; if (!m) return;
  lastFocus = document.activeElement;
  cardBody.replaceChildren(
    h('header.pw-head', null, sticker(m.icon, 'pw-ico-l'), h('div', null, h('div.pw-kicker', null, m.kicker), h('h2', { id: 'pw-card-title' }, m.app))),
    h('button.pw-sticker-btn.pw-close', { 'aria-label': 'close', onclick: () => closeCard() }, sticker('close')),
    h('div.pw-body', null, h('p.pw-muted', null, 'unfolding…')));
  card.querySelector('.pw-paper').style.clipPath = tear();
  card.hidden = false; here.hidden = true; near = false;
  card.classList.remove('pw-fold'); void card.offsetWidth; card.classList.add('pw-unfold');
  card.focus({ preventScroll: true });
  await contentP;
  if (card.hidden || spreadId() !== id) return;
  cardBody.querySelector('.pw-body').replaceChildren(...(await RENDER[id]()));
}
function closeCard() {
  if (card.hidden) return;
  const done = () => { card.hidden = true; card.classList.remove('pw-fold', 'pw-unfold'); cardBody.replaceChildren(); if (lastFocus && document.contains(lastFocus)) lastFocus.focus?.({ preventScroll: true }); };
  if (reduced) { done(); return; }
  card.classList.remove('pw-unfold'); card.classList.add('pw-fold');
  setTimeout(done, 240);
}

const missing = () => [h('p.pw-muted', null, 'this page didn’t load — try again in a moment.')];
const extLink = (href, label) => h('a.pw-link', { href, target: href.startsWith('/') || href === '#' ? null : '_blank', rel: 'noopener noreferrer' }, label);
const chip = (t) => h('span.pw-chip', null, t);

const RENDER = {
  home() {
    const list = h('ol.pw-toc');
    W.spreads.forEach((s, i) => { if (i) list.append(h('li', null, h('button.pw-toc-btn', { onclick: () => W.turnTo(i) }, sticker(META[s.id].icon, 'pw-ico'), h('span', null, s.title), h('span.pw-dots'), h('span.pw-pg', null, String(i + 1).padStart(2, '0'))))); });
    return [h('p.pw-lede', null, 'hi, i’m vivian — welcome to my little pop-up book.'), h('p', null, 'every page is a corner of my life. turn the pages below, or walk me around with WASD.'), list];
  },
  about() {
    if (!content) return missing();
    const v = content.viv;
    return [
      h('p.pw-lede', null, v.tagline), ...v.bio.map((b) => h('p', null, b)),
      h('dl.pw-facts', null, ...v.facts.flatMap((f) => [h('dt', null, f.k), h('dd', null, f.v)])),
      h('div.pw-chips', null, ...v.tags.map(chip)),
      h('p.pw-links', null, ...(content.links || []).filter((l) => l.href !== '/' && l.href !== '/paper').map((l) => extLink(l.href, `${l.name} ↗`))),
    ];
  },
  builds() {
    if (!content) return missing();
    return [h('ul.pw-list', null, ...content.projects.map((p) => h('li.pw-item', null,
      h('div.pw-item-head', null, h('strong', null, p.name), h('span.pw-stamp', { 'data-live': p.live ? '1' : '0' }, p.status)),
      h('p', null, p.blurb), p.url && p.url !== '#' ? extLink(p.url, 'visit ↗') : extLink('/desktop', 'open VivOS →'))))];
  },
  piano() {
    if (!content) return missing();
    return [h('p.pw-muted', null, 'something about a dark hall and one person doing one hard thing extremely well.'),
      h('div.pw-videos', null, ...content.piano.map((v) => {
        const fig = h('figure.pw-video');
        const play = h('button.pw-thumb', { 'aria-label': `play ${v.title}`, onclick: () => play.replaceWith(h('iframe', { src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?autoplay=1`, title: v.title, allow: 'autoplay; encrypted-media; picture-in-picture', allowfullscreen: true, loading: 'lazy' })) },
          h('img', { src: `https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/hqdefault.jpg`, alt: '', loading: 'lazy' }), h('span.pw-play', { 'aria-hidden': 'true' }, '▶'));
        fig.append(play, h('figcaption', null, h('strong', null, v.title), ' · ', v.tag));
        return fig;
      }))];
  },
  podcast() {
    if (!content) return missing();
    return [h('iframe.pw-spotify', { src: content.podcast, title: 'podcast on Spotify', allow: 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture', loading: 'lazy' })];
  },
  yap() {
    if (!content) return missing();
    return [h('ul.pw-list', null, ...content.posts.map((p) => h('li.pw-item.pw-post', null, h('div.pw-item-head', null, h('strong', null, `${p.emoji} ${p.title}`), chip(p.tag)), h('p', null, p.body))))];
  },
  picks() {
    if (!content) return missing();
    const out = h('p.pw-empty');
    const bar = h('div.pw-subtabs', { role: 'tablist', 'aria-label': 'recommendation categories' });
    const show = (id) => { out.textContent = PICK_EMPTY[id] || ''; for (const b of bar.children) b.setAttribute('aria-selected', String(b.dataset.id === id)); };
    for (const t of content.picks) bar.append(h('button.pw-pill', { role: 'tab', 'data-id': t.id, onclick: () => show(t.id) }, `${t.icon} ${t.label}`));
    show(content.picks[0]?.id);
    return [bar, out];
  },
  async ama() {
    const list = h('ul.pw-qa', { 'aria-live': 'polite' }), status = h('p.pw-muted', null, 'checking the mailbox…');
    const draw = (rows) => list.replaceChildren(...rows.map((q) => h('li', null, h('p.pw-q', null, h('b', null, 'you: '), q.content), q.answer ? h('p.pw-a', null, h('b', null, 'viv: '), q.answer) : h('p.pw-pending', null, 'waiting in the mailbox…'))));
    let rows = [];
    try { const r = await fetch('/api/qa'); if (!r.ok) throw 0; rows = (await r.json()) || []; rows.sort((a, b) => a.id - b.id); draw(rows); status.textContent = rows.length ? '' : 'no questions yet — be the first.'; }
    catch { status.textContent = 'couldn’t open the mailbox right now.'; }
    const input = h('textarea.pw-input', { rows: '2', maxlength: '500', placeholder: 'ask me anything…', 'aria-label': 'your question' });
    const send = h('button.pw-pill.pw-send', { type: 'submit' }, 'post it');
    const form = h('form.pw-form', { onsubmit: async (e) => {
      e.preventDefault();
      const text = input.value.trim(); if (!text || send.disabled) return;
      send.disabled = true; send.textContent = 'posting…';
      try {
        const r = await fetch('/api/qa', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: text }) });
        if (!r.ok) throw 0;
        rows = [...rows, { id: Date.now(), content: text, answer: null }]; draw(rows); input.value = ''; status.textContent = 'posted — it’s in the mailbox.';
      } catch { status.textContent = 'couldn’t post that — please try again.'; }
      send.disabled = false; send.textContent = 'post it';
    } }, input, send);
    return [list, status, form];
  },
};
