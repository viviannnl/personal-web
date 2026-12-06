// public/paper/scene.js — "Matcha Hill": Vivian's personal site as a pop-up BOOK on a table. The book opens, each place
// of the site is its own pop-up spread, and turning a page folds the old scene flat and raises the next one.
// Built on the papercraft skill's harness (./harness.js, kept as shipped) + kit (./lib). ui.js reads
// window.__paperWorld (spreads, turnTo, onChange) for the chapter UI.
//
// ---- PAPER SPEC ------------------------------------------------------------------------------------------------
// BRIEF    a personal website as a pop-up storybook (reference: an open pop-up atlas on a table, chapters turned like
//          pages). Calm, cute, pastel; must: one spread per section, a page turn between them; must not: a flat HUD.
// SUBJECT  the book "Matcha Hill" lying open on a matcha-green table; on each spread a place pops up from the paper.
// STOCK    cream cardstock pages, plum book cloth, kraft backs.
// PALETTE  table #2f4434 / #3a5540 (the brief names a book on a table: the dark floor) · pages cream #f4ecd9 ·
//          lawn print #c9cfa6 · lead matcha #6c8a3c #8ea44e #c5cf7c · wisteria #9b80c2 #cdbbe2 · coral #d1684d ·
//          amber #e6a947 · cover cloth #6b5687 · ink #3b2a24 · leak #7c5c36
// LIGHT    warm key from upper left (harness default), fill ~0.3; dusk / night via mixMood.
// LENS     long lens, pitch 44; a WIDE sharp band driven by depth only (one row of the page = one sharpness), max
//          blur ~5 px: the whole open book reads; only the table's far edge softens.
// GROUND   the table (printed dark felt, lowered under the book); each page is printed per spread: lawn patches,
//          a lane to the door, the place's own floor, plate labels in the margins.
// MOTION   the cover opens (1.3 s), pieces rise in flat-stack order; page turn = fold flat (0.5 s) -> the leaf turns
//          with a curl (1.1 s) -> the next spread rises. Hero walks on the open spread.
// LIFE     petals, butterflies, tea steam (tea house spread), a cat per spread or two.
// QA       overview (book open, home spread), each spread, mid-turn frame, night, 9:16.
// ------------------------------------------------------------------------------------------------------------------
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, clusterLayout, boxFold, paperMaterial } from 'papercraft/lib/paperkit-3d.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { createHarness, MOODS } from './harness.js';
import { shouldPlayIntro, playIntro } from './intro.js';

// the handwritten face prints on the pages and signs: load it before anything prints
const HAND = 'Patrick Hand';
const SCRIPT = 'Caveat';   // the handwritten display face (titles printed on the pages)
for (const [fam, url, weight] of [[HAND, 'patrick-hand-latin-400-normal', '400'], [SCRIPT, 'caveat-latin-700-normal', '700'], [SCRIPT, 'caveat-latin-600-normal', '600']]) {
  try { const f = new FontFace(fam, `url(/paper/fonts/${url}.woff2)`, { weight }); document.fonts.add(await f.load()); } catch { /* fall back to Georgia */ }
}

const C = {
  table: '#2f4434', tableB: '#3a5540', page: '#f4ecd9', pageEdge: '#e6dcc4', cover: '#6b5687', coverD: '#4f3f68',
  lawn: '#c9cfa6', lawnB: '#d5d6b4', lane: '#f6eedc', plaza: '#ddd4c2', clay: '#d39a7c',
  tea: '#6c8a3c', teaB: '#8ea44e', teaTip: '#c5cf7c', pine: '#55743a', pineB: '#7a9446',
  wis: '#9b80c2', wisD: '#7a5ea6', wisL: '#cdbbe2', coral: '#d1684d', amber: '#e6a947', hyd: '#8a9fd0', hydL: '#b9c6ea',
  wall: '#efe2c4', wood: '#9a6a42', woodL: '#b98a5a', stone: '#b9ae99', ink: '#3b2a24', cream: '#f4ead2',
  plum: '#6e4f8a', teal: '#4f7a76', roofG: '#5f7f45', bamboo: '#8fa456', clayRoof: '#b8563e', pane: '#ffcf73',
};

// the open book: two pages of W x D world units either side of the spine (x = 0), page tops at y = 0
const BOOK = { w: 19, d: 28, cz: -5, h: 1.0, board: 0.3, pad: 0.6 };
// every pop-up piece, a size up from the walking-world scale (the book is seen close); ?big=3 scales them again, the
// pages stay the same size: a way to compare a denser, more crowded pop-up before committing to it
const BIG = Number(new URLSearchParams(location.search).get('big')) || 2;   // pop-up pieces at 2x by default (?big=1 the old size)
const PIECE = 1.3 * BIG;
const ONE = 1 / BIG;   // multiply a piece's scale by this to keep it at the old size: Vivian, the cats, the birdies
// the camera fills the window with the open spread: wide windows cover it edge to edge, squarer ones fit its width
const FRAME = (() => {
  const a = innerWidth / innerHeight, t = Math.tan(13 * Math.PI / 180) * 2, wide = 2 * BOOK.w / (t * a), deep = BOOK.d * 0.82 / t;
  if (a < 0.95) return 118;            // portrait phones: the lens keeps its short side, so pull right back
  return (a >= 1.6 ? Math.min(wide, deep) : wide) * 1.2;   // measured: the near page edge needs this much room
})();
const PZ0 = BOOK.cz - BOOK.d / 2, PZ1 = BOOK.cz + BOOK.d / 2;
const onPage = (x, z, m = 0) => Math.abs(x) < BOOK.w - m && z > PZ0 + m && z < PZ1 - m;

const H = createHarness({
  ground: C.table, bounds: { x0: -70, x1: 70, z0: -62, z1: 40 },
  // a portrait frame keeps the lens on its short side, so it pulls back to fit both pages
  view: { pitch: 54, dist: FRAME, target: [0, 0.5, BOOK.cz + 1.6] }, play: true,
  walkArea: { x0: -BOOK.w + 1.4, x1: BOOK.w - 1.4, z0: PZ0 + 2.2, z1: PZ1 - 1.4 },
  camBox: { x0: 0, x1: 0, z0: BOOK.cz + 1.6, z1: BOOK.cz + 1.6 },   // the camera holds the whole open book subject: [0, BOOK.cz], focus: [0, 1.5, BOOK.cz],
  light: { leak: '#7c5c36' }, autoOpen: false,
  // depth of field driven by DEPTH only, with a wide band: two pieces on the same row of the page are equally sharp
  lens: { focusBand: 0.55, ramp: 0.6, maxBlur: 5, nearGain: 0.8, farGain: 0.9, depthWeight: 1, highlightBoost: 0, haze: '#2f4434', hazeStart: 60, hazeEnd: 140, hazeAmount: 0.25, vignette: 0.14, vignetteColor: '#142018' },
  moods: { ...MOODS,
    dusk: { ...MOODS.dusk, post: { ...MOODS.dusk.post, haze: '#3a3050', hazeStart: 60, hazeEnd: 140 } },
    night: { ...MOODS.night, post: { ...MOODS.night.post, haze: '#10162e', hazeStart: 50, hazeEnd: 130 } } },
});
const { walk, flags } = H;
let RES = 1, BUILD = null;   // BUILD: the spread being built collects its pieces
const PRINT_RES = Math.min(2.2, PIECE / 1.3);   // bigger pieces print finer so they stay crisp (cost goes with res squared)
const popup = (pts, paint, o = {}) => { const h = H.popup(pts, paint, { res: RES * PRINT_RES, ...o, scale: (o.scale ?? 1) * PIECE }); if (BUILD) BUILD.pieces.push(h); return h; };
const D = P2.draw2;
let rnd = P2.rng(7031);
const between = (a, b) => a + rnd() * (b - a);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

// ---- the table: dark matcha felt, printed, then lowered so the book stands on it ----------------------------------
{
  const sheet = H.printGround(({ g, ppu, X, Z, rnd: r, washes }) => {
    washes([C.table, C.table, C.tableB, P2.shade(C.table, -0.08)]);
    g.globalAlpha = 0.18;
    for (let k = 0; k < 900; k++) { const x = -70 + r() * 140, z = -62 + r() * 102; g.strokeStyle = r() < 0.5 ? '#253829' : '#4a6650'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(x) + (r() - 0.5) * 6, Z(z) + (r() - 0.5) * 6); g.stroke(); }
    g.globalAlpha = 1; void ppu;
  });
  const drop = BOOK.h + BOOK.board;
  sheet.position.y = -drop;
  const beyond = H.scene.children.find((o) => o.isMesh && o !== sheet && o.geometry?.parameters?.width === 800);
  if (beyond) beyond.position.y = -drop - 0.02;
}

