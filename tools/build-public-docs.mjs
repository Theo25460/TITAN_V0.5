// TITAN 300 — public documents: privacy, terms, legal notice, trust centre, help, changelog, sports
// catalogue, partnerships, sport-specific guides and the 404 page. Same template as build-public-site.mjs.
// Legal texts describe the product as it works in v300; a legal review is still recommended before a
// commercial launch (identity fields of the publisher cannot be invented and are kept as published).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { toolsFor } from "./lib/sports-pages.mjs";
import { docSide, ecran, precharge } from "./lib/public-images.mjs";
import { sportif, sportifPrecharge } from "./lib/vitrine.mjs";
import { createRequire } from "node:module";
import vm from "node:vm";
import { grades, gradeLookup, routeGrades, routeGradeLookup, volumeTool } from "./lib/public-calculators.mjs";
import { CSV_PATH, csv, templateBlock } from "./lib/training-templates.mjs";
import { icon, SITE, E, typical, page, breadcrumbTrail, faq, finalCta, cards, esc } from "./lib/public-template.mjs";
import { previewSection, EXAMPLES } from "./lib/m1-preview.mjs";
import { CREDITS_LANGUES } from "./carte/credits.mjs";
import { ETAT, editeur, hebergeur, mediateurCgu, vendeurCgu, SIGNALEMENT_HEURES } from "./lib/etat-commercial.mjs";

const UPDATED = "5 octobre 2026";
const SUPPORT = "titanteam.app@gmail.com";
const MAIL = `<a href="mailto:${SUPPORT}">${SUPPORT}</a>`;
const AGE = ETAT.age; // âge minimum et âge de la publicité : tools/content/etat-commercial.json
const LECTURE = SIGNALEMENT_HEURES;
/** Les sportifs suivis de chaque offre : la matrice que le site et l'application lisent aussi. */
const SUIVIS = createRequire(import.meta.url)("../js/core/offres.js").NOMBRES.sportifs;

/** Le gabarit « texte légal » : le texte, et à côté les documents voisins et l'écran du produit dont il parle. */
const doc = ({ route, file, title, h1, description, ref, body, nav = "", indexable = true, updated = UPDATED }) =>
  writeFileSync(
    file,
    page({
      route,
      title,
      description,
      indexable,
      gabarit: "legal",
      body: `<header class="pub-page-head"><div class="pub-wrap"><h1>${h1}</h1>${ref ? `<p class="pub-fine">${ref} · mise à jour le ${updated}</p>` : ""}</div></header>
        <div class="pub-wrap pub-doc-page"><div class="pub-doc">${body}</div>${docSide(route, { nav, reglages: "Régler ma confidentialité" })}</div>`,
    }),
  );
const legalNav = `<nav class="pub-toc" aria-label="Documents"><a href="/legal_privacy">Confidentialité</a><a href="/legal_cgu">Conditions d’utilisation</a><a href="/legal_mentions">Mentions légales</a><a href="/legal_hub">Centre de confiance</a><a href="/regles-communaute">Règles de la communauté</a><a href="/supprimer-mon-compte">Supprimer mon compte</a></nav>`;
const table = (head, rows) => `<div class="pub-table" tabindex="0" role="region" aria-label="Tableau"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

/* ---------------------------------------------------------------- Privacy */
doc({
  route: "/legal_privacy",
  file: "legal_privacy.html",
  title: "Politique de confidentialité | TITAN",
  h1: "Politique de confidentialité",
  eyebrow: "Confiance",
  description: "Quelles données TITAN traite, pourquoi, combien de temps, qui peut les voir et comment exercer tes droits. Privé par défaut, sans publicité sur le site.",
  ref: "Version 35",
  updated: "29 décembre 2026",
  nav: legalNav,
  body: `<h2>1. En bref</h2>
