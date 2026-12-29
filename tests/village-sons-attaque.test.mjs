import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { SonsAttaque, tireur, premierSon, coudre, ENSEMBLE } from "../tools/grand-jeu/village/jeu/sons-attaque.mjs";

const D = new URL("../tools/grand-jeu/village/sons-attaque/", import.meta.url), fiches = JSON.parse(readFileSync(new URL("sons.json", D), "utf8")), familles = fiches.familles;
const noms = Object.values(familles).flatMap((f) => Object.values(f.propositions).flat()), mp3 = readdirSync(D).filter((n) => n.endsWith(".mp3"));
const parametre = () => ({ value: 0, setTargetAtTime() {} }), noeud = (q = {}) => ({ connect() {}, gain: parametre(), pan: parametre(), frequency: parametre(), playbackRate: parametre(), start() {}, stop() {}, ...q });
const contexte = () => ({ currentTime: 10, state: "running", destination: {}, createGain: noeud, createStereoPanner: noeud, createBiquadFilter: noeud, createBufferSource: noeud, decodeAudioData: async () => ({ duration: 1, sampleRate: 100, numberOfChannels: 1, getChannelData: () => new Float32Array(6000).fill(0.5) }) });
const pret = async (x = contexte()) => new SonsAttaque(x, null, { lire: async () => ({ json: async () => fiches, arrayBuffer: async () => new ArrayBuffer(8) }) }).charger();

test("les fichiers, la fiche et le registre disent la même chose, et le lot tient dans 900 Ko", () => {
  assert.deepEqual(mp3.map((n) => n.slice(0, -4)).sort(), [...noms].sort());
  assert.ok(mp3.reduce((s, n) => s + statSync(new URL(n, D)).size, 0) <= 900_000);
  const registre = readFileSync(new URL("REGISTRE.md", D), "utf8"); for (const n of noms) assert.ok(registre.includes(`\`${n}.mp3\``), n);
});
test("trois variantes au moins partout, deux propositions pour les sons importants", () => {
  for (const [n, f] of Object.entries(familles)) for (const p of Object.values(f.propositions)) assert.ok(n === "ambiance" ? p.length === 1 : p.length >= 3 && p.length <= 5, n);
  for (const n of ["cor", "tour", "evapore", "bois", "pierre"]) assert.deepEqual(Object.keys(familles[n].propositions), ["A", "B"]);
  assert.ok(familles.ambiance.fin - familles.ambiance.debut >= 40);
});
test("jamais deux fois la même variante de suite, et toutes passent", () => {
  for (const n of [2, 3, 4, 5]) { const t = tireur(), l = ["a", "b", "c", "d", "e"].slice(0, n), s = Array.from({ length: 600 }, () => t("q", l)); for (let i = 1; i < s.length; i++) assert.notEqual(s[i], s[i - 1]); assert.equal(new Set(s).size, n); }
});
test("le nombre de sons à la fois est limité, et un son important prend la place d'un petit", async () => {
  const x = contexte(), s = await pret(x);
  for (let k = 0; k < 40; k++) { x.currentTime += 0.02; for (const n of Object.keys(familles)) if (n !== "ambiance") s.jouer(n); assert.ok(s.enCours.length <= ENSEMBLE); for (const [n, f] of Object.entries(familles)) assert.ok(s.enCours.filter((q) => q.famille === n).length <= f.ensemble, n); }
  s.silence(); s.dernier = {}; for (let i = 0; i < ENSEMBLE; i++) s.enCours.push({ s: noeud(), v: noeud(), famille: "z" + i, rang: 1, fin: 99 });
  assert.ok(s.jouer("tour")); assert.equal(s.enCours.length, ENSEMBLE); assert.ok(s.enCours.some((q) => q.famille === "tour"));
});
test("la hauteur et le volume varient un peu, jamais beaucoup", async () => {
  const x = contexte(), s = await pret(x), v = [], g = []; for (let i = 0; i < 60; i++) { x.currentTime += 3; s.jouer("tour"); const q = s.enCours.at(-1); v.push(q.s.playbackRate.value); g.push(q.v.gain.value); }
  assert.ok(new Set(v).size > 20 && new Set(g).size > 20); assert.ok(Math.max(...v) < 1.06 && Math.min(...v) > 0.94);
});
test("la proposition choisie est la seule jouée ; un contexte arrêté ne joue rien", async () => {
  const x = contexte(), s = await pret(x); s.choisir("tour", "B"); for (let i = 0; i < 20; i++) { x.currentTime += 3; assert.match(s.jouer("tour"), /^tour_b/); } x.state = "suspended"; x.currentTime += 3; assert.equal(s.jouer("tour"), null);
});
test("le silence du décodeur est sauté et la couture de la boucle est continue", () => {
  const d = new Float32Array(1000); d.fill(0.5, 500); assert.ok(Math.abs(premierSon(d, 1000) - 0.498) < 1e-9);
  const p = Float32Array.from({ length: 4000 }, (_, i) => Math.sin((i * 2 * Math.PI) / 200) + (i > 2000 ? 0.05 : 0)); coudre(p, 500, 3500, 100); assert.ok(Math.abs(p[3499] - p[499]) < 0.002);
});
