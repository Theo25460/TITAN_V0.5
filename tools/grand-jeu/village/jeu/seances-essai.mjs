// SÉANCES INVENTÉES, pour l'essai seulement. Aucune n'appartient à quelqu'un. Dans TITAN, elles viendront du vrai journal, lu par ../../phrases/depuis-titan.mjs (même forme).
// [jours depuis la précédente, sport, minutes, km, mètres, dénivelé, le reste, comment on la dit]
const AVANT = [[0, "running", 46, 7.8], [4, "muscu_gym", 40, , , , { series: 14, charge: 50 }], [3, "running", 45, 7.6], [5, "cycling_road", 78, 28, , 180], [4, "running", 47, 8.1], [3, "swimming", 30, , 1000], [6, "running", 46, 7.9], [4, "muscu_gym", 42, , , , { series: 15, charge: 52 }], [5, "running", 47, 8], [3, "cycling_road", 84, 30, , 210], [5, "running", 46, 7.8], [4, "swimming", 34, , 1100], [5, "running", 47, 8.2], [4, "muscu_gym", 44, , , , { series: 16, charge: 55 }], [3, "running", 46, 7.9], [3, "running", 43, 8, , , , "course, 8 km"]];
const ENSUITE = [[1, "muscu_gym", 45, , , , { series: 18, charge: 60 }, "musculation, 45 minutes"], [2, "cycling_road", 110, 42, , 480, , "vélo, 42 km"], [3, "running", 54, 10, , , , "course, 10 km"], [2, "swimming", 40, , 1500, , , "natation, 1 500 m"], [2, "yoga", 30, , , , , "yoga, 30 minutes"], [3, "trail", 98, 14, , 620, , "trail, 14 km"], [2, "walking", 80, 6, , , { ensemble: true }, "marche à plusieurs, 6 km"], [3, "climbing", 75, , , , , "escalade, 1 h 15"], [17, "running", 32, 5, , , , "course, 5 km"]];
const JOUR = 86400000, numero = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / JOUR), ecrit = (n) => new Date(n * JOUR).toISOString().slice(0, 10);
export class Journal {
  constructor(auj = new Date()) { this.auj = numero(auj); this.suite = 0; this.L = []; let n = this.auj - 1 - AVANT.reduce((a, s) => a + s[0], 0); for (const s of AVANT) this.ajouter(s, (n += s[0])); }
  ajouter([, sport, minutes, km = null, metres = null, denivele = null, plus = {}, dit = ""], n) { this.L.unshift({ id: "essai-" + this.L.length, sport, debut: n * JOUR + 18 * 3600000, jour: ecrit(n), minute: null, minutes, km, metres, denivele, terrain: "|", series: 0, charge: null, ensemble: false, dehors: false, plusieurs: false, valable: true, ...plus }); this.dit = dit; this.n = n; }
  // une séance de plus : le jour de l'essai avance avec elle
  suivante() { const s = ENSUITE[this.suite++ % ENSUITE.length]; this.auj = Math.max(this.auj, this.n + s[0]); this.ajouter(s, this.auj); }
  get jour() { return ecrit(this.auj); }
  get quand() { return this.n === this.auj ? "aujourd’hui" : "hier"; }
}