<ul><li>TITAN est <strong>privé par défaut</strong> : ton journal, tes notes et tes statistiques ne sont visibles que par toi tant que tu n’en décides pas autrement.</li><li>Nous ne vendons aucune donnée. <strong>Aucune publicité n’est chargée sur le site web</strong>, mais la version gratuite de l’application Android affiche des publicités Google AdMob : seulement après ta réponse au formulaire de consentement de Google, jamais pendant une séance, et jamais avec TITAN+ ou une offre Coach.</li><li>Les statistiques d’usage ne sont liées à ton compte qu’avec ton accord ; tu peux les refuser entièrement.</li><li>Tu peux <strong>exporter</strong> ou <strong>supprimer</strong> toutes tes données depuis Profil, à tout moment.</li></ul>
<h2>2. Responsable du traitement</h2>
<p>L’équipe TITAN, projet indépendant porté par Théo et son cofondateur. Contact pour toute question ou demande liée à tes données : <a href="mailto:titanteam.app@gmail.com">titanteam.app@gmail.com</a>.</p>
<h2>3. Données traitées et finalités</h2>
<div class="pub-table" tabindex="0" role="region" aria-label="Tableau"><table><thead><tr><th>Catégorie</th><th>Données</th><th>Pourquoi</th><th>Base légale</th></tr></thead><tbody><tr><td>Compte</td><td>E-mail, identifiant, nom affiché, personnage choisi ; si tu te connectes avec Google, le nom et l’adresse e-mail que Google transmet ; la tranche d’âge que tu déclares (13 ou 14 ans, ou ${AGE.publicite} ans ou plus), la version des conditions que tu acceptes, et leurs dates</td><td>Créer le compte, te connecter, t’afficher, respecter l’âge minimum</td><td>Exécution du service</td></tr><tr><td>Journal sportif</td><td>Sport, date, mesures (distance, durée, séries, charges, cotations), ressenti, notes, statistiques d’un fichier de montre importé, GPX, TCX ou FIT (son tracé n’est gardé que si tu le demandes). Si tu importes ton historique dans l’application Android à partir du fichier activities.csv d’un export Strava : pour chaque ancienne séance, la date, le sport, la durée, la distance et l’identifiant de l’activité, qui évite de l’importer deux fois (le fichier est lu sur ton téléphone et n’est pas envoyé)</td><td>Journal, records, analyses, progression</td><td>Exécution du service, à ton initiative</td></tr><tr><td>Données de santé (facultatives)</td><td>La fréquence cardiaque, moyenne d’une séance ou de chaque point d’une trace que tu gardes, la gêne notée avant et après, le check-in hebdomadaire (fatigue, énergie, sommeil, motivation) ; ton accord ou ton refus, avec sa date</td><td>Te les montrer dans ton journal ; montrer à ton coach le check-in que tu choisis</td><td>Consentement explicite, demandé à part, retirable à tout moment</td></tr><tr><td>Pas du téléphone (Android, iPhone)</td><td>Le compteur de pas TITAN lit le capteur de ton téléphone (Android : autorisation « activité physique » ; iPhone : accès « Mouvements et forme », sans Apple Santé). Les nombres de pas par jour restent sur ton téléphone ; aucun pas du compteur TITAN n’est envoyé à nos serveurs</td><td>Afficher tes pas et ton historique sur ton téléphone</td><td>Consentement (tu actives le compteur, tu peux le couper)</td></tr><tr><td>Santé Connect (Android)</td><td>Si tu la connectes : un nombre de pas par jour et, pour les séances d’exercice que tu choisis d’importer (une par une sur les sept derniers jours, ou toutes celles d’une période de 30 jours au plus quand tu demandes une reprise et la confirmes), le type d’exercice, le début et la fin ; le titre est affiché sur ton téléphone sans être envoyé. TITAN ne lit ni le rythme cardiaque, ni le sommeil, ni les calories, ni le poids, ni la position, et n’écrit rien dans Santé Connect</td><td>Afficher tes pas sur tous tes appareils (ils ne donnent ni XP ni crédit) et ajouter à ton journal les séances que tu as choisies</td><td>Consentement, retirable à tout moment</td></tr><tr><td>Garmin</td><td>Si tu connectes Garmin : identifiant Garmin lié à ton compte, jetons d’accès chiffrés, résumés de tes activités (sport, date, durée, distance). Si tu autorises séparément les pas Garmin lorsqu’ils sont disponibles, TITAN reçoit aussi le total par jour et la période du relevé. Aucun rythme cardiaque ni donnée de sommeil ou de santé continue n’est conservé</td><td>Ajouter tes activités Garmin à ton journal une seule fois et, si tu le choisis, faire progresser les Sentiers du Titan à partir de tes pas vérifiés</td><td>Consentement, retirable à tout moment (TITAN se retire aussi chez Garmin)</td></tr><tr><td>Position (GPS)</td><td>Pendant une séance GPS que tu démarres : dans l’application Android, position précise au premier plan, avec une notification visible ; sur le site (page Sortie GPS), position du navigateur, seulement pendant que la page est ouverte, gardée dans ce navigateur jusqu’à ce que tu enregistres la séance. Le tracé enregistré est gardé dans ta bibliothèque de parcours, strictement privée : jamais partagée, supprimable parcours par parcours, exportée et supprimée avec ton compte (3 000 points et 200 parcours au plus). Un parcours peut porter le nom que tu lui donnes, son origine (enregistré, importé ou préparé) et le résumé chiffré de la sortie. Si la fonction est activée, une trace garde aussi tes pauses, et tu peux demander de garder celle d’un fichier de montre avec ce qu’il contient pour chaque point : altitude, cadence, puissance, tours et, seulement avec ton accord pour les données de santé, fréquence cardiaque. Points personnels : le nom, la catégorie, la position et la note que tu saisis pour retrouver un lieu (point d’eau, abri, atelier vélo…), 300 points personnels au plus, strictement privés : jamais partagés, supprimables un par un, exportés et supprimés avec ton compte. Si la carte des sorties est activée. Zones privées : le nom, la position et le rayon des endroits que tu veux cacher, cinq au plus ; TITAN les retire de chaque tracé que tu partages, et du parcours que tu avais déjà posé dans une sortie proposée ou un défi si une nouvelle zone le croise. Une clé technique propre à ton compte sert à préparer tes tracés partagés, toujours de la même façon. Portions suivies : le nom, le sport et la ligne, trente au plus, pour comparer tes passages. Toi seul vois les unes et les autres ; elles se suppriment une par une, sont exportées et supprimées avec ton compte</td><td>Distance, durée et dénivelé de la séance, et revoir ton parcours sur la carte</td><td>Consentement (autorisation de position), à ton initiative</td></tr><tr><td>Progression</td><td>XP, niveau, crédits, maîtrise, cadence, campagnes, insignes, collection, apparence équipée</td><td>Faire fonctionner la progression et la garder équitable</td><td>Exécution du service ; intérêt légitime (anti-triche)</td></tr><tr><td>Mémoire de ta pratique (application Android)</td><td>Lettres à toi-même : le message (500 caractères au plus), le délai choisi (3, 6 ou 12 mois), la date de remise et un relevé de ta pratique au moment de l’écriture (minutes d’effort et jours actifs sur 30 jours). Chapitres de vie : le titre que tu donnes à une période (60 caractères au plus) et ses dates. Semaines tenues réclamées : la semaine, tes jours actifs, ta cadence et les crédits reçus</td><td>Te remettre ta lettre à la date choisie, raconter tes périodes en chiffres, créditer une semaine tenue une seule fois</td><td>Exécution du service, à ton initiative</td></tr><tr><td>Modèles de séance et exercices à toi (si la fonction est activée)</td><td>Modèles de séance que tu gardes : leur nom, leurs sports, leurs exercices et ce que tu prévois (séries, répétitions, charges, durées, distances, repos). Ce que tu avais prévu reste aussi dans la séance enregistrée. Exercices que tu crées : leur nom, le muscle, le matériel et ta note (200 caractères au plus)</td><td>Préparer tes séances et les retrouver sur chacun de tes appareils</td><td>Exécution du service, à ton initiative</td></tr><tr><td>Laboratoire de performances (si la fonction est activée)</td><td>Réglages du laboratoire : l’ordre de tes analyses, les analyses que tu composes et le mot que tu écris pour ton bilan (600 caractères au plus). Résumés chiffrés de tes traces : distances, durées, pentes, puissance et, seulement avec ton accord pour les données de santé, fréquence cardiaque ; aucune position. Le bilan en PDF est écrit sur ton appareil et n’est pas envoyé</td><td>Répondre à tes questions sur ton entraînement et retrouver tes réglages sur chacun de tes appareils</td><td>Exécution du service, à ton initiative ; consentement explicite pour la fréquence cardiaque</td></tr><tr><td>Publicité facultative de l’Atelier (application iPhone, si la fonction est activée)</td><td>Pour chaque vidéo regardée jusqu’au bout : l’identifiant de la vue et l’emplacement transmis par Google, la date, le résultat et les crédits reçus</td><td>Créditer une vue une seule fois, trois par jour au plus</td><td>Exécution du service, à ton initiative</td></tr><tr><td>Suivi des synchronisations</td><td>Pour Santé Connect et Garmin : la date de chaque lecture ou de chaque envoi reçu, la période lue, son résultat (réussie, sans nouvelle séance, interrompue, en échec ou refusée et son code), le nombre de séances lues, importées, rattachées, déjà présentes ou écartées avec leur motif, et qui a retiré l’accès (toi ou le fournisseur). Aucune valeur de séance en plus de celles du journal. Les 60 dernières lectures de chaque source sont gardées</td><td>Te montrer dans le Centre des sources où une source s’est arrêtée, reprendre la période manquante sans rien importer deux fois</td><td>Exécution du service, à ton initiative</td></tr><tr><td>Rapport d’erreur (application, seulement si tu touches « Envoyer un rapport »)</td><td>Le système (Android ou iPhone), la version de TITAN, le nom de l’écran et le type d’erreur. TITAN compte combien de fois par jour la même erreur est signalée. Ni compte, ni message, ni séance n’y sont inscrits</td><td>Trouver et corriger un écran qui ne s’affiche pas</td><td>Consentement (tu touches le bouton)</td></tr><tr><td>Imports d’historique</td><td>Imports d’historique : le nom et l’empreinte du fichier importé, son format, son nombre de lignes, le résultat de chaque ligne (ajoutée, associée à une séance déjà au journal, déjà importée ou ignorée avec son motif), la date de fin et, si tu le retires, ce que le retrait a fait. Le fichier lui-même n’est pas conservé</td><td>Reprendre un import interrompu, te montrer son rapport sur chaque appareil, retirer un lot sans toucher à tes autres séances ni à tes corrections</td><td>Exécution du service, à ton initiative</td></tr><tr><td>Mon carnet (quand la fonction est ouverte)</td><td>Mon carnet : un numéro au hasard propre à ton compte et sa date, écrits dans les carnets que TITAN scelle pour toi. Pour en sceller un, TITAN lit tes séances et leurs corrections, tes notes, ton nom affiché, ton niveau et ton aventure, écrit le fichier, le signe et n’en garde aucune copie. Tes mesures de santé n’y entrent que si tu le demandes</td><td>Te donner un fichier qui se lit sans TITAN, montrer s’il a été modifié, reconnaître un carnet de ton compte quand tu le réimportes</td><td>Exécution du service, à ton initiative</td></tr><tr><td>Séance en direct (TITAN LIVE, seulement si elle est ouverte pour ton compte)</td><td>Le journal de la séance vécue en direct, joint à la séance : sport et Voie, intention choisie, minutes actives, repères saisis pendant la séance (compteurs propres au sport ; gêne notée avant et après, si tu la renseignes), missions réalisées, distance et dénivelé si la séance est suivie par GPS. Ton monde : ressources, bâtiments du Camp de base et trouvailles</td><td>Faire avancer un monde cosmétique à partir de tes séances, sans XP ni crédits</td><td>Exécution du service, à ton initiative</td></tr><tr><td>Atlas (si la fonction est activée)</td><td>Ta partie : l’apparence de ton personnage (cape, aide de marche dessinée, nom si tu en écris un), tes choix, les lieux ouverts, les objets trouvés, les repères que tu laisses et le journal de tes gestes. Ton Élan : les jours actifs comptés chaque semaine, tirés de tes séances. L’aide de marche est un choix de dessin : TITAN n’en déduit rien sur toi</td><td>Te laisser jouer l’aventure et la retrouver sur chacun de tes appareils</td><td>Exécution du service, à ton initiative</td></tr><tr><td>Communauté</td><td>Code ami, demandes, amitiés, blocages, Moments partagés, encouragements, défis (y compris un défi ouvert par un lien que tu envoies : la personne qui l’accepte y participe sans devenir ton amie), TITAN Duo et son résultat, liens d’invitation personnels que tu crées (dates et état, jamais le lien lui-même), cordées de la Grande Cordée et titres de route obtenus, propositions de repartir après une cordée et tes réponses (accepter ou décliner), participations aux expéditions, aux saisons et aux quêtes communes, guilde et messages, clubs et annonces, saisons privées de club (ta participation choisie, tes pauses, ton départ et tes jours actifs comptés ; les saisons que tu organises si tu administres le club ; les autres membres ne lisent que des totaux, à partir de 3 participants), rencontres entre clubs (ta participation choisie, ton départ, tes jours actifs comptés jusqu’à ta part et ton avis sur le score ; les rencontres que tu proposes, acceptes ou refuses si tu administres le club ; ton club ne lit que ses totaux et l’autre club seulement le nom de ton club, son nombre de participants et son taux, à partir de 3 participants et arrêté chaque nuit), rendez-vous du club (tes réponses, la place que tu attends quand c’est complet, tes rappels si tu les demandes, ta présence déclarée et, seulement si tu le choisis, la séance de ton journal que tu associes au bilan ; les rendez-vous que tu organises si tu administres le club ; les membres ne lisent que des nombres de réponses, seuls les administrateurs voient qui a répondu quoi, le lieu précis n’est montré qu’à ceux qui viennent, hésitent ou attendent une place, et le bilan ne donne des totaux qu’à partir de 3 séances associées), faction, objectif du jour, votes</td><td>Fonctions sociales et modération</td><td>Exécution du service ; intérêt légitime (sécurité)</td></tr><tr><td>Cordée (si la fonction est activée)</td><td>Ta place dans une Cordée de 2 à 10 personnes : tes jours actifs de la semaine, tes pierres posées sur l’ouvrage, tes semaines de pause, l’inscription ou le décor que tu choisis, les invitations à une Cordée que tu envoies ou reçois. Les membres voient tes jours, jamais tes durées ni tes distances. Pendant une pause, ils lisent « Au refuge » : toi seul vois jusqu’à quand. Le mot que tu choisis de laisser à tes relations sur un cairn de l’Atlas</td><td>Construire un ouvrage à plusieurs</td><td>Exécution du service, à ton initiative</td></tr><tr><td>Cairn et mesure choisie (si la fonction est activée)</td><td>Le sport et la mesure que tu choisis de noter pendant quatre semaines, les jours où tu l’as notée et un mot : notée, égalée ou améliorée. Les membres de ta Cordée lisent ton sport, ta mesure et ce mot. Ton chiffre n’est enregistré ici et montré qu’aux personnes que tu choisis, une par une ; il s’efface dès que tu le retires. Ni poids, ni calories, ni mesure du corps</td><td>Avancer ensemble dans des sports différents</td><td>Exécution du service, à ton initiative</td></tr><tr><td>Tracé montré à tes amis (si la fonction est activée)</td><td>Seulement si tu coches « Montrer le tracé », éteint à chaque partage et réservé aux comptes qui déclarent ${AGE.publicite} ans ou plus : un dessin que notre serveur prépare à partir du tracé enregistré. Il n’a ni lieu, ni échelle, ni heure, ni altitude, et tes zones privées en sont toujours retirées. « Cacher le point de départ » est coché d’avance : au moins 300 m autour du départ, de l’arrivée et d’un arrêt de cinq minutes ou plus sont retirés aussi, et tes partages de cette sortie disent la distance, la durée et l’allure de la partie visible. Ton départ est caché sur le dessin, il n’est pas introuvable : ton groupe et tes défis lisent tes vraies distances et durées, ton profil public aussi si tu y montres tes totaux, et une personne très attentive pourrait, à force, deviner d’où tu pars. Si tu décoches cette case, tes amis voient le tracé avec son départ et son arrivée. Le tracé enregistré n’est jamais envoyé à tes amis. Tu peux retirer le dessin à tout moment. Une personne qui connaît bien la région peut reconnaître un chemin à sa forme</td><td>Montrer une sortie à tes amis</td><td>Exécution du service, à ton initiative</td></tr><tr><td>Sorties (si la fonction est activée)</td><td>Sorties que tu proposes : le sport, le secteur, le jour, l’heure, la durée, l’allure et le nombre de places, lus par les personnes invitées. Le lieu exact, ta note et le parcours ne sont montrés qu’à celles qui viennent. Ta réponse à une sortie et la séance que tu choisis d’y relier</td><td>Organiser une sortie entre personnes qui se connaissent</td><td>Exécution du service, à ton initiative</td></tr><tr><td>Échanges et défis communs (si la fonction est activée)</td><td>Réponses que tu écris sous une séance partagée (280 caractères au plus), séances que tu proposes à une relation et sa réponse, défis communs : leur sport, leur durée, ton résultat et la séance qui le donne. Pour un défi sur un même parcours, ton temps n’est montré que si tu le demandes</td><td>Encourager les autres et lancer un défi</td><td>Exécution du service, à ton initiative</td></tr><tr><td>Profil sportif (facultatif, si la fonction est activée)</td><td>Profil sportif : jusqu’à six sports, ton rythme, ce que tu cherches et une région que tu écris, jamais une position. Il est privé au départ : tu choisis de le rendre visible à tes relations. Un autre choix, lui aussi fermé au départ, compare ta régularité avec la leur, à cinq jours par semaine au plus</td><td>Trouver avec qui bouger parmi tes relations</td><td>Consentement, retirable à tout moment</td></tr><tr><td>Avis sur ton téléphone (application, si tu les autorises)</td><td>Un identifiant d’envoi propre à ton téléphone, son système et ta langue ; les motifs choisis et le nombre d’avis par jour ; pour chaque avis, son motif et sa date. L’avis ne contient ni nom, ni message, ni séance</td><td>Te prévenir d’une réponse, d’une invitation ou d’une sortie</td><td>Consentement, retirable dans TITAN ou dans ton téléphone</td></tr><tr><td>Coaching</td><td>Invitations (empreinte du code), liens, périmètre choisi, propositions et leur statut, messages du suivi, modèles de séance du coach, check-ins hebdomadaires du sportif (fatigue, énergie, sommeil et motivation notés de 1 à 5, note courte), transmis au coach seulement si le sportif le choisit</td><td>Suivi entre un sportif et son coach</td><td>Exécution du service, avec le consentement explicite du sportif</td></tr><tr><td>Profil public</td><td>Uniquement les blocs que tu actives (nom, niveau, totaux, sports, distinctions)</td><td>Carte d’athlète accessible par lien</td><td>Consentement (désactivé par défaut)</td></tr><tr><td>TITAN+</td><td>Identifiants d’abonnement et jeton d’achat (Google Play ; fournisseur historique pour les droits existants), produit, statut, nature test ou achat vérifié, dates de renouvellement ou de fin</td><td>Vérifier l’achat côté serveur, activer, restaurer et gérer les droits d’accès</td><td>Exécution du contrat</td></tr><tr><td>Assistance</td><td>Catégorie, message, adresse e-mail de réponse et, si tu les joins, informations techniques (système, navigateur, type d’appareil, état du réseau)</td><td>Répondre à ta demande et suivre son traitement</td><td>Exécution du service ; obligation légale pour l’exercice de tes droits</td></tr><tr><td>Publicité (application Android, version gratuite, depuis la version 2.0)</td><td>Ton choix dans le formulaire de consentement de Google et, selon ce choix, l’identifiant publicitaire du téléphone, l’adresse IP (dont Google peut déduire une position approximative), des données techniques de l’appareil et tes interactions avec les publicités, traités par Google AdMob. TITAN ne lit pas cet identifiant et ne demande aucune publicité pour un compte qui n’a pas déclaré ${AGE.publicite} ans ou plus</td><td>Afficher les publicités de l’offre gratuite et en limiter le nombre</td><td>Consentement, recueilli par le formulaire de Google</td></tr><tr><td>Statistiques d’usage</td><td>Événements produit (liste au §6), page, date</td><td>Améliorer TITAN</td><td>Consentement, ou mesure anonyme sans identifiant</td></tr><tr><td>Sécurité</td><td>Journaux techniques, adresse IP chez nos prestataires, signalements (motif, précision que tu écris, copie du contenu signalé)</td><td>Protéger les comptes, prévenir la fraude</td><td>Intérêt légitime</td></tr></tbody></table></div>
<h2>4. Qui voit quoi</h2>
<div class="pub-table" tabindex="0" role="region" aria-label="Tableau"><table><thead><tr><th>Donnée</th><th>Toi</th><th>Tes amis acceptés</th><th>Coach (si tu l’autorises)</th><th>Profil public (si activé)</th></tr></thead><tbody><tr><td>Séances et mesures</td><td>Oui</td><td>Non</td><td>Selon ton périmètre</td><td>Non (totaux seulement, si choisis)</td></tr><tr><td>Notes de séance</td><td>Oui</td><td>Non</td><td>Seulement si tu l’autorises</td><td>Jamais</td></tr><tr><td>Effort ressenti (note de 1 à 10)</td><td>Oui</td><td>Non</td><td>Seulement si tu l’autorises, coach par coach</td><td>Jamais</td></tr><tr><td>Niveau, activité de la semaine</td><td>Oui</td><td>Selon tes réglages de confidentialité</td><td>—</td><td>Si tu l’actives</td></tr><tr><td>Moments</td><td>Oui</td><td>Ceux que tu partages</td><td>—</td><td>Non</td></tr><tr><td>Check-in hebdomadaire (fatigue, énergie, sommeil, motivation)</td><td>Oui</td><td>Non</td><td>Seulement le check-in que tu choisis de partager</td><td>Jamais</td></tr><tr><td>Fréquence cardiaque, gêne, poids, GPS</td><td>Oui (si saisis)</td><td>Jamais</td><td>Jamais</td><td>Jamais</td></tr><tr><td>Modèles de séance et exercices à toi</td><td>Oui</td><td>Jamais</td><td>Jamais</td><td>Jamais</td></tr><tr><td>Laboratoire de performances</td><td>Oui</td><td>Jamais</td><td>Jamais</td><td>Jamais</td></tr><tr><td>Jours actifs et pierres de ta Cordée</td><td>Oui</td><td>Seulement les membres de ta Cordée</td><td>Non</td><td>Jamais</td></tr><tr><td>Chiffre de la mesure choisie pour le cairn</td><td>Oui</td><td>Seulement les personnes que tu choisis, une par une</td><td>Non</td><td>Jamais</td></tr><tr><td>Dessin d’une sortie, sans lieu ni échelle</td><td>Oui</td><td>Seulement avec un partage où tu l’as choisi</td><td>Non</td><td>Jamais</td></tr><tr><td>Lieu exact et parcours d’une sortie que tu proposes</td><td>Oui</td><td>Seulement ceux qui viennent</td><td>Non</td><td>Jamais</td></tr><tr><td>Profil sportif, régularité</td><td>Oui</td><td>Si tu l’actives</td><td>Non</td><td>Jamais</td></tr><tr><td>Lettres à toi-même, chapitres de vie, monde TITAN LIVE, Atlas</td><td>Oui</td><td>Jamais</td><td>Jamais</td><td>Jamais</td></tr></tbody></table></div>
<p>Les réglages se trouvent dans Profil &gt; Réglages et Profil &gt; Profil public. Changer un réglage s’applique aux lectures suivantes ; cela ne peut pas effacer ce qu’une personne a déjà vu.</p>
<h2 id="sante">5. Données sportives et santé</h2>
<p>Ton journal peut révéler des informations sur ta condition physique. Elles servent uniquement à ton journal, à tes analyses et à ta progression. Elles ne sont jamais utilisées pour de la publicité, jamais vendues, et jamais affichées dans les espaces sociaux. Évite de saisir des diagnostics, traitements ou documents médicaux dans les notes. TITAN n’est pas un dispositif médical.</p>
<p><strong>Trois informations facultatives sont des données de santé</strong> : la fréquence cardiaque, notée par toi ou lue dans un fichier de montre, la gêne notée avant et après une séance, et le check-in hebdomadaire, appelé aussi « point de la semaine ». TITAN demande ton accord à part, avant la première. Si tu refuses, elles ne sont pas envoyées et tout le reste fonctionne. Tu peux changer d’avis dans Réglages &gt; Confidentialité, et effacer en même temps les valeurs déjà notées dans tes séances et dans tes traces. Quand une séance est corrigée, TITAN garde aussi sa version d’avant : pour y effacer une valeur, ou pour effacer un ancien check-in, écris-nous. Une version plus ancienne de l’application Android ne pose pas encore cette question : mets-la à jour.</p>
<p>Le check-in hebdomadaire d’un suivi (fatigue, énergie, sommeil et motivation, notés de 1 à 5, avec une note courte) est une auto-évaluation facultative. Il n’est transmis à ton coach que si tu le choisis, check-in par check-in, et tu peux retirer ce partage.</p>
<p>L’effort que tu notes après une séance, de 1 à 10, n’est pas transmis à ton coach. Quand la fonction sera ouverte, tu pourras le partager, coach par coach : ce choix est fermé au départ. Il comprend les séances déjà notées depuis la date de début de ton partage. Tu peux le retirer à tout moment, et l’effort n’est alors plus transmis.</p>
<p>« Ma carrière sportive » est calculée à partir de ton propre journal : elle n’envoie rien de plus. TITAN n’enregistre ni n’estime tes calories. Les pas ne sont jamais des séances ni des kilomètres de séance, et une séance n’est comptée qu’une seule fois, quelle que soit sa source.</p>
<h2>6. Statistiques d’usage</h2>
<p>Ces statistiques concernent le site et l’application Web ; l’application Android n’en envoie aucune. Trois situations. L’inscription par e-mail part du refus ; tu changes ce choix quand tu veux dans Profil &gt; Réglages :</p>
<ul><li><strong>Accord</strong> : les événements sont liés à ton compte pour comprendre les parcours (par exemple, combien de personnes enregistrent une deuxième séance), avec la source écrite dans le lien que tu as ouvert (utm_source), s’il en porte une.</li><li><strong>Pas encore de réponse</strong> : comptage anonyme, sans identifiant de compte ni d’appareil, sans référent.</li><li><strong>Refus</strong> : rien n’est envoyé.</li></ul>
<p>Événements possibles : inscription, onboarding terminé, première et deuxième séance, objectif créé, record battu, campagne démarrée ou avancée, défi rejoint, récap hebdomadaire consulté, ouverture du paiement TITAN+, activation de TITAN+, recherche ou filtre dans le catalogue des sports, comparaison ou bilan consulté, bilan exporté, vue d’analyse créée, renommée, ouverte ou supprimée, page d’information ouverte, assistance ouverte, catégorie d’assistance choisie et résultat de l’envoi, page Progrès ouverte (une fois par jour au plus), première séance sans compte, aperçu de partage ouvert, image de partage créée ou non, feuille de partage ouverte. Les seules propriétés acceptées sont des catégories (famille de sport, identifiant de sport, étape, source, offre, monde, chapitre, type de vue ou de partage, nombre, catégorie et résultat d’une demande d’assistance). Jamais de santé, de poids, de GPS, de note ni de texte libre. Si tu réponds à la question facultative « Comment as-tu connu TITAN ? », ta réponse, une parmi six, part avec l’événement « onboarding terminé » ; elle n’est ni gardée sur ton appareil ni ajoutée à ton profil. Après un refus, la question n’est pas posée. Conservation : 13 mois au plus.</p>
<p><strong>Google Analytics 4 (GA4)</strong> : suivi facultatif de fréquentation distinct des statistiques internes TITAN, uniquement après accord explicite via le bandeau ou le bouton « Gérer la mesure d’audience ». Identifiant public de mesure : G-WYXQPP00H2. Avant accord ou en cas de refus, aucune balise Google Analytics n’est chargée. Si tu acceptes, Google reçoit une visite et l’adresse de la page sans paramètres d’URL ni fragment. Google reçoit aussi d’où vient la visite : sur les pages publiques, le seul domaine du site d’où tu viens, sans les mots recherchés ni l’adresse complète ; et, si le lien que tu as ouvert les porte, le nom de la campagne, sa source et son support (utm_campaign, utm_source, utm_medium), 40 caractères au plus chacun. Un accord donné avant la version 24 de ce texte ne couvre pas cette provenance : la question t’est posée de nouveau. Nous n’envoyons pas ton identifiant TITAN, tes entraînements, tes données Garmin, ton état de santé ni tes notes à GA4. Tu peux retirer ton accord à tout moment avec « Gérer la mesure d’audience » ; le navigateur efface les cookies GA identifiables et recharge la page pour arrêter la balise. Avec cet accord, nous mesurons aussi les clics pour démarrer ou créer un compte, le début de la saisie du formulaire d’inscription et les interactions avec les exemples et les calculateurs, sans transmettre les valeurs saisies. Un repère de création de compte reste dans ce navigateur pour reconnaître la confirmation pendant 24 heures au maximum. Trois événements sans aucune donnée associée peuvent aussi être envoyés, une seule fois par navigateur : inscription, première séance confirmée, deuxième séance confirmée. Google peut traiter les données hors UE selon ses propres conditions. Les données rattachées à un identifiant de cookie y sont conservées pendant la durée réglée dans Google Analytics 4 par l’éditeur, puis effacées par Google ; les rapports agrégés ne contiennent pas cet identifiant.</p>
<h2>7. Prestataires et transferts</h2>
<ul><li><strong>Supabase</strong> : base de données, authentification et fonctions serveur.</li><li><strong>Netlify</strong> : hébergement du site et des fonctions.</li><li><strong>Resend</strong> : envoi des e-mails de réponse de l’assistance.</li><li><strong>GitHub (États-Unis)</strong> : chaque nuit, et avant un changement de la base, une machine temporaire de GitHub lit la base, en fait une copie de sauvegarde, vérifie qu’elle se restaure, puis la chiffre. La machine est effacée ensuite et GitHub ne garde pas la copie.</li><li><strong>Cloudflare (sauvegardes)</strong> : garde ces copies chiffrées dans l’Union européenne. Cloudflare n’a pas la clé et ne peut pas les lire. Elles servent seulement à réparer une panne ou une perte de données.</li><li><strong>Google (connexion avec Google)</strong> : seulement si tu choisis ce mode de connexion ; Google transmet ton nom et ton adresse e-mail à TITAN.</li><li><strong>Google Analytics 4</strong> : mesure facultative de visites après consentement distinct ; scripts Google chargés uniquement après acceptation, gestion des cookies via le bouton « Gérer la mesure d’audience ».</li><li><strong>Google Play</strong> : paiement de TITAN+ dans l’application Android ; TITAN ne voit jamais tes coordonnées bancaires. Un accès de test, offert ou manuel ne prouve pas un paiement.</li><li><strong>Fournisseur de paiement historique</strong> : traitement des événements et droits d’anciens abonnements ; aucun nouvel achat web n’est actuellement proposé.</li><li><strong>Calcul d’itinéraire</strong> (si la fonction est activée) : les points de départ, d’arrivée et d’étape que tu saisis, ou le départ et la longueur d’une boucle, sont transmis par nos serveurs au fournisseur de calcul d’itinéraire nommé à l’écran, sans ton identité : ni ton compte, ni ton adresse e-mail, ni l’adresse de ton appareil. TITAN ne conserve pas ces points ; tu choisis ensuite d’enregistrer ou non le parcours obtenu.</li><li><strong>Points utiles</strong> (si la fonction est activée) : la zone demandée (un lieu et un rayon, ou les abords d’un parcours) est transmise par nos serveurs au service de données OpenStreetMap nommé à l’écran, sans ton identité. Les points affichés (eau, toilettes, abris, réparation vélo…) viennent d’OpenStreetMap, avec la date de leur dernière modification ; TITAN ne conserve pas ta recherche.</li><li><strong>Fond de carte</strong> (si la carte des sorties est activée) : TITAN produit sa carte et l’héberge chez Cloudflare. Ton appareil y demande les morceaux de carte à afficher : Cloudflare reçoit l’adresse de ton appareil et les morceaux demandés, qui donnent une idée du lieu affiché. Ton tracé, ton compte et tes zones privées ne lui sont jamais transmis.</li><li><strong>Expo</strong> (650 Industries, États-Unis ; application, seulement si tu autorises les avis) : transmet l’avis à Google ou à Apple, qui l’affiche sur ton téléphone. Expo reçoit l’identifiant d’envoi et un texte général, sans ton identité ni ton activité.</li><li><strong>Google AdMob</strong> (application Android, version gratuite) : affiche les publicités. Avec ton consentement (formulaire européen de Google), Google et les partenaires publicitaires nommés dans ce formulaire peuvent utiliser l’identifiant publicitaire de ton téléphone et des données techniques (adresse IP, modèle d’appareil). Si tu refuses, l’application fonctionne de la même façon et les publicités affichées, s’il y en a, ne sont pas personnalisées. TITAN n’envoie à Google ni ton journal, ni tes séances, ni ta position. Tu peux changer ton choix à tout moment dans Profil &gt; Confidentialité, ou réinitialiser ou supprimer l’identifiant publicitaire dans les réglages Android.</li></ul>
<p>Certains prestataires peuvent traiter des données hors de l’Union européenne, dans le cadre de leurs engagements contractuels (clauses contractuelles types) et de leurs garanties de sécurité. Aucune donnée n’est transmise à des courtiers ou à des réseaux sociaux. La seule régie publicitaire utilisée est Google AdMob, dans la version gratuite de l’application Android, comme décrit ci-dessus.</p>
<p>Santé Connect et Garmin ne sont pas des prestataires de TITAN : ce sont des sources que tu choisis de connecter. TITAN y lit ce que tu as autorisé et ne leur envoie aucune donnée de ton journal. Si l’application Android te propose un fond de carte sous tes parcours (désactivé par défaut), l’activer transmet la zone affichée et ton adresse IP au fournisseur de cartes nommé à l’écran.</p>
<h2>8. Durées de conservation</h2>
<div class="pub-table" tabindex="0" role="region" aria-label="Tableau"><table><thead><tr><th>Donnée</th><th>Durée</th></tr></thead><tbody><tr><td>Compte, journal, progression</td><td>Tant que le compte existe. Suppression immédiate à ta demande ; les sauvegardes chiffrées déjà faites expirent en 31 jours environ.</td></tr><tr><td>Âge déclaré, conditions acceptées, accord ou refus pour les données de santé</td><td>Tant que le compte existe</td></tr><tr><td>Inscription jamais confirmée et vide</td><td>30 jours</td></tr><tr><td>Compte sans aucune activité (connexion, session, séance)</td><td>3 ans, sauf abonnement TITAN+ en cours</td></tr><tr><td>Messages de discussion</td><td>48 à 72 heures selon l’espace</td></tr><tr><td>Messages d’un suivi entre un coach et un sportif, check-ins, modèles de séance</td><td>Tant que le compte existe (500 messages au plus par suivi) ; un fil n’est plus lisible dès que le suivi prend fin</td></tr><tr><td>Statistiques d’usage</td><td>13 mois</td></tr><tr><td>Demandes d’assistance</td><td>6 mois ; 13 mois pour un paiement ou un remboursement ; 12 mois pour l’exercice de tes droits</td></tr><tr><td>Copie technique des événements de facturation (le paiement lui-même est chez Google Play ou le fournisseur historique)</td><td>13 mois ; le contenu de l’événement est vidé si tu supprimes ton compte</td></tr><tr><td>Journaux d’administration et d’audit, signaux anti-triche, signalements traités</td><td>12 mois</td></tr><tr><td>Décisions de modération et recours tranchés</td><td>24 mois ; si tu as supprimé ton compte, ton identité et le détail des signalements sont retirés (le motif écrit par l’équipe est conservé)</td></tr><tr><td>Demandes de vérification et tes réponses</td><td>12 mois</td></tr><tr><td>Retenues de récompenses réglées</td><td>3 mois</td></tr><tr><td>Parcours GPS, points personnels, pas, lien et activités Garmin</td><td>Tant que le compte existe ; un parcours ou un point personnel se supprime à l’unité, une source se déconnecte dans Profil</td></tr><tr><td>Zones privées et portions suivies</td><td>Tant que le compte existe ; chacune se supprime à l’unité</td></tr><tr><td>Modèles de séance et exercices à toi</td><td>Tant que le compte existe ; chacun se supprime à l’unité. D’un modèle ou d’un exercice supprimé, il reste 90 jours son identifiant et la date, sans son contenu, pour qu’un autre appareil ne le fasse pas revenir</td></tr><tr><td>Laboratoire de performances</td><td>Tant que le compte existe ; le résumé d’une trace part avec elle, et sa fréquence cardiaque dès que tu retires ton accord</td></tr><tr><td>Lettres à toi-même, chapitres de vie, semaines tenues réclamées, publicités facultatives regardées, monde TITAN LIVE, Atlas</td><td>Tant que le compte existe ; un chapitre de vie se supprime à l’unité</td></tr><tr><td>Cordée, sorties, réponses, séances proposées, défis communs et profil sportif</td><td>Tant que le compte existe. Tu peux supprimer une réponse, annuler une sortie et vider ton profil sportif quand tu veux. Après la suppression du compte, seul le total de pierres d’un ouvrage reste, sans rien qui te désigne</td></tr><tr><td>Cairn : mesure choisie, jours notés, mot et chiffre montré</td><td>Quatre mois après ton choix. Ensuite, ou dès que tu supprimes ton compte, seul un nombre de pierres reste, sans rien qui te désigne</td></tr><tr><td>Tracé montré à tes amis avec un partage</td><td>90 jours au plus. Avant, il disparaît dès que tu le retires, que tu supprimes le partage ou ton compte, ou que tu ajoutes une zone privée qui le change. Il n’est plus montré si tu déclares avoir 13 ou 14 ans, et il ne revient jamais tout seul : tu le montres à nouveau, séance par séance</td></tr><tr><td>Avis sur ton téléphone : motif et date</td><td>30 jours au plus</td></tr><tr><td>Identifiant d’envoi de ton téléphone</td><td>Jusqu’à la déconnexion ou la suppression du compte</td></tr><tr><td>Journal d’équilibre du jeu (montants, types d’opération)</td><td>Conservé sans identité ni texte après la suppression du compte</td></tr><tr><td>Journal des actions sociales (amitiés, blocages)</td><td>90 jours</td></tr><tr><td>Rapports techniques de synchronisation entre ton appareil et ton compte</td><td>90 jours</td></tr><tr><td>Rapports d’erreur de l’application (comptage sans compte)</td><td>90 jours</td></tr><tr><td>Repère d’un compte supprimé</td><td>45 jours, puis effacé automatiquement : une empreinte de son identifiant, la date et la façon dont il a été supprimé, sans nom ni e-mail, pour qu’une sauvegarde ne le fasse pas revenir</td></tr><tr><td>Textes écrits pour un club ou une guilde (nom, présentation, rendez-vous, saisons, trophées)</td><td>Conservés avec le groupe. Si tu supprimes ton compte, ils ne sont plus reliés à toi</td></tr><tr><td>Parrainages et tirages au sort</td><td>Conservés. Si tu supprimes ton compte, il reste un code, une date et des nombres, sans ton identité</td></tr><tr><td>Copies de sauvegarde chiffrées</td><td>Environ 31 jours. Ce que tu effaces, compte compris, en disparaît dans ce délai</td></tr><tr><td>Sauvegardes techniques</td><td>Chez le fournisseur de base de données, selon son propre calendrier</td></tr></tbody></table></div>
<p>Ces durées sont appliquées automatiquement chaque jour. Quand tu supprimes ton compte, ce que tu as produit (séances, objectifs, messages, signalements de bug, demandes) est effacé et ce qui doit rester pour la sécurité ne garde plus ton identité. Détail et marche à suivre : <a href="/supprimer-mon-compte">Supprimer mon compte</a>.</p>
<h2>9. Stockage sur ton appareil</h2>
<p>TITAN conserve sur ton appareil : ta session, les séances en attente d’envoi (pour le mode hors ligne), tes brouillons, ta partie de l’Atlas, tes préférences, tes choix de confidentialité (dont ton accord pour les données de santé), la page ou l’invitation ouverte avant de créer ton compte (7 jours au plus, effacée quand elle a servi) et, si tu actives le compteur de pas TITAN, ton historique de pas. Dans l’application Android, les annonces vocales (sortie GPS, séance en direct) passent par la synthèse vocale du téléphone, sans rien enregistrer ; l’image d’une séance à partager est créée sur ton téléphone et TITAN ne l’envoie nulle part, tu choisis l’application qui la reçoit ; un import d’historique en cours garde sur le téléphone les séances qui restent à envoyer. Le site et l’application Web n’utilisent aucun traceur publicitaire ; avec ton accord, Google Analytics dépose ses cookies de mesure (§6). Dans la version gratuite de l’application Android, le kit Google AdMob enregistre ton choix de consentement et peut, selon ce choix, utiliser l’identifiant publicitaire du téléphone (§7). Effacer les données du site supprime cette copie locale, pas les données de ton compte ; les séances non envoyées seraient perdues.</p>
<h2>10. Tes droits</h2>
<ul><li><strong>Accès et portabilité</strong> : Profil &gt; Exporter toutes mes données (JSON) et Exporter mon journal (CSV).</li><li><strong>Rectification</strong> : modifie une séance, ton nom ou tes réglages dans l’application.</li><li><strong>Effacement</strong> : Profil &gt; Supprimer mon compte. Suppression définitive des données du compte.</li><li><strong>Opposition, limitation, retrait du consentement</strong> : dans les réglages (données de santé, statistiques d’usage, bouton « Gérer la mesure d’audience » pour Google Analytics, « Gérer mes choix publicitaires » dans Profil &gt; Confidentialité de l’application Android, déconnexion de Santé Connect ou de Garmin), ou en écrivant à <a href="mailto:titanteam.app@gmail.com">titanteam.app@gmail.com</a>.</li></ul>
<p>Nous répondons sous un mois. Tu peux introduire une réclamation auprès de la CNIL (cnil.fr).</p>
<h2>11. Mineurs</h2>
<p>TITAN est ouvert à partir de ${AGE.minimum} ans. À la création du compte, tu déclares ta tranche d’âge : 13 ou 14 ans, ou ${AGE.publicite} ans ou plus. Plus jeune, tu ne peux pas créer de compte. Avant ${AGE.publicite} ans, demande l’accord d’un parent. Les mineurs utilisent TITAN avec l’accord d’un adulte, représentant légal, en particulier pour les fonctions sociales. Les profils restent privés par défaut pour tous.</p>
<p>Aucune publicité n’est demandée pour un compte qui n’a pas déclaré ${AGE.publicite} ans ou plus. Une version plus ancienne de l’application Android ne pose pas encore la question de l’âge : mets-la à jour.</p>
<h2>12. Sécurité</h2>
<p>Les données de chaque compte sont isolées par des règles d’accès en base. Les récompenses, achats et partages sont validés par le serveur. Aucune clé secrète n’est présente dans l’application. En cas de faille suspectée, écris-nous immédiatement.</p>
<h2>13. Modifications</h2>
<p>Cette politique évolue avec le produit. Les changements importants sont signalés dans l’application et dans les <a href="/changelog">nouveautés</a>.</p>`,
});

/* ---------------------------------------------------------------- Terms */
doc({
  route: "/legal_cgu",
  file: "legal_cgu.html",
  title: "Conditions générales d’utilisation | TITAN",
  h1: "Conditions d’utilisation",
  eyebrow: "Confiance",
  description: "Les règles d’utilisation de TITAN : service, santé, TITAN+, monnaie virtuelle, communauté, coaching, profil public, triche et responsabilités.",
  ref: "Version 14",
  updated: "27 décembre 2026",
  nav: legalNav,
  body: `<div class="pub-note"><strong>Santé d’abord.</strong> TITAN est un journal et un outil de motivation. Ce n’est ni un dispositif médical, ni un diagnostic, ni un coaching professionnel. En cas de douleur, malaise, blessure, pathologie ou reprise après une longue pause, arrête-toi et consulte un professionnel de santé. Aucune récompense ne justifie de forcer.</div>