// ---- printed text (labels on signs): drawn in pixel space so tiny shape-unit fonts never clamp ----------------------
function text(P, str, x, y, size, color, font = '400') {
  P.draw((g) => {
    const m = g.getTransform(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.font = `${font} ${Math.max(6, size * 0.8 * m.a)}px '${HAND}', Georgia, serif`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(str, m.e + x * m.a, m.f + y * m.d);
  });
}


// ---- 3. this world's pieces ------------------------------------------------------------------------------------------
const mound = (w, h, lobes = 7, depth = 0.18) => P2.shape.mound(rnd, { w, h, lobes, depth });
const base2 = (P, col, k = 0.1) => { P.gradient(P2.shade(col, k), P2.shade(col, -k), 0.4); P.felt(0.5); };

// tea bush: a dark scalloped body + a lighter inner card; fat almond leaves in two greens and pale new-growth tips
const teaPaint = (col, inner = false) => (P) => {
  const { box } = P;
  base2(P, col, 0.1);
  P.layer((g) => {
    for (let k = 0; k < (inner ? 16 : 10); k++) {
      const x = box.x0 + box.w * (0.08 + P.r() * 0.84), y = box.y0 + box.h * (0.25 + P.r() * 0.7);
      g.fillStyle = P.r() < 0.6 ? P2.shade(col, 0.18) : P2.shade(col, -0.14);
      P2.fillLeaf(g, x, y, box.w * 0.16, P.r() * 6.28, 0.36);
    }
  }, P2.shade(col, 0.15), { lip: 0.8 });
  if (inner) P.layer((g) => { g.fillStyle = C.teaTip; for (let k = 0; k < 9; k++) { const x = box.x0 + box.w * (0.1 + P.r() * 0.8), y = box.y0 + box.h * (0.6 + P.r() * 0.35); P2.fillLeaf(g, x, y, box.w * 0.12, Math.PI / 2 + (P.r() - 0.5) * 0.9, 0.34); } }, C.teaTip, { lip: 0.7 });
  if (inner) P.marks('dot', { color: C.cream, alpha: 0.7, size: 0.05, density: 0.25 });   // a few tea blossoms: the contrast accent
  P.innerShade(P2.shade(col, -0.55), { alpha: 0.35, blurPx: 8 });
};
// five printed variants (body + inner card each), stamped on every tea bush: two layers, one hinge
const TEA = [];
function teaVariant() {
  if (TEA.length < 5) {
    const w = between(4.6, 6.2), col = rnd() < 0.5 ? C.tea : P2.mix(C.tea, C.pine, 0.4);
    const body = P2.roughen(mound(w, w * 0.5, 7, 0.16), rnd), inner = P2.roughen(mound(w * 0.76, w * 0.36, 6, 0.14), rnd);
    const bp = teaPaint(P2.shade(col, -0.06)), ip = teaPaint(P2.mix(col, C.teaTip, 0.35), true);
    TEA.push({ w, layers: [[body, bp, H.printed(body, bp), 0], [inner, ip, H.printed(inner, ip), 0.4]] });
    return TEA[TEA.length - 1];
  }
  return TEA[Math.floor(rnd() * TEA.length)];
}
function teaBush(x, z, { scale = 1, yaw = 0, sway = 0.5 } = {}) {
  const v = teaVariant(), node = new H.THREE.Group(), opts = H.cardOpts(x, z, scale, null, RES);
  v.layers.forEach(([pts, paint, materials, dz], i) => { const m = makeCard(pts, { ...opts, paint, materials, seed: opts.seed + i * 13 }); m.position.z = dz; node.add(m); });
  return popup(null, null, { node, height: v.w * 0.5, x, z, yaw, scale: scale * between(0.88, 1.12), sway, solid: v.w * 0.32 });
}
// hydrangea: a green body with fat blue-lilac flower heads, each a ring of 4-petal florets
function hydrangea(x, z, { scale = 1 } = {}) {
  const w = between(3.6, 4.6), heads = [C.hyd, C.wis, C.hydL];
  const paint = (P) => {
    const { box, g } = P; base2(P, '#6d8a4c', 0.1);
    P.layer((gg) => { for (let k = 0; k < 7; k++) { gg.fillStyle = P2.shade('#6d8a4c', 0.16); P2.fillLeaf(gg, box.x0 + box.w * (0.1 + P.r() * 0.8), box.y0 + box.h * (0.15 + P.r() * 0.4), box.w * 0.18, P.r() * 6.28, 0.4); } }, '#7f9a58');
    P.layer((gg) => {
      for (let k = 0; k < 6; k++) {
        const cx = box.x0 + box.w * (0.15 + (k % 3) * 0.33 + (P.r() - 0.5) * 0.1), cy = box.y0 + box.h * (0.5 + Math.floor(k / 3) * 0.26 + (P.r() - 0.5) * 0.1), rr = box.w * 0.15;
        gg.fillStyle = pick(heads); gg.beginPath(); gg.arc(cx, cy, rr, 0, 7); gg.fill();
      }
    }, C.hyd, { lip: 1 });
    P.marks('dab', { color: C.cream, alpha: 0.55, size: 0.05, density: 0.5, region: { ...box, y0: box.y0 + box.h * 0.4 } });
    P.innerShade('#2e3a20', { alpha: 0.3, blurPx: 8 }); void g;
  };
  return popup(P2.roughen(mound(w, w * 0.62, 6, 0.2), rnd), paint, { x, z, scale, sway: 0.5, solid: w * 0.3 });
}
// wisteria tree: a slotted cross; a fat trunk splitting into limbs, a green crown, hanging lilac racemes (the accent)
const wisteriaPts = (w, h) => P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: h * 0.62, rx: w / 2, ry: h * 0.38, lobes: 8, depth: 0.12, stalk: { w: w * 0.14, base: 0 } }), rnd);
const wisteriaPaint = (P) => {
  const { box } = P, cx = (box.x0 + box.x1) / 2;
  base2(P, '#7d9650', 0.1);
  P.layer((g) => {                                                     // the branch tree
    g.fillStyle = '#6e4a32'; g.fillRect(cx - box.w * 0.07, box.y0 - 1, box.w * 0.14, box.h * 0.42);
    for (let k = 0; k < 5; k++) { const a = -0.9 + k * 0.45; P2.fillLimb(g, cx, box.y0 + box.h * 0.38, cx + Math.sin(a) * box.w * 0.2, box.y0 + box.h * 0.55, cx + Math.sin(a) * box.w * 0.36, box.y0 + box.h * (0.66 + 0.1 * Math.cos(a)), box.w * 0.05, box.w * 0.015); }
  }, '#6e4a32');
  P.layer((g) => { for (let k = 0; k < 18; k++) { g.fillStyle = P.r() < 0.6 ? '#90a85c' : '#647e40'; P2.fillLeaf(g, box.x0 + box.w * (0.1 + P.r() * 0.8), box.y0 + box.h * (0.5 + P.r() * 0.46), box.w * 0.14, P.r() * 6.28, 0.32); } }, '#90a85c');
  P.layer((g) => {                                                     // racemes: tapering bunches of lilac dots hanging down
    for (let k = 0; k < 9; k++) {
      const x = box.x0 + box.w * (0.12 + k / 8 * 0.76 + (P.r() - 0.5) * 0.05), y = box.y0 + box.h * (0.6 + P.r() * 0.3), L = box.h * (0.18 + P.r() * 0.1);
      g.fillStyle = pick([C.wis, C.wisD, C.wisL]);
      for (let j = 0; j < 6; j++) { const t = j / 6; g.beginPath(); g.arc(x + Math.sin(j * 1.7) * box.w * 0.01, y - t * L, box.w * 0.035 * (1 - t * 0.55), 0, 7); g.fill(); }
    }
  }, C.wis, { lip: 1 });
  P.innerShade('#2a3418', { alpha: 0.35, blurPx: 10 });
};
// cloud pine (niwaki): a crooked trunk holding 3 flat cloud pads, each with a pale lit lip and needle dashes
const pinePts = (w, h) => P2.shape.fromDrawing((g) => {
  D.poly(g, [[-0.08, 0], [0.08, 0], [0.12, 0.35], [-0.02, 0.6], [0.1, 0.85], [0.02, 0.9], [-0.12, 0.62], [0, 0.36]].map(([x, y]) => [x * w, y * h]));
  for (const [px, py, rx, ry] of [[-0.18, 0.42, 0.3, 0.13], [0.2, 0.62, 0.28, 0.13], [-0.02, 0.85, 0.25, 0.14]]) D.ell(g, px * w, py * h, rx * w, ry * h);
}, { w: w * 1.1, h: h * 1.05, name: 'cloud pine' });
const pinePaint = (P) => {
  const { box } = P;
  P.fill('#6a4a34');
  P.layer((g) => { for (const [px, py, rx, ry] of [[-0.18, 0.42, 0.3, 0.13], [0.2, 0.62, 0.28, 0.13], [-0.02, 0.85, 0.25, 0.14]]) { g.fillStyle = C.pine; g.beginPath(); g.ellipse((box.x0 + box.x1) / 2 + px * box.w / 0.85, box.y0 + py * box.h, rx * box.w / 0.85 + 0.05, ry * box.h + 0.05, 0, 0, 7); g.fill(); } }, C.pine, { rim: 0.6 });
  P.layer((g) => { for (const [px, py, rx, ry] of [[-0.18, 0.45, 0.24, 0.08], [0.2, 0.65, 0.22, 0.08], [-0.02, 0.88, 0.19, 0.09]]) { g.fillStyle = C.pineB; g.beginPath(); g.ellipse((box.x0 + box.x1) / 2 + px * box.w / 0.85 - 0.05, box.y0 + py * box.h + 0.05, rx * box.w / 0.85, ry * box.h, 0, 0, 7); g.fill(); } }, C.pineB);
  P.marks('tick', { color: '#36502a', alpha: 0.4, size: 0.05, angle: 0.5, region: { ...box, y0: box.y0 + box.h * 0.3 } });
  P.marks('dot', { color: C.amber, alpha: 0.6, size: 0.03, density: 0.12, region: { ...box, y0: box.y0 + box.h * 0.35 } });   // a few small cones
  P.innerShade('#1e2a14', { alpha: 0.35, blurPx: 8 });
};
// bamboo: a cross of 3 stalks with nodes and leaf sprays
const bambooPts = (h) => P2.shape.fromDrawing((g) => {
  for (const [x, hh] of [[-0.35, 0.86], [0, 1], [0.32, 0.78]]) { D.rect(g, x - 0.07, 0, 0.14, hh * h, 0.05); for (let k = 0; k < 3; k++) D.ell(g, x + (k % 2 ? 0.25 : -0.25), hh * h * (0.55 + k * 0.17), 0.3, 0.09, k % 2 ? -0.5 : 0.5); }
}, { w: 2.1, h: h + 0.5, name: 'bamboo' });
const bambooPaint = (P) => {
  const { box } = P; P.fill(C.bamboo);
  P.layer((g) => { for (const x of [-0.35, 0, 0.32]) for (let y = 0.8; y < box.h; y += 0.9) { g.fillStyle = P2.shade(C.bamboo, -0.28); g.fillRect(x - 0.09, y, 0.18, 0.07); } }, P2.shade(C.bamboo, -0.28), { lip: 0.5 });
  P.layer((g) => { for (let k = 0; k < 9; k++) { g.fillStyle = P.r() < 0.5 ? '#6f8c3e' : '#a9bb66'; P2.fillLeaf(g, box.x0 + box.w * P.r(), box.y0 + box.h * (0.5 + P.r() * 0.45), 0.4, P.r() * 6.28, 0.25); } }, '#6f8c3e');
  P.innerShade('#2a3418', { alpha: 0.3, blurPx: 6 });
};
const rockPaint = (col) => (P) => {
  const { box } = P; base2(P, col, 0.12);
  P.layer((g) => { g.fillStyle = P2.shade(col, -0.2); g.beginPath(); g.moveTo(box.x0 + box.w * 0.55, box.y1); g.lineTo(box.x1 + 0.1, box.y0 + box.h * 0.4); g.lineTo(box.x1 + 0.1, box.y0 - 0.1); g.lineTo(box.x0 + box.w * 0.45, box.y0 - 0.1); g.closePath(); g.fill(); }, P2.shade(col, -0.2), { lip: 0.6 });
  P.layer((g) => { g.fillStyle = '#86a052'; g.beginPath(); g.ellipse(box.x0 + box.w * 0.35, box.y1 - box.h * 0.08, box.w * 0.28, box.h * 0.16, 0.2, 0, 7); g.fill(); }, '#86a052');   // a moss cap
  P.marks('dot', { color: P2.shade(col, 0.35), alpha: 0.45, size: 0.03, density: 0.5 });
  P.innerShade(P2.shade(col, -0.6), { alpha: 0.35, blurPx: 8 });
};
const woodPaint = (wood = C.wood, planks = 3) => (P) => {
  const { box } = P; base2(P, wood, 0.08);
  P.layer((g) => { for (let k = 0; k < planks; k++) { g.fillStyle = P2.shade(wood, k % 2 ? 0.08 : -0.06); g.fillRect(box.x0 - 1, box.y0 + box.h * k / planks + 0.03, box.w + 2, box.h / planks - 0.06); } }, wood, { lip: 0.6 });
  P.marks('hatch', { color: P2.shade(wood, -0.35), alpha: 0.3, size: 0.04, angle: 0.03 });
  P.innerShade(P2.shade(wood, -0.6), { alpha: 0.35, blurPx: 6 });
};
// stone lantern (toro): plinth, post, a lit fire box, a curved cap with a finial
const lanternPts = () => P2.shape.fromDrawing((g) => {
  D.rect(g, -0.45, 0, 0.9, 0.25, 0.05); D.rect(g, -0.16, 0.2, 0.32, 0.9); D.rect(g, -0.4, 1.05, 0.8, 0.14, 0.04); D.rect(g, -0.32, 1.15, 0.64, 0.55, 0.05);
  D.poly(g, [[-0.62, 1.68], [0.62, 1.68], [0.3, 1.98], [-0.3, 1.98]]); D.ell(g, 0, 2.05, 0.12, 0.12);
}, { w: 1.4, h: 2.25, name: 'stone lantern' });
const lanternPaint = (P) => {
  const { box, g } = P; base2(P, C.stone, 0.1);
  P.layer((gg) => { gg.fillStyle = P2.shade(C.stone, -0.18); gg.fillRect(box.x0 - 1, box.y0 + box.h * 0.73, box.w + 2, box.h * 0.16); }, P2.shade(C.stone, -0.18), { rim: 0.6 });
  P.layer((gg) => { gg.fillStyle = '#3e3028'; gg.fillRect(-0.2, 1.22, 0.4, 0.4); }, '#3e3028');
  P.draw(() => { g.fillStyle = C.pane; g.fillRect(-0.14, 1.27, 0.28, 0.3); g.fillStyle = '#fff0c0'; g.fillRect(-0.06, 1.33, 0.12, 0.16); });
  P.glow((gc) => { gc.fillRect(-0.14, 1.27, 0.28, 0.3); });
  P.layer((gg) => { gg.fillStyle = '#86a052'; gg.beginPath(); gg.ellipse(-0.35, 0.22, 0.25, 0.08, 0, 0, 7); gg.fill(); }, '#86a052');
  P.marks('dot', { color: P2.shade(C.stone, -0.4), alpha: 0.35, size: 0.04, density: 0.5 });
  P.innerShade('#3a3024', { alpha: 0.35, blurPx: 6 });
};
// a paper lamp on a post (the warm note at dusk): a round lilac lantern
const lampPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.07, 0, 0.14, 2.6); D.rect(g, -0.07, 2.45, 0.5, 0.1); D.rect(g, 0.37, 2.3, 0.06, 0.22); D.ell(g, 0.4, 2.05, 0.3, 0.36); D.rect(g, -0.25, 0, 0.5, 0.14); }, { w: 1.7, h: 2.75, name: 'lamp' });
const lampPaint = (P) => {
  const { g } = P; P.fill('#4a3424');
  P.layer((gg) => { gg.fillStyle = C.wisL; gg.beginPath(); gg.ellipse(0.4, 2.05, 0.3, 0.36, 0, 0, 7); gg.fill(); }, C.wisL);
  P.draw(() => { g.fillStyle = P2.rgba('#fff2d0', 0.9); g.beginPath(); g.ellipse(0.4, 2.05, 0.18, 0.24, 0, 0, 7); g.fill(); g.strokeStyle = P2.rgba(C.wisD, 0.6); g.lineWidth = 0.04; for (const dy of [-0.15, 0, 0.15]) { g.beginPath(); g.moveTo(0.12, 2.05 + dy); g.lineTo(0.68, 2.05 + dy); g.stroke(); } });
  P.glow((gc) => { gc.beginPath(); gc.ellipse(0.4, 2.05, 0.26, 0.32, 0, 0, 7); gc.fill(); });
  P.innerShade('#1e120a', { alpha: 0.3, blurPx: 4 });
};
const benchPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -1, 0.5, 2, 0.16, 0.04); D.rect(g, -1, 0.95, 2, 0.32, 0.06); D.rect(g, -0.85, 0, 0.14, 1.0); D.rect(g, 0.71, 0, 0.14, 1.0); }, { w: 2.2, h: 1.35, name: 'bench' });
const cratePts = () => P2.shape.rect(1.6, 1.25);
const crateApplePaint = (fruit) => (P) => { woodPaint(C.woodL, 3)(P); P.layer((g) => { g.fillStyle = fruit; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(-0.6 + k * 0.24, 1.22 + (k % 2) * 0.06, 0.13, 0, 7); g.fill(); } }, fruit); };
const potPts = () => P2.shape.fromDrawing((g) => { D.poly(g, [[-0.38, 0], [0.38, 0], [0.48, 0.6], [-0.48, 0.6]]); for (let k = 0; k < 5; k++) D.ell(g, -0.35 + k * 0.17, 0.95 + (k % 2) * 0.2, 0.16, 0.36, -0.5 + k * 0.25); }, { w: 1.3, h: 1.5, name: 'pot' });
const potPaint = (P) => { const { box } = P; P.fill('#6f8f4c'); P.layer((g) => { g.fillStyle = C.coral; g.beginPath(); g.moveTo(-0.38, 0); g.lineTo(0.38, 0); g.lineTo(0.48, 0.6); g.lineTo(-0.48, 0.6); g.closePath(); g.fill(); }, C.coral, { rim: 0.6 }); P.layer((g) => { g.fillStyle = C.cream; g.fillRect(-0.47, 0.42, 0.94, 0.08); }, C.cream); P.marks('dot', { color: C.amber, alpha: 0.7, size: 0.06, density: 0.3, region: { ...box, y0: 0.8 } }); P.innerShade('#2a1608', { alpha: 0.3, blurPx: 5 }); };
const flowerBedPaint = (P) => {
  const { box } = P; base2(P, '#6f8f52', 0.1);
  P.layer((g) => { for (let k = 0; k < 14; k++) { g.fillStyle = '#86a35e'; P2.fillLeaf(g, box.x0 + box.w * P.r(), box.y0 + box.h * (0.1 + P.r() * 0.5), box.w * 0.08, Math.PI / 2 + (P.r() - 0.5), 0.3); } }, '#86a35e');
  P.layer((g) => { for (let k = 0; k < 10; k++) P2.motif.flower(g, box.x0 + box.w * (0.06 + P.r() * 0.88), box.y0 + box.h * (0.5 + P.r() * 0.42), box.w * 0.07, pick(['#f2dbe6', C.wisL, C.cream, '#f0b9a6']), C.amber); }, C.cream, { lip: 1 });
  P.innerShade('#2a3418', { alpha: 0.3, blurPx: 6 });
};
const tuftPaint = (col) => (P) => { base2(P, col, 0.12); P.marks('tick', { color: P2.shade(col, -0.3), alpha: 0.4, size: 0.08, angle: 0.2 }); P.innerShade(P2.shade(col, -0.5), { alpha: 0.3, blurPx: 5 }); };
// a cat (natural markings only): a sitting cat in profile-ish, tail curled, striped
const catPiece = (coat) => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(P2.shade(coat, -0.12)); D.ell(g, 0.45, 0.24, 0.34, 0.11, 0.5);                   // tail
  g.fillStyle = ink(coat); D.ell(g, 0, 0.42, 0.42, 0.42); D.ell(g, -0.16, 0.98, 0.3, 0.27);       // body, head
  g.fillStyle = ink(coat); D.poly(g, [[-0.4, 1.12], [-0.34, 1.42], [-0.18, 1.2]]); D.poly(g, [[-0.08, 1.2], [0.06, 1.4], [0.1, 1.12]]);
  g.fillStyle = ink(P2.mix(coat, C.cream, 0.6)); D.ell(g, -0.16, 0.32, 0.2, 0.26);                 // pale chest
  g.fillStyle = ink(P2.shade(coat, -0.35), 'print'); for (const y of [0.55, 0.7]) D.rect(g, 0.12, y, 0.24, 0.05, 0.02);
  g.fillStyle = ink('#2a1608', 'print'); D.ell(g, -0.27, 1.0, 0.035, 0.05); D.ell(g, -0.06, 1.0, 0.035, 0.05); D.ell(g, -0.16, 0.9, 0.04, 0.025);
}, { w: 1.9, h: 1.55, name: 'cat' });
// a giant shuttlecock (badminton): cork + a cone of feathers, a lilac band
const shuttlePts = () => P2.shape.fromDrawing((g) => { D.ell(g, 0, 0.28, 0.3, 0.28); D.poly(g, [[-0.26, 0.4], [0.26, 0.4], [0.62, 1.6], [-0.62, 1.6]]); }, { w: 1.4, h: 1.7, name: 'shuttle' });
const shuttlePaint = (P) => {
  const { g } = P; P.fill(C.cream);
  P.layer((gg) => { gg.fillStyle = '#e7dcc2'; for (let k = 0; k < 7; k++) { const x = -0.54 + k * 0.18; gg.beginPath(); gg.moveTo(x * 0.45, 0.42); gg.lineTo(x, 1.58); gg.lineTo(x + 0.15, 1.58); gg.lineTo((x + 0.15) * 0.45, 0.42); gg.closePath(); gg.fill(); } }, '#e7dcc2', { lip: 0.6 });
  P.layer((gg) => { gg.fillStyle = C.wis; gg.fillRect(-0.4, 0.72, 0.8, 0.1); }, C.wis);
  P.layer((gg) => { gg.fillStyle = C.woodL; gg.beginPath(); gg.ellipse(0, 0.28, 0.3, 0.28, 0, 0, 7); gg.fill(); }, C.woodL);
  P.draw(() => { g.strokeStyle = P2.rgba('#8a7a5a', 0.5); g.lineWidth = 0.025; for (let k = 0; k < 7; k++) { const x = -0.46 + k * 0.155; g.beginPath(); g.moveTo(x * 0.5, 0.45); g.lineTo(x * 1.25, 1.55); g.stroke(); } });
  P.innerShade('#5a4a30', { alpha: 0.3, blurPx: 5 });
};
const netPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -2.9, 0, 0.12, 1.75); D.rect(g, 2.78, 0, 0.12, 1.75); D.rect(g, -2.85, 1.0, 5.7, 0.72, 0.03); }, { w: 6, h: 1.85, name: 'net' });
const netPaint = (P) => {
  const { g } = P; P.fill('#4a3424');
  P.layer((gg) => { gg.fillStyle = P2.rgba('#3b3a3a', 0.4); gg.fillRect(-2.8, 1.02, 5.6, 0.6); }, '#5a5a58', { lip: 0 });
  P.draw(() => { g.strokeStyle = P2.rgba(C.cream, 0.7); g.lineWidth = 0.03; for (let x = -2.8; x <= 2.8; x += 0.2) { g.beginPath(); g.moveTo(x, 1.02); g.lineTo(x, 1.62); g.stroke(); } for (let y = 1.06; y <= 1.62; y += 0.14) { g.beginPath(); g.moveTo(-2.8, y); g.lineTo(2.8, y); g.stroke(); } });
  P.layer((gg) => { gg.fillStyle = C.cream; gg.fillRect(-2.85, 1.6, 5.7, 0.12); }, C.cream);
};
// a signpost with the places it points to, printed in ink
const signPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.1, 0, 0.2, 3.1); D.poly(g, [[-1.4, 2.35], [1.2, 2.35], [1.5, 2.6], [1.2, 2.85], [-1.4, 2.85]]); D.poly(g, [[1.4, 1.65], [-1.2, 1.65], [-1.5, 1.9], [-1.2, 2.15], [1.4, 2.15]]); }, { w: 3.2, h: 3.2, name: 'signpost' });
const signPaint = (a, b) => (P) => {
  woodPaint(C.woodL, 1)(P);
  P.layer((g) => { g.fillStyle = C.cream; D.poly(g, [[-1.3, 2.42], [1.15, 2.42], [1.38, 2.6], [1.15, 2.78], [-1.3, 2.78]]); D.poly(g, [[1.3, 1.72], [-1.15, 1.72], [-1.38, 1.9], [-1.15, 2.08], [1.3, 2.08]]); }, C.cream, { lip: 0.6 });
  text(P, a, 0, 2.6, 0.26, C.ink); text(P, b, 0, 1.9, 0.26, C.ink);
};

