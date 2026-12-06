// public/paper/intro.js — the first-visit entrance, lifted from the paper film (paper-film/capture/timeline5.js):
// the book opens in slow motion, the camera pushes into the hydrangeas, a paper butterfly rises out of them in macro
// slow motion, darts off toward Vivian, and the camera pulls back to the site's own overview and hands it back.
//   - plays once per browser (localStorage), ?intro=1 forces it, ?intro=0 turns it off
//   - any click, tap, key or wheel skips it (a short glide to the overview); reduced motion and automation never see it
//   - the world clock runs through H.timeScale (slow motion slows the hinges, the petals and the butterfly together)
const SEEN = 'paper-intro-v1';
const d2r = Math.PI / 180;

export function shouldPlayIntro() {
  const q = new URLSearchParams(location.search).get('intro');
  if (q === '1') return true;
  if (q === '0' || navigator.webdriver) return false;          // tests and the film capture drive the page themselves
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try { return !localStorage.getItem(SEEN); } catch { return false; }
}

// focus0: the overview's focus point (createHarness({ focus })), so the lens lands where the site keeps it
export function playIntro(H, { focus0 }) {
  const T = H.THREE;
  try { localStorage.setItem(SEEN, '1'); } catch { /* private mode: it just plays again */ }
  document.body.classList.add('pw-intro');

  // ---- the butterfly: the site's own paper wing cut, a little bigger, on a scripted path in world (harness) time ----
  const lifeG = H.scene.getObjectByName('life');
  const wingGeo = [lifeG.children[1].geometry, lifeG.children[2].geometry];
  const bf = wingGeo.map((g) => { const m = new T.Mesh(g, new T.MeshLambertMaterial({ color: '#f2b64c', side: T.DoubleSide })); m.castShadow = true; m.visible = false; H.scene.add(m); return m; });
  // [harness t, x, y, z]: out of the hydrangeas (slow), a quick dart toward Vivian, then up and away out of frame
  const PATH = [[1.5, -9.5, 1.6, -8.5], [1.9, -9, 2.8, -8], [2.3, -7.6, 3.8, -7.2], [2.7, -5.8, 4.4, -6.2], [3.0, -4.2, 4.7, -5.2],
    [3.5, -0.5, 5.0, -2.5], [4.0, 4.0, 5.6, 0.6], [4.4, 7.4, 6.4, 2.2], [4.9, 6.0, 6.6, 1.6], [5.3, 4.0, 7.6, 0.8], [5.8, -0.5, 11, -1.5], [6.2, -2, 14, -3]];
  const SIZE = 1.15;
  const bfAt = (h) => {
    const K = PATH; if (h < K[0][0] || h > K[K.length - 1][0]) return null;
    let i = 0; while (K[i + 1][0] < h) i++;
    const A = K[Math.max(0, i - 1)], B = K[i], C = K[i + 1], D = K[Math.min(K.length - 1, i + 2)], u = (h - B[0]) / (C[0] - B[0]);
    const cr = (n) => 0.5 * (2 * B[n] + (-A[n] + C[n]) * u + (2 * A[n] - 5 * B[n] + 4 * C[n] - D[n]) * u * u + (-A[n] + 3 * B[n] - 3 * C[n] + D[n]) * u ** 3);
    return [cr(1) + 0.25 * Math.sin(h * 3.1), cr(2) + 0.35 * Math.sin(h * 4.3) + 0.15 * Math.sin(h * 9.7), cr(3) + 0.25 * Math.cos(h * 2.7)];
  };
  let bfPos = PATH[0].slice(1), bfDone = false;
  const _o = new T.Object3D(), _q = new T.Quaternion();
  const flyHook = (h) => {
    if (bfDone) return;
    const p = bfAt(h);
    if (!p) { bf.forEach((m) => { m.visible = false; }); if (h > PATH[PATH.length - 1][0]) { bfDone = true; bf.forEach((m) => { H.scene.remove(m); m.material.dispose(); }); } return; }
    const q = bfAt(h + 0.05) || p, yaw = Math.atan2(q[0] - p[0], q[2] - p[2]), fl = 0.2 + 1.05 * Math.abs(Math.sin(h * 7.5 * Math.PI));
    bfPos = p;
    _o.position.set(...p); _o.rotation.set(0, yaw, 0); _o.scale.setScalar(SIZE); _q.copy(_o.quaternion);
    _o.rotateZ(fl); _o.rotateX(Math.PI / 2); bf[0].position.copy(_o.position); bf[0].quaternion.copy(_o.quaternion); bf[0].scale.copy(_o.scale);
    _o.quaternion.copy(_q); _o.rotateZ(-fl); _o.rotateX(Math.PI / 2); bf[1].position.copy(_o.position); bf[1].quaternion.copy(_o.quaternion); bf[1].scale.copy(_o.scale);
    bf.forEach((m) => { m.visible = true; });
  };

  // ---- the clock: intro seconds (ft) set the world speed; the camera keys run on ft ----------------------------------
  const ramp = (t, a, b, va, vb) => { if (t <= a) return va; if (t >= b) return vb; const u = (t - a) / (b - a); return va + (vb - va) * u * u * (3 - 2 * u); };
  let speed = (t) => (t < 2.4 ? 0.75 : t < 5.0 ? ramp(t, 2.4, 2.8, 0.75, 0.42) : ramp(t, 5.0, 5.6, 0.42, 1));
  let ft = 0, active = true, O = null, keys = null, focusUntil = 5.4, smooth = null;
  H.timeScale = speed(0);
  H.onStep((h, dt) => {
    flyHook(h);
    if (!active) return;
    ft += dt / (H.timeScale || 1);
    H.timeScale = speed(ft);
  });

  // keys: { t, target: [x,y,z] | 'bfly' (+off), yaw, pitch, dist, macro }; O (the overview) is read off the camera
  // the harness placed, so the entrance lands exactly on the view the site shows in this window shape
  function buildKeys(frame) {
    const tall = frame.aspect < 0.95, m = (a, b) => (tall ? b : a);
    return [
      { t: 0.0, target: O.target, yaw: O.yaw, pitch: Math.min(80, O.pitch + 4), dist: O.dist * 1.04 },
      { t: 1.3, target: O.target, yaw: O.yaw + 3, pitch: Math.min(80, O.pitch + 2), dist: O.dist },   // hold while the leaf crosses
      { t: 2.3, target: [-8, 2.2, -7.8], yaw: 10, pitch: 42, dist: m(34, 46) },
      { t: 2.9, target: 'bfly', yaw: 14, pitch: 30, dist: m(16, 18), macro: 1 },
      { t: 4.9, target: 'bfly', yaw: -2, pitch: 28, dist: m(14, 16), macro: 1 },
      { t: 5.9, target: 'bfly', off: [0, -1.4, 0], yaw: -6, pitch: 36, dist: m(28, 40), macro: 0.3 },
      { t: 7.3, target: O.target, yaw: O.yaw, pitch: O.pitch, dist: O.dist },
    ];
  }
  const flat = (k) => {
    const p = k.target === 'bfly' ? smooth.map((v, n) => v + (k.off ? k.off[n] : 0)) : k.target;
    return [p[0], p[1], p[2], k.yaw, k.pitch, Math.log(k.dist), k.macro || 0];
  };
  // time-aware cubic Hermite, zero tangents at the ends: no overshoot, no dead stops between keys (as in the film)
  function at(t) {
    const K = keys, L = K.length; if (t <= K[0].t) return flat(K[0]); if (t >= K[L - 1].t) return flat(K[L - 1]);
    let i = 0; while (K[i + 1].t < t) i++;
    const tan = (j) => { if (j === 0 || j === L - 1) return [0, 0, 0, 0, 0, 0, 0]; const A = flat(K[j - 1]), C = flat(K[j + 1]), dt = K[j + 1].t - K[j - 1].t; return A.map((a, n) => (C[n] - a) / dt); };
    const B = flat(K[i]), C = flat(K[i + 1]), mb = tan(i), mc = tan(i + 1), h = K[i + 1].t - K[i].t, u = (t - K[i].t) / h;
    const h00 = 2 * u ** 3 - 3 * u ** 2 + 1, h10 = u ** 3 - 2 * u ** 2 + u, h01 = -2 * u ** 3 + 3 * u ** 2, h11 = u ** 3 - u ** 2;
    return B.map((b, n) => h00 * b + h10 * h * mb[n] + h01 * C[n] + h11 * h * mc[n]);
  }

  let lens0 = null, last = null, cx = null;
  H.setCameraController((time, dt, ctx) => {
    cx = ctx;
    if (!O) {   // first call: the camera still sits where the harness put it for this window
      const c = ctx.camera.position, tg = ctx.target, dx = c.x - tg.x, dy = c.y - tg.y, dz = c.z - tg.z, dist = Math.hypot(dx, dy, dz);
      O = { target: [tg.x, tg.y, tg.z], yaw: Math.atan2(dx, dz) / d2r, pitch: Math.asin(dy / dist) / d2r, dist };
      lens0 = { maxBlur: ctx.post.o.maxBlur, focusBand: ctx.post.o.focusBand };
      smooth = bfPos.slice(); keys = buildKeys(ctx.frame);
    }
    const a = 1 - Math.exp(-dt / 0.45 / (H.timeScale || 1));   // smooth the fluttering subject on intro time
    for (let n = 0; n < 3; n++) smooth[n] += (bfPos[n] - smooth[n]) * a;
    const [tx, ty, tz, yaw, pitch, ld, macro] = (last = at(ft)), dist = Math.exp(ld);
    ctx.target.set(tx, ty, tz);
    ctx.camera.position.set(tx + dist * Math.sin(yaw * d2r) * Math.cos(pitch * d2r), ty + dist * Math.sin(pitch * d2r), tz + dist * Math.cos(yaw * d2r) * Math.cos(pitch * d2r));
    ctx.camera.lookAt(tx, ty, tz);
    // the lens: on the butterfly while it is the subject, then onto the overview's focus as the camera pulls back
    const end = keys[keys.length - 1].t, k = ramp(ft, focusUntil, end, 0, 1);
    const f = ft < focusUntil && ft > 2.0 ? smooth : [tx + (focus0[0] - tx) * k, ty + (focus0[1] - ty) * k, tz + (focus0[2] - tz) * k];
    ctx.setFocus(f[0], f[1], f[2]);
    ctx.post.o.maxBlur = lens0.maxBlur + (11 - lens0.maxBlur) * macro;
    ctx.post.o.focusBand = lens0.focusBand + (0.22 - lens0.focusBand) * macro;
    ctx.post.apply?.();
    if (ctx.shadowAt.distanceTo(ctx.target) > 3) { ctx.shadowAt.copy(ctx.target); ctx.fitShadow(ctx.lights, ctx.shadowAt); }
    if (ft >= end) finish(ctx);
  });

  function finish(ctx) {
    if (!active) return;
    active = false; H.timeScale = 1;
    if (ctx && O) {   // land exactly on the overview, so the site's own camera picks up without a jump
      ctx.target.set(...O.target); ctx.post.o.maxBlur = lens0.maxBlur; ctx.post.o.focusBand = lens0.focusBand; ctx.post.apply?.();
      ctx.shadowAt.copy(ctx.target); ctx.fitShadow(ctx.lights, ctx.shadowAt);
    }
    H.setCameraController(null);
    document.body.classList.remove('pw-intro');
    off();
  }
  // skip: glide from wherever the camera is to the overview in 0.9 s, at full speed
  function skip() {
    if (!active || !keys || !last) return;
    const now = ft, from = last;
    const pose = { t: now, target: from.slice(0, 3), yaw: from[3], pitch: from[4], dist: Math.exp(from[5]), macro: from[6] };
    keys = [pose, { t: now + 0.9, target: O.target, yaw: O.yaw, pitch: O.pitch, dist: O.dist }];
    focusUntil = now; speed = () => 1;
    document.body.classList.remove('pw-intro');
  }
  const EV = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
  const onResize = () => { if (active) { if (cx && lens0) { cx.post.o.maxBlur = lens0.maxBlur; cx.post.o.focusBand = lens0.focusBand; cx.post.apply?.(); } active = false; H.timeScale = 1; H.setCameraController(null); document.body.classList.remove('pw-intro'); off(); } };
  const off = () => { EV.forEach((e) => removeEventListener(e, skip, true)); removeEventListener('resize', onResize); };
  EV.forEach((e) => addEventListener(e, skip, { capture: true, passive: true }));
  addEventListener('resize', onResize);
  H.onRestart(() => finish(null));
}