<h2>1. Objet</h2><p>Ces conditions encadrent l’utilisation de TITAN (le « Service »), sur le site, dans l’application Web installée et dans l’application Android. Créer un compte ou utiliser le Service vaut acceptation. Si tu les refuses, cesse d’utiliser le Service ; tu peux supprimer ton compte à tout moment.</p>
<h2>2. Le Service</h2><p>TITAN est un projet indépendant, en amélioration continue. L’équipe fait de son mieux pour le garder disponible et fiable, sans pouvoir garantir l’absence d’interruption ou d’erreur. Les séances enregistrées hors ligne restent sur l’appareil jusqu’à leur envoi.</p>
<h2>3. Accès gratuit</h2><p>Le journal, les analyses de base, la progression, quatre campagnes, la Communauté, l’Atelier et le fait d’être suivi par un coach sont gratuits, sans limite de durée. Le site et l’application Web n’affichent aucune publicité. Depuis la version 2.0, la version gratuite de l’application Android affiche des publicités Google AdMob. Elles n’apparaissent qu’après le formulaire de consentement de Google (une bannière sur le QG, le Journal et Progrès, et parfois un écran après l’enregistrement d’une séance), jamais pendant une séance, et jamais avec TITAN+, y compris une place reçue d’un coach, ni avec une offre Coach. Aucune publicité n’est demandée pour un compte qui n’a pas déclaré ${AGE.publicite} ans ou plus.</p>
<h2>4. TITAN+</h2>
<p>4.1. <strong>Contenu</strong> : TITAN+ ajoute du confort, des analyses et de la personnalisation selon l’offre présentée dans l’application ; TITAN+ retire les publicités de l’application Android. Les quatre campagnes restent gratuites. L’accès temporaire à Aegis, Givre, Aurores et Obsidienne ne les rend pas exclusives : elles peuvent aussi être acquises avec les crédits d’activité. TITAN+ n’augmente jamais l’XP, les crédits, les plafonds ni aucun avantage de progression.</p>
<p>4.2. <strong>Paiement et prix</strong> : TITAN+ et les offres Coach s’achètent uniquement dans l’application Android native, avec Google Play Billing. Pour chaque offre, le prix applicable, les taxes, la période facturée, les conditions d’une éventuelle offre et le renouvellement sont ceux affichés par Google Play avant ta confirmation. Aucun paiement n’est accepté sur le site pour un nouvel abonnement.${vendeurCgu()}</p>
<p>4.2 bis. <strong>Offres Coach</strong> : Coach comprend le coach et ${SUIVIS.coach} sportifs avec TITAN+ inclus ; Coach Ultra comprend le coach et ${SUIVIS.coach_pro} sportifs. Les deux offres ont la même suite de fonctions ; seule la capacité diffère. Le nombre de sportifs suivis est celui de l’offre : ${SUIVIS.coach} ou ${SUIVIS.coach_pro}. Sans offre Coach, un compte ne peut suivre aucun sportif, même avec TITAN+. Être suivi par un coach est gratuit. À la fin d’une offre Coach, les suivis sont mis en pause ; rien n’est supprimé, et ils reprennent si l’offre revient. Cette règle s’applique à partir de la mise en ligne de la version 14 de ces conditions. Une place est active seulement tant que le sportif accepte le suivi et que l’offre du coach donne un droit actif. Un coach peut remplacer un sportif par un autre ; pour qu’une place ne soit pas louée à tour de rôle, le nombre de suivis acceptés sur 30 jours glissants est limité à deux fois sa capacité (6 au moins). À son retrait, le sportif retrouve ses droits personnels sans perdre son historique, ses pièces acquises ni ses récompenses.</p>
<p>4.3. <strong>Renouvellement et résiliation</strong> : pour une offre à renouvellement automatique, Google Play prélève le prix à chaque période annoncée jusqu’à la résiliation. Tu peux arrêter le renouvellement dans <a href="https://play.google.com/store/account/subscriptions">tes abonnements Google Play</a>, avec le compte Google utilisé lors de l’achat. Sauf remboursement ou révocation, l’accès reste actif jusqu’à la fin de la période payée. Désinstaller TITAN ou supprimer ton compte TITAN ne résilie pas l’abonnement : résilie-le aussi chez le prestataire de paiement. Consulte <a href="https://support.google.com/googleplay/answer/7018481?hl=fr">l’aide Google Play sur la résiliation</a>.</p>
<p>4.4. <strong>Rétractation et remboursement</strong> : pour un achat à distance, la loi donne en principe au consommateur 14 jours pour se rétracter, sans motif. Pour un contenu numérique fourni tout de suite, ce droit prend fin si tu as demandé cet accès immédiat et accepté d’y renoncer. La demande se fait auprès de Google Play, qui encaisse l’achat ; si tu ne sais pas à qui t’adresser, écris-nous. La résiliation n’entraîne pas à elle seule un remboursement. Les conditions dépendent notamment de ton pays, du délai et de la nature de l’achat, sous réserve de tes droits légaux. Pour un achat Google Play, consulte <a href="https://support.google.com/googleplay/answer/2479637?hl=fr">la politique et la procédure de remboursement Google Play</a> et, dans l’EEE, <a href="https://support.google.com/googleplay/answer/15576634?hl=fr">les règles applicables aux contenus et services numériques</a>. Tu peux aussi contacter <a href="mailto:titanteam.app@gmail.com">titanteam.app@gmail.com</a> pour un accès non livré ou défectueux. Un remboursement accompagné d’une révocation retire le droit correspondant ; un autre droit actif reste applicable.</p>
<p>4.5. <strong>Activation et restauration</strong> : un achat Google Play n’active l’accès qu’après vérification par le serveur TITAN auprès de Google, pour le compte TITAN utilisé lors de l’achat. Un achat en attente n’accorde pas d’accès. En cas d’interruption ou de changement d’appareil, utilise « Restaurer mes achats » avec les mêmes comptes Google et TITAN. Les accès de test, offerts ou accordés manuellement sont distincts d’un achat vérifié ; un achat vérifié peut aussi comporter un essai gratuit. Un droit actif ne constitue donc ni une facture ni la preuve d’un montant encaissé. La durée d’un accès offert ou de test est celle qui t’a été annoncée.</p>
<p>4.6. <strong>Droits existants et fin d’accès</strong> : les intégrations du fournisseur de paiement historique restent conservées pour traiter les événements des anciens abonnements. Si tu en possèdes un, sa gestion et les demandes de remboursement passent par le prestataire indiqué sur ton reçu, ou par notre assistance. Cette conservation n’ouvre pas de nouvelle vente web. À la fin d’un droit TITAN+, ton journal, ta progression, tes insignes, tes crédits et les pièces acquises avec tes crédits restent à toi ; seul l’accès temporaire aux pièces non acquises prend fin. Les données et réglages conservés restent soumis à la <a href="/legal_privacy">politique de confidentialité</a>.</p>
<p>4.7. <strong>Garantie légale de conformité</strong> : pour un consommateur, TITAN+ et les offres Coach relèvent de la garantie légale de conformité des contenus et services numériques (Code de la consommation, articles L. 224-25-12 et suivants), pendant toute la durée de l’abonnement. Si le service fourni a un défaut, tu peux demander sa mise en conformité et, à défaut, une réduction du prix ou la fin du contrat. Écris à ${MAIL} en décrivant le défaut.</p>
<h2>5. Monnaie et biens virtuels</h2><p>Les crédits, niveaux, insignes, titres et pièces cosmétiques sont des éléments de jeu sans valeur monétaire. Ils ne s’achètent pas, ne se vendent pas, ne s’échangent pas et ne sont pas remboursables. Les crédits se gagnent uniquement par l’effort enregistré, dans les mêmes limites pour tous, abonnés compris : avec les séances et, lorsque l’application Android la propose, avec une semaine tenue (50 crédits, une fois par semaine, à réclamer).</p>
<h2>6. Équité et triche</h2><p>Il est interdit d’automatiser des séances, de saisir des séances fictives pour gagner des récompenses, d’exploiter une faille ou de modifier les données envoyées au serveur. Les récompenses sont calculées et plafonnées par le serveur ; une séance saisie plus de 30 jours après sa date entre au journal sans XP. En cas d’abus, l’équipe peut annuler des récompenses, limiter une fonction ou suspendre un compte.</p>
<h2>7. Communauté</h2><p>Les amitiés nécessitent l’accord des deux personnes. Tu es responsable de ce que tu publies (nom affiché, Moments, messages de guilde, intitulés de défis, nom et annonces d’un club, messages d’un suivi). Sont interdits : harcèlement, propos haineux ou discriminatoires, contenus illégaux, spam, informations personnelles de tiers. Tu peux signaler un contenu ou une personne, et bloquer une personne. L’équipe lit chaque signalement sous ${LECTURE} heures et peut retirer le contenu, selon les <a href="/regles-communaute">règles de la communauté</a>.</p>
<h2>8. Coaching</h2><p>Le partage avec un coach commence après le consentement explicite du sportif, sur le périmètre qu’il choisit, et se révoque à tout moment. Les messages d’un suivi ne sont lisibles que par le coach et le sportif liés (et par l’équipe pour un message signalé) ; un check-in hebdomadaire n’est transmis au coach que si le sportif le choisit. La fréquence cardiaque et la gêne ne sont jamais envoyées au coach. TITAN ne vérifie pas les qualifications des coachs. Les propositions de séances ne sont pas des avis médicaux ; le sportif reste seul juge de sa pratique.</p>
<h2>9. Profil public et images</h2><p>Le profil public est désactivé par défaut. En l’activant, tu acceptes que toute personne disposant du lien voie les blocs que tu as choisis. Tu peux le désactiver ou changer de lien à tout moment. Les images partagées sont créées sur ton appareil ; une fois envoyées ailleurs, elles échappent au contrôle de TITAN.</p>
<h2>10. Propriété intellectuelle</h2><p>L’univers, les textes, les illustrations, le code et les règles propres à TITAN appartiennent à l’équipe éditrice, sous réserve des composants tiers (licences libres citées dans les mentions légales). Ton journal t’appartient.</p>
<h2>11. Données personnelles</h2><p>Voir la <a href="/legal_privacy">politique de confidentialité</a>.</p>
<h2>12. Âge et mineurs</h2><p>TITAN est ouvert à partir de ${AGE.minimum} ans. Tu déclares ta tranche d’âge à la création du compte. Avant ${AGE.publicite} ans, demande l’accord d’un parent. Les mineurs utilisent TITAN avec l’accord d’un adulte, représentant légal, en particulier pour les fonctions sociales et TITAN+.</p>
<h2>13. Modification des conditions</h2><p>Ces conditions peuvent changer pour une raison précise : une nouvelle fonction, la sécurité ou la loi. Chaque version porte un numéro et une date ; celle que tu acceptes en créant ton compte est enregistrée avec lui. Un changement important est signalé dans l’application et dans les <a href="/changelog">nouveautés</a>. Il n’ajoute aucun coût à un abonnement en cours. Si un changement du service te prive d’une partie importante de ce que tu as payé, tu peux mettre fin à l’abonnement sans frais dans les 30 jours.</p>
<h2>14. Droit applicable</h2><p>Droit français, sous réserve des règles impératives protégeant les consommateurs. En cas de difficulté, écris d’abord à <a href="mailto:titanteam.app@gmail.com">titanteam.app@gmail.com</a> pour trouver une solution amiable ; ${mediateurCgu()}.</p>`,
});

/* ---------------------------------------------------------------- Legal notice */
doc({
  route: "/legal_mentions",
  file: "legal_mentions.html",
  title: "Mentions légales | TITAN",
  h1: "Mentions légales",
  eyebrow: "Confiance",
  description: "Éditeur, contact, hébergement, prestataires, propriété intellectuelle et crédits des composants libres de TITAN.",
  ref: "Informations éditeur et crédits",
  updated: "28 décembre 2026",
  nav: legalNav,
  body: `<h2>Éditeur</h2>${editeur(ETAT, MAIL)}