// ---- buildings: box folds with this world's prints -----------------------------------------------------------------
function frontPaint({ wall = C.wall, trim = C.wood, door = C.teal, windows = 2, sign = null, signColor = C.ink, arch = false, extra = null } = {}) {
  return (P) => {
    const { box, g } = P, w = box.w, h = box.h;
    base2(P, wall, 0.07);
    P.marks('dab', { color: P2.shade(wall, -0.12), alpha: 0.35, size: 0.04, density: 0.25 });       // plaster flecks
    P.layer((gg) => { gg.fillStyle = trim; gg.fillRect(box.x0 - 1, box.y0 - 1, w + 2, h * 0.1 + 1); gg.fillRect(box.x0 - 1, box.y1 - h * 0.07, w + 2, h * 0.08); gg.fillRect(box.x0 - 1, box.y0, w * 0.06, h); gg.fillRect(box.x1 - w * 0.06, box.y0, w * 0.06 + 1, h); }, trim, { lip: 0.8 });
    const dw = Math.min(1.2, w * 0.22), dh = h * 0.58;
    P.layer((gg) => { gg.fillStyle = door; D.rect(gg, -dw / 2, box.y0 + h * 0.09, dw, dh, arch ? dw / 2 : 0.08); }, door, { rim: 0.6 });
    P.draw(() => { g.strokeStyle = P2.rgba(P2.shade(door, -0.4), 0.6); g.lineWidth = 0.05; g.beginPath(); g.moveTo(0, box.y0 + h * 0.12); g.lineTo(0, box.y0 + h * 0.09 + dh - 0.15); g.stroke(); g.fillStyle = C.amber; g.beginPath(); g.arc(dw * 0.3, box.y0 + h * 0.38, 0.06, 0, 7); g.fill(); });
    const ws = Math.min(1.0, w * 0.17), wy = box.y0 + h * 0.42;
    const wx = windows === 2 ? [-w * 0.3, w * 0.3] : windows === 1 ? [w * 0.3] : [];
    P.layer((gg) => { gg.fillStyle = trim; for (const x of wx) D.rect(gg, x - ws / 2 - 0.1, wy - 0.1, ws + 0.2, ws * 1.1 + 0.2, arch ? ws / 2 : 0.05); }, trim, { lip: 0.7 });
    P.draw(() => { for (const x of wx) { g.fillStyle = C.pane; D.rect(g, x - ws / 2, wy, ws, ws * 1.1, arch ? ws / 2 - 0.1 : 0.03); g.fillStyle = '#fff0c4'; D.rect(g, x - ws * 0.2, wy + ws * 0.3, ws * 0.4, ws * 0.4, 0.05); g.fillStyle = P2.shade(trim, -0.2); g.fillRect(x - 0.03, wy, 0.06, ws * 1.1); g.fillRect(x - ws / 2, wy + ws * 0.5, ws, 0.06); } });
    P.glow((gc) => { for (const x of wx) D.rect(gc, x - ws / 2, wy, ws, ws * 1.1, 0.03); });
    P.layer((gg) => { gg.fillStyle = C.coral; for (const x of wx) D.rect(gg, x - ws / 2 - 0.15, wy - 0.32, ws + 0.3, 0.22, 0.05); }, C.coral, { lip: 0.8 });   // flower boxes
    P.layer((gg) => { for (const x of wx) for (let k = 0; k < 4; k++) { gg.fillStyle = pick([C.wisL, C.cream, C.amber]); gg.beginPath(); gg.arc(x - ws / 2 + k * ws / 3, wy - 0.1, 0.1, 0, 7); gg.fill(); } }, C.cream);
    if (sign) {
      const sw = Math.min(w * 0.7, 0.26 * sign.length + 0.7), sy = box.y0 + h * 0.78;
      P.layer((gg) => { gg.fillStyle = C.cream; D.rect(gg, -sw / 2, sy - 0.26, sw, 0.52, 0.12); }, C.cream, { rim: 0.8 });
      text(P, sign, 0, sy, 0.34, signColor);
    }
    if (extra) extra(P);
    P.innerShade('#4a3018', { alpha: 0.25, blurPx: 10 });
  };
}
const gablePaint = (wall = C.wall, trim = C.wood) => (P) => {
  const { box, g } = P; base2(P, wall, 0.08);
  P.layer((gg) => { gg.fillStyle = trim; gg.fillRect(box.x0 - 1, box.y0 - 1, box.w + 2, box.h * 0.08 + 1); for (let k = 1; k < 3; k++) gg.fillRect(box.x0 + box.w * k / 3 - 0.06, box.y0, 0.12, box.h * 0.6); }, trim, { lip: 0.7 });
  P.layer((gg) => { gg.fillStyle = trim; gg.beginPath(); gg.arc((box.x0 + box.x1) / 2, box.y0 + box.h * 0.72, 0.36, 0, 7); gg.fill(); }, trim);
  P.draw(() => { g.fillStyle = C.pane; g.beginPath(); g.arc((box.x0 + box.x1) / 2, box.y0 + box.h * 0.72, 0.24, 0, 7); g.fill(); });
  P.glow((gc) => { gc.beginPath(); gc.arc((box.x0 + box.x1) / 2, box.y0 + box.h * 0.72, 0.24, 0, 7); gc.fill(); });
  P.innerShade('#4a3018', { alpha: 0.3, blurPx: 10 });
};
const roofPaint = (col) => (P) => { base2(P, col, 0.08); P2.scallopTiles(P, P.box, { color: col, rows: 6 }); P.innerShade(P2.shade(col, -0.6), { alpha: 0.3, blurPx: 10 }); };

function building(id, x, z, yaw, dims, paints, { solid = 0.42 } = {}) {
  const node = boxFold({ ...dims, overhang: 0.35, paper: H.paper, seed: Math.round(x * 31 + z * 17 + SPREADS.length * 7) & 1023, paints, print: H.cardOpts(x, z) });
  const cx = x - Math.sin(yaw) * dims.d * PIECE / 2, cz = z - Math.cos(yaw) * dims.d * PIECE / 2;
  const h = popup(null, null, { node, height: dims.wallH + dims.roofH, x, z, yaw, solid: Math.max(dims.w, dims.d) * solid, wx: cx, wz: cz, level: true });
  H.glowing(h.group);
  const door = [x + Math.sin(yaw) * 2.6, z + Math.cos(yaw) * 2.6];
  return { h, node, cx, cz, door };
}

