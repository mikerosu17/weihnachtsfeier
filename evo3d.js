/* Kleines 3D-Modell des MTPz Pandur Evolution 6x6, selbst gezeichnet (kein Foto, keine Bibliothek).
   Jede <canvas class="evo3d"> auf der Seite zeigt den Evo, der sich auf einer verschneiten Drehscheibe dreht.
   data-speed="2" dreht schneller, data-still friert das Bild ein. Maße grob in Metern:
   x = Fahrtrichtung (Bug bei +x), y = oben, z = seitlich. */
(function () {
  "use strict";
  const OLIVE = [108, 128, 78], OLIVE_D = [88, 106, 64], OLIVE_T = [124, 142, 92], KHAKI = [150, 150, 112], SNOW = [236, 242, 252], TIRE = [34, 36, 34],
        HUB = [92, 102, 80], DARK = [40, 44, 38], LIGHT = [255, 228, 140], RED = [200, 16, 46], WHITE = [250, 250, 250];

  const parts = [];   // { faces: [{ p: [[x,y,z]...], c: [r,g,b] }], center: [x,y,z] }

  function part(center) { const P = { faces: [], center }; parts.push(P); return P; }

  function box(x0, x1, y0, y1, z0, z1, c, top) {
    const P = part([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
    const v = (x, y, z) => [x, y, z];
    P.faces.push(
      { p: [v(x0, y0, z0), v(x1, y0, z0), v(x1, y1, z0), v(x0, y1, z0)], c },
      { p: [v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1)], c },
      { p: [v(x0, y0, z0), v(x0, y0, z1), v(x0, y1, z1), v(x0, y1, z0)], c },
      { p: [v(x1, y0, z0), v(x1, y0, z1), v(x1, y1, z1), v(x1, y1, z0)], c },
      { p: [v(x0, y1, z0), v(x1, y1, z0), v(x1, y1, z1), v(x0, y1, z1)], c: top || c },
      { p: [v(x0, y0, z0), v(x1, y0, z0), v(x1, y0, z1), v(x0, y0, z1)], c });
  }

  // Wanne als Querschnitte entlang x: [x, yUnten, zUnten, yKante, zKante, yDach, zDach]
  function hull(sections) {
    const P = part([0, 1.2, 0]);
    const ring = (s) => [[s[0], s[1], -s[2]], [s[0], s[3], -s[4]], [s[0], s[5], -s[6]], [s[0], s[5], s[6]], [s[0], s[3], s[4]], [s[0], s[1], s[2]]];
    const rings = sections.map(ring);
    for (let i = 0; i < rings.length - 1; i++) {
      const a = rings[i], b = rings[i + 1];
      for (let k = 0; k < 6; k++) {
        const k2 = (k + 1) % 6;
        P.faces.push({ p: [a[k], a[k2], b[k2], b[k]], c: k === 2 ? OLIVE_T : k === 0 || k === 5 || k === 1 || k === 4 ? OLIVE_D : OLIVE });
      }
    }
    P.faces.push({ p: rings[0].slice().reverse(), c: OLIVE_D }, { p: rings[rings.length - 1], c: OLIVE });
  }

  function wheel(cx, side) {
    const cy = 0.62, r = 0.62, n = 14, zi = side * 1.12, zo = side * 1.6;
    const P = part([cx, cy, (zi + zo) / 2]);
    const pt = (i, z, rr) => [cx + Math.cos(i / n * 2 * Math.PI) * (rr || r), cy + Math.sin(i / n * 2 * Math.PI) * (rr || r), z];
    for (let i = 0; i < n; i++) P.faces.push({ p: [pt(i, zi), pt(i + 1, zi), pt(i + 1, zo), pt(i, zo)], c: i % 2 ? TIRE : [44, 46, 42] });
    P.faces.push({ p: Array.from({ length: n }, (_, i) => pt(i, zo)), c: TIRE });
    P.faces.push({ p: Array.from({ length: n }, (_, i) => pt(i, zi)), c: TIRE });
    const H = part([cx, cy, zo]);
    H.faces.push({ p: Array.from({ length: 8 }, (_, i) => [cx + Math.cos(i / 8 * 2 * Math.PI) * .32, cy + Math.sin(i / 8 * 2 * Math.PI) * .32, zo + side * .02]), c: HUB });
    H.center = [cx, cy, zo - side * .1];
  }

  // ---------- Modell ----------
  hull([
    [-3.0, 0.52, 0.95, 1.0, 1.3, 2.0, 1.22],
    [1.85, 0.52, 0.95, 1.0, 1.3, 2.0, 1.22],
    [2.6, 0.58, 0.9, 1.0, 1.3, 1.6, 1.15],
    [3.2, 0.78, 0.72, 1.0, 1.2, 1.15, 1.02],
  ]);
  [1.85, -0.45, -1.95].forEach((x) => { wheel(x, 1); wheel(x, -1); });
  box(-0.45, 0.5, 2.0, 2.36, -0.48, 0.48, OLIVE, SNOW);            // Waffenstation
  box(0.5, 2.35, 2.12, 2.26, -0.07, 0.07, DARK);                    // Rohr (überschweres MG)
  box(0.05, 0.45, 2.36, 2.62, -0.36, -0.06, OLIVE_D, SNOW);          // Optik
  box(-0.3, 0.0, 2.36, 2.48, 0.1, 0.4, OLIVE_D, SNOW);               // Munitionskasten
  box(1.15, 1.7, 2.0, 2.16, -0.95, -0.35, OLIVE_D, SNOW);            // Fahrerluke
  box(-2.5, -1.0, 2.0, 2.34, -0.95, 0.95, KHAKI, SNOW);              // Gepäck/Tarnnetz am Heck
  box(-2.99, -2.55, 2.0, 2.05, -1.15, 1.15, OLIVE_T, SNOW);           // Schnee am Heck
  box(1.75, 2.1, 1.98, 2.03, -1.1, 1.1, OLIVE_T, SNOW);               // Schnee an der Bugkante
  [1, -1].forEach((sd) => {
    box(-2.6, -1.1, 1.15, 1.7, sd * 1.3, sd * 1.4, OLIVE_D);          // Staukästen an der Seite
    box(0.2, 1.0, 1.2, 1.65, sd * 1.3, sd * 1.37, OLIVE_D);
    box(2.55, 2.75, 1.62, 1.72, sd * 0.4, sd * 0.95, DARK);           // Winkelspiegel Fahrer
  });
  box(2.25, 2.35, 1.55, 2.12, 1.3, 1.42, DARK); box(2.25, 2.35, 1.55, 2.12, -1.42, -1.3, DARK);   // Spiegel
  box(3.08, 3.22, 0.98, 1.1, 0.7, 0.92, LIGHT); box(3.08, 3.22, 0.98, 1.1, -0.92, -0.7, LIGHT);  // Scheinwerfer
  box(-2.75, -2.7, 2.0, 3.0, 0.8, 0.85, DARK);                       // Antenne
  // Lichterkette rund ums Dach
  const LC = [[255, 70, 90], [255, 210, 80], [80, 255, 140], [80, 190, 255]];
  for (let x = -2.8, k = 0; x < 1.8; x += 0.38, k++) [1, -1].forEach((sd) => box(x, x + 0.1, 1.94, 2.04, sd * 1.21, sd * 1.27, LC[(k + (sd > 0 ? 0 : 2)) % 4]));
  [[1.45, RED], [1.38, WHITE], [1.31, RED]].forEach(([y, c]) => {     // Österreich-Flagge an beiden Seiten
    box(1.2, 1.6, y - 0.035, y + 0.035, 1.29, 1.31, c); box(1.2, 1.6, y - 0.035, y + 0.035, -1.31, -1.29, c);
  });

  // ---------- Darstellung ----------
  const L = (() => { const v = [-0.35, 0.78, 0.55], m = Math.hypot(...v); return v.map((x) => x / m); })();
  const TILT = 0.36, CT = Math.cos(TILT), ST = Math.sin(TILT), CY = 1.05;

  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  // Normalen einmal vorab berechnen (nach außen gerichtet)
  parts.forEach((P) => P.faces.forEach((f) => {
    let n = cross(sub(f.p[1], f.p[0]), sub(f.p[2], f.p[0]));
    const c = f.p.reduce((s, q) => [s[0] + q[0] / f.p.length, s[1] + q[1] / f.p.length, s[2] + q[2] / f.p.length], [0, 0, 0]);
    if (dot(n, sub(c, P.center)) < 0) n = n.map((x) => -x);
    const m = Math.hypot(...n) || 1;
    f.n = n.map((x) => x / m);
  }));
  const FACES = parts.flatMap((P) => P.faces);

  const GLOW = (c) => c[0] > 240 || c[1] > 240 && c[0] < 120;   // Lichter leuchten selbst
  function it_lit(f, nv) { return f.c === LIGHT || GLOW(f.c) ? 1.05 : 0.56 + 0.52 * Math.max(0, dot(nv, L)); }
  function view(p, ca, sa) {
    const x1 = p[0] * ca + p[2] * sa, z1 = -p[0] * sa + p[2] * ca, y1 = p[1] - CY;
    return [x1, y1 * CT - z1 * ST, y1 * ST + z1 * CT];
  }

  function draw(ctx, w, h, a) {
    const s = w / 7.3, cx = w / 2, cy = h * 0.6, D = 16;
    const ca = Math.cos(a), sa = Math.sin(a);
    const proj = (v) => { const f = D / (D - v[2]); return [cx + v[0] * s * f, cy - v[1] * s * f]; };
    ctx.clearRect(0, 0, w, h);

    // verschneite Drehscheibe + Schatten
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) { const t = i / 40 * 2 * Math.PI, q = proj(view([Math.cos(t) * 3.9, 0, Math.sin(t) * 3.9], ca, sa)); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
    const g = ctx.createLinearGradient(0, cy - s, 0, cy + s * 2); g.addColorStop(0, "#f4f8ff"); g.addColorStop(1, "#b9c8e2");
    ctx.fillStyle = g; ctx.fill();
    ctx.beginPath();
    [[3.3, 1.3], [3.3, -1.3], [-3.1, -1.3], [-3.1, 1.3]].forEach(([x, z], i) => { const q = proj(view([x, 0, z], ca, sa)); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); });
    ctx.fillStyle = "rgba(60,75,100,.35)"; ctx.fill();

    // Flächen: sichtbare auswählen, von hinten nach vorne malen
    const list = [];
    for (const f of FACES) {
      const n = f.n;
      const nv = (() => { const x1 = n[0] * ca + n[2] * sa, z1 = -n[0] * sa + n[2] * ca; return [x1, n[1] * CT - z1 * ST, n[1] * ST + z1 * CT]; })();
      if (nv[2] <= 0.001) continue;
      const pts = f.p.map((p) => view(p, ca, sa));
      const depth = pts.reduce((s2, v) => s2 + v[2], 0) / pts.length;
      const lit = it_lit(f, nv);
      list.push({ pts, depth, c: f.c, lit });
    }
    list.sort((A, B) => A.depth - B.depth);
    ctx.lineJoin = "round";
    for (const it of list) {
      ctx.beginPath();
      it.pts.forEach((v, i) => { const q = proj(v); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); });
      ctx.closePath();
      const col = "rgb(" + it.c.map((x) => Math.min(255, Math.round(x * it.lit))).join(",") + ")";
      ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 0.8;
      ctx.fill(); ctx.stroke();
    }
  }

  // ---------- Laufschleife für alle Leinwände ----------
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function paint(cv, t, i) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (!w || !h) return;
    const fresh = cv.width !== w || cv.height !== h;
    if (fresh) { cv.width = w; cv.height = h; }
    const still = cv.hasAttribute("data-still");
    if (still && !fresh && cv.dataset.drawn) return;
    const speed = Number(cv.dataset.speed || 1), phase = Number(cv.dataset.phase || i * 0.5);
    draw(cv.getContext("2d"), w, h, reduce || still ? phase + 0.65 : phase + t * 0.00085 * speed);
    cv.dataset.drawn = "1";
  }
  let last = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    if (t - last < 33) return;      // ~30 Bilder pro Sekunde reichen
    last = t;
    document.querySelectorAll("canvas.evo3d").forEach((cv, i) => paint(cv, t, i));
  }
  requestAnimationFrame(frame);
  // Neu eingefügte Kästchen sofort zeichnen (kein leeres Fenster für einen Augenblick)
  new MutationObserver(() => {
    const t = performance.now();
    document.querySelectorAll("canvas.evo3d:not([data-drawn])").forEach((cv, i) => paint(cv, t, i));
  }).observe(document.documentElement, { childList: true, subtree: true });
  window.EVO3D = { draw };
})();