<h2>Hébergement et prestataires</h2><ul><li><strong>Site</strong> : ${hebergeur(ETAT.hebergeurs.site)}</li><li><strong>Comptes et données</strong> : ${hebergeur(ETAT.hebergeurs.donnees)}</li><li><strong>Paiement des abonnements (TITAN+, Coach, Coach Ultra)</strong> : Google Play, dans l’application Android uniquement. TITAN ne collecte pas les numéros de carte bancaire. Le fournisseur de paiement historique reste intégré pour les droits existants, sans nouvelle vente web. Voir les <a href="/legal_cgu">conditions d’utilisation</a> pour la gestion et les remboursements.</li><li><strong>Publicité, mesure d’audience et e-mails</strong> : Google AdMob (version gratuite de l’application Android, après ton choix dans le formulaire de consentement), Google Analytics 4 (facultatif, après ton accord) et Resend (réponses de l’assistance). Le détail figure dans la politique de confidentialité, § 7.</li></ul>
<h2>Propriété intellectuelle</h2><p>Le code, les textes, les règles de progression, les mondes, gardiens et personnages, ainsi que l’identité visuelle de TITAN, sont protégés. Certains éléments de code, de texte et d’illustration ont été produits avec l’assistance d’outils d’intelligence artificielle ; l’équipe reste responsable de leur choix, de leur vérification et de leur publication. Toute reproduction non autorisée est interdite.</p>
<h2>Composants libres</h2><ul><li>Archivo — police sous licence SIL Open Font License, hébergée par TITAN.</li><li>Remix Icon — icônes sous licence Apache 2.0, hébergées par TITAN.</li><li>supabase-js — licence MIT.</li><li>qrcode-generator (Kazuhiko Arase) — licence MIT.</li><li>MapLibre GL JS et MapLibre Native — licences BSD.</li><li>PMTiles (Protomaps) — licence BSD.</li><li>tz-lookup — licence CC0. Sa table des fuseaux horaires vient de timezone-boundary-builder, donc d’OpenStreetMap (licence ODbL).</li><li>TweetNaCl.js — domaine public (Unlicense). Il vérifie le sceau d’un carnet sur ton appareil.</li></ul>
<h2 id="carte">Fond de carte</h2>
${Object.entries(CREDITS_LANGUES).map(([langue, c]) => `<p${langue === "fr" ? "" : ` lang="${langue}"`}>${c.carte.replace(/^(© OpenStreetMap.*?) \(openstreetmap\.org\/copyright\)/, '<a href="https://www.openstreetmap.org/copyright" rel="noopener">$1</a>')} ${c.relief}. ${c.responsabilite}</p>`).join("\n")}
<h2>Marques citées</h2><p>Garmin est une marque de Garmin Ltd. ou de ses filiales. Google Play, Android et Santé Connect sont des marques de Google LLC. Strava est une marque de Strava, Inc. CrossFit, HYROX et Zumba sont des marques de leurs titulaires, citées pour nommer un sport. QR Code est une marque de DENSO WAVE INCORPORATED. TITAN n’est affilié à aucune de ces entreprises.</p>
<h2>Responsabilité</h2><p>TITAN est fourni en l’état. Les informations affichées sont des repères personnels, pas des avis médicaux ou professionnels. Chacun reste responsable de sa pratique sportive.</p>
<h2>Données personnelles</h2><p>Voir la <a href="/legal_privacy">politique de confidentialité</a>. Contact RGPD : <a href="mailto:titanteam.app@gmail.com">titanteam.app@gmail.com</a>.</p>`,
});

/* ---------------------------------------------------------------- Community rules and moderation (LEG47) */
doc({
  route: "/regles-communaute",
  file: "regles-communaute.html",
  title: "Règles de la communauté et modération | TITAN",
  h1: "Règles de la communauté et modération",
  eyebrow: "Confiance",
  ref: "Version 4",
  updated: "27 décembre 2026",
  description: "Ce qui est interdit dans la communauté TITAN, comment signaler, ce que l’équipe peut décider, ce qui est automatique ou non, et comment contester une décision.",
  nav: legalNav,
  body: `<div class="pub-note"><strong>En une phrase.</strong> La communauté TITAN est faite pour s’encourager à bouger. Une personne de l’équipe décide de toute sanction, la motive, et tu peux la contester.</div>
<h2>Ce qui est interdit</h2>
<ul><li>Le harcèlement, les menaces et les propos haineux ou discriminatoires.</li><li>Les contenus illégaux.</li><li>L’usurpation d’identité : se faire passer pour une autre personne ou pour l’équipe.</li><li>La fraude et la triche : séances fictives, automatisation, exploitation d’une faille (voir les <a href="/legal_cgu">conditions d’utilisation</a>, article 6).</li><li>Le spam.</li><li>Les informations personnelles de tiers.</li></ul>
<p>Cela vaut pour ce que tu écris ou choisis d’afficher : nom affiché, Moments, messages de guilde et de discussion, réponse sous une séance, sortie proposée, inscription gravée sur un ouvrage, nom d’une Cordée, intitulés de défis, nom et annonces d’un club, messages entre un coach et un sportif. Tu peux à tout moment bloquer une personne.</p>
<h2>Signaler un contenu ou un comportement</h2>
<p>« Signaler » se trouve à côté de ce que les autres montrent : un club, une annonce, un message de coach, un Moment et ses réponses, un défi, une sortie, une équipe ou une Cordée, ses messages et l’inscription de son ouvrage, une demande d’ami, une personne. Tu choisis un motif ; seule l’équipe TITAN le lit, avec une copie du contenu. Là où le bouton n’envoie pas encore directement, il ouvre cette page : écris alors à <a href="mailto:${SUPPORT}">${SUPPORT}</a> en indiquant où tu as vu le problème (espace, date, nom affiché).</p>
<p><strong>Une personne de l’équipe lit chaque signalement sous ${LECTURE} heures</strong>, retire le contenu contraire aux règles et, si besoin, agit sur le compte. La décision peut demander plus de temps, et tu ne reçois pas toujours de réponse. Un signalement abusif peut lui-même être sanctionné.</p>
<h2>Se retrouver en vrai</h2>
<p>Une sortie se propose à des personnes que tu connais déjà. Choisis un lieu public et préviens quelqu’un de confiance. Avant ${AGE.publicite} ans, demande l’accord d’un parent. Tu peux refuser, partir ou bloquer une personne à tout moment, sans te justifier.</p>
<h2>Ce que l’équipe peut décider</h2>
${table(["Mesure", "Ce qu’elle change", "Ce qu’elle ne change pas"], [
  ["Retirer un message", "Un message de discussion signalé n’est plus visible des autres. Un nom affiché ou un autre contenu contraire aux règles est traité au cas par cas, par écrit.", "Ton compte."],
  ["Demander une vérification", "Une alerte s’affiche dans TITAN ; tu lis la demande et tu réponds une fois depuis la page <a href=\"/recours\">Recours</a>.", "Rien d’automatique : répondre ne déclenche aucune sanction."],
  ["Mettre une séance à l’écart", "La séance reste dans ton journal mais ne compte plus dans les classements ni les récompenses compétitives.", "Les XP et crédits déjà acquis."],
  ["Suspendre le compte", "Tu ne peux plus écrire dans TITAN : enregistrer une séance ou un objectif, acquérir une pièce de l’Atelier, ajouter des amis ou écrire dans la communauté, modifier ton profil, ni envoyer une demande d’assistance depuis l’application (écris alors par e-mail). Aucune durée n’est fixée d’avance : la suspension dure jusqu’à ce que l’équipe la lève, par exemple après un recours accepté.", "Ta progression et tes données, qui ne sont pas supprimées. Tu peux toujours supprimer ton compte, ou demander tes données par e-mail."],
  ["Bloquer le compte", "Réservé aux cas graves, décidé par une personne de l’équipe avec l’outil d’administration. Un recours contre un blocage est examiné à part par l’équipe.", "Tes droits sur tes données."],
])}
<h2>Ce qui est automatique, et ce qui ne l’est pas</h2>
<p>Un calcul automatique repère des séances inhabituelles (par exemple une vitesse impossible, deux séances qui se chevauchent ou une fréquence hors norme). Il sert à <strong>classer les comptes à examiner</strong> et à expliquer pourquoi, point par point, à la personne qui les examine. Il peut aussi <strong>retenir environ 24 heures</strong> les XP et crédits d’une séance à risque élevé, ou d’une séance qu’il ne peut pas évaluer (par exemple une séance saisie longtemps après sa date) : sans décision de l’équipe, ils sont crédités ensuite, et rien de ce qui est déjà acquis n’est jamais repris. Si ton compte est suspendu, les retenues restent en attente tant que la suspension dure. Ce calcul peut se tromper.</p>
<p>Il ne suspend ni ne bloque aucun compte. Toute suspension, tout blocage et toute mise à l’écart d’une séance sont décidés par une personne, avec un motif écrit, enregistrés avec son auteur et annulables.</p>
<h2>Contester une décision</h2>
<p>Si une séance est mise à l’écart ou si ton compte est suspendu, ouvre la page <a href="/recours">Recours</a> (connecté) et explique ce qui s’est passé, entre 10 et 500 caractères. Une personne de l’équipe relit ta demande et te répond avec une note que tu peux lire. Tu peux avoir cinq recours en attente ; après un refus, un nouveau recours sur le même objet est possible au bout de 7 jours. Accepter un recours lève la mise à l’écart ou la suspension.</p>
<h2>Combien de temps c’est conservé</h2>
<p>Les décisions de modération et les recours tranchés sont conservés 24 mois (une suspension encore en vigueur, ou une décision non annulée, est conservée tant qu’elle compte) ; les demandes de vérification et tes réponses, 12 mois. Sans ton identité si tu as supprimé ton compte (voir <a href="/legal_privacy">confidentialité</a> et <a href="/supprimer-mon-compte">suppression du compte</a>).</p>
<h2>Autres recours</h2>
<p>Tu peux aussi écrire à <a href="mailto:${SUPPORT}">${SUPPORT}</a>, ou introduire une réclamation auprès de la CNIL (cnil.fr) pour tes données personnelles.</p>`,
});

/* ---------------------------------------------------------------- Account deletion (public, required by Google Play) */
doc({
  route: "/supprimer-mon-compte",
  file: "supprimer-mon-compte.html",
  title: "Supprimer mon compte et mes données | TITAN",
  h1: "Supprimer mon compte TITAN",
  eyebrow: "Confiance",
  ref: "Version 15",
  updated: "29 décembre 2026",
  description: "Comment supprimer ton compte TITAN et tes données depuis l’application ou par e-mail, ce qui est effacé tout de suite, ce qui est conservé et combien de temps.",
  nav: legalNav,
  body: `<h2>Depuis l’application ou le site</h2>
<ol><li>Connecte-toi à TITAN (application Android ou <a href="/login">titan-app.fr</a>).</li><li>Ouvre <strong>Profil</strong>, puis la section <strong>Compte et données</strong>.</li><li>Si tu veux garder une copie, choisis d’abord <strong>Exporter toutes mes données</strong>.</li><li>Choisis <strong>Supprimer mon compte</strong>, écris <strong>SUPPRIMER</strong> pour confirmer, puis valide.</li></ol>
<p>La suppression est immédiate et définitive : elle ne peut pas être annulée.</p>
<h2>Si tu ne peux plus te connecter</h2>
<p>Écris à <a href="mailto:${SUPPORT}">${SUPPORT}</a> <strong>depuis l’adresse e-mail du compte</strong>, avec l’objet « Suppression de compte ». Nous supprimons le compte et te confirmons par e-mail, au plus tard sous un mois.</p>
<h2>Si tu es abonné à TITAN+</h2>
<p>Supprimer le compte ne résilie pas l’abonnement. Si tu t’es abonné dans l’application Android, résilie-le d’abord dans <a href="https://play.google.com/store/account/subscriptions" rel="noopener">tes abonnements Google Play</a> pour ne plus être facturé. Pour un abonnement plus ancien, souscrit sur le site, résilie-le auprès du prestataire indiqué sur ton reçu. Si tu es coach, les places TITAN+ de tes sportifs prennent fin avec ton compte.</p>
<h2>Ce qui est effacé tout de suite</h2>
<ul><li>Ton profil, tes séances, tes modèles de séance et les exercices que tu as créés, tes réglages du laboratoire et les résumés de tes traces, tes objectifs, ta progression, tes pièces de l’Atelier et ta collection.</li><li>Tes lettres à toi-même, tes chapitres de vie, tes semaines tenues réclamées, tes publicités facultatives regardées et ton monde TITAN LIVE (ressources, bâtiments, trouvailles).</li><li>Ta partie de l’Atlas : ton personnage, tes choix, tes objets, tes repères, ton Élan et le journal de tes gestes.</li><li>Tes parcours GPS, tes points personnels, tes zones privées et tes portions suivies, la clé technique de tes tracés partagés, tes pas enregistrés sur le serveur, tes liens Santé Connect et Garmin (les jetons Garmin sont effacés) et le suivi de leurs synchronisations, tes imports d’historique et leurs rapports, le numéro de tes carnets.</li><li>Tes amitiés, tes liens d’invitation, tes défis, tes cordées et tes titres de route, tes réponses aux propositions de repartir, tes participations aux saisons privées de club et leurs pauses, tes participations aux rencontres entre clubs et tes avis, tes réponses aux rendez-vous de club, tes présences déclarées et les séances que tu y as associées, tes messages, tes liens de coaching et ton appartenance à une guilde (si tu en étais le chef, elle passe au membre le plus ancien).</li><li>Ta place dans une Cordée et tes invitations à une Cordée, tes sorties proposées, tes réponses aux sorties et les séances que tu y as reliées, tes réponses sous les séances partagées, tes séances proposées, tes résultats de défis communs et ton profil sportif.</li><li>Tes mesures choisies pour un cairn, les jours où tu les as notées et les personnes à qui tu montrais ton chiffre.</li><li>Les tracés montrés à tes amis avec tes partages.</li><li>L’identifiant d’envoi de ton téléphone, tes choix d’avis et les avis préparés.</li><li>Tes demandes d’assistance, tes recours, tes signalements de bug et tes messages de contact.</li><li>Les copies techniques de tes messages dans le journal d’audit.</li><li>Les données de ton compte conservées sur ton appareil.</li></ul>
<h2>Ce qui est conservé, sans ton identité, et combien de temps</h2>
${table(["Donnée", "Ce qui reste", "Durée"], [
  ["Statistiques d’usage", "événements anonymes", "13 mois"],
  ["Copie technique des événements de facturation", "identifiants techniques ; le contenu de l’événement est vidé quand le compte est supprimé", "13 mois"],
  ["Décisions de modération", "type et date de la décision et motif écrit par l’administrateur, sans ton identité", "24 mois"],
  ["Journaux d’administration, signaux anti-triche, signalements traités", "traces sans identité", "12 mois"],
  ["Repère du compte supprimé", "une empreinte de son identifiant, la date et la façon dont il a été supprimé, sans nom ni e-mail, pour qu’une sauvegarde ne le fasse pas revenir", "45 jours"],
  ["Pierres posées sur un ouvrage de Cordée", "un total, sans nom, sans date et sans inscription", "tant que l’ouvrage existe"],
  ["Textes écrits pour un club ou une guilde (nom, présentation, rendez-vous, saisons, trophées)", "le texte, sans lien avec ton compte. Tes annonces, elles, sont effacées", "conservés avec le groupe"],
  ["Parrainages et tirages au sort", "un code, une date et des nombres", "conservés, sans ton identité"],
  ["Journal d’équilibre du jeu (montants, types d’opération)", "sans identité ni texte", "conservé : garantit l’équité du jeu pour les autres joueurs"],
])}
<p>Ces durées sont appliquées automatiquement chaque jour. Des copies de sauvegarde chiffrées, faites chaque nuit et rangées dans l’Union européenne, contiennent encore ton compte pendant un temps : elles sont effacées après environ 31 jours. Elles servent seulement à réparer une panne ou une perte de données. Les sauvegardes techniques du fournisseur de base de données expirent selon son propre calendrier. Le paiement d’un abonnement relève de Google Play (ou, pour un ancien abonnement, du prestataire indiqué sur ton reçu), qui conserve ses données selon ses propres obligations légales. Dans la version gratuite de l’application Android, ton choix publicitaire et l’identifiant publicitaire relèvent de Google et des réglages Android : la suppression du compte TITAN ne les efface pas. Tu peux réinitialiser ou supprimer cet identifiant dans les réglages Android.</p>
<h2>Tes autres droits</h2>
<p>Accès, export, rectification, opposition : voir la <a href="/legal_privacy">politique de confidentialité</a>. Tu peux aussi introduire une réclamation auprès de la CNIL (cnil.fr).</p>`,
});

/* ---------------------------------------------------------------- Trust centre */
doc({
  route: "/legal_hub",
  file: "legal_hub.html",
  title: "Centre de confiance : confidentialité, équité, sécurité | TITAN",
  h1: "Centre de confiance",
  eyebrow: "Confiance",
  description: "Les engagements de TITAN : privé par défaut, aucune progression vendue, aucune publicité sur le site, données exportables et supprimables.",
  nav: legalNav,
  body: `<p>Les <a href="/legal_cgu">conditions d’utilisation</a> expliquent Google Play, le renouvellement, la résiliation, les remboursements et la différence entre un achat vérifié et un accès offert ou de test.</p>
