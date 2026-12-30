// R7 : une seule source dit ce que TITAN vend, à qui, et ce qui manque encore (tools/content/etat-commercial.json). Les pages, dans leurs trois
// langues, la page des coachs et la fiche Google Play disent la même chose qu'elle.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { ETAT, editeur, hebergeur, manques, mediateurCgu, vendeurCgu, venteOuverte, SIGNALEMENT_HEURES } from "../tools/lib/etat-commercial.mjs";

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const texte = (html) => html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|[  ]/g, " ").replace(/&shy;|<wbr>/g, "").replace(/\s+/g, " ");
const A = createRequire(import.meta.url)("../js/core/accords.js");
const POLITIQUES = { fr: "legal_privacy.html", en: "en/privacy.html", de: "de/datenschutz.html" };

const VENDEUR = { nom: "Exemple EI", adresse: "1 rue de l’Exemple, 00000 Exempleville", telephone: "00 00 00 00 00", immatriculation: "RCS Exempleville 000 000 000", tva: null };
const MEDIATEUR = { nom: "Médiateur d’exemple", adresse: "2 rue de l’Exemple", site: "https://mediateur.example" };

test("l'état déclaré est celui du code : vente, publicité, âge et version des conditions", () => {
  const config = lire("js/config.js");
  assert.equal(ETAT.vente.site, /webCheckout: true/.test(config));
  assert.equal(ETAT.publicite.site, /adsEnabled: true/.test(config));
  assert.equal(ETAT.age.minimum, A.AGE_MIN);
  assert.equal(ETAT.age.publicite, A.AGE_PUBLICITE);
  assert.equal(ETAT.age.suivi, A.AGE_SUIVI);
  assert.equal(JSON.parse(lire("tools/data/legal-versions.json")).legal_cgu.at(-1).ref, `Version ${A.CONDITIONS_VERSION}`, "la version acceptée à l'inscription est celle qui est affichée");
  assert.match(lire("legal_cgu.html"), new RegExp(`Version ${A.CONDITIONS_VERSION} ·`));
});

test("ce qui manque alors qu'une vente est ouverte est écrit, et rien d'autre", () => {
  assert.ok(venteOuverte());
  assert.deepEqual(Object.keys(ETAT.attendu).sort(), manques().sort());
  for (const raison of Object.values(ETAT.attendu)) assert.ok(raison.length > 20);
});

test("dès que le vendeur et le médiateur sont connus, les pages les nomment et « projet étudiant » disparaît", () => {
  const connu = { ...ETAT, vendeur: VENDEUR, mediateur: MEDIATEUR };
  assert.deepEqual(manques(connu).filter((m) => !m.startsWith("hebergeurs")), []);
  assert.doesNotMatch(editeur(connu, "m"), /projet étudiant|seront publiés/);
  for (const v of [VENDEUR.nom, VENDEUR.adresse, VENDEUR.telephone, VENDEUR.immatriculation]) assert.ok(editeur(connu, "m").includes(v), v);
  assert.match(vendeurCgu(connu), /Le vendeur est Exemple EI/);
  assert.match(mediateurCgu(connu), /Médiateur d’exemple.*https:\/\/mediateur\.example/);
  assert.equal(manques({ ...connu, vendeur: { ...VENDEUR, telephone: null } })[0], "vendeur", "un vendeur sans téléphone n'est pas publiable");
});

test("les pages portent les lignes de la source, sans rien inventer", () => {
  const mentions = lire("legal_mentions.html"), cgu = lire("legal_cgu.html"), debut = editeur(ETAT, "").split("Contact : ");
  for (const morceau of debut) assert.ok(texte(mentions).includes(texte(morceau).trim()), morceau);
  for (const h of Object.values(ETAT.hebergeurs)) assert.ok(mentions.includes(hebergeur(h)), h.nom);
  assert.ok(cgu.includes(mediateurCgu()));
  if (!ETAT.vendeur.nom) assert.doesNotMatch(cgu, /Le vendeur est/);
});

test("les conditions disent la rétractation, la garantie légale, le signalement et la façon dont elles changent", () => {
  const cgu = texte(lire("legal_cgu.html"));
  assert.match(cgu, /14 jours/);
  assert.match(cgu, /garantie légale de conformité/);
  assert.match(cgu, /L\. 224-25-12/);
  assert.match(cgu, /Modification des conditions/);
  assert.match(cgu, new RegExp(`sous ${SIGNALEMENT_HEURES} heures`));
});

test("l'âge est le même partout, dans les trois langues, à l'inscription et sur la fiche Google Play", () => {
  const { minimum, suivi } = ETAT.age;
  assert.match(texte(lire("legal_cgu.html")), new RegExp(`à partir de ${minimum} ans`));
  assert.match(texte(lire("login.html")), new RegExp(`à partir de ${minimum} ans`));
  const phrases = {
    fr: [`à partir de ${minimum} ans`, `${suivi} ans ou plus`, `Avant ${suivi} ans, demande l’accord d’un parent`],
    en: [`from the age of ${minimum}`, `${suivi} or older`, `Under ${suivi}, ask a parent`],
    de: [`ab ${minimum} Jahren`, `${suivi} Jahre oder älter`, `Unter ${suivi} brauchst du`],
  };
  for (const [langue, attendues] of Object.entries(phrases)) for (const p of attendues) assert.ok(texte(lire(POLITIQUES[langue])).includes(p), `${langue} : ${p}`);
  assert.match(lire("mobile/docs/PUBLIER_PLAY_CONSOLE.md"), new RegExp(`Public cible[^\\n]*${minimum}-15[^\\n]*16-17[^\\n]*18 et plus`));
});