// ---- the hero: Vivian, a small 3D paper model (frontal + profile T per part, limbs on pivots; mechanisms.md 12) ------
const heroDoll = () => {
  const g = new H.THREE.Group(), body = new H.THREE.Group(); g.add(body);
  const PROFILE = -Math.PI / 2, T = 0.05, GAP = 0.03, SIDE = 0.01;
  const card = ([pts, paint], seed, { x = 0, y = 0, z = 0, ry = 0, parent = body, back = 'mirror', name = '', cut = null } = {}) => {
    const m = makeCard(pts, { paint, paper: H.paper, thickness: T, edgeWidth: 0.04, pxPerUnit: 64, seed, back, folds: [], geomPts: cut });
    m.position.set(x, y, z); m.rotation.y = ry; m.name = name; parent.add(m); return m;
  };
  const ext = ([pts]) => pts.reduce((e, [x, y]) => ({ x0: Math.min(e.x0, x), x1: Math.max(e.x1, x), y0: Math.min(e.y0, y), y1: Math.max(e.y1, y) }), { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity });
  const behind = (piece, z0) => z0 - T / 2 - GAP - ext(piece).x1;
  const band = (pts, lo, hi, k = 1) => [[lo, 1], [hi, -1]].reduce((poly, [v, s]) => {
    const out = [], ok = (p) => s * (p[k] - v) >= 0;
    poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; if (ok(a)) out.push(a); if (ok(a) !== ok(b)) { const t = (v - a[k]) / (b[k] - a[k]); out.push(k ? [a[0] + (b[0] - a[0]) * t, v] : [v, a[1] + (b[1] - a[1]) * t]); } });
    return out;
  }, pts);
  const plain = (c) => (P) => { P.gradient(P2.shade(c, 0.08), P2.shade(c, -0.1), 0.5); P.felt(); P.innerShade(P2.shade(c, -0.5), { alpha: 0.25, blurPx: 8 }); };
  const cardi = '#8f73b8', cardiSide = '#7c62a4', collar = '#f3e8d2', denim = '#3f4f72', skin = '#f2d8bc', hair = '#2b2220';
  const Z = { bun: 0.16, face: 0.08, jacket: 0, legs: -0.16 };
  const jacketFront = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(cardi); D.rect(gg, -0.38, 0, 0.76, 1.28, 0.22);
    gg.fillStyle = ink(collar); D.poly(gg, [[-0.22, 1.28], [0.22, 1.28], [0.06, 0.8], [-0.06, 0.8]]);    // a cream tee under a V cardigan
    gg.fillStyle = ink('#6c8a3c', 'print'); D.ell(gg, 0, 1.08, 0.06, 0.09);                            // a tiny matcha leaf on the tee
    gg.fillStyle = ink('#7a5ea6', 'print'); D.rect(gg, -0.38, 0.1, 0.76, 0.05); D.rect(gg, -0.3, 0.25, 0.18, 0.16, 0.04);
    gg.fillStyle = ink(collar, 'print'); for (const y of [0.65, 0.48, 0.31]) D.ell(gg, 0.08, y, 0.035, 0.035);
  }, { w: 0.85, h: 1.3, name: 'cardigan' });
  const jacketY = 0.78, jx = ext(jacketFront), jacketTop = jacketY + jx.y1;
  card(jacketFront, 301, { y: jacketY, z: Z.jacket, back: plain(P2.shade(cardi, -0.06)), name: 'cardigan' });
  const jacketSidePiece = P2.drawnPiece((gg, ink) => { gg.fillStyle = ink(cardiSide); D.rect(gg, -0.24, 0, 0.48, 1.24, 0.18); gg.fillStyle = ink('#664f8c', 'print'); D.rect(gg, -0.02, 0.05, 0.04, 1.1); }, { w: 0.55, h: 1.3, name: 'cardigan side' });
  const TORSO = 0.32, jacketSideZ = behind(jacketSidePiece, Z.jacket), jacketBack = Z.jacket - T / 2 - GAP - TORSO;
  card(jacketSidePiece, 302, { y: 0.8, z: jacketSideZ, ry: PROFILE, name: 'cardigan side', cut: band(jacketSidePiece[0], jacketBack - jacketSideZ, 9, 0) });
  const legFront = (i) => P2.drawnPiece((gg, ink) => { gg.fillStyle = ink(denim); D.rect(gg, -0.1, 0.18, 0.2, 0.8, 0.05); gg.fillStyle = ink('#f1ead8'); D.rect(gg, -0.12, 0, 0.24, 0.22, 0.07); gg.fillStyle = ink('#d1684d', 'print'); D.rect(gg, -0.12, 0.02, 0.24, 0.04); }, { w: 0.3, h: 1.0, name: `leg ${i}` });
  const legSide = (i) => P2.drawnPiece((gg, ink) => { gg.fillStyle = ink(P2.shade(denim, -0.08)); D.rect(gg, -0.1, 0.18, 0.2, 0.8, 0.05); gg.fillStyle = ink('#f1ead8'); D.rect(gg, -0.1, 0, 0.3, 0.22, 0.08); }, { w: 0.45, h: 1.0, name: `leg ${i} side` });
  const hipX = ext(legFront(0)).x1 + T / 2 + SIDE;
  const legs = [-hipX, hipX].map((x, i) => {
    const hip = new H.THREE.Group(); hip.position.set(x, 0.95, Z.legs); body.add(hip);
    const side = legSide(i);
    card(legFront(i), 310 + i, { y: -0.97, parent: hip, name: `leg ${i}` });
    card(side, 320 + i, { y: -0.97, z: behind(side, 0), ry: PROFILE, parent: hip, name: `leg ${i} side` });
    return hip;
  });
  // the head: a bob haircut framing the face (hair printed round it; the back is all hair), bangs, a rosy smile
  const face = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(hair); D.rect(gg, -0.4, 0.02, 0.8, 0.74, 0.3);
    gg.fillStyle = ink(skin); D.ell(gg, 0, 0.34, 0.3, 0.32);
    gg.fillStyle = ink(hair, 'print'); D.rect(gg, -0.3, 0.5, 0.6, 0.18, 0.08);
    gg.fillStyle = ink('#2a1608', 'print'); D.ell(gg, -0.12, 0.33, 0.04, 0.05); D.ell(gg, 0.12, 0.33, 0.04, 0.05);
    gg.fillStyle = ink('#e7a08a', 'print'); D.ell(gg, -0.19, 0.23, 0.05, 0.03); D.ell(gg, 0.19, 0.23, 0.05, 0.03);
    gg.fillStyle = ink('#8a3a22', 'print'); D.rect(gg, -0.06, 0.15, 0.12, 0.03, 0.015);
  }, { w: 0.85, h: 0.8, name: 'face' });
  card(face, 304, { y: 1.88, z: Z.face, back: plain(hair), name: 'face' });
  const bunY = 2.56, headY = 1.86;
  const headSide = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(P2.shade(skin, -0.04)); D.ell(gg, 0.04, 0.36, 0.3, 0.34);
    gg.fillStyle = ink(hair); D.rect(gg, -0.36, 0.04, 0.46, 0.72, 0.24);
    gg.fillStyle = ink('#2a1608', 'print'); D.ell(gg, 0.24, 0.34, 0.03, 0.045);
  }, { w: 0.8, h: 0.8, name: 'head side' });
  const headSideZ = behind(headSide, Z.face), headBack = headSideZ + ext(headSide).x0;
  card(headSide, 305, { y: headY, z: headSideZ, ry: PROFILE, name: 'head side', cut: band(headSide[0], jacketTop + GAP - headY, bunY - GAP - headY) });
  // a little top bun with a lilac scrunchie (front and profile)
  const bun = (c) => P2.drawnPiece((gg, ink) => { gg.fillStyle = ink(c); D.ell(gg, 0, 0.17, 0.17, 0.15); gg.fillStyle = ink('#9b80c2'); D.rect(gg, -0.13, 0, 0.26, 0.08, 0.04); }, { w: 0.4, h: 0.35, name: 'bun' });
  card(bun(hair), 306, { y: bunY, z: Z.bun, name: 'bun' });
  const bunSide = bun(P2.shade(hair, 0.06));
  card(bunSide, 307, { y: bunY, z: behind(bunSide, Z.face), ry: PROFILE, name: 'bun side' });
  const armArt = (c, name) => P2.drawnPiece((gg, ink) => { gg.fillStyle = ink(c); D.rect(gg, -0.1, 0.14, 0.2, 0.66, 0.09); gg.fillStyle = ink(P2.shade(c, -0.12)); D.rect(gg, -0.1, 0.12, 0.2, 0.09, 0.04); gg.fillStyle = ink(skin); D.ell(gg, 0, 0.08, 0.09, 0.08); }, { w: 0.3, h: 0.85, name });
  const shoulderX = jx.x1 + ext(armArt(cardi, 'arm')).x1 + SIDE;
  const arms = [-shoulderX, shoulderX].map((x, i) => {
    const sh = new H.THREE.Group(); sh.position.set(x, 1.98, Z.jacket); body.add(sh);
    const side = armArt(cardiSide, `arm ${i} side`);
    card(armArt(cardi, `arm ${i}`), 330 + i, { y: -0.8, parent: sh, name: `arm ${i}` });
    card(side, 340 + i, { y: -0.8, z: behind(side, 0), ry: PROFILE, parent: sh, name: `arm ${i} side` });
    return sh;
  });
  // an iced matcha in the right hand (in profile: a cup, a green drink, a straw)
  const cup = P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink('#eef0e4'); D.poly(gg, [[-0.13, 0], [0.13, 0], [0.17, 0.42], [-0.17, 0.42]]);
    gg.fillStyle = ink('#8ea44e'); D.poly(gg, [[-0.12, 0.03], [0.12, 0.03], [0.15, 0.34], [-0.15, 0.34]]);
    gg.fillStyle = ink('#9b80c2'); D.rect(gg, 0.02, 0.4, 0.05, 0.24);
    gg.fillStyle = ink('#f4f6ec', 'print'); D.rect(gg, -0.15, 0.24, 0.3, 0.03);
  }, { w: 0.45, h: 0.7, name: 'matcha' });
  card(cup, 350, { y: -0.8 - GAP - ext(cup).y1, ry: PROFILE, parent: arms[1], name: 'matcha' });
  // a canvas tote on the back with a printed leaf
  const tote = (side) => P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(side ? '#e2d6b8' : '#ece1c4'); D.rect(gg, side ? -0.22 : -0.32, 0, side ? 0.44 : 0.64, 0.8, 0.08);
    gg.fillStyle = ink('#9a6a42'); D.rect(gg, side ? -0.03 : -0.2, 0.76, 0.06, 0.4); if (!side) D.rect(gg, 0.14, 0.76, 0.06, 0.4);
    if (!side) { gg.fillStyle = ink('#6c8a3c', 'print'); D.ell(gg, 0, 0.42, 0.14, 0.2, 0.5); }
  }, { w: 0.75, h: 1.25, name: 'tote' });
  const toteSide = tote(true), bs = ext(toteSide), toteY = 0.96, DEPTH = 0.25;
  const toteSideZ = jacketBack - GAP - bs.x1, toteZ = toteSideZ + bs.x1 - DEPTH - GAP - T / 2;
  card(toteSide, 361, { x: T + SIDE, y: toteY, z: toteSideZ, ry: PROFILE, name: 'tote side', cut: band(toteSide[0], bs.x1 - DEPTH, 9, 0) });
  card(tote(false), 360, { y: toteY, z: Math.min(toteZ, headBack - T / 2 - GAP), name: 'tote' });
  const legLen = 0.97 * 1.25, stepLen = 1.2, R = stepLen / (2 * legLen);
  const leg = (ph, gait) => { const u = (ph / Math.PI) % 2, A = gait * R; if (u >= 1) return A * (3 - 2 * u); const e = u * u * (3 - 2 * u); return A * (2 * e - 1); };
  g.userData.stride = (walked, gait) => {
    const ph = walked / stepLen * Math.PI, l0 = leg(ph, gait), l1 = leg(ph + Math.PI, gait);
    legs[0].rotation.x = -l0; legs[1].rotation.x = -l1;
    arms[0].rotation.x = l0 * 0.7; arms[1].rotation.x = l1 * 0.7 * 0.3;
    body.position.y = Math.abs(Math.sin(ph)) * 0.04 * gait;
  };
  return g;
};