<h2>Nos engagements</h2>
<div class="pub-grid cols-2"><article class="pub-card pub-feature"><svg class="t-icon " viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></svg><h3>Privé par défaut</h3><p>Journal privé, amis sur demande acceptée, profil public désactivé, coach seulement avec ton accord.</p></article><a href="/niveaux-et-xp" class="pub-card pub-feature"><svg class="t-icon " viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6Z"/><path d="m8 12 3 3 5-6"/></svg><h3>Aucune progression vendue</h3><p>Mêmes formules et mêmes plafonds pour tous. TITAN+ n’achète ni XP, ni crédits, ni avance.</p></a><article class="pub-card pub-feature"><svg class="t-icon " viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg><h3>Une publicité encadrée</h3><p>Aucune publicité sur le site ni dans l’application Web. La version gratuite de l’application Android affiche des publicités Google AdMob : jamais avant le formulaire de consentement de Google ni pendant une séance, et aucune avec TITAN+ ou les offres Coach. Aucune revente de données.</p></article><article class="pub-card pub-feature"><svg class="t-icon " viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg><h3>Tes données, à toi</h3><p>Export JSON et CSV, suppression du compte depuis Profil.</p></article></div>
<h2>Documents</h2><ul><li><a href="/legal_privacy">Politique de confidentialité</a> — données, finalités, durées, droits.</li><li><a href="/legal_cgu">Conditions d’utilisation</a> — règles, TITAN+, équité, communauté.</li><li><a href="/legal_mentions">Mentions légales</a> — éditeur, hébergement, crédits.</li><li><a href="/regles-communaute">Règles de la communauté</a> — ce qui est interdit, comment signaler, ce que l’équipe peut faire, comment contester.</li><li><a href="/supprimer-mon-compte">Supprimer mon compte</a> — comment, et ce qui est effacé ou conservé.</li></ul>
<h2>Nous écrire</h2><p>Question, demande RGPD, signalement d’un contenu ou d’une faille : <a href="mailto:titanteam.app@gmail.com">titanteam.app@gmail.com</a>. Club, salle ou association : <a href="/partenariats">nos partenariats</a>.</p>`,
});

/* ---------------------------------------------------------------- Help */
const helpFaq = [
  ["Ma séance indique « en attente » : est-elle perdue ?", "Non. Elle est enregistrée sur ton appareil et partira toute seule quand le réseau reviendra. Tu la retrouves en haut de Progrès. Ne la saisis pas une deuxième fois."],
  ["Je n’ai pas reçu l’e-mail de confirmation.", "Vérifie les indésirables, puis utilise « Renvoyer l’e-mail » sur l’écran de connexion. Le lien ouvre directement la suite de l’inscription."],
  ["J’ai oublié mon mot de passe.", "Sur l’écran de connexion, « Mot de passe oublié » t’envoie un lien de réinitialisation."],
  ["Pourquoi cette séance n’a-t-elle pas donné d’XP ?", "Trois raisons possibles : le plafond du jour ou de la semaine était atteint, la séance a été saisie plus de 30 jours après sa date (elle compte alors comme historique), ou elle attend encore sa confirmation par le serveur."],
  ["Comment corriger ou supprimer une séance ?", "Progrès, puis la séance : « Modifier » ou « Archiver ». Les analyses et les records se mettent à jour ; l’XP n’est pas redonnée."],
  ["Comment installer TITAN sur mon téléphone ?", "Android : installe l’application TITAN Ascent depuis Google Play. Tu préfères le site ? Dans Chrome, menu ⋮ puis « Installer l’application ». iPhone (Safari) : bouton Partager puis « Sur l’écran d’accueil »."],
  ["Comment exporter ou supprimer mes données ?", "Réglages, Mes données : export JSON complet, export CSV du journal, suppression définitive du compte."],
  ["Comment arrêter TITAN+ ?", "L’abonnement se gère dans Google Play, avec le compte Google utilisé lors de l’achat : arrête le renouvellement dans tes abonnements Google Play ; l’accès reste actif jusqu’à la fin de la période payée."],
  ["Quelqu’un me harcèle.", "Bloque la personne depuis Communauté (menu de l’ami), puis écris-nous avec le nom affiché et ce qui s’est passé."],
];
const help = faq(helpFaq, "Les réponses rapides");
// The help centre (search, ten questions, votes and support form, wired by js/app/assistance.js) is written in tools/content/service-main.tpl:
// this generator only wraps it in the shared header, footer, metadata and FAQ schema, so a rebuild never reverts it.
writeFileSync(
  "service.html",
  page({
    route: "/service",
    gabarit: "aide",
    // « l’application de sport » stays inside the first 60 characters: it is what tells this TITAN apart from its namesakes when the
    // title is cut in a result page (/service: 37 impressions, 0 clic du 09 au 15/11/2026, requêtes visibles toutes « titan »).
    title: "Assistance et contact pour l’application sportive TITAN",
    description: "Assistance de TITAN, l’application de suivi sportif : connexion, séance en attente, XP, TITAN+, données, signalement. Trouve ta réponse ou écris à l’équipe.",
    schema: [help.schema],
    styles: ["/css/titan/aide.css?v=1"],
    scripts: ["/js/app/analytics.js?v=300.5", "/js/app/assistance.js?v=301.0"],
    body: readFileSync(new URL("./content/service-main.tpl", import.meta.url), "utf8"),
  }),
);

/* ---------------------------------------------------------------- Changelog */
// An entry without a version number (null) records a change of the legal documents between two releases (privacy policy § 13).
const releases = [
  [null, "Documents de confiance mis à jour", "29 décembre 2026", [
    "Politique de confidentialité (version 35) et suppression du compte (version 15) : elles nomment le tracé que tu peux choisir de montrer à tes amis, qui n’est pas encore ouvert. Il est réservé aux comptes de 15 ans ou plus. Tes amis reçoivent un dessin sans lieu ni échelle, et ton point de départ est caché d’avance sur le dessin.",
  ]],
  [null, "Documents de confiance mis à jour", "28 décembre 2026", [
    "Politique de confidentialité (version 32) et suppression du compte (version 12) : les phrases sur la sauvegarde chiffrée de chaque nuit sont plus complètes. Les durées ne changent pas.",
    "Politique de confidentialité (version 33) et suppression du compte (version 13) : elles nomment la mesure choisie et le cairn, qui ne sont pas encore ouverts. Les autres lisent un mot, jamais ton chiffre sans ton accord.",
    "Politique de confidentialité (version 34) et suppression du compte (version 14) : elles nomment Mon carnet, un fichier de tes séances que TITAN pourra sceller. Cette fonction n’est pas encore ouverte. TITAN ne garde aucune copie du fichier, seulement un numéro au hasard propre à ton compte, effacé avec lui.",
  ]],
  [null, "Politique de confidentialité mise à jour", "28 décembre 2026", [
    "Politique de confidentialité (version 21) et suppression du compte (version 7) : TITAN fait maintenant une sauvegarde chiffrée de sa base chaque nuit. Les textes nomment GitHub et Cloudflare, qui y participent, et disent qu’une sauvegarde est effacée après 31 jours environ.",
  ]],
  [null, "Conditions d’utilisation mises à jour", "27 décembre 2026", [
    "Conditions d’utilisation (version 14) : suivre des sportifs demande une offre Coach, 5 avec Coach et 15 avec Coach Ultra. TITAN+ seul et la version gratuite ne le permettent plus. Les prix ne changent pas.",
    "Être suivi par un coach reste gratuit. À la fin d’une offre Coach, les suivis sont mis en pause et rien n’est supprimé.",
  ]],
  [null, "Documents de confiance mis à jour", "27 décembre 2026", [
    "Politique de confidentialité (version 31) et suppression du compte (version 11) : elles nomment la Cordée, les sorties, les réponses, les défis communs, le profil sportif et les avis sur téléphone. Ces fonctions ne sont pas encore ouvertes. Le profil sportif est privé au départ et les avis demandent ton accord.",
    "Ces deux documents nomment aussi le repère gardé 45 jours après la suppression d’un compte, sans nom ni e-mail, pour qu’une sauvegarde ne le fasse pas revenir. Ils disent aussi ce qui reste à un club, à une guilde, à un parrainage ou à un tirage, sans lien avec toi.",
    "Règles de la communauté (version 4) : elles couvrent aussi les réponses, les sorties et l’inscription d’un ouvrage, et rappellent comment se retrouver en vrai.",
  ]],
  [null, "Politique de confidentialité mise à jour", "27 décembre 2026", [
    "Politique de confidentialité (version 30) : quand la fonction sera ouverte, tu pourras partager ton effort ressenti avec un coach. Ce choix est fermé au départ, il vaut pour un seul coach et tu peux le retirer à tout moment.",
  ]],
  [null, "Documents de confiance mis à jour", "26 décembre 2026", [
    "Politique de confidentialité (version 29) et suppression du compte (version 10) : elles nomment le laboratoire de performances, qui n’est pas encore ouvert, ses réglages et les résumés de tes traces. Toi seul les vois, ils sont dans l’export de tes données et effacés avec ton compte.",
  ]],
  [null, "Documents de confiance mis à jour", "26 décembre 2026", [
    "Politique de confidentialité (version 28) et suppression du compte (version 9) : elles nomment ce que TITAN enregistrera pour l’Atlas, la prochaine aventure, qui n’est pas encore ouverte. Toi seul vois ta partie, elle est dans l’export de tes données et effacée avec ton compte.",
    "Elles décrivent aussi la carte des sorties, avant son ouverture. Tu pourras cacher jusqu’à cinq endroits, et TITAN les retirera de chaque tracé que tu partages. Le fond de carte est produit par TITAN et hébergé chez Cloudflare, qui ne reçoit jamais ton tracé.",
  ]],
  [null, "Politique de confidentialité mise à jour", "26 décembre 2026", [
    "Politique de confidentialité (version 27) : quand la fonction sera ouverte, tu pourras garder le tracé d’un fichier de montre. Rien n’est gardé sans que tu le demandes, toi seul le vois, et la fréquence cardiaque n’y est que si tu as donné ton accord.",
  ]],
  [null, "Documents de confiance mis à jour", "26 décembre 2026", [
    "Politique de confidentialité (version 26) et suppression du compte (version 8) : elles nomment les modèles de séance et les exercices que tu pourras créer. Toi seul les vois, ils sont dans l’export de tes données et effacés avec ton compte.",
  ]],
  [null, "Conditions, confidentialité et règles de la communauté mises à jour", "26 décembre 2026", [
    "Conditions (version 13) : l’âge déclaré à l’inscription, la rétractation, la garantie légale de conformité et la façon dont les conditions changent.",
    "Politique de confidentialité (version 25) : la fréquence cardiaque, la gêne et le check-in hebdomadaire demandent un accord à part, que tu peux retirer dans Réglages. L’âge déclaré et les événements de partage sont nommés.",
    `Règles de la communauté (version 3) : « Signaler » se trouve à côté de ce que les autres montrent, et chaque signalement est lu sous ${LECTURE} heures.`,
  ]],
  [null, "Politique de confidentialité mise à jour", "26 décembre 2026", [
    "Politique de confidentialité (version 24) : si tu acceptes la mesure d’audience Google Analytics, Google reçoit aussi d’où vient ta visite, c’est-à-dire le domaine du site d’où tu viens et la campagne écrite dans le lien. La question t’est posée de nouveau, et un refus reste un refus.",
    "Elle nomme aussi la question facultative « Comment as-tu connu TITAN ? » et l’invitation gardée 7 jours au plus sur ton appareil pendant une inscription.",
  ]],
  [null, "Documents de confiance mis à jour", "25 décembre 2026", [
    "Politique de confidentialité (version 22) et suppression du compte : elles nomment ce que TITAN enregistrerait pour une publicité facultative regardée dans l’application iPhone (l’identifiant de la vue, l’emplacement, la date, le résultat et les crédits reçus). Ces lignes sont effacées avec le compte.",
  ]],
  [null, "Documents de confiance mis à jour", "24 décembre 2026", [
    "Conditions d’utilisation (version 12), politique de confidentialité (version 20), suppression du compte (version 6), mentions légales et centre de confiance : la version gratuite de l’application Android affiche des publicités Google AdMob depuis la version 2.0. Les textes précédents disaient encore le contraire.",
    "Ces publicités n’apparaissent qu’après ta réponse au formulaire de consentement de Google, jamais pendant une séance, jamais avec TITAN+ ou une offre Coach. Ton choix se change dans Profil, Confidentialité, « Gérer mes choix publicitaires ».",
  ]],
  [null, "Politique de confidentialité mise à jour", "9 décembre 2026", [
    "Politique de confidentialité (version 16) : le compteur de pas TITAN fonctionne aussi sur iPhone, avec l’accès « Mouvements et forme » et sans Apple Santé. Les nombres de pas restent sur ton téléphone ; aucun pas du compteur TITAN n’est envoyé à nos serveurs.",
  ]],
  [null, "Documents de confiance mis à jour", "26 novembre 2026", [
    "Politique de confidentialité (version 15) et suppression du compte (version 5) : une seule mise à jour réunit les compléments suivants, préparés pour la V2.0 et jamais publiés séparément.",
    "Elles nomment les imports d’historique (nom et empreinte du fichier, résultat de chaque ligne, retrait d’un lot). Le fichier importé n’est pas conservé et ces rapports sont effacés avec le compte.",
    "Un club peut tenir un agenda privé de rendez-vous ; la politique nomme tes réponses, ta place en attente quand c’est complet, tes rappels si tu les demandes, ta présence déclarée et la séance de ton journal que tu choisis d’associer au bilan, et précise que les membres ne lisent que des nombres de réponses, que seuls les administrateurs voient qui a répondu quoi et que le lieu précis n’est montré qu’à ceux qui viennent ; la page de suppression précise que tes réponses, tes présences et les séances associées sont effacées avec ton compte. Aucune séance n’est jamais écrite dans ton journal par un rendez-vous.",
    "Deux clubs peuvent jouer une rencontre privée ; la politique nomme ta participation, que tu choisis toi-même et peux arrêter, tes jours actifs comptés jusqu’à ta part et ton avis sur le score, et précise que l’autre club ne lit que le nom de ton club, son nombre de participants et son taux, à partir de 3 participants et arrêté chaque nuit ; la page de suppression précise que tes participations et tes avis sont effacés avec ton compte. Le récapitulatif d’une rencontre reste aux deux clubs, sans ton nom.",
    "Un club peut lancer une saison privée ; la politique nomme ta participation, que tu choisis toi-même et peux arrêter, tes pauses et tes jours actifs comptés, et précise que les autres membres ne lisent que des totaux, à partir de 3 participants ; la page de suppression précise que tes participations et leurs pauses sont effacées avec ton compte. Le bilan d’une saison terminée reste au club, sans ton nom.",
    "Quand une cordée est terminée, ses membres peuvent proposer de repartir sur un nouvel itinéraire ; la politique nomme ces propositions et tes réponses (accepter ou décliner), et la page de suppression précise que tes réponses sont effacées avec ton compte. Une proposition reste dans l’histoire de la cordée, sans ton nom.",
  ]],
  [null, "Documents de confiance mis à jour", "18 novembre 2026", [
    "Conditions d’utilisation (version 10), politique de confidentialité (version 14), suppression du compte (version 4) et mentions légales : l’application Android n’affiche aujourd’hui aucune publicité. Google AdMob n’y est décrit que pour une éventuelle version gratuite avec publicités : jamais avant le formulaire de consentement de Google, jamais pendant une séance, jamais avec TITAN+ ou une offre Coach.",
    "La politique de confidentialité nomme aussi les liens d’invitation personnels, les cordées et leurs titres de route, et le résultat d’un TITAN Duo ; la page de suppression du compte précise que tes liens d’invitation, tes cordées et tes titres de route sont effacés avec le compte.",
  ]],
  ["1.1", "Communauté, import d’activités et suivi", "3 novembre 2026", [
    "Séance : import d’un fichier GPX analysé sur ton appareil (distance, temps en mouvement, pauses, dénivelé, temps par kilomètre) ; connexion Garmin facultative, proposée dans Profil seulement lorsqu’elle est ouverte pour ton compte.",
    "Quêtes facultatives de la semaine et du mois, quête commune, saisons de 28 jours : un souvenir à la clé, jamais d’XP ni de crédits.",
    "Communauté : clubs privés, TITAN Duo sur quatorze jours, liens d’invitation à un défi, classement entre amis facultatif.",
    "Coaching : messages du suivi, modèles de séance et check-in hebdomadaire partagé seulement si le sportif le choisit.",
    "Longues sorties reconnues par des souvenirs dans le profil, sans XP en plus.",
    "Mesure de fréquentation Google Analytics, facultative et seulement après ton accord ; les conditions d’utilisation et la politique de confidentialité ont été mises à jour.",
  ]],
  ["300", "Ascension", "5 octobre 2026", [
    "Nouvelle application : cinq espaces (QG, Progrès, Séance, Aventure, Profil), mobile d’abord, hors ligne.",
    "XP calculée à partir de l’effort (durée × ressenti), mêmes plafonds pour tous ; séances anciennes en historique.",
    "Rang, maîtrise par sport, <a href=\"/motivation-sport\">cadence choisie avec semaines en pause</a>, collection.",
    "Récap hebdomadaire qui répond à de vraies questions, records avec leur séance source, objectifs avec projection.",
    "Aventure : balises, gardiens qui demandent de la constance, expéditions de saison.",
    "Communauté : amis par consentement, Moments, <a href=\"/defis-sportifs\">défis sans mise</a>, guilde par effort.",
    "Coaching consenti, Atelier (cosmétiques gagnés à l’effort), TITAN+ sans avantage de progression.",
    "Profil public optionnel avec QR, images à partager, profils privés par défaut, statistiques d’usage avec consentement.",
    "Sécurité serveur renforcée et purge des comptes inactifs corrigée.",
  ]],
  ["200", "Renaissance", "13 septembre 2026", ["Univers de quatre mondes, personnages, campagnes et gardiens.", "Objectifs datés, records contextualisés, espace coach consenti."]],
  ["90", "Le sport d’abord", "31 juillet 2026", ["Saisie recentrée sur le sport, musculation par séries, journal unifié avec calendrier."]],
  ["88", "Catalogue multisport", "30 juillet 2026", ["260 sports avec recherche par nom, alias et famille."]],
];
doc({
  route: "/changelog",
  file: "changelog.html",
  title: "Nouveautés de TITAN : les versions de l’application",
  h1: "Nouveautés",
  eyebrow: "Journal des versions",
  description: "Les évolutions importantes de TITAN, expliquées simplement : version 1.1 de novembre 2026, version 300 Ascension et versions précédentes.",
  body: releases.map(([v, name, date, items]) => `<h2>${v ? `v${v} — ` : ""}${name}</h2><p class="pub-fine">${date}</p><ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>`).join(""),
});

/* ---------------------------------------------------------------- Sports catalogue */
const sbx = { window: {} };
vm.createContext(sbx);
vm.runInContext(readFileSync("js/core/sports-catalog.js", "utf8"), sbx);
vm.runInContext(readFileSync("js/core/sports.js", "utf8"), sbx);
const SP = sbx.window.TitanSports;
const rows = sbx.window.TITAN_SPORTS_SNAPSHOT || [];
const byFamily = new Map();
for (const r of rows) {
  const fam = SP.familyOf(r[0]);
  if (!byFamily.has(fam)) byFamily.set(fam, []);
  byFamily.get(fam).push(r);
}
const FAMILY_TEXT = {
  endurance: "Distance, durée, allure ou vitesse, dénivelé et import GPX quand il existe.",
  force: "Exercices, séries, charges, répétitions et RIR, ou répétitions au poids du corps.",
  technique: "Cotations, essais et réussites, figures et durées selon la discipline.",
  jeu: "Durée, matchs, sets ou rounds selon le sport, et ressenti.",
  mobilite: "Durée et ressenti, pour le yoga, les étirements et la récupération active.",
};
// Representative sports first. The alphabetical catalogue remains complete without scripts.
const FAMILY_EXAMPLES = {
  endurance: ["running", "cycling", "swimming", "trail"],
  force: ["muscu_gym", "muscu_home", "pompes", "powerlifting"],
  technique: ["bouldering", "sport_climbing", "dance", "gymnastics"],
  jeu: ["football", "basketball", "tennis", "boxing"],
  mobilite: ["yoga", "pilates", "stretching", "taichi"],
};
const FAMILY_GUIDES = {
  endurance: [["/journal-course-a-pied", "Voir le journal de course à pied"], ["/suivi-velo", "Voir le journal vélo, gravel et VTT"]],
  force: [["/carnet-musculation", "Voir le carnet de musculation"]],
  technique: [["/suivi-escalade", "Comprendre les cotations d’escalade"], ["/cotations-voies-escalade", "Cotations de voie, françaises et YDS"]],
};
writeFileSync(
  "sports.html",
  page({
    route: "/sports",
    gabarit: "vitrine catalogue",
    scripts: ["/js/catalogue.js?v=3"],
    title: `Les ${rows.length} sports suivis par TITAN, famille par famille`,
    description: `Course, musculation, escalade, natation, raquette, combat, équipe, glisse : les ${rows.length} sports que TITAN journalise, avec leurs mesures.`,
    body: `<header class="pub-page-head"><div class="pub-wrap"><h1>${rows.length} sports</h1>
      <div hidden id="catalog-search"><label for="catalog-q">Recherche par sport</label><input id="catalog-q" class="asc-input" type="search" placeholder="Course, gravel, yoga…" autocomplete="off"><p role="status"></p></div>
      <nav class="pub-toc" aria-label="Familles">${[...byFamily.keys()].map(f => `<a href="#fam-${f}">${esc(SP.FAMILY_LABEL[f] || f)}</a>`).join("")}</nav></div></header>
      ${[...byFamily.entries()]
        .sort((a, b) => b[1].length - a[1].length)
        .map(([fam, list]) => {
          const guides = FAMILY_GUIDES[fam] || [];
          const examples = FAMILY_EXAMPLES[fam] || [];
          const order = id => examples.includes(id) ? examples.indexOf(id) : examples.length;
          const name = esc(SP.FAMILY_LABEL[fam] || fam);
          return `<section class="pub-section catalog-family" id="fam-${fam}" aria-labelledby="name-${fam}"><div class="pub-wrap"><div class="pub-head"><h2 id="name-${fam}">${name}</h2>
            <button type="button" class="asc-btn asc-btn-ghost" data-family-toggle data-place="Voir les ${list.length} sports" hidden aria-controls="list-${fam}" aria-expanded="false"></button></div>
            <div><p id="list-${fam}" class="pub-prose">${list.slice().sort((a,b) => order(a[0])-order(b[0]) || a[1].localeCompare(b[1], "fr")).map(([id,label]) =>
              `<a href="/onboarding?sport=${encodeURIComponent(id)}">${esc(label)}</a>`).join(" ")}</p>
            <p class="pub-lead pub-fine">${list.length} sports. ${FAMILY_TEXT[fam] || ""}</p>${guides.map(([href, label]) => `<a class="pub-link" href="${href}">${label}</a>`).join("")}</div></div></section>`;
        })
        .join("")}${sportif("/sports")}<div class="pub-wrap"><div class="pub-prose"><p class="pub-lead">TITAN adapte la saisie à ta discipline et calcule l’effort de la même façon pour tous : la durée et ton ressenti.</p><a class="pub-link" href="/suivi-sportif">Découvrir le suivi multisport</a><a class="pub-link" href="/outils-sport">Calculer une allure, une pente ou un volume de séance</a></div></div>${finalCta({ visuel: ecran("/sports") })}`,
  }),
);

/* ---------------------------------------------------------------- Partnerships */
doc({
  route: "/partenariats",
  file: "partenariats.html",
  title: "Partenariats : clubs, salles, coachs et associations | TITAN",
  h1: "Construire avec les clubs<br>et les coachs",
  eyebrow: "Partenariats",
  description: "Clubs, salles, associations et coachs : ce que TITAN peut apporter à vos sportifs, et nos conditions (aucune donnée revendue, aucune publicité sur le site).",
  body: `<p class="pub-lead">TITAN aide les sportifs à pratiquer régulièrement et à comprendre leurs progrès. Si vous accompagnez des sportifs, parlons-en.</p>
