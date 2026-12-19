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

  /* ---------- Spielregeln ----------
     Spiel 1: boxes / votes / turn / current.
     Spiel 2, 3 und Bonusrunde (g = 2, 3, 4): eine Runde nach der anderen.
       round = { g, q, no, stage }   stage: open → closed → top → dist (Spiel 2) bzw. open → closed → solved
       rv[g][q][name] = { pick, rt, ts }
     view = was gerade gezeigt wird (null = Spielbrett von Spiel 1). */
  function fresh() {
    return { turn: null, current: null, boxes: {}, votes: {}, online: {}, first: {},
      view: null, viewTs: 0, round: null, rv: { 2: {}, 3: {}, 4: {} }, solved: { 2: {}, 3: {} },
      standings: {}, overview: null, own: {}, tie: [], finals: {}, codes: {} };
  }
  const VIEWS = ["standing", "overview", "intro", "round", "art", "artists", "final", "code", "end"];
  const isName = (n) => typeof n === "string" && NAMES.includes(n);
  const isPlayer = (n) => isName(n) && n !== C.spielleiter;
  const isBox = (b) => Number.isInteger(b) && b >= 0 && b < NBOX;
  const isObj = (o) => !!o && typeof o === "object";
  const cleanRt = (rt) => Number.isFinite(rt) && rt >= 0 && rt < 3600000 ? Math.round(rt) : null;

  function validPick(S, g, by, pick) {
    if (g === 2) return isName(pick);
    if (g === 3) return pick === "wahr" || pick === "erfunden";
    if (g === 4) return Number.isInteger(pick) && pick >= 1 && pick <= (S.round.count || 0) && S.own[by] !== pick;   // eigene Zeichnung gesperrt
    return false;
  }

  function reduce(S, e, ts) {
    if (!isObj(e)) return S;
    const R = S.round;
    switch (e.t) {
      case "reset":
        return fresh();
      case "join":
        if (isName(e.by)) { S.online[e.by] = ts; if (!S.first[e.by]) S.first[e.by] = ts; }   // first = Anmeldezeitpunkt (Stichentscheid)
        break;
      case "leave":    // Spielleiter gibt eine Funktion wieder frei (z. B. Handy gewechselt)
        if (isName(e.who)) delete S.online[e.who];
        break;

      /* --- Spiel 1 --- */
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
        if (S.current != null && e.box === S.current && isPlayer(e.by) && isName(e.pick))
          S.votes[e.box][e.by] = { pick: e.pick, ts, rt: cleanRt(e.rt) };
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

      /* --- Spiel 2, 3, Bonusrunde --- */
      case "ask":
        if ([2, 3, 4].includes(e.g) && Number.isInteger(e.q) && !(R && R.stage === "open")) {
          S.round = { g: e.g, q: e.q, no: e.no | 0 || e.q + 1, stage: "open", openTs: ts, count: e.count | 0 };
          S.rv[e.g][e.q] = {};
          if (S.solved[e.g]) delete S.solved[e.g][e.q];
          if (e.g === 4) { S.own = isObj(e.own) ? e.own : {}; S.tie = []; }
          S.view = { v: "round" }; S.viewTs = ts;
        }
        break;
      case "pick":
        if (R && R.stage === "open" && e.g === R.g && e.q === R.q && isPlayer(e.by) && validPick(S, R.g, e.by, e.pick))
          S.rv[R.g][R.q][e.by] = { pick: e.pick, ts, rt: cleanRt(e.rt) };
        break;
      case "shut":
        if (R && R.stage === "open" && e.g === R.g && e.q === R.q) R.stage = "closed";
        break;
      case "reopen":   // versehentlich geschlossen
        if (R && R.stage === "closed" && !R.recall) R.stage = "open";
        break;
      case "recall":   // Spiel 3: geschlossene Behauptung für die Auflösung am Schluss noch einmal zeigen
        if (e.g === 3 && !(R && R.stage === "open") && S.rv[3][e.q]) {
          S.round = { g: 3, q: e.q, no: e.no | 0 || e.q + 1, stage: "closed", openTs: ts, count: 0, recall: true };
          S.view = { v: "round" }; S.viewTs = ts;
        }
        break;
      case "solve":    // pts = Punkte pro Spieler in dieser Runde
        if (R && R.stage === "closed" && R.g !== 4 && isObj(e.pts)) {
          S.solved[R.g][R.q] = { pts: e.pts, wahr: e.wahr === true, ts };
          R.stage = R.g === 2 ? "top" : "solved";
        }
        break;
      case "dist":
        if (R && R.g === 2 && (R.stage === "top" || R.stage === "dist")) R.stage = e.back ? "top" : "dist";
        break;
      case "tie":
        if (Array.isArray(e.order)) S.tie = e.order.filter(Number.isInteger).slice(0, 20);
        break;

      /* --- Anzeigen --- */
      case "standing":
        if ([1, 2, 3].includes(e.n) && Array.isArray(e.r)) {
          S.standings[e.n] = e.r.slice(0, 20).map(safeEntry);
          S.view = { v: "standing", n: e.n, k: 0 }; S.viewTs = ts;   // k = wie viele Plätze (von hinten) schon aufgedeckt sind
        }
        break;
      case "view":
        if (e.v == null) S.view = null;
        else if (VIEWS.includes(e.v)) {
          if (e.v === "overview" && Array.isArray(e.boxes)) S.overview = e.boxes;
          if (e.v === "final") {
            if (!e.n) S.finals = {};
            if (isObj(e.e) && Number.isInteger(e.place)) S.finals[e.place] = safeEntry(e.e);
          }
          if (e.v === "code" && !e.n) S.codes = {};
          S.view = { v: e.v, n: e.n | 0, s: e.s | 0, g: e.g | 0 }; S.viewTs = ts;
        }
        break;
      case "rank":     // Zwischenplatzierung: Platz für Platz per Klick
        if (S.view && S.view.v === "standing" && Number.isInteger(e.k)) S.view.k = Math.max(0, Math.min(S.standings[S.view.n].length, e.k));
        break;
      case "code":
        if (isName(e.who) && typeof e.name === "string") S.codes[e.who] = e.name.slice(0, 40);
        break;
    }
    return S;
  }

  const doneCount = (S) => Object.values(S.boxes).filter((b) => b.status === "done").length;

  /* ---------- Übertragung ---------- */
  const scripts = {};   // jede Datei nur einmal laden
  function loadScript(src) {
    return scripts[src] = scripts[src] || new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }

  /* Firebase erlaubt in Feldnamen weder "/" noch "." (Funktionen wie „01/2.JgKp“) und verschluckt leere Listen.
     Darum gehen verschachtelte Werte als Text über die Leitung: { pts: {…} } → { pts: "json:{…}" }. */
  const JS = "json:";
  function pack(e) { const o = {}; for (const k in e) if (e[k] !== undefined) o[k] = e[k] && typeof e[k] === "object" ? JS + JSON.stringify(e[k]) : e[k]; return o; }
  function unpack(e) {
    if (!isObj(e)) return e;
    const o = {};
    for (const k in e) { o[k] = e[k]; if (typeof e[k] === "string" && e[k].startsWith(JS)) { try { o[k] = JSON.parse(e[k].slice(JS.length)); } catch (_) { o[k] = null; } } }
    return o;
  }

  // Ein Ereignis-Protokoll (Raum) öffnen: onEvent(e, ts) für jedes Ereignis, in derselben Reihenfolge auf allen Geräten.
  function openLog(ROOM, onEvent, onConn, onError) {
    const seen = new Set();
    const handle = (e, ts, id) => {
      if (id) { if (seen.has(id)) return; seen.add(id); }
      onEvent(unpack(e), ts || Date.now());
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

    const send = (e) => Promise.resolve().then(() => pub(pack(e))).catch((err) => {
      onError("Senden fehlgeschlagen (" + (err && err.message || err) + "). Bitte nochmal versuchen.");
      throw err;
    });
    return { send };
  }

  function connect(onChange, onConn, onError) {
    let S = fresh();
    const log = openLog(ROOM, (e, ts) => { S = reduce(S, e, ts); onChange(S, e, ts); }, onConn, onError);
    return { send: log.send, get state() { return S; } };
  }

  /* Zeichnungen der Bonusrunde liegen in einem eigenen Raum. Die Handys laden ihn nie.
     bild = { by, img }, bildweg = { by } (löschen). */
  function connectBilder(onChange, onConn, onError) {
    const pics = {};
    const ok = (s) => typeof s === "string" && s.length < 400000 && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s);
    const log = openLog(ROOM.slice(0, 57) + "-bilder", (e) => {
      if (!isObj(e)) return;
      if (e.t === "bild" && isPlayer(e.by) && ok(e.img)) pics[e.by] = e.img;
      else if (e.t === "bildweg" && isName(e.by)) delete pics[e.by];
      else if (e.t === "reset") for (const k in pics) delete pics[k];
      onChange(pics);
    }, onConn || (() => {}), onError || (() => {}));
    return { send: log.send, pics };
  }

  /* Spannung: Nach einem gerade eben eingetroffenen Ereignis erst nach "ms" zeigen (Trommelwirbel),
     bei einem alten Ereignis (Seite neu geladen) sofort. Liefert die verbleibende Wartezeit. */
  const waits = {};
  function suspense(key, ts, ms) {
    if (waits[key] == null) waits[key] = Math.abs(Date.now() - ts) < 5000 ? performance.now() + ms : 0;
    return Math.max(0, waits[key] - performance.now());
  }

  /* ---------- Ranglisten ---------- */
  function fmtPts(p) { return p === 1 ? "1 Punkt" : p + " Punkte"; }
  function safeEntry(x) {
    return { name: isName(x && x.name) ? x.name : "?", points: Number.isFinite(x && x.points) ? x.points : 0,
      delta: x && Number.isInteger(x.delta) ? x.delta : null, tie: x && typeof x.tie === "string" ? x.tie.slice(0, 60) : null };
  }

  /* Übersicht nach Spiel 1: Reim → gemeinter Offizier → wer lag richtig */
  function overviewView(boxes) {
    const list = h("div", { class: "ov-list" });
    (boxes || []).forEach((b) => {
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
            (k ? ", " : "") + x.name + (x.bonus > 0 ? " ⚡+" + x.bonus : "") +
            (typeof x.rt === "number" ? " (" + (x.rt / 1000).toFixed(1).replace(".", ",") + " s)" : ""))))));
    });
    return h("div", { class: "reveal-view" }, h("h2", { class: "ov-title", text: "📜 Wer steckte hinter welchem Kästchen?" }), list);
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

  window.WIE = { C, ROOM, MODE, NAMES, PLAYERS, NBOX, FINALE, h, fresh, reduce, connect, connectBilder, openLog, doneCount, suspense, fmtPts, overviewView, confetti, snow, toast, qs };
})();
