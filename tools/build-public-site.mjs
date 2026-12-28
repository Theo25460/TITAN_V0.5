// TITAN 300 — public site generator: landing, offers and guides on the Ascension design.
// Every claim here must match what the app and the server actually do (see docs/ASCENSION_300.md).
// Usage: node tools/build-public-site.mjs   (rewrites the HTML files listed in PAGES and the sitemap)
import { tools, hub } from "./lib/sports-catalogue.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { playStoreUrl, icon, C, E, SITE, typical, monthsTo, fmtMonths, MASTERY, page, header, breadcrumbTrail, faq, finalCta, cards, TRANSLATIONS, LANGS } from "./lib/public-template.mjs";
import { previewSection } from "./lib/m1-preview.mjs";
import { ecran } from "./lib/public-images.mjs";
import { scene, annee } from "./lib/vitrine.mjs";

/* Server figures quoted by the pages below. They are written once here and tests/coherence-offers.test.mjs compares them with the SQL
   that enforces them (supabase/migrations/20261102090000_coach_seats.sql and 20261117120000_cadence_week_reward.sql). */
const CADENCE_WEEK_CREDITS = 50;

/* ---------- Offers (single source for landing and /titan-plus) ----------
   What each offer gives is read from js/core/offres.js, the matrix the website and the applications read too (tests/offres.test.mjs). A line
   behind a feature flag never reaches a public page: these pages are the same for everyone. */
const OFFRES = createRequire(import.meta.url)("../js/core/offres.js");
const N = (id, offre = "titan_plus") => OFFRES.nombre(id, offre);
const [S1, S2, S3] = OFFRES.SEMAINES;
const FREE = [
  "Journal multisport complet : 260 sports, liste, calendrier, édition, export CSV et JSON",
  "Records avec leur séance source, objectifs datés, récap de la semaine",
  "Bilan simple du mois et de l’année, avec une image à partager",
  `Comparaison de tes ${S1} dernières semaines aux ${S1} d’avant, tous sports ou un sport`,
  "Grades, niveau par sport, jours visés par semaine, collection",
  "Quatre campagnes complètes : 36 chapitres, 4 gardiens",
  "Communauté : amis par consentement, fil, défis sans mise, défis communs, équipe",
  "Personnaliser : cadres, ambiances et cartes gagnés avec tes crédits",
  `${N("routines", "gratuit")} routines, suivi par un coach, profil public (optionnel)`,
];
const PLUS = [
  "Tout le Classique, avec exactement les mêmes règles d’XP et de crédits",
  `Comparaisons sur ${S2} ou ${S3} semaines, tous sports ou un sport`,
  "Bilans mensuels et annuels détaillés par sport, avec calendrier et CSV agrégé",
  `${N("vues")} vues d’analyse privées pour retrouver tes filtres`,
  `${N("routines")} routines nommées au lieu de ${N("routines", "gratuit")}`,
  "Accès temporaire à Aegis, Givre, Aurores et Obsidienne, aussi gagnables gratuitement avec les crédits d’activité",
  // The free Android app shows Google AdMob ads since 2.0; TITAN+ and the coach offers remove them (mobile/src/ads/policy.ts).
  "Aucune publicité avec TITAN+",
];
/* The pieces of the offer, written once: the landing and /titan-plus lay the same sentences out differently. */
const availNow = `<article class="pub-card" data-availability="now"><h3>Pour commencer maintenant</h3><p>Essaie sans compte : ton journal multisport et tes premiers chiffres restent sur cet appareil. Crée ensuite un compte gratuitement pour retrouver tes séances ailleurs. Le journal et ses exports ne demandent pas TITAN+.</p></article>`;
const listing = playStoreUrl();
// Google Play vient en second, et seulement hors de l'application Android (js/play-store.js le montre).
const playSecond = listing ? `<a data-play-store hidden class="asc-btn asc-btn-secondary" href="${listing}" rel="noopener">Google Play</a>` : "";
const playLink = listing ? `<a data-play-store hidden class="asc-btn asc-btn-primary" href="${listing}" rel="noopener">Ouvrir Google Play ${icon("arrow")}</a>` : "";
const availAndroid = `<article class="pub-card" data-availability="android"><h3>Déjà abonné à TITAN+ ?</h3><p>Connecte-toi sur le Web avec le compte TITAN utilisé sur Android. Une fois ton achat confirmé, tu retrouves tes avantages sur ce compte.</p><a class="pub-link" href="/reglages#compte">Vérifier mon abonnement</a></article>`;
const planCoach = `<article class="pub-card" data-plan="coach"><p class="pub-eyebrow">Coach</p><h3>Accompagne ${N("sportifs", "coach")} sportifs.</h3><p class="pub-price">Tarif affiché par Google Play</p><ul><li>${icon("check")}<span>Toi + ${N("sportifs", "coach")} sportifs avec TITAN+ inclus tant qu’ils sont rattachés à toi</span></li><li>${icon("check")}<span>Toute la suite Coach : sportifs suivis, calendrier, séances proposées, messages, check-ins, bilans</span></li><li>${icon("check")}<span>TITAN+ pour toi</span></li></ul></article>`;
const planUltra = `<article class="pub-card" data-plan="coach"><p class="pub-eyebrow">Coach Ultra</p><h3>Accompagne ${N("sportifs", "coach_pro")} sportifs.</h3><p class="pub-price">Tarif affiché par Google Play</p><ul><li>${icon("check")}<span>Toi + ${N("sportifs", "coach_pro")} sportifs avec TITAN+ inclus tant qu’ils sont rattachés à toi</span></li><li>${icon("check")}<span>Exactement la même suite que Coach : tu paies la capacité, pas des fonctions</span></li><li>${icon("check")}<span>TITAN+ pour toi</span></li></ul></article>`;
const seatRule = `Une place TITAN+ est active seulement tant que le sportif accepte le suivi et que l’offre du coach est active ; ensuite le sportif retrouve ses droits personnels, sans rien perdre de son historique. Suivre des sportifs demande une offre Coach : ${N("sportifs", "coach")} avec Coach, ${N("sportifs", "coach_pro")} avec Coach Ultra ; TITAN+ seul ne le permet pas. Être suivi par un coach reste gratuit. Un coach ne voit aucune donnée privée sans le consentement du sportif, pour chaque donnée partagée. Le tarif applicable à ton compte est affiché par Google Play avant tout achat.`;
const planContents = (benefits, label, compact) => {
  const list = `<ul>${benefits.map((t) => `<li>${icon("check")}<span>${t}</span></li>`).join("")}</ul>`;
  return compact ? `<details class="pub-expand"><summary>${label}</summary>${list}</details>` : list;
};
const planFree = (compact = false) => `<article class="pub-card"><p class="pub-eyebrow">Classique</p><h3>${compact ? `260 sports et ${N("routines", "gratuit")} routines` : "Tout ce qui fait progresser."}</h3><p class="pub-price">0 € <small>sans limite de durée</small></p>${planContents(FREE, "Tout ce qui est gratuit", compact)}<a class="asc-btn asc-btn-secondary" href="/onboarding">Commencer gratuitement</a></article>`;
const planPlus = (compact = false) => `<article class="pub-card is-plus"><p class="pub-eyebrow">TITAN+</p><h3>${compact ? `Analyses détaillées et ${N("routines")} routines` : "Du recul sur ta pratique."}</h3><p class="pub-price">Tarif affiché par Google Play</p>${planContents(PLUS, "Ce que TITAN+ ajoute", compact)}${compact ? '<a class="pub-link" href="#concret">Voir les exemples</a>' : ""}<p class="pub-fine">L’abonnement se souscrit uniquement dans l’application Android, avec Google Play, qui affiche le prix avant tout achat.</p></article>`;
const neverChanges = "Pas d’XP en plus, pas de crédits en plus, pas de plafond relevé, pas d’avance sur les gardiens, les classements ou les défis communs. On ne vend pas de progression.";
const offersHtml = `<details class="pub-expand" id="offres"><summary>Ce qui est gratuit, ce que TITAN+ ajoute</summary><p data-availability="now">Journal complet, records, 5 routines et quatre mondes : gratuits. Tes séances restent sur cet appareil jusqu’à la création de ton compte.</p><p data-availability="android">TITAN+ : abonnement disponible sur Android avec Google Play. Aucun paiement sur le site. <a class="pub-link" href="/titan-plus">Comparer les offres</a></p>
  <div class="pub-grid cols-2">${planFree()}${planPlus()}</div><p>${neverChanges}</p>
  <h3>J’accompagne des sportifs</h3><div class="pub-grid cols-2">${planCoach}${planUltra}</div><p>${seatRule}</p></details>`;