// ---- props that only some spreads use ------------------------------------------------------------------------------
const mastPts = () => P2.shape.fromDrawing((g) => { D.poly(g, [[-0.5, 0], [0.5, 0], [0.12, 7], [-0.12, 7]]); D.ell(g, 0, 7.15, 0.28, 0.28); }, { w: 1.2, h: 7.5, name: 'mast' });
const mastPaint = (P) => { const { g } = P; P.fill('#c9b998'); P.draw(() => { g.strokeStyle = '#7a6a50'; g.lineWidth = 0.07; for (let y = 0.4; y < 7; y += 0.6) { const w0 = 0.5 - y * 0.054; g.beginPath(); g.moveTo(-w0, y); g.lineTo(w0, y + 0.6); g.moveTo(w0, y); g.lineTo(-w0, y + 0.6); g.stroke(); } }); P.layer((gg) => { gg.fillStyle = C.coral; gg.beginPath(); gg.arc(0, 7.15, 0.26, 0, 7); gg.fill(); }, C.coral); P.glow((gc) => { gc.beginPath(); gc.arc(0, 7.15, 0.18, 0, 7); gc.fill(); }); };
const gearPts = () => { const p = []; for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2, r = 0.9 + (Math.cos(a * 10) > 0.3 ? 0.22 : 0); p.push([Math.cos(a) * r, 1.15 + Math.sin(a) * r]); } return p; };
const gearPaint = (P) => { base2(P, C.amber, 0.1); P.layer((g) => { g.fillStyle = P2.shade(C.amber, -0.25); g.beginPath(); g.arc(0, 1.15, 0.38, 0, 7); g.fill(); }, P2.shade(C.amber, -0.25)); P.marks('rivet', { color: P2.shade(C.amber, -0.4), alpha: 0.6, size: 0.12, density: 0.6 }); P.innerShade('#4a3010', { alpha: 0.3, blurPx: 6 }); };
const boardPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -2.1, 0, 0.22, 3.4); D.rect(g, 1.88, 0, 0.22, 3.4); D.rect(g, -2.0, 1.2, 4.0, 2.2, 0.08); D.poly(g, [[-2.4, 3.35], [2.4, 3.35], [2.0, 3.85], [-2.0, 3.85]]); }, { w: 5, h: 4, name: 'yap board' });
const boardPaint = (P) => {
  const { g } = P; woodPaint(C.wood, 1)(P);
  P.layer((gg) => { gg.fillStyle = '#c99a62'; D.rect(gg, -1.85, 1.35, 3.7, 1.9, 0.05); }, '#c99a62', { rim: 0.6 });
  P.layer((gg) => { const notes = [[-1.35, 2.55, C.cream, -0.08], [-0.25, 2.65, '#f0d6e0', 0.06], [0.95, 2.5, C.wisL, -0.05], [-0.85, 1.75, '#e8f0c8', 0.07], [0.45, 1.78, C.cream, -0.04]]; for (const [nx, ny, c, a] of notes) { gg.save(); gg.translate(nx, ny); gg.rotate(a); gg.fillStyle = c; gg.fillRect(-0.45, -0.32, 0.9, 0.64); gg.restore(); } }, C.cream, { lip: 1 });
  P.draw(() => { g.fillStyle = C.coral; for (const [nx, ny] of [[-1.35, 2.82], [-0.25, 2.92], [0.95, 2.77], [-0.85, 2.02], [0.45, 2.05]]) { g.beginPath(); g.arc(nx, ny, 0.06, 0, 7); g.fill(); } g.strokeStyle = P2.rgba(C.ink, 0.45); g.lineWidth = 0.04; for (const [nx, ny] of [[-1.35, 2.55], [-0.25, 2.65], [0.95, 2.5], [-0.85, 1.75], [0.45, 1.78]]) for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(nx - 0.3, ny + 0.12 - k * 0.14); g.lineTo(nx + 0.25 - (k === 2 ? 0.2 : 0), ny + 0.12 - k * 0.14); g.stroke(); } });
  P.layer((gg) => { gg.fillStyle = C.coral; D.poly(gg, [[-2.4, 3.35], [2.4, 3.35], [2.0, 3.85], [-2.0, 3.85]]); }, C.coral, { rim: 0.6 });
  text(P, 'yap board', 0, 3.6, 0.36, C.cream);
};
const stallPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -2.2, 0.35, 4.4, 1.5, 0.08); D.rect(g, -2.1, 1.8, 0.16, 1.6); D.rect(g, 1.94, 1.8, 0.16, 1.6); D.poly(g, [[-2.6, 3.3], [2.6, 3.3], [2.3, 4.1], [-2.3, 4.1]]); D.ell(g, -1.4, 0.35, 0.36, 0.36); D.ell(g, 1.4, 0.35, 0.36, 0.36); }, { w: 5.4, h: 4.3, name: 'picks stall' });
const stallPaint = (P) => {
  const { g } = P; P.fill(C.woodL);
  P.layer((gg) => { gg.fillStyle = C.teaB; D.rect(gg, -2.2, 0.35, 4.4, 1.5, 0.08); }, C.teaB, { rim: 0.5 });
  P.layer((gg) => { gg.fillStyle = C.cream; D.rect(gg, -1.6, 0.75, 3.2, 0.7, 0.2); }, C.cream);
  text(P, 'picks', 0, 1.1, 0.5, C.ink);
  P.layer((gg) => { for (let k = 0; k < 8; k++) { gg.fillStyle = k % 2 ? C.cream : C.coral; const x0 = -2.6 + k * 0.65, x1 = x0 + 0.65; gg.beginPath(); gg.moveTo(x0, 3.3); gg.lineTo(x1, 3.3); gg.lineTo(x1 - 0.04, 4.1); gg.lineTo(x0 + 0.04, 4.1); gg.closePath(); gg.fill(); } }, C.coral, { lip: 0.8 });
  P.layer((gg) => { for (let k = 0; k < 8; k++) { gg.fillStyle = k % 2 ? C.cream : C.coral; gg.beginPath(); gg.arc(-2.27 + k * 0.65, 3.3, 0.33, Math.PI, 0); gg.fill(); } }, C.coral);
  P.layer((gg) => { for (const [cx, c] of [[-1.5, C.teaB], [-0.6, C.amber], [0.4, '#d9b48a'], [1.3, C.wis]]) { gg.fillStyle = c; D.ell(gg, cx, 2.05, 0.32, 0.22); } }, C.amber);
  P.layer((gg) => { gg.fillStyle = '#5a4030'; D.ell(gg, -1.4, 0.35, 0.36, 0.36); D.ell(gg, 1.4, 0.35, 0.36, 0.36); }, '#5a4030');
  P.draw(() => { g.fillStyle = C.woodL; for (const cx of [-1.4, 1.4]) { g.beginPath(); g.arc(cx, 0.35, 0.12, 0, 7); g.fill(); } });
  P.innerShade('#3a2010', { alpha: 0.25, blurPx: 8 });
};
const mailPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.18, 0, 0.36, 1.6); D.rect(g, -0.9, 1.5, 1.8, 1.3, 0.5); D.ell(g, 1.25, 3.4, 0.9, 0.55); D.poly(g, [[0.6, 3.0], [0.9, 2.95], [0.5, 2.6]]); }, { w: 4.8, h: 4.1, name: 'mailbox' });   // wide enough for the bubble (it reaches x = 2.15)
const mailPaint = (P) => {
  const { g } = P; P.fill('#5a4030');
  P.layer((gg) => { gg.fillStyle = C.coral; D.rect(gg, -0.9, 1.5, 1.8, 1.3, 0.5); }, C.coral, { rim: 0.6 });
  P.layer((gg) => { gg.fillStyle = '#3b2a24'; D.rect(gg, -0.5, 2.2, 1.0, 0.12, 0.05); }, '#3b2a24');
  P.layer((gg) => { gg.fillStyle = C.cream; D.ell(gg, 1.25, 3.4, 0.9, 0.55); D.poly(gg, [[0.6, 3.0], [0.9, 2.95], [0.5, 2.6]]); }, C.cream, { rim: 0.8 });
  text(P, 'ask me', 1.25, 3.42, 0.4, C.ink);
  P.draw(() => { g.fillStyle = C.amber; D.rect(g, -0.3, 1.75, 0.6, 0.25, 0.05); });
  P.innerShade('#3a1008', { alpha: 0.25, blurPx: 6 });
};
// a speech bubble on a stick (AMA), a music note on a stick (recital hall)
const bubblePts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.06, 0, 0.12, 1.6); D.ell(g, 0, 2.1, 0.75, 0.55); D.poly(g, [[-0.25, 1.62], [0.1, 1.62], [-0.05, 1.4]]); }, { w: 1.7, h: 2.8, name: 'bubble' });
const bubblePaint = (word, col) => (P) => { P.fill(C.woodL); P.layer((g) => { g.fillStyle = col; D.ell(g, 0, 2.1, 0.75, 0.55); D.poly(g, [[-0.25, 1.62], [0.1, 1.62], [-0.05, 1.4]]); }, col, { rim: 0.8 }); text(P, word, 0, 2.1, 0.5, C.ink); };
const notePts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.06, 0, 0.12, 1.5); D.ell(g, -0.15, 1.7, 0.32, 0.24, -0.4); D.rect(g, 0.1, 1.7, 0.1, 1.0); D.poly(g, [[0.1, 2.7], [0.55, 2.4], [0.55, 2.2], [0.2, 2.45]]); }, { w: 1.4, h: 2.9, name: 'note' });
const notePaint = (col) => (P) => { P.fill(C.woodL); P.layer((g) => { g.fillStyle = col; D.ell(g, -0.15, 1.7, 0.32, 0.24, -0.4); g.fillRect(0.1, 1.7, 0.1, 1.0); D.poly(g, [[0.1, 2.7], [0.55, 2.4], [0.55, 2.2], [0.2, 2.45]]); }, col, { rim: 0.6 }); };
// a grand piano in profile, lid up: dark plum lacquer printed matte, cream keys, gold trim
const pianoPts = () => P2.shape.fromDrawing((g) => {
  D.poly(g, [[-1.6, 0.9], [1.5, 0.9], [1.7, 1.3], [1.2, 1.55], [-1.6, 1.55]]); D.poly(g, [[-1.5, 1.5], [1.3, 1.5], [-0.4, 3.0]]);
  for (const x of [-1.4, 1.2]) D.rect(g, x, 0, 0.2, 1.0); D.rect(g, -0.2, 0, 0.12, 1.0); D.rect(g, -0.25, 0, 0.6, 0.12);
}, { w: 3.8, h: 3.2, name: 'grand piano' });
const pianoPaint = (P) => {
  const { g } = P, lac = '#3d3048'; P.fill(lac); P.felt(0.4);
  P.layer((gg) => { gg.fillStyle = P2.shade(lac, 0.2); D.poly(gg, [[-1.5, 1.5], [1.3, 1.5], [-0.4, 3.0]]); }, P2.shade(lac, 0.2), { rim: 0.6 });
  P.layer((gg) => { gg.fillStyle = C.amber; gg.fillRect(-1.6, 1.28, 3.1, 0.07); }, C.amber);
  P.layer((gg) => { gg.fillStyle = C.cream; gg.fillRect(-1.6, 1.0, 0.7, 0.22); }, C.cream);
  P.draw(() => { g.fillStyle = '#2a2030'; for (let k = 0; k < 6; k++) g.fillRect(-1.55 + k * 0.11, 1.12, 0.05, 0.1); });
  P.marks('dot', { color: C.wisL, alpha: 0.35, size: 0.03, density: 0.2 });
  P.innerShade('#100810', { alpha: 0.3, blurPx: 6 });
};
// a microphone on a stand with an ON AIR light (radio shack)
const micPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.06, 0, 0.12, 2.4); D.rect(g, -0.45, 0, 0.9, 0.12); D.rect(g, -0.2, 2.3, 0.4, 0.75, 0.2); }, { w: 1.1, h: 3.2, name: 'mic' });
const micPaint = (P) => { P.fill('#4a3a34'); P.layer((g) => { g.fillStyle = '#9fa5a8'; D.rect(g, -0.2, 2.3, 0.4, 0.75, 0.2); }, '#9fa5a8', { rim: 0.6 }); P.marks('hatch', { color: '#5a6064', alpha: 0.5, size: 0.06, region: { x0: -0.2, x1: 0.2, y0: 2.4, y1: 3.0 } }); };

// ---- keep-outs and groups (per spread) ---------------------------------------------------------------------------
const LIFE = { chimneys: [], flowers: [], creatures: [] };
const free = (x, z, m = 0) => onPage(x, z, 1.3 + m) && Math.abs(x) > 0.9 + m && (!BUILD || (BUILD.laneDist(x, z) > 1.5 + m && BUILD.keep.every(([hx, hz, r]) => Math.hypot(x - hx, z - hz) > r + m)));
const mark = (x, z, r) => BUILD.keep.push([x, z, r]);
const K = {
  rock: () => { const w = between(2.4, 3.4); return [P2.roughen(mound(w, w * 0.55, 4, 0.1), rnd), rockPaint(pick([C.stone, '#a89c86', '#bfb39b']))]; },
  lantern: () => [lanternPts(), lanternPaint],
  pot: () => [potPts(), potPaint],
  flowers: () => [P2.roughen(mound(4.0, 1.5, 9, 0.25), rnd), flowerBedPaint],
  tuft: () => [P2.shape.mound(rnd, { w: 2.4, h: 1.9, lobes: 7, depth: 0.42 }), tuftPaint(pick(['#8e9c5a', '#7f9450']))],
  crate: () => [cratePts(), crateApplePaint(pick([C.coral, C.amber, '#9a6aa0']))],
  bench: () => [benchPts(), woodPaint(C.wood, 2)],
  cat: () => catPiece(pick(['#d99a5a', '#7d746a', '#efe4d2'])),
  bamboo: () => [bambooPts(between(4.5, 6)), bambooPaint],
};
const VARIANTS = {}, NVAR = { rock: 4, tuft: 3, flowers: 4, pot: 3, crate: 3, lantern: 2, bench: 2, bamboo: 2 };
function variant(k) {
  const list = VARIANTS[k] || (VARIANTS[k] = []);
  if (!NVAR[k]) return K[k]();
  if (list.length < NVAR[k]) { const [pts, paint] = K[k](); list.push([pts, paint, H.printed(pts, paint)]); return list[list.length - 1]; }
  return list[Math.floor(rnd() * list.length)];
}
const BACK_TO_FRONT = ['bamboo', 'teabush', 'hydrangea', 'flowers', 'rock', 'lantern', 'crate', 'bench', 'pot', 'tuft', 'cat'];
function group(x, z, kinds, size = 1) {
  const rank = (k) => { const i = BACK_TO_FRONT.indexOf(k); return i < 0 ? BACK_TO_FRONT.length : i; };
  kinds = kinds.slice().sort((a, b) => rank(a) - rank(b));
  clusterLayout(x, z, { n: kinds.length, size: size * 4.6 * PIECE, seed: Math.round(x * 13 + z * 7) & 1023 }).forEach((c, i) => {
    if (!free(c.x, c.z, 0)) return;
    const k = kinds[i];
    if (k === 'teabush') { teaBush(c.x, c.z, { yaw: c.yaw, scale: c.scale * size * 0.75 }); return; }
    if (k === 'hydrangea') { hydrangea(c.x, c.z, { scale: c.scale * size * 0.9 }); LIFE.flowers.push([c.x, c.z]); return; }
    const [pts, paint, materials] = variant(k);
    const grow = k === 'cat' ? ONE : k === 'tuft' || k === 'rock' ? pick([1, 1, 1.5]) : 1;   // grass and stones mix 2x and 3x; cats stay small
    const h = popup(pts, paint, { materials, x: c.x, z: c.z, yaw: c.yaw, scale: c.scale * size * grow, sway: ['tuft', 'flowers', 'bamboo'].includes(k) ? 0.6 : 0, cross: k === 'bamboo', solid: ['rock', 'lantern', 'crate', 'bench'].includes(k) ? 0.5 : 0 });
    if (k === 'cat') LIFE.creatures.push([h, 'pet']);
    if (k === 'flowers') LIFE.flowers.push([c.x, c.z]);
  });
}
const wisteria = (x, z, s = 1) => { const h = between(7, 8.5) * s; return popup(wisteriaPts(h * 0.85, h), wisteriaPaint, { x, z, cross: true, sway: 0.7, solid: 0.6 }); };
const cloudPine = (x, z, s = 1) => { const h = between(6, 7.5) * s; return popup(pinePts(h * 0.85, h), pinePaint, { x, z, cross: 'half', sway: 0.3, solid: 0.6 }); };
const single = (pts, paint, o) => popup(pts, paint, o);
// tea rows: a few short rows of tea bushes, printed rows under them
const teaRows = (x0, z0, rows, per, dx = 3.4, dz = 2.6) => { for (let r = 0; r < rows; r++) for (let i = 0; i < per; i++) { const x = x0 + i * dx + (r % 2) * 1.2, z = z0 + r * dz; if (free(x, z, -0.6)) teaBush(x, z, { scale: 0.55 + rnd() * 0.1, yaw: (rnd() - 0.5) * 0.3 }); } };

// ---- printing a spread's two pages -------------------------------------------------------------------------------
const PPU = 34;
function printSpread(spec, n) {
  const W = Math.round(2 * BOOK.w * PPU), Hh = Math.round(BOOK.d * PPU);
  const c = document.createElement('canvas'); c.width = W; c.height = Hh;
  const g = c.getContext('2d'), r = P2.rng(91 + n * 7);
  const X = (x) => (x + BOOK.w) * PPU, Z = (z) => (z - PZ0) * PPU;
  g.fillStyle = C.page; g.fillRect(0, 0, W, Hh);
  const blob = (cx, cz, rx, rz, n2 = 44, wob = 0.12) => Array.from({ length: n2 }, (_, i) => { const a = i / n2 * Math.PI * 2, w = 1 + wob * Math.sin(a * 3 + cx) + wob * 0.6 * Math.sin(a * 5 + cz); return [cx + Math.cos(a) * rx * w, cz + Math.sin(a) * rz * w]; });
  const torn = (pts, fill, fringe = 'rgba(255,250,236,0.8)') => {
    g.beginPath(); pts.forEach(([x, z], i) => { const jx = (r() - 0.5) * 0.16, jz = (r() - 0.5) * 0.16; if (i) g.lineTo(X(x + jx), Z(z + jz)); else g.moveTo(X(x + jx), Z(z + jz)); }); g.closePath();
    g.fillStyle = fill; g.fill(); g.strokeStyle = fringe; g.lineWidth = 2.5; g.stroke();
  };
  const lane = (route, w = 1.1) => {
    const pts = route.pts, stroke = (col, width) => { g.strokeStyle = col; g.lineWidth = width * PPU; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.stroke(); };
    stroke(P2.rgba('#8f9c62', 0.35), w * 2 + 0.5); stroke(C.lane, w * 2); stroke(P2.rgba('#fffaf0', 0.5), w * 0.8);
    for (let k = 0; k < pts.length * 4; k++) { const [px, pz] = pts[Math.floor(r() * pts.length)]; g.fillStyle = r() < 0.6 ? P2.rgba(P2.shade(C.lane, -0.3), 0.5) : 'rgba(255,248,232,0.8)'; g.beginPath(); g.arc(X(px + (r() - 0.5) * w * 1.6), Z(pz + (r() - 0.5) * w * 1.6), 1.6 + r() * 1.6, 0, 7); g.fill(); }
  };
  const ticks = (cx, cz, rx, rz, n2 = 60) => { for (let k = 0; k < n2; k++) { const a = r() * 6.283, d = Math.sqrt(r()), x = cx + Math.cos(a) * rx * d, z = cz + Math.sin(a) * rz * d; g.strokeStyle = P2.rgba(r() < 0.5 ? '#748448' : '#94a05e', 0.7); g.lineWidth = 1.6; g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(x) + (r() - 0.5) * 4, Z(z) - 5 - r() * 4); g.stroke(); } };
  const hand = (str, x, z, size, col = 'rgba(80,60,45,0.8)', align = 'left', face = HAND, weight = '400') => { g.font = `${weight} ${size * PPU}px '${face}', Georgia, serif`; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(str, X(x), Z(z)); };
  // lawn under the scene, the spread's own floor, its lane
  torn(blob(-9.5, -4.5, 8.4, 9.6, 52, 0.08), C.lawn); torn(blob(9.5, -5, 8.4, 9.4, 52, 0.08), C.lawnB);
  ticks(-9.5, -4.5, 7.5, 8.5); ticks(9.5, -5, 7.5, 8.5);
  spec.print?.({ g, X, Z, r, torn, blob, lane, ticks, hand });
  for (const f of spec.extras || []) f({ g, X, Z, r, torn, blob });
  if (spec.lane) lane(spec.lane);
  // margins: a dashed frame on each page, the plate labels in the bottom margin
  g.strokeStyle = 'rgba(110,80,60,0.32)'; g.lineWidth = 2; g.setLineDash([12, 8]);
  for (const s of [-1, 1]) { const x0 = s < 0 ? X(-BOOK.w + 0.9) : X(0.9), x1 = s < 0 ? X(-0.9) : X(BOOK.w - 0.9); g.strokeRect(x0, Z(PZ0 + 0.9), x1 - x0, Z(PZ1 - 0.9) - Z(PZ0 + 0.9)); }
  g.setLineDash([]);
  if (!spec.plain) hand(spec.title.toUpperCase().split('').join(' '), -BOOK.w + 1.6, PZ1 - 0.45, 0.62);
  hand(`p l a t e   0 ${n + 1}`, BOOK.w - 1.6, PZ1 - 0.45, 0.62, 'rgba(80,60,45,0.8)', 'right');
  // the gutter: the pages curve down into the spine
  const gr = g.createLinearGradient(X(-2.4), 0, X(2.4), 0);
  gr.addColorStop(0, 'rgba(110,80,50,0)'); gr.addColorStop(0.42, 'rgba(110,80,50,0.16)'); gr.addColorStop(0.5, 'rgba(90,60,35,0.34)'); gr.addColorStop(0.58, 'rgba(110,80,50,0.16)'); gr.addColorStop(1, 'rgba(110,80,50,0)');
  g.fillStyle = gr; g.fillRect(X(-2.4), 0, X(2.4) - X(-2.4), Hh);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = g.createPattern(H.paper.sheet, 'repeat'); g.fillRect(0, 0, W, Hh); g.globalCompositeOperation = 'source-over';
  const half = (sx) => { const cc = document.createElement('canvas'); cc.width = W / 2; cc.height = Hh; cc.getContext('2d').drawImage(c, sx, 0, W / 2, Hh, 0, 0, W / 2, Hh); const t = new H.THREE.CanvasTexture(cc); t.colorSpace = H.THREE.SRGBColorSpace; t.anisotropy = H.renderer.capabilities.getMaxAnisotropy(); return t; };
  return { L: half(0), R: half(W / 2) };
}

