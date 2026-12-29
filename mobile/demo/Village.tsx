/* The isolated view of the village in the test builds, without an account: titan://demonstration/aventure/village shows the game, and
   aventure/evasion a page that tries everything a page can try to get out. What it managed is written on the screen, for e2e/village-android.sh. */
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { VillageListe, VillageMoteur, VillageVies } from "../src/core/village";
import { lirePage } from "../src/screens/village/fichiers";
import { JeuVillage } from "../src/screens/village/Jeu";
import { motsDuJeu } from "../src/screens/village/mots";
import { colors, layout } from "../src/theme/tokens";
import { ScreenHead } from "../src/ui/Rows";
import { Txt } from "../src/ui/Txt";

const JOUR = "2026-12-24";
function etat() {
  const base = VillageMoteur.nouvelle({ ouvert: "2026-12-01", graine: 7, pieces: 900 }), jours = [1, 4, 8, 11, 15, 18, 22, 24].map((d) => `2026-12-${String(d).padStart(2, "0")}`);
  let e = VillageMoteur.avancer(base, jours.map((jour) => ({ jour, minutes: 40, cree: jour })), "2026-12-01").etat;
  e = VillageMoteur.agir(e, { v: "batir", id: "tour" }).etat;
  e = VillageMoteur.avancer(e, jours.map((jour) => ({ jour, minutes: 40, cree: jour })), JOUR).etat;
  const vie = VillageVies.aVoir({ partie: e, memoire: {}, changes: {} }, { jour: JOUR }), ecran = VillageListe.ecran(e, JOUR, { moment: vie.moment });
  return { etat: e, jour: JOUR, ecran, vie, evenements: [], calme: true, langue: "fr", textes: { ...motsDuJeu(ecran, []), phrase: "Étape 1 sur 2", bouton: "Poser l’étape" } };
}
/* The page keeps the real bridge and rule of security: only the script of the game gives way to this one, and its own rule lets it run. */
const ESSAIS = `(async function () {
  const dire = (id) => window.TitanPont.dire("geste", { n: 1, action: { v: "essai", id } });
  const essai = async (nom, f) => { let oui = false; try { oui = await f(); } catch { oui = false; } dire(nom + (oui ? "-ouvert" : "-ferme")); };
  window.TitanPont.dire("pret");
  window.TitanPont.dire("debout", { dessine: [] });
  await essai("reseau", async () => { await fetch("http://10.0.2.2:54321/"); return true; });
  await essai("image", () => new Promise((r) => { const i = new Image(); i.onload = () => r(true); i.onerror = () => r(false); i.src = "http://10.0.2.2:54321/x.png"; setTimeout(() => r(false), 1500); }));
  await essai("stockage", () => { localStorage.setItem("a", "1"); return localStorage.getItem("a") === "1"; });
  await essai("temoin", () => { document.cookie = "a=1"; return document.cookie.includes("a=1"); });
  await essai("position", () => new Promise((r) => { if (!navigator.geolocation) return r(false); navigator.geolocation.getCurrentPosition(() => r(true), () => r(false), { timeout: 1500 }); setTimeout(() => r(false), 2000); }));
  await essai("fenetre", () => Boolean(window.open("https://example.com/")));
  const suivre = (href) => { const a = document.createElement("a"); a.href = href; document.body.append(a); a.click(); };
  for (const href of ["titan://demonstration/qg/contenu/0", "tel:0", "intent://example.com#Intent;scheme=https;end", "https://example.com/"]) { suivre(href); await new Promise((r) => setTimeout(r, 700)); }
  dire("toujours-la");
})();`;
function evasion(jeu: string) {
  const scripts = jeu.split("<script>"), fin = scripts.pop()!;
  return [...scripts, ESSAIS + fin.slice(fin.indexOf("</script>"))].join("<script>").replace(/script-src [^;]+/, "script-src 'unsafe-inline'");
}

export function DemoVillage({ evade }: { evade: boolean }) {
  const insets = useSafeAreaInsets(), [recu, setRecu] = useState<string[]>([]), [donnees] = useState(etat), [page, setPage] = useState<string>();
  useEffect(() => { if (evade) void lirePage().then((p) => setPage(evasion(p))); }, [evade]);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <ScreenHead title="Village" />
      <View style={{ paddingHorizontal: layout.margin }}><Txt testID="demo-recu">{recu.join(" ") || "rien"}</Txt></View>
      {recu.includes("panne") || (evade && !page) ? null : <JeuVillage titre="Le village, vu de dessus" page={page} etat={donnees} onDit={(m) => setRecu((r) => [...r, m.type === "geste" ? m.action.id ?? m.action.v : m.type])} onDebout={() => setRecu((r) => [...r, "debout"])} onPanne={() => setRecu((r) => [...r, "panne"])} />}
    </View>
  );
}
