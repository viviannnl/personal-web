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
  const swap = (BUILD && BUILD.swap) || {};
  kinds = kinds.map((k) => swap[k] || k).sort((a, b) => rank(a) - rank(b));
  clusterLayout(x, z, { n: kinds.length, size: size * 4.6 * PIECE, seed: Math.round(x * 13 + z * 7) & 1023 }).forEach((c, i) => {
    if (!free(c.x, c.z, 0)) return;
    const k = kinds[i];
    if (FILLERS[k]) { FILLERS[k](c.x, c.z, c.scale * size, c.yaw); return; }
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

// ---- China (the tea house): Huizhou white walls under ink-grey tiles, stepped horse-head walls, red lanterns, a tea
// flag, a moon gate, a lotus pond under a willow, a square tea table. References: references/countries/china-teahouse
const CN = { wall: '#f4f0e6', wallD: '#d9d3c4', tile: '#4d5257', tileL: '#727980', stone: '#a8a397', stoneL: '#c9c5bb', wood: '#5a3a2c', woodL: '#8a5a3c',
  red: '#c8483a', redD: '#93302a', gold: '#d9a441', water: '#a3bdb3', waterD: '#86a499', lotus: '#e99aae', leaf: '#6f8f4c', leafL: '#93ad62', blue: '#3e5e98', willow: '#8fae5a' };
const CJK = "'Kaiti SC', 'STKaiti', 'KaiTi', 'Songti SC', 'Noto Serif SC', serif";
function hanzi(P, str, x, y, size, color) {
  P.draw((g) => {
    const m = g.getTransform(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.font = `700 ${Math.max(6, size * m.a)}px ${CJK}`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(str, m.e + x * m.a, m.f + y * m.d);
  });
}
// rain stains: soft grey streaks hanging from the top of a white wall (the Huizhou look)
const stains = (P, box, n = 7) => P.draw((g) => {
  for (let k = 0; k < n; k++) {
    const x = box.x0 + box.w * (0.04 + (k + P.r() * 0.6) / n * 0.92), sw = box.w * (0.025 + P.r() * 0.04), sh = box.h * (0.1 + P.r() * 0.22);
    const gr = g.createLinearGradient(0, box.y1, 0, box.y1 - sh); gr.addColorStop(0, 'rgba(110,108,100,0.32)'); gr.addColorStop(1, 'rgba(110,108,100,0)');
    g.fillStyle = gr; g.fillRect(x, box.y1 - sh, sw, sh);
  }
});
const plinth = (P, box, k = 0.11) => {
  P.layer((g) => { g.fillStyle = CN.stone; g.fillRect(box.x0 - 1, box.y0 - 1, box.w + 2, box.h * k + 1); }, CN.stone, { lip: 0.7 });
  P.draw((g) => { g.fillStyle = P2.rgba(P2.shade(CN.stone, -0.3), 0.5); for (let x = box.x0 + 0.5; x < box.x1; x += 1.1) g.fillRect(x, box.y0, 0.04, box.h * k); g.fillRect(box.x0, box.y0 + box.h * k * 0.5, box.w, 0.03); });
};
// a small grey tile hood with upturned ends (over a door, along a wall top): cx, y = its underside
const tileHood = (g, cx, y, hw, th = 0.34) => D.poly(g, [[cx - hw - 0.3, y + th * 0.75], [cx - hw, y], [cx + hw, y], [cx + hw + 0.3, y + th * 0.75], [cx + hw, y + th], [cx - hw, y + th]]);
const cnFrontPaint = ({ plaque = '茶馆' } = {}) => (P) => {
  const { box, g } = P, w = box.w, h = box.h;
  base2(P, CN.wall, 0.05); stains(P, box, 8); plinth(P, box);
  // the door: a stone frame, a dark wood door with brass rings, a tiled hood and a lacquered plaque over it
  const dy = box.y0 + h * 0.1, dh = h * 0.47;
  P.layer((gg) => { gg.fillStyle = CN.stoneL; D.rect(gg, -0.95, dy, 1.9, dh + 0.22, 0.04); }, CN.stoneL, { lip: 0.7 });
  P.layer((gg) => { gg.fillStyle = CN.wood; D.rect(gg, -0.68, dy, 1.36, dh, 0.03); }, CN.wood, { rim: 0.6 });
  P.draw(() => { g.fillStyle = P2.shade(CN.wood, -0.3); g.fillRect(-0.025, dy, 0.05, dh); g.strokeStyle = CN.gold; g.lineWidth = 0.05; for (const x of [-0.2, 0.2]) { g.beginPath(); g.arc(x, dy + dh * 0.5, 0.09, 0, 7); g.stroke(); } });
  const py = dy + dh + 0.42;
  P.layer((gg) => { gg.fillStyle = '#2e2420'; D.rect(gg, -0.85, py - 0.24, 1.7, 0.48, 0.05); }, '#2e2420', { rim: 0.7 });
  hanzi(P, plaque, 0, py, 0.36, CN.gold);
  P.layer((gg) => { gg.fillStyle = CN.tile; tileHood(gg, 0, py + 0.34, 1.25); }, CN.tile, { lip: 0.8 });
  P.draw(() => { g.fillStyle = CN.tileL; for (let x = -1.2; x <= 1.21; x += 0.3) { g.beginPath(); g.arc(x, py + 0.36, 0.08, 0, 7); g.fill(); } });
  // small high windows: black frames, a lattice over a warm pane (they glow at night)
  const ws = Math.min(0.9, w * 0.14), wy = box.y0 + h * 0.6;
  const wx = [-w * 0.31, w * 0.31];
  P.layer((gg) => { gg.fillStyle = '#2b2522'; for (const x of wx) D.rect(gg, x - ws / 2 - 0.12, wy - 0.12, ws + 0.24, ws + 0.24, 0.03); }, '#2b2522', { lip: 0.7 });
  P.draw(() => { for (const x of wx) { g.fillStyle = C.pane; g.fillRect(x - ws / 2, wy, ws, ws); g.fillStyle = '#2b2522'; for (let k = 1; k < 4; k++) { g.fillRect(x - ws / 2 + ws * k / 4 - 0.025, wy, 0.05, ws); g.fillRect(x - ws / 2, wy + ws * k / 4 - 0.025, ws, 0.05); } } });
  P.glow((gc) => { for (const x of wx) gc.fillRect(x - ws / 2, wy, ws, ws); });
  P.innerShade('#3a3a36', { alpha: 0.22, blurPx: 10 });
};
const cnGablePaint = (P) => { const { box } = P; base2(P, CN.wall, 0.06); stains(P, box, 5); plinth(P, box); P.innerShade('#3a3a36', { alpha: 0.25, blurPx: 10 }); };
// ink-grey tiles: rows of channel tiles running down the slope, round tile ends along the eave
const cnRoofPaint = (P) => {
  const { box, g } = P; base2(P, CN.tile, 0.06);
  P.layer((gg) => { gg.fillStyle = P2.shade(CN.tile, -0.25); for (let x = box.x0; x < box.x1; x += 0.34) gg.fillRect(x, box.y0 - 1, 0.13, box.h + 2); }, P2.shade(CN.tile, -0.25), { lip: 0.4 });
  P.draw(() => { g.fillStyle = CN.tileL; for (let x = box.x0 + 0.06; x < box.x1; x += 0.34) { g.beginPath(); g.arc(x, box.y0 + 0.1, 0.09, 0, 7); g.fill(); } });
  P.innerShade(P2.shade(CN.tile, -0.6), { alpha: 0.3, blurPx: 10 });
};
// the ridge: a dark ridge with curled ends (it rides the roof's ridge frame)
const ridgePts = (w) => P2.shape.fromDrawing((g) => { D.rect(g, -w / 2, 0, w, 0.3, 0.05); for (const s of [-1, 1]) { D.poly(g, [[s * w / 2, 0], [s * (w / 2 + 0.25), 0.05], [s * (w / 2 + 0.45), 0.6], [s * (w / 2 + 0.2), 0.45], [s * (w / 2 - 0.05), 0.3]]); } }, { w: w + 1.1, h: 0.7, name: 'ridge' });
const ridgePaint = (P) => { base2(P, P2.shade(CN.tile, -0.1), 0.06); P.marks('hatch', { color: CN.tileL, alpha: 0.35, size: 0.05 }); P.innerShade('#1c1e20', { alpha: 0.3, blurPx: 4 }); };
// horse-head walls: stepped white firewalls with tile caps and upturned ends, standing at the front corners
const horsePts = (tall) => P2.shape.fromDrawing((g) => {
  const lo = tall - 0.8;
  D.rect(g, -0.55, 0, 1.1, lo); D.rect(g, -0.22, 0, 0.44, tall);
  for (const [hw, y] of [[0.55, lo], [0.22, tall]]) D.poly(g, [[-hw - 0.12, y - 0.04], [hw + 0.12, y - 0.04], [hw + 0.32, y + 0.36], [hw + 0.05, y + 0.22], [-hw - 0.05, y + 0.22], [-hw - 0.32, y + 0.36]]);
}, { w: 1.9, h: tall + 0.45, name: 'horse-head wall' });
const horsePaint = (tall) => (P) => {
  const { box, g } = P, lo = tall - 0.8; base2(P, CN.wall, 0.05); stains(P, { ...box, y1: lo }, 3);
  P.layer((gg) => { gg.fillStyle = CN.tile; for (const [hw, y] of [[0.55, lo], [0.22, tall]]) D.poly(gg, [[-hw - 0.12, y - 0.04], [hw + 0.12, y - 0.04], [hw + 0.32, y + 0.36], [hw + 0.05, y + 0.22], [-hw - 0.05, y + 0.22], [-hw - 0.32, y + 0.36]]); }, CN.tile, { lip: 0.8 });
  P.draw(() => { g.fillStyle = CN.tileL; for (const [hw, y] of [[0.55, lo], [0.22, tall]]) g.fillRect(-hw - 0.05, y + 0.14, 2 * hw + 0.1, 0.05); });
  P.layer((gg) => { gg.fillStyle = CN.stone; gg.fillRect(box.x0 - 1, box.y0 - 1, box.w + 2, 0.45); }, CN.stone, { lip: 0.6 });
  P.innerShade('#3a3a36', { alpha: 0.25, blurPx: 6 });
};
// a red paper lantern: a cord, gold caps, a red body with ribs, a tassel
const redLanternPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.03, 1.2, 0.06, 0.45); D.rect(g, -0.2, 1.08, 0.4, 0.16, 0.03); D.ell(g, 0, 0.72, 0.42, 0.4); D.rect(g, -0.2, 0.28, 0.4, 0.14, 0.03); D.rect(g, -0.05, 0, 0.1, 0.32); }, { w: 0.95, h: 1.7, name: 'red lantern' });
const redLanternPaint = (P) => {
  const { g } = P; P.fill(CN.gold);
  P.layer((gg) => { gg.fillStyle = CN.red; D.ell(gg, 0, 0.72, 0.42, 0.4); }, CN.red, { rim: 0.6 });
  P.draw(() => { g.strokeStyle = P2.rgba(CN.redD, 0.8); g.lineWidth = 0.035; for (const k of [-0.5, 0, 0.5]) { g.beginPath(); g.ellipse(0, 0.72, 0.42 * Math.abs(k) + 0.02, 0.4, 0, 0, 7); g.stroke(); } g.fillStyle = '#ffe0a0'; g.beginPath(); g.ellipse(-0.1, 0.8, 0.1, 0.16, 0, 0, 7); g.fill(); });
  P.glow((gc) => { gc.beginPath(); gc.ellipse(-0.1, 0.8, 0.1, 0.16, 0, 0, 7); gc.fill(); });
  P.layer((gg) => { gg.fillStyle = CN.redD; D.rect(gg, -0.05, 0, 0.1, 0.3); }, CN.redD);
};
// a lantern post: a dark wood post with an arm, the red lantern hanging from it (the stone toro's place)
const lanternPostPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.12, 0, 0.24, 3.0); D.rect(g, -0.12, 2.8, 1.0, 0.16); D.rect(g, 0.68, 2.2, 0.04, 0.6); D.ell(g, 0.7, 1.75, 0.42, 0.4); D.rect(g, 0.52, 2.08, 0.36, 0.14); D.rect(g, 0.52, 1.28, 0.36, 0.14); D.rect(g, 0.65, 1.0, 0.1, 0.3); D.rect(g, -0.3, 0, 0.6, 0.2, 0.05); }, { w: 2.4, h: 3.1, name: 'lantern post' });
const lanternPostPaint = (P) => {
  const { g } = P; base2(P, CN.wood, 0.08);
  P.layer((gg) => { gg.fillStyle = CN.gold; D.rect(gg, 0.52, 2.08, 0.36, 0.14); D.rect(gg, 0.52, 1.28, 0.36, 0.14); }, CN.gold);
  P.layer((gg) => { gg.fillStyle = CN.red; D.ell(gg, 0.7, 1.75, 0.42, 0.4); }, CN.red, { rim: 0.6 });
  P.draw(() => { g.strokeStyle = P2.rgba(CN.redD, 0.8); g.lineWidth = 0.035; for (const k of [0.02, 0.22]) { g.beginPath(); g.ellipse(0.7, 1.75, k, 0.4, 0, 0, 7); g.stroke(); } g.fillStyle = '#ffe0a0'; g.beginPath(); g.ellipse(0.6, 1.83, 0.1, 0.15, 0, 0, 7); g.fill(); });
  P.glow((gc) => { gc.beginPath(); gc.ellipse(0.6, 1.83, 0.1, 0.15, 0, 0, 7); gc.fill(); });
  P.layer((gg) => { gg.fillStyle = CN.redD; D.rect(gg, 0.65, 1.0, 0.1, 0.3); }, CN.redD);
  P.innerShade('#1e120c', { alpha: 0.3, blurPx: 4 });
};
// the tea flag (cha huang): a bamboo pole and crossbar, a cream banner with a red border and a big 茶
const teaFlagPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.1, 0, 0.2, 5.2); D.rect(g, -0.1, 4.9, 1.7, 0.14); D.poly(g, [[0.2, 4.9], [1.5, 4.9], [1.5, 2.3], [1.15, 2.55], [0.85, 2.3], [0.55, 2.55], [0.2, 2.3]]); }, { w: 3.4, h: 5.3, name: 'tea flag' });
const teaFlagPaint = (P) => {
  base2(P, C.bamboo, 0.1);
  P.layer((g) => { g.fillStyle = CN.red; D.poly(g, [[0.2, 4.9], [1.5, 4.9], [1.5, 2.3], [1.15, 2.55], [0.85, 2.3], [0.55, 2.55], [0.2, 2.3]]); }, CN.red, { rim: 0.6 });
  P.layer((g) => { g.fillStyle = C.cream; D.rect(g, 0.32, 2.75, 1.06, 2.0, 0.03); }, C.cream, { lip: 0.6 });
  hanzi(P, '茶', 0.85, 3.75, 0.95, '#2e2420');
  P.marks('hatch', { color: P2.shade(C.cream, -0.2), alpha: 0.25, size: 0.04, region: { x0: 0.32, x1: 1.38, y0: 2.75, y1: 4.75 } });
};
// a moon gate: a white garden wall with a round opening and a tiled cap (you see the page through it)
const MOON = { w: 5.2, h: 3.4, r: 1.25, cy: 1.55 };
const moonGatePts = () => P2.shape.fromDrawing((g) => { D.rect(g, -MOON.w / 2, 0, MOON.w, MOON.h); tileHood(g, 0, MOON.h - 0.05, MOON.w / 2, 0.42); }, { w: MOON.w + 0.8, h: MOON.h + 0.5, name: 'moon gate' });
const moonHole = () => Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * Math.PI * 2; return [Math.cos(a) * MOON.r, MOON.cy + Math.sin(a) * MOON.r]; });
const moonGatePaint = (P) => {
  const { box, g } = P; base2(P, CN.wall, 0.05); stains(P, { ...box, y1: MOON.h }, 6); plinth(P, { ...box, y1: MOON.h, h: MOON.h }, 0.1);
  P.layer((gg) => { gg.strokeStyle = CN.stoneL; gg.lineWidth = 0.22; gg.beginPath(); gg.arc(0, MOON.cy, MOON.r + 0.1, 0, 7); gg.stroke(); }, CN.stoneL, { lip: 0.6 });
  P.layer((gg) => { gg.fillStyle = CN.tile; tileHood(gg, 0, MOON.h - 0.05, MOON.w / 2, 0.42); }, CN.tile, { lip: 0.8 });
  P.draw(() => { g.fillStyle = CN.tileL; for (let x = -MOON.w / 2; x <= MOON.w / 2; x += 0.32) { g.beginPath(); g.arc(x, MOON.h, 0.08, 0, 7); g.fill(); } });
  P.layer((gg) => { for (let k = 0; k < 6; k++) { gg.fillStyle = k % 2 ? C.bamboo : P2.shade(C.bamboo, -0.2); P2.fillLeaf(gg, -MOON.w / 2 + 0.3 + k * 0.18, 0.4 + k * 0.25, 0.5, 0.9 + k * 0.2, 0.25); } }, C.bamboo);   // a bamboo sprig against the wall
  P.innerShade('#3a3a36', { alpha: 0.22, blurPx: 8 });
};
// a weeping willow: a cross tree whose long green strands hang to the ground
const willowPts = (h) => P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: h * 0.6, rx: h * 0.36, ry: h * 0.42, lobes: 9, depth: 0.1, stalk: { w: h * 0.07, base: 0 } }), rnd);
const willowPaint = (P) => {
  const { box } = P, cx = (box.x0 + box.x1) / 2;
  base2(P, '#86a457', 0.1);
  P.layer((g) => { g.fillStyle = '#6a4c34'; g.fillRect(cx - box.w * 0.06, box.y0 - 1, box.w * 0.12, box.h * 0.5); for (let k = 0; k < 4; k++) { const a = -0.8 + k * 0.53; P2.fillLimb(g, cx, box.y0 + box.h * 0.45, cx + Math.sin(a) * box.w * 0.2, box.y0 + box.h * 0.62, cx + Math.sin(a) * box.w * 0.32, box.y0 + box.h * 0.8, box.w * 0.04, box.w * 0.012); } }, '#6a4c34');
  P.layer((g) => {   // the strands: long thin leaf chains hanging down
    for (let k = 0; k < 14; k++) {
      const x = box.x0 + box.w * (0.08 + k / 13 * 0.84), y0 = box.y0 + box.h * (0.82 + P.r() * 0.14), L = box.h * (0.35 + P.r() * 0.25);
      g.fillStyle = P.r() < 0.5 ? CN.willow : P2.shade(CN.willow, -0.18);
      for (let j = 0; j < 7; j++) P2.fillLeaf(g, x + Math.sin(j * 1.3 + k) * box.w * 0.015, y0 - (j / 7) * L, box.w * 0.08, Math.PI / 2 + Math.sin(j + k) * 0.2, 0.22);
    }
  }, CN.willow);
  P.innerShade('#26341a', { alpha: 0.3, blurPx: 8 });
};
const willow = (x, z, s = 1) => { const h = between(7, 8) * s; return popup(willowPts(h), willowPaint, { x, z, cross: true, sway: 0.8, solid: 0.6 }); };
// a lotus flower on its stalk, and a pink bud
const lotusPts = (bud) => P2.shape.fromDrawing((g) => { D.rect(g, -0.04, 0, 0.08, 0.9); if (bud) D.ell(g, 0, 1.12, 0.2, 0.3); else { for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) D.ell(g, Math.sin(a) * 0.3, 1.05 + Math.cos(a) * 0.12, 0.16, 0.34, a * 0.7); } }, { w: 1.1, h: 1.5, name: 'lotus' });
const lotusPaint = (P) => {
  P.fill('#7c9a52');
  P.layer((g) => { g.fillStyle = CN.lotus; g.beginPath(); g.ellipse(0, 1.08, 0.5, 0.42, 0, 0, 7); g.fill(); }, CN.lotus, { rim: 0.6 });
  P.draw((g) => { g.fillStyle = '#fbe3ea'; g.beginPath(); g.ellipse(-0.05, 1.18, 0.12, 0.2, 0, 0, 7); g.fill(); g.fillStyle = CN.gold; g.beginPath(); g.arc(0, 1.02, 0.07, 0, 7); g.fill(); });
};
// the square tea table (ba xian zhuo) with a purple-clay teapot and two cups standing on it
const teaTablePts = () => P2.shape.fromDrawing((g) => { D.rect(g, -1.1, 0.95, 2.2, 0.18, 0.03); D.rect(g, -1.0, 0, 0.16, 1.0); D.rect(g, 0.84, 0, 0.16, 1.0); D.rect(g, -0.95, 0.7, 1.9, 0.12); D.ell(g, -0.15, 1.38, 0.32, 0.26); D.rect(g, -0.2, 1.58, 0.1, 0.12); D.poly(g, [[0.12, 1.35], [0.45, 1.55], [0.42, 1.62], [0.1, 1.48]]); D.rect(g, 0.55, 1.12, 0.2, 0.18, 0.04); D.rect(g, -0.75, 1.12, 0.2, 0.18, 0.04); }, { w: 2.4, h: 1.8, name: 'tea table' });
const teaTablePaint = (P) => {
  woodPaint(CN.woodL, 1)(P);
  P.layer((g) => { g.fillStyle = '#7a3f34'; D.ell(g, -0.15, 1.38, 0.32, 0.26); D.rect(g, -0.2, 1.58, 0.1, 0.12); D.poly(g, [[0.12, 1.35], [0.45, 1.55], [0.42, 1.62], [0.1, 1.48]]); }, '#7a3f34', { rim: 0.6 });   // zisha teapot
  P.layer((g) => { g.fillStyle = '#f4f2ec'; D.rect(g, 0.55, 1.12, 0.2, 0.18, 0.04); D.rect(g, -0.75, 1.12, 0.2, 0.18, 0.04); }, '#f4f2ec');
  P.draw((g) => { g.fillStyle = CN.blue; g.fillRect(0.57, 1.18, 0.16, 0.04); g.fillRect(-0.73, 1.18, 0.16, 0.04); });
};
// blue-and-white porcelain planters for the door
const qinghuaPaint = (P) => {
  const { box } = P; P.fill('#6f8f4c');
  P.layer((g) => { g.fillStyle = '#f2f0ea'; g.beginPath(); g.moveTo(-0.38, 0); g.lineTo(0.38, 0); g.lineTo(0.48, 0.6); g.lineTo(-0.48, 0.6); g.closePath(); g.fill(); }, '#f2f0ea', { rim: 0.6 });
  P.draw((g) => { g.strokeStyle = CN.blue; g.lineWidth = 0.05; g.beginPath(); g.moveTo(-0.44, 0.5); g.lineTo(0.44, 0.5); g.stroke(); g.beginPath(); for (let k = 0; k < 4; k++) g.arc(-0.27 + k * 0.18, 0.28, 0.07, 0, 7); g.stroke(); g.fillStyle = CN.blue; g.fillRect(-0.38, 0.03, 0.76, 0.05); });
  P.marks('dot', { color: CN.lotus, alpha: 0.7, size: 0.06, density: 0.3, region: { ...box, y0: 0.8 } });
};
const VIG_CN = {
  // a lotus pond under a willow: printed water with lily pads, a few flowers and buds standing in it
  lotus(x, z) {
    printOn(({ g, X, Z, r }) => {
      g.fillStyle = CN.waterD; g.beginPath(); g.ellipse(X(x), Z(z), 3.5 * PPU, 2.3 * PPU, -0.1, 0, 7); g.fill();
      g.fillStyle = CN.water; g.beginPath(); g.ellipse(X(x) - 3, Z(z) - 3, 3.25 * PPU, 2.05 * PPU, -0.1, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 2; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(X(x - 2 + r() * 4), Z(z - 1 + r() * 2), 18 + r() * 14, 5, 0, 0, Math.PI); g.stroke(); }
      for (let k = 0; k < 11; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.85, px = X(x + Math.cos(a) * 3 * d), pz = Z(z + Math.sin(a) * 1.9 * d), rr = (0.35 + r() * 0.3) * PPU; g.fillStyle = r() < 0.5 ? CN.leaf : CN.leafL; g.beginPath(); g.moveTo(px, pz); g.arc(px, pz, rr, a + 0.35, a + 6.0); g.closePath(); g.fill(); g.strokeStyle = P2.rgba('#3f5a2c', 0.5); g.lineWidth = 1.2; g.stroke(); }
      g.strokeStyle = CN.stone; g.lineWidth = 0.28 * PPU; g.setLineDash([0.5 * PPU, 0.18 * PPU]); g.beginPath(); g.ellipse(X(x), Z(z), 3.6 * PPU, 2.4 * PPU, -0.1, 0, 7); g.stroke(); g.setLineDash([]);
    });
    for (const [dx, dz, bud, s] of [[-1.2, 0.2, false, 1], [0.6, -0.6, true, 0.9], [1.6, 0.6, false, 0.85], [-0.2, 1.1, true, 0.8]]) put(lotusPts(bud), lotusPaint, { x: x + dx, z: z + dz, scale: s, sway: 0.4 });
    if (free(x - 3.6, z - 2.6, -0.8)) willow(x - 3.6, z - 2.6, 0.9);
    mark(x, z, 3.8);
  },
  // tea in the courtyard: the square table and two bamboo stools on a woven mat
  teatable(x, z) {
    printOn(({ g, X, Z }) => { g.save(); g.translate(X(x), Z(z)); g.rotate(0.06); const s = 0.5 * PPU; for (let i = -5; i < 5; i++) for (let j = -3; j < 3; j++) { g.fillStyle = (i + j) % 2 ? 'rgba(214,190,140,0.9)' : 'rgba(232,214,170,0.9)'; g.fillRect(i * s, j * s, s, s); } g.strokeStyle = 'rgba(160,120,70,0.6)'; g.lineWidth = 3; g.strokeRect(-5 * s, -3 * s, 10 * s, 6 * s); g.restore(); });
    put(teaTablePts(), teaTablePaint, { x, z: z - 0.3, yaw: -0.1, solid: 0.9 });
    put(...variant('pot').slice(0, 2), { x: x + 2.4, z: z - 0.9, scale: 0.9 });
    const cat = put(...catPiece('#efe4d2'), { x: x - 2.2, z: z + 0.8, yaw: 0.3, scale: ONE * 1.2 }); if (cat) LIFE.creatures.push([cat, 'pet']);
    mark(x, z, 3.4);
  },
};

