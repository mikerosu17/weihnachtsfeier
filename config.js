/* =====================================================================
   ÖFFENTLICHE KONFIGURATION – darf auf GitHub.
   Hier stehen KEINE Lösungen und KEINE Reime (die sind in daten.js).
   ===================================================================== */
window.CONFIG = {
  titel: "Offiziers-Weihnachtsfeier 2026",
  verband: "Jägerbataillon 17",   // steht auf dem Startbildschirm unter dem Abzeichen

  // Alle Offiziere, inkl. Spielleiter. Reihenfolge = Reihenfolge der Vorschläge „Wer zieht?“.
  spieler: [
    "BKdt", "stvBKdt", "S1", "S2", "S3", "S4", "S6",
    "01/2.JgKp", "02/2.JgKp", "TO/KO", "01/StbKp", "02/StbKp", "02/KUKp",
    "01/KPE",
  ],

  // Wer leitet das Spiel und liest die Reime vor? (tippt nicht mit, hat aber das Finale-Kästchen)
  spielleiter: "01/KPE",

  // Das Finale-Kästchen (Nummer) bleibt gesperrt, bis alle anderen geraten sind.
  // Der Spielleiter öffnet es zum Schluss selbst.
  finaleKaestchen: 14,

  // Name des Live-Kanals. Für einen frischen Durchgang (z. B. nach dem Probelauf)
  // einfach eine Ziffer ändern – dann starten alle mit einem leeren Spiel.
  raum: "offz-wer-ist-es-fdbfdcaada",

  // Öffentliche Adresse der Spieler-Seite (für den QR-Code), nach dem GitHub-Upload eintragen.
  spielerUrl: "https://mikerosu17.github.io/weihnachtsfeier/",

  // Firebase-Realtime-Database für die Live-Verbindung (null = ntfy.sh ohne Anmeldung).
  // Diese Werte sind kein Geheimnis: Sie sind dafür gedacht, in Webseiten zu stehen.
  firebase: {
    apiKey: "AIzaSyCoVtKdGC3L9GGVWOFHLjqd3f4V5ZjxjMY",
    authDomain: "weihnachtsfeier-3c54a.firebaseapp.com",
    databaseURL: "https://weihnachtsfeier-3c54a-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "weihnachtsfeier-3c54a",
    storageBucket: "weihnachtsfeier-3c54a.firebasestorage.app",
    messagingSenderId: "532297618228",
    appId: "1:532297618228:web:211474ad2750b715ef4b61",
  },

  // Punkte pro Kästchen: jeder richtige Tipp bekommt "richtig".
  // Die schnellsten Richtigen bekommen zusätzlich den Tempo-Bonus (1., 2., 3., …).
  // Die Zeit läuft ab dem Öffnen des Kästchens.
  punkte: { richtig: 10, tempoBonus: [5, 4, 3, 2, 1] },

  // iPad-Zeichenseite (zeichnen.html): Prüfwert der PIN. Die PIN selbst steht in LIESMICH.md.
  zeichnenPin: "e09b714966641e2a2c15fa7dda0eaf42588dd0f137c0638105763fc2feacbf0e",

  // Fußzeile der Spieler-Seite
  infos: [
    "🎄 Frohe Weihnachten, Kameraden! 🎖️",
  ],
};