/* =====================================================================
   Landing
   ===================================================================== */
const homeFaq = faq([
  ["C’est un journal d’entraînement ou un jeu ?", "Un journal d’abord : tes séances, tes mesures, tes records, avec leur source. La progression (rang, maîtrise, aventure) se nourrit de ces séances réelles. Le jeu donne un fil ; il ne remplace jamais la donnée."],
  ["Comment l’XP est-elle calculée ?", `À partir de l’effort : les minutes de la séance, comptées pleinement jusqu’à 90 puis à moitié, multipliées par l’intensité ressentie. Une séance typique de 45 minutes rapporte environ ${typical.xp} XP. Les plafonds sont les mêmes pour tous : ${E.DAILY_XP_CAP.toLocaleString("fr-FR")} XP par jour et ${E.WEEKLY_XP_CAP.toLocaleString("fr-FR")} par semaine. <a href="/niveaux-et-xp">Toutes les règles</a>.`],
  ["Que se passe-t-il si je fais une pause ?", "Rien ne se perd : ni niveau, ni maîtrise, ni insignes. Tu choisis ta cadence (de 1 à 7 jours actifs par semaine) et tu peux déclarer une semaine en pause. Pas de série qui s’effondre, pas de culpabilité."],
  ["Mes données sont-elles publiques ?", "Non. Tout est privé par défaut. Les amis demandent ton accord, les Moments se partagent un par un, le profil public est désactivé tant que tu ne l’actives pas. Jamais de santé, de poids, de GPS ni de notes dans la Communauté ou sur le profil public."],
  ["Ça marche hors ligne ?", "Oui. Une séance enregistrée sans réseau reste sur ton téléphone et part toute seule au retour de la connexion. L’application s’installe sur l’écran d’accueil."],
  ["Peut-on tricher ?", "Ça ne rapporte rien. Les récompenses sont calculées par le serveur, plafonnées, et une séance saisie plus de 30 jours après sa date rejoint ton historique sans XP. Ton journal reste à toi ; la progression reste équitable."],
]);
const home = page({
  gabarit: "vitrine accueil",
  route: "/",
  /* Search Console (Observatoire, 09–15/11/2026): the visible brand queries are « titan application », « application titan » and « titan app »,
     shared with other products named Titan (team GPS trackers, workout apps, sports clubs). The title therefore says what TITAN is — an
     application de suivi sportif — inside its first 60 characters, so the right person recognises it and the wrong one can skip it. */
  title: "TITAN Ascent — Application de suivi sportif gratuite",
  description: "Essaie TITAN Ascent sans compte. Un journal multisport gratuit pour suivre tes séances et tes records dans 260 sports, avec des niveaux et des défis entre amis.",
  schema: [
    { "@type": "WebApplication", "@id": `${SITE}/#app`, name: "TITAN Ascent", alternateName: "TITAN", url: `${SITE}/`, description: "Journal d’entraînement multisport avec statistiques, records, niveaux et aventures RPG pour 260 sports sur le Web.", inLanguage: "fr-FR", publisher: { "@id": `${SITE}/#organization` }, applicationCategory: "SportsApplication", operatingSystem: "Web, Android, iOS (navigateur)", isAccessibleForFree: true, offers: [{ "@type": "Offer", name: "Classique", price: "0", priceCurrency: "EUR" }, { "@type": "Offer", name: "TITAN+", availability: "https://schema.org/InStock" }] },
    homeFaq.schema,
  ],
  /* Quatre sections, trois écrans et demi au plus (PUB-03) : le produit, tes sports, l'aventure, les questions. Les textes utiles aux
     recherches sont dans la dernière, repliés ; le détail complet vit sur /fonctionnalites, /titan-plus et les guides. */
  body: `<section class="pub-hero" id="produit">
  <div class="pub-wrap"><div class="pub-hero-copy"><h1>Ton sport.<br>Ton ascension.</h1>
    <p class="pub-lead">TITAN Ascent est un journal multisport gratuit. Note une course, une séance de bloc ou de musculation en quelques secondes. Vois ce qui progresse.</p>
    <div><div class="pub-cta"><a class="asc-btn asc-btn-primary" href="/onboarding">Noter ma première séance</a>${playSecond}</div>
    <p class="pub-fine">Gratuit, sans compte pour essayer. <a href="/login">J’ai déjà un compte</a></p></div></div>
    ${scene()}${ecran("/", { tot: true })}</div></section>
  <div class="pub-wrap"><div class="pub-atouts"><span>260 sports</span><span>Fonctionne hors ligne</span><span>Privé par défaut</span><span>Rien à acheter pour progresser</span></div></div>
  ${previewSection()}
  <section class="pub-section" id="aventure"><div class="pub-wrap pub-monde">${annee("fr")}
    <div><h2>Un chrono dans ton journal.<br>Une balise dans la vallée.</h2>
    <p>Ton 10 km en 47:12 rejoint le journal et bat ton record de 49:03. Tes jours de sport allument aussi les balises de quatre mondes.</p>
    <a class="pub-link" href="/aventures-sportives">Découvrir les campagnes ${icon("arrow")}</a></div></div></section>
  <section class="pub-section pub-questions" id="questions"><div class="pub-wrap"><div class="pub-head"><h2>Tes questions</h2></div><div>
    <div class="pub-faq">${homeFaq.rows}</div>
    ${offersHtml}
    <details class="pub-expand" id="details"><summary>Tout ce que fait TITAN, sport par sport</summary>
    <h3>Les mesures par sport</h3>${cards([
      ["weight", "Musculation", "Exercices, séries, charges, répétitions, RIR. Routines réutilisables, progression par exercice et par variante.", "/carnet-musculation"],
      ["run", "Course à pied", "Distance, durée à la seconde, allure et import GPX. Records sur 1, 5, 10, 21,1 et 42,2 km avec la séance source.", "/journal-course-a-pied"],
      ["mountain", "Escalade", "Bloc ou voie, cotations françaises, Fontainebleau et V-scale tenues séparées. Essais et réussites.", "/suivi-escalade"],
      ["wave", "Et 250 autres", "Natation, padel, yoga, sports de combat, ski… Chaque sport a sa famille, ses champs et ses mesures.", "/sports"],
    ], 2)}<p><a class="pub-link" href="/suivi-velo">Vélo, gravel et VTT : le journal vélo ${icon("arrow")}</a><br><a class="pub-link" href="${hub}">Allure, FTP, charges… Découvrir les outils sportifs gratuits ${icon("arrow")}</a></p>
    <h3>Les statistiques et les records</h3><div class="pub-grid cols-2">${[
      ["Est-ce que je progresse ?", "« 5 h 20 sur les 4 dernières semaines, 40 min de plus que les 4 précédentes. »"],
      ["Où va mon temps ?", "« L’endurance occupe 62 % de ton temps sur 12 semaines, puis la force (24 %). »"],
      ["Ma semaine est-elle chargée ?", "« Charge comparable à ta moyenne : rien d’inhabituel. »"],
      ["Mon allure s’améliore-t-elle ?", "« Sur tes sorties de 8 à 12 km, 5:02 /km contre 5:14 il y a deux mois. »"],
      ["Ma force progresse-t-elle ?", "« Squat barre : meilleure série à 85 kg × 5, contre 80 kg × 5 en août. »"],
      ["Je tiens mes jours de sport ?", "« 3 jours actifs sur 3 visés, 6 semaines tenues sur les 8 dernières. »"],
    ].map(([q, a]) => `<div class="pub-q"><strong>${q}</strong><span>${a}</span></div>`).join("")}</div><p class="pub-fine">Exemples de formulations, avec des valeurs fictives. <a href="/progression-sportive">Lire ta progression sportive</a></p>
    <h3>Les grades, l’XP et le niveau par sport</h3>${cards([
      ["crown", "Les grades", `Sept grades, de l’Éclaireur à la Légende. À trois séances de 45 minutes par semaine : Sentinelle en ${fmtMonths(monthsTo(6))}, Gardien en ${fmtMonths(monthsTo(10))}, Titan en ${fmtMonths(monthsTo(25))}.`],
      ["target", "Le niveau par sport", "Dix paliers par sport, qui demandent des heures <strong>et</strong> des semaines de pratique. Référence : 160 heures sur 90 semaines."],
      ["calendar", "Les jours visés", "Tu choisis combien de jours actifs viser. Une semaine en pause ne compte ni pour ni contre toi. Pas de série toxique.", "/motivation-sport"],
      ["compass", "L’aventure", "Quatre mondes, trente-six balises, quatre gardiens qui demandent de la constance plutôt qu’un exploit."],
      ["star", "La collection", "Insignes, jalons, records, titres de saison, cadres de grade : ton parcours, raconté sans rien gonfler."],
      ["shield", "L’équité", "Les mêmes plafonds pour tous, abonnés compris. Une séance saisie plus de 30 jours après sa date entre au journal sans XP."],
    ], 2)}<p><a class="pub-link" href="/niveaux-et-xp">Toutes les règles de progression ${icon("arrow")}</a></p>
    <h3>Les amis, les défis et les coachs</h3>${cards([
      ["send", "Le fil", "Un record, une balise, une belle semaine : tu choisis ce que tes amis voient, un partage à la fois. Ils peuvent t’encourager."],
      ["flag", "Défis sans mise", "Entre amis, en minutes d’effort ou en jours actifs. Aucun crédit en jeu, 90 minutes comptées au plus par jour.", "/defis-sportifs"],
      ["mountain", "Défis communs", "Une saison, un gardien, toute la communauté. Chaque minute d’effort compte pareil, quel que soit le sport."],
      ["group", "Équipe", "Un objectif d’effort hebdomadaire commun, un fil de discussion, sans coût d’entrée."],
      ["shield", "Mon coach", "Le sportif choisit la période, le sport et les détails partagés. Le coach propose, il ne modifie jamais le journal.", "/pour-les-coachs"],
      ["lock", "Privé par défaut", "Amis sur demande acceptée, profil public désactivé, statistiques d’usage liées à ton compte seulement avec ton accord."],
    ], 2)}</details>
  </div></div></section>`,
});
writeFileSync("index.html", home);

