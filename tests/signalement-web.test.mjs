// R7 : chaque contenu qu'une autre personne peut voir se signale depuis le site, avec un délai annoncé. Les deux drapeaux du serveur
// restent fermés : tant qu'ils le sont, « Signaler » mène à la page des règles, qui dit à qui écrire.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const amis = lire("js/app/communaute-amis.js"), textes = lire("js/textes/fr.js");

test("chaque surface ouvre la feuille « Signaler »", () => {
  for (const [fichier, dans] of [["js/app/communaute.js", "partage"], ["js/app/communaute-defis.js", "defi"], ["js/app/communaute-equipe.js", "equipe"], ["js/app/communaute-equipe.js", "message"], ["js/app/cordee.js", "cordee"], ["js/app/communaute-amis.js", "demande"]]) {
    const code = lire(fichier);
    assert.match(code, new RegExp(`signalables\\.${dans} = `), `${fichier} : ce qui se signale dans « ${dans} »`);
    assert.match(code, new RegExp(`signaler(Bouton|Rangee)\\("${dans}"`), `${fichier} : le bouton de « ${dans} »`);
  }
});

test("le site envoie les genres et les motifs que le serveur accepte", () => {
  const sql = lire("supabase/migrations/20261208220000_e3_content_moderation.sql");
  assert.match(sql, /p_kind not in \('profile', 'moment', 'challenge', 'guild'\)/);
  assert.match(sql, /p_reason not in \('spam', 'harassment', 'inappropriate', 'other'\)/);
  assert.match(amis, /\["spam", "harassment", "inappropriate", "other"\]/);
  const genres = new Set([...["js/app/communaute.js", "js/app/communaute-defis.js", "js/app/communaute-equipe.js", "js/app/cordee.js", "js/app/communaute-amis.js"].map(lire).join("\n").matchAll(/type: "(\w+)", id/g)].map((m) => m[1]));
  assert.deepEqual([...genres].sort(), ["challenge", "guild", "message", "moment", "profile"]);
});

test("les deux fonctions dépendent de leur drapeau, et aucun n'est ouvert ici", () => {
  assert.match(amis, /message: "guild_report_v1"/);
  assert.match(amis, /"content_report_v1"/);
  const production = JSON.parse(lire("tools/visual/flags-production.json")).flags;
  assert.notEqual(production.content_report_v1, true);
  assert.notEqual(production.guild_report_v1, true);
});

test("le même délai est annoncé partout : le site, l'application et la page des règles", () => {
  createRequire(import.meta.url)("../js/textes/fr.js");
  const c = globalThis.TITAN_TEXTES.communaute;
  assert.match(c.signalement.phrase, /sous 24 heures/);
  assert.match(c.personneFeuille.signale, /sous 24 heures/);
  assert.ok((textes.match(/sous 24 heures/g) || []).length >= 6, "club, message de coach, personne et contenus");
  assert.match(lire("mobile/src/i18n/messages/community.ts"), /Seule l’équipe TITAN lit ton signalement, sous 24 heures/);
  assert.match(lire("regles-communaute.html"), /sous 24 heures/);
  assert.doesNotMatch(lire("regles-communaute.html"), /nous ne garantissons pas de délai/);
});