test("la politique nomme les données de santé, l'accord séparé et son retrait, dans les trois langues", () => {
  const attendus = {
    fr: [/fréquence cardiaque/i, /gêne/i, /check-in/i, /accord/i, /Réglages &gt; Confidentialité/],
    en: [/heart rate/i, /discomfort/i, /check-in/i, /consent/i, /Settings &gt; Privacy/],
    de: [/Herzfrequenz/i, /Beschwerden/i, /Check-in/i, /Einwilligung/i, /Einstellungen &gt; Datenschutz/],
  };
  for (const [langue, regles] of Object.entries(attendus)) {
    const html = lire(POLITIQUES[langue]), bloc = html.match(/<h2 id="sante">[\s\S]*?(?=<h2)/)?.[0] || "";
    for (const r of regles) assert.match(bloc, r, langue);
  }
});

test("la page des coachs dit ce qui part vraiment : le texte visible, les données structurées et la politique", () => {
  const html = lire("pour-les-coachs.html"), reponse = "Seulement ce que tu choisis : check-in et notes. La fréquence cardiaque et la gêne ne sont jamais envoyées au coach.";
  assert.ok(texte(html).includes(reponse), "texte visible");
  const donnees = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("");
  assert.ok(texte(donnees).includes(reponse), "données structurées");
  assert.match(texte(lire("legal_privacy.html")), /Fréquence cardiaque, gêne, poids, GPS Oui \(si saisis\) Jamais Jamais Jamais/);
});

/* Chaque événement de js/app/analytics.js a son nom dans la politique : un nouvel événement oblige à l'écrire. */
const EVENEMENTS = {
  signup: "inscription", onboarding_completed: "onboarding terminé", first_session: "première et deuxième séance", second_session: "première et deuxième séance",
  goal_created: "objectif créé", record_unlocked: "record battu", campaign_started: "campagne démarrée ou avancée", campaign_progress: "campagne démarrée ou avancée",
  challenge_joined: "défi rejoint", weekly_recap_viewed: "récap hebdomadaire consulté", premium_checkout_started: "ouverture du paiement TITAN+", premium_activated: "activation de TITAN+",
  sport_navigation_searched: "recherche ou filtre", sport_navigation_filtered: "recherche ou filtre", analysis_comparison_viewed: "comparaison ou bilan consulté", analysis_report_viewed: "comparaison ou bilan consulté",
  analysis_report_exported: "bilan exporté", analysis_view_created: "vue d’analyse créée", analysis_view_renamed: "renommée", analysis_view_deleted: "supprimée", analysis_view_opened: "ouverte",
  dynamic_page_opened: "page d’information ouverte", support_opened: "assistance ouverte", support_category_selected: "catégorie d’assistance choisie", support_submission_result: "résultat de l’envoi",
  progress_opened: "page Progrès ouverte", guest_first_session: "première séance sans compte",
  share_preview_opened: "aperçu de partage ouvert", share_export_succeeded: "image de partage créée ou non", share_export_failed: "image de partage créée ou non", share_sheet_opened: "feuille de partage ouverte",
};
test("chaque événement de mesure est nommé dans la politique, et le partage dans les trois langues", () => {
  const source = lire("js/app/analytics.js"), noms = [...source.match(/const EVENTS = new Set\(\[([\s\S]*?)\]\)/)[1].replace(/\/\/[^\n]*/g, "").matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
  const politique = texte(lire(POLITIQUES.fr));
  for (const nom of noms) {
    assert.ok(EVENEMENTS[nom], `${nom} : son nom manque dans la politique et dans cet essai`);
    assert.ok(politique.includes(EVENEMENTS[nom]), `${nom} : « ${EVENEMENTS[nom]} »`);
  }
  assert.match(texte(lire(POLITIQUES.en)), /share preview opened, share image created or not, share sheet opened/);
  assert.match(texte(lire(POLITIQUES.de)), /Teilen-Vorschau geöffnet, Teilen-Bild erstellt oder nicht, Teilen-Menü geöffnet/);
});

test("les composants libres et les marques cités sont ceux qui servent, avec leur licence dans le dépôt", () => {
  const mentions = texte(lire("legal_mentions.html")), licences = readdirSync(new URL("../licenses/", import.meta.url));
  for (const [nom, fichier] of [["Archivo", "archivo-OFL.txt"], ["supabase-js", "supabase-MIT.txt"], ["qrcode-generator", "qrcode-generator-MIT.txt"], ["TweetNaCl.js", "tweetnacl-Unlicense.txt"], ["Remix Icon", "remixicon-Apache-2.txt"], ["MapLibre GL JS", "maplibre-gl-BSD-3.txt"], ["PMTiles", "pmtiles-BSD-3.txt"], ["tz-lookup", "tz-lookup-CC0-1.0.txt"], ["three.js", "village.txt"], ["Basis Universal", "village.txt"], ["Freedoom", "village.txt"], ["MuseScore General", "village.txt"]]) {
    assert.ok(mentions.includes(nom), nom);
    assert.ok(licences.includes(fichier), fichier);
  }
  for (const marque of ["Garmin", "Strava", "CrossFit", "HYROX", "Zumba", "Google Play"]) assert.ok(mentions.includes(marque), marque);
  assert.match(texte(lire("alternative-strava.html")), /relues le \d{1,2} \S+ \d{4}/);
});

test("aucune page légale n'affirme une conformité juridique", () => {
  for (const f of [...Object.values(POLITIQUES), "legal_cgu.html", "legal_mentions.html", "legal_hub.html", "regles-communaute.html", "supprimer-mon-compte.html", "pour-les-coachs.html"]) {
    assert.doesNotMatch(texte(lire(f)), /conformes? (au|à la|aux) (RGPD|loi|règlement)|100 ?% (conforme|légal)|GDPR[- ]compliant|DSGVO-konform/i, f);
  }
});
