/* Gemeinsame Logik für Spieler- und Spielleiter-Seite.
   Das Spiel ist ein Ereignis-Protokoll (Event-Log): jede Aktion wird als Ereignis
   gesendet, jedes Gerät spielt alle Ereignisse in derselben Reihenfolge ab und
   kommt so zum selben Spielstand. */
(function () {
  "use strict";
  const C = window.CONFIG;
  const qs = new URLSearchParams(location.search);
  const ROOM = (qs.get("room") || C.raum).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  const MODE = qs.get("sync") || (C.firebase ? "firebase" : "ntfy");
  const NAMES = C.spieler.slice();
  const PLAYERS = NAMES.filter((n) => n !== C.spielleiter);
  const NBOX = NAMES.length;
  const FINALE = Number.isInteger(C.finaleKaestchen) ? C.finaleKaestchen - 1 : -1;   // Index, -1 = keins

  /* ---------- DOM-Helfer (alles per textContent, nie innerHTML mit Fremddaten) ---------- */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k === "style") el.style.cssText = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const c of kids.flat()) {
      if (c == null || c === false) continue;
      el.append(c instanceof Node ? c : String(c));
    }
    return el;
  }

  /* ---------- Spielregeln ---------- */
  function fresh() {
    return { turn: null, current: null, boxes: {}, votes: {}, online: {}, results: null, step: -1 };
  }
  const isName = (n) => typeof n === "string" && NAMES.includes(n);
  const isPlayer = (n) => isName(n) && n !== C.spielleiter;
  const isBox = (b) => Number.isInteger(b) && b >= 0 && b < NBOX;

  function reduce(S, e, ts) {
    if (!e || typeof e !== "object") return S;
    switch (e.t) {
      case "reset":
        return fresh();
      case "join":
        if (isName(e.by)) S.online[e.by] = ts;
        break;
      case "leave":    // Spielleiter gibt eine Funktion wieder frei (z. B. Handy gewechselt)
        if (isName(e.who)) delete S.online[e.who];
        break;
      case "turn":
        if (S.current == null && (e.who == null || isName(e.who))) S.turn = e.who == null ? null : e.who;
        break;
      case "open":
        if (S.current == null && isBox(e.box) && !S.boxes[e.box] && S.turn && e.by === S.turn &&
            (e.box !== FINALE || doneCount(S) >= NBOX - 1)) {   // Finale erst ganz zum Schluss
          S.boxes[e.box] = { status: "open", by: e.by, openTs: ts };
          S.current = e.box;
          S.votes[e.box] = {};
        }
        break;
      case "vote":     // getippt werden darf sofort ab dem Öffnen
        if (S.current != null && e.box === S.current && isPlayer(e.by) && isName(e.pick)) {
          const rt = Number.isFinite(e.rt) && e.rt >= 0 && e.rt < 3600000 ? Math.round(e.rt) : null;
          S.votes[e.box][e.by] = { pick: e.pick, ts, rt };
        }
        break;
      case "close":
        if (S.current != null && e.box === S.current) {
          S.boxes[e.box].status = "done";
          S.boxes[e.box].closeTs = ts;
          S.current = null;
          S.turn = null;
        }
        break;
      case "cancel":
        if (S.current != null && e.box === S.current) {
          delete S.boxes[e.box]; delete S.votes[e.box];
          S.current = null;
        }
        break;
      case "results":
        if (e.r && Array.isArray(e.r.ranking) && Array.isArray(e.r.boxes)) { S.results = e.r; S.step = 0; }
        break;
      case "step":
        if (S.results && Number.isInteger(e.n)) S.step = Math.max(0, Math.min(e.n, S.results.ranking.length + 1));
        break;
      case "unresults":
        S.results = null; S.step = -1;
        break;
    }
    return S;
  }

  const doneCount = (S) => Object.values(S.boxes).filter((b) => b.status === "done").length;

  /* ---------- Übertragung ---------- */
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }

  function connect(onChange, onConn, onError) {
    let S = fresh();
    const seen = new Set();
    const handle = (e, ts, id) => {
      if (id) { if (seen.has(id)) return; seen.add(id); }
      S = reduce(S, e, ts || Date.now());
      onChange(S, e, ts || Date.now());
    };
    let pub;

    if (MODE === "local") {
      // Nur zum Testen: synchronisiert Tabs im selben Browser.
      const key = "wie-log-" + ROOM, bc = new BroadcastChannel(key);
      const load = () => { try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch (_) { return []; } };
      bc.onmessage = (m) => handle(m.data.e, m.data.ts, m.data.id);
      setTimeout(() => { load().forEach((x) => handle(x.e, x.ts, x.id)); onConn(true); }, 0);
      pub = (e) => {
        const x = { e, ts: Date.now(), id: Math.random().toString(36).slice(2) };
        const l = load(); l.push(x); localStorage.setItem(key, JSON.stringify(l));
        bc.postMessage(x); handle(x.e, x.ts, x.id);
      };
    } else if (MODE === "firebase") {
      const V = "10.12.2", base = "https://www.gstatic.com/firebasejs/" + V + "/";
      let ref;
      const ready = loadScript(base + "firebase-app-compat.js")
        .then(() => loadScript(base + "firebase-database-compat.js"))
        .then(() => {
          const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(C.firebase);
          const db = app.database();
          ref = db.ref("raeume/" + ROOM + "/log");
          db.ref(".info/connected").on("value", (s) => onConn(!!s.val()));
          ref.on("child_added", (s) => { const v = s.val() || {}; handle(v.e, v.ts, s.key); });
        });
      ready.catch(() => onError("Firebase konnte nicht geladen werden. Internet prüfen."));
      pub = (e) => ready.then(() => ref.push({ e, ts: firebase.database.ServerValue.TIMESTAMP }));
    } else {
      const url = "https://ntfy.sh/" + ROOM;
      let es;
      const open = () => {
        es = new EventSource(url + "/sse?since=all");
        es.onopen = () => onConn(true);
        es.onerror = () => onConn(false);
        es.onmessage = (ev) => {
          let o, e;
          try { o = JSON.parse(ev.data); } catch (_) { return; }
          if (o.event !== "message" || typeof o.message !== "string") return;
          try { e = JSON.parse(o.message); } catch (_) { return; }
          handle(e, (o.time || 0) * 1000, o.id);
        };
      };
      open();
      pub = (e) => fetch(url, { method: "POST", body: JSON.stringify(e) }).then((r) => {
        if (r.status === 429) throw new Error("zu viele Nachrichten, kurz warten");
        if (!r.ok) throw new Error("HTTP " + r.status);
      });
    }

    const send = (e) => Promise.resolve().then(() => pub(e)).catch((err) => {
      onError("Senden fehlgeschlagen (" + (err && err.message || err) + "). Bitte nochmal versuchen.");
      throw err;
    });
    return { send, get state() { return S; } };
  }

  /* ---------- Auflösung (wird auf allen Geräten gleich angezeigt) ---------- */
  function fmtPts(p) { return p === 1 ? "1 Punkt" : p + " Punkte"; }
  function fmtAvg(a) { return typeof a === "number" && isFinite(a) ? "Ø " + a.toFixed(1).replace(".", ",") + " s" : ""; }
  function safeEntry(x) {
    return { name: isName(x && x.name) ? x.name : "?", points: Number.isFinite(x && x.points) ? x.points : 0, avg: x && typeof x.avg === "number" ? x.avg : null };
  }

  function revealView(S, me) {
    const R = S.results, ranking = R.ranking.map(safeEntry), P = ranking.length, s = S.step;
    const wrap = h("div", { class: "reveal-view" });

    if (s <= 0) {
      wrap.append(h("div", { class: "rv-intro" },
        h("div", { class: "kicker", text: "Die große Auflösung" }),
        h("h2", { text: "Wer hat seine Kameraden am besten durchschaut?" }),
        h("p", { class: "muted", text: "Wir starten beim letzten Platz …" }),
        h("div", { class: "drum", text: "🥁" })));
      return wrap;
    }

    if (s > P) {
      wrap.append(h("h2", { class: "ov-title", text: "📜 Wer steckte hinter welchem Kästchen?" }));
      const list = h("div", { class: "ov-list" });
      (R.boxes || []).forEach((b) => {
        const right = (Array.isArray(b.richtig) ? b.richtig : []).filter((x) => x && isName(x.name));
        list.append(h("div", { class: "ov-item" },
          h("div", { class: "ov-head" },
            h("span", { class: "ov-box", text: (b.box | 0) === FINALE ? "⭐ Finale" : "Kästchen " + ((b.box | 0) + 1) }),
            h("span", { class: "ov-sol", text: isName(b.loesung) ? b.loesung : "?" })),
          h("p", { class: "ov-text", text: typeof b.text === "string" ? b.text : "" }),
          h("p", { class: "ov-right" },
            h("b", { text: right.length + " / " + PLAYERS.length + " richtig" }),
            right.length ? ": " : ": niemand 🙈",
            right.map((x, k) => h("span", { class: "ov-who" + (x.bonus > 0 ? " fast" : "") },
              (k ? ", " : "") + x.name +
              (x.bonus > 0 ? " ⚡+" + x.bonus : "") +
              (typeof x.rt === "number" ? " (" + (x.rt / 1000).toFixed(1).replace(".", ",") + " s)" : ""))))));
      });
      wrap.append(list);
      return wrap;
    }

    const shown = s;                        // so viele Plätze sind (von hinten) aufgedeckt
    const isShown = (place) => place > P - shown;
    const newest = P - shown + 1;

    const podium = h("div", { class: "podium" });
    [2, 1, 3].forEach((place) => {
      const e = ranking[place - 1];
      if (!e) return;
      const vis = isShown(place);
      podium.append(h("div", { class: "pod pod" + place + (vis ? " vis" : "") + (place === newest ? " fresh" : "") },
        h("div", { class: "pod-name" + (e.name === me && vis ? " me" : ""), text: vis ? e.name : "?" }),
        h("div", { class: "pod-pts", text: vis ? fmtPts(e.points) : "" }),
        h("div", { class: "pod-step" }, h("span", { text: place === 1 ? "🥇" : place === 2 ? "🥈" : "🥉" }))));
    });
    wrap.append(podium);

    const rows = h("div", { class: "rank-list" });
    for (let place = 4; place <= P; place++) {
      if (!isShown(place)) continue;
      const e = ranking[place - 1];
      rows.append(h("div", { class: "rank-row" + (place === newest ? " fresh" : "") + (e.name === me ? " me" : "") },
        h("span", { class: "rk", text: place + "." }),
        h("span", { class: "rn", text: e.name }),
        h("span", { class: "rp", text: fmtPts(e.points) }),
        h("span", { class: "ra", text: fmtAvg(e.avg) })));
    }
    wrap.append(rows);
    return wrap;
  }

  /* ---------- Konfetti ---------- */
  let fxCanvas, fxCtx, parts = [];
  function confetti(big) {
    if (!fxCanvas) {
      fxCanvas = h("canvas", { style: "position:fixed;inset:0;pointer-events:none;z-index:90;width:100%;height:100%" });
      document.body.append(fxCanvas); fxCtx = fxCanvas.getContext("2d");
    }
    const dpr = devicePixelRatio || 1;
    fxCanvas.width = innerWidth * dpr; fxCanvas.height = innerHeight * dpr;
    const cols = ["#e63946", "#f4c95d", "#2a9d6f", "#ffffff", "#4ea8de"], n = big ? 260 : 120, w = fxCanvas.width, H = fxCanvas.height;
    const was = parts.length;
    for (let k = 0; k < n; k++) parts.push({
      x: w / 2 + (Math.random() - .5) * w * .4, y: H * .35, vx: (Math.random() - .5) * 18 * dpr, vy: (-Math.random() * 16 - 4) * dpr,
      s: (4 + Math.random() * 6) * dpr, c: cols[k % cols.length], r: Math.random() * 6, life: 140 + Math.random() * 60, dpr });
    if (!was) requestAnimationFrame(tick);
  }
  function tick() {
    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    parts.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vy += .45 * p.dpr; p.vx *= .99; p.r += .2; p.life--;
      fxCtx.save(); fxCtx.translate(p.x, p.y); fxCtx.rotate(p.r); fxCtx.fillStyle = p.c; fxCtx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); fxCtx.restore(); });
    parts = parts.filter((p) => p.life > 0 && p.y < fxCanvas.height + 40);
    if (parts.length) requestAnimationFrame(tick); else fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
  }

  function snow() {
    const s = h("div", { class: "snow" });
    for (let k = 0; k < 26; k++) s.append(h("span", { text: "❄",
      style: "left:" + Math.random() * 100 + "%;font-size:" + (8 + Math.random() * 12) + "px;animation-duration:" + (8 + Math.random() * 12) + "s;animation-delay:" + (-Math.random() * 20) + "s" }));
    document.body.prepend(s);
  }

  function toast(msg) {
    let t = document.getElementById("toast");
    if (!t) { t = h("div", { id: "toast", class: "toast" }); document.body.append(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 4000);
  }

  window.WIE = { C, ROOM, MODE, NAMES, PLAYERS, NBOX, FINALE, h, connect, doneCount, revealView, confetti, snow, toast, qs };
})();