/* =====================================================================
   Guides (one template)
   ===================================================================== */
function guide({ route, file, title, h1, eyebrow, description, lead, sections, faqItems, cta = "Noter ma première séance" }) {
  const f = faq(faqItems, "Questions fréquentes");
  const breadcrumb = breadcrumbTrail(route, eyebrow);
  const html = page({
    route,
    title,
    description,
    schema: [f.schema],
    breadcrumb,
    body: `<header class="pub-page-head"><div class="pub-wrap">${breadcrumb.html}<h1>${h1}</h1><p class="pub-lead">${lead}</p>
      <a class="asc-btn asc-btn-primary" href="/onboarding">${cta}</a>
      <nav class="pub-toc" aria-label="Sur cette page">${sections.map(([id, t]) => `<a href="#${id}">${t}</a>`).join("")}</nav>${ecran(route, { tot: true })}</div></header>
      <div class="pub-wrap"><article class="pub-article">${sections.map(([id, t, body]) => `<section id="${id}"><h2>${t}</h2><div class="pub-prose">${body}</div></section>`).join("")}</article></div>
      ${f.html}${finalCta()}`,
  });
  writeFileSync(file, html);
}

guide({
  route: "/niveaux-et-xp",
  file: "niveaux-et-xp.html",
  title: "Niveaux, XP, rangs et maîtrise : les règles de progression TITAN",
  h1: "Les règles<br>de la progression",
  eyebrow: "Progression",
  description: "Comment TITAN calcule l’XP à partir de l’effort, les plafonds, les niveaux, les sept rangs, la maîtrise par sport et la cadence sans série toxique.",
  lead: "Une progression qui a de la valeur doit être lisible, lente là où il faut et identique pour tout le monde. Voici toutes les règles, sans exception cachée.",
  sections: [
    ["xp", "L’XP vient de l’effort", `<p>Chaque séance est convertie en <strong>minutes d’effort</strong> : la durée déclarée (ou estimée prudemment si tu n’as donné qu’une distance), multipliée par l’intensité que tu as ressentie.</p>
      <p class="pub-formula">XP = minutes comptées × (0,6 + 0,08 × ressenti) × 10</p>
      <ul><li>Les <strong>90 premières minutes</strong> comptent pleinement, les 90 suivantes à moitié, au-delà plus rien : une sortie de six heures n’écrase pas une semaine régulière.</li><li>Le <strong>ressenti</strong> va de 1 à 10. Sans ressenti, TITAN prend 5.</li><li>Une séance typique de 45 minutes à un ressenti de 6 rapporte <strong>${typical.xp} XP</strong>.</li></ul>
      <p>Le sport ne change pas la formule : 45 minutes de yoga intense et 45 minutes de course au même ressenti pèsent pareil. C’est ton effort qui compte, pas la discipline. Un <a href="/defis-sportifs">défi entre amis</a> peut compter ce même effort, sans donner d’XP en plus.</p>`],
    ["plafonds", "Des plafonds identiques pour tous", `<div class="pub-table" tabindex="0" role="region" aria-label="Tableau"><table><thead><tr><th>Règle</th><th>Valeur</th></tr></thead><tbody>
      <tr><td>XP maximale par jour</td><td class="num">${E.DAILY_XP_CAP.toLocaleString("fr-FR")}</td></tr><tr><td>XP maximale par semaine</td><td class="num">${E.WEEKLY_XP_CAP.toLocaleString("fr-FR")}</td></tr>
      <tr><td>Crédits</td><td>10 % de l’XP de la séance, plafonnés de la même façon</td></tr><tr><td>Semaine tenue</td><td>${CADENCE_WEEK_CREDITS} crédits, une fois par semaine, à réclamer dans l’application Android lorsqu’elle le propose ; aucune XP</td></tr><tr><td>Séance saisie plus de ${E.HISTORY_DAYS} jours après sa date</td><td>Historique : journal, records et niveau par sport, sans XP</td></tr><tr><td>Abonnés TITAN+</td><td>Exactement les mêmes plafonds</td></tr></tbody></table></div>
      <p>Les récompenses sont calculées par le serveur. Le même envoi répété ne crée pas une seconde récompense. Une séance corrigée met à jour tes analyses ; elle ne redonne pas d’XP.</p>`],
    ["niveaux", "Niveaux et grades", `<p>Le niveau suivant demande <strong>500 × niveau<sup>1,3</sup></strong> XP. Les premiers niveaux arrivent vite pour te mettre en route, les suivants demandent des mois. C’est voulu : un grade doit raconter une histoire.</p>
      <div class="pub-table" tabindex="0" role="region" aria-label="Tableau"><table><thead><tr><th>Grade</th><th>Niveau</th><th>À 3 séances de 45 min par semaine</th></tr></thead><tbody>${C.ranks.map((r) => `<tr><td>${r.name}</td><td class="num">${r.level}</td><td>${r.level === 1 ? "Dès le départ" : monthsTo(r.level) < 1.5 ? "Quelques semaines" : `Environ ${fmtMonths(monthsTo(r.level))}`}</td></tr>`).join("")}</tbody></table></div>
      <p>Les personnages se débloquent avec les niveaux (2 au départ, puis aux niveaux 3, 6, 10 et 15). Les cadres de grade aussi. Rien de tout cela ne s’achète.</p>`],
    ["maitrise", "Le niveau, sport par sport", `<p>Le niveau par sport mesure ton expérience dans <strong>un</strong> sport. Chaque palier demande à la fois des heures de pratique et des semaines différentes : impossible de l’obtenir en un week-end. Toutes les séances comptent, y compris l’historique, parce que ce niveau décrit ton expérience ; il ne rapporte rien.</p>
      <div class="pub-table" tabindex="0" role="region" aria-label="Tableau"><table><thead><tr><th>Palier</th><th>Heures</th><th>Semaines</th></tr></thead><tbody>${MASTERY.map(([n, h, w], i) => `<tr><td>${i + 1}. ${n}</td><td class="num">${h}</td><td class="num">${w}</td></tr>`).join("")}</tbody></table></div><p>Un palier dit ton expérience, pas ta forme du moment. Pour elle, <a href="/progression-sportive">compare des séances qui se ressemblent</a>.</p>`],
    ["cadence", "Tes jours visés, sans série toxique", `<p>Tu choisis combien de <strong>jours actifs</strong> viser chaque semaine, de 1 à 7. Une semaine tenue s’ajoute à ton parcours ; une semaine manquée ne détruit rien. Tu peux déclarer une semaine en pause (vacances, blessure, examens) : elle ne compte ni pour ni contre toi.</p><p>Il n’y a pas de flamme qui s’éteint, pas de compteur remis à zéro, pas de notification culpabilisante. <a href="/motivation-sport">Trouver un rythme qui te motive</a>.</p>`],
    ["decouverte", "Le mode découverte", `<p>Sans compte, TITAN fonctionne sur ton appareil avec les mêmes règles, à titre d’estimation : la progression officielle n’existe que sur un compte. Les séances de découverte peuvent rejoindre un compte créé ensuite. Rien n’est envoyé tant que tu n’as pas de compte.</p>`],
  ],
  faqItems: [
    ["Pourquoi mon ressenti change-t-il l’XP ?", "Parce qu’une heure facile et une heure très dure ne demandent pas le même effort. L’écart reste borné : de ×0,68 à ×1,4. Mentir sur son ressenti ne rapporte presque rien face aux plafonds."],
    ["Les objectifs ou les défis donnent-ils de l’XP ?", "Non. Seules les séances en donnent. Objectifs, défis, Moments et propositions de coach servent à s’organiser, pas à multiplier les récompenses."],
    ["Puis-je perdre un niveau ?", "Non. Un niveau, une maîtrise ou un insigne acquis le restent, même après une longue pause."],
    ["TITAN+ fait-il progresser plus vite ?", `Non. Mêmes formules, mêmes plafonds. Les quatre campagnes sont gratuites. TITAN+ ajoute des comparaisons sur ${S2} ou ${S3} semaines, des bilans, des routines et un accès temporaire à quatre pièces cosmétiques.`],
  ],
});