// ---- Germany (the workshop): a half-timbered house (dark oak beams on cream plaster, beaver-tail tiles, geraniums in
// the window boxes), a wrought-iron hanging sign, a gate tower with a clock, firs, a barrel and a workbench on cobbles.
// References: references/countries/germany
const DE = { plaster: '#f3e8d2', beam: '#6b3a26', beamL: '#8a5236', red: '#a5452f', roof: '#ad573c', shutter: '#4f7a5e', geranium: '#d8433a',
  iron: '#2f2b29', stone: '#b4aa98', cobble: '#c9bfae', cobbleD: '#a89d8a', fir: '#3f6440', firL: '#5c8452', gold: '#d4a24a' };
// the timber frame over a plaster panel: posts every `bay`, rails, braces in the end bays, St Andrew's crosses under windows
function timber(P, box, { y0, y1, bay, crossAt = [], braceEnds = true }) {
  const bw = 0.17, posts = [];
  for (let x = box.x0 + 0.02; x <= box.x1 + 0.01; x += bay) posts.push(Math.min(x, box.x1 - bw));
  P.layer((g) => {
    g.fillStyle = DE.beam;
    g.fillRect(box.x0 - 1, y0 - bw / 2, box.w + 2, bw); g.fillRect(box.x0 - 1, y1 - bw, box.w + 2, bw);   // sill and top rail
    for (const x of posts) g.fillRect(x, y0, bw, y1 - y0);
    const brace = (xa, ya, xb, yb) => { g.save(); g.translate(xa, ya); g.rotate(Math.atan2(yb - ya, xb - xa)); g.fillRect(0, -bw * 0.45, Math.hypot(xb - xa, yb - ya), bw * 0.9); g.restore(); };
    if (braceEnds && posts.length > 2) { brace(posts[0] + bw, y0, posts[1], y1 - bw); brace(posts[posts.length - 1], y0, posts[posts.length - 2] + bw, y1 - bw); }
    for (const cx of crossAt) { const hw = bay * 0.42, ym = y0 + (y1 - y0) * 0.3; brace(cx - hw, y0, cx + hw, ym); brace(cx - hw, ym, cx + hw, y0); }
  }, DE.beam, { lip: 0.6 });
  P.marks('hatch', { color: P2.shade(DE.beam, -0.4), alpha: 0.25, size: 0.04, angle: 1.5 });
}
// a German window: white frame, four panes, green shutters, a box of red geraniums under it
function deWindow(P, x, y, s) {
  const { g } = P;
  P.layer((gg) => { gg.fillStyle = DE.shutter; gg.fillRect(x - s * 0.95, y, s * 0.4, s * 1.2); gg.fillRect(x + s * 0.55, y, s * 0.4, s * 1.2); }, DE.shutter, { lip: 0.7 });
  P.draw(() => { g.fillStyle = P2.shade(DE.shutter, -0.25); for (const sx of [-1, 1]) for (let k = 1; k < 5; k++) g.fillRect(x + sx * s * 0.75 - s * 0.15, y + k * s * 0.24, s * 0.3, 0.04); });
  P.layer((gg) => { gg.fillStyle = '#f8f4ea'; gg.fillRect(x - s * 0.55, y - 0.05, s * 1.1, s * 1.3); }, '#f8f4ea', { lip: 0.7 });
  P.draw(() => { g.fillStyle = C.pane; g.fillRect(x - s * 0.45, y + 0.04, s * 0.9, s * 1.12); g.fillStyle = '#f8f4ea'; g.fillRect(x - 0.03, y, 0.06, s * 1.2); g.fillRect(x - s * 0.5, y + s * 0.58, s, 0.06); g.fillStyle = '#fff0c4'; g.fillRect(x - s * 0.35, y + s * 0.7, s * 0.25, s * 0.3); });
  P.glow((gc) => gc.fillRect(x - s * 0.45, y + 0.04, s * 0.9, s * 1.12));
  P.layer((gg) => { gg.fillStyle = DE.beamL; gg.fillRect(x - s * 0.62, y - s * 0.3, s * 1.24, s * 0.22); }, DE.beamL, { lip: 0.7 });
  P.layer((gg) => { for (let k = 0; k < 6; k++) { gg.fillStyle = k % 2 ? DE.geranium : '#6f8f4c'; gg.beginPath(); gg.arc(x - s * 0.55 + k * s * 0.22, y - s * 0.08 + (k % 2) * 0.05, s * 0.13, 0, 7); gg.fill(); } }, DE.geranium);
}
const deFrontPaint = ({ sign = 'builds' } = {}) => (P) => {
  const { box, g } = P, w = box.w, h = box.h, mid = box.y0 + h * 0.46;
  base2(P, DE.plaster, 0.05);
  // ground floor: a stone base, an arched oak door, a shop window; the upper floor is timber-framed
  P.layer((gg) => { gg.fillStyle = DE.stone; gg.fillRect(box.x0 - 1, box.y0 - 1, w + 2, h * 0.08 + 1); }, DE.stone, { lip: 0.6 });
  timber(P, box, { y0: mid, y1: box.y1, bay: w / 6, crossAt: [box.x0 + w * 0.25, box.x0 + w * 0.75] });
  P.layer((gg) => { gg.fillStyle = DE.beam; gg.fillRect(box.x0 - 1, box.y0, 0.2, mid - box.y0); gg.fillRect(box.x1 - 0.2, box.y0, 1.2, mid - box.y0); }, DE.beam, { lip: 0.6 });
  const dw = 1.25, dh = h * 0.36, dx = -w * 0.18;
  P.layer((gg) => { gg.fillStyle = DE.stone; D.rect(gg, dx - dw / 2 - 0.14, box.y0 + h * 0.06, dw + 0.28, dh + 0.2, dw / 2 + 0.14); }, DE.stone, { lip: 0.6 });
  P.layer((gg) => { gg.fillStyle = DE.beamL; D.rect(gg, dx - dw / 2, box.y0 + h * 0.06, dw, dh, dw / 2); }, DE.beamL, { rim: 0.6 });
  P.draw(() => { g.fillStyle = P2.shade(DE.beamL, -0.3); for (let k = 1; k < 4; k++) g.fillRect(dx - dw / 2 + k * dw / 4 - 0.02, box.y0 + h * 0.06, 0.04, dh * 0.8); g.fillStyle = DE.gold; g.beginPath(); g.arc(dx + dw * 0.28, box.y0 + h * 0.22, 0.06, 0, 7); g.fill(); });
  const sx = w * 0.2, sw = w * 0.28, sy = box.y0 + h * 0.12, sh = h * 0.24;   // the shop window, a gear and a saw in it
  P.layer((gg) => { gg.fillStyle = DE.beam; gg.fillRect(sx - sw / 2 - 0.12, sy - 0.12, sw + 0.24, sh + 0.24); }, DE.beam, { lip: 0.6 });
  P.draw(() => { g.fillStyle = C.pane; g.fillRect(sx - sw / 2, sy, sw, sh); g.fillStyle = P2.rgba(DE.iron, 0.55); g.beginPath(); g.arc(sx - sw * 0.2, sy + sh * 0.45, sh * 0.28, 0, 7); g.fill(); g.fillRect(sx + sw * 0.05, sy + sh * 0.2, sw * 0.35, sh * 0.12); g.fillStyle = DE.beam; g.fillRect(sx - 0.03, sy, 0.06, sh); });
  P.glow((gc) => gc.fillRect(sx - sw / 2, sy, sw, sh));
  for (const x of [-w * 0.3, 0, w * 0.3]) deWindow(P, x, mid + h * 0.12, Math.min(0.62, w * 0.1));
  if (sign) { const sy2 = mid - h * 0.06; P.layer((gg) => { gg.fillStyle = '#f8f4ea'; D.rect(gg, dx - 0.85, sy2 - 0.22, 1.7, 0.44, 0.06); }, '#f8f4ea', { rim: 0.8 }); text(P, sign, dx, sy2, 0.32, DE.beam); }
  P.innerShade('#4a3018', { alpha: 0.22, blurPx: 10 });
};
const deGablePaint = (P) => {
  const { box } = P; base2(P, DE.plaster, 0.05);
  P.layer((gg) => { gg.fillStyle = DE.stone; gg.fillRect(box.x0 - 1, box.y0 - 1, box.w + 2, box.h * 0.06 + 1); }, DE.stone, { lip: 0.6 });
  timber(P, box, { y0: box.y0 + box.h * 0.3, y1: box.y1 + 0.2, bay: box.w / 3, braceEnds: true });
  P.innerShade('#4a3018', { alpha: 0.25, blurPx: 10 });
};
// the guild sign: a wrought-iron arm with scrolls, a gear-shaped board hanging from it (stands at the house's corner)
const ironSignPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.08, 0, 0.16, 2.6); D.rect(g, -0.08, 2.45, 1.9, 0.12); D.poly(g, [[0.08, 1.7], [0.2, 1.7], [1.2, 2.47], [1.0, 2.47]]); D.rect(g, 1.35, 1.95, 0.04, 0.5); const r = 0.55; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; D.rect(g, 1.37 + Math.cos(a) * r - 0.12, 1.4 + Math.sin(a) * r - 0.12, 0.24, 0.24, 0.04); } D.ell(g, 1.37, 1.4, r, r); }, { w: 4.4, h: 2.7, name: 'iron sign' });
const ironSignPaint = (P) => {
  const { g } = P; base2(P, DE.iron, 0.12);
  P.layer((gg) => { gg.fillStyle = DE.gold; gg.beginPath(); gg.arc(1.37, 1.4, 0.5, 0, 7); gg.fill(); }, DE.gold, { rim: 0.7 });
  P.layer((gg) => { gg.fillStyle = DE.iron; gg.beginPath(); gg.arc(1.37, 1.4, 0.2, 0, 7); gg.fill(); gg.fillRect(1.0, 1.36, 0.74, 0.08); gg.fillRect(1.33, 1.03, 0.08, 0.74); }, DE.iron);
  P.draw(() => { g.strokeStyle = P2.shade(DE.iron, 0.35); g.lineWidth = 0.05; g.beginPath(); g.arc(0.5, 2.25, 0.18, 0, 5); g.stroke(); g.beginPath(); g.arc(0.9, 2.25, 0.14, 3, 8); g.stroke(); });
};
// a gate tower (after Rothenburg's): a stone arch at the foot, a plaster shaft with a clock, a steep red spire
const towerPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -1.3, 0, 2.6, 6.6); D.poly(g, [[-1.55, 6.5], [1.55, 6.5], [0, 9.6]]); D.rect(g, -0.05, 9.4, 0.1, 0.7); D.ell(g, 0, 10.15, 0.14, 0.14); }, { w: 3.4, h: 10.4, name: 'gate tower' });
const towerPaint = (P) => {
  const { box, g } = P; base2(P, DE.plaster, 0.06);
  P.layer((gg) => { gg.fillStyle = DE.stone; gg.fillRect(-1.4, -0.1, 2.8, 2.9); }, DE.stone, { lip: 0.6 });
  P.draw(() => { g.fillStyle = P2.rgba(P2.shade(DE.stone, -0.3), 0.5); for (let y = 0.3; y < 2.8; y += 0.45) for (let x = -1.3 + ((y * 10) % 2 ? 0.3 : 0); x < 1.3; x += 0.6) g.fillRect(x, y, 0.5, 0.04); });
  P.layer((gg) => { gg.fillStyle = '#3e3028'; gg.beginPath(); gg.moveTo(-0.75, 0); gg.lineTo(-0.75, 1.6); gg.arc(0, 1.6, 0.75, Math.PI, 0, true); gg.lineTo(0.75, 0); gg.closePath(); gg.fill(); }, '#3e3028');
  P.layer((gg) => { gg.fillStyle = '#f8f4ea'; gg.beginPath(); gg.arc(0, 4.9, 0.62, 0, 7); gg.fill(); }, '#f8f4ea', { rim: 0.8 });
  P.draw(() => { g.strokeStyle = DE.iron; g.lineWidth = 0.08; g.beginPath(); g.arc(0, 4.9, 0.62, 0, 7); g.stroke(); g.lineWidth = 0.09; g.beginPath(); g.moveTo(0, 4.9); g.lineTo(0, 5.35); g.moveTo(0, 4.9); g.lineTo(0.3, 4.75); g.stroke(); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; g.fillStyle = DE.iron; g.fillRect(Math.cos(a) * 0.5 - 0.03, 4.9 + Math.sin(a) * 0.5 - 0.03, 0.06, 0.06); } });
  for (const y of [3.4, 6.0]) { P.layer((gg) => { gg.fillStyle = DE.beam; gg.fillRect(-0.32, y - 0.4, 0.64, 0.8); }, DE.beam); P.draw(() => { g.fillStyle = C.pane; g.fillRect(-0.22, y - 0.3, 0.44, 0.6); }); P.glow((gc) => gc.fillRect(-0.22, y - 0.3, 0.44, 0.6)); }
  P.layer((gg) => { gg.fillStyle = DE.red; gg.beginPath(); gg.moveTo(-1.55, 6.5); gg.lineTo(1.55, 6.5); gg.lineTo(0, 9.6); gg.closePath(); gg.fill(); }, DE.red, { lip: 0.7 });
  P2.scallopTiles(P, { x0: -1.5, x1: 1.5, y0: 6.5, y1: 9.5, w: 3, h: 3 }, { color: DE.red, rows: 6 });
  P.layer((gg) => { gg.fillStyle = DE.gold; gg.fillRect(-0.05, 9.4, 0.1, 0.7); gg.beginPath(); gg.arc(0, 10.15, 0.14, 0, 7); gg.fill(); }, DE.gold);
  P.innerShade('#3a2a1c', { alpha: 0.25, blurPx: 10 });
};
// a silver fir: stacked drooping tiers, dark and light needles (a crossed tree)
const firPts = (h) => P2.shape.fromDrawing((g) => { D.rect(g, -h * 0.04, 0, h * 0.08, h * 0.25); for (let k = 0; k < 5; k++) { const y = h * (0.18 + k * 0.16), hw = h * (0.3 - k * 0.05); D.poly(g, [[-hw, y], [hw, y], [hw * 0.55, y + h * 0.1], [0, y + h * 0.26], [-hw * 0.55, y + h * 0.1]]); } }, { w: h * 0.7, h: h * 1.12, name: 'fir' });
const firPaint = (P) => {
  const { box } = P; base2(P, DE.fir, 0.1);
  P.layer((g) => { g.fillStyle = '#5a3c28'; g.fillRect(-box.w * 0.05, box.y0 - 1, box.w * 0.1, box.h * 0.3); }, '#5a3c28');
  P.layer((g) => { for (let k = 0; k < 5; k++) { const y = box.y0 + box.h * (0.2 + k * 0.155), hw = box.h * (0.27 - k * 0.048); g.fillStyle = k % 2 ? DE.firL : P2.shade(DE.firL, -0.1); g.beginPath(); g.moveTo(-hw, y); g.quadraticCurveTo(0, y + box.h * 0.05, hw, y); g.lineTo(0, y + box.h * 0.12); g.closePath(); g.fill(); } }, DE.firL, { lip: 0.5 });
  P.marks('hatch', { color: '#a9c48a', alpha: 0.3, size: 0.05, angle: 0.8 });
  P.innerShade('#16261a', { alpha: 0.35, blurPx: 8 });
};
const fir = (x, z, s = 1) => { const h = between(6.5, 8) * s; return popup(firPts(h), firPaint, { x, z, cross: true, sway: 0.3, solid: 0.6 }); };
// a beer barrel: staves and iron hoops
const barrelPts = () => P2.shape.fromDrawing((g) => { D.ell(g, 0, 0.7, 0.58, 0.72); D.rect(g, -0.48, 0, 0.96, 1.4, 0.1); }, { w: 1.3, h: 1.5, name: 'barrel' });
const barrelPaint = (P) => {
  const { g } = P; base2(P, DE.beamL, 0.12);
  P.draw(() => { g.fillStyle = P2.rgba(P2.shade(DE.beamL, -0.35), 0.6); for (let k = -2; k <= 2; k++) g.fillRect(k * 0.2 - 0.015, 0, 0.03, 1.4); });
  P.layer((gg) => { gg.fillStyle = DE.iron; for (const y of [0.22, 0.62, 1.1]) gg.fillRect(-0.6, y, 1.2, 0.09); }, DE.iron, { lip: 0.6 });
  P.innerShade('#2a1608', { alpha: 0.35, blurPx: 5 });
};
// a workbench with a vise, a saw and a hammer on the pegboard behind
const benchDEPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -1.3, 0.95, 2.6, 0.22); D.rect(g, -1.15, 0, 0.18, 1.0); D.rect(g, 0.97, 0, 0.18, 1.0); D.rect(g, -1.1, 0.4, 2.2, 0.1); D.rect(g, -1.2, 1.15, 2.4, 1.15, 0.05); }, { w: 2.8, h: 2.4, name: 'workbench' });
const benchDEPaint = (P) => {
  const { g } = P; woodPaint(DE.beamL, 1)(P);
  P.layer((gg) => { gg.fillStyle = '#d9c7a4'; D.rect(gg, -1.2, 1.2, 2.4, 1.1, 0.05); }, '#d9c7a4', { lip: 0.6 });
  P.draw(() => { g.fillStyle = P2.rgba(DE.beam, 0.35); for (let y = 1.35; y < 2.25; y += 0.2) for (let x = -1.1; x < 1.15; x += 0.2) g.fillRect(x, y, 0.04, 0.04); });
  P.layer((gg) => { gg.fillStyle = '#b8bcc0'; D.poly(gg, [[-0.95, 1.45], [-0.15, 1.45], [-0.15, 1.75], [-0.95, 1.62]]); gg.fillStyle = DE.beam; gg.fillRect(-0.15, 1.42, 0.3, 0.36); gg.fillStyle = DE.iron; gg.fillRect(0.45, 1.4, 0.08, 0.7); gg.fillRect(0.3, 1.95, 0.38, 0.18); gg.fillStyle = DE.red; gg.fillRect(0.85, 1.6, 0.22, 0.45); }, '#b8bcc0');
  P.layer((gg) => { gg.fillStyle = DE.iron; gg.fillRect(-1.25, 0.8, 0.3, 0.3); gg.fillRect(-1.35, 0.9, 0.12, 0.08); }, DE.iron);
};
// a weathered hanging arrow sign (the EINGANG board): a post, chains, a cream board with a brown frame
const deSignPaint = (a, b) => (P) => {
  woodPaint(DE.beam, 1)(P);
  P.layer((g) => { g.fillStyle = '#f3ead6'; D.poly(g, [[-1.3, 2.42], [1.15, 2.42], [1.38, 2.6], [1.15, 2.78], [-1.3, 2.78]]); D.poly(g, [[1.3, 1.72], [-1.15, 1.72], [-1.38, 1.9], [-1.15, 2.08], [1.3, 2.08]]); }, '#f3ead6', { lip: 0.6 });
  text(P, a, 0, 2.6, 0.26, DE.iron); text(P, b, 0, 1.9, 0.26, DE.iron);
};
const VIG_DE = {
  // the yard: cobbles, a barrel, the workbench, a crate
  yard(x, z) {
    printOn(({ g, X, Z, r }) => { for (let k = 0; k < 260; k++) { const a = r() * 6.283, d = Math.sqrt(r()), px = X(x + Math.cos(a) * 3.2 * d), pz = Z(z + Math.sin(a) * 2.1 * d); g.fillStyle = r() < 0.5 ? DE.cobble : DE.cobbleD; g.beginPath(); g.ellipse(px, pz, 6 + r() * 3, 4.5 + r() * 2, r(), 0, 7); g.fill(); } });
    put(benchDEPts(), benchDEPaint, { x: x - 0.4, z: z - 0.6, yaw: -0.1, solid: 1.0 });
    put(barrelPts(), barrelPaint, { x: x + 2.0, z: z + 0.6, solid: 0.5 }); put(barrelPts(), barrelPaint, { x: x + 2.7, z: z - 0.5, scale: 0.85, solid: 0.4 });
    put(...variant('crate').slice(0, 2), { x: x - 2.4, z: z + 0.8, yaw: 0.2, scale: 0.85 });
    mark(x, z, 3.4);
  },
};

