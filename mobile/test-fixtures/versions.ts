/* F19 — la Cordée simulée des versions, pour les essais de l'application. Elle a de la mémoire et applique la règle de la base
   (supabase/migrations/20270105350100_story_versions.sql) ; le même modèle que tests/e2e/deux-histoires.e2e.mjs, côté site. */
import type { AtlasEtatJeu } from "../src/core/atlas";
import { DeuxHistoires as D } from "../src/core/deuxHistoires";
import { AUBE } from "./atlas";

export type Membre = { id: string; nom: string; montre: boolean; choix: Record<string, string> };
export const LINA: Membre = { id: "22222222-2222-4222-8222-222222222222", nom: "Lina", montre: true, choix: { "ouvrage.pont": "pierre", "scene.roue": "ensemble" } };
export const SAM: Membre = { id: "33333333-3333-4333-8333-333333333333", nom: "Sam", montre: true, choix: { "ouvrage.pont": "cordes" } };
export const MALIK: Membre = { id: "44444444-4444-4444-8444-444444444444", nom: "Malik", montre: false, choix: { "ouvrage.pont": "bois" } };

type Modele = { cordee: boolean; montre: boolean; membres: Membre[]; recus: { id: string; nom: string; f: string; mot: string }[]; mots: Record<string, string>; /** "" répond ; « absente » : la migration manque ; « fermee » : le drapeau est fermé côté serveur ; « echec » : rien ne répond. */ mode: string };
type P = { p_region?: string; p_on?: boolean; p_fork?: string; p_host?: string; p_word?: string };
/** `etat` : ce que le compte a fait, lu à chaque réponse. */
export function serveurVersions(etat: () => AtlasEtatJeu, depart: Partial<Modele> = {}) {
  const s: Modele & { appels: [string, P][] } = { cordee: true, montre: false, membres: [], recus: [], mots: {}, mode: "", ...depart, appels: [] };
  const voir = () => {
    const forks: Record<string, unknown> = {}, qui = (m: { id: string; nom: string }) => ({ id: m.id, name: m.nom, me: false });
    if (s.cordee) for (const f of D.bifurcations(AUBE)) {
      if (!D.choix(AUBE, etat(), f)) continue; // rien, pas même une clé, avant mon choix
      const visits = s.membres.filter((m) => m.montre && m.choix[f]).map((m) => ({ who: qui(m), choice: m.choix[f], word: s.mots[`${m.id} ${f}`] ?? null }));
      const words = s.montre ? s.recus.filter((x) => x.f === f).map((x) => ({ who: qui(x), word: x.mot })) : [];
      if (visits.length || words.length) forks[f] = { visits, words };
    }
    return { crew: s.cordee, shows: s.montre, forks };
  };
  return Object.assign(s, {
    de: (nom: string) => s.appels.filter(([n]) => n === nom).map(([, p]) => p),
    async rpc(nom: string, p: P = {}): Promise<{ data: unknown; error: { code: string; message: string } | null }> {
      s.appels.push([nom, p]);
      const non = (code: string, message: string) => ({ data: null, error: { code, message } });
      if (s.mode === "absente") return non("PGRST202", `Could not find the function public.${nom}`);
      if (s.mode === "fermee") return non("P0001", "FEATURE_DISABLED");
      if (s.mode === "echec") return non("", "Network request failed");
      if (nom === "titan_story_show_v1") { s.montre = !!p.p_on; if (!p.p_on) s.recus = []; }
      if (nom === "titan_story_word_v1") {
        const cle = `${p.p_host} ${p.p_fork}`, m = s.membres.find((x) => x.id === p.p_host);
        if (!p.p_word) delete s.mots[cle];
        else if (!s.cordee || !m?.montre || !m.choix[p.p_fork!]) return non("22023", "STORY_GONE");
        else s.mots[cle] = p.p_word;
      }
      return { data: JSON.parse(JSON.stringify(voir())), error: null };
    },
  });
}