guide({
  route: "/aventures-sportives",
  file: "aventures-sportives.html",
  title: "Application de sport gamifiée : 4 mondes à explorer | TITAN",
  h1: "Ton sport rallume<br>quatre mondes",
  eyebrow: "Aventure",
  description: "Tes vraies séances font avancer un jeu d’aventure : 4 mondes, 36 balises et 4 gardiens. Campagnes gratuites, sans série à tenir ni avantage à acheter.",
  lead: "Chaque monde compte neuf balises et un gardien. Ce ne sont pas des quêtes à cocher : ce sont tes vraies journées de sport qui les allument.",
  sections: [
    ["principe", "Un jeu qui avance quand tu bouges", `<p>Mardi, tu cours 40 minutes. Jeudi, tu vas à la salle. Tu notes les deux séances dans ton <a href="/journal-entrainement">journal</a>, et ta campagne compte deux jours actifs. Si le chapitre en demandait deux, tu allumes la balise et tu découvres la suite.</p><p>Rester sur l’application ne rapporte rien, et aucun achat ne fait avancer plus vite. Tu veux seulement un journal ? Laisse l’aventure de côté : tes statistiques et tes records n’en dépendent pas.</p>`],
    ["mondes", "Quatre mondes, quatre intentions", `<div class="pub-grid cols-2">${C.worlds.map((w) => `<div class="pub-world" id="${w.id}"><img src="/assets/renaissance/${w.image}-xs.webp" width="480" height="270" alt="" loading="lazy" decoding="async"><span class="pub-tier${w.tier === "plus" ? " plus" : ""}">${w.tier === "plus" ? "TITAN+" : "Gratuit"}</span><h3>${w.name}</h3><p>${w.subtitle}. Gardien : ${w.guardian}.</p></div>`).join("")}</div>
      <p>Les quatre campagnes sont gratuites : la vallée de l’Aube, l’archipel des Marées, les forges d’Obsidienne et la citadelle des Aurores, avec exactement les mêmes règles.</p>`],
    ["balises", "Comment une balise s’allume", `<ol><li>Démarre une campagne, choisis ton chemin : <strong>Rythme</strong> (jours actifs) ou <strong>Journal</strong> (jours avec une note de séance d’au moins 10 caractères).</li><li>Chaque chapitre demande un, deux ou trois jours actifs, enregistrés après son départ.</li><li>Un jour compte une fois, quel que soit le volume : trois séances le même jour valent un jour.</li><li>Quand la mission est remplie, allume la balise : l’insigne rejoint ta collection et le chapitre suivant commence.</li></ol>
      <p>Les chapitres n’expirent pas. Les séances archivées, signalées ou ajoutées plus de 30 jours après leur date ne comptent pas.</p>`],
    ["gardiens", "Les gardiens récompensent la constance", `<p>La cible des nouveaux chapitres est figée au départ selon les 28 derniers jours admissibles. Au neuvième chapitre, le gardien attend <strong>deux à trois jours actifs et 30 à 135 minutes d’effort</strong>, avec <strong>90 minutes au plus par jour</strong>. Les insignes sont les mêmes pour tous, sans record à battre ni échéance. Les chapitres déjà commencés gardent leurs conditions. En mode découverte, le gardien demande toujours trois jours et 150 minutes.</p><p>Tu avances à ton rythme, sans échéance. <a href="/motivation-sport">Trouver un rythme qui tient</a>.</p>`],
    ["expeditions", "Les défis de saison", `<p>Plusieurs fois par an, un défi commun rassemble toute la communauté face à un gardien de saison. Chaque minute d’effort compte pareil, quel que soit ton sport, 90 au plus par jour. Un objectif personnel (par exemple 4 jours et 300 minutes sur la période) donne un titre à garder dans ta collection.</p><p>Tu préfères te mesurer à quelques amis ? <a href="/defis-sportifs">Lance un défi d’une semaine</a>.</p>`],
    ["recompenses", "Des récompenses qui racontent", `<p>Insignes, titres et cadres sont cosmétiques. Ils ne donnent ni XP ni crédits, et ne se perdent pas après une correction de journal ou la fin d’un abonnement.</p>`],
  ],
  faqItems: [
    ["Dois-je faire du sport tous les jours ?", "Non. Les chapitres comptent des jours actifs sans échéance. Tu avances à ton rythme."],
    ["Faire plus de kilomètres accélère-t-il l’aventure ?", "Non. Une balise compte des jours ; le gardien plafonne l’effort à 90 minutes par jour. La constance passe avant l’exploit."],
    ["Que deviennent mes insignes si TITAN+ s’arrête ?", "Ils restent dans ta collection. Les quatre campagnes sont gratuites, sans abonnement."],
  ],
});

