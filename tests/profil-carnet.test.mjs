// L7 : le Profil a rendu au Carnet de l'aventure les insignes, les titres, les étapes, les grades et les jalons du niveau, et les Lettres dans
// l'application. Cet essai part avec le retrait du bloc provisoire : il est rouge tant qu'une de ces fonctions n'a pas sa place au Carnet.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const racine = new URL("..", import.meta.url).pathname;
const lire = (f) => (existsSync(racine + f) ? readFileSync(racine + f, "utf8") : "");
const dossier = (d) => readdirSync(racine + d, { recursive: true }).filter((f) => /\.tsx?$/.test(f)).map((f) => lire(`${d}/${f}`)).join("\n");

test("site : le Carnet montre les insignes, les titres d'expédition, les étapes, les grades et les jalons du niveau", () => {
  const carnet = lire("js/app/aventure-carnet.js");
  for (const [nom, motif] of [["insignes", /insignes\.aventure/], ["titres d'expédition", /insignes\.expedition/], ["étapes", /insignes\.etapes/], ["grades", /"data-grade"/], ["jalons du niveau", /careerEarned/]]) assert.match(carnet, motif, nom);
});

test("application : le Carnet montre les insignes, les grades, les jalons du niveau ; les Lettres restent atteignables, même sans lettre", () => {
  const carnet = dossier("mobile/src/screens/adventure");
  for (const [nom, motif] of [["insignes", /carnet-badges/], ["grades", /ranks-row-/], ["jalons du niveau", /careerEarned|CareerMilestones/], ["lettres", /navigate\("Capsules"\)/]]) assert.match(carnet, motif, nom);
  assert.doesNotMatch(carnet, /\{letters \? <ListRow/, "sans lettre, la rangée reste : c'est par elle que la première s'écrit");
});

test("le Profil ne garde rien du bloc provisoire", () => {
  assert.doesNotMatch(lire("profile.html") + lire("js/app/profil.js") + lire("mobile/src/screens/profile/ProfileScreen.tsx"), /profil-collection|ProfilCollection|ProfileCollection|journey/);
});