// ---- the endpapers: what the open book shows before the first page turns (no closed cover, no title card) --------
const END = (() => {
  const W = Math.round(2 * BOOK.w * PPU), Hh = Math.round(BOOK.d * PPU), c = document.createElement('canvas'); c.width = W; c.height = Hh;
  const g = c.getContext('2d'), r = P2.rng(4040);
  g.fillStyle = '#e4d8ee'; g.fillRect(0, 0, W, Hh);
  for (let y = 40; y < Hh; y += 120) for (let x = (y / 120) % 2 ? 40 : 100; x < W; x += 120) {   // a wisteria-sprig print, two inks
    g.save(); g.translate(x + (r() - 0.5) * 20, y + (r() - 0.5) * 20); g.rotate((r() - 0.5) * 0.8);
    g.strokeStyle = '#8ea44e'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -26); g.quadraticCurveTo(6, 0, 0, 26); g.stroke();
    for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? '#9b80c2' : '#b9a3dc'; g.beginPath(); g.arc(Math.sin(k) * 4, 26 - k * 10, 7 - k * 0.9, 0, 7); g.fill(); }
    g.fillStyle = '#c5cf7c'; g.beginPath(); g.ellipse(-8, -18, 10, 4, -0.6, 0, 7); g.fill(); g.restore();
  }
  const X = (x) => (x + BOOK.w) * PPU, Z = (z) => (z - PZ0) * PPU;
  g.fillStyle = 'rgba(252,246,233,0.94)'; g.beginPath(); g.ellipse(X(9.5), Z(BOOK.cz), 8.2 * PPU, 5 * PPU, 0, 0, 7); g.fill();
  g.strokeStyle = '#6b5687'; g.lineWidth = 4; g.setLineDash([14, 9]); g.beginPath(); g.ellipse(X(9.5), Z(BOOK.cz), 7.6 * PPU, 4.5 * PPU, 0, 0, 7); g.stroke(); g.setLineDash([]);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#4f3f68';
  g.font = `700 ${3.2 * PPU}px '${SCRIPT}', Georgia`; g.fillText('Matcha Hill', X(9.5), Z(BOOK.cz - 1.2));
  g.font = `600 ${1.25 * PPU}px '${SCRIPT}', Georgia`; g.fillText('a pop-up book about vivian li', X(9.5), Z(BOOK.cz + 1.6));
  const gr = g.createLinearGradient(X(-2.4), 0, X(2.4), 0); gr.addColorStop(0, 'rgba(60,40,70,0)'); gr.addColorStop(0.5, 'rgba(60,40,70,0.3)'); gr.addColorStop(1, 'rgba(60,40,70,0)');
  g.fillStyle = gr; g.fillRect(X(-2.4), 0, X(2.4) - X(-2.4), Hh);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = g.createPattern(H.paper.sheet, 'repeat'); g.fillRect(0, 0, W, Hh);
  const half = (sx) => { const cc = document.createElement('canvas'); cc.width = W / 2; cc.height = Hh; cc.getContext('2d').drawImage(c, sx, 0, W / 2, Hh, 0, 0, W / 2, Hh); const t = new H.THREE.CanvasTexture(cc); t.colorSpace = H.THREE.SRGBColorSpace; t.anisotropy = H.renderer.capabilities.getMaxAnisotropy(); return t; };
  return { L: half(0), R: half(W / 2) };
})();

// ---- small pop-up scenes for the open ground of a page ---------------------------------------------------------
const dumbbellPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.9, 0.05, 0.35, 0.7, 0.08); D.rect(g, 0.55, 0.05, 0.35, 0.7, 0.08); D.rect(g, -0.6, 0.3, 1.2, 0.2, 0.05); }, { w: 2.1, h: 0.9, name: 'dumbbell' });
const dumbbellPaint = (P) => { base2(P, '#6e4f8a', 0.1); P.layer((g) => { g.fillStyle = '#c9b6e6'; D.rect(g, -0.6, 0.3, 1.2, 0.2, 0.05); }, '#c9b6e6'); P.marks('dot', { color: '#fffaf0', alpha: 0.45, size: 0.06, density: 0.3 }); P.innerShade('#1e1028', { alpha: 0.3, blurPx: 4 }); };
const speakerPts = () => P2.shape.rect(1.2, 1.7);
const speakerPaint = (P) => { const { g } = P; base2(P, '#4a3a44', 0.08); P.layer((gg) => { gg.fillStyle = '#2f2630'; gg.beginPath(); gg.arc(0, 0.6, 0.4, 0, 7); gg.fill(); gg.beginPath(); gg.arc(0, 1.32, 0.2, 0, 7); gg.fill(); }, '#2f2630'); P.layer((gg) => { gg.fillStyle = C.wis; gg.beginPath(); gg.arc(0, 0.6, 0.17, 0, 7); gg.fill(); }, C.wis); P.draw(() => { g.fillStyle = C.coral; g.beginPath(); g.arc(0.42, 1.56, 0.06, 0, 7); g.fill(); }); P.innerShade('#100810', { alpha: 0.3, blurPx: 5 }); };
const basketPts = () => P2.shape.fromDrawing((g) => { D.poly(g, [[-0.8, 0], [0.8, 0], [0.95, 0.75], [-0.95, 0.75]]); D.rect(g, -0.72, 0.7, 0.13, 0.62); D.rect(g, 0.59, 0.7, 0.13, 0.62); D.rect(g, -0.72, 1.2, 1.44, 0.13, 0.06); }, { w: 2.1, h: 1.45, name: 'basket' });
const basketPaint = (P) => { woodPaint('#c9995c', 3)(P); P.layer((g) => { for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? '#fffaf0' : '#f2bfcd'; g.fillRect(-0.95 + k * 0.38, 0.55, 0.38, 0.2); } }, '#f2bfcd'); };
const matchaSetPts = () => P2.shape.fromDrawing((g) => { D.ell(g, -0.4, 0.32, 0.55, 0.32); D.rect(g, 0.42, 0, 0.2, 0.95, 0.05); D.ell(g, 0.52, 1.02, 0.24, 0.3); }, { w: 1.9, h: 1.45, name: 'matcha set' });
const matchaSetPaint = (P) => { P.fill('#e9dfc8'); P.layer((g) => { g.fillStyle = '#d9cbb0'; D.ell(g, -0.4, 0.32, 0.55, 0.32); }, '#d9cbb0', { rim: 0.6 }); P.layer((g) => { g.fillStyle = '#8ea44e'; D.ell(g, -0.4, 0.52, 0.42, 0.1); }, '#8ea44e'); P.layer((g) => { g.fillStyle = '#c9a46a'; D.rect(g, 0.42, 0, 0.2, 0.95, 0.05); D.ell(g, 0.52, 1.02, 0.24, 0.3); }, '#c9a46a'); P.marks('hatch', { color: '#8a6a3a', alpha: 0.5, size: 0.04, region: { x0: 0.28, x1: 0.78, y0: 0.78, y1: 1.3 } }); };
const fencePts = () => P2.shape.fromDrawing((g) => { for (let k = 0; k < 6; k++) D.poly(g, [[-2.5 + k * 0.9, 0], [-2.1 + k * 0.9, 0], [-2.1 + k * 0.9, 1.2], [-2.3 + k * 0.9, 1.42], [-2.5 + k * 0.9, 1.2]]); D.rect(g, -2.6, 0.35, 5.3, 0.16); D.rect(g, -2.6, 0.85, 5.3, 0.16); }, { w: 5.8, h: 1.6, name: 'fence' });
const fencePaint = (P) => { woodPaint('#e9dcc0', 1)(P); P.layer((g) => { for (let k = 0; k < 9; k++) { g.fillStyle = k % 2 ? C.wis : C.wisL; g.beginPath(); g.arc(-2.4 + k * 0.6, 1.0 + Math.sin(k) * 0.25, 0.13, 0, 7); g.fill(); } }, C.wis); };
// place a piece only where the page has room (the vignettes squeeze between lanes and groups)
const put = (pts, paint, o) => (free(o.x, o.z, -0.5) ? popup(pts, paint, o) : null);
const printOn = (fn) => BUILD.prints.push(fn);
const VIG = {
  picnic(x, z) {
    printOn(({ g, X, Z }) => { g.save(); g.translate(X(x), Z(z)); g.rotate(-0.12); const s = 0.62 * PPU; for (let i = -4; i < 4; i++) for (let j = -3; j < 3; j++) { g.fillStyle = (i + j) % 2 ? 'rgba(242,191,205,0.92)' : 'rgba(255,250,240,0.95)'; g.fillRect(i * s, j * s, s, s); } g.strokeStyle = 'rgba(200,120,140,0.6)'; g.lineWidth = 3; g.strokeRect(-4 * s, -3 * s, 8 * s, 6 * s); g.restore(); });
    put(basketPts(), basketPaint, { x: x - 1.2, z: z - 0.4, yaw: 0.2 }); put(matchaSetPts(), matchaSetPaint, { x: x + 1.0, z: z + 0.5, yaw: -0.2 });
    const cat = put(...catPiece('#efe4d2'), { x: x + 2.2, z: z - 1.2, yaw: -0.3, scale: ONE * 1.2 }); if (cat) LIFE.creatures.push([cat, 'pet']);
    if (free(x - 0.4, z - 2.8, -0.6)) teaBush(x - 0.4, z - 2.8, { scale: 0.55 });
    mark(x, z, 3.4);
  },
  gym(x, z) {
    printOn(({ g, X, Z }) => { g.fillStyle = 'rgba(185,163,220,0.75)'; g.beginPath(); g.roundRect(X(x - 2.6), Z(z - 1.6), 5.2 * PPU, 3.2 * PPU, 0.5 * PPU); g.fill(); g.strokeStyle = 'rgba(255,250,240,0.8)'; g.lineWidth = 3; g.setLineDash([10, 8]); g.stroke(); g.setLineDash([]); });
    put(speakerPts(), speakerPaint, { x: x + 1.4, z: z - 0.9, yaw: -0.3 }); put(dumbbellPts(), dumbbellPaint, { x: x - 1.1, z: z + 0.5, yaw: 0.2 }); put(dumbbellPts(), dumbbellPaint, { x: x + 0.3, z: z + 1.2, yaw: -0.15, scale: 0.8 });
    put(...variant('tuft').slice(0, 2), { x: x - 2.6, z: z - 1.2, scale: 0.7, sway: 0.6 });
    mark(x, z, 3.2);
  },
  tea(x, z) { printOn(({ g, X, Z }) => { for (let k = 0; k < 2; k++) { g.fillStyle = 'rgba(142,164,78,0.45)'; g.beginPath(); g.roundRect(X(x - 6), Z(z - 2.6 + k * 2.6 - 0.5), 11 * PPU, 1.0 * PPU, 0.5 * PPU); g.fill(); } }); teaRows(x - 5, z - 2.6, 2, 3, 3.6, 2.6); mark(x, z - 1.3, 4.5); },
  bench(x, z) {
    if (free(x + 1.8, z - 2.4, -0.6)) wisteria(x + 1.8, z - 2.4, 0.8);
    put(benchPts(), woodPaint(C.wood, 2), { x: x - 0.6, z: z + 0.6, yaw: -0.15, solid: 0.6 });
    const l = put(lanternPts(), lanternPaint, { x: x - 2.6, z: z - 0.4, scale: 1.1, solid: 0.5 }); if (l) H.glowing(l.group);
    put(...variant('flowers').slice(0, 2), { x: x + 0.6, z: z + 2, scale: 0.8, sway: 0.6 });
    mark(x, z, 3.4);
  },
  garden(x, z) { put(fencePts(), fencePaint, { x, z: z - 1.6, yaw: 0.05 }); mark(x, z - 1.6, 3); group(x, z + 0.8, ['hydrangea', 'flowers', 'pot', 'tuft'], 0.8); mark(x, z, 3.4); },
  matcha(x, z) {
    printOn(({ g, X, Z }) => { g.fillStyle = 'rgba(201,164,106,0.7)'; g.beginPath(); g.ellipse(X(x), Z(z), 3 * PPU, 2 * PPU, 0, 0, 7); g.fill(); });
    put(matchaSetPts(), matchaSetPaint, { x: x - 0.9, z, yaw: 0.2 }); put(matchaSetPts(), matchaSetPaint, { x: x + 1.0, z: z + 0.6, yaw: -0.25, scale: 0.85 }); put(potPts(), potPaint, { x: x + 1.8, z: z - 1.2 });
    mark(x, z, 3.2);
  },
};