<h2>Ce qui existe déjà</h2><ul><li><strong>Espace coach</strong> : suivi consenti, périmètre choisi par le sportif, propositions de séances. Cinq sportifs suivis avec Coach, quinze avec Coach Ultra, TITAN+ inclus pour eux ; gratuit pour le sportif suivi. <a href="/pour-les-coachs">Voir le fonctionnement</a>.</li><li><strong>Équipes</strong> : un objectif d’effort hebdomadaire commun, pour un club ou une section.</li><li><strong>Défis entre amis</strong> : des minutes ou des jours actifs, sans mise. <a href="/defis-sportifs">Voir les défis</a>.</li><li><strong>Défis communs</strong> : des saisons collectives où chaque minute d’effort compte pareil, quel que soit le sport.</li></ul>
<h2>Nos conditions</h2><ul><li>Aucune donnée individuelle n’est partagée avec un partenaire sans le consentement explicite de la personne.</li><li>Aucune revente de données, aucune publicité sur le site.</li><li>Pas de progression achetable, y compris pour un partenaire.</li><li>Les mêmes <a href="/regles-communaute">règles de la communauté</a> pour tout le monde.</li></ul>
<h2>Nous écrire</h2><p><a href="mailto:${SUPPORT}?subject=Partenariat">${SUPPORT}</a> — présentez votre structure et ce que vous aimeriez construire.</p>`,
});

/* ---------------------------------------------------------------- Sport-specific guides */
const SPORTS_PARENT = ["/sports", "Les sports"];
const FEATURES_PARENT = ["/fonctionnalites", "Fonctionnalités"];

// Guides link to their neighbours from the content itself, so none depends on the footer alone to be found.
const GUIDES = {
  "/journal-course-a-pied": ["run", "Course à pied", "Allure, records et import GPX."],
  "/suivi-velo": ["bike", "Vélo, gravel et VTT", "Distance, dénivelé, GPX et longues sorties."],
  "/carnet-musculation": ["weight", "Musculation", "Séries, charges, routines et records."],
  "/suivi-escalade": ["mountain", "Escalade", "Cotations de bloc et carnet de séances."],
  "/suivi-sportif": ["layers", "Suivi multisport", "Un seul journal pour tous tes sports."],
  "/journal-entrainement": ["journal", "Journal d’entraînement", "Retrouver, corriger, exporter."],
  "/progression-sportive": ["chart", "Progression sportive", "Des comparaisons justes, avec leurs sources."],
  "/motivation-sport": ["calendar", "Motivation", "Des jours choisis, des pauses sans pénalité."],
  "/defis-sportifs": ["flag", "Défis et quêtes", "Entre amis, sans mise ni pression."],
  "/aventures-sportives": ["compass", "L’aventure", "Quatre mondes que ton sport rallume."],
  "/niveaux-et-xp": ["crown", "Niveaux et XP", "Les règles de la progression."],
  "/comprendre-mes-donnees": ["target", "Comprendre mes données", "Mesures, records et limites."],
  "/cotations-voies-escalade": ["mountain", "Cotations de voie", "Échelle française et YDS, du 5a au 8a."],
  "/modele-carnet-entrainement": ["download", "Modèles à imprimer", "Trois feuilles A4 et un tableur."],
  "/alternative-strava": ["lock", "TITAN ou Strava ?", "Ce que chacun fait, et l’import d’historique."],
};
const relatedGuides = (routes) => `<section class="pub-section"><div class="pub-wrap"><div class="pub-head"><h2>Guides voisins</h2></div>${cards(routes.map((r) => [...GUIDES[r], r]), 4)}</div></section>`;

// cta: the first button says what the visitor opens (same destination, /onboarding). At most 23 characters so that it stays on one
// line in a 320 px screen (measured on 18/11/2026).
// sport (M1): the page is about one sport of the catalogue; its buttons carry it to /onboarding (`?sport=`, read and checked there) and
// an example of that sport sits under the header (tools/lib/m1-preview.mjs: HTML and CSS only, nothing stored, nothing sent).
function seoGuide({ tool, lookup = gradeLookup, extra, route, file, title, h1, eyebrow, description, lead, sections, faqItems, parent, related = [], cta = "Commencer", sport = null }) {
  const f = faq(faqItems, "Questions fréquentes");
  const breadcrumb = breadcrumbTrail(route, eyebrow, parent);
  const isVolume = tool === "volume", athlete = sportif(route);
  const demo = EXAMPLES.some((e) => e.id === sport) && !isVolume ? previewSection({ only: sport }) : "";
  const more = extra?.link || (sport ? ["#essayer", "Voir un exemple"] : ["/fonctionnalites", "Toutes les fonctionnalités"]);
  writeFileSync(
    file,
    page({
      route,
      title,
      description,
      schema: [f.schema],
      styles: tool ? ["/css/public-calculators.css?v=3"] : extra?.styles || [],
      scripts: tool ? [`/js/public-${tool}.js?v=1`] : extra?.scripts || [],
      precharge: athlete ? precharge(route) + sportifPrecharge(route) : "",
      breadcrumb,
      body: `<header class="pub-page-head"><div class="pub-wrap">${breadcrumb.html}<h1>${h1}</h1>${tool === "grade" ? lookup : ""}<p class="pub-lead">${lead}</p><div class="pub-cta">${isVolume ? `<a class="asc-btn asc-btn-primary" href="#calc-title">Calculer mes séries ↓</a>` : extra?.first ? `<a class="asc-btn asc-btn-primary" href="${more[0]}">${more[1]}</a><a class="asc-btn asc-btn-secondary" href="/onboarding">${cta}</a>` : `<a class="asc-btn asc-btn-primary" href="${sport ? `/onboarding?sport=${sport}` : "/onboarding"}">${cta}</a><a class="asc-btn asc-btn-secondary" href="${more[0]}">${more[1]}</a>`}</div>${athlete}${ecran(route, { tot: !athlete })}</div></header>
        ${extra?.html || ""}${isVolume ? volumeTool : tool === "grade" ? "" : demo}<div class="pub-wrap"><article class="pub-article">${sections.map(([t, body, id]) => `<section${id ? ` id="${id}"` : ""}><h2>${t}</h2><div class="pub-prose">${body}</div></section>`).join("")}${toolsFor(route)}</article></div>${tool === "grade" ? demo : ""}${related.length ? relatedGuides(related) : ""}${f.html}${finalCta({ sport })}`,
    }),
  );
}

seoGuide({
  route: "/journal-course-a-pied",
  sport: "running",
  cta: "Commencer mon journal",
  parent: SPORTS_PARENT,
  file: "journal-course-a-pied.html",
  title: "Journal de course à pied : allure, records et progression | TITAN",
  h1: "Un journal de course<br>qui comprend tes sorties",
  eyebrow: "Course à pied",
  description: "Note tes sorties en distance et durée à la seconde, importe un GPX, suis ton allure sur des sorties comparables et tes records sur 1, 5, 10, 21,1 et 42,2 km.",
  lead: "Distance, durée à la seconde, allure, dénivelé : enregistre ta sortie en quelques secondes et vois si tu progresses vraiment.",
  sections: [
    ["Ce que tu enregistres", `<p>La distance et la durée (heures, minutes, secondes), ton ressenti de 1 à 10, et si tu veux une note. Un fichier GPX de ta montre remplit la distance, le temps en mouvement et le dénivelé ; le tracé du fichier importé n’est gardé que si tu le demandes.</p><p>Tu cours sur tapis ? <a href="/distance-tapis-course">Retrouve ta distance avec la vitesse affichée</a>.</p>`],
    ["Comment tes records sont calculés", `<p>Tes meilleurs temps sur 1, 5, 10, 21,1 et 42,2 km comparent des sorties entières dont la distance est à ±1 % de la référence. Chaque record garde sa séance source et l’historique de ses améliorations.</p>`],
    ["Ton allure, sur des sorties comparables", `<p>Le récap de la semaine compare ton allure sur des sorties de longueur proche, pour ne pas mélanger un fractionné et une sortie longue : « 5:02 /km contre 5:14 il y a deux mois ».</p>`],
    ["Importer un GPX", `<p>Le fichier est analysé sur ton appareil : distance, temps en mouvement, pauses, dénivelé positif et négatif et, quand l’enregistrement est complet, temps par kilomètre. Un GPX reste une importation, pas une preuve d’effort : tu choisis le sport et tu valides la séance avant qu’elle rejoigne ton journal.</p><p>Tu cours déjà avec Strava ? <a href="/alternative-strava">Compare les deux et importe ton historique</a>.</p>`],
    ["Une semaine régulière compte plus", `<p>Ton XP vient de l’effort : les 90 premières minutes comptent pleinement, les 90 suivantes à moitié. Une semaine régulière vaut mieux qu’un dimanche démesuré, et progresser en course demande des heures et des semaines de pratique.</p>`],
  ],
  faqItems: [
    ["Faut-il une montre GPS ?", "Non. La distance et la durée suffisent. Le GPX est un plus si tu en as un."],
    ["Les records sont-ils des segments de ma trace ?", "Non : ils comparent des sorties entières de distance proche. C’est moins flatteur, mais plus juste."],
    ["Le journal de course est-il gratuit ?", "Oui. Le journal, les records et le récap de la semaine sont gratuits, sans publicité sur le site."],
  ],
  related: ["/suivi-velo", "/progression-sportive", "/journal-entrainement", "/motivation-sport"],
});
seoGuide({
  route: "/calcul-volume-musculation",
  file: "calcul-volume-musculation.html",
  title: "Calculateur de volume en musculation par série | TITAN",
  description: "Calcule ton tonnage en kg, même si les charges et les répétitions changent à chaque série. Exemple détaillé et calcul gratuit sans compte avec TITAN Ascent.",
  h1: "Calculateur de volume<br>en musculation",
  eyebrow: "Tonnage par exercice",
  parent: ["/carnet-musculation", "Carnet de musculation"],
  tool: "volume",
  sport: "muscu_gym",
  lead: "Multiplie les répétitions de chaque série par la charge utilisée, puis additionne les résultats. Tu obtiens le volume de charge, aussi appelé tonnage.",
  cta: "Ouvrir mon carnet",
  sections: [
    ["Trois séries à 50 kg", `<p>Tu as prévu trois séries de dix répétitions au développé couché. Tu en fais dix, puis neuf, puis huit. Si tu notes seulement le programme prévu, tu comptes 1 500 kg. Voici ce que tu as vraiment soulevé.</p>
    ${table(["Série", "Répétitions × charge", "Volume"], [["1", "10 × 50 kg", "500 kg"], ["2", "9 × 50 kg", "450 kg"], ["3", "8 × 50 kg", "400 kg"]])}
    <p>Au total, 500 + 450 + 400 = <strong>1 350 kg</strong>. L’écart de 150 kg correspond aux trois répétitions manquantes. La prochaine fois, une neuvième répétition sur la dernière série porterait le total à 1 400 kg.</p>`],
    ["Et si la charge change ?", `<p>Après deux séries de dix à 40 kg, tu fais huit répétitions à 45 kg. Les deux premières séries représentent 800 kg et la dernière 360 kg. Ensemble, elles donnent 1 160 kg. Multiplier les 28 répétitions par la dernière charge surestimerait le résultat de 100 kg.</p>`],
    ["Même tonnage, deux séances différentes", `<p>Trois séries de dix à 40 kg et quatre séries de six à 50 kg donnent toutes les deux 1 200 kg. Dans le second cas tu as déplacé une charge plus lourde à chaque répétition. Le total seul masque cette différence.</p><p>Pour comparer deux dates, garde le même exercice, le même matériel et une amplitude comparable. Note à part les séries d’échauffement si tu les exclus de ton calcul. Garde cette convention d’une séance à l’autre.</p>`],
    ["Retrouver les séries la prochaine fois", `<p>Dans le <a href="/carnet-musculation">carnet gratuit de TITAN Ascent</a>, saisis chaque série avec sa charge et ses répétitions. Tu peux conserver jusqu’à cinq routines gratuites. L’essai sans compte reste sur cet appareil.</p><p><a href="/onboarding?sport=muscu_gym">Commencer une séance de musculation</a> ou <a href="/login?mode=signup">créer un compte gratuit</a> pour retrouver ton journal ailleurs.</p>`],
  ],
  faqItems: [
    ["Faut-il compter la barre ?", "Oui, indique la charge totale déplacée. Une barre de 20 kg et deux disques de 15 kg donnent 50 kg."],
    ["Comment compter les pompes sans lest ?", "Note les répétitions dans ton carnet. Le calculateur utilise une charge externe connue. Entrer ton poids entier donnerait une mesure trompeuse."],
    ["Le tonnage donne-t-il plus d’XP ?", "Non. Dans TITAN, le calcul d’XP tient compte de la durée et du ressenti. Les kilos saisis ici ne rapportent aucun point."],
  ],
  related: ["/carnet-musculation", "/progression-sportive", "/journal-entrainement", "/niveaux-et-xp"],
});

seoGuide({
  route: "/carnet-musculation",
  sport: "muscu_gym",
  cta: "Ouvrir mon carnet",
  parent: SPORTS_PARENT,
  file: "carnet-musculation.html",
  title: "Carnet de musculation gratuit : séries et charges | TITAN",
  h1: "Carnet de musculation<br>gratuit",
  eyebrow: "Musculation",
  description: "Note tes séries, tes répétitions et tes charges. Suis ta progression par exercice et réutilise jusqu’à 5 routines gratuites. Essaie TITAN sans compte.",
  lead: "Retrouve la charge de ta dernière séance, note tes répétitions et réutilise jusqu’à 5 routines gratuitement.",
  sections: [
    ["Comment remplir ton carnet ?", `<p>Au développé couché, tu fais 10, 9 puis 8 répétitions à 50 kg. Note les trois séries séparément. Cela représente 27 répétitions et 1 350 kg au total. <a href="/calcul-volume-musculation">Reprendre cet exemple dans le calculateur de volume</a>. La prochaine fois, tu sauras si tu as gagné une répétition à charge égale.</p><p>Le RIR indique combien de répétitions tu aurais encore pu faire en fin de série. Tu peux le laisser vide.</p><p>Ajoute tes exercices, puis chaque série : charge, répétitions et RIR si tu le suis. Duplique une série, réordonne les exercices, mémorise la séance en routine pour la recharger la prochaine fois (5 routines, 20 avec TITAN+).</p><p>À la salle sans téléphone ? <a href="/modele-carnet-entrainement#fiche-musculation">Imprime la fiche de musculation</a>.</p>`],
    ["Une progression lisible", `<p>Chaque exercice est suivi séparément, avec sa variante et son équipement : un squat goblet n’est pas un squat barre. Le récap répond à « ma force progresse-t-elle ? » avec ta meilleure série et son évolution.</p>`],
    ["Des records sans extrapolation", `<p>Le record de charge affiche les répétitions réellement faites. TITAN ne fabrique pas de 1RM estimé et rappelle qu’un volume plus élevé ne prouve pas, à lui seul, un gain de force.</p>`],
    ["Des routines pour ne pas tout ressaisir", `<p>Une routine garde tes exercices, tes séries, tes charges et tes répétitions. Recharge-la, ajuste ce qui a changé, enregistre. Cinq routines sont gratuites ; au-delà, celles que tu as déjà restent utilisables, et TITAN+ permet d’en garder jusqu’à vingt.</p>`],
    ["L’effort, pas le tonnage", `<p>L’XP vient de la durée et de ton ressenti, comme pour tous les sports : soulever plus lourd ne rapporte pas plus de points qu’une séance d’endurance de même effort.</p>`],
  ],
  faqItems: [
    ["Puis-je suivre des exercices au poids du corps ?", "Oui : les répétitions sont suivies sans inventer de charge."],
    ["Que se passe-t-il si je corrige une série ?", "Les records et analyses sont recalculés ; l’XP de la séance ne change pas."],
    ["Le carnet de musculation est-il gratuit ?", "Oui. Les séries, les records, la progression par exercice et cinq routines sont gratuits. TITAN+ porte le nombre de routines à vingt."],
  ],
  related: ["/progression-sportive", "/journal-entrainement", "/suivi-sportif", "/comprendre-mes-donnees"],
});
seoGuide({
  route: "/suivi-escalade",
  tool: "grade",
  sport: "bouldering",
  cta: "Ouvrir mon carnet",
  parent: SPORTS_PARENT,
  file: "suivi-escalade.html",
  title: "Cotations de bloc · Tableau Fontainebleau et V-scale | TITAN",
  h1: "Cotations de bloc en escalade :<br>les lire, puis suivre tes séances",
  eyebrow: "Escalade · bloc et voie",
  description: "Quelle cotation V pour un 6A en escalade ? Choisis ton niveau de bloc, lis la correspondance indicative Font et V-scale et note tes essais dans TITAN Ascent.",
  lead: "En bloc, 6A+ est un cran au-dessus de 6A sur l’échelle de Fontainebleau. Les correspondances avec la V-scale restent approximatives. Garde la cotation d’origine dans ton carnet.",
  sections: [
    ["Lire une cotation de bloc", `<p>En <strong>Fontainebleau</strong> (Font ou Fb), la difficulté augmente avec le chiffre, puis la lettre et le signe + : <strong>6A, 6A+, 6B, 6B+, 6C, 6C+, 7A</strong>. Cette suite illustre l’ordre, pas toute l’échelle. En <strong>V-scale</strong>, on rencontre par exemple V0, V1, V2, puis des nombres croissants.</p>
      ${table(["Système", "Exemple", "Ce qu’il faut garder"], [
        ["Fontainebleau, bloc", "6A+", "Le système Font/Fb et la cotation complète"],
        ["V-scale, bloc", "V3", "Le système V, sans conversion automatique"],
        ["Française, voie", "6a+", "La discipline voie et le mode d’assurage"],
        ["Couleur de salle", "Bleu", "Le nom de la salle et sa propre légende"],
      ])}
      <p>La notation habituelle distingue les majuscules du bloc (6A) et les minuscules de la voie (6a). Les couleurs dépendent de la salle ; demande sa légende. Pour la voie, lis le <a href="/cotations-voies-escalade">tableau des cotations françaises et YDS</a>. Les cotations restent des appréciations : le style et l’ouverture changent le ressenti.</p>
      <p class="pub-fine">Repères vérifiés le 2 novembre 2026 : <a href="https://thebmc.co.uk/en/indoor-climbing-grades-explained">British Mountaineering Council — comprendre les cotations en salle (en anglais)</a>.</p>`],
    ["L’échelle Fontainebleau et ses repères en V-scale", `<p>Du plus facile au plus difficile. En dessous de 6, la cotation Fontainebleau s’écrit le plus souvent sans lettre (4, 5, 5+) ; à partir de 6, chaque chiffre se divise en A, B et C, chacun avec ou sans +.</p>
      ${table(["Fontainebleau", "Repère en V-scale"], grades)}
      <p>Ce sont les repères que l’on retrouve le plus souvent dans les tableaux publiés. Ils restent <strong>indicatifs</strong> : d’une source à l’autre, la correspondance bouge d’un demi-degré, surtout dans les premiers niveaux, et une même cotation ne se grimpe pas pareil d’un site ou d’une salle à l’autre. Au-delà de 8A, les deux échelles continuent de la même façon.</p><p><a href="/onboarding?sport=bouldering">Noter ma séance de bloc</a>. Garde tes essais et tes réussites, même sans compte.</p>`, "tableau-bloc"],
    ["Équivalences : garder le système d’origine", `<p>Un tableau Font/V peut aider à se repérer, mais une conversion reste approximative. Une cotation de bloc ne décrit pas la même pratique qu’une cotation de voie. TITAN conserve donc <strong>la cotation dans son système d’origine</strong> et ne transforme pas un 6A en V3 ni en 6a.</p><p>Tu changes de salle ? Garde le lieu et le style dans tes notes plutôt que d’assimiler deux couleurs identiques. Tu passes dehors ? Le niveau réussi en salle ne garantit pas la réussite sur le rocher.</p><p class="pub-fine">Pour approfondir : <a href="https://www.mammut.com/fr/fr/stories-guides/bouldering-difficulty-scales-explained-climbers-guide">Mammut — échelles de bloc et limites des conversions</a> ; <a href="https://services.thebmc.co.uk/media/files/Skills/Leaflets/New%20Rock%20Climbers.pdf">BMC — débuter sur le rocher (PDF, en anglais)</a>.</p>`],
    ["Un exemple de carnet, sans fausse progression", `<p><strong>Exemple fictif de lecture du carnet</strong> : mardi, tu notes une meilleure réussite en 6A Font, 8 essais et 3 réussites. Jeudi, tu notes 6A+ Font, 12 essais et 4 réussites. Tu as réussi une cotation supérieure dans ce système, mais ces deux séances seules ne prouvent pas une progression durable.</p><p>Ajoute dans tes notes ce que les nombres oublient : même salle ou même secteur, dalle ou dévers, nouveau bloc ou passage déjà travaillé. Un essai non réussi garde son intérêt dans le carnet ; ne le saisis pas comme meilleure réussite. Le prochain repère peut être de refaire un passage avec moins d’essais, sans viser une cotation plus haute.</p>`],
    ["Ce que tu notes dans TITAN", `<p>La discipline (bloc, voie), le lieu, le mode d’assurage, le système de cotation, ta meilleure réussite, et si tu veux tes essais et réussites. La durée et le ressenti alimentent l’effort. Une cotation inconnue reste dans la séance sans recevoir de valeur inventée.</p><p>À la saisie, TITAN reconnaît en Fontainebleau un chiffre, une lettre à partir de 6 et un + éventuel (5+, 6A, 6B+, 7A) ; en V-scale, VB puis V0, V1, V2 et la suite ; en voie, la cotation française en minuscules (6a+). Une cotation écrite autrement t’est signalée avant l’enregistrement, pour que tu la corriges plutôt que de la laisser deviner.</p><p>Le récap montre l’évolution de ta meilleure cotation sur la période, par système, discipline et lieu, avec les séances sources. <a href="/comprendre-mes-donnees">Comprendre les mesures et leurs limites</a> ou <a href="/journal-entrainement">découvrir le journal, les corrections et l’export</a>.</p>`],
  ],
  faqItems: [
    ["Que veut dire 6A+ en bloc ?", "Dans le système Fontainebleau, 6A+ se situe entre 6A et 6B. Garde le nom du système avec la cotation pour éviter de la confondre avec une voie."],
    ["Une couleur correspond-elle toujours à la même cotation ?", "Non. Consulte la légende de ta salle et garde le lieu dans ton carnet. TITAN ne convertit pas une couleur en cotation."],
    ["Puis-je comparer un bloc 6A et une voie 6a ?", "Pas comme deux performances équivalentes. TITAN sépare la discipline et le système de cotation pour garder le contexte."],
    ["TITAN peut-il servir de carnet de croix ?", "En partie. TITAN garde, séance par séance, ta meilleure cotation réussie, tes essais et tes réussites, par système, discipline et lieu. Il ne tient pas une liste bloc par bloc ou voie par voie : écris le nom d’un passage dans la note de la séance si tu veux le retrouver."],
    ["Le carnet d’escalade est-il gratuit ?", "Oui. Le journal et ses exports sont gratuits et sans publicité sur le web. Tu peux essayer sans compte ; les séances restent alors sur cet appareil."],
  ],
  related: ["/progression-sportive", "/suivi-sportif", "/carnet-musculation", "/defis-sportifs"],
});
seoGuide({
  route: "/cotations-voies-escalade",
  tool: "grade",
  lookup: routeGradeLookup,
  extra: { link: ["/suivi-escalade", "Cotations de bloc"] },
  sport: "sport_climbing",
  cta: "Ouvrir mon carnet",
  parent: ["/suivi-escalade", "Escalade"],
  file: "cotations-voies-escalade.html",
  title: "Cotations d’escalade en voie · Tableau français et YDS | TITAN",
  h1: "Cotations d’escalade en voie :<br>du 5a au 8a, avec l’équivalent YDS",
  eyebrow: "Cotations de voie",
  description: "Un 5.10a américain vaut environ 6a en France. Tableau des cotations d’escalade en voie, du 5a au 8a, et le sens de « à vue », « flash » et « après travail ».",
  lead: "Un topo américain annonce 5.11d et tu grimpes en cotation française ? Compte autour de 7a. Choisis ta cotation pour lire l’équivalent, puis garde celle du topo dans ton carnet.",
  sections: [
    ["Tableau des cotations de voie", `${table(["Cotation française", "Repère YDS (États-Unis)"], routeGrades)}
      <p>Ces repères sont <strong>indicatifs</strong>. Les tableaux publiés tombent d’accord sur la plupart des lignes, mais 6c+ se lit 5.11b ou 5.11c selon la source. Une voie vaut aussi par sa longueur, son style et les habitudes du site.</p>
      <p class="pub-fine">Repères recoupés le 23 décembre 2026, notamment avec <a href="https://climbindex.co.uk/tools/grade-converter/">ClimbIndex (en anglais)</a> et <a href="https://en.wikipedia.org/wiki/Grade_(climbing)">l’article « Grade (climbing) » de Wikipédia (en anglais)</a>.</p>`, "tableau-voie"],
    ["Comment lire 6b+", `<p>Le chiffre donne le niveau général. La lettre le découpe en trois, de a à c. Le + ajoute un demi-cran. L’ordre est donc <strong>6a, 6a+, 6b, 6b+, 6c, 6c+, 7a</strong>. La cotation porte sur la voie entière, enchaînée sans se reposer sur la corde.</p><p>Aux États-Unis, le 5 de 5.10a désigne l’escalade avec corde. Le nombre après le point porte la difficulté : 5.9 est plus facile que 5.10a, même si 5.9 ressemble à un nombre décimal plus grand. À partir de 5.10, les lettres vont de a à d.</p>`],
    ["Et la cotation UIAA ?", `<p>L’échelle UIAA s’écrit en chiffres romains et reste courante en Allemagne et en Autriche. Nous ne la mettons pas dans le tableau, parce que les conversions publiées se contredisent : le même 6a y devient VI ou VI+. Sur place, fie-toi au tableau imprimé dans le topo du secteur.</p>`],
    ["À vue, flash, après travail", `<ul><li><strong>À vue</strong> : tu enchaînes la voie au premier essai, sans information sur les mouvements.</li><li><strong>Flash</strong> : au premier essai aussi, mais on t’a montré ou expliqué la voie.</li><li><strong>Après travail</strong> : tu l’enchaînes après un ou plusieurs essais.</li></ul><p>Un 6b à vue et un 6b après dix essais portent la même cotation sans raconter la même séance. En tête ou en moulinette, l’engagement change aussi. Écris-le dans ta note.</p>`],
    ["Voie ou bloc : deux échelles", `<p>Le 6a d’une voie s’écrit en minuscules, le 6A d’un bloc en majuscules. Un bloc concentre la difficulté sur quelques mouvements, si bien qu’un 6A de bloc paraît nettement plus dur que les mouvements d’une voie en 6a. Pour le bloc, utilise le <a href="/suivi-escalade#tableau-bloc">tableau Fontainebleau et V-scale</a>.</p>`],
    ["Noter tes voies dans TITAN", `<p>Choisis la discipline « Voie », le lieu et le mode d’assurage. Entre ta meilleure réussite en cotation française, puis tes essais et tes voies réussies si tu les comptes. TITAN n’enregistre pas le YDS pour la voie et ne convertit rien à ta place : reporte l’équivalent français et garde la cotation du topo dans la note.</p><p>Le récap suit ensuite ta meilleure cotation, séparément du bloc. <a href="/onboarding?sport=sport_climbing">Noter ma séance de voie</a>, sans compte pour commencer.</p>`],
  ],
  faqItems: [
    ["À quoi correspond 5.12a en cotation française ?", "À 7a+ environ. C’est un repère indicatif : le style de la voie et le site changent le ressenti."],
    ["Un 6a en voie vaut-il un 6A en bloc ?", "Non. Les deux échelles se ressemblent à l’écrit, mais un 6A de bloc demande des mouvements plus difficiles que ceux d’une voie en 6a."],
    ["Pourquoi 5.9 est-il plus facile que 5.10a ?", "Le nombre après le point se lit comme un entier : 9 vient avant 10. Ce n’est pas un nombre décimal."],
  ],
  related: ["/suivi-escalade", "/progression-sportive", "/suivi-sportif", "/modele-carnet-entrainement"],
});

mkdirSync("assets/modeles", { recursive: true });
writeFileSync(CSV_PATH.slice(1), csv);
seoGuide({
  route: "/modele-carnet-entrainement",
  cta: "Essayer le journal",
  parent: ["/journal-entrainement", "Journal d’entraînement"],
  file: "modele-carnet-entrainement.html",
  title: "Carnet d’entraînement à imprimer et modèle tableur | TITAN",
  h1: "Carnet d’entraînement<br>à imprimer, gratuit",
  eyebrow: "Modèles",
  description: "Trois feuilles A4 à imprimer ou à enregistrer en PDF : multisport, musculation, course à pied. Et un modèle CSV pour Excel ou LibreOffice. Sans inscription.",
  lead: "Une feuille pour la salle, une pour tes sorties, une pour tout le reste. Imprime-les, ou ouvre le modèle dans ton tableur. Aucun compte n’est demandé.",
  extra: { first: true, link: ["#modeles", "Voir les trois feuilles ↓"], html: templateBlock, styles: ["/css/print-templates.css?v=1"], scripts: ["/js/public-print.js?v=1"] },
  sections: [
    ["Le modèle pour Excel ou LibreOffice", `<p><a href="${CSV_PATH}" download>Télécharger le modèle (CSV)</a>. Il s’ouvre dans Excel, LibreOffice et Google Sheets. Trois lignes d’exemple montrent le format ; efface-les avant de commencer.</p>${table(["Colonne", "À écrire"], [["date, heure", "02/11/2026 et 18:30"], ["sport", "Course à pied, Natation…"], ["durée", "0:44:00, en heures, minutes, secondes"], ["distance, unité", "8 et km, ou 1500 et m. Vide si le sport n’a pas de distance"], ["ressenti", "De 1, très facile, à 10, effort maximal"], ["note", "Ce que tu veux retrouver"]])}`],
    ["Enregistrer une feuille en PDF", `<p>Appuie sur « Imprimer », puis choisis « Enregistrer au format PDF » à la place de ton imprimante. Sur téléphone, l’option se trouve dans le menu d’impression ou de partage. Les feuilles sont prévues en A4, au format portrait.</p>`],
    ["Que noter, sans y passer dix minutes", `<p>Trois choses suffisent pour relire une séance dans deux mois : <strong>ce que tu as fait</strong>, <strong>combien</strong> et <strong>comment tu l’as senti</strong>. « 8 km, 44 min, 6/10 » en dit déjà plus que « footing ».</p><p>En musculation, note la charge et les répétitions réelles de chaque série, y compris celle que tu n’as pas finie. « 60 × 8, 60 × 8, 60 × 7 » te dit quoi tenter la prochaine fois. En course, garde le parcours : une allure se compare mieux sur la même boucle.</p>`],
    ["Relire ton carnet une fois par mois", `<p>Prends deux séances comparables, à quatre semaines d’écart. Même exercice ou même distance, ressenti proche. Si la charge monte ou si le chrono baisse pour un effort égal, tu progresses. Pour le calcul, sers-toi du <a href="/comparer-chronos">comparateur de chronos</a> ou du <a href="/calcul-volume-musculation">calculateur de volume</a>.</p>`],
    ["Papier, tableur ou application ?", `<p>Le papier va vite et ne tombe pas en panne de batterie. Le tableur calcule ce que tu lui demandes. Une application retrouve ta dernière séance et tes records sans formule à écrire. Si tu veux ça, le <a href="/journal-entrainement">journal TITAN</a> est gratuit et s’essaie sans compte.</p><p>Tu n’as pas à recopier ton tableur. Avec un compte gratuit, ouvre « Réglages », puis « Importer » et « Un historique ». Choisis ton fichier. Un aperçu s’affiche avant l’ajout. L’import prend les séances de plus de 30 jours ; les plus récentes se saisissent à la main. Les séances importées rejoignent ton historique sans donner d’XP.</p>`],
  ],
  faqItems: [
    ["Les modèles sont-ils vraiment gratuits ?", "Oui, sans inscription ni adresse e-mail. Tu peux les imprimer autant de fois que tu veux, y compris pour ton club ou tes élèves."],
    ["Puis-je modifier les colonnes du tableur ?", "Oui. Pour l’importer ensuite dans TITAN, garde au moins la date, l’heure, le sport et la durée. Tu peux indiquer à l’import à quoi correspond chaque colonne."],
    ["Les séries de musculation sont-elles importées ?", "Non. L’import reprend la date, la durée, la distance, le ressenti et la note. Écris tes séries dans la note, ou saisis les prochaines dans le carnet de musculation."],
  ],
  related: ["/journal-entrainement", "/carnet-musculation", "/journal-course-a-pied", "/comprendre-mes-donnees"],
});

/* Strava's side of the comparison is limited to what Strava's own help centre lists as subscription features (help article 15402044, read
   through search extracts on 26/12/2026). No price, no ranking, no claim about what Strava lacks: those change without notice. Strength
   training is not an argument here: Strava has logged sets, repetitions and weights since May 2026. Check every row before moving the date. */
seoGuide({
  route: "/alternative-strava",
  cta: "Essayer sans compte",
  parent: FEATURES_PARENT,
  file: "alternative-strava.html",
  title: "Alternative à Strava · Journal privé et gratuit | TITAN",
  h1: "Une alternative à Strava,<br>ou un journal à côté ?",
  eyebrow: "TITAN ou Strava",
  description: "Tu cherches un journal privé qui réunit course, escalade et padel ? Ce que TITAN fait, ce qu’il ne fait pas, et comment importer ton historique Strava.",
  lead: "TITAN ne remplace pas tout Strava. Il n’a pas de segments. C’est un journal privé par défaut, pensé pour ceux qui pratiquent plusieurs sports. Voici de quoi choisir, y compris de ne pas changer.",
  sections: [
    ["Choisir selon ce que tu cherches", `${table(["Tu veux surtout…", "Le bon choix"], [
      ["Te mesurer sur des segments", "Strava. TITAN n’en a pas"],
      ["Partager chaque sortie avec un grand réseau", "Strava"],
      ["Garder tes séances pour toi", "TITAN : le journal est privé par défaut"],
      ["Avancer avec des proches qui font un autre sport", "TITAN : un défi se compte en jours actifs ou en minutes d’effort"],
      ["Suivre course, escalade et padel ensemble", `TITAN : ${rows.length} sports, chacun avec ses mesures`],
      ["Que ton sport fasse avancer un jeu", "TITAN : niveaux, quatre mondes, défis entre amis"],
    ])}<p>Rien n’oblige à trancher. Tu peux continuer d’enregistrer tes sorties GPS avec ta montre ou Strava, et tenir dans TITAN le journal qui réunit tout le reste.</p><p class="pub-fine">Les fonctions de Strava ont été relues le 26 décembre 2026 dans son centre d’aide. Elles changent : en cas de doute, sa page a raison.</p>`],
    ["Ce qui est gratuit dans TITAN", `<p>Le journal complet, tous les sports, les records avec leur séance source, les objectifs et l’export CSV sont gratuits, sans limite de durée. Le site n’affiche pas de publicité. <a href="/titan-plus">TITAN+</a> est un abonnement facultatif : il ajoute notamment des comparaisons jusqu’à 26 semaines et davantage de routines.</p><p>Côté Strava, le centre d’aide range dans l’abonnement les itinéraires, les objectifs, l’effort relatif et les classements filtrés des segments. L’offre évolue : <a href="https://support.strava.com/fr/articles/15402044-les-fonctionnalites-de-l-abonnement-strava">vérifie la liste à jour chez Strava</a>.</p>`],
    ["Importer ton historique Strava", `<ol><li>Le plus sûr : mets d’abord Strava en anglais. Les titres des colonnes suivent la langue de ton compte. TITAN lit aussi les archives en français.</li><li>Sur le site de Strava, dans les réglages de ton compte, demande une archive de tes données. Elle arrive par e-mail, parfois après quelques heures. <a href="https://support.strava.com/fr/articles/15401919-comment-exporter-mes-donnees-strava">La marche à suivre de Strava</a>. Demander l’archive et supprimer le compte sont deux actions distinctes : arrête-toi à la première.</li><li>Ouvre l’archive et repère le fichier <strong>activities.csv</strong>.</li><li>Dans TITAN, avec un compte gratuit, ouvre « Réglages », puis « Importer » et « Un historique ».</li><li>Vérifie l’aperçu. Les sports que TITAN ne reconnaît pas te sont présentés pour que tu les classes ou les ignores.</li></ol>
      <p>L’import reprend la date, le sport, la durée et la distance. Il ne reprend ni les tracés, ni les photos, ni les kudos. Il concerne les séances de plus de 30 jours, à raison de 300 par jour au plus : un gros historique se termine en rouvrant le même fichier le lendemain. Ces séances alimentent ton historique, sans XP. Et si le résultat ne te convient pas, tu peux retirer l’import.</p>`],
    ["Tes prochaines sorties", `<p>Saisis la distance et le temps, ou importe le fichier GPX de ta sortie : TITAN le lit sur ton appareil et en tire la distance, le temps en mouvement et le dénivelé. Dans l’application Android, tu peux aussi choisir des séances présentes dans Santé Connect. En revanche, TITAN ne récupère pas tout seul tes activités Strava.</p>`],
    ["Qui voit tes séances", `<p>Personne, tant que tu ne changes rien. Le profil public est désactivé, les amis se font sur demande acceptée, et tu partages une chose à la fois. Le tracé d’un GPX importé n’est gardé que si tu le demandes, et toi seul le vois. <a href="/legal_privacy">Le détail, donnée par donnée</a>.</p>`],
  ],
  faqItems: [
    ["TITAN est-il lié à Strava ?", "Non. TITAN est un projet français indépendant. Strava est une marque de Strava, Inc., citée ici pour aider à choisir."],
    ["Dois-je supprimer mon compte Strava pour importer mes séances ?", "Non. Tu demandes une copie de tes données et tu gardes ton compte si tu le souhaites."],
    ["Puis-je repartir de TITAN avec mes données ?", "Oui. Le journal s’exporte en CSV et toutes tes données en JSON, gratuitement et à tout moment."],
    ["Mes proches font un autre sport : peut-on avancer ensemble ?", "Oui. Un défi entre amis se compte en jours actifs ou en minutes d’effort, quel que soit le sport de chacun. Vous pouvez additionner vos efforts ou les comparer. C’est gratuit."],
  ],
  related: ["/suivi-sportif", "/journal-entrainement", "/carnet-musculation", "/modele-carnet-entrainement"],
});

seoGuide({
  route: "/suivi-sportif",
  cta: "Commencer mon journal",
  parent: SPORTS_PARENT,
  file: "suivi-sportif.html",
  title: "Application de suivi multisport : un seul journal | TITAN",
  h1: "Tous tes sports,<br>un seul journal",
  eyebrow: "Multisport",
  description: "Course, musculation, natation, padel, yoga : un journal multisport qui adapte la saisie à chaque discipline et compare l’effort de façon juste.",
  lead: "Tu cours le mardi, tu grimpes le jeudi et tu joues au padel le samedi ? Un seul journal, des mesures adaptées à chaque sport.",
  sections: [
    ["Chaque sport ses champs", `<p>${rows.length} sports, chacun avec sa famille et ses mesures : distance et allure, séries et charges, <a href="/cotations-voies-escalade">cotations d’escalade</a>, durée et ressenti. <a href="/sports">Voir le catalogue</a>. Pour retrouver tes séances par date, ouvre le <a href="/journal-entrainement">journal d’entraînement</a>. Tu viens d’une application centrée sur les sorties GPS ? <a href="/alternative-strava">Compare TITAN et Strava</a> avant de changer.</p>`],
    ["Un effort comparable", `<p>Pour additionner des sports différents sans les trahir, TITAN utilise des minutes d’effort : la durée comptée multipliée par ton ressenti. Une séance typique de 45 minutes rapporte environ ${typical.xp} XP, quel que soit le sport.</p>`],
    ["Où va ton temps", `<p>Le récap montre la part de chaque famille (endurance, force, technique, jeu, mobilité) sur douze semaines, et ton sport de la semaine.</p>`],
    ["Cinq familles, des mesures qui ont du sens", `<p><strong>Endurance</strong> : distance, durée à la seconde, allure ou vitesse, dénivelé. <strong>Force</strong> : exercices, séries, charges, répétitions. <strong>Technique</strong> : cotations, essais et réussites. <strong>Jeu et combat</strong> : durée, matchs, sets ou rounds. <strong>Mobilité</strong> : durée et ressenti. Une mesure que tu ne donnes pas reste vide : TITAN n’invente rien pour remplir un graphique.</p>`],
    ["Une progression par sport, et une pour toi", `<p>Chaque sport a son niveau : dix paliers qui demandent des heures et des semaines de pratique. Ton grade, lui, avance avec toutes tes séances, selon la même formule quel que soit le sport. Records, objectifs et récap de la semaine restent rangés sport par sport. <a href="/niveaux-et-xp">Les règles de progression</a>.</p>`],
  ],
  faqItems: [
    ["Mon sport n’est pas dans la liste.", "Écris-nous : le catalogue s’enrichit régulièrement. En attendant, choisis le sport le plus proche."],
    ["Puis-je enregistrer deux sports le même jour ?", "Oui. Chaque séance garde son sport et ses mesures. Pour l’aventure, plusieurs séances le même jour comptent pour un seul jour actif."],
    ["Le suivi multisport est-il gratuit ?", "Oui. Le journal, les 260 sports, les records, les objectifs et le récap de la semaine sont gratuits, sans limite de durée."],
  ],
  related: ["/journal-course-a-pied", "/suivi-velo", "/carnet-musculation", "/suivi-escalade"],
});
seoGuide({
  route: "/journal-entrainement",
  cta: "Commencer mon journal",
  parent: FEATURES_PARENT,
  file: "journal-entrainement.html",
  title: "Journal d’entraînement gratuit pour 260 sports | TITAN",
  h1: "Journal d’entraînement<br>gratuit et multisport",
  eyebrow: "Journal",
  description: "Note tes séances, même hors ligne. Retrouve tes entraînements dans le calendrier, compare tes performances et exporte ton journal en CSV. Essai sans compte.",
  lead: "Course, vélo, musculation… Garde tes séances au même endroit et compare chaque sortie à la précédente dans le même sport.",
  sections: [
    ["Une semaine dans ton carnet", `<p>Le mardi, tu cours 5 km en 30 min. Le jeudi, tu fais trois séries de huit squats à 40 kg. Le dimanche, tu refais la même boucle en 29 min 30. Ton journal réunit les trois séances. Pour mesurer ton allure, compare les deux sorties : tu passes de 6 min à 5 min 54 par kilomètre.</p><p>Note aussi ce qui change, par exemple « vent de face au retour ». Tu retrouveras le contexte à côté du chrono. <a href="/onboarding?sport=running">Commencer par une sortie</a> ou <a href="/onboarding?sport=muscu_gym">noter mes séries</a>.</p>`],
    ["Retrouver une séance", `<p>Tu cherches ta dernière sortie de 10 km ? Filtre par sport et par période, ou ouvre une date dans le calendrier. La fiche de la séance réunit tes mesures, tes notes et tes éventuels records.</p><p>Pour suivre un sport en particulier, consulte le <a href="/journal-course-a-pied">journal de course à pied</a>, le <a href="/carnet-musculation">carnet de musculation</a> ou le <a href="/suivi-escalade">carnet d’escalade</a>.</p>`],
    ["Corriger ou archiver une séance", `<p>Une erreur de saisie se corrige : les analyses et records se mettent à jour, l’XP ne bouge pas. Une séance archivée peut être restaurée.</p>`],
    ["Hors ligne et exportable", `<p>Une séance enregistrée sans réseau reste sur l’appareil et se synchronise toute seule. Tout ton journal s’exporte en CSV, toutes tes données en JSON.</p><p>Tu préfères le papier ou un tableur ? Prends un de nos <a href="/modele-carnet-entrainement">modèles à imprimer</a>. Tu pourras importer le tableur plus tard.</p>`],
    ["Ce que contient une séance", `<p>Un sport, une date, puis les mesures utiles : distance et durée pour une sortie, exercices et séries en musculation, cotations en escalade, durée et ressenti pour tout le reste. Ajoute une note si tu veux te souvenir du contexte. Une séance n’est comptée qu’une fois, qu’elle vienne d’une saisie ou d’un fichier importé.</p>`],
    ["Une séance oubliée a sa place", `<p>Tu peux ajouter une séance après coup. Saisie plus de 30 jours après sa date, elle rejoint ton historique : elle compte pour le journal, les records et le niveau par sport, sans XP. Pour en reprendre beaucoup d’un coup, lis comment <a href="/alternative-strava">importer un historique Strava</a>.</p>`],
    ["Du journal aux réponses", `<p>Le journal alimente le récap de la semaine, les records avec leur séance source, les objectifs et le bilan du mois et de l’année. <a href="/progression-sportive">Lire sa progression</a> ou <a href="/comprendre-mes-donnees">comprendre les mesures</a>.</p>`],
  ],
  faqItems: [
    ["Le journal est-il payant ?", "Non. Le journal complet est gratuit, sans limite de durée et sans publicité sur le site web."],
    ["Puis-je essayer le journal sans créer de compte ?", "Oui. En mode découverte, tes séances restent sur ton appareil ; elles peuvent rejoindre un compte créé ensuite."],
    ["Mes séances sont-elles visibles par d’autres ?", "Non. Le journal est privé par défaut ; un coach ne le voit qu’avec ton accord, sur le périmètre que tu choisis."],
  ],
  related: ["/suivi-sportif", "/journal-course-a-pied", "/carnet-musculation", "/progression-sportive"],
});
seoGuide({
  route: "/progression-sportive",
  parent: FEATURES_PARENT,
  file: "progression-sportive.html",
  title: "Comment mesurer sa progression sportive ? | TITAN",
  h1: "Progresser,<br>et le savoir vraiment",
  eyebrow: "Progression",
  description: "Volume, allure, charge, cotations, régularité : comment TITAN mesure ta progression sportive avec des comparaisons justes et leurs séances sources.",
  lead: "Une progression se lit sur des séances comparables, sur plusieurs semaines, avec leurs sources. C’est exactement ce que fait TITAN.",
  sections: [
    ["Comparer ce qui est comparable", `<p>L’allure se compare sur des sorties de longueur proche, la force exercice par exercice et variante par variante, l’escalade par système de cotation.</p><p>En salle, <a href="/calcul-volume-musculation">calcule le tonnage de tes séries</a> pour distinguer une hausse du volume et une hausse de la charge.</p>`],
    ["Sur la bonne durée", `<p>Le récap compare tes 4 dernières semaines aux 4 précédentes, ta semaine à tes semaines habituelles au même moment, et ta régularité aux jours que tu as visés.</p>`],
    ["Une progression de jeu qui respecte le sport", `<p>Le grade et le niveau par sport avancent lentement, à partir de l’effort réel et avec les mêmes plafonds pour tous. <a href="/niveaux-et-xp">Les règles</a>.</p>`],
    ["Des records qui ont une source", `<p>Chaque record renvoie à la séance qui l’a établi et garde l’historique de ses améliorations. Corriger ou archiver une séance recalcule les records : rien ne reste figé sur une erreur de saisie.</p>`],
    ["Des objectifs datés", `<p>Fixe un objectif en séances, en jours actifs, en minutes ou en kilomètres sur une période. TITAN projette ton rythme actuel pour te dire où tu en es. Un objectif sert à s’organiser : seules les séances donnent de l’XP.</p>`],
    ["Ce que TITAN ne prétend pas", `<p>Plus de volume ne veut pas dire meilleure performance, et un chiffre isolé ne prouve pas un progrès. TITAN indique combien de séances alimentent chaque calcul et signale les durées estimées. <a href="/comprendre-mes-donnees">Les définitions et leurs limites</a>.</p>`],
  ],
  faqItems: [
    ["TITAN me dit-il comment m’entraîner ?", "Il propose la prochaine action utile et dit toujours pourquoi, sans remplacer un coach ni un avis médical."],
    ["Sur combien de temps juger une progression ?", "Sur plusieurs semaines. Comparer tes 4 dernières semaines aux 4 précédentes est gratuit. TITAN+ compare aussi 12 ou 26 semaines."],
  ],
  related: ["/journal-entrainement", "/motivation-sport", "/journal-course-a-pied", "/carnet-musculation"],
});
seoGuide({
  route: "/motivation-sport",
  parent: ["/niveaux-et-xp", "Niveaux et XP"],
  file: "motivation-sport.html",
  title: "Garder la motivation pour le sport, sans culpabiliser | TITAN",
  h1: "La motivation<br>qui ne culpabilise pas",
  eyebrow: "Motivation",
  description: "Une cadence choisie, des pauses sans pénalité, une progression longue et une aventure qui avance avec tes séances : la motivation sans série à tenir.",
  lead: "Pas de flamme qui s’éteint, pas de compteur remis à zéro. Des jours choisis, et l’envie de revenir.",
  sections: [
    ["Des jours à ta mesure", `<p>Tu choisis combien de jours actifs viser par semaine, de 1 à 7. Une semaine tenue s’ajoute à ton parcours ; une semaine manquée ne détruit rien.</p>`],
    ["Les pauses font partie du sport", `<p>Vacances, blessure, examens : déclare une semaine en pause, elle ne compte ni pour ni contre toi. Tes niveaux et tes insignes restent.</p>`],
    ["Un monde qui réagit", `<p>Chaque jour actif allume une balise ; les gardiens récompensent la constance ; les défis communs te font avancer avec les autres. <a href="/aventures-sportives">L’aventure</a>.</p>`],
    ["Des défis sans mise, des quêtes sans pénalité", `<p>Entre amis, un défi se joue en minutes d’effort ou en jours actifs, sans rien à perdre. Chaque semaine et chaque mois, une quête facultative propose un cap : la réussir laisse un souvenir dans ta collection, la manquer ne coûte rien. <a href="/defis-sportifs">Défis et quêtes</a>.</p>`],
    ["Une progression qui ne se perd pas", `<p>Un niveau ou un insigne acquis le restent, même après une longue pause. L’XP vient de l’effort, avec les mêmes plafonds pour tous : inutile de vouloir rattraper une semaine en forçant un dimanche.</p>`],
  ],
  faqItems: [
    ["TITAN+ est-il nécessaire pour rester motivé ?", "Non. Cadence, progression, quatre campagnes et la Communauté sont gratuits."],
    ["Que se passe-t-il si je manque une semaine ?", "Rien ne se perd. La semaine n’est simplement pas ajoutée à ton parcours ; tu peux aussi la déclarer en pause."],
  ],
  related: ["/defis-sportifs", "/aventures-sportives", "/progression-sportive", "/niveaux-et-xp"],
});

seoGuide({
  route: "/suivi-velo",
  sport: "cycling",
  cta: "Ouvrir mon journal vélo",
  parent: SPORTS_PARENT,
  file: "suivi-velo.html",
  title: "Suivi vélo, gravel et VTT : journal, GPX et dénivelé | TITAN",
  h1: "Un journal vélo pour la route,<br>le gravel et le VTT",
  eyebrow: "Vélo · route, gravel, VTT",
  description: "Note tes sorties vélo, gravel ou VTT : distance, durée, dénivelé, terrain, et puissance si tu la mesures. Importe un GPX et garde tes longues sorties.",
  lead: "Route le dimanche, gravel en semaine, vélotaf tous les jours : chaque sortie garde ses mesures, et ton effort compte de la même façon.",
  sections: [
    ["Un sport par pratique", `<p>Vélo, cyclisme sur route, gravel, VTT, cyclo-cross, vélotaf, vélo d’intérieur : chaque pratique est un sport du catalogue, avec son propre niveau et ses propres records. Tu peux tout ranger sous « Vélo » ou distinguer tes pratiques. <a href="/sports">Voir les ${rows.length} sports</a>.</p>`],
    ["Ce que tu enregistres", `<p>La distance et la durée, ton ressenti de 1 à 10 et, si tu les as, le dénivelé, le terrain (route, chemin roulant, sentier technique, mixte), la cadence, la fréquence cardiaque moyenne et la puissance moyenne ou maximale. Rien n’est obligatoire au-delà de l’essentiel : une mesure absente reste absente.</p>`],
    ["Importer un GPX", `<p>Exporte la sortie depuis ton compteur ou ta montre, puis importe le fichier : TITAN en tire la distance, le temps en mouvement, les pauses, le dénivelé positif et négatif et, quand l’enregistrement est complet, le temps par kilomètre. L’analyse se fait sur ton appareil et le tracé du fichier importé n’est gardé que si tu le demandes. Un GPX reste une importation, pas une preuve d’effort.</p><p>Tes anciennes sorties sont sur Strava ? <a href="/alternative-strava">Voici comment importer ton historique</a>.</p>`],
    ["Les longues sorties ont leur place", `<p>50, 100 ou 200 km d’une traite, 4 ou 8 heures de sortie, 1 000 ou 3 000 m de dénivelé : ces efforts laissent un souvenir dans ton profil. Ils ne rapportent pas d’XP en plus : les 90 premières minutes comptent pleinement, les 90 suivantes à moitié, pour qu’une grande sortie n’écrase pas une semaine régulière.</p>`],
    ["Ta progression à vélo", `<p>Le récap de la semaine montre où va ton temps et si ton volume évolue sur quatre semaines. Ta plus longue distance est gardée comme record, avec sa séance source, et le niveau de chaque pratique avance avec tes heures et tes semaines. <a href="/progression-sportive">Lire sa progression</a>.</p>`],
  ],
  faqItems: [
    ["Faut-il un capteur de puissance ou un compteur GPS ?", "Non. La distance et la durée suffisent. La puissance, la cadence et le GPX sont des compléments si tu les as."],
    ["Le vélotaf compte-t-il ?", "Oui. Vélotaf est un sport du catalogue : chaque trajet enregistré est une séance, avec les mêmes règles d’effort que les autres."],
    ["Le vélo d’intérieur est-il suivi à part ?", "Oui. Vélo d’intérieur est un sport distinct, avec la résistance, la cadence et la puissance si tu les mesures."],
    ["Le journal vélo est-il gratuit ?", "Oui. Le journal, les records et l’import GPX sont gratuits, sans publicité sur le site."],
  ],
  related: ["/journal-course-a-pied", "/suivi-sportif", "/journal-entrainement", "/defis-sportifs"],
});
seoGuide({
  route: "/defis-sportifs",
  parent: FEATURES_PARENT,
  file: "defis-sportifs.html",
  title: "Défi sportif entre amis · Un exemple sur 7 jours | TITAN",
  h1: "Des défis sportifs<br>sans mise ni pression",
  eyebrow: "Défis et quêtes",
  description: "Un match de football ou trois footings ? Comparez vos minutes ou vos jours actifs sur une semaine et lancez un défi entre amis dans TITAN Ascent.",
  lead: "Un match de football de 90 minutes et trois footings de 30 minutes font jeu égal en durée. En jours actifs, le score change. À vous de choisir la règle de votre défi entre amis.",
  sections: [
    ["Les défis entre amis", `<p>Tu crées un défi et tu invites tes amis avec un lien à usage unique, qui ne contient aucune donnée personnelle. Le défi se compte en <strong>minutes d’effort</strong> ou en <strong>jours actifs</strong>, 90 minutes au plus par jour : une personne régulière peut tenir tête à quelqu’un qui s’entraîne beaucoup un seul jour. Aucun crédit n’est en jeu, et le résultat final est figé par le serveur.</p>`],
    ["Comment organiser un défi sur une semaine ?", `<p>Fixez une date de départ et une règle avant la première séance. Si tu joues au foot le dimanche et que ton ami court lundi, mercredi et vendredi, vous marquez 1 et 3 jours actifs. Deux matchs le dimanche comptent toujours pour une seule journée.</p><p>Choisissez les minutes pour comparer le temps consacré au sport, les jours actifs pour vous retrouver plus souvent. <a href="/suivi-sportif">Voir comment suivre plusieurs sports</a>.</p>`],
    ["Les quêtes de la semaine et du mois", `<p>Chaque semaine et chaque mois, TITAN te propose une quête facultative. La terminer laisse un souvenir dans ta collection ; elle ne donne ni XP ni crédits, et la manquer ne retire rien. Une quête commune réunit aussi, chaque semaine, celles et ceux qui choisissent d’y participer : tu n’y vois que le total, la cible et ta propre part.</p>`],
    ["TITAN Duo : quatorze jours à deux", `<p>Avec un ami accepté, tu t’engages pour quatorze jours. Un seul binôme à la fois, pour que l’engagement garde son sens.</p>`],
    ["Saisons et défis communs", `<p>Une saison dure 28 jours : y participer est un choix, se reposer ne coûte rien, et aucun classement n’y est affiché. Plusieurs fois par an, un défi commun rassemble toute la communauté face à un gardien de saison : chaque minute d’effort compte pareil, quel que soit le sport. <a href="/aventures-sportives">L’aventure et ses défis de saison</a>.</p>`],
    ["Équipe, clubs et classement entre amis", `<p>Une équipe partage un objectif d’effort hebdomadaire et un fil de discussion. Un club est l’espace privé d’un club réel, que l’on rejoint avec un code. Le classement entre amis est facultatif : personne n’y figure sans l’avoir choisi, et il regarde la régularité, jamais le volume.</p><p>Tu animes un club, une salle ou une association ? <a href="/partenariats">Voir les partenariats</a>.</p>`],
    ["Ce que les défis ne font jamais", `<p>Ils ne donnent ni XP, ni crédits, ni avance : seules tes séances font progresser ton grade, avec les mêmes plafonds pour tous. Ton journal reste privé par défaut. <a href="/niveaux-et-xp">Les règles de progression</a>.</p>`],
  ],
  faqItems: [
    ["Faut-il pratiquer le même sport pour se défier ?", "Non. Un défi compte des minutes d’effort ou des jours actifs : un coureur, une grimpeuse et un nageur peuvent s’y mesurer."],
    ["Que gagne-t-on à la fin d’un défi ?", "Rien qui s’achète ou qui fasse progresser plus vite : ni XP, ni crédits. Le résultat reste affiché, et c’est tout."],
    ["Peut-on participer sans compte ?", "Non. Les défis, les quêtes et TITAN Duo demandent un compte, parce qu’ils reposent sur des séances confirmées par le serveur."],
    ["Les défis sont-ils gratuits ?", "Oui. La Communauté, les défis, les quêtes et les expéditions font partie de l’offre gratuite."],
  ],
  related: ["/motivation-sport", "/aventures-sportives", "/niveaux-et-xp", "/suivi-sportif"],
});

/* ---------------------------------------------------------------- Sons et licences du village */
// Hors des moteurs et de tout menu tant que le village est fermé : seule la liste du village y mène. Les textes entiers sont dans licenses/village.txt.
const lien = (url, nom) => `<a href="${url}" rel="noopener">${nom}</a>`;
doc({
  route: "/credits",
  file: "credits.html",
  title: "Sons et licences du village | TITAN",
  h1: "Sons et licences du village",
  description: "Les sons, les personnages et les outils libres qui servent au village de TITAN, et leurs licences.",
  indexable: false,
  body: `<p>Le village est dessiné et écrit par TITAN. Il s’appuie aussi sur ces travaux libres. Merci à leurs auteurs.</p>