guide({
  route: "/comprendre-mes-donnees",
  file: "comprendre-mes-donnees.html",
  title: "Données sportives : mesures, records et estimations | TITAN",
  h1: "Ce que disent<br>vraiment tes chiffres",
  eyebrow: "Données",
  description: "Distance, durée, allure, volume de musculation, cotations, records et estimations : les définitions utilisées par TITAN, leurs sources et leurs limites.",
  lead: "Un chiffre utile a une unité, une source et une limite claire. Voici comment TITAN calcule ce que tu vois dans Progrès, Records et Objectifs.",
  sections: [
    ["sources", "Tout part de tes séances", `<p>Chaque analyse renvoie aux séances qui l’alimentent. Les séances archivées et celles datées dans le futur sont exclues. Une donnée saisie reste une déclaration ; un GPX importé n’est pas une certification.</p>`],
    ["absence", "Une valeur manquante n’est pas un zéro", `<p>Une séance peut avoir une distance sans durée, des séries sans ressenti. TITAN n’invente pas les mesures absentes et indique combien de séances alimentent chaque calcul. Quand une durée doit être estimée pour l’effort (distance seule), l’estimation est signalée comme telle.</p>`],
    ["endurance", "Distance, durée, allure, vitesse", `<div class="pub-table" tabindex="0" role="region" aria-label="Tableau"><table><thead><tr><th>Mesure</th><th>Calcul</th></tr></thead><tbody><tr><td>Durée</td><td>Saisie à la seconde, ou temps de déplacement du GPX</td></tr><tr><td>Allure</td><td>Durée ÷ distance, en min/km</td></tr><tr><td>Vitesse</td><td>Distance ÷ durée, en km/h</td></tr><tr><td>Records de distance</td><td>Séances dont la distance totale est à ±1 % de 1, 5, 10, 21,1 ou 42,2 km</td></tr></tbody></table></div><p>Les records comparent des séances entières : ce ne sont pas des meilleurs segments extraits d’une trace GPS.</p>`],
    ["force", "Séries, charges et volume", `<p>Le volume est la somme des <strong>charges × répétitions</strong> des séries renseignées. Les exercices sont séparés par nom, variante et équipement. Le record de charge affiche les répétitions réellement faites ; TITAN ne fabrique pas de 1RM estimé. Un volume plus grand ne prouve pas, à lui seul, un gain de force.</p><p>Tu notes tes séries sur papier ? Un <a href="/modele-carnet-entrainement">modèle à imprimer</a> a déjà les bonnes colonnes.</p>`],
    ["escalade", "Des cotations qui gardent leur contexte", `<p>Cotations françaises, Fontainebleau et V-scale restent séparées, ainsi que la discipline et le mode d’assurage. Une cotation inconnue reste dans la séance sans recevoir de valeur inventée.</p>`],
    ["courbes", "Courbes, totaux et records", `<p>Une courbe se dessine à partir de trois séances du même sport. Pour dire si tu en fais plus, TITAN compare tes quatre dernières semaines complètes aux quatre d’avant. Une séance ne compte qu’une fois, qu’elle vienne de toi, du GPS, de Santé Connect ou de Garmin. Une séance sans durée ne compte pas dans le temps. Une séance en cours de vérification ne compte pas dans les totaux.</p><p>Un record tombe quand ta séance fait mieux que ta meilleure marque, dans le même sport et pour la même mesure. L’égaler ne suffit pas. <a href="/progression-sportive">Comment savoir si tu progresses</a>.</p>`],
    ["pas", "Pas et calories", `<p>Les pas sont une estimation : un seul nombre par jour, jamais additionné entre deux capteurs. Les kilomètres déduits des pas ne s’ajoutent jamais aux distances de tes séances. TITAN n’affiche pas de calories tant qu’une source fiable ne les fournit pas.</p>`],
    ["effort", "Minutes d’effort", `<p>Les minutes d’effort servent à l’XP, aux défis et à l’équipe : durée comptée (90 minutes pleines, puis à moitié) × intensité ressentie. Elles rendent comparables des sports très différents sans prétendre mesurer ta physiologie.</p>`],
    // La règle dite jusque-là sous le classement (js/app/classement.js) : mêmes parts, mêmes nombres.
    ["classement", "Le classement entre amis", `<p>Le score vaut 100 au plus : la <strong>régularité</strong> compte pour 60 %, le <strong>progrès</strong> pour 40 %. Le volume ne compte pas.</p><p>Régularité : tes jours actifs sur 28 jours, divisés par 12. Douze jours actifs donnent le maximum ; en faire plus ne rapporte rien.</p><p>Progrès : ton effort des 14 derniers jours, comparé aux 14 jours d’avant. Une quinzaine plus calme compte pour zéro, jamais en négatif.</p><p>Les séances suspectes, archivées ou importées de l’historique ne comptent pas. Deux scores égaux partagent le même rang.</p>`],
  ],
  faqItems: [
    ["Mes corrections changent-elles les records ?", "Oui. Records et analyses sont recalculés depuis le journal actuel. Corriger ou archiver une séance met tout à jour."],
    ["TITAN mesure-t-il ma santé ?", "Non. TITAN n’est pas un dispositif médical. Tu peux noter une fréquence cardiaque ou une gêne, si tu l’acceptes. Elles ne sont jamais partagées, et ton poids non plus."],
  ],
});

guide({
  route: "/debuter-titan",
  file: "debuter-titan.html",
  title: "Bien démarrer avec TITAN : 2 minutes et une première séance",
  h1: "Ton premier jour,<br>en deux minutes",
  eyebrow: "Bien démarrer",
  description: "Choisir ses sports et sa cadence, enregistrer une première séance, lire son QG et sa semaine : le guide du premier jour sur TITAN.",
  lead: "Pas besoin de tout configurer. Un sport, une séance, et TITAN sait déjà t’aider.",
  sections: [
    ["accueil", "1. Deux gestes", `<p>Ton sport, puis ta première séance. TITAN ne demande rien d’autre au début. Tes autres sports, tes jours de sport par semaine et ta confidentialité se règlent plus tard, quand tu veux, dans Réglages. Tu peux essayer sans compte : tout reste sur ton appareil, clairement signalé comme découverte.</p>`],
    ["seance", "2. Enregistrer ce que tu as vraiment fait", `<p>Choisis le sport, la date, puis les champs utiles : distance et durée pour une course, exercices et séries en musculation, cotations en escalade. Une durée réelle vaut mieux qu’une distance inventée. Tu laisses ton téléphone au vestiaire ? Note sur une <a href="/modele-carnet-entrainement">feuille à imprimer</a>, puis recopie.</p><p class="pub-note">Sans réseau ? Enregistre quand même : la séance part toute seule au retour de la connexion.</p>`],
    ["qg", "3. Lire ton accueil", `<p>L’accueil montre une seule chose importante à la fois : la prochaine action utile, ta semaine par rapport à tes jours visés, et ce qui a bougé depuis ta dernière visite. Chaque recommandation dit pourquoi elle t’est proposée.</p>`],
    ["semaine", "4. Comprendre ta semaine", `<p>Dans Progrès, le récap répond à des questions concrètes : est-ce que je progresse, où va mon temps, ma semaine est-elle chargée. Chaque réponse cite les séances sur lesquelles elle repose. Une semaine vide n’efface rien : <a href="/motivation-sport">comment garder le rythme</a>.</p>`],
    ["compte", "5. Garder tes séances", `<p>Crée un compte quand tu veux : tes séances de découverte peuvent le rejoindre. Le compte synchronise tes appareils et rend ta progression officielle. Tu peux exporter ou supprimer tes données à tout moment depuis Profil.</p>`],
  ],
  faqItems: [
    ["Combien coûte le premier essai ?", "Rien. L’essai, le journal, les analyses, la progression et quatre campagnes complètes sont gratuits, sans carte bancaire."],
    ["Puis-je installer TITAN sur mon téléphone ?", "Oui. Sur Android, l’application TITAN Ascent est sur Google Play. Sur iPhone, ouvre le site dans Safari, puis « Partager » et « Sur l’écran d’accueil ». Les deux fonctionnent hors ligne."],
  ],
});

guide({
  route: "/pour-les-coachs",
  cta: "Commencer",
  file: "pour-les-coachs.html",
  title: "TITAN pour les coachs : suivi consenti et séances proposées",
  h1: "Un suivi à deux,<br>décidé par le sportif",
  eyebrow: "Coachs et sportifs",
  description: "Invitation privée, accord explicite, périmètre choisi par le sportif, séances proposées. 5 sportifs avec Coach, 15 avec Coach Ultra ; gratuit pour le sportif suivi.",
  lead: "Le coach voit ce que le sportif accepte de partager, propose des séances, et ne touche jamais au journal. Le sportif peut tout arrêter à tout moment.",
  sections: [
    ["invitation", "1. Une invitation à usage unique", `<p>Le coach crée un code privé, valable une fois et pour une durée limitée, et le transmet à son sportif. TITAN ne vérifie pas les qualifications d’un coach : le sportif vérifie à qui il partage.</p><p>Tu accompagnes un club ou une association ? <a href="/partenariats">Découvrir les partenariats TITAN</a>.</p>`],
    ["perimetre", "2. Le sportif choisit le périmètre", `<ul><li>À partir de quelle date ses séances sont visibles.</li><li>Un sport ou tous les sports.</li><li>Les détails techniques (séries, charges, RIR, escalade) ou seulement l’essentiel.</li><li>Ses notes, ou pas.</li></ul><p>Le partage commence uniquement après son accord explicite. Il peut le modifier ou le révoquer à tout moment ; les séances partagées ne sont gardées qu’en mémoire chez le coach.</p>`],
    ["propositions", "3. Des propositions, pas des ordres", `<p>Le coach propose une séance (sport, date, consignes). Le sportif l’accepte ou la décline, puis la relie à la séance réellement faite. Une proposition ne crée jamais d’XP ni de séance à sa place.</p><p>Pour un sportif qui s’entraîne sans téléphone, prends un <a href="/modele-carnet-entrainement">modèle de carnet à imprimer</a>.</p>`],
    ["capacite", "4. Formules et capacité", `<div class="pub-table" tabindex="0" role="region" aria-label="Tableau"><table><thead><tr><th>Formule</th><th>Prix</th><th>Sportifs suivis</th><th>TITAN+ pour les sportifs suivis</th></tr></thead><tbody><tr><td>Coach</td><td>Tarif affiché par Google Play</td><td class="num">5</td><td>Inclus tant que le sportif est rattaché</td></tr><tr><td>Coach Ultra</td><td>Tarif affiché par Google Play</td><td class="num">15</td><td>Inclus tant que le sportif est rattaché</td></tr></tbody></table></div><p>Suivre des sportifs demande une de ces deux offres : ni le Classique ni TITAN+ seul ne le permettent. Le sportif ne paie jamais pour être suivi.</p><p>Coach et Coach Ultra ont exactement la même suite de fonctions : le tarif Ultra achète de la capacité, pas des fonctions en plus. Les offres payantes s’achètent uniquement dans l’application Android, avec Google Play. Les places sont celles de l’offre en cours. En passant de Coach Ultra à Coach, les suivis les plus récents, au-delà de 5, sont mis en pause ; à la fin de l’offre, tous le sont. Rien n’est supprimé ni révoqué ; un suivi en pause reprend de lui-même dès qu’une place se libère ou que l’offre revient.</p>`],
  ],
  faqItems: [
    ["Le coach peut-il modifier mes séances ?", "Non. Il lit le périmètre que tu as choisi et propose des séances. Ton journal ne change que par toi."],
    ["Puis-je retirer seulement mes notes ?", "Oui. Modifie le périmètre sans arrêter le suivi ; les prochaines lectures appliquent tes nouveaux choix."],
    ["Les données de santé sont-elles partagées ?", "Seulement ce que tu choisis : check-in et notes. La fréquence cardiaque et la gêne ne sont jamais envoyées au coach. Le reste du partage porte sur les séances : dates, sports, mesures, durées et, si tu l’acceptes, détails techniques."],
  ],
});

