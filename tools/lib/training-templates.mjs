// Printable training logs and their spreadsheet twin (/modele-carnet-entrainement). The CSV uses the columns that the journal import
// reads (js/core/history-migration.js, « TITAN historique v1 »): tests/seo-meta.test.mjs parses the published file with that module.
export const CSV_PATH = "/assets/modeles/carnet-entrainement-titan.csv";
const rows = [
  ["date", "heure", "sport", "durée", "distance", "unité", "ressenti", "note"],
  ["02/11/2026", "18:30", "Course à pied", "0:44:00", "8", "km", "6", "Exemple à effacer : boucle du parc, vent de face au retour"],
  ["04/11/2026", "12:15", "Musculation en salle", "0:55:00", "", "", "7", "Exemple à effacer : squat 3 x 8 à 60 kg"],
  ["07/11/2026", "10:00", "Natation", "0:35:00", "1500", "m", "5", "Exemple à effacer : 60 longueurs en bassin de 25 m"],
];
export const csv = "\ufeff" + rows.map((r) => r.join(";")).join("\r\n") + "\r\n";

/** The same sheet, ready to print: written by tools/build-paper-pdf.mjs from the page itself. */
export const pdfPath = (id) => `/assets/modeles/fiche-${id}.pdf`;
export const sheets = [
  { id: "musculation", short: "Musculation", title: "Fiche de musculation", use: "Une feuille par séance : la charge, puis les répétitions.", meta: ["Date", "Séance"], lines: 16,
    head: ["Exercice", "Série 1", "Série 2", "Série 3", "Série 4", "Repos", "Note"], example: ["Squat", "60 × 8", "60 × 8", "60 × 7", "", "2 min", "Reste à 60"] },
  { id: "course", short: "Course à pied", title: "Carnet de course à pied", use: "Une ligne par sortie, avec l’allure à comparer.", meta: ["Mois", "Objectif"], lines: 16,
    head: ["Date", "Parcours", "Distance", "Temps", "Allure /km", "Ressenti /10", "Note"], example: ["dim. 8", "Canal", "10 km", "55:00", "5:30", "7", "Plat"] },
  { id: "semaine", short: "Tous sports", title: "Carnet multisport", use: "Une ligne par séance, tous sports mélangés.", meta: ["Mois", "Nom"], lines: 16,
    head: ["Date", "Sport", "Durée", "Distance", "Ressenti /10", "Note"], example: ["mar. 3", "Course", "44 min", "8 km", "6", "Vent au retour"] },
];
/** The strength sheet can carry the reader's own exercises: js/public-print.js rewrites it, nothing leaves the page. */
const composer = `<details class="paper-own" data-own hidden><summary>Mettre mes exercices dessus</summary><div>
    <label>Un exercice par ligne<textarea class="asc-input" rows="5" maxlength="700" placeholder="Squat&#10;Développé couché&#10;Tirage horizontal" data-own-names></textarea></label>
    <label>Séries par exercice<select class="asc-input" data-own-sets><option>3</option><option selected>4</option><option>5</option><option>6</option></select></label>
    <p>La feuille se remplit au fur et à mesure. Imprime-la, tes exercices restent sur cet appareil.</p></div></details>`;
const sheet = (s) => `<section class="paper" id="fiche-${s.id}" aria-labelledby="titre-${s.id}">
  <div class="paper-bar"><p>${s.use}</p><div><a class="asc-btn asc-btn-secondary" href="${pdfPath(s.id)}" download>Télécharger le PDF<span class="sr-only"> : ${s.title}</span></a><button type="button" class="pub-link" data-print="${s.id}" hidden>Imprimer<span class="sr-only"> : ${s.title}</span></button></div></div>
  ${s.id === "musculation" ? composer : ""}<div class="paper-sheet" tabindex="0" role="region" aria-label="${s.title}, aperçu de la feuille"><h2 id="titre-${s.id}">${s.title}</h2>
    <p class="paper-meta">${s.meta.map((m) => `<span>${m} :</span>`).join("")}</p>
    <table><thead><tr>${s.head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead>
    <tbody><tr class="paper-example">${s.example.map((c) => `<td>${c}</td>`).join("")}</tr>${`<tr>${s.head.map(() => "<td></td>").join("")}</tr>`.repeat(s.lines)}</tbody></table>
    <p class="paper-foot">Première ligne : exemple. Modèle gratuit, titan-app.fr</p></div></section>`;
export const templateBlock = `<div class="pub-wrap papers" id="modeles">${sheets.map(sheet).join("")}</div>`;
export const templateLinks = `<nav class="papers-choix" aria-label="Choisir une feuille">${sheets.map((s) => `<a class="pub-link" href="#fiche-${s.id}">${s.short}</a>`).join("")}<a class="pub-link" href="${CSV_PATH}" download>Excel (CSV)</a></nav>`;