<h2>Sons</h2>
<ul><li>${lien("https://freedoom.github.io/", "Freedoom")} : voix des monstres et quelques bruits, © 2001-2024 les contributeurs du projet Freedoom (BSD).</li><li>MuseScore General : instruments, © 2018-2021 S. Christian Collins, d’après Fluid (R3) de Frank Wen et Michael Cowgill (MIT).</li><li>${lien("https://kenney.nl/", "Kenney")} : pas, chocs et bois (CC0).</li></ul>
<h2>Personnages</h2>
<ul><li>${lien("http://www.makehumancommunity.org/", "MakeHuman")} : les corps des habitants, avant leurs vêtements et leurs gestes (CC0).</li></ul>
<h2>Outils</h2>
<ul><li>${lien("https://threejs.org/", "three.js")} : le dessin en relief, © 2010-2026 les auteurs de three.js (MIT).</li><li>${lien("https://github.com/BinomialLLC/basis_universal", "basis_universal")} : la lecture des images, par Binomial (Apache 2.0).</li></ul>
<p><a href="/licenses/village.txt">Lire les licences entières</a></p>`,
});

/* ---------------------------------------------------------------- 404 */
writeFileSync(
  "404.html",
  page({
    route: "/404",
    title: "Page introuvable | TITAN",
    description: "Cette page n’existe pas ou plus. Retrouve ton accueil ou le site de TITAN.",
    indexable: false,
    gabarit: "perdu",
    body: `<div class="pub-vue" aria-hidden="true"></div><div class="pub-page-head"><div class="pub-wrap"><h1>Page introuvable</h1><p class="pub-lead">L’adresse est fausse ou la page a été retirée. Tes séances sont toujours là.</p><div class="pub-cta"><a class="asc-btn asc-btn-primary" href="/">Accueil</a></div></div></div>`,
  }),
);
console.log("Public docs v300: confidentialité, CGU, mentions, confiance, aide, nouveautés, sports, partenariats, 9 guides, 404.");