/* ---------- Tarifs ---------- */
const tarifsFaq = faq([
  ["Que se passe-t-il à la fin de TITAN+ ?", `Ton journal, tes analyses de base, ta progression, tes insignes et tes crédits restent. L’accès aux comparaisons sur ${S2} et ${S3} semaines, aux bilans détaillés et à leur CSV agrégé prend fin. Les pièces acquises avec tes crédits restent à toi ; seul l’accès temporaire aux pièces non acquises prend fin. Dans l’application Android, les publicités de la version gratuite s’affichent de nouveau, selon ton choix de consentement.`],
  ["TITAN+ ajoute-t-il des analyses sportives ?", `Oui : la comparaison de ${S2} ou ${S3} semaines complètes avec autant de semaines d’avant, tous sports ou un sport. Sur ${S1} semaines, elle est gratuite. Séances, jours actifs et minutes sont calculés depuis ton historique synchronisé. Le récap, les records et les tendances de base restent gratuits.`],
  ["Que contiennent les bilans TITAN+ ?", "Un bilan mensuel ou annuel réunit tes séances, tes jours actifs, tes minutes, leur répartition par sport et leur calendrier, avec un CSV agrégé. La période courante est provisoire, arrêtée à l’instant du calcul ; la précédente est complète. Les durées estimées sont signalées. Le journal et ses exports CSV et JSON restent gratuits, comme le bilan simple du mois et de l’année dans Progrès. Chaque téléchargement recalcule les données avec ton accès actuel."],
  ["Que sont les vues sauvegardées TITAN+ ?", "Retrouve 10 vues privées de comparaison ou de bilan par compte : seuls le nom et les paramètres sont sauvegardés, puis les données sont recalculées à l’ouverture avec ton accès actuel. À expiration, les vues sont conservées et peuvent être supprimées ; TITAN+ permet de les ouvrir et de les modifier. Tes favoris, ton historique et tes exports de base restent gratuits."],
  ["Les routines au-delà de 5 sont-elles supprimées ?", "Non. Elles restent utilisables. Au-delà de cinq, la création d’une nouvelle routine demande TITAN+ ; tu peux toujours remplacer une routine existante."],
  ["TITAN+ permet-il de suivre des sportifs ?", `Non. Suivre des sportifs demande une offre Coach : ${N("sportifs", "coach")} sportifs avec Coach, ${N("sportifs", "coach_pro")} avec Coach Ultra, avec TITAN+ inclus pour toi et pour eux. Être suivi par un coach est gratuit, avec ou sans abonnement.`],
  ["Comment résilier ?", "Dans ton Profil, ouvre TITAN+ et touche « Résilier » : tes abonnements Google Play s’ouvrent. L’abonnement se souscrit et se résilie dans Google Play, depuis l’application Android ; l’accès reste actif jusqu’à la fin de la période payée. Supprimer ton compte TITAN ne résilie pas l’abonnement."],
  ["Y a-t-il de la publicité ?", "Le site et l’application Web n’affichent aucune publicité. La version gratuite de l’application Android en affiche, après ton choix de consentement et jamais pendant une séance. TITAN+ et les offres Coach n’en affichent aucune."],
]);
// Capacity diagrams describe existing limits, not a fictional application screen.
const capacityMeter = (free, label) => `<div class="pub-benefit-meter" role="img" aria-label="${free} ${label} en Classique, 20 avec TITAN+">${Array.from({ length: 20 }, (_, i) => `<span${i < free ? ' class="is-free"' : ""}></span>`).join("")}</div>`;
const concreteBenefits = `<section class="pub-section" id="concret"><div class="pub-wrap"><div class="pub-head"><h2>Ton entraînement sur la durée</h2></div>
  <article class="pub-card" data-benefit="comparisons"><h3>Qu’est-ce qui change entre deux périodes ?</h3><p class="pub-price">${S2} ou ${S3} <small>semaines complètes</small></p><p>Sur ${S1} semaines, comparer est gratuit. Compare tes séances, tes jours actifs et ton temps de pratique à la période précédente. Choisis tous tes sports ou un seul, puis consulte les semaines et les séances sources.</p><p class="pub-fine">Historique synchronisé, durées estimées signalées. Plus de volume ne signifie pas meilleure performance.</p><a class="pub-link" href="/stats#analyses">Ouvrir les comparaisons</a></article>
  <article class="pub-card" data-benefit="reports"><h3>Garde une vue de ton mois ou de ton année.</h3><p>Consulte tes séances, tes jours actifs et ton temps de pratique, par sport et dans le calendrier. Télécharge le même bilan en CSV agrégé, recalculé au moment de l’export.</p><p class="pub-fine">Période courante provisoire ou période précédente complète, durées estimées signalées. Le journal, ses exports CSV/JSON et le bilan simple du mois et de l’année restent gratuits.</p><a class="pub-link" href="/stats#bilans">Ouvrir mon bilan</a></article>
  <article class="pub-card" data-benefit="views"><h3>Retrouve tes analyses habituelles.</h3><p>Nomme jusqu’à 10 vues de comparaison ou de bilan. Retrouve leurs filtres ; les données sont recalculées à chaque ouverture.</p><p class="pub-fine">Paramètres privés, conservés et supprimables à expiration. Favoris, historique et exports de base restent gratuits.</p><a class="pub-link" href="/stats#vues">Retrouver mes vues</a></article>
  <article class="pub-card" data-benefit="routines"><h3>Garde plusieurs cycles de musculation.</h3><p class="pub-price">5 → 20 <small>routines nommées</small></p>${capacityMeter(5, "routines")}<p>Retrouve tes exercices, séries, charges et répétitions sans reconstruire la séance. Pratique si tu alternes plusieurs programmes.</p><p class="pub-fine">5 emplacements en Classique ; 15 de plus avec TITAN+.</p><a href="/carnet-musculation" class="pub-link">Voir le carnet musculation</a></article>
  <div class="tp-limits">
    <article class="pub-card" data-benefit="worlds"><h3>Les quatre campagnes restent gratuites.</h3><div class="pub-benefit-worlds">${C.worlds.map((w) => `<a href="/aventures-sportives#${w.id}"><img src="/assets/renaissance/${w.image}-xs.webp" width="480" height="270" alt="" loading="lazy" decoding="async"><span>${w.name}</span></a>`).join("")}</div><p>36 chapitres et 4 gardiens accessibles sans abonnement. Même effort, mêmes règles de progression.</p></article>
  </div>
  <aside class="pub-card" id="stats-free"><h3>Tes statistiques restent gratuites.</h3><p>Récap hebdomadaire, historique, records et tendances de volume, d’allure, de force ou d’escalade : les analyses déjà disponibles restent gratuites, avec ou sans TITAN+.</p><a class="pub-link" href="/comprendre-mes-donnees">Comprendre les analyses</a></aside>
</div></section>`;
/* The comparison table: one line of the matrix, one row. The words are here; who gets what is not. */
const PIECES = `Inclus + accès temporaire à ${N("pieces")} pièces`, CAMPAGNES = "4 mondes, 36 chapitres";
const MOTS = {
  comparer: ["Comparer deux périodes de semaines complètes, tous sports ou un sport", { gratuit: `${S1} semaines`, titan_plus: `${S1}, ${S2} ou ${S3} semaines`, coach: `${S1}, ${S2} ou ${S3} semaines` }],
  bilans: ["Bilans mensuels et annuels détaillés (tous les sports, calendrier) et CSV agrégé"],
  vues: ["Vues d’analyse sauvegardées et privées", { gratuit: "Conservation et suppression à expiration" }],
  routines: ["Routines nommées"],
  sportifs: ["Sportifs suivis dans l’espace coach", { coach: `${N("sportifs", "coach")} avec Coach, ${N("sportifs", "coach_pro")} avec Coach Ultra` }],
  places: ["TITAN+ pour les sportifs suivis", { coach: "Inclus tant qu’ils sont rattachés" }],
  pieces: ["Personnaliser (tous les styles gagnables gratuitement)", { gratuit: "Inclus", titan_plus: PIECES, coach: PIECES }],
  sansPub: ["Publicité", { gratuit: "Aucune sur le site. Google AdMob dans l’application Android, après ton choix de consentement", titan_plus: "Jamais", coach: "Jamais" }],
  journal: ["Journal, 260 sports, export CSV et JSON"],
  records: ["Records, objectifs, récap hebdomadaire"],
  analyses: ["Analyses de base, tendances et historique"],
  bilanSimple: ["Bilan simple du mois et de l’année, avec image à partager"],
  progression: ["Grades, niveau par sport, jours visés, collection"],
  campagnes: ["Campagnes d’aventure", { gratuit: CAMPAGNES, titan_plus: CAMPAGNES, coach: CAMPAGNES }],
  communaute: ["Communauté, défis entre amis et défis communs, équipe"],
  etreSuivi: ["Être suivi par un coach"],
  profil: ["Profil public et images à partager"],
  xp: ["XP, crédits, plafonds", { gratuit: "Identiques", titan_plus: "Identiques", coach: "Identiques" }],
};
const lignesOffre = (groupe) => OFFRES.lignes(groupe).map(({ id, acces }) => {
  const [nom, dit = {}] = MOTS[id];
  // Coach and Coach Ultra share a column: a line that tells them apart has to say so in words.
  if (acces.coach !== acces.coach_pro && !dit.coach) throw new Error(`offres: ${id} differs between the two coach offers`);
  return [nom, ...["gratuit", "titan_plus", "coach"].map((o) => dit[o] ?? (acces[o] === true ? "Inclus" : acces[o] ? String(acces[o]) : "—"))];
});
/** Ce qui ne s'adresse qu'à une personne sans compte sur cet appareil : js/passage.js le retire aux autres. */
const inconnu = (html) => html.replace(/<(a|article|section|div|p)\b/, "<$1 data-sans-compte");
writeFileSync(
  "titan-plus.html",
  page({
    route: "/titan-plus",
    gabarit: "offre",
    title: "TITAN+ : abonnement, avantages et comparatif des offres",
    description: "Compare les offres TITAN. Le journal reste gratuit. Avec TITAN+, passe à 20 routines et compare jusqu’à 26 semaines. Abonnement sur Android via Google Play.",
    schema: [tarifsFaq.schema, { "@type": "Product", name: "TITAN+", description: `Abonnement optionnel : comparaisons sur ${S2} et ${S3} semaines, bilans avec CSV agrégé, routines et cosmétiques, sans avantage de progression.`, brand: { "@type": "Brand", name: "TITAN" }, offers: { "@type": "Offer", availability: "https://schema.org/InStock", url: `${SITE}/titan-plus` } }],
    styles: ["/css/titan/offre.css?v=1"],
    header: header("/titan-plus", { attrs: " data-sans-compte", connu: "Ouvrir TITAN" }),
    body: `<header class="pub-page-head tp-head"><div class="pub-wrap"><h1>TITAN+</h1><p class="pub-lead">Compare jusqu’à 26 semaines d’entraînement, détaille tes bilans et garde 20 routines. Le journal, les records et le bilan simple de l’année restent gratuits.</p><div class="tp-head-actions">${inconnu(playLink)}<a data-avec-compte class="asc-btn asc-btn-primary" href="/profile#titan-plus">Voir mon offre ${icon("arrow")}</a><a class="pub-link" href="#comparer">Comparer les offres</a></div><div class="tp-free" data-sans-compte><a class="pub-link" href="/onboarding">Commencer gratuitement ${icon("arrow")}</a></div><p class="pub-fine" data-avec-compte>Ton profil montre si TITAN+ est actif, et jusqu’à quand.</p><p class="pub-fine" data-sans-compte>Abonne-toi dans l’application Android. Google Play indique le prix avant confirmation. Aucun achat sur le site.</p><p class="pub-fine tp-cretes">Exemple : 26 semaines devant, les 26 précédentes derrière.</p></div></header>
      <section class="pub-section tp-offers"><div class="pub-wrap">
        <div class="pub-head"><h2>Classique ou TITAN+</h2></div>
        <div class="tp-plans">${planFree(true).replace(/<a class="asc-btn/, '<a data-sans-compte class="asc-btn')}${planPlus(true)}</div>
        <aside class="tp-never" aria-label="Ce que TITAN+ ne change jamais">${icon("shield")}<div><h3>Ce que TITAN+ ne change jamais</h3><p>${neverChanges}</p></div></aside>
        <div class="pub-head tp-sub"><h2>Coach ou Coach Ultra</h2><p class="pub-lead">La même suite d’outils : seule la capacité change.</p></div>
        <div class="tp-plans is-coach">${planCoach}${planUltra}</div>
        <p class="pub-fine tp-seat">${seatRule}</p>
        <div class="pub-head tp-sub" data-sans-compte><h2>Accès sur le Web</h2></div>
        <div class="tp-avail" data-sans-compte>${availNow}${availAndroid}</div>
      </div></section>
      ${concreteBenefits}
      <section class="pub-section" id="comparer"><div class="pub-wrap"><div class="pub-head"><h2>Les offres en détail</h2><p class="pub-lead">D’abord ce qu’un abonnement ajoute, ensuite tout ce qui reste identique.</p></div><div class="pub-table tp-compare" tabindex="0" role="region" aria-label="Tableau"><table role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Fonction</th><th role="columnheader" scope="col">Classique</th><th role="columnheader" scope="col">TITAN+</th><th role="columnheader" scope="col">Coach, Coach Ultra</th></tr></thead>${[
        ["Ce qu’un abonnement ajoute", "is-added", lignesOffre("ajoute")],
        ["Ce qui reste identique, avec ou sans abonnement", "is-same", lignesOffre("identique")],
      ].map(([group, tone, rows]) => `<tbody role="rowgroup" class="${tone}"><tr role="row" class="tp-group"><th role="columnheader" scope="colgroup" colspan="4">${group}</th></tr>${rows.map(([a, b, c, d]) => `<tr role="row"${b === c && c === d ? ' class="tp-all"' : b.length > 30 ? ' class="tp-long"' : ""}><th role="rowheader" scope="row">${a}</th><td role="cell" data-label="Classique">${b}</td><td role="cell" data-label="TITAN+">${c}</td><td role="cell" data-label="Coach">${d}</td></tr>`).join("")}</tbody>`).join("")}</table></div></div></section>
      ${tarifsFaq.html}${inconnu(finalCta({ discret: true }))}`,
  }),
);

