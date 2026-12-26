/* TITAN · Les lieux que les pas font apparaître, et les jalons de carrière. Le serveur en est seul maître : lire ne donne rien.
   Un lieu atteint se découvre tout seul (AVE-08) : une seule demande par relevé, la même qu'avant, sans bouton. js/app/aventure.js pose
   les lieux sur la carte, js/app/aventure-carnet.js montre les jalons. */
(function (root) {
  "use strict";
  const FRAIS = 60000;
  const context = () => ({ owner: root.state?.user?.id, client: root.titanClient, epoch: root.titanAccountTransition?.epoch });
  const same = (a, b) => a && b && a.owner === b.owner && a.client === b.client && a.epoch === b.epoch && !root.titanAccountTransition?.active;
  const visiteur = (id) => !id || String(id).startsWith("guest_");
  let account, snapshot, pending, echec = false, lastRead = -Infinity, essaye = "";
  let generation = 0;
  const dire = (nouveau = null) => root.dispatchEvent(new CustomEvent("titan:journey-updated", { detail: nouveau }));

  function reset() {
    generation++;
    account = snapshot = pending = null;
    echec = false;
    essaye = "";
    lastRead = -Infinity;
  }
  function suivre() {
    const now = context();
    if (!same(account, now)) { reset(); account = now; }
    return account;
  }
  /** Ce que le serveur a dit au compte ouvert, ou null. */
  const lire = () => (snapshot && account && same(account, context()) ? root.TitanJourney?.model(snapshot, account.owner) || null : null);
  /** visiteur, erreur, attente, pret */
  const etat = () => (visiteur(context().owner) ? "visiteur" : lire() ? "pret" : pending || !echec ? "attente" : "erreur");

  async function request(write) {
    if (pending || !same(account, context())) return;
    const ask = account;
    const epoch = generation;
    const previous = snapshot;
    pending = true;
    echec = false;
    if (!write) lastRead = Date.now();
    let timer;
    try {
      const session = (await ask.client?.auth.getSession())?.data?.session;
      if (session?.user?.id !== ask.owner || !same(ask, context()) || epoch !== generation) return;
      const call = ask.client.rpc(write ? "titan_journey_sync_v1" : "titan_journey_snapshot_v1", {}).setHeader("Authorization", `Bearer ${session.access_token}`);
      const result = await Promise.race([call, new Promise((_, reject) => { timer = setTimeout(() => reject(Error("JOURNEY_TIMEOUT")), 15000); })]);
      const currentSession = (await ask.client.auth.getSession())?.data?.session;
      if (!same(ask, context()) || epoch !== generation) return;
      if (currentSession?.user?.id !== ask.owner) { reset(); return; }
      if (result.error || !root.TitanJourney.model(result.data, ask.owner)) throw Error("JOURNEY_UNAVAILABLE");
      snapshot = result.data;
    } catch {
      if (epoch === generation) echec = true;
    } finally {
      clearTimeout(timer);
      if (epoch === generation) pending = false;
    }
    if (epoch !== generation || !same(ask, context())) return;
    if (write && snapshot !== previous) {
      const anciens = new Set(previous?.discoveries.filter(d => d.earnedAt).map(d => d.id));
      const jalons = new Set(previous?.career.milestones.filter(d => d.earnedAt).map(d => d.id));
      dire({ lieu: snapshot.discoveries.filter(d => d.earnedAt && !anciens.has(d.id)).pop() || null, jalon: snapshot.career.milestones.filter(d => d.earnedAt && !jalons.has(d.id)).pop() || null });
    } else dire();
    void decouvrir();
  }
  /** Ce qui est atteint mais pas encore noté : une demande, jamais répétée pour le même relevé. */
  async function decouvrir() {
    const m = lire();
    if (!m || !(m.readyCount || m.careerReadyCount) || !root.navigator.onLine) return;
    const cle = `${m.snapshot.totalSteps}:${m.snapshot.career.level}:${m.readyCount}:${m.careerReadyCount}`;
    if (essaye === cle) return;
    essaye = cle;
    await request(true);
  }
  /** Relit si le dernier relevé a plus d'une minute. force : demandé par la personne. */
  async function charger(force = false) {
    if (root.titanAccountTransition?.active || visiteur(suivre().owner)) return;
    if (force) essaye = "";
    if (!pending && (force || Date.now() - lastRead >= FRAIS)) await request(false);
  }

  root.TitanJourneyPanel = { lire, etat, charger, reset };
  root.addEventListener("titan:account-changing", reset);
})(window);
