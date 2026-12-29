/* TITAN — les lectures du compte, demandées avant les scripts. Sur un appareil qui n'a encore rien de ce compte, l'écran attend des réponses du
   serveur, et chacune n'était demandée qu'après la précédente, une fois tous les scripts arrivés. Ce fichier, le premier de la page, envoie ces
   mêmes lectures tout de suite. Il ne lit aucune réponse et n'écrit rien : la première demande identique (même adresse, même corps, même jeton) du
   client de js/config.js reçoit la réponse déjà en route. L'ordre des lectures et les contrôles du compte restent dans js/state.js.
   Rien ne part si l'appareil a déjà la copie du compte, si la session finit bientôt, hors ligne, ou pendant l'attente d'une panne
   (js/core/serveur-calme.js). Une réponse non prise s'oublie : la page demande alors comme avant. */
(function (root) {
  "use strict";
  const BASE = "https://oubmftfufwwzwpgvrcag.supabase.co/rest/v1/";
  const CLE = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im91Ym1mdGZ1Znd3endwZ3ZyY2FnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQxOTMyODAsImV4cCI6MjA3OTc2OTI4MH0.sjv09LUsG2ALY7AsJbA-0f8SB6YCDYLIQEiqcQxdfrU"; // la clé publique de js/config.js
  const FRAICHE = 15_000; // au-delà, la réponse a vieilli : la page redemande
  const PATIENCE = 8_000; // au-delà, l'écran n'attend plus ce compte
  const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

  const lire = (memoire, cle) => { try { return JSON.parse(memoire.getItem(cle) || "null"); } catch { return null; } };
  /** Le compte ouvert ici dont cet appareil n'a pas encore la copie, ou null. */
  function compte(memoire, maintenant) {
    const s = lire(memoire, "titan_supabase_auth_v1"), id = s?.user?.id;
    // La bibliothèque change un jeton qui finit dans les 90 secondes : le nôtre ne servirait à rien.
    if (!UUID.test(id || "") || !s.access_token || !(Number(s.expires_at) * 1000 - maintenant > 150_000)) return null;
    if (lire(memoire, "titan_os_v12_save")?.user?.id === id || lire(memoire, "titan_serveur_calme_v1")) return null;
    return { id, jeton: s.access_token };
  }

  /** Les lectures de la page, dans les mots exacts du client. `apres` part quand la première a répondu : la version du catalogue se lit avant lui. */
  function lectures(page, id, catalogue) {
    const rpc = (nom) => ({ adresse: `rpc/${nom}`, corps: "{}" }), table = (adresse, plus) => ({ adresse, ...plus });
    return [
      table(`profiles?select=*&id=eq.${id}`), rpc("titan_atelier"),
      table(`training_logs?select=*&user_id=eq.${id}&order=date.desc%2Cid.desc&limit=500`, { compter: true }),
      rpc("titan_feature_flags_v1"),
      ...(page === "accueil" ? [table(`sport_goals?select=*&user_id=eq.${id}&order=id.asc&limit=500`)] : []),
      ...(page === "aventure" ? [rpc("titan_adventure_snapshot")] : []), // le monde du compte choisit la carte à télécharger
      ...(catalogue ? [{ ...rpc("titan_catalog_version_v1"), apres: table("sports?select=*") }, table("achievements_config?select=*"), table("global_config?select=*"),
        ...(page === "aventure" ? [table("talents?select=*"), table("shop_items?select=*&is_active=eq.true")] : [])] : []),
    ];
  }

  function creer({ page, memoire, demander, maintenant = Date.now, enLigne = true, surFin = () => {} }) {
    const enRoute = new Map(), debut = maintenant(), c = enLigne ? compte(memoire, debut) : null;
    let fini = !c;
    const nom = (adresse, corps) => `${corps === undefined ? "GET" : "POST"} ${adresse} ${corps ?? ""}`;
    function envoyer({ adresse, corps, compter, apres }) {
      const headers = { apikey: CLE, authorization: `Bearer ${c.jeton}`, ...(corps === undefined ? { "accept-profile": "public" } : { "content-type": "application/json", "content-profile": "public" }), ...(compter ? { prefer: "count=exact" } : {}) };
      const reponse = demander(BASE + adresse, corps === undefined ? { headers } : { method: "POST", headers, body: corps });
      reponse.catch(() => {}); // une panne se dit à qui prendra la réponse
      enRoute.set(nom(BASE + adresse, corps), { reponse, le: maintenant() });
      if (apres) reponse.then(() => envoyer(apres), () => {});
    }
    if (c) lectures(page, c.id, !memoire.getItem("titan_data_cache_v2")).forEach(envoyer);
    return {
      /** La réponse déjà en route pour cette demande, une seule fois ; sinon null. */
      prendre(url, init) {
        if (!enRoute.size || typeof url !== "string") return null;
        const methode = String(init?.method || "GET").toUpperCase(), cle = nom(url, methode === "POST" ? String(init.body ?? "") : undefined), e = enRoute.get(cle);
        if (!e || !["GET", "POST"].includes(methode) || new Headers(init?.headers).get("authorization") !== `Bearer ${c.jeton}`) return null;
        enRoute.delete(cle);
        return maintenant() - e.le > FRAICHE ? null : e.reponse.catch(() => demander(url, init));
      },
      /** Un compte arrive et ce n'est pas encore celui de la page : l'écran garde sa place vide au lieu de montrer celui d'un visiteur. */
      attendu: (proprietaire) => !fini && proprietaire !== c.id && maintenant() - debut < PATIENCE,
      /** La lecture du compte est finie, réussie ou non (js/main.js) : l'écran montre ce qu'il sait. */
      finir() { if (fini) return; fini = true; surFin(); },
      restent: () => [...enRoute.keys()],
    };
  }

  const api = { creer, compte, lectures, CLE, BASE };
  if (typeof module !== "undefined") { module.exports = api; return; }
  try {
    root.titanAvance = creer({ page: /^\/adventure/.test(location.pathname) ? "aventure" : "accueil", memoire: localStorage, demander: (url, init) => fetch(url, init), enLigne: navigator.onLine !== false,
      surFin: () => root.dispatchEvent(new CustomEvent("titan:avance-finie")) });
    setTimeout(root.titanAvance.finir, PATIENCE);
  } catch { /* mémoire fermée : la page demande comme avant */ }
})(typeof window !== "undefined" ? window : globalThis);