// neon (signs, a diner, a motel pole): the letters printed in the tube colour and lit at night
function neonText(P, str, x, y, size, color, font = `700 {S}px 'Caveat', Georgia, serif`) {
  const draw = (g, glow) => { const m = g.getTransform(); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.font = font.replace('{S}', Math.max(6, size * m.a)); g.textAlign = 'center'; g.textBaseline = 'middle'; if (!glow) g.fillStyle = color; g.fillText(str, m.e + x * m.a, m.f + y * m.d); g.restore(); };
  P.draw((g) => draw(g, false)); P.glow((gc) => draw(gc, true));
}
// a round street tree (plane, lime): a mottled trunk, a lobed crown in two greens
const roundTreePts = (h) => P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: h * 0.64, rx: h * 0.34, ry: h * 0.34, lobes: 9, depth: 0.14, stalk: { w: h * 0.08, base: 0 } }), rnd);
const roundTreePaint = (leaf, bark) => (P) => {
  const { box } = P, cx = (box.x0 + box.x1) / 2; base2(P, leaf, 0.1);
  P.layer((g) => { g.fillStyle = bark; g.fillRect(cx - box.w * 0.06, box.y0 - 1, box.w * 0.12, box.h * 0.5); g.fillStyle = P2.shade(bark, -0.25); for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(cx + (P.r() - 0.5) * box.w * 0.08, box.y0 + box.h * (0.05 + k * 0.08), box.w * 0.03, box.h * 0.02, 0, 0, 7); g.fill(); } }, bark);
  P.layer((g) => { for (let k = 0; k < 20; k++) { g.fillStyle = P.r() < 0.5 ? P2.shade(leaf, 0.12) : P2.shade(leaf, -0.12); P2.fillLeaf(g, box.x0 + box.w * (0.12 + P.r() * 0.76), box.y0 + box.h * (0.4 + P.r() * 0.54), box.w * 0.14, P.r() * 6.28, 0.3); } }, leaf);
  P.innerShade(P2.shade(leaf, -0.6), { alpha: 0.3, blurPx: 8 });
};
const roundTree = (x, z, leaf, bark, s = 1) => { const h = between(6.5, 7.5) * s; return popup(roundTreePts(h), roundTreePaint(leaf, bark), { x, z, cross: true, sway: 0.4, solid: 0.6 }); };