/* ---------- Fonctionnalités ---------- */
const featFaq = faq([
  ["Qu’est-ce qui est gratuit ?", "Le journal, les analyses de base, le bilan simple du mois et de l’année, les records, les objectifs, la progression, quatre campagnes, la Communauté, l’Atelier et cinq routines. Être suivi par un coach est gratuit aussi."],
  ["TITAN est-il une application mobile ?", "Oui, de deux façons. Sur Android, installe l’application TITAN Ascent depuis Google Play. Sur iPhone et sur ordinateur, installe le site depuis ton navigateur : il s’ouvre alors comme une application. Dans les deux cas, tes séances s’enregistrent aussi hors ligne."],
  ["Mon coach voit-il mon journal automatiquement ?", "Non. Le partage commence après ton accord explicite, sur le périmètre que tu choisis, et se révoque à tout moment."],
]);
writeFileSync(
  "fonctionnalites.html",
  page({
    route: "/fonctionnalites",
    gabarit: "vitrine",
    title: "Fonctionnalités : journal, statistiques, progression | TITAN",
    description: "Tout ce que fait TITAN : journal de 260 sports, récap hebdomadaire, records sourcés, objectifs, rang et maîtrise, aventure, communauté, coaching et confidentialité.",
    schema: [featFaq.schema],
    body: `<header class="pub-page-head"><div class="pub-wrap"><h1>De ta première séance<br>à ton prochain record.</h1><p class="pub-lead">Choisis ton sport, note ton effort et retrouve dans Progrès la séance qui a fait la différence.</p><div class="pub-cta"><a class="asc-btn asc-btn-primary" href="/onboarding">Noter ma première séance</a><a class="asc-btn asc-btn-ghost" href="/#essayer">Voir un exemple</a></div>${ecran("/fonctionnalites", { tot: true })}</div></header>
      <section class="pub-section pub-chapitre"><div class="pub-wrap">${ecran("/fonctionnalites#noter")}<div class="pub-head"><h2>Noter une séance</h2></div>${cards([
        ["plus", "Séance", "260 sports, champs adaptés à chacun, durée à la seconde, séries détaillées, import GPX, brouillon conservé.", "/suivi-sportif"],
        ["layers", "Routines", "Mémorise tes séances de musculation et recharge-les en un geste."],
        ["offline", "Hors ligne", "Une séance sans réseau reste sur l’appareil et se synchronise toute seule."],
      ])}</div></section>
      <section class="pub-section pub-chapitre"><div class="pub-wrap">${ecran("/fonctionnalites#comprendre")}<div class="pub-head"><h2>Progrès</h2></div>${cards([
        ["chart", "Statistiques et bilans", "Récap hebdomadaire, bilans du mois et de l’année à partager, comparaison honnête avec tes périodes habituelles, questions qui répondent.", "/comprendre-mes-donnees"],
        ["journal", "Séances", "Recherche, familles, calendrier, détail, comparaison avec la séance précédente, correction, archive, export.", "/journal-entrainement"],
        ["star", "Records", "Par sport, avec la séance source, le contexte et l’historique des améliorations."],
      ])}<a class="pub-link" href="/progression-sportive" style="margin-top:20px">Comment lire ta progression sportive ${icon("arrow")}</a></div></section>
      <section class="pub-section pub-chapitre"><div class="pub-wrap">${ecran("/fonctionnalites#prevoir")}<div class="pub-head"><h2>Planifier ta semaine</h2></div>${cards([
        ["calendar", "Planning", "Ta semaine sport par sport ; l’accueil te rappelle ce qui est prévu aujourd’hui."],
        ["flag", "Objectifs", "Séances, jours, minutes ou kilomètres sur une période, avec projection de rythme."],
      ], 2)}</div></section>
      <section class="pub-section pub-chapitre"><div class="pub-wrap">${ecran("/fonctionnalites#aventure")}<div class="pub-head"><h2>Grades, niveaux, aventure</h2></div>${cards([
        ["crown", "Niveau et grades", "Sept grades, une progression longue et identique pour tous.", "/niveaux-et-xp"],
        ["target", "Niveau par sport", "Dix paliers, en heures et en semaines.", "/niveaux-et-xp#maitrise"],
        ["compass", "Aventure", "Quatre mondes, gardiens, défis de saison.", "/aventures-sportives"],
        ["sparkle", "Personnaliser", "Cadres, ambiances de carte et styles d’image, gagnés avec les crédits de tes séances."],
      ], 4)}</div></section>
      <section class="pub-section pub-chapitre"><div class="pub-wrap">${ecran("/fonctionnalites#ensemble")}<div class="pub-head"><h2>Communauté</h2></div>${cards([
        ["send", "Fil", "Partage un record ou une belle semaine avec tes amis, une chose à la fois."],
        ["flag", "Défis", "Sans mise, en minutes d’effort ou en jours actifs.", "/defis-sportifs"],
        ["group", "Équipe", "Objectif d’effort commun et discussion."],
        ["qr", "Profil public", "Une carte d’athlète optionnelle, avec lien privé et QR code."],
        ["share", "Images", "Record, semaine ou séance en image, créée sur ton appareil."],
      ])}</div></section>
      <section class="pub-section pub-chapitre"><div class="pub-wrap">${ecran("/fonctionnalites#coach")}<div class="pub-head"><h2>Mon coach</h2></div>${cards([
        ["shield", "Suivi par un coach", "Partage consenti et propositions de séances.", "/pour-les-coachs"],
        ["group", "Coach à ton tour", "Avec une offre Coach, suis 5 ou 15 sportifs ; ton espace montre qui attend une réponse.", "/pour-les-coachs#capacite"],
      ], 2)}</div></section>
      <section class="pub-section pub-chapitre"><div class="pub-wrap">${ecran("/fonctionnalites#confiance")}<div class="pub-head"><h2>Tes données t’appartiennent</h2></div>${cards([
        ["lock", "Privé par défaut", "Profil privé, amis sur demande acceptée, profil public désactivé."],
        ["eye", "Statistiques d’usage", "Liées à ton compte seulement avec ton accord, sans santé, poids, GPS ni notes."],
        ["download", "Export", "Toutes tes données en JSON, ton journal en CSV, à tout moment."],
        ["trash", "Suppression", "Ton compte et ses données, définitivement, depuis Profil."],
      ], 4)}</div></section>
      ${featFaq.html}${finalCta()}`,
  }),
);