// ---- the spreads ---------------------------------------------------------------------------------------------------
// Layout of every spread: the place stands on the LEFT page (the note card opens over the right page's outer half),
// Vivian starts on the right page and a lane runs from her to the door.
const SPAWN = [6, 2.5];
const SPREADS = [];
function spread(id, title, { door, laneTo, print, build }) {
  const s = { id, title, door, pieces: [], keep: [], solids: [], prints: [], lane: laneTo ? P2.pathLine(laneTo) : null };
  s.laneDist = (x, z) => (s.lane ? s.lane.dist(x, z) : 1e9);
  BUILD = s; rnd = P2.rng(1000 + SPREADS.length * 97);
  mark(SPAWN[0], SPAWN[1], 2.2);
  const n0 = walk.solids.length;
  build(s);
  if (id !== 'home') { group(-13, 6.4, ['flowers', 'tuft', 'rock'], 0.8); group(-5, 7.2, ['pot', 'tuft'], 0.7); }
  // fill: every open patch of the page left by the landmark, the lane and the vignettes gets a small group
  for (let gz = PZ0 + 4; gz < PZ1 - 2; gz += 4.6) for (let gx = -BOOK.w + 3; gx < BOOK.w - 2; gx += 4.6) {
    const x = gx + (rnd() - 0.5) * 1.6, z = gz + (rnd() - 0.5) * 1.6;
    if (!free(x, z, 1.4) || Math.abs(x) < 2.2) continue;
    const pool = ['tuft', 'flowers', 'rock', 'pot', 'teabush', 'hydrangea'], kinds = [];
    while (kinds.length < 2 + (rnd() < 0.5 ? 1 : 0)) { const k = pick(pool); if (!kinds.includes(k)) kinds.push(k); }
    group(x, z, kinds, 0.7); mark(x, z, 2.4);
  }
  s.solids = walk.solids.splice(n0);
  BUILD = null;
  s.tex = printSpread({ title, lane: s.lane, print, extras: s.prints, plain: id === 'home' }, SPREADS.length);
  SPREADS.push(s);
  return s;
}
const houseDims = (w, d, wallH, roofH) => ({ w, d, wallH, roofH });
const lanePts = (door) => [[6, 2.5], [1, 1.2], [door[0] + 4.4, door[1] + 1.6], door];

spread('home', 'matcha hill', {
  door: [12.5, 3.2],
  print: ({ hand, torn, blob }) => {
    hand('Matcha Hill', -16.6, 3.0, 2.9, '#4f3f68', 'left', SCRIPT, '700');
    hand('a pop-up book about vivian li', -16.2, 5.6, 1.2, 'rgba(80,60,45,0.85)', 'left', SCRIPT, '600');
    torn(blob(10, -5, 5.4, 3.0, 40, 0.05), C.clay);                                  // the badminton court
  },
  build: () => {
    mark(-10, 4.2, 6.5);   // the printed title stays clear
    teaRows(-16, -13.5, 3, 4, 3.4, 2.8);
    cloudPine(-17, -15.5); wisteria(2.6, -14.5, 0.95); wisteria(16.5, -14, 1);
    popup(netPts(), netPaint, { x: 10, z: -5, yaw: 0, scale: 0.85 }); walk.solid(10, -5, 0.7); mark(10, -5, 5);
    popup(shuttlePts(), shuttlePaint, { x: 7, z: -2.5, yaw: 0.3, scale: 1.1 * ONE }); popup(shuttlePts(), shuttlePaint, { x: 13.5, z: -7, yaw: -0.4, scale: 0.9 * ONE });
    popup(signPts(), signPaint('turn the', 'page  ->'), { x: 12.5, z: 3.2, yaw: -0.15, solid: 0.3 }); mark(12.5, 3.2, 1.6);
    group(16, -1.2, ['hydrangea', 'flowers', 'cat'], 0.8);
    group(-3.5, -5.5, ['bamboo', 'rock', 'tuft'], 0.8);
    popup(lampPts(), lampPaint, { x: 2.2, z: 1.5, scale: 1.1 });
    VIG.tea(10, -16.2); VIG.picnic(14.5, 6.6); VIG.gym(3.6, 6.8);
  },
});
spread('about', 'the tea house', {
  door: [-8.4, -3.4], laneTo: lanePts([-8.4, -3.2]),
  print: ({ torn, blob }) => { torn(blob(-8.6, -3.4, 5.6, 3.4, 44, 0.06), C.plaza); },
  build: () => {
    const tea = building('about', -8.6, -6.2, 0.12, houseDims(6, 4.3, 3.6, 2.6), { front: frontPaint({ sign: 'about.me', door: C.teal, windows: 2 }), gable: gablePaint(), roof: roofPaint(C.coral) });
    { const steam = new H.THREE.Object3D(); steam.position.set(1.3, 3.6 + 2.6 + 0.2, -2.2); tea.node.add(steam); LIFE.chimneys.push({ object: steam }); }
    mark(tea.cx, tea.cz, 4.4);
    for (const [x, z] of [[-4.4, -3.8], [-13, -4.6]]) { H.glowing(popup(lanternPts(), lanternPaint, { x, z, scale: 1.3, solid: 0.5 }).group); mark(x, z, 1.2); }
    for (const dx of [-1.8, 1.8]) popup(potPts(), potPaint, { x: tea.door[0] + dx, z: tea.door[1] - 1.5, scale: 1.0 });
    popup(benchPts(), woodPaint(C.wood, 2), { x: -6, z: 1.8, yaw: 0.2, solid: 0.6 }); mark(-6, 1.8, 1.6);
    wisteria(-2.4, -14.5); wisteria(-17, -13.5, 0.95); cloudPine(16.5, -14.5);
    group(-15.5, 1.2, ['hydrangea', 'flowers', 'cat'], 0.85);
    group(12, -8.5, ['teabush', 'teabush', 'rock', 'tuft'], 1.0);
    group(15, 1.5, ['flowers', 'pot', 'tuft'], 0.8);
    H.glowing(popup(lampPts(), lampPaint, { x: 2.5, z: -3.5, scale: 1.1 }).group);
    VIG.tea(10, -16.2); VIG.picnic(13.6, 6.6); VIG.bench(5, -8.6);
  },
});
spread('builds', 'the workshop', {
  door: [-8, -3.6], laneTo: lanePts([-8, -3.6]),
  build: () => {
    const shop = building('builds', -8.2, -6.4, 0.1, houseDims(6, 4.2, 3.3, 2.1), { front: frontPaint({ sign: 'builds', door: '#7a5a46', windows: 2, trim: '#6a5a46', wall: '#ebdcbc' }), gable: gablePaint('#ebdcbc', '#6a5a46'), roof: roofPaint(C.roofG) });
    const gear = makeCard(gearPts(), { paint: gearPaint, paper: H.paper, thickness: 0.08, pxPerUnit: 48, seed: 901 }); gear.position.set(0, 0, 0.05); shop.node.userData.ridge.add(gear);
    mark(shop.cx, shop.cz, 4.4);
    group(-14.5, -0.5, ['crate', 'crate', 'tuft', 'rock'], 0.9);
    popup(bambooPts(6), bambooPaint, { x: -16, z: -13, cross: true, sway: 0.6 }); popup(bambooPts(5.2), bambooPaint, { x: -2.6, z: -13.5, cross: true, sway: 0.6 });
    cloudPine(15.5, -14); cloudPine(5, -15, 0.9);
    group(12.5, -7, ['rock', 'rock', 'teabush', 'tuft'], 1.0);
    group(15.5, 1.5, ['hydrangea', 'pot'], 0.8);
    popup(signPts(), signPaint('<- builds', 'share.doc'), { x: -1.8, z: 1.8, yaw: 0.1, solid: 0.3 });
    VIG.gym(13.6, 6.6); VIG.garden(4.6, -9.4);
  },
});
spread('piano', 'the recital hall', {
  door: [-8, -4], laneTo: lanePts([-8, -4]),
  build: () => {
    const hall = building('piano', -8.2, -7, 0.08, houseDims(6.2, 4.4, 4.4, 2.7), { front: frontPaint({ sign: 'piano.hall', door: C.plum, arch: true, trim: '#7a5a46' }), gable: gablePaint('#eadcc0', '#7a5a46'), roof: roofPaint(C.plum) });
    mark(hall.cx, hall.cz, 4.6);
    popup(pianoPts(), pianoPaint, { x: -14.5, z: -0.8, yaw: 0.25, scale: 1.15, solid: 1.2 }); mark(-14.5, -0.8, 2.6);
    for (const [x, z, c] of [[11, -10, C.wis], [7.5, -12.5, C.coral], [14, -6, C.teal]]) popup(notePts(), notePaint(c), { x, z, scale: 1.2, sway: 0.4 });
    wisteria(16, -14); wisteria(-2.4, -14.5, 0.95); wisteria(-17, -13);
    group(13, 1.5, ['flowers', 'hydrangea', 'tuft'], 0.85);
    popup(benchPts(), woodPaint(C.wood, 2), { x: -3, z: 2, yaw: 0.1, solid: 0.6 });
    for (const x of [-4.6, -11.8]) H.glowing(popup(lanternPts(), lanternPaint, { x, z: -4.2, scale: 1.2, solid: 0.5 }).group);
    VIG.picnic(14, 6.6); VIG.bench(4, -5.8);
  },
});
spread('podcast', 'the radio shack', {
  door: [-7.6, -3.4], laneTo: lanePts([-7.6, -3.4]),
  build: () => {
    const shack = building('podcast', -7.8, -6, 0.12, houseDims(5, 3.8, 3.3, 1.9), { front: frontPaint({ sign: 'on air', signColor: C.coral, door: C.coral, windows: 1, wall: '#e6dcc4', trim: C.teal }), gable: gablePaint('#e6dcc4', C.teal), roof: roofPaint(C.teal) });
    mark(shack.cx, shack.cz, 3.8);
    H.glowing(popup(mastPts(), mastPaint, { x: -13.8, z: -9.5, cross: true, solid: 0.5 }).group); mark(-13.8, -9.5, 1.5);
    popup(micPts(), micPaint, { x: -13, z: -1.2, scale: 1.2, solid: 0.4 }); mark(-13, -1.2, 1.4);
    group(-16, 1.5, ['crate', 'tuft', 'cat'], 0.85);
    cloudPine(15, -14); cloudPine(-3, -15, 0.9);
    group(11.5, -8, ['teabush', 'teabush', 'rock', 'flowers'], 1.0);
    group(15, 1.6, ['pot', 'tuft'], 0.8);
    H.glowing(popup(lampPts(), lampPaint, { x: 1.6, z: -4, scale: 1.1 }).group);
    VIG.gym(13.6, 6.6); VIG.tea(10, -16.4); VIG.garden(4.6, -9.6);
  },
});
spread('yap', 'the yap board', {
  door: [-8, -2.8], laneTo: lanePts([-8, -2.8]),
  build: () => {
    popup(boardPts(), boardPaint, { x: -8, z: -5.4, yaw: 0.05, scale: 1.3, solid: 2 }); mark(-8, -5.4, 4);
    popup(benchPts(), woodPaint(C.wood, 2), { x: -13.5, z: 0.4, yaw: 0.3, solid: 0.6 }); popup(benchPts(), woodPaint(C.woodL, 2), { x: -3.4, z: -6.5, yaw: -0.25, solid: 0.6 });
    wisteria(-16.5, -13.5); wisteria(15.5, -14, 0.95); cloudPine(-3, -15);
    group(11, -8, ['teabush', 'hydrangea', 'flowers', 'tuft'], 1.0);
    group(-15.5, -6, ['pot', 'flowers', 'cat'], 0.85);
    group(14.5, 1.5, ['rock', 'tuft'], 0.8);
    VIG.picnic(13.6, 6.6); VIG.bench(4.6, -9.6);
  },
});
spread('picks', 'the picks stall', {
  door: [-8, -2.8], laneTo: lanePts([-8, -2.8]),
  build: () => {
    popup(stallPts(), stallPaint, { x: -8, z: -5.4, yaw: 0.05, scale: 1.35, solid: 2.2 }); mark(-8, -5.4, 4.4);
    group(-14.5, -1, ['crate', 'crate', 'pot', 'cat'], 0.9);
    popup(bambooPts(6), bambooPaint, { x: 16, z: -13.5, cross: true, sway: 0.6 }); wisteria(-16.5, -13.5); cloudPine(-2.8, -15, 0.9);
    group(11, -8, ['hydrangea', 'teabush', 'flowers', 'rock'], 1.0);
    group(14.5, 1.6, ['flowers', 'lantern'], 0.8);
    VIG.matcha(13.6, 6.6); VIG.tea(10, -16.4); VIG.garden(4.6, -9.4);
  },
});
spread('ama', 'the ask-me box', {
  door: [-7.6, -0.6], laneTo: lanePts([-7.6, -0.8]),
  build: () => {
    // the mailbox keeps its speech bubble inside the frame; the little bubbles stand clear of the chapter note
    popup(mailPts(), mailPaint, { x: -7.6, z: -3.6, yaw: 0, scale: 1.0, solid: 1.2 }); mark(-7.6, -3.6, 3.4);
    popup(bubblePts(), bubblePaint('?', C.wisL), { x: -14, z: -2, scale: 0.75, sway: 0.3 }); popup(bubblePts(), bubblePaint('hi!', '#f0d6e0'), { x: -2.8, z: -11.5, scale: 0.7, sway: 0.3 }); mark(-14, -2, 2); mark(-2.8, -11.5, 2);
    popup(benchPts(), woodPaint(C.wood, 2), { x: -13.5, z: 0.4, yaw: 0.3, solid: 0.6 });
    wisteria(-16.5, -14); wisteria(15.5, -14); cloudPine(4, -15.5, 0.9);
    group(11, -7.5, ['teabush', 'flowers', 'hydrangea', 'tuft'], 1.0);
    group(14.5, 1.5, ['pot', 'lantern', 'cat'], 0.8);
    VIG.picnic(13.6, 6.6); VIG.bench(5, -9.2);
  },
});