// ---- Austria (the recital hall): the Musikverein's salmon-pink and cream front, tall arched windows, a pediment with a
// golden lyre, a verdigris roof; Viennese lamps, a formal parterre with topiary, a Fiaker. references/countries/austria
const AT = { pink: '#e2a594', cream: '#f4e8d0', creamD: '#d9c8a6', green: '#6ea690', greenD: '#4d7f6a', gold: '#d6aa4c', iron: '#2b2a2c', gravel: '#ebdfc4', hedge: '#5b7d44', carriage: '#2a2628', wheel: '#a8342c' };
const atFrontPaint = (P) => {
  const { box, g } = P, w = box.w, h = box.h, n = 5, bay = w / n;
  base2(P, AT.pink, 0.05);
  P.layer((gg) => { gg.fillStyle = AT.cream; gg.fillRect(box.x0 - 1, box.y0 - 1, w + 2, h * 0.36 + 1); }, AT.cream, { lip: 0.6 });
  P.draw(() => { g.fillStyle = P2.rgba(AT.creamD, 0.8); for (let y = box.y0 + 0.3; y < box.y0 + h * 0.36; y += 0.32) g.fillRect(box.x0, y, w, 0.035); });
  P.layer((gg) => { gg.fillStyle = AT.cream; gg.fillRect(box.x0 - 1, box.y0 + h * 0.36, w + 2, 0.16); gg.fillRect(box.x0 - 1, box.y1 - 0.34, w + 2, 0.36); for (let k = 0; k <= n; k++) gg.fillRect(box.x0 + k * bay - 0.12, box.y0 + h * 0.38, 0.24, h * 0.56); }, AT.cream, { lip: 0.7 });
  const ww = bay * 0.46, wy = box.y0 + h * 0.46, wh = h * 0.34;
  P.layer((gg) => { gg.fillStyle = AT.cream; for (let k = 0; k < n; k++) D.rect(gg, box.x0 + (k + 0.5) * bay - ww / 2 - 0.1, wy - 0.1, ww + 0.2, wh + 0.2, ww / 2 + 0.1); }, AT.cream, { lip: 0.7 });
  P.draw(() => { for (let k = 0; k < n; k++) { const x = box.x0 + (k + 0.5) * bay; g.fillStyle = C.pane; D.rect(g, x - ww / 2, wy, ww, wh, ww / 2); g.fillStyle = AT.creamD; g.fillRect(x - 0.03, wy, 0.06, wh * 0.8); g.fillRect(x - ww / 2, wy + wh * 0.42, ww, 0.05); } });
  P.glow((gc) => { for (let k = 0; k < n; k++) D.rect(gc, box.x0 + (k + 0.5) * bay - ww / 2, wy, ww, wh, ww / 2); });
  const aw = 0.9, ah = h * 0.25;   // the loggia: three arches, the middle one the door
  P.layer((gg) => { gg.fillStyle = '#5a3a34'; for (const x of [-1.25, 0, 1.25]) D.rect(gg, x - aw / 2, box.y0 + h * 0.05, aw, ah, aw / 2); }, '#5a3a34', { rim: 0.6 });
  P.draw(() => { g.fillStyle = C.pane; D.rect(g, -aw / 2 + 0.12, box.y0 + h * 0.05, aw - 0.24, ah - 0.12, aw / 2 - 0.12); g.fillStyle = AT.gold; g.fillRect(-0.03, box.y0 + h * 0.05, 0.06, ah * 0.7); });
  P.glow((gc) => D.rect(gc, -aw / 2 + 0.12, box.y0 + h * 0.05, aw - 0.24, ah - 0.12, aw / 2 - 0.12));
  text(P, 'piano.hall', 0, box.y1 - 0.17, 0.3, '#8a5a2a');
  P.innerShade('#4a2e24', { alpha: 0.22, blurPx: 10 });
};
const atGablePaint = (P) => { const { box } = P; base2(P, AT.pink, 0.05); P.layer((gg) => { gg.fillStyle = AT.cream; gg.fillRect(box.x0 - 1, box.y0 - 1, box.w + 2, box.h * 0.3); for (const x of [box.x0 + 0.1, box.x1 - 0.34]) gg.fillRect(x, box.y0, 0.24, box.h * 0.62); }, AT.cream, { lip: 0.6 }); P.innerShade('#4a2e24', { alpha: 0.25, blurPx: 10 }); };
const atRoofPaint = (P) => { const { box, g } = P; base2(P, AT.green, 0.08); P.draw(() => { g.fillStyle = P2.rgba(AT.greenD, 0.7); for (let x = box.x0; x < box.x1; x += 0.5) g.fillRect(x, box.y0, 0.05, box.h); }); P.marks('dab', { color: '#9ccab6', alpha: 0.45, size: 0.06, density: 0.4 }); P.innerShade(P2.shade(AT.green, -0.6), { alpha: 0.3, blurPx: 10 }); };
// the pediment over the front: a triangle with a cream cornice, a gold lyre, two little statues on the corners
const pedimentPts = (w) => P2.shape.fromDrawing((g) => { D.poly(g, [[-w / 2, 0], [w / 2, 0], [0, 1.5]]); D.rect(g, -w / 2 - 0.1, 0, w + 0.2, 0.22); for (const s of [-1, 1]) { D.rect(g, s * (w / 2 - 0.1) - 0.12, 0.1, 0.24, 0.55); D.ell(g, s * (w / 2 - 0.1), 0.75, 0.13, 0.13); } D.ell(g, 0, 1.55, 0.12, 0.12); }, { w: w + 0.5, h: 1.8, name: 'pediment' });
const pedimentPaint = (w) => (P) => {
  const { g } = P; P.fill(AT.cream);
  P.layer((gg) => { gg.fillStyle = AT.pink; gg.beginPath(); gg.moveTo(-w / 2 + 0.35, 0.2); gg.lineTo(w / 2 - 0.35, 0.2); gg.lineTo(0, 1.28); gg.closePath(); gg.fill(); }, AT.pink, { lip: 0.6 });
  P.layer((gg) => { gg.fillStyle = AT.gold; gg.beginPath(); gg.moveTo(-0.32, 0.92); gg.quadraticCurveTo(-0.38, 0.32, 0, 0.32); gg.quadraticCurveTo(0.38, 0.32, 0.32, 0.92); gg.lineTo(0.22, 0.92); gg.quadraticCurveTo(0.26, 0.44, 0, 0.44); gg.quadraticCurveTo(-0.26, 0.44, -0.22, 0.92); gg.closePath(); gg.fill(); gg.fillRect(-0.36, 0.88, 0.72, 0.07); }, AT.gold, { rim: 0.7 });
  P.draw(() => { g.fillStyle = AT.gold; for (const x of [-0.1, 0, 0.1]) g.fillRect(x - 0.012, 0.42, 0.024, 0.48); });
};
// a Viennese street lamp: a black iron post, a scrolled double arm, two glass lanterns
const viennaLampPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.1, 0, 0.2, 3.3); D.rect(g, -0.3, 0, 0.6, 0.35, 0.05); D.rect(g, -0.9, 3.0, 1.8, 0.12); for (const s of [-1, 1]) { D.rect(g, s * 0.8 - 0.2, 2.45, 0.4, 0.55, 0.05); D.poly(g, [[s * 0.8 - 0.26, 3.0], [s * 0.8 + 0.26, 3.0], [s * 0.8, 3.25]]); } D.ell(g, 0, 3.35, 0.1, 0.12); }, { w: 2.2, h: 3.5, name: 'vienna lamp' });
const viennaLampPaint = (P) => {
  const { g } = P; base2(P, AT.iron, 0.1);
  P.draw(() => { for (const s of [-1, 1]) { g.fillStyle = C.pane; g.fillRect(s * 0.8 - 0.14, 2.52, 0.28, 0.42); g.fillStyle = '#fff2c8'; g.fillRect(s * 0.8 - 0.05, 2.62, 0.1, 0.2); } g.strokeStyle = P2.shade(AT.iron, 0.4); g.lineWidth = 0.04; g.beginPath(); g.arc(-0.35, 2.85, 0.14, 0, 5); g.stroke(); g.beginPath(); g.arc(0.35, 2.85, 0.14, 3, 8); g.stroke(); });
  P.glow((gc) => { for (const s of [-1, 1]) gc.fillRect(s * 0.8 - 0.14, 2.52, 0.28, 0.42); });
  P.layer((gg) => { gg.fillStyle = AT.gold; gg.beginPath(); gg.arc(0, 3.35, 0.09, 0, 7); gg.fill(); }, AT.gold);
};
// clipped topiary: a box cone in a white planter
const topiaryPts = () => P2.shape.fromDrawing((g) => { D.poly(g, [[-0.45, 0], [0.45, 0], [0.55, 0.6], [-0.55, 0.6]]); D.poly(g, [[-0.6, 0.55], [0.6, 0.55], [0, 2.6]]); }, { w: 1.4, h: 2.7, name: 'topiary' });
const topiaryPaint = (P) => {
  const { g } = P; P.fill(AT.hedge);
  P.layer((gg) => { gg.fillStyle = '#f4efe4'; D.poly(gg, [[-0.45, 0], [0.45, 0], [0.55, 0.6], [-0.55, 0.6]]); }, '#f4efe4', { rim: 0.6 });
  P.layer((gg) => { for (let k = 0; k < 4; k++) { gg.fillStyle = P2.shade(AT.hedge, k % 2 ? 0.15 : -0.05); gg.beginPath(); gg.moveTo(-0.5 + k * 0.12, 0.7 + k * 0.45); gg.lineTo(0.5 - k * 0.12, 0.7 + k * 0.45); gg.lineTo(0, 1.0 + k * 0.45); gg.closePath(); gg.fill(); } }, AT.hedge);
  P.draw(() => { g.fillStyle = AT.gold; g.fillRect(-0.5, 0.42, 1.0, 0.05); });
};
// a Fiaker: the black carriage with red wheels and a gold trim (no horse: it is waiting)
const fiakerPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -1.1, 0.55, 2.2, 1.0, 0.15); D.poly(g, [[-0.9, 1.5], [0.6, 1.5], [0.6, 2.3], [-0.6, 2.3], [-0.95, 1.9]]); D.ell(g, -0.75, 0.45, 0.45, 0.45); D.ell(g, 0.85, 0.38, 0.38, 0.38); D.rect(g, 1.0, 0.9, 0.9, 0.08); }, { w: 4.0, h: 2.4, name: 'fiaker' });
const fiakerPaint = (P) => {
  const { g } = P; base2(P, AT.carriage, 0.1);
  P.layer((gg) => { gg.fillStyle = AT.wheel; for (const [x, r] of [[-0.75, 0.45], [0.85, 0.38]]) { gg.beginPath(); gg.arc(x, r, r, 0, 7); gg.arc(x, r, r * 0.75, 0, 7, true); gg.fill(); } }, AT.wheel, { rim: 0.6 });
  P.draw(() => { g.strokeStyle = AT.wheel; g.lineWidth = 0.05; for (const [x, r] of [[-0.75, 0.45], [0.85, 0.38]]) for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI; g.beginPath(); g.moveTo(x - Math.cos(a) * r * 0.75, r - Math.sin(a) * r * 0.75); g.lineTo(x + Math.cos(a) * r * 0.75, r + Math.sin(a) * r * 0.75); g.stroke(); } g.fillStyle = AT.gold; g.fillRect(-1.05, 1.35, 2.1, 0.05); g.fillStyle = C.pane; g.fillRect(-0.45, 1.65, 0.6, 0.5); });
  P.glow((gc) => gc.fillRect(-0.45, 1.65, 0.6, 0.5));
};
const VIG_AT = {
  // a parterre: raked gravel, clipped box scrolls printed in it, topiary cones at the corners
  parterre(x, z) {
    printOn(({ g, X, Z }) => {
      g.fillStyle = AT.gravel; g.beginPath(); g.roundRect(X(x - 3.6), Z(z - 2.3), 7.2 * PPU, 4.6 * PPU, 0.4 * PPU); g.fill();
      g.strokeStyle = AT.hedge; g.lineWidth = 0.35 * PPU; g.lineCap = 'round';
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(X(x + s * 1.7), Z(z), 1.2 * PPU, 1.5 * PPU, 0, 0, 7); g.stroke(); g.beginPath(); g.arc(X(x + s * 1.7), Z(z), 0.35 * PPU, 0, 7); g.stroke(); }
      g.fillStyle = '#d8697a'; for (const s of [-1, 1]) for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; g.beginPath(); g.arc(X(x + s * 1.7 + Math.cos(a) * 0.8), Z(z + Math.sin(a) * 1.0), 0.16 * PPU, 0, 7); g.fill(); }
    });
    for (const [dx, dz] of [[-3.1, -1.8], [3.1, -1.8], [-3.1, 1.8], [3.1, 1.8]]) put(topiaryPts(), topiaryPaint, { x: x + dx, z: z + dz, scale: 0.9, solid: 0.4 });
    mark(x, z, 4);
  },
};

// ---- USA (the radio shack): a streamline roadside station (white stucco, red and teal bands, a rounded window strip,
// glass blocks), a neon ON AIR billboard on the roof, a motel pole sign, saguaros, a gas pump. references/countries/usa
const US = { stucco: '#f2ece0', red: '#d8443c', teal: '#3fa7a4', tealD: '#2c7d7a', chrome: '#c9ced3', sand: '#ead2a2', sandD: '#d8b67e', cactus: '#5f8f4a', cactusL: '#82b062', road: '#4a4644', yellow: '#f2c14a', neonR: '#ff5a6e', neonB: '#5fd0ff', board: '#23383a' };
const usFrontPaint = (P) => {
  const { box, g } = P, w = box.w, h = box.h;
  base2(P, US.stucco, 0.04);
  P.layer((gg) => { gg.fillStyle = US.red; gg.fillRect(box.x0 - 1, box.y1 - h * 0.2, w + 2, h * 0.13); }, US.red, { lip: 0.7 });
  P.layer((gg) => { gg.fillStyle = US.teal; gg.fillRect(box.x0 - 1, box.y1 - h * 0.27, w + 2, 0.12); gg.fillRect(box.x0 - 1, box.y0 + h * 0.08, w + 2, 0.12); }, US.teal, { lip: 0.6 });
  P.draw(() => { g.fillStyle = US.chrome; g.fillRect(box.x0, box.y1 - h * 0.07, w, 0.06); });
  const wx = -w * 0.1, ww = w * 0.42, wy = box.y0 + h * 0.3, wh = h * 0.3;   // the rounded window strip with blinds
  P.layer((gg) => { gg.fillStyle = US.chrome; D.rect(gg, wx - ww / 2 - 0.1, wy - 0.1, ww + 0.2, wh + 0.2, wh / 2 + 0.1); }, US.chrome, { lip: 0.7 });
  P.draw(() => { g.fillStyle = C.pane; D.rect(g, wx - ww / 2, wy, ww, wh, wh / 2); g.fillStyle = P2.rgba('#c98a3a', 0.5); for (let y = wy + 0.12; y < wy + wh; y += 0.14) g.fillRect(wx - ww / 2 + 0.2, y, ww - 0.4, 0.04); });
  P.glow((gc) => D.rect(gc, wx - ww / 2, wy, ww, wh, wh / 2));
  const gx = w * 0.3, gs = 0.26;   // glass blocks
  P.draw(() => { for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) { g.fillStyle = (i + j) % 2 ? '#ffd27a' : '#ffc45a'; g.fillRect(gx - 0.4 + i * gs, wy - 0.25 + j * gs, gs - 0.04, gs - 0.04); } });
  P.glow((gc) => gc.fillRect(gx - 0.4, wy - 0.25, 3 * gs, 5 * gs));
  const dx = -w * 0.36;   // the door with a porthole
  P.layer((gg) => { gg.fillStyle = US.red; D.rect(gg, dx - 0.45, box.y0 + h * 0.08, 0.9, h * 0.5, 0.06); }, US.red, { rim: 0.6 });
  P.draw(() => { g.fillStyle = C.pane; g.beginPath(); g.arc(dx, box.y0 + h * 0.44, 0.2, 0, 7); g.fill(); g.fillStyle = US.chrome; g.fillRect(dx + 0.22, box.y0 + h * 0.28, 0.12, 0.05); });
  P.glow((gc) => { gc.beginPath(); gc.arc(dx, box.y0 + h * 0.44, 0.2, 0, 7); gc.fill(); });
  P.innerShade('#3a2a24', { alpha: 0.2, blurPx: 10 });
};
const usGablePaint = (P) => { const { box } = P; base2(P, US.stucco, 0.04); P.layer((gg) => { gg.fillStyle = US.teal; gg.fillRect(box.x0 - 1, box.y0 + box.h * 0.08, box.w + 2, 0.12); }, US.teal); P.innerShade('#3a2a24', { alpha: 0.22, blurPx: 10 }); };
const usRoofPaint = (P) => { base2(P, '#8d8780', 0.06); P.marks('dot', { color: '#5c5650', alpha: 0.45, size: 0.05, density: 0.5 }); P.innerShade('#2a2420', { alpha: 0.3, blurPx: 10 }); };
// the rooftop billboard: a dark board with a neon border, ON AIR in red neon, a little antenna
const billboardPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -2.2, 0.5, 4.4, 1.8, 0.4); D.rect(g, -1.5, 0, 0.14, 0.6); D.rect(g, 1.36, 0, 0.14, 0.6); D.rect(g, 1.6, 2.2, 0.06, 1.1); D.ell(g, 1.63, 3.35, 0.1, 0.1); }, { w: 4.8, h: 3.5, name: 'billboard' });
const billboardPaint = (P) => {
  const { g } = P; base2(P, US.board, 0.1);
  P.draw(() => { g.strokeStyle = US.neonB; g.lineWidth = 0.07; D.rect(g, -2.0, 0.68, 4.0, 1.44, 0.3); g.stroke(); });
  P.glow((gc) => { gc.strokeStyle = gc.fillStyle; gc.lineWidth = 0.1; gc.beginPath(); gc.roundRect(-2.0, 0.68, 4.0, 1.44, 0.3); gc.stroke(); });
  neonText(P, 'On Air', 0, 1.4, 1.0, US.neonR);
  P.layer((gg) => { gg.fillStyle = US.neonR; gg.beginPath(); gg.arc(1.63, 3.35, 0.1, 0, 7); gg.fill(); }, US.neonR);
};
// the motel pole sign: a tall red board reading RADIO, a teal script panel, a yellow arrow with bulbs
const poleSignPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.12, 0, 0.24, 3.0); D.rect(g, 0.0, 2.6, 0.9, 3.6, 0.1); D.rect(g, -1.9, 3.4, 2.1, 1.2, 0.5); D.poly(g, [[-1.4, 2.4], [0.0, 2.4], [0.0, 3.05], [-1.4, 3.05], [-1.75, 2.72]]); }, { w: 4.2, h: 6.4, name: 'pole sign' });
const poleSignPaint = (P) => {
  const { g } = P; base2(P, US.yellow, 0.1);
  P.layer((gg) => { gg.fillStyle = US.red; D.rect(gg, 0.0, 2.6, 0.9, 3.6, 0.1); }, US.red, { rim: 0.6 });
  P.layer((gg) => { gg.fillStyle = US.tealD; D.rect(gg, -1.9, 3.4, 2.1, 1.2, 0.5); }, US.tealD, { rim: 0.6 });
  'RADIO'.split('').forEach((ch, i) => neonText(P, ch, 0.45, 5.75 - i * 0.66, 0.62, '#fff4e0', `800 {S}px 'Patrick Hand', Georgia, sans-serif`));
  neonText(P, 'podcast', -0.85, 4.0, 0.6, US.neonB);
  neonText(P, 'ON AIR', -0.75, 2.72, 0.36, '#5a2a10', `800 {S}px 'Patrick Hand', Georgia, sans-serif`);
  P.draw(() => { g.fillStyle = '#fff1b8'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(-1.3 + k * 0.24, 2.48, 0.05, 0, 7); g.fill(); g.beginPath(); g.arc(-1.3 + k * 0.24, 2.97, 0.05, 0, 7); g.fill(); } });
  P.glow((gc) => { for (let k = 0; k < 6; k++) { gc.beginPath(); gc.arc(-1.3 + k * 0.24, 2.48, 0.05, 0, 7); gc.fill(); gc.beginPath(); gc.arc(-1.3 + k * 0.24, 2.97, 0.05, 0, 7); gc.fill(); } });
};
// a saguaro: a ribbed trunk with two arms (crossed)
const saguaroPts = (h) => P2.shape.fromDrawing((g) => { D.rect(g, -0.32, 0, 0.64, h, 0.32); D.rect(g, -1.1, h * 0.42, 0.5, h * 0.36, 0.25); D.rect(g, -1.1, h * 0.38, 0.95, 0.42, 0.2); D.rect(g, 0.62, h * 0.52, 0.46, h * 0.28, 0.23); D.rect(g, 0.15, h * 0.5, 0.95, 0.4, 0.2); }, { w: 2.6, h: h + 0.1, name: 'saguaro' });
const saguaroPaint = (P) => { const { box, g } = P; base2(P, US.cactus, 0.12); P.draw(() => { g.fillStyle = P2.rgba(US.cactusL, 0.8); for (let x = box.x0; x < box.x1; x += 0.2) g.fillRect(x, box.y0, 0.05, box.h); }); P.marks('dot', { color: '#f4ecd0', alpha: 0.6, size: 0.03, density: 0.5 }); P.layer((gg) => { gg.fillStyle = '#f08aa8'; gg.beginPath(); gg.arc(0, box.y1 - 0.15, 0.14, 0, 7); gg.fill(); }, '#f08aa8'); P.innerShade('#1e3418', { alpha: 0.3, blurPx: 6 }); };
const saguaro = (x, z, s = 1) => { const h = between(4.2, 5.2) * s; return popup(saguaroPts(h), saguaroPaint, { x, z, cross: true, sway: 0.1, solid: 0.5 }); };
// a retro gas pump: red body, a white face with a dial, a round globe on top, a hose
const pumpPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.5, 0, 1.0, 2.0, 0.12); D.ell(g, 0, 2.3, 0.36, 0.36); D.rect(g, 0.45, 0.6, 0.35, 0.12); D.rect(g, 0.7, 0.4, 0.12, 0.3); }, { w: 1.8, h: 2.7, name: 'gas pump' });
const pumpPaint = (P) => { const { g } = P; base2(P, US.red, 0.1); P.layer((gg) => { gg.fillStyle = '#f6f0e2'; D.rect(gg, -0.36, 1.0, 0.72, 0.75, 0.08); gg.beginPath(); gg.arc(0, 2.3, 0.3, 0, 7); gg.fill(); }, '#f6f0e2', { rim: 0.6 }); P.draw(() => { g.strokeStyle = US.road; g.lineWidth = 0.04; g.beginPath(); g.arc(0, 1.38, 0.24, 3.4, 6.0); g.stroke(); g.fillStyle = US.red; g.font = `800 0.22px sans-serif`; }); text(P, 'GAS', 0, 2.3, 0.3, US.red); P.glow((gc) => { gc.beginPath(); gc.arc(0, 2.3, 0.3, 0, 7); gc.fill(); }); P.innerShade('#3a1010', { alpha: 0.3, blurPx: 5 }); };
const desertRock = (x, z, s = 1) => put(...variant('rock').slice(0, 2), { x, z, scale: s });

