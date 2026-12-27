/* TITAN · Le rapport d'un sportif au nom de son coach, le tableau du mois et la liste des personnes à inviter (mission N9, Coach Ultra).
   Pur : ni écran, ni réseau. Tout vient des séances que le sportif partage et des propositions du coach (js/core/coach-analysis.js compte).
   Jamais dans un rapport ni dans le tableau : l'effort ressenti, une note, une douleur, un avis sur la santé. Un rapport circule ; ces mots-là,
   le sportif les a partagés avec son coach, pas avec ceux qui liront le papier. */
(function (root) {
  "use strict";
  const PERIODES = ["mois", "passe", "quatre", "douze"], ENCRE = "#11151C", GRIS = "#5B6472", FILET = "#D5DAE1", BARRE = "#3451B2";
  const cle = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const jour = (c) => { const [a, m, j] = c.split("-").map(Number); return new Date(a, m - 1, j); };
  const plus = (c, n) => { const d = jour(c); d.setDate(d.getDate() + n); return cle(d); };
  const lundi = (c) => plus(c, -((jour(c).getDay() + 6) % 7));

  /** Les jours d'une période, aujourd'hui compris. Les sept premiers jours du mois, c'est le mois d'avant que l'on raconte. */
  function bornes(id, now = new Date()) {
    const auj = cle(now), un = (k) => cle(new Date(now.getFullYear(), now.getMonth() + k, 1));
    if (id === "passe") return { id, du: un(-1), au: plus(un(0), -1) };
    if (id === "quatre" || id === "douze") return { id, du: plus(lundi(auj), id === "quatre" ? -21 : -77), au: auj };
    return { id: "mois", du: un(0), au: auj };
  }
  const premiere = (now = new Date()) => (now.getDate() <= 7 ? "passe" : "mois");
  /** Les six mois que le tableau peut dire, du plus récent au plus ancien. */
  const mois = (now = new Date()) => Array.from({ length: 6 }, (_, k) => { const d = new Date(now.getFullYear(), now.getMonth() - k, 1), fin = cle(new Date(now.getFullYear(), now.getMonth() - k + 1, 0)); return { id: cle(d).slice(0, 7), du: cle(d), au: fin > cle(now) ? cle(now) : fin }; });

  /** Ce que la période contient. seances et propositions : des lectures entières ({ rows, total }) ; une lecture partielle ne rend rien. */
  function resume({ seances, propositions, du, au, now = new Date() }) {
    const a = root.TitanCoachAnalysis.analyse({ sessions: seances, assignments: propositions, from: du, to: au, now: now.toISOString() });
    if (!a?.available || !a.sessionComplete || !a.assignmentComplete) return null;
    const de = a.from, debut = lundi(de), semaines = [];
    for (let s = debut; s <= a.to; s = plus(s, 7)) semaines.push({ lundi: s, minutes: 0, seances: 0 });
    for (const x of seances.rows) {
      const c = new Date(x.date).toISOString().slice(0, 10), s = semaines[Math.floor((Date.parse(c) - Date.parse(debut)) / 604800000)];
      if (!s) continue;
      const une = root.TitanCoachAnalysis.analyse({ sessions: { rows: [x], total: 1 }, assignments: { rows: [], total: 0 }, from: c, to: c, now: now.toISOString() });
      s.seances++; s.minutes += (une.available && une.minutes) || 0;
    }
    return { du: de, au: a.to, seances: a.sessions, minutes: a.minutes, sansDuree: a.missingDuration, jours: a.activeDays, sur: a.due, faites: a.completed, sports: a.sports.map((s) => ({ sport: s.sport, seances: s.sessions, minutes: s.minutes })), semaines };
  }

  /** Le document. mots : tout ce qui s'écrit, déjà en français ; ici, rien ne s'invente. */
  function pdf({ coach, logo = null, mots, bref, texte, semaines = [], duree, sports = [] }) {
    const d = root.TitanPdf.creer({ titre: mots.titre, langue: "fr" });
    d.entete(coach, logo).titre(mots.titre).paragraphe(mots.periode, { discret: true });
    if (String(texte || "").trim()) d.paragraphe(String(texte).trim());
    d.titre(mots.bref, 2).lignes(bref);
    const max = Math.max(0, ...semaines.map((s) => s.minutes));
    if (max > 0 && semaines.length > 1) {
      const H = 96;
      d.ensemble(H + 80).titre(mots.semaines, 2).dessin(H + 34, (g) => {
        const c = g.largeur / semaines.length, large = Math.min(46, c * 0.62);
        g.trait([[0, H + 14], [g.largeur, H + 14]], { couleur: FILET, epais: 0.7 });
        semaines.forEach((s, k) => {
          const h = (s.minutes / max) * (H - 4), x = k * c + c / 2;
          if (s.minutes > 0) { g.rectangle(x - large / 2, H + 14 - h, large, h, BARRE); g.texte(duree(s.minutes), x, H + 9 - h, { aligne: "milieu", taille: semaines.length > 8 ? 7 : 8.5, couleur: ENCRE }); }
          if (semaines.length < 9 || k % 2 === 0) g.texte(s.nom, x, H + 28, { aligne: "milieu", couleur: GRIS });
        });
      });
    }
    if (sports.length) d.titre(mots.sports, 2).lignes(sports);
    return d.paragraphe(mots.source, { discret: true }).octets();
  }

  /** Une case de tableur. Un texte qui commence comme une formule devient du texte. */
  const cellule = (v) => { const s = typeof v === "number" ? String(v).replace(".", ",") : String(v ?? ""), sur = typeof v !== "number" && /^\s*[=+\-@\t\r]/.test(s) ? `'${s}` : s; return `"${sur.replace(/"/g, '""')}"`; };
  const csv = (lignes) => `\uFEFF${lignes.map((l) => l.map(cellule).join(";")).join("\r\n")}\r\n`;
  /** Une ligne par sportif, depuis la lecture commune (titan_coach_board_v1) : days = [jour, sport, séances, minutes, sans durée]. */
  function tableau(sportifs, { du, au }, titres) {
    return csv([titres, ...sportifs.map(({ nom, lu }) => {
      const jours = lu?.days || [], somme = (k) => jours.reduce((n, x) => n + (Number(x[k]) || 0), 0), prevues = (lu?.planned || []).filter((p) => p.planned_date >= du && p.planned_date <= au), de = (...e) => prevues.filter((p) => e.includes(p.status)).length;
      return [nom, somme(2), Math.round(somme(3)), somme(4), new Set(jours.map((x) => x[0])).size, de("accepted", "completed"), de("completed"), de("declined")];
    })]);
  }

  /** Les personnes à inviter, lues dans un texte collé ou un fichier CSV : un nom par ligne, une adresse e-mail si elle y est. Rien n'en part. */
  function personnes(texte) {
    const vus = new Set(), out = [];
    const lignes = String(texte || "").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim()), sep = [";", "\t", ","].map((s) => [s, lignes.slice(0, 5).reduce((n, l) => n + l.split(s).length, 0)]).sort((a, b) => b[1] - a[1])[0]?.[0] || ";";
    lignes.forEach((ligne, i) => {
      const cases = []; let c = "", dans = false;
      for (let k = 0; k < ligne.length; k++) { const x = ligne[k]; if (x === '"') { if (dans && ligne[k + 1] === '"') { c += '"'; k++; } else dans = !dans; } else if (x === sep && !dans) { cases.push(c); c = ""; } else c += x; }
      cases.push(c);
      let email = "";
      // L'adresse peut être seule dans sa case, ou écrite à la suite du nom : « Aya Morel, aya@… », « Aya Morel <aya@…> ».
      const propres = cases.map((x) => x.replace(/[^\s@<>"',;()]+@[^\s@<>"',;()]+\.[a-z]{2,}/i, (a) => { email ||= a; return ""; }).replace(/\s+/g, " ").replace(/^[\s,;<>()]+|[\s,;<>()]+$/g, ""));
      if (!i && !email && propres.some((x) => /^(pr[ée]nom|nom|name|first name|last name|e-?mail|courriel|sportif|athl[eè]te)s?$/i.test(x))) return;
      const nom = propres.filter((x) => x && !/^[\d\s+().-]+$/.test(x)).slice(0, 2).join(" ").slice(0, 80) || email;
      if (!nom || vus.has(`${nom}|${email}`.toLowerCase())) return;
      vus.add(`${nom}|${email}`.toLowerCase());
      out.push({ nom, email });
    });
    return out;
  }

  const api = { PERIODES, bornes, premiere, mois, resume, pdf, tableau, csv, personnes };
  root.TitanCoachRapport = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