// ---- the book itself ---------------------------------------------------------------------------------------------
const THREE = H.THREE;
const pageMat = (map) => paperMaterial({ map });
const flat = (w, d, up = true) => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(up ? -Math.PI / 2 : Math.PI / 2); return g; };
const edgeTex = (() => { const c = document.createElement('canvas'); c.width = 16; c.height = 64; const g = c.getContext('2d'); g.fillStyle = C.page; g.fillRect(0, 0, 16, 64); for (let y = 0; y < 64; y += 3) { g.fillStyle = y % 6 ? '#e2d6bc' : '#d6c8aa'; g.fillRect(0, y, 16, 1); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 1); return t; })();
const clothMat = (col) => paperMaterial({ color: col, map: H.paper.map });
const stackMat = [pageMat(edgeTex), pageMat(edgeTex), pageMat(null), pageMat(null), pageMat(edgeTex), pageMat(edgeTex)];
const shadowy = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const book = new THREE.Group(); book.position.set(0, 0, BOOK.cz); H.scene.add(book);
const leftHalf = new THREE.Group(); book.add(leftHalf);
const rightPage = shadowy(new THREE.Mesh(flat(BOOK.w, BOOK.d), pageMat(SPREADS[0].tex.R))); rightPage.position.x = BOOK.w / 2;
const leftPage = shadowy(new THREE.Mesh(flat(BOOK.w, BOOK.d), pageMat(SPREADS[0].tex.L))); leftPage.position.x = -BOOK.w / 2;
book.add(rightPage); leftHalf.add(leftPage);
for (const [s, parent] of [[1, book], [-1, leftHalf]]) {
  const stack = shadowy(new THREE.Mesh(new THREE.BoxGeometry(BOOK.w, BOOK.h - 0.02, BOOK.d), stackMat)); stack.position.set(s * BOOK.w / 2, -BOOK.h / 2 - 0.01, 0); parent.add(stack);
  const board = shadowy(new THREE.Mesh(new THREE.BoxGeometry(BOOK.w + BOOK.pad, BOOK.board, BOOK.d + 2 * BOOK.pad), clothMat(C.cover))); board.position.set(s * (BOOK.w + BOOK.pad) / 2, -BOOK.h - BOOK.board / 2, 0); parent.add(board);
}
{ const spine = shadowy(new THREE.Mesh(new THREE.BoxGeometry(1.2, BOOK.board * 1.1, BOOK.d + 2 * BOOK.pad), clothMat(C.coverD))); spine.position.set(0, -BOOK.h - BOOK.board / 2, 0); book.add(spine); }
// the turning leaf: two panels (spine half, outer half) so it curls as it turns; a front and a back print on each
const leaf = new THREE.Group(); leaf.position.set(0, 0.014, BOOK.cz); leaf.visible = false; H.scene.add(leaf);
const leafFront = pageMat(null), leafBack = pageMat(null);
const leafPanel = (part) => {
  const g = new THREE.Group(), hw = BOOK.w / 2;
  for (const face of ['front', 'back']) {
    const geo = flat(hw, BOOK.d, face === 'front'); geo.translate(hw / 2, 0, 0);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) { let u = part * 0.5 + uv.getX(i) * 0.5, v = uv.getY(i); if (face === 'back') { u = 1 - u; v = 1 - v; } uv.setXY(i, u, v); }
    g.add(shadowy(new THREE.Mesh(geo, face === 'front' ? leafFront : leafBack)));
  }
  return g;
};
const leafA = leafPanel(0), leafB = leafPanel(1); leafB.position.x = BOOK.w / 2; leafA.add(leafB); leaf.add(leafA);
const setMap = (m, tex) => { m.map = tex; m.needsUpdate = true; };

// ---- the hero -----------------------------------------------------------------------------------------------------
const doll = heroDoll(), heroH = H.popup(null, null, { node: doll, height: 3.1, x: SPAWN[0], z: SPAWN[1], sway: 0.2, scale: 1.25 * PIECE * ONE });   // Vivian stays her old size
H.setHero(heroH, { stride: doll.userData.stride });
heroH.group.rotation.y = -0.5;   // facing the camera, turned toward the door on the left page

// ---- choreography: the book is open on the endpapers; every page turn is ONE continuous move -----------------------
// As the leaf lifts, the pieces standing on it ride it over the spine and fold flat against it (pressed under it when it
// lands); the pieces on the page it lands on fold down just ahead of it; the next spread's pieces on the leaf's back
// stand up as it comes down, and the ones on the page it uncovers rise as soon as the leaf has cleared them.
const ease = (x) => x * x * (3 - 2 * x);
const INTRO_AT = 0.25, TURN_T = 1.7;
let cur = 0, anim = null, queued = null, introDone = false, turnN = 0;
const listeners = [];
const emit = (type, i) => listeners.forEach((fn) => fn(type, i));
const flap = (up) => { try { H.recordFlap({ size: 0.9, up, key: 9000 + turnN, pan: 0, distance: 1, seed: 7 + turnN * 3 + (up ? 1 : 0) }); } catch { /* sound is optional */ } };
const critters = new Set(LIFE.creatures.map(([h]) => h));
function showSpread(s, on) { for (const h of s.pieces) h.group.visible = on; }
function activateSolids(s) { walk.solids.length = 0; walk.solids.push(...s.solids); }
const leafPose = (theta, curl = 0, lift = 0) => { leafA.rotation.z = theta; leafB.rotation.z = curl; leaf.position.y = 0.014 + lift; leaf.updateMatrixWorld(true); };
// ride: a piece leaves the table's frame for the leaf's (the spine half or the outer half) keeping where it stands
function ride(h, thetaAt) {
  const g = h.group; g.userData.home = { p: g.position.clone(), q: g.quaternion.clone() };
  leafPose(thetaAt); (Math.abs(g.position.x) < BOOK.w / 2 ? leafA : leafB).attach(g);
}
function unride(h) { const g = h.group, home = g.userData.home; if (!home) return; H.scene.add(g); g.position.copy(home.p); g.quaternion.copy(home.q); delete g.userData.home; }
function reset() {
  if (anim) for (const h of anim.riding.concat(anim.arriving)) { unride(h); h.reset(0); }
  anim = null; queued = null; introDone = false; cur = 0; turnN = 0;
  for (const s of SPREADS) showSpread(s, false);
  activateSolids(SPREADS[0]);
  setMap(leftPage.material, END.L); setMap(rightPage.material, END.R);
  leaf.visible = false; leafPose(0); heroH.group.visible = false;
}
reset();
H.onRestart(reset);
function startTurn(from, to, i, dir) {
  turnN++;
  const lifted = (h) => (dir > 0 ? h.group.position.x > 0 : h.group.position.x < 0);   // on the page the leaf lifts off
  const a = { t: 0, dir, from, to, i, riding: [], covered: [], arriving: [], revealed: [], late: [], arrived: false };
  for (const h of from.pieces) (lifted(h) && !critters.has(h) ? a.riding : a.covered).push(h);
  for (const h of to.pieces) (lifted(h) ? a.revealed : critters.has(h) ? a.late : a.arriving).push(h);   // a walking cat can't ride the leaf
  // the prints: the leaf carries the old page on its face and the new one on its back; the page it uncovers is new
  if (dir > 0) { setMap(leafFront, from.tex.R); setMap(leafBack, to.tex.L); setMap(rightPage.material, to.tex.R); }
  else { setMap(leafBack, from.tex.L); setMap(leafFront, to.tex.R); setMap(leftPage.material, to.tex.L); }
  const start = dir > 0 ? 0 : Math.PI, end = dir > 0 ? Math.PI : 0;
  // the new spread's pieces on the landing page sit on the leaf's back (flat, unseen) from the start
  for (const h of a.arriving) { h.reset(0); h.group.visible = false; ride(h, end); }
  for (const h of a.riding) ride(h, start);
  leafPose(start); leaf.visible = true;
  // fold: the riders flatten onto the leaf as it lifts, the covered pieces just ahead of its landing
  a.riding.slice().sort((p, q) => q.order - p.order).forEach((h, k) => h.set(0, 0.05 + k * 0.006));
  a.covered.slice().sort((p, q) => q.order - p.order).forEach((h, k) => h.set(0, TURN_T * 0.35 + k * 0.006));
  for (const h of a.revealed) { h.reset(0); h.group.visible = true; h.risen = false; }
  for (const h of a.late) { h.reset(0); h.group.visible = false; }
  heroH.set(0, 0);
  anim = a; flap(false);
}
function turnTo(i) {
  if (i === cur || i < 0 || i >= SPREADS.length) return;
  if (anim || !introDone) { queued = i; return; }
  startTurn(SPREADS[cur], SPREADS[i], i, i > cur ? 1 : -1);
  emit('turnstart', i);
}
// a cut, not a turn: the next spread is simply there around whoever stands on the page (the film's walking montage).
// pop (0..1): its pieces start that far folded and spring up in their rise order; 0 = they are just standing.
function jumpTo(i, pop = 0) {
  if (anim || !introDone || i === cur || i < 0 || i >= SPREADS.length) return false;
  const from = SPREADS[cur], to = SPREADS[i];
  showSpread(from, false);
  to.pieces.slice().sort((p, q) => p.order - q.order).forEach((h, n) => { h.group.visible = true; h.reset(1 - pop); if (pop) h.set(1, n * 0.004); });
  setMap(leftPage.material, to.tex.L); setMap(rightPage.material, to.tex.R);
  cur = i; activateSolids(to); emit('change', i);
  return true;
}
H.onStep((t, dt) => {
  if (!introDone && !anim) { if (t >= INTRO_AT) startTurn({ tex: END, pieces: [] }, SPREADS[0], 0, 1); else return; }
  if (!anim) { if (queued != null && introDone) { const q = queued; queued = null; turnTo(q); } return; }
  const a = anim; a.t += dt;
  const k = ease(Math.min(1, a.t / TURN_T)), d = a.dir, theta = d > 0 ? k * Math.PI : (1 - k) * Math.PI;
  leafPose(theta, -d * 0.6 * Math.sin(k * Math.PI), Math.sin(k * Math.PI) * 0.3);
  const lift = d > 0 ? theta : Math.PI - theta;               // how far the leaf has left the page it lifted off
  // the uncovered page: a piece rises once the leaf is clear above it (higher pieces, nearer the spine, wait longer)
  for (const h of a.revealed) if (!h.risen) {
    const x = Math.max(0.6, Math.abs(h.group.position.x)), tall = (h.size || 0.4) * 12 * 0.9 + 0.8;
    if (lift > Math.atan2(tall, x) + 0.15) { h.risen = true; h.set(1, 0); }
  }
  // the leaf's back: once it is past upright, the arriving pieces show and stand up as it comes down
  if (a.t > TURN_T * 0.5) heroH.group.visible = false;      // folded flat, she would sit on top of a landing leaf
  if (!a.arrived && lift > Math.PI * 0.55) {
    a.arrived = true; flap(true);
    a.arriving.slice().sort((p, q) => p.order - q.order).forEach((h, n) => { h.group.visible = true; h.set(1, n * 0.012); });
  }
  if (a.t >= TURN_T) {
    for (const h of a.riding) { unride(h); h.reset(0); h.group.visible = false; }
    for (const h of a.covered) h.group.visible = false;
    for (const h of a.arriving) unride(h);
    for (const h of a.revealed) if (!h.risen) { h.risen = true; h.set(1, 0); }
    for (const h of a.late) { h.group.visible = true; h.set(1, 0.1); }
    leaf.visible = false; leafPose(0);
    if (d > 0) setMap(leftPage.material, a.to.tex.L); else setMap(rightPage.material, a.to.tex.R);
    cur = a.i; activateSolids(a.to);
    window.__papercraft?.place(SPAWN[0], SPAWN[1]); heroH.group.visible = true; heroH.set(1, 0.05);
    anim = null; introDone = true; emit('change', a.i);
  }
});

// ---- a living world -----------------------------------------------------------------------------------------------
let life = null;
{
  const groundY = (x, z) => (onPage(x, z) ? 0 : -(BOOK.h + BOOK.board));
  life = createLife({ scene: H.scene, camera: H.camera, heroHeight: H.heroHeight, seed: 77, wind: [0.9, 0.42], box: { w: 12, d: 8, h: 5 }, groundY });
  life.fallers({ count: 26, cut: 'petal', colors: [C.wis, C.wisL, '#e9dcf2', C.wisD], size: [0.18, 0.28], land: 9 });
  life.flyers({ count: 6, colors: ['#fff6e0', C.wisL, C.amber], anchors: LIFE.flowers.slice(0, 8), roam: 1.2 });
  life.puffs({ at: LIFE.chimneys, perEmitter: 3, life: 4.5, rise: 0.4, size: [0.2, 0.42], colors: ['#f3ecdc', '#ebe3d0'] });
  for (const [h, behaviour] of LIFE.creatures) life.critter(h.group, { behaviour, hero: H.hero.group.position, walk: H.walk, roam: 0.8 });
  life.setNight({ night: 1, dusk: 0.5 }[flags.MOOD] ?? 0);
  life.reset(H.target);
  H.onStep((t, dt) => life.update(dt, H.target));
  H.onRestart(() => life.reset(H.target));
}

// ---- light over time ----------------------------------------------------------------------------------------------
const moodState = { from: flags.MOOD === 'day' ? 'day' : flags.MOOD, to: flags.MOOD === 'day' ? 'day' : flags.MOOD, k: 1, dur: 1.6 };
H.onStep((t, dt) => {
  if (moodState.k >= 1) return;
  moodState.k = Math.min(1, moodState.k + dt / moodState.dur);
  const e = ease(moodState.k);
  H.mixMood(moodState.from, moodState.to, e);
  const n = (m) => ({ night: 1, dusk: 0.5 }[m] ?? 0); life.setNight(n(moodState.from) + (n(moodState.to) - n(moodState.from)) * e);
});
// secs: how long the light takes to change (the mood buttons use 1.6 s; a film can take longer)
function setMood(name, secs = 1.6) { if (name === moodState.to) return; moodState.from = moodState.to; moodState.to = name; moodState.k = 0; moodState.dur = secs; }

H.start();
H.spots.home = SPAWN;
if (shouldPlayIntro()) playIntro(H, { focus0: [0, 1.5, BOOK.cz] });   // the first visit's entrance (intro.js)
window.__paperWorld = {
  H, setMood, mood: () => moodState.to,
  spreads: SPREADS.map((s, i) => ({ id: s.id, title: s.title, plate: i + 1 })),
  current: () => cur, busy: () => !!anim || !introDone, turnTo, jumpTo,
  cats: () => LIFE.creatures.map(([h]) => h),
  door: () => SPREADS[cur].door,
  onChange: (fn) => listeners.push(fn),
};
window.dispatchEvent(new Event('paperworld:ready'));
