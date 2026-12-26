/* TITAN — R7 : les accords de la personne sur le site. L'âge déclaré et l'accord sur les données de santé sont écrits dans son compte
   (métadonnées Supabase Auth), avec leur date ; les règles sont dans js/core/accords.js.
   Sans réseau ou sans compte, la réponse attend sur l'appareil (« titan_accords_v1:compte ») et rejoint le compte avant tout envoi. */
(function (root) {
  "use strict";
  const A = root.TitanAccords;
  const T = (cle, valeurs) => root.TitanUI.texte(`accords.${cle}`, valeurs);
  const cle = (id) => `titan_accords_v1:${id}`;
  const lire = (nom) => { try { return JSON.parse(localStorage.getItem(nom) || "null"); } catch { return null; } };
  const moi = () => root.state?.user?.id || null;
  const invite = (id = moi()) => !id || String(id).startsWith("guest_");

  /** Le compte de la session gardée par le navigateur, sans attendre le réseau ni le SDK. */
  function compte() {
    const u = lire(root.TITAN_SUPABASE_CLIENT_OPTIONS?.auth?.storageKey || "titan_supabase_auth_v1")?.user;
    return u && u.id === moi() ? u : null;
  }
  /** Ce que la personne a répondu en dernier : sur son compte, ou sur cet appareil si le compte ne l'a pas encore reçu. */
  const reponse = (id = moi(), meta = compte()?.user_metadata) => A.plusRecente(meta, lire(cle(id)));
  const accordee = () => A.santeAccordee(reponse());

  const delai = (promesse) => Promise.race([promesse, new Promise((_, non) => setTimeout(() => non(new TypeError("CONSENT_TIMEOUT")), 10000))]);
  async function ecrire(donnees) {
    const client = root.titanClient;
    if (!client) throw new TypeError("CONSENT_NOT_RECORDED");
    const { data, error } = await delai(client.auth.updateUser({ data: donnees }));
    if (error) throw Object.assign(new TypeError("CONSENT_NOT_RECORDED"), { cause: error });
    return data?.user?.user_metadata || donnees;
  }
  /** Porte la réponse de l'appareil sur le compte. Rend les métadonnées à jour ; refuse si le compte n'a pas pu la recevoir. */
  async function porter(id, meta) {
    const ici = A.santeDe(lire(cle(id))), la = A.santeDe(meta);
    if (!ici) return meta;
    if (la && Date.parse(la.at) >= Date.parse(ici.at)) { localStorage.removeItem(cle(id)); return meta; }
    const recu = await ecrire({ health_consent: ici });
    // Une autre réponse a pu être donnée pendant l'envoi : elle reste, et partira à son tour.
    if (A.santeDe(lire(cle(id)))?.at === ici.at) localStorage.removeItem(cle(id));
    return { ...recu, health_consent: ici };
  }

  /** Le laboratoire garde ici le résumé des sorties lues : sans accord, le cœur en sort, même quand le laboratoire n'est pas ouvert. */
  function oublierCoeur(id) {
    const nom = `titan_labo_traces_v1:${id}`, garde = lire(nom);
    if (!garde?.r) return;
    for (const r of Object.values(garde.r)) if (r) delete r.coeur;
    try { localStorage.setItem(nom, JSON.stringify(garde)); } catch { localStorage.removeItem(nom); }
  }
  /** Écrit la réponse. L'appareil la garde tant que le compte ne l'a pas reçue. */
  async function repondreSante(accord) {
    const id = moi(), dit = A.repondreSante(accord);
    if (!id) return false;
    localStorage.setItem(cle(id), JSON.stringify(dit));
    if (!accord) oublierCoeur(id);
    root.dispatchEvent(new CustomEvent("titan:accords"));
    if (!invite(id)) await porter(id, compte()?.user_metadata).catch(() => { /* hors ligne : elle partira avec le prochain envoi */ });
    return true;
  }
  let question = null;
  /** Avant le premier enregistrement d'une donnée de santé : true accepté, false refusé, null fermé sans répondre (rien n'est écrit).
      Un accord déjà donné n'est pas redemandé. */
  function demanderSante() {
    if (accordee()) return Promise.resolve(true);
    question ||= root.TitanUI.demander({
      titre: T("sante.titre"), phrase: T("sante.phrase"),
      details: `<p class="t-secondaire">${root.TitanUI.ecrire(T(invite() ? "sante.suiteInvite" : "sante.suite"))} <a href="/legal_privacy#sante" target="_blank" rel="noopener">${root.TitanUI.ecrire(T("sante.lien"))}</a></p>`,
      oui: T("sante.oui"), non: T("sante.non"),
    }).then(async (oui) => {
      if (oui === null) return null;
      try { await repondreSante(oui); } catch { root.TitanUI.message({ texte: T("sante.echec") }); return null; }
      return oui;
    }).finally(() => { question = null; });
    return question;
  }

  /** Ce qui part au serveur pour une séance. Un accord donné sur l'appareil est d'abord écrit sur le compte ; sinon la séance attend. */
  async function pourEnvoi(details, session) {
    if (!A.porteSante(details)) return details;
    return A.pourEnvoi(details, await metaDe(session));
  }
  async function patchPourEnvoi(patch, session) {
    if (!A.porteSante({ extras: patch?.extras })) return patch;
    return A.patchPourEnvoi(patch, await metaDe(session));
  }
  /** « Compléter la séance » : les valeurs qui peuvent partir, peut-être aucune. */
  const ajoutPourEnvoi = async (valeurs, session) => (A.porteSante({ extras: valeurs }) ? A.ajoutPourEnvoi(valeurs, await metaDe(session)) : valeurs);
  async function metaDe(session) {
    const id = session?.user?.id, meta = session?.user?.user_metadata, tout = reponse(id, meta);
    if (!A.santeAccordee(tout)) return tout;
    return porter(id, meta);
  }
  /** Le point de la semaine est une donnée de santé en entier : l'accord est sur le compte avant qu'il parte. */
  async function exiger() {
    if (!accordee()) throw new Error("HEALTH_CONSENT_REQUIRED");
    await porter(moi(), compte()?.user_metadata);
  }
  /** La réponse donnée pendant l'essai sans compte suit les séances reprises dans le compte. */
  async function reprendre(id) {
    let essai = null;
    try { essai = A.santeDe(lire(cle(localStorage.getItem("titan_guest_device_id_v1")))); } catch { /* stockage fermé */ }
    if (essai && !A.santeDe(reponse(id))) localStorage.setItem(cle(id), JSON.stringify({ health_consent: essai }));
  }

  const age = () => A.ageDe(compte()?.user_metadata);
  const declarerAge = (tranche) => ecrire(A.declarerAge(tranche));
  /** Un compte neuf sans âge déclaré répond d'abord. Hors ligne, rien ne bouge : la question revient avec le réseau. */
  function verifierAge() {
    if (!navigator.onLine || !A.ageObligatoire(compte())) return;
    location.replace(`/login?age=1&next=${encodeURIComponent(location.pathname + location.search + location.hash)}`);
  }

  root.TitanAccordsCompte = { accordee, reponse, repondreSante, demanderSante, pourEnvoi, patchPourEnvoi, ajoutPourEnvoi, exiger, reprendre, age, declarerAge, verifierAge };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", verifierAge);
  else verifierAge();
})(window);