/* ---------- Sitemap (public, indexable pages only) ---------- */
const INDEXABLE = [
  [hub, 0.8], ...tools.map(t => [t.path, 0.7]),
  ["/", 1.0],
  ["/fonctionnalites", 0.9],
  ["/titan-plus", 0.9],
  ["/niveaux-et-xp", 0.8],
  ["/aventures-sportives", 0.8],
  ["/comprendre-mes-donnees", 0.7],
  ["/debuter-titan", 0.8],
  ["/pour-les-coachs", 0.8],
  ["/sports", 0.7],
  ["/suivi-sportif", 0.7],
  ["/journal-entrainement", 0.7],
  ["/journal-course-a-pied", 0.7],
  ["/carnet-musculation", 0.7],
  ["/calcul-volume-musculation", 0.6],
  ["/suivi-escalade", 0.7],
  ["/cotations-voies-escalade", 0.7],
  ["/modele-carnet-entrainement", 0.7],
  ["/alternative-strava", 0.7],
  ["/suivi-velo", 0.7],
  ["/progression-sportive", 0.6],
  ["/motivation-sport", 0.6],
  ["/defis-sportifs", 0.6],
  ["/changelog", 0.4],
  ["/service", 0.4],
  ["/partenariats", 0.4],
  ["/legal_privacy", 0.3],
  ["/legal_cgu", 0.3],
  ["/legal_mentions", 0.3],
  ["/legal_hub", 0.2],
  ["/regles-communaute", 0.3],
  ["/supprimer-mon-compte", 0.3],
];
// English and German translations (tools/build-public-i18n.mjs): listed after the French pages, with the priority of their source.
const priorityOf = new Map(INDEXABLE);
for (const lang of LANGS.filter((l) => l !== "fr")) {
  for (const [source, alternates] of Object.entries(TRANSLATIONS)) INDEXABLE.push([alternates[lang], priorityOf.get(source)]);
}
// lastmod: the day the main text of a page last changed (tools/update-page-dates.mjs, checked by tests/seo-meta.test.mjs). Never the
// build date, never one date for all: a page without a known change has none.
const DATES = JSON.parse(readFileSync(new URL("./data/page-dates.json", import.meta.url), "utf8"));
const lastmod = (r) => (DATES[r]?.date ? `<lastmod>${DATES[r].date}</lastmod>` : "");
writeFileSync(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${INDEXABLE.map(([r, p]) => `  <url><loc>${SITE}${r}</loc>${lastmod(r)}<priority>${p.toFixed(1)}</priority></url>`).join("\n")}\n</urlset>\n`,
);
console.log("Public site v300: accueil, tarifs, fonctionnalités, 5 guides et sitemap générés.");