// ---- France (the yap board): a Morris column covered in posters is the board; a café with a striped awning and a
// crown of flowers, a bistro table, a Guimard metro entrance, plane trees. references/countries/france
const FR = { green: '#2f5a46', greenL: '#4f7d64', cream: '#efe6d2', stone: '#e8dfca', red: '#c9423a', awnG: '#5e8a5a', awnR: '#b8424a', gold: '#d4a84a', plane: '#7e9a58', bark: '#cfc6a8', pink: '#e98aa6', paving: '#d9d2c2' };
const morrisPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.95, 0, 1.9, 0.5, 0.05); D.rect(g, -0.75, 0.45, 1.5, 4.2); D.rect(g, -0.92, 4.6, 1.84, 0.42, 0.05); D.ell(g, 0, 5.0, 0.82, 0.75); D.rect(g, -0.08, 5.6, 0.16, 0.5); D.ell(g, 0, 6.15, 0.14, 0.14); }, { w: 2.2, h: 6.4, name: 'morris column' });
const morrisPaint = (P) => {
  const { g } = P; base2(P, FR.green, 0.1);
  P.layer((gg) => { gg.fillStyle = FR.greenL; for (let k = 0; k < 4; k++) { gg.beginPath(); gg.ellipse(0, 5.05 + k * 0.14, 0.78 - k * 0.17, 0.12, 0, Math.PI, 0); gg.fill(); } }, FR.greenL);   // the dome's scales
  const posters = [['yap!', '#f2c14a'], ['hello', '#e98aa6'], ['notes', '#9fc6e0'], ['jazz', '#c9423a'], ['café', '#efe6d2'], ['post', '#b9a3dc'], ['ciao', '#a8c88a'], ['lol', '#f4a65a']];
  let i = 0;
  for (let y = 0.6; y < 4.4; y += 1.0) for (const [x, wq] of [[-0.72, 0.78], [0.08, 0.64]]) {
    const [word, col] = posters[i++ % posters.length], hq = 0.85 + ((i * 37) % 10) / 60;
    P.layer((gg) => { gg.fillStyle = col; gg.fillRect(x, y, wq, hq); }, col, { lip: 0.6 });
    text(P, word, x + wq / 2, y + hq * 0.55, 0.26, col === '#c9423a' ? '#fff4e0' : '#3b2a24');
  }
  P.layer((gg) => { gg.fillStyle = FR.green; gg.fillRect(-0.92, 4.6, 1.84, 0.42); }, FR.green, { lip: 0.8 });
  text(P, 'YAP BOARD', 0, 4.81, 0.22, FR.gold);
  P.draw((gg) => { const gr = gg.createLinearGradient(-0.95, 0, 0.95, 0); gr.addColorStop(0, 'rgba(10,20,14,0.45)'); gr.addColorStop(0.3, 'rgba(10,20,14,0)'); gr.addColorStop(0.62, 'rgba(255,255,240,0.12)'); gr.addColorStop(1, 'rgba(10,20,14,0.5)'); gg.fillStyle = gr; gg.fillRect(-1.0, 0, 2.0, 6.3); });   // round: dark at both edges, a soft highlight
  P.layer((gg) => { gg.fillStyle = FR.gold; gg.beginPath(); gg.arc(0, 6.15, 0.12, 0, 7); gg.fill(); }, FR.gold);
  P.innerShade('#0e1e16', { alpha: 0.3, blurPx: 6 });
};
// a café front: cream stone, a dark green shopfront, a striped awning, a crown of flowers on top
const cafePts = () => P2.shape.fromDrawing((g) => { D.rect(g, -2.2, 0, 4.4, 4.0); D.poly(g, [[-2.5, 2.5], [2.5, 2.5], [2.3, 3.15], [-2.3, 3.15]]); for (let k = 0; k < 9; k++) D.ell(g, -2.0 + k * 0.5, 4.0 + (k % 2) * 0.15, 0.34, 0.3); }, { w: 5.2, h: 4.6, name: 'café' });
const cafePaint = (P) => {
  const { g } = P; base2(P, FR.stone, 0.05);
  P.layer((gg) => { gg.fillStyle = FR.green; gg.fillRect(-2.2, 0, 4.4, 2.5); }, FR.green, { lip: 0.6 });
  P.draw(() => { g.fillStyle = C.pane; for (const x of [-1.85, 0.75]) g.fillRect(x, 0.35, 1.1, 1.55); g.fillStyle = FR.green; for (const x of [-1.3, 1.3]) g.fillRect(x - 0.03, 0.35, 0.06, 1.55); g.fillStyle = '#6a4a3a'; g.fillRect(-0.4, 0, 0.8, 1.9); g.fillStyle = C.pane; g.fillRect(-0.3, 1.0, 0.6, 0.7); });
  P.glow((gc) => { for (const x of [-1.85, 0.75]) gc.fillRect(x, 0.35, 1.1, 1.55); gc.fillRect(-0.3, 1.0, 0.6, 0.7); });
  P.layer((gg) => { for (let k = 0; k < 10; k++) { gg.fillStyle = k % 2 ? FR.awnR : FR.awnG; gg.beginPath(); gg.moveTo(-2.5 + k * 0.5, 2.5); gg.lineTo(-2.0 + k * 0.5, 2.5); gg.lineTo(-2.04 + k * 0.46, 3.15); gg.lineTo(-2.3 + k * 0.46, 3.15); gg.closePath(); gg.fill(); } }, FR.awnR, { lip: 0.7 });
  P.layer((gg) => { gg.fillStyle = FR.green; gg.fillRect(-1.0, 3.25, 2.0, 0.5); }, FR.green, { rim: 0.7 });
  text(P, 'café', 0, 3.5, 0.42, FR.gold);
  P.draw(() => { for (const x of [-1.6, 1.6]) { g.fillStyle = '#f8f4ea'; g.fillRect(x - 0.35, 3.3, 0.7, 0.55); g.fillStyle = '#2a2a2a'; g.fillRect(x - 0.35, 3.55, 0.7, 0.04); } });
  P.layer((gg) => { for (let k = 0; k < 16; k++) { gg.fillStyle = [FR.pink, FR.red, '#f4c6d4', '#8fae5a'][k % 4]; gg.beginPath(); gg.arc(-2.0 + (k % 9) * 0.5 + (k > 8 ? 0.25 : 0), 4.0 + (k % 2) * 0.15 + (k > 8 ? 0.15 : 0), 0.2, 0, 7); gg.fill(); } }, FR.pink);
  P.innerShade('#2a2420', { alpha: 0.22, blurPx: 8 });
};
// a bistro set: a round marble table and two rattan chairs
const bistroPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -1.45, 0, 2.9, 0.07); D.rect(g, -0.45, 0.85, 0.9, 0.1); D.rect(g, -0.05, 0, 0.1, 0.9); D.rect(g, -0.3, 0, 0.6, 0.06); for (const s of [-1, 1]) { D.rect(g, s * 1.05 - 0.3, 0.55, 0.6, 0.1); D.rect(g, s * 1.05 + s * 0.22 - 0.04, 0.55, 0.08, 0.85); D.rect(g, s * 1.05 - 0.26, 0, 0.06, 0.6); D.rect(g, s * 1.05 + 0.2, 0, 0.06, 0.6); D.rect(g, s * 1.05 + s * 0.22 - 0.25, 1.1, 0.5, 0.3, 0.1); } }, { w: 3.5, h: 1.5, name: 'bistro' });
const bistroPaint = (P) => { const { g } = P; base2(P, '#c9a46a', 0.1); P.draw(() => { g.fillStyle = '#f4f2ec'; g.fillRect(-0.45, 0.85, 0.9, 0.1); g.fillStyle = FR.awnG; for (const s of [-1, 1]) g.fillRect(s * 1.05 + s * 0.22 - 0.22, 1.15, 0.44, 0.2); }); P.marks('hatch', { color: '#8a6a3a', alpha: 0.4, size: 0.04 }); };
// a Guimard metro entrance: two green stems curling over, red globe lamps, the METRO plate between
const metroPts = () => P2.shape.fromDrawing((g) => { for (const s of [-1, 1]) { D.rect(g, s * 1.6 - 0.1, 0, 0.2, 3.3); D.ell(g, s * 1.45, 3.55, 0.26, 0.32); } D.rect(g, -1.6, 2.55, 3.2, 0.16); D.rect(g, -0.85, 2.65, 1.7, 0.55, 0.25); D.rect(g, -1.6, 0, 3.2, 0.7); }, { w: 3.8, h: 4.0, name: 'metro' });
const metroPaint = (P) => {
  const { g } = P; base2(P, FR.greenL, 0.1);
  P.draw(() => { g.strokeStyle = FR.green; g.lineWidth = 0.05; for (let x = -1.45; x < 1.5; x += 0.3) { g.beginPath(); g.moveTo(x, 0.05); g.quadraticCurveTo(x + 0.15, 0.4, x, 0.65); g.stroke(); } });
  P.layer((gg) => { gg.fillStyle = '#efe3a8'; D.rect(gg, -0.78, 2.7, 1.56, 0.45, 0.2); }, '#efe3a8', { rim: 0.6 });
  text(P, 'MÉTRO', 0, 2.93, 0.3, FR.green);
  P.layer((gg) => { gg.fillStyle = FR.red; for (const s of [-1, 1]) { gg.beginPath(); gg.ellipse(s * 1.45, 3.55, 0.24, 0.3, 0, 0, 7); gg.fill(); } }, FR.red, { rim: 0.6 });
  P.glow((gc) => { for (const s of [-1, 1]) { gc.beginPath(); gc.ellipse(s * 1.45, 3.6, 0.12, 0.16, 0, 0, 7); gc.fill(); } });
};

// ---- Morocco (the picks stall): a souk stall under a striped canopy, brass lanterns, rugs and pottery; a Majorelle-blue
// wall with a yellow grille, palms, zellige tiles. references/countries/morocco
const MA = { terra: '#c96f4a', terraL: '#e09a72', blue: '#2e4fb2', yellow: '#f2c230', teal: '#2f8f86', brass: '#c9993f', rug1: '#b8433a', rug2: '#e0a73a', rug3: '#3c6f8a', palm: '#5f8f3e', trunk: '#9a7148', zel1: '#2f8f86', zel2: '#f4ead2', zel3: '#c9423a' };
const soukPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -2.5, 0, 5.0, 3.6); for (let k = 0; k < 6; k++) D.rect(g, -2.5 + k * 0.92, 3.5, 0.55, 0.45); D.poly(g, [[-2.9, 2.75], [2.9, 2.75], [2.6, 3.35], [-2.6, 3.35]]); }, { w: 6.0, h: 4.1, name: 'souk stall' });
const soukPaint = (P) => {
  const { g } = P; base2(P, MA.terra, 0.08);
  P.layer((gg) => { gg.fillStyle = '#4a2a1e'; gg.beginPath(); gg.moveTo(-1.2, 0); gg.lineTo(-1.2, 1.5); gg.arc(0, 1.6, 1.25, Math.PI * 1.03, -Math.PI * 0.03); gg.lineTo(1.2, 0); gg.closePath(); gg.fill(); }, '#4a2a1e', { rim: 0.7 });   // the horseshoe arch
  P.draw(() => { g.fillStyle = C.pane; g.globalAlpha = 0.35; g.beginPath(); g.arc(0, 1.5, 0.9, Math.PI, 0); g.fill(); g.globalAlpha = 1; for (const [x, y, c] of [[-0.7, 0.3, MA.yellow], [-0.25, 0.25, MA.teal], [0.25, 0.3, MA.rug1], [0.7, 0.25, MA.yellow], [-0.45, 0.75, MA.terraL], [0.45, 0.75, MA.teal]]) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y + 0.15, 0.2, 0.2, 0, 0, 7); g.fill(); g.fillRect(x - 0.1, y + 0.25, 0.2, 0.18); } });
  for (const [x, c1, c2] of [[-2.05, MA.rug1, MA.rug2], [2.05, MA.rug3, MA.rug2]]) {   // rugs hung either side
    P.layer((gg) => { gg.fillStyle = c1; gg.fillRect(x - 0.38, 0.4, 0.76, 2.1); }, c1, { lip: 0.6 });
    P.draw(() => { g.fillStyle = c2; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x, 0.6 + k * 0.5); g.lineTo(x + 0.25, 0.8 + k * 0.5); g.lineTo(x, 1.0 + k * 0.5); g.lineTo(x - 0.25, 0.8 + k * 0.5); g.closePath(); g.fill(); } g.fillStyle = '#f4ead2'; g.fillRect(x - 0.38, 0.4, 0.76, 0.06); g.fillRect(x - 0.38, 2.44, 0.76, 0.06); });
  }
  P.layer((gg) => { for (let k = 0; k < 12; k++) { gg.fillStyle = k % 2 ? '#f4ead2' : MA.rug1; gg.beginPath(); gg.moveTo(-2.9 + k * 0.483, 2.75); gg.lineTo(-2.9 + (k + 1) * 0.483, 2.75); gg.lineTo(-2.6 + (k + 1) * 0.433, 3.35); gg.lineTo(-2.6 + k * 0.433, 3.35); gg.closePath(); gg.fill(); } }, MA.rug1, { lip: 0.7 });
  P.layer((gg) => { gg.fillStyle = '#6a4a30'; D.rect(gg, -0.75, 3.38, 1.5, 0.42, 0.06); }, '#6a4a30', { rim: 0.6 });
  text(P, 'picks', 0, 3.59, 0.34, MA.yellow);
  P.layer((gg) => { gg.fillStyle = MA.brass; for (const x of [-1.15, 1.15]) { gg.fillRect(x - 0.02, 2.2, 0.04, 0.55); gg.beginPath(); gg.moveTo(x - 0.2, 2.2); gg.lineTo(x + 0.2, 2.2); gg.lineTo(x + 0.14, 1.75); gg.lineTo(x, 1.6); gg.lineTo(x - 0.14, 1.75); gg.closePath(); gg.fill(); } }, MA.brass, { rim: 0.6 });
  P.draw(() => { g.fillStyle = '#ffd87a'; for (const x of [-1.15, 1.15]) for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x - 0.08 + k * 0.08, 1.95, 0.03, 0, 7); g.fill(); } });
  P.glow((gc) => { for (const x of [-1.15, 1.15]) { gc.beginPath(); gc.arc(x, 1.95, 0.12, 0, 7); gc.fill(); } });
  P.innerShade('#3a1a10', { alpha: 0.25, blurPx: 8 });
};
// the Majorelle wall: cobalt-blue plaster, a yellow window with a carved grille, a terracotta cornice
const majorellePts = () => P2.shape.fromDrawing((g) => { D.rect(g, -2.2, 0, 4.4, 3.2); for (let k = 0; k < 5; k++) D.rect(g, -2.2 + k * 1.0, 3.1, 0.6, 0.35); }, { w: 5.0, h: 3.5, name: 'majorelle wall' });
const majorellePaint = (P) => {
  const { g } = P; base2(P, MA.blue, 0.08);
  P.layer((gg) => { gg.fillStyle = MA.yellow; gg.fillRect(-0.85, 1.2, 1.7, 1.5); }, MA.yellow, { lip: 0.7 });
  P.draw(() => { g.fillStyle = '#7a5a20'; g.fillRect(-0.65, 1.35, 1.3, 1.2); g.strokeStyle = MA.yellow; g.lineWidth = 0.06; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const cx = -0.43 + i * 0.43, cy = 1.55 + j * 0.4; g.beginPath(); g.moveTo(cx, cy - 0.17); g.lineTo(cx + 0.17, cy); g.lineTo(cx, cy + 0.17); g.lineTo(cx - 0.17, cy); g.closePath(); g.stroke(); } });
  P.layer((gg) => { gg.fillStyle = MA.terra; gg.fillRect(-2.3, 2.95, 4.6, 0.2); for (let k = 0; k < 5; k++) gg.fillRect(-2.2 + k * 1.0, 3.1, 0.6, 0.35); }, MA.terra, { lip: 0.7 });
  P.layer((gg) => { gg.fillStyle = MA.zel1; gg.fillRect(-2.3, -0.1, 4.6, 0.5); }, MA.zel1);
  P.draw(() => { for (let k = 0; k < 14; k++) { g.fillStyle = k % 2 ? MA.zel2 : MA.zel3; g.fillRect(-2.2 + k * 0.32, 0.08, 0.16, 0.16); } });
  P.innerShade('#0a1238', { alpha: 0.3, blurPx: 8 });
};
// a glazed pot with an agave in it (yellow or orange)
const agavePotPts = () => P2.shape.fromDrawing((g) => { D.ell(g, 0, 0.55, 0.45, 0.55); D.rect(g, -0.3, 0.9, 0.6, 0.25); for (let k = 0; k < 7; k++) { const a = -1.2 + k * 0.4; D.poly(g, [[-0.08, 1.1], [0.08, 1.1], [Math.sin(a) * 1.0, 1.1 + Math.cos(a) * 1.1]]); } }, { w: 2.2, h: 2.3, name: 'agave pot' });
const agavePotPaint = (col) => (P) => { P.fill('#6f9a6a'); P.layer((g) => { g.fillStyle = col; g.beginPath(); g.ellipse(0, 0.55, 0.45, 0.55, 0, 0, 7); g.fill(); g.fillRect(-0.3, 0.9, 0.6, 0.25); }, col, { rim: 0.7 }); P.marks('hatch', { color: '#9cc29a', alpha: 0.4, size: 0.04, region: { x0: -1, x1: 1, y0: 1.15, y1: 2.2 } }); };
// a date palm: a ringed trunk, a crown of arching fronds (crossed)
const palmPts = (h) => P2.shape.fromDrawing((g) => { D.poly(g, [[-0.22, 0], [0.22, 0], [0.12, h * 0.8], [-0.12, h * 0.8]]); D.ell(g, 0, h * 0.82, 0.7, 0.4); for (let k = 0; k < 8; k++) { const a = -1.5 + k * (3.0 / 7); D.poly(g, [[0, h * 0.8], [Math.sin(a) * h * 0.38, h * 0.8 + Math.cos(a) * h * 0.18], [Math.sin(a) * h * 0.42, h * 0.8 + Math.cos(a) * h * 0.1 - 0.3], [Math.sin(a) * 0.3, h * 0.82]]); } }, { w: h * 0.95, h: h * 1.05, name: 'palm' });
const palmPaint = (P) => { const { box, g } = P; base2(P, MA.palm, 0.12); P.layer((gg) => { gg.fillStyle = MA.trunk; gg.beginPath(); gg.moveTo(-0.22, 0); gg.lineTo(0.22, 0); gg.lineTo(0.12, box.h * 0.75); gg.lineTo(-0.12, box.h * 0.75); gg.closePath(); gg.fill(); }, MA.trunk); P.draw(() => { g.fillStyle = P2.shade(MA.trunk, -0.3); for (let y = 0.2; y < box.h * 0.74; y += 0.28) g.fillRect(-0.2, y, 0.4, 0.05); }); P.marks('hatch', { color: '#a6c97a', alpha: 0.45, size: 0.05, angle: 0.6, region: { ...box, y0: box.h * 0.7 } }); P.innerShade('#1e2e12', { alpha: 0.3, blurPx: 6 }); };
const palm = (x, z, s = 1) => { const h = between(7, 8.5) * s; return popup(palmPts(h), palmPaint, { x, z, cross: true, sway: 0.6, solid: 0.5 }); };
// zellige: eight-point stars in teal, cream and red, printed on the court
function zellige(g, X, Z, x, z, rx, rz) {
  const s = 0.7;
  for (let i = -Math.ceil(rx / s); i <= Math.ceil(rx / s); i++) for (let j = -Math.ceil(rz / s); j <= Math.ceil(rz / s); j++) {
    const cx = x + i * s, cz = z + j * s; if ((i * s / rx) ** 2 + (j * s / rz) ** 2 > 1) continue;
    g.fillStyle = MA.zel2; g.fillRect(X(cx - s / 2), Z(cz - s / 2), s * PPU, s * PPU);
    g.fillStyle = (i + j) % 2 ? MA.zel1 : MA.zel3;
    for (const rot of [0, Math.PI / 4]) { g.save(); g.translate(X(cx), Z(cz)); g.rotate(rot); g.fillRect(-s * 0.22 * PPU, -s * 0.22 * PPU, s * 0.44 * PPU, s * 0.44 * PPU); g.restore(); }
  }
}

