/* Antreten-Szene: Der MTPz Evolution fährt durch den Schnee ein, die Heckrampe geht auf,
   die Offiziere steigen aus und treten in zwei Reihen an. Unter jedem steht eine Funktion:
   antippen = „Das bin ich“. Alles gezeichnet (SVG), kein Video, lädt sofort.
   Aufruf: Antreten.show({ players, taken, animate, onPick }); Antreten.refresh(taken); Antreten.hide() */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const W = 390, H = 700;
  const EVO_X = 55, EVO_Y = 150;          // Endposition des Fahrzeugs
  const GROUND = 272;                      // Boden (Unterkante Räder)
  const ROWS = [372, 468, 564];            // Fußlinie der drei Reihen

  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };

  // ---------- Hintergrund + Fahrzeug (feste Grafik) ----------
  const TREE = (x, s) => `<g transform="translate(${x},${GROUND - 4}) scale(${s})">
      <rect x="-3" y="-8" width="6" height="10" fill="#2b2118"/>
      <path d="M0,-78 L-20,-44 L-11,-44 L-26,-20 L-14,-20 L-32,0 L32,0 L14,-20 L26,-20 L11,-44 L20,-44 Z" fill="#163526"/>
      <path d="M0,-78 L-9,-62 L0,-66 L9,-62 Z M-20,-44 L-12,-48 L-4,-44 Z M5,-44 L12,-48 L20,-44 Z M-26,-20 L-16,-25 L-6,-20 Z M6,-20 L16,-25 L26,-20 Z M-32,0 L-20,-6 L-8,0 Z M8,0 L20,-6 L32,0 Z" fill="#eef4ff"/></g>`;

  const BACKDROP = `
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050a1c"/><stop offset=".55" stop-color="#14224a"/><stop offset="1" stop-color="#2c3f73"/></linearGradient>
      <linearGradient id="snowg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9f0fb"/><stop offset="1" stop-color="#b9c7df"/></linearGradient>
      <radialGradient id="moon" cx=".5" cy=".5" r=".5"><stop offset=".55" stop-color="#fff8dc"/><stop offset="1" stop-color="#fff8dc" stop-opacity="0"/></radialGradient>
      <linearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff3b0" stop-opacity=".55"/><stop offset="1" stop-color="#fff3b0" stop-opacity="0"/></linearGradient>
      <radialGradient id="glowin" cx=".5" cy=".6" r=".7"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#7a3d10"/></radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#sky)"/>
    <circle cx="318" cy="70" r="34" fill="url(#moon)"/><circle cx="318" cy="70" r="18" fill="#fffbe8"/>
    <g fill="#fff">${Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 97) % W}" cy="${(i * 53) % 230}" r="${i % 3 ? .7 : 1.2}" opacity="${.35 + (i % 4) * .15}"/>`).join("")}</g>
    <path d="M0,${GROUND - 40} Q70,${GROUND - 75} 150,${GROUND - 38} T300,${GROUND - 46} T390,${GROUND - 30} V${GROUND + 5} H0Z" fill="#a9b8d4" opacity=".55"/>
    ${TREE(18, .9)}${TREE(54, .6)}${TREE(352, 1)}${TREE(318, .65)}${TREE(382, .7)}
    <rect y="${GROUND - 4}" width="${W}" height="${H - GROUND + 4}" fill="url(#snowg)"/>
    <path d="M0,${GROUND - 2} Q60,${GROUND - 10} 120,${GROUND - 2} T240,${GROUND - 2} T390,${GROUND - 4} V${GROUND + 6} H0Z" fill="#f6f9ff"/>
    <g fill="#d3ddef" opacity=".8"><ellipse cx="70" cy="${GROUND + 70}" rx="60" ry="5"/><ellipse cx="300" cy="${GROUND + 120}" rx="80" ry="6"/><ellipse cx="160" cy="${GROUND + 220}" rx="90" ry="6"/><ellipse cx="320" cy="${GROUND + 330}" rx="70" ry="5"/></g>
    <g id="tracks" opacity="0"><rect x="0" y="${GROUND - 1}" width="${EVO_X + 40}" height="3" fill="#9fb0cc"/></g>`;

  // Fahrzeug, Blickrichtung rechts (Bug rechts, Heckrampe links). Ursprung = linke obere Ecke.
  const WHEEL = (cx) => `<g class="wheel" data-cx="${cx}">
      <circle cx="${cx}" cy="100" r="22" fill="#1d1f1c"/><circle cx="${cx}" cy="100" r="22" fill="none" stroke="#2c2f2a" stroke-width="5" stroke-dasharray="4 4"/>
      <circle cx="${cx}" cy="100" r="11" fill="#3d4436"/><circle cx="${cx}" cy="100" r="3" fill="#7d8572"/>
      <rect x="${cx - 1.5}" y="89" width="3" height="7" fill="#7d8572"/></g>`;

  const EVO = `
    <g class="evo">
      <ellipse cx="140" cy="123" rx="140" ry="6" fill="#7b8aa6" opacity=".5"/>
      <polygon class="beamPoly" points="270,70 390,52 390,108" fill="url(#beam)" opacity="0"/>
      <rect x="4" y="44" width="12" height="56" fill="url(#glowin)" class="hatchLight" opacity="0"/>
      <path d="M8,40 L200,40 L252,54 L274,80 L264,102 L22,102 L8,92 Z" fill="#4a5a3b"/>
      <path d="M8,40 L200,40 L252,54 L274,80 L268,80 L248,58 L198,46 L12,46 Z" fill="#5c6e49"/>
      <path d="M22,102 L264,102 L268,94 L18,94 Z" fill="#3a4630"/>
      <g fill="#3c4a30" opacity=".9"><rect x="30" y="56" width="22" height="16" rx="2"/><rect x="104" y="58" width="14" height="10" rx="1"/><rect x="180" y="60" width="18" height="12" rx="2"/></g>
      <g opacity=".95">
        <ellipse cx="60" cy="40" rx="48" ry="9" fill="#55663f"/><ellipse cx="120" cy="38" rx="40" ry="8" fill="#6b7a4a"/>
        <ellipse cx="185" cy="42" rx="34" ry="8" fill="#4e5f3a"/><ellipse cx="90" cy="44" rx="26" ry="5" fill="#7d8a58"/>
        <ellipse cx="160" cy="45" rx="20" ry="4" fill="#8a9663"/></g>
      <path d="M14,36 Q40,30 66,35 T120,32 T176,36 T214,40 L214,42 Q170,40 120,38 T14,40 Z" fill="#f7faff"/>
      <g class="rws">
        <rect x="140" y="12" width="40" height="22" rx="3" fill="#56683f"/><rect x="150" y="4" width="22" height="10" rx="2" fill="#4a5a36"/>
        <rect x="176" y="16" width="70" height="4" rx="2" fill="#2a2e27"/><rect x="152" y="16" width="10" height="8" fill="#2a2e27"/>
        <path d="M138,12 Q160,4 184,12 L184,14 L138,14 Z" fill="#f7faff"/>
        <circle cx="168" cy="6" r="2" fill="#f7faff"/></g>
      <line x1="40" y1="34" x2="34" y2="-8" stroke="#2a2e27" stroke-width="1.2"/>
      <rect x="226" y="62" width="14" height="8" fill="#c8102e"/><rect x="226" y="64.7" width="14" height="2.6" fill="#fff"/>
      <circle cx="264" cy="70" r="4" fill="#fff3b0"/><rect x="236" y="34" width="4" height="22" fill="#2a2e27"/><rect x="232" y="30" width="10" height="14" rx="2" fill="#2a2e27"/>
      <g class="wreath" transform="translate(120,70)"><circle r="10" fill="none" stroke="#1f6b3a" stroke-width="5"/>
        <circle r="10" fill="none" stroke="#2f8a4d" stroke-width="2" stroke-dasharray="2 3"/><path d="M-4,8 L0,4 L4,8 L2,14 L0,10 L-2,14 Z" fill="#c0313e"/>
        <circle cx="-6" cy="-6" r="1.6" fill="#c0313e"/><circle cx="6" cy="-5" r="1.6" fill="#c0313e"/><circle cx="7" cy="5" r="1.6" fill="#c0313e"/></g>
      <g class="lights">${Array.from({ length: 13 }, (_, i) => `<circle cx="${20 + i * 18}" cy="${48 + (i % 2) * 2}" r="2.6" fill="${["#ff4d5e", "#ffd34d", "#4dff88", "#4dc3ff"][i % 4]}" style="animation-delay:${(i % 4) * .3}s"/>`).join("")}</g>
      ${WHEEL(70)}${WHEEL(140)}${WHEEL(210)}
      <g class="ramp">
        <rect x="4" y="44" width="12" height="58" rx="1.5" fill="#55663f"/><rect x="6" y="50" width="8" height="46" fill="#4a5a36"/>
        <g stroke="#3a4630" stroke-width="1.2">${[56, 64, 72, 80, 88].map((y) => `<line x1="6" y1="${y}" x2="14" y2="${y}"/>`).join("")}</g></g>
    </g>`;

  // ---------- Soldat (Füße bei 0,0; ~58 hoch) ----------
  const SOLDIER = `
      <ellipse cx="0" cy="0" rx="11" ry="3" fill="#000" opacity=".18"/>
      <g class="legL"><rect x="-6" y="-20" width="5" height="20" rx="2" fill="#3d4a2f"/><rect x="-7" y="-3" width="7" height="4" rx="1.5" fill="#1b1b1b"/></g>
      <g class="legR"><rect x="1" y="-20" width="5" height="20" rx="2" fill="#3d4a2f"/><rect x="0" y="-3" width="7" height="4" rx="1.5" fill="#1b1b1b"/></g>
      <rect x="-9" y="-40" width="18" height="22" rx="5" fill="#55663f"/>
      <rect x="-9" y="-24" width="18" height="3" fill="#2a2e27"/>
      <g class="armL"><rect x="-13" y="-38" width="5" height="17" rx="2.5" fill="#4e5e3a"/></g>
      <g class="armR"><rect x="8" y="-38" width="5" height="17" rx="2.5" fill="#4e5e3a"/></g>
      <path d="M-8,-40 Q0,-35 8,-40 L8,-37 Q0,-32 -8,-37 Z" fill="#c0313e"/>
      <circle cx="0" cy="-46" r="6.5" fill="#f2c9a0"/>
      <path d="M-8,-47 Q0,-58 8,-47 Z" fill="#4a5a36"/>
      <path d="M-7,-51 Q0,-56 7,-51 L4,-62 Q-2,-66 -5,-60 Z" fill="#c0313e"/>
      <rect x="-8" y="-52" width="16" height="3" rx="1.5" fill="#fff"/>
      <circle cx="-5" cy="-61" r="2.6" fill="#fff"/>
      <circle cx="-2.2" cy="-46" r=".9" fill="#222"/><circle cx="2.2" cy="-46" r=".9" fill="#222"/>`;
  function soldier(i) {
    const g = el("g", { class: "soldier" });
    el("ellipse", { class: "halo", cx: 0, cy: -30, rx: 17, ry: 36, fill: "#f4c95d", opacity: 0 }, g);
    const body = el("g", { class: "body" }, g);
    body.innerHTML = SOLDIER;
    const label = el("g", { class: "label" }, g);
    el("rect", { class: "hit", x: -27, y: -70, width: 54, height: 98, fill: "transparent" }, g);
    const t = el("text", { x: 0, y: 17, "text-anchor": "middle", class: "name" }, label);
    const t2 = el("text", { x: 0, y: 27, "text-anchor": "middle", class: "sub" }, label);
    const q = (c) => body.querySelector("." + c);
    return { g, body, t, t2, legL: q("legL"), legR: q("legR"), armL: q("armL"), armR: q("armR"), halo: g.querySelector(".halo") };
  }

  // ---------- Aufbau ----------
  let root, svg, evo, ramp, wheels, beam, hatch, title, tracks, troops = [], opts = null, picked = null, ended = false;

  function targets(n) {          // 13 → 5 / 4 / 4, mittig, auf Lücke versetzt
    const per = Math.ceil(n / ROWS.length), gap = W / (per + .25), out = [];
    let i = 0;
    ROWS.forEach((y, r) => {
      const cnt = Math.min(per - (r > 0 && n % ROWS.length !== 0 && r >= n % ROWS.length ? 1 : 0), n - i);
      for (let k = 0; k < cnt; k++, i++) out.push({ x: W / 2 + (k - (cnt - 1) / 2) * gap, y });
    });
    while (i < n) out.push({ x: W / 2, y: ROWS[ROWS.length - 1] + 90 }), i++;
    return out;
  }

  function build() {
    root = document.createElement("div");
    root.className = "scene";
    root.innerHTML = `<div class="scene-top"><button class="skip" type="button">Überspringen ›</button></div>
      <div class="scene-bar"><div class="scene-hint"><b>Antreten!</b> Wer bist du? Tippe auf deinen Soldaten.</div>
        <div class="scene-pick" hidden><div>Du bist <b class="who"></b>?<br><span class="small">Gilt für das ganze Spiel, kein Wechsel möglich.</span></div>
        <button class="btn gold go" type="button">Zur Stelle! 🎅</button></div></div>`;
    svg = el("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "xMidYMax meet", class: "scene-svg" });
    svg.innerHTML = BACKDROP + `<g id="title" opacity="0"><text x="${W / 2}" y="${104}" text-anchor="middle" class="s-kicker"></text></g>` + EVO;
    root.prepend(svg);
    evo = svg.querySelector(".evo"); ramp = svg.querySelector(".ramp");
    wheels = [...svg.querySelectorAll(".wheel")]; beam = svg.querySelector(".beamPoly"); hatch = svg.querySelector(".hatchLight");
    title = svg.querySelector("#title"); tracks = svg.querySelector("#tracks");
    svg.querySelector(".s-kicker").textContent = opts.title || "";
    const troopLayer = el("g", { id: "troops" }, svg);
    const tg = targets(opts.players.length);
    troops = opts.players.map((name, i) => {
      const s = soldier(i);
      s.name = name; s.target = tg[i];
      s.t.textContent = name;
      s.g.addEventListener("click", () => choose(s));
      troopLayer.appendChild(s.g);
      return s;
    });
    root.querySelector(".skip").onclick = finish;
    root.querySelector(".go").onclick = () => { if (picked && !opts.taken[picked.name]) opts.onPick(picked.name); };
    document.body.appendChild(root);
  }

  /* Ablauf: Jedes Bild wird aus der verstrichenen Zeit berechnet und direkt als SVG-Attribut gesetzt.
     (Keine CSS-Transformationen auf SVG: Die verhält sich in Safari/iPhone anders.) */
  const START_X = -330, DRIVE = 2800, RAMP_AT = 2900, RAMP_DUR = 850, MARCH_AT = 3700, STAGGER = 210, WALK = 2000, WHEEL_R = 22;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const easeOut = (x) => 1 - Math.pow(1 - x, 3);
  const easeInOut = (x) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const setT = (node, v) => node.setAttribute("transform", v);
  let raf = 0, t0 = 0;

  function endTime() { return MARCH_AT + (troops.length - 1) * STAGGER + WALK; }

  function scene(t) {             // t = Millisekunden seit Start; Infinity = Endzustand
    // Fahrzeug fährt ein und bremst weich ab; die Räder rollen passend zur gefahrenen Strecke
    const x = START_X + (EVO_X - START_X) * easeOut(clamp(t / DRIVE));
    const dip = t > DRIVE - 300 && t < DRIVE + 200 ? Math.sin((t - DRIVE + 300) / 500 * Math.PI) * 1.5 : 0;   // leichtes Nicken beim Bremsen
    setT(evo, `translate(${x.toFixed(2)},${(EVO_Y + dip).toFixed(2)})`);
    const roll = (x - START_X) / WHEEL_R * 180 / Math.PI;
    wheels.forEach((w) => setT(w, `rotate(${roll.toFixed(1)} ${w.dataset.cx} 100)`));
    beam.setAttribute("opacity", clamp(t / 600).toFixed(2));
    title.setAttribute("opacity", clamp((t - 200) / 900).toFixed(2));
    // Heckrampe klappt auf, Licht im Innenraum
    const r = clamp((t - RAMP_AT) / RAMP_DUR);
    const swing = r < .8 ? easeInOut(r / .8) * 1.06 : 1.06 - .06 * Math.sin((r - .8) / .2 * Math.PI / 2);   // kleiner Nachfederer
    setT(ramp, `rotate(${(-112 * Math.min(swing, 1.06)).toFixed(1)} 10 100)`);
    hatch.setAttribute("opacity", clamp((t - RAMP_AT) / 500).toFixed(2));
    tracks.setAttribute("opacity", (clamp((t - 600) / DRIVE) * .8).toFixed(2));
    // Soldaten steigen aus und marschieren auf ihren Platz
    const x0 = EVO_X + 12, y0 = EVO_Y + 98, xr = EVO_X - 46, yr = GROUND;
    troops.forEach((s, i) => {
      const p = clamp((t - MARCH_AT - i * STAGGER) / WALK), e = easeInOut(p);
      let px, py;
      if (e < .08) { const k = e / .08; px = x0 - 6 * k; py = y0; }
      else if (e < .32) { const k = (e - .08) / .24; px = x0 - 6 + (xr - x0 + 6) * k; py = y0 + (yr - y0) * k; }
      else { const k = (e - .32) / .68; px = xr + (s.target.x - xr) * k; py = yr + (s.target.y - yr) * k; }
      setT(s.g, `translate(${px.toFixed(2)},${py.toFixed(2)})`);
      s.g.setAttribute("opacity", p <= 0 ? 0 : Math.min(1, e / .08).toFixed(2));
      const walking = p > 0 && p < 1, sw = walking ? Math.sin(t / 360 * Math.PI) * 22 : 0;
      setT(s.legL, `rotate(${sw.toFixed(1)} -3.5 -20)`); setT(s.legR, `rotate(${(-sw).toFixed(1)} 3.5 -20)`);
      setT(s.armL, `rotate(${(-sw).toFixed(1)} -10.5 -38)`);
      if (picked !== s) setT(s.armR, `rotate(${sw.toFixed(1)} 10.5 -38)`);
      setT(s.body, walking ? `translate(0,${(-Math.abs(Math.sin(t / 360 * Math.PI)) * 2).toFixed(2)})` : "");
    });
  }

  function play() {
    t0 = performance.now();
    const tick = (now) => {
      if (ended) return;
      const t = now - t0;
      scene(t);
      if (t >= endTime()) finish(); else raf = requestAnimationFrame(tick);
    };
    scene(0);
    raf = requestAnimationFrame(tick);
  }

  function finish() {
    if (ended) return; ended = true;
    cancelAnimationFrame(raf);
    scene(Infinity);
    root.classList.add("ready");
    root.querySelector(".skip").hidden = true;
    refresh(opts.taken);
  }

  function choose(s) {
    if (!root.classList.contains("ready") || opts.taken[s.name]) return;
    picked = s;
    troops.forEach((x) => {
      x.g.classList.toggle("sel", x === s);
      x.halo.setAttribute("opacity", x === s ? .45 : 0);
      setT(x.armR, x === s ? "rotate(-150 10.5 -38)" : "");   // Salutieren
    });
    root.querySelector(".scene-hint").hidden = true;
    const p = root.querySelector(".scene-pick"); p.hidden = false;
    p.querySelector(".who").textContent = s.name;
    navigator.vibrate && navigator.vibrate(30);
  }

  function refresh(taken) {
    if (!root) return;
    opts.taken = taken || {};
    troops.forEach((s) => {
      const t = !!opts.taken[s.name];
      s.g.classList.toggle("taken", t);
      s.t2.textContent = t ? "gemeldet" : "";
      if (t && picked === s) {
        picked = null; s.g.classList.remove("sel"); s.halo.setAttribute("opacity", 0); setT(s.armR, "");
        root.querySelector(".scene-pick").hidden = true; root.querySelector(".scene-hint").hidden = false;
      }
    });
  }

  function show(o) {
    hide();
    opts = Object.assign({ taken: {}, animate: true }, o);
    picked = null; ended = false;
    build();
    requestAnimationFrame(() => root.classList.add("show"));
    if (opts.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) play(); else finish();
  }

  function hide() {
    cancelAnimationFrame(raf); ended = true;
    if (root) { const r = root; r.classList.add("gone"); setTimeout(() => r.remove(), 600); root = null; }
  }

  window.ART = { TREE, EVO, SOLDIER, GROUND };     // für die anderen Szenen
  window.Antreten = { show, refresh, hide, isOpen: () => !!root };
})();
