/* V11-13 / V11-15 : les quêtes de la semaine et du mois (serveur : titan_periodic_quests_v1, titan_periodic_quest_claim_v1).
   Une réponse ne sert que si le compte, le client et l'époque sont encore ceux qui l'ont demandée. Rien ici ne donne d'XP ni de crédits :
   une quête finie donne un insigne que le serveur note une fois. Il se prend tout seul, par le même appel qu'avant (AVE-06) ; un refus
   n'est pas répété sur cette page. js/app/aventure.js montre les lignes. */
(function () {
  "use strict";
  const TTL = 60 * 1000;
  let data = null, at = 0, owner = null, flight = null, claiming = null, echec = false, missing = false;
  let tentees = new Set();

  const context = () => ({ owner: window.state?.user?.id || null, client: window.titanClient || null, epoch: window.titanAccountTransition?.epoch });
  const same = (a, b) => a && b && a.owner === b.owner && a.client === b.client && a.epoch === b.epoch && !window.titanAccountTransition?.active;
  const guest = () => !context().owner || String(context().owner).startsWith("guest_");
  const changed = (gagnee = "") => window.dispatchEvent(new CustomEvent("titan:periodic-quests-updated", { detail: { gagnee } }));

  function reset() {
    data = null; at = 0; flight = null; claiming = null; echec = false; missing = false; tentees = new Set();
  }
  function sync() {
    const id = guest() ? null : context().owner;
    if (id !== owner) { owner = id; reset(); changed(); }
  }
  /** visiteur, absente (serveur sans cette fonction), erreur, attente, pret */
  const etat = () => { sync(); return guest() ? "visiteur" : missing ? "absente" : data ? "pret" : echec || !navigator.onLine ? "erreur" : "attente"; };

  async function refresh(force = false) {
    sync();
    if (guest() || missing || !navigator.onLine) return data;
    if (flight) return flight;
    if (!force && data && Date.now() - at < TTL) return data;
    const ask = context();
    flight = (async () => {
      try {
        const client = ask.client;
        if (!client || typeof client.rpc !== "function") return data;
        const { data: answer, error } = await client.rpc("titan_periodic_quests_v1");
        if (!same(ask, context())) return data;
        if (error) {
          if (error.code === "PGRST202" || /Could not find/.test(error.message || "")) missing = true;
          else echec = true;
          return data;
        }
        if (answer && typeof answer === "object" && answer.week && answer.month) { data = answer; at = Date.now(); echec = false; }
        return data;
      } catch {
        if (same(ask, context())) echec = true;
        return data;
      } finally {
        flight = null;
        if (same(ask, context())) { changed(); void prendre(); }
      }
    })();
    return flight;
  }

  async function claim(scope) {
    sync();
    if (guest() || claiming || !data) return false;
    const ask = context();
    let prise = false;
    claiming = scope;
    try {
      const { data: answer, error } = await ask.client.rpc("titan_periodic_quest_claim_v1", { p_scope: scope });
      if (!same(ask, context())) return false;
      if (error) throw error;
      if (answer && answer.week && answer.month) { data = answer; at = Date.now(); }
      prise = true;
      return true;
    } catch {
      return false;
    } finally {
      claiming = null;
      if (same(ask, context())) changed(prise ? scope : "");
    }
  }
  /** Ce qui est fini se prend tout seul, une fois par quête. */
  async function prendre() {
    for (const scope of ["week", "month"]) {
      const q = data?.[scope], cle = `${owner}:${scope}:${q?.period_start || q?.kind}`;
      if (!q?.complete || q.claimed || tentees.has(cle)) continue;
      tentees.add(cle);
      await claim(scope);
    }
  }

  /** La feuille des quêtes s'ouvre : une prise refusée se retente. */
  const reprendre = () => { tentees = new Set(); return prendre(); };

  window.addEventListener("titan:history-updated", () => { at = 0; refresh(true); });
  window.addEventListener("titan:account-changing", () => { reset(); owner = null; });

  window.TitanPeriodicQuests = { refresh, claim, reprendre, etat, get: () => (sync(), data) };
})();