// ---- UK (the ask-me box): a red pillar box is the box; a telephone box, a double-decker bus, a Cotswold cottage with
// roses, foxgloves and lavender, a Victorian lamp. references/countries/uk
const UK = { red: '#c8302c', redD: '#8f1f1c', black: '#262426', gold: '#d4a84a', stone: '#dcc289', stoneD: '#bda16a', green: '#2f4d38', rose: '#e48aa0', lav: '#9a86c8', fox: '#c97bb0', gravel: '#e8d8b2', cream: '#f4ead2' };
const pillarPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.75, 0, 1.5, 0.35, 0.05); D.rect(g, -0.6, 0.3, 1.2, 3.0); D.rect(g, -0.75, 3.25, 1.5, 0.22, 0.05); D.ell(g, 0, 3.47, 0.7, 0.45); D.ell(g, 1.6, 4.35, 0.9, 0.55); D.poly(g, [[0.9, 4.05], [1.35, 3.95], [0.45, 3.55]]); }, { w: 5.0, h: 5.0, name: 'pillar box' });
const pillarPaint = (P) => {
  const { g } = P; base2(P, UK.red, 0.1);
  P.layer((gg) => { gg.fillStyle = UK.black; gg.fillRect(-0.75, 0, 1.5, 0.35); }, UK.black, { lip: 0.6 });
  P.layer((gg) => { gg.fillStyle = UK.black; gg.fillRect(-0.4, 2.55, 0.8, 0.12); }, UK.black);   // the slot
  P.layer((gg) => { gg.fillStyle = UK.cream; D.rect(gg, -0.38, 1.6, 0.76, 0.7, 0.05); }, UK.cream, { rim: 0.6 });
  text(P, 'ask', 0, 2.08, 0.26, UK.redD); text(P, 'me', 0, 1.8, 0.26, UK.redD);
  P.layer((gg) => { gg.fillStyle = UK.gold; gg.beginPath(); gg.moveTo(-0.22, 2.85); gg.lineTo(-0.22, 3.08); gg.lineTo(-0.11, 2.96); gg.lineTo(0, 3.12); gg.lineTo(0.11, 2.96); gg.lineTo(0.22, 3.08); gg.lineTo(0.22, 2.85); gg.closePath(); gg.fill(); }, UK.gold);   // the crown
  P.layer((gg) => { gg.fillStyle = '#fff6e8'; gg.beginPath(); gg.ellipse(1.6, 4.35, 0.9, 0.55, 0, 0, 7); gg.fill(); D.poly(gg, [[0.9, 4.05], [1.35, 3.95], [0.45, 3.55]]); }, '#fff6e8', { rim: 0.7 });   // the speech bubble
  text(P, 'ask me!', 1.6, 4.35, 0.34, UK.redD);
  P.innerShade('#3a0808', { alpha: 0.3, blurPx: 6 });
};
const phoneBoxPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.75, 0, 1.5, 3.4); D.ell(g, 0, 3.4, 0.75, 0.22); D.rect(g, -0.1, 3.5, 0.2, 0.15); }, { w: 1.7, h: 3.8, name: 'phone box' });
const phoneBoxPaint = (P) => {
  const { g } = P; base2(P, UK.red, 0.1);
  P.layer((gg) => { gg.fillStyle = UK.cream; gg.fillRect(-0.55, 2.95, 1.1, 0.25); }, UK.cream, { rim: 0.6 });
  text(P, 'TELEPHONE', 0, 3.07, 0.17, UK.black);
  P.draw(() => { g.fillStyle = C.pane; g.fillRect(-0.55, 0.6, 1.1, 2.15); g.fillStyle = UK.red; for (let k = 1; k < 8; k++) g.fillRect(-0.55, 0.6 + k * 0.27, 1.1, 0.05); for (const x of [-0.2, 0.15]) g.fillRect(x, 0.6, 0.05, 2.15); });
  P.glow((gc) => gc.fillRect(-0.55, 0.6, 1.1, 2.15));
  P.innerShade('#3a0808', { alpha: 0.3, blurPx: 6 });
};
const busPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -3.0, 0.35, 6.0, 3.3, 0.3); D.ell(g, -2.0, 0.43, 0.42, 0.42); D.ell(g, 1.9, 0.43, 0.42, 0.42); }, { w: 6.4, h: 3.8, name: 'bus' });
const busPaint = (P) => {
  const { g } = P; base2(P, UK.red, 0.08);
  P.layer((gg) => { gg.fillStyle = UK.cream; gg.fillRect(-3.0, 1.95, 6.0, 0.14); }, UK.cream);
  P.draw(() => { for (const y of [1.0, 2.35]) for (let k = 0; k < 6; k++) { g.fillStyle = C.pane; g.fillRect(-2.75 + k * 0.92, y, 0.75, 0.75); } g.fillStyle = UK.black; g.fillRect(-2.6, 3.25, 1.6, 0.28); g.fillStyle = UK.red; });
  P.glow((gc) => { for (const y of [1.0, 2.35]) for (let k = 0; k < 6; k++) gc.fillRect(-2.75 + k * 0.92, y, 0.75, 0.75); });
  text(P, '42  BOOK ST', -1.8, 3.39, 0.2, UK.gold);
  P.layer((gg) => { gg.fillStyle = UK.black; for (const x of [-2.0, 1.9]) { gg.beginPath(); gg.arc(x, 0.38, 0.4, 0, 7); gg.fill(); } }, UK.black, { rim: 0.6 });
  P.draw(() => { g.fillStyle = '#9a9a9a'; for (const x of [-2.0, 1.9]) { g.beginPath(); g.arc(x, 0.38, 0.15, 0, 7); g.fill(); } });
  P.innerShade('#3a0808', { alpha: 0.25, blurPx: 8 });
};
const cottagePts = () => P2.shape.fromDrawing((g) => { D.rect(g, -2.4, 0, 4.8, 2.6); D.poly(g, [[-2.7, 2.5], [2.7, 2.5], [1.2, 4.6], [-1.2, 4.6]]); D.rect(g, 1.2, 3.6, 0.5, 1.4); }, { w: 5.6, h: 5.1, name: 'cottage' });
const cottagePaint = (P) => {
  const { g } = P; base2(P, UK.stone, 0.06);
  P.draw(() => { g.fillStyle = P2.rgba(UK.stoneD, 0.6); for (let y = 0.2; y < 2.5; y += 0.3) for (let x = -2.3 + ((y * 10) % 2 ? 0.2 : 0); x < 2.3; x += 0.55) g.fillRect(x, y, 0.45, 0.04); });
  P.layer((gg) => { gg.fillStyle = '#b39a6a'; gg.beginPath(); gg.moveTo(-2.7, 2.5); gg.lineTo(2.7, 2.5); gg.lineTo(1.2, 4.6); gg.lineTo(-1.2, 4.6); gg.closePath(); gg.fill(); gg.fillRect(1.2, 3.6, 0.5, 1.4); }, '#b39a6a', { lip: 0.7 });
  P.draw(() => { g.fillStyle = P2.rgba('#8a7448', 0.6); for (let y = 2.7; y < 4.5; y += 0.25) g.fillRect(-2.6 + (y - 2.5) * 0.7, y, 5.2 - (y - 2.5) * 1.4, 0.04); });
  P.layer((gg) => { gg.fillStyle = UK.green; D.rect(gg, -0.4, 0, 0.8, 1.6, 0.4); }, UK.green, { rim: 0.6 });
  P.draw(() => { for (const x of [-1.5, 1.5]) { g.fillStyle = '#3a3a3a'; g.fillRect(x - 0.45, 1.0, 0.9, 0.9); g.fillStyle = C.pane; g.fillRect(x - 0.38, 1.07, 0.76, 0.76); g.strokeStyle = '#3a3a3a'; g.lineWidth = 0.03; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x - 0.38 + k * 0.19, 1.07); g.lineTo(x - 0.38 + k * 0.19, 1.83); g.stroke(); } } });
  P.glow((gc) => { for (const x of [-1.5, 1.5]) gc.fillRect(x - 0.38, 1.07, 0.76, 0.76); });
  P.layer((gg) => { for (let k = 0; k < 22; k++) { gg.fillStyle = k % 3 ? UK.rose : '#7a9a52'; gg.beginPath(); gg.arc(-0.8 + Math.sin(k) * 0.35 + (k % 2) * 1.6, 0.3 + k * 0.1, 0.14, 0, 7); gg.fill(); } }, UK.rose);   // climbing roses
  P.innerShade('#3a2a10', { alpha: 0.22, blurPx: 8 });
};
// a cottage-garden clump: foxgloves and lavender spikes over a green mound
const cottageFlowersPts = () => P2.shape.fromDrawing((g) => { D.ell(g, 0, 0.47, 1.3, 0.45); for (let k = 0; k < 6; k++) D.rect(g, -1.0 + k * 0.4 - 0.08, 0.3, 0.16, 1.2 + (k % 3) * 0.35, 0.08); }, { w: 2.8, h: 2.4, name: 'cottage flowers' });
const cottageFlowersPaint = (P) => { const { g } = P; base2(P, '#6f8f4c', 0.1); P.draw(() => { for (let k = 0; k < 6; k++) { const x = -1.0 + k * 0.4, top = 0.3 + 1.2 + (k % 3) * 0.35; g.fillStyle = k % 2 ? UK.lav : UK.fox; for (let y = 0.9; y < top; y += 0.16) { g.beginPath(); g.arc(x, y, 0.09, 0, 7); g.fill(); } } g.fillStyle = UK.rose; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(-1.0 + k * 0.42, 0.45 + (k % 2) * 0.12, 0.13, 0, 7); g.fill(); } }); };
const victorianLampPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -0.1, 0, 0.2, 3.4); D.rect(g, -0.3, 0, 0.6, 0.4, 0.05); D.poly(g, [[-0.35, 3.3], [0.35, 3.3], [0.25, 3.95], [-0.25, 3.95]]); D.poly(g, [[-0.42, 3.95], [0.42, 3.95], [0, 4.3]]); D.rect(g, -0.4, 2.85, 0.8, 0.07); }, { w: 1.0, h: 4.4, name: 'victorian lamp' });
const victorianLampPaint = (P) => { const { g } = P; base2(P, UK.black, 0.12); P.draw(() => { g.fillStyle = C.pane; g.beginPath(); g.moveTo(-0.27, 3.36); g.lineTo(0.27, 3.36); g.lineTo(0.2, 3.9); g.lineTo(-0.2, 3.9); g.closePath(); g.fill(); }); P.glow((gc) => { gc.beginPath(); gc.moveTo(-0.27, 3.36); gc.lineTo(0.27, 3.36); gc.lineTo(0.2, 3.9); gc.lineTo(-0.2, 3.9); gc.closePath(); gc.fill(); }); };

// ---- China (the cover, Matcha Hill): Longjing terraces, a red-pillared pavilion with an ink-tile roof, a stone arch
// bridge over a stream, a Taihu rock. references/countries/china-cover
const pavilionPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -2.0, 0, 4.0, 0.45); for (const x of [-1.6, 0, 1.6]) D.rect(g, x - 0.14, 0.4, 0.28, 2.4); D.rect(g, -1.7, 0.9, 3.4, 0.5); D.poly(g, [[-2.9, 2.9], [-2.2, 2.7], [2.2, 2.7], [2.9, 2.9], [2.3, 3.3], [0.25, 4.5], [-0.25, 4.5], [-2.3, 3.3]]); D.ell(g, 0, 4.75, 0.22, 0.3); }, { w: 6.2, h: 5.1, name: 'pavilion' });
const pavilionPaint = (P) => {
  const { g } = P; base2(P, '#9a3a2c', 0.08);
  P.layer((gg) => { gg.fillStyle = CN.stoneL; gg.fillRect(-2.0, 0, 4.0, 0.45); }, CN.stoneL, { lip: 0.6 });
  P.layer((gg) => { gg.fillStyle = CN.red; for (const x of [-1.6, 0, 1.6]) gg.fillRect(x - 0.14, 0.4, 0.28, 2.4); }, CN.red, { lip: 0.6 });
  P.layer((gg) => { gg.fillStyle = CN.woodL; gg.fillRect(-1.7, 0.9, 3.4, 0.12); gg.fillRect(-1.7, 1.3, 3.4, 0.1); for (let x = -1.5; x < 1.6; x += 0.3) gg.fillRect(x, 0.9, 0.05, 0.5); }, CN.woodL);   // the railing
  P.layer((gg) => { gg.fillStyle = CN.gold; gg.fillRect(-1.9, 2.5, 3.8, 0.22); }, CN.gold);   // the painted beam
  P.layer((gg) => { gg.fillStyle = CN.tile; gg.beginPath(); gg.moveTo(-2.9, 2.9); gg.lineTo(-2.2, 2.7); gg.lineTo(2.2, 2.7); gg.lineTo(2.9, 2.9); gg.lineTo(2.3, 3.3); gg.lineTo(0.25, 4.5); gg.lineTo(-0.25, 4.5); gg.lineTo(-2.3, 3.3); gg.closePath(); gg.fill(); }, CN.tile, { lip: 0.8 });
  P.draw(() => { g.fillStyle = P2.shade(CN.tile, -0.25); for (let k = -8; k <= 8; k++) { g.beginPath(); g.moveTo(k * 0.03, 4.4); g.lineTo(k * 0.27, 2.78); g.lineTo(k * 0.27 + 0.07, 2.78); g.closePath(); g.fill(); } g.fillStyle = CN.tileL; for (let x = -2.1; x <= 2.1; x += 0.3) { g.beginPath(); g.arc(x, 2.8, 0.07, 0, 7); g.fill(); } });
  P.layer((gg) => { gg.fillStyle = CN.gold; gg.beginPath(); gg.ellipse(0, 4.75, 0.2, 0.28, 0, 0, 7); gg.fill(); }, CN.gold);
  P.innerShade('#2a1410', { alpha: 0.28, blurPx: 8 });
};
const archBridgePts = () => P2.shape.fromDrawing((g) => { g.beginPath(); g.moveTo(-3.0, 0); g.quadraticCurveTo(0, 2.6, 3.0, 0); g.lineTo(2.4, 0); g.quadraticCurveTo(0, 1.6, -2.4, 0); g.closePath(); g.fill(); g.beginPath(); g.moveTo(-3.0, 0.5); g.quadraticCurveTo(0, 3.3, 3.0, 0.5); g.lineTo(3.0, 0.2); g.quadraticCurveTo(0, 2.9, -3.0, 0.2); g.closePath(); g.fill(); for (let k = -5; k <= 5; k++) { const x = k * 0.5, y = 1.3 * (1 - (x / 3) ** 2); D.rect(g, x - 0.06, y, 0.12, 0.6); } }, { w: 6.4, h: 2.4, name: 'arch bridge' });
const archBridgePaint = (P) => { const { g } = P; base2(P, CN.stoneL, 0.08); P.draw(() => { g.strokeStyle = P2.rgba(P2.shade(CN.stone, -0.3), 0.6); g.lineWidth = 0.04; for (let k = -6; k <= 6; k++) { g.beginPath(); g.moveTo(k * 0.45, 0); g.lineTo(k * 0.45 * 1.05, 0.9 * (1 - (k / 7) ** 2)); g.stroke(); } }); P.innerShade('#3a3a36', { alpha: 0.3, blurPx: 6 }); };
const taihuPts = () => P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: 1.3, rx: 0.8, ry: 1.3, lobes: 7, depth: 0.22 }), rnd);
const taihuHoles = () => [[[-0.25, 1.6], [0.0, 1.95], [0.2, 1.6], [0.0, 1.35]], [[0.1, 0.8], [0.35, 1.05], [0.45, 0.75], [0.25, 0.55]]];
const taihuPaint = (P) => { base2(P, '#b8b5ac', 0.12); P.marks('dot', { color: '#8a877e', alpha: 0.5, size: 0.06, density: 0.5 }); P.innerShade('#3a3a36', { alpha: 0.4, blurPx: 8 }); };

// ---- each country's small pieces: the generic kinds a spread swaps (spread({ swap })) for its own -----------------
const bloomBushPaint = (leaf, blooms, r = 0.32) => (P) => {
  const { box } = P; base2(P, leaf, 0.1);
  P.layer((g) => { for (let k = 0; k < 12; k++) { g.fillStyle = P.r() < 0.5 ? P2.shade(leaf, 0.15) : P2.shade(leaf, -0.1); P2.fillLeaf(g, box.x0 + box.w * (0.1 + P.r() * 0.8), box.y0 + box.h * (0.2 + P.r() * 0.6), box.w * 0.16, P.r() * 6.28, 0.35); } }, leaf);
  P.layer((g) => { for (let k = 0; k < 7; k++) { const x = box.x0 + box.w * (0.14 + (k / 6) * 0.72), y = box.y0 + box.h * (0.5 + P.r() * 0.38); g.fillStyle = pick(blooms); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.arc(x - r * 0.25, y + r * 0.25, r * 0.4, 0, 7); g.fill(); } }, blooms[0], { lip: 0.6 });
  P.innerShade(P2.shade(leaf, -0.6), { alpha: 0.3, blurPx: 6 });
};
const bushPts = () => P2.roughen(mound(3.0, 1.7, 8, 0.22), rnd);
const geraniumPaint = (P) => { const { box } = P; P.fill('#6f8f4c'); P.layer((g) => { g.fillStyle = '#b8603e'; g.beginPath(); g.moveTo(-0.38, 0); g.lineTo(0.38, 0); g.lineTo(0.48, 0.6); g.lineTo(-0.48, 0.6); g.closePath(); g.fill(); }, '#b8603e', { rim: 0.6 }); P.marks('dot', { color: DE.geranium, alpha: 0.9, size: 0.1, density: 0.6, region: { ...box, y0: 0.75 } }); P.innerShade('#2a1608', { alpha: 0.3, blurPx: 5 }); };
const pearPts = () => P2.shape.fromDrawing((g) => { D.ell(g, 0, 0.55, 0.42, 0.55); D.ell(g, -0.5, 1.2, 0.32, 0.42, 0.5); D.ell(g, 0.45, 1.25, 0.3, 0.4, -0.5); D.ell(g, 0.05, 1.65, 0.26, 0.34); }, { w: 1.8, h: 2.1, name: 'prickly pear' });
const pearPaint = (P) => { base2(P, US.cactus, 0.12); P.marks('dot', { color: '#f4ecd0', alpha: 0.7, size: 0.035, density: 0.6 }); P.layer((g) => { g.fillStyle = '#e8506a'; for (const [x, y] of [[-0.6, 1.6], [0.6, 1.62], [0.1, 1.98]]) { g.beginPath(); g.ellipse(x, y, 0.09, 0.12, 0, 0, 7); g.fill(); } }, '#e8506a'); P.innerShade('#1e3418', { alpha: 0.3, blurPx: 5 }); };
const planterPts = () => P2.shape.fromDrawing((g) => { D.rect(g, -1.0, 0, 2.0, 0.7, 0.04); for (let k = 0; k < 6; k++) D.ell(g, -0.85 + k * 0.34, 0.85 + (k % 2) * 0.12, 0.26, 0.3); }, { w: 2.3, h: 1.4, name: 'planter' });
const planterPaint = (P) => { const { box } = P; P.fill('#6f8f4c'); P.layer((g) => { g.fillStyle = FR.green; g.fillRect(-1.0, 0, 2.0, 0.7); }, FR.green, { rim: 0.6 }); P.draw((g) => { g.fillStyle = FR.gold; g.fillRect(-1.0, 0.55, 2.0, 0.05); }); P.marks('dot', { color: FR.pink, alpha: 0.9, size: 0.09, density: 0.6, region: { ...box, y0: 0.75 } }); P.marks('dot', { color: FR.red, alpha: 0.8, size: 0.07, density: 0.3, region: { ...box, y0: 0.75 } }); };
const FILLERS = {
  peony: (x, z, sc) => { const h = popup(bushPts(), bloomBushPaint('#6a8a46', ['#e46f8e', '#f2a7bd', '#c8384a']), { x, z, scale: sc * 0.8, sway: 0.3 }); LIFE.flowers.push([x, z]); return h; },
  qhpot: (x, z, sc) => popup(potPts(), qinghuaPaint, { x, z, scale: sc }),
  geranium: (x, z, sc) => popup(potPts(), geraniumPaint, { x, z, scale: sc * 1.1 }),
  firlet: (x, z, sc) => fir(x, z, 0.4 * sc),
  topiary: (x, z, sc) => popup(topiaryPts(), topiaryPaint, { x, z, scale: sc * 0.75, solid: 0.3 }),
  rosebush: (x, z, sc) => { const h = popup(bushPts(), bloomBushPaint('#5f8444', ['#e48aa0', '#f4c6d4', '#c8303c', '#fff2f0'], 0.26), { x, z, scale: sc * 0.8, sway: 0.3 }); LIFE.flowers.push([x, z]); return h; },
  cactus: (x, z, sc) => saguaro(x, z, 0.5 * sc),
  pear: (x, z, sc) => popup(pearPts(), pearPaint, { x, z, scale: sc * 0.9 }),
  frplanter: (x, z, sc, yaw) => popup(planterPts(), planterPaint, { x, z, yaw, scale: sc }),
  agaveY: (x, z, sc) => popup(agavePotPts(), agavePotPaint(MA.yellow), { x, z, scale: sc * 0.75 }),
  agaveO: (x, z, sc) => popup(agavePotPts(), agavePotPaint('#e2733a'), { x, z, scale: sc * 0.75 }),
  agaveT: (x, z, sc) => popup(agavePotPts(), agavePotPaint(MA.teal), { x, z, scale: sc * 0.7 }),
  cottage: (x, z, sc) => popup(cottageFlowersPts(), cottageFlowersPaint, { x, z, scale: sc * 0.8, sway: 0.4 }),
};
const VIG_X = {
  // France: a café terrace: printed paving, two big bistro sets
  terrace(x, z) {
    printOn(({ g, X, Z }) => { g.fillStyle = 'rgba(217,210,194,0.95)'; g.beginPath(); g.roundRect(X(x - 3.4), Z(z - 2.1), 6.8 * PPU, 4.2 * PPU, 0.3 * PPU); g.fill(); g.strokeStyle = 'rgba(150,140,120,0.45)'; g.lineWidth = 1.5; for (let i = -3; i < 3; i++) for (let j = -2; j < 2; j++) g.strokeRect(X(x + i * 1.1 + 0.05), Z(z + j * 1.0 + 0.05), 1.0 * PPU, 0.9 * PPU); });
    put(bistroPts(), bistroPaint, { x: x - 1.5, z: z - 0.4, yaw: 0.15, scale: 1.45, solid: 0.9 }); put(bistroPts(), bistroPaint, { x: x + 1.7, z: z + 0.8, yaw: -0.2, scale: 1.35, solid: 0.9 });
    mark(x, z, 3.6);
  },
  // Morocco: a rug laid out with pots and a lantern on it
  rugs(x, z) {
    printOn(({ g, X, Z }) => { g.save(); g.translate(X(x), Z(z)); g.rotate(-0.1); g.fillStyle = MA.rug1; g.fillRect(-2.6 * PPU, -1.6 * PPU, 5.2 * PPU, 3.2 * PPU); g.fillStyle = MA.rug2; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(k * PPU, -0.9 * PPU); g.lineTo(k * PPU + 0.5 * PPU, 0); g.lineTo(k * PPU, 0.9 * PPU); g.lineTo(k * PPU - 0.5 * PPU, 0); g.closePath(); g.fill(); } g.strokeStyle = '#f4ead2'; g.lineWidth = 4; g.strokeRect(-2.4 * PPU, -1.4 * PPU, 4.8 * PPU, 2.8 * PPU); g.restore(); });
    put(agavePotPts(), agavePotPaint(MA.yellow), { x: x - 1.6, z: z - 0.5, scale: 0.8 }); put(agavePotPts(), agavePotPaint(MA.teal), { x: x + 1.7, z: z + 0.3, scale: 0.7 });
    const cat = put(...catPiece('#efe4d2'), { x: x + 0.2, z: z + 0.6, yaw: 0.2, scale: ONE * 1.2 }); if (cat) LIFE.creatures.push([cat, 'pet']);
    mark(x, z, 3.2);
  },
  // UK: a picnic on a red tartan rug, a wicker basket, roses
  picnic(x, z) {
    printOn(({ g, X, Z }) => { g.save(); g.translate(X(x), Z(z)); g.rotate(-0.12); const s2 = 0.62 * PPU; for (let i = -4; i < 4; i++) for (let j = -3; j < 3; j++) { g.fillStyle = (i + j) % 2 ? 'rgba(178,52,48,0.92)' : 'rgba(120,32,34,0.92)'; g.fillRect(i * s2, j * s2, s2, s2); } g.strokeStyle = 'rgba(240,200,90,0.7)'; g.lineWidth = 2; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(i * s2 + s2 / 2, -3 * s2); g.lineTo(i * s2 + s2 / 2, 3 * s2); g.stroke(); } g.restore(); });
    put(basketPts(), basketPaint, { x: x - 1.2, z: z - 0.4, yaw: 0.2 });
    const cat = put(...catPiece('#7d746a'), { x: x + 2.0, z: z - 1.0, yaw: -0.3, scale: ONE * 1.2 }); if (cat) LIFE.creatures.push([cat, 'pet']);
    put(cottageFlowersPts(), cottageFlowersPaint, { x: x + 0.6, z: z - 2.6, scale: 0.8, sway: 0.4 });
    mark(x, z, 3.4);
  },
};

// ---- the spreads ---------------------------------------------------------------------------------------------------
// Layout of every spread: the place stands on the LEFT page (the note card opens over the right page's outer half),
// Vivian starts on the right page and a lane runs from her to the door.
const SPAWN = [6, 2.5];
const SPREADS = [];
function spread(id, title, { door, laneTo, print, build, swap = null }) {
  const s = { id, title, door, swap, pieces: [], keep: [], solids: [], prints: [], lane: laneTo ? P2.pathLine(laneTo) : null };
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
  // China: Longjing tea terraces, a red-pillared pavilion, a stone arch bridge over a stream, a Taihu rock
  swap: { hydrangea: 'peony', flowers: 'peony', pot: 'qhpot' },
  door: [12.5, 3.2],
  print: ({ g, X, Z, hand, torn, blob }) => {
    for (let k = 0; k < 7; k++) {   // terraces: curved tea rows across the back of the left page
      g.strokeStyle = k % 2 ? 'rgba(108,138,60,0.55)' : 'rgba(142,164,78,0.5)'; g.lineWidth = 0.55 * PPU; g.lineCap = 'round';
      g.beginPath(); g.moveTo(X(-18.4), Z(-17.8 + k * 1.15)); g.bezierCurveTo(X(-13), Z(-16.2 + k * 1.15), X(-7), Z(-19 + k * 1.15), X(-1.2), Z(-17.2 + k * 1.15)); g.stroke();
    }
    g.strokeStyle = CN.water; g.lineWidth = 1.5 * PPU; g.beginPath(); g.moveTo(X(-18.6), Z(-6.2)); g.bezierCurveTo(X(-14), Z(-8.6), X(-9), Z(-4.6), X(-1.4), Z(-7.4)); g.stroke();   // the stream
    g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 2; for (let k = 0; k < 7; k++) { const x = -17 + k * 2.3; g.beginPath(); g.ellipse(X(x), Z(-6.6 + Math.sin(k) * 0.6), 14, 4, 0, 0, Math.PI); g.stroke(); }
    hand('Matcha Hill', -16.6, 3.0, 2.9, '#4f3f68', 'left', SCRIPT, '700');
    hand('a pop-up book about vivian li', -16.2, 5.6, 1.2, 'rgba(80,60,45,0.85)', 'left', SCRIPT, '600');
    torn(blob(10, -5, 5.4, 3.0, 40, 0.05), C.clay);                                  // the badminton court
  },
  build: () => {
    mark(-10, 4.2, 6.5);   // the printed title stays clear
    teaRows(-16, -13.5, 3, 4, 3.4, 2.8);
    popup(pavilionPts(), pavilionPaint, { x: -5.4, z: -12.4, yaw: 0.05, scale: 1.05, solid: 1.6 }); mark(-5.4, -12.4, 3.2);
    popup(archBridgePts(), archBridgePaint, { x: -12.2, z: -6.4, yaw: 0.05, scale: 0.9 }); mark(-12.2, -6.4, 3.0); mark(-15.5, -6.6, 1.6); mark(-7.5, -5.6, 1.6);
    popup(taihuPts(), taihuPaint, { x: -2.6, z: -8.8, holes: taihuHoles(), scale: 1.2, solid: 0.5 }); mark(-2.6, -8.8, 1.4);
    cloudPine(-17, -15.5); wisteria(2.6, -14.5, 0.95); popup(bambooPts(6.5), bambooPaint, { x: 16.5, z: -14, cross: true, sway: 0.6 });
    popup(netPts(), netPaint, { x: 10, z: -5, yaw: 0, scale: 0.85 }); walk.solid(10, -5, 0.7); mark(10, -5, 5);
    popup(shuttlePts(), shuttlePaint, { x: 7, z: -2.5, yaw: 0.3, scale: 1.1 * ONE }); popup(shuttlePts(), shuttlePaint, { x: 13.5, z: -7, yaw: -0.4, scale: 0.9 * ONE });
    popup(signPts(), signPaint('turn the', 'page  ->'), { x: 12.5, z: 3.2, yaw: -0.15, solid: 0.3 }); mark(12.5, 3.2, 1.6);
    group(16, -1.2, ['hydrangea', 'flowers', 'cat'], 0.8);
    group(-3.5, -3.5, ['bamboo', 'rock', 'tuft'], 0.8);
    H.glowing(popup(lanternPostPts(), lanternPostPaint, { x: 2.2, z: 1.5, scale: 1.1, solid: 0.3 }).group);
    VIG.tea(10, -16.2); VIG_CN.teatable(14.5, 6.6); VIG.gym(3.6, 6.8);
  },
});
spread('about', 'the tea house', {
  // China: a Huizhou teahouse (white walls, ink-grey tiles, horse-head walls) on a bluestone court, a moon gate, a lotus pond
  swap: { hydrangea: 'peony', flowers: 'peony', pot: 'qhpot' },
  door: [-8.4, -3.4], laneTo: lanePts([-8.4, -3.2]),
  print: ({ g, X, Z, r, torn, blob }) => {
    torn(blob(-8.6, -3.4, 5.8, 3.5, 44, 0.06), CN.stoneL);                               // the bluestone court
    g.strokeStyle = P2.rgba(P2.shade(CN.stone, -0.25), 0.55); g.lineWidth = 2;
    for (let zz = -6.6; zz < 0; zz += 1.1) for (let xx = -14 + (Math.round(zz * 10) % 2) * 0.7; xx < -3; xx += 1.4) {
      if (((xx + 8.6) / 5.8) ** 2 + ((zz + 3.4) / 3.5) ** 2 < 0.8) g.strokeRect(X(xx), Z(zz), 1.3 * PPU, 1.0 * PPU);
    }
  },
  build: () => {
    const dims = houseDims(6.4, 4.3, 4.0, 2.0);
    const tea = building('about', -8.6, -6.2, 0.1, dims, { front: cnFrontPaint({ plaque: '茶馆' }), gable: cnGablePaint, roof: cnRoofPaint });
    const card = (pts, paint, seed) => makeCard(pts, { paint, paper: H.paper, thickness: 0.08, pxPerUnit: 48, seed });
    // the ridge with curled ends; the horse-head walls at both front corners; red lanterns either side of the door
    const ridge = card(ridgePts(dims.w + 0.4), ridgePaint, 911); ridge.position.set(0, -0.12, 0.02); tea.node.userData.ridge.add(ridge);
    const tall = dims.wallH + 1.0;
    for (const sx of [-1, 1]) {
      const wall = card(horsePts(tall), horsePaint(tall), 913 + sx); wall.position.set(sx * (dims.w / 2 + 0.15), 0, 0.42); tea.node.add(wall);
      const lan = card(redLanternPts(), redLanternPaint, 917 + sx); lan.position.set(sx * 1.45, dims.wallH * 0.48, 0.32); tea.node.add(lan);
    }
    { const steam = new H.THREE.Object3D(); steam.position.set(1.3, 4.0 + 2.0 + 0.2, -2.2); tea.node.add(steam); LIFE.chimneys.push({ object: steam }); }
    mark(tea.cx, tea.cz, 4.6);
    popup(teaFlagPts(), teaFlagPaint, { x: -3.6, z: -4.6, yaw: -0.1, sway: 0.5, solid: 0.4 }); mark(-3.6, -4.6, 1.4);
    H.glowing(popup(lanternPostPts(), lanternPostPaint, { x: -11.2, z: 2.4, scale: 1.2, solid: 0.4 }).group); mark(-11.2, 2.4, 1.3);
    for (const dx of [-2.1, 2.1]) popup(potPts(), qinghuaPaint, { x: tea.door[0] + dx, z: tea.door[1] - 1.4, scale: 1.0 });
    popup(moonGatePts(), moonGatePaint, { x: -15.4, z: -0.4, yaw: 0.3, scale: 0.72, holes: [moonHole()], solid: 0.9 }); mark(-15.4, -0.4, 2.6);
    popup(benchPts(), woodPaint(CN.woodL, 2), { x: -6, z: 1.8, yaw: 0.2, solid: 0.6 }); mark(-6, 1.8, 1.6);
    wisteria(-2.4, -14.5); cloudPine(-17, -13.5, 0.95); popup(bambooPts(6), bambooPaint, { x: 16.5, z: -14.5, cross: true, sway: 0.6 });
    group(12, -8.5, ['teabush', 'teabush', 'rock', 'tuft'], 1.0);
    group(15, 1.5, ['flowers', 'pot', 'tuft'], 0.8);
    VIG.tea(10, -16.2); VIG_CN.teatable(13.6, 6.6); VIG_CN.lotus(5, -8.6);
  },
});
spread('builds', 'the workshop', {
  // Germany: a half-timbered workshop on a cobbled court, its guild sign, a gate tower with a clock, firs
  swap: { hydrangea: 'geranium', teabush: 'firlet', pot: 'geranium' },
  door: [-9.1, -3.6], laneTo: lanePts([-9.1, -3.6]),
  print: ({ g, X, Z, r }) => {   // the cobbled court in front of the door
    for (let k = 0; k < 520; k++) { const a = r() * 6.283, d = Math.sqrt(r()), px = X(-8.6 + Math.cos(a) * 5.6 * d), pz = Z(-3.2 + Math.sin(a) * 3.2 * d); g.fillStyle = r() < 0.5 ? DE.cobble : DE.cobbleD; g.beginPath(); g.ellipse(px, pz, 6 + r() * 3, 4.5 + r() * 2, r(), 0, 7); g.fill(); }
  },
  build: () => {
    const dims = houseDims(6.4, 4.2, 4.4, 2.8);
    const shop = building('builds', -8.2, -6.6, 0.1, dims, { front: deFrontPaint({ sign: 'builds' }), gable: deGablePaint, roof: roofPaint(DE.roof) });
    const gear = makeCard(gearPts(), { paint: gearPaint, paper: H.paper, thickness: 0.08, pxPerUnit: 48, seed: 901 }); gear.position.set(0, 0, 0.05); shop.node.userData.ridge.add(gear);
    const sign = makeCard(ironSignPts(), { paint: ironSignPaint, paper: H.paper, thickness: 0.08, pxPerUnit: 48, seed: 903 }); sign.position.set(dims.w / 2 - 0.2, dims.wallH * 0.5, 0.35); shop.node.add(sign);
    mark(shop.cx, shop.cz, 4.6); mark(-9.5, -4.9, 2.2); mark(-6.2, -4.9, 2.0);   // keep the door and the shop window clear
    H.glowing(popup(towerPts(), towerPaint, { x: 14.6, z: -12.8, yaw: -0.12, scale: 0.9, solid: 1.2 }).group); mark(14.6, -12.8, 2.8);
    group(-14.8, 0.2, ['crate', 'crate', 'tuft', 'rock'], 0.9);
    fir(-2.8, -13.6); fir(-16.5, -13); fir(5, -15, 0.9); fir(-3.2, -9.5, 0.75); fir(18, -9.5, 0.8);
    group(12.5, -7, ['rock', 'rock', 'tuft', 'flowers'], 1.0);
    group(15.5, 1.5, ['flowers', 'pot'], 0.8);
    popup(signPts(), deSignPaint('<- builds', 'share.doc'), { x: -1.8, z: 1.8, yaw: 0.1, solid: 0.3 });
    VIG_DE.yard(13.6, 6.6); VIG.garden(4.6, -9.4);
  },
});
spread('piano', 'the recital hall', {
  // Austria: the Musikverein's pink-and-cream front under a verdigris roof, Viennese lamps, a parterre, a Fiaker
  swap: { hydrangea: 'rosebush', teabush: 'topiary', pot: 'topiary' },
  door: [-8, -4], laneTo: lanePts([-8, -4]),
  print: ({ torn, blob }) => { torn(blob(-8.2, -3.6, 6.0, 3.2, 44, 0.05), AT.gravel); },
  build: () => {
    const dims = houseDims(6.6, 4.4, 4.6, 2.2);
    const hall = building('piano', -8.2, -7, 0.08, dims, { front: atFrontPaint, gable: atGablePaint, roof: atRoofPaint });
    const ped = makeCard(pedimentPts(dims.w * 0.6), { paint: pedimentPaint(dims.w * 0.6), paper: H.paper, thickness: 0.08, pxPerUnit: 48, seed: 921 }); ped.position.set(0, dims.wallH - 0.05, 0.4); hall.node.add(ped);
    mark(hall.cx, hall.cz, 4.8);
    popup(pianoPts(), pianoPaint, { x: -14.5, z: -0.8, yaw: 0.25, scale: 1.15, solid: 1.2 }); mark(-14.5, -0.8, 2.6);
    for (const [x, z, c] of [[11, -10, C.wis], [7.5, -12.5, C.coral], [14, -6, C.teal]]) popup(notePts(), notePaint(c), { x, z, scale: 1.2, sway: 0.4 });
    roundTree(16, -14, '#6f9a52', '#8a6a4a'); roundTree(-2.4, -14.5, '#7aa25a', '#8a6a4a', 0.95); roundTree(-17, -13, '#6f9a52', '#8a6a4a');
    group(13, 1.5, ['flowers', 'tuft'], 0.85);
    popup(benchPts(), woodPaint(C.wood, 2), { x: -3, z: 2, yaw: 0.1, solid: 0.6 });
    for (const x of [-4.4, -12.0]) H.glowing(popup(viennaLampPts(), viennaLampPaint, { x, z: -4.0, scale: 1.15, solid: 0.4 }).group);
    put(fiakerPts(), fiakerPaint, { x: 14, z: 6.4, yaw: -0.15, solid: 1.4 }); mark(14, 6.4, 3);
    VIG_AT.parterre(4.4, -5.8);
  },
});
spread('podcast', 'the radio shack', {
  // USA: a streamline roadside station with a neon ON AIR billboard, a motel pole sign, saguaros, a gas pump, desert sand
  swap: { hydrangea: 'cactus', teabush: 'cactus', flowers: 'pear', pot: 'pear', bamboo: 'cactus' },
  door: [-8.6, -3.4], laneTo: lanePts([-8.6, -3.4]),
  print: ({ torn, blob }) => { torn(blob(-8.6, -4.6, 7.6, 4.8, 48, 0.1), US.sand); torn(blob(12, -9, 5, 3.4, 40, 0.12), US.sand); torn(blob(-8.4, -3.0, 3.4, 1.6, 30, 0.05), '#d9d3c6'); },
  build: () => {
    const dims = houseDims(6.0, 3.8, 3.4, 0.7);
    const shack = building('podcast', -7.8, -6, 0.1, dims, { front: usFrontPaint, gable: usGablePaint, roof: usRoofPaint });
    const bb = makeCard(billboardPts(), { paint: billboardPaint, paper: H.paper, thickness: 0.08, pxPerUnit: 48, seed: 931 }); bb.scale.setScalar(0.8); bb.position.set(0.3, dims.wallH - 0.9, 0.5); shack.node.add(bb);
    mark(shack.cx, shack.cz, 4.0);
    H.glowing(popup(mastPts(), mastPaint, { x: -14.6, z: -10, cross: true, solid: 0.5 }).group); mark(-14.6, -10, 1.5);
    H.glowing(popup(poleSignPts(), poleSignPaint, { x: 0.2, z: -6.4, yaw: -0.1, scale: 1.0, solid: 0.4 }).group); mark(0.2, -6.4, 1.8); mark(-2.2, -5.6, 2.2);
    popup(micPts(), micPaint, { x: -13.4, z: -1.6, scale: 1.2, solid: 0.4 }); mark(-13.4, -1.6, 1.4);
    H.glowing(popup(pumpPts(), pumpPaint, { x: -12, z: 1.8, yaw: 0.25, scale: 1.1, solid: 0.5 }).group); mark(-12, 1.8, 1.4);
    saguaro(-17, -13); saguaro(-3.4, -13.8, 0.9); saguaro(15.5, -13.5); saguaro(9.5, -10.5, 0.8); saguaro(17, -3.5, 0.75); saguaro(-16.6, 4.5, 0.7);
    desertRock(12.5, -8); desertRock(14, -6.6, 0.8); desertRock(-15.5, -3, 0.9);
    group(15, 1.6, ['crate', 'tuft'], 0.8);
    VIG.gym(13.6, 6.6); VIG.garden(4.6, -9.6);
  },
});
spread('yap', 'the yap board', {
  // France: a Morris column covered in posters is the board; a café with a striped awning, bistro tables, a metro entrance
  swap: { hydrangea: 'frplanter', teabush: 'frplanter', pot: 'frplanter' },
  door: [-8, -2.8], laneTo: lanePts([-8, -2.8]),
  print: ({ g, X, Z, torn, blob }) => {
    torn(blob(-8.6, -4.0, 7.0, 4.2, 48, 0.05), FR.paving);
    g.strokeStyle = 'rgba(150,140,120,0.45)'; g.lineWidth = 1.5; for (let zz = -8; zz < 0; zz += 0.8) for (let xx = -15 + (Math.round(zz * 5) % 2) * 0.5; xx < -2; xx += 1.0) if (((xx + 8.6) / 7) ** 2 + ((zz + 4) / 4.2) ** 2 < 0.85) g.strokeRect(X(xx), Z(zz), 0.95 * PPU, 0.75 * PPU);
  },
  build: () => {
    popup(morrisPts(), morrisPaint, { x: -8, z: -5.8, yaw: 0.05, scale: 1.2, solid: 1.4 }); mark(-8, -5.8, 3.6);
    popup(cafePts(), cafePaint, { x: -14.6, z: -8.6, yaw: 0.25, scale: 1.05, solid: 2.0 }); mark(-14.6, -8.6, 3.4);
    put(bistroPts(), bistroPaint, { x: -13.2, z: -3.4, yaw: 0.2, scale: 1.45, solid: 0.9 }); put(bistroPts(), bistroPaint, { x: -16.0, z: -0.6, yaw: 0.35, scale: 1.3, solid: 0.9 }); mark(-14.6, -2.0, 3.0);
    H.glowing(popup(metroPts(), metroPaint, { x: 12, z: -9, yaw: -0.08, scale: 1.1, solid: 1.4, holes: [[[-1.42, 0.72], [1.42, 0.72], [1.42, 2.5], [0.9, 2.5], [0.9, 2.62], [-0.9, 2.62], [-0.9, 2.5], [-1.42, 2.5]]] }).group); mark(12, -9, 3);
    roundTree(-16.5, -14, FR.plane, FR.bark); roundTree(15.5, -14, FR.plane, FR.bark, 0.95); roundTree(-2.8, -14.5, FR.plane, FR.bark, 0.9); roundTree(4.4, -12.6, FR.plane, FR.bark, 0.85);
    popup(benchPts(), woodPaint(FR.green, 2), { x: -3.4, z: -2.2, yaw: -0.25, solid: 0.6 });
    group(14.5, 1.5, ['flowers', 'pot', 'tuft'], 0.8);
    VIG_X.terrace(13.6, 6.6); VIG.garden(4.6, -6.4);
  },
});
spread('picks', 'the picks stall', {
  // Morocco: a souk stall under a striped canopy, brass lanterns, rugs and pots; a Majorelle-blue wall, palms, zellige
  swap: { hydrangea: 'agaveY', teabush: 'agaveO', pot: 'agaveT', flowers: 'pear' },
  door: [-8, -2.8], laneTo: lanePts([-8, -2.8]),
  print: ({ g, X, Z, torn, blob }) => { torn(blob(-8.6, -4.0, 7.2, 4.4, 48, 0.08), '#ecd3a8'); zellige(g, X, Z, -8.2, -2.6, 3.4, 1.6); torn(blob(12, -6.5, 5.5, 4.0, 40, 0.1), '#ecd3a8'); },
  build: () => {
    H.glowing(popup(soukPts(), soukPaint, { x: -8, z: -5.6, yaw: 0.05, scale: 1.25, solid: 2.4 }).group); mark(-8, -5.6, 4.6);
    popup(majorellePts(), majorellePaint, { x: -15.6, z: -9.6, yaw: 0.35, scale: 0.9, solid: 1.6 }); mark(-15.6, -9.6, 3);
    put(agavePotPts(), agavePotPaint(MA.yellow), { x: -14.0, z: -6.6, scale: 0.9, solid: 0.4 }); put(agavePotPts(), agavePotPaint('#e2733a'), { x: -16.6, z: -6.0, scale: 0.75, solid: 0.3 }); mark(-15.2, -6.3, 2);
    palm(-17, -13); palm(-2.4, -13.6, 0.9); palm(15.5, -13.8); palm(8.5, -9.8, 0.8);
    put(barrelPts(), barrelPaint, { x: 12.5, z: -6.5, scale: 0.8 }); put(agavePotPts(), agavePotPaint(MA.teal), { x: 14.5, z: -5.6, scale: 0.9 });
    group(14.5, 1.6, ['crate', 'pot'], 0.8);
    VIG_X.rugs(13.6, 6.6); VIG.garden(4.6, -6.4);
  },
});
spread('ama', 'the ask-me box', {
  // UK: a red pillar box is the box; a telephone box, a double-decker bus, a Cotswold cottage, roses and foxgloves
  swap: { hydrangea: 'rosebush', teabush: 'cottage', pot: 'rosebush' },
  door: [-7.6, -0.6], laneTo: lanePts([-7.6, -0.8]),
  print: ({ torn, blob }) => { torn(blob(-8.2, -2.6, 5.6, 3.0, 44, 0.06), UK.gravel); },
  build: () => {
    popup(pillarPts(), pillarPaint, { x: -7.6, z: -3.6, yaw: 0, scale: 1.0, solid: 1.0 }); mark(-7.6, -3.6, 3.4);
    popup(bubblePts(), bubblePaint('?', C.wisL), { x: -14, z: -2, scale: 0.75, sway: 0.3 }); popup(bubblePts(), bubblePaint('hi!', '#f0d6e0'), { x: -2.8, z: -11.5, scale: 0.7, sway: 0.3 }); mark(-14, -2, 2); mark(-2.8, -11.5, 2);
    H.glowing(popup(phoneBoxPts(), phoneBoxPaint, { x: -3.2, z: -4.8, yaw: -0.15, scale: 1.1, solid: 0.8 }).group); mark(-3.2, -4.8, 1.8);
    H.glowing(popup(cottagePts(), cottagePaint, { x: -14.2, z: -10.6, yaw: 0.2, scale: 1.1, solid: 2.2 }).group); mark(-14.2, -10.6, 3.6);
    H.glowing(popup(busPts(), busPaint, { x: 11.4, z: -9.2, yaw: -0.1, scale: 1.05, solid: 2.6 }).group); mark(11.4, -9.2, 4);
    H.glowing(popup(victorianLampPts(), victorianLampPaint, { x: -11.4, z: -0.4, scale: 1.1, solid: 0.3 }).group);
    popup(benchPts(), woodPaint(UK.green, 2), { x: -13.5, z: 1.2, yaw: 0.3, solid: 0.6 });
    for (const [x, z, sc] of [[-16.6, -4.6, 1], [-4.6, -8.4, 0.9], [15, -2.6, 0.9], [4.8, -11.8, 0.85], [-16.8, 3.6, 0.8]]) put(cottageFlowersPts(), cottageFlowersPaint, { x, z, scale: sc, sway: 0.4 });
    roundTree(-17, -15, '#6a9450', '#7a6a50'); roundTree(16, -14.5, '#6a9450', '#7a6a50', 0.95);
    group(14.5, 1.5, ['pot', 'flowers', 'cat'], 0.8);
    VIG_X.picnic(13.6, 6.6); VIG.garden(5, -6.2);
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

// ---- Vivian's kitten: a ginger cat (the film's) that trots after her everywhere, page to page ----------------------
// Not part of any spread: it folds flat with her when a page turns, and pops up beside her when she lands on the next.
// It keeps ~2.4 units behind her, trots to catch up (a little hop, faces the way it goes) and sits when she stops.
const KIT = { gap: 2.4, front: 0.9, x: SPAWN[0] + 2.2, z: SPAWN[1] + 1.2, face: 1, ph: 0, up: false };
const kitten = H.popup(...catPiece('#e8a468'), { x: KIT.x, z: KIT.z, scale: ONE * 2.6 });
kitten.reset(0); kitten.group.visible = false;
H.onStep((t, dt) => {
  const g = kitten.group, her = heroH.group;
  if (!her.visible) { g.visible = false; KIT.up = false; return; }
  if (anim) { if (KIT.up) { KIT.up = false; kitten.set(0, 0); } return; }     // a page is turning: fold flat with her
  if (!KIT.up) {   // she has just landed on a page: pop up a step behind her, on the side away from the door
    KIT.up = true; KIT.x = her.position.x + KIT.gap * 0.9; KIT.z = her.position.z + 1.0; KIT.face = 1;
    kitten.reset(0); g.visible = true; kitten.set(1, 0.25);
  }
  if (!dt) return;
  // aim a little in front of her (toward the camera), so she never hides the kitten when they stop
  const dx = her.position.x - KIT.x, dz = her.position.z + KIT.front - KIT.z, d = Math.hypot(dx, dz);
  let moved = 0;
  if (d > KIT.gap) {   // trot toward the point a gap behind her; the further it has fallen back, the faster
    const step = Math.min(d - KIT.gap, (d - KIT.gap) * (1 - Math.exp(-dt * 6)) + 3 * dt);
    KIT.x += (dx / d) * step; KIT.z += (dz / d) * step; moved = step;
    if (Math.abs(dx) > 0.15) KIT.face = dx < 0 ? 1 : -1;                      // the card's head is drawn facing left
  }
  const trot = moved > 0.002 ? 1 : 0;
  KIT.ph += (moved / 0.42) * Math.PI;
  const s = walk.surface(KIT.x, KIT.z);
  g.position.set(KIT.x, (s ? s.y : 0) + 0.22 * trot * Math.abs(Math.sin(KIT.ph)), KIT.z);
  g.scale.x = KIT.face; g.rotation.z = 0.07 * trot * Math.sin(KIT.ph);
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
  cats: () => LIFE.creatures.map(([h]) => h), kitten,
  door: () => SPREADS[cur].door,
  onChange: (fn) => listeners.push(fn),
};
window.dispatchEvent(new Event('paperworld:ready'));
