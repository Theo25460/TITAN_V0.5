/* TITAN · TITAN+ dans le Profil (L7 : ABO-01, 02, 03 ; N10) : /profile#titan-plus. Deux périodes de la personne, quatre avantages, un bouton,
   une phrase. L'exemple vient de ses vraies séances (js/core/offres.js), avec la règle de « Comparer » ; trop peu de séances, rien n'est
   dessiné. Résilier est un bouton de la même taille que s'abonner : il ouvre le magasin, sans écran entre les deux.
   Le prix vient toujours de la boutique. Un navigateur mène à Google Play ; un iPhone ne voit ni prix ni boutique, il ouvre la page des
   offres. L'achat dans l'application Android (Digital Goods) et l'ancien achat du site (Paddle) restent derrière leurs interrupteurs de
   js/config.js, fermés. Le serveur seul dit qui est abonné : un reçu gardé sur l'appareil ne donne aucun droit.
   js/app/atelier.js partage ce module : il lui remet l'état lu avec le catalogue (recevoir). */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte, icone, bouton, rangee } = UI;
  const T = (cle, v) => texte(`profil.offre.${cle}`, v);
  const BOUTIQUE = "https://play.google.com/store/apps/details?id=fr.titanapp.app", CAISSE = "https://play.google.com/billing";
  /** Où un abonnement s'arrête et se rembourse : les adresses des conditions (/legal_cgu, 4.3 et 4.4), et celle de l'App Store. */
  const ABONNEMENTS = "https://play.google.com/store/account/subscriptions", REMBOURSER = "https://support.google.com/googleplay/answer/2479637?hl=fr", APPLE = "https://apps.apple.com/account/subscriptions";
  const RECU = "titan_checkout_started_v3:";
  const guest = () => root.TitanData.isGuest();
  const dire = (phrase, action) => UI.message({ texte: phrase, ...(action ? { action } : {}) });

  /* ---------- Qui est abonné ---------- */
  const contexte = () => ({ owner: root.state?.user?.id, client: root.titanClient, epoch: root.titanAccountTransition?.epoch });
  const tient = (c) => c.owner === root.state?.user?.id && c.client === root.titanClient && c.epoch === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
  /** L'état lu au serveur dans cette page : { active, renews_at, ends_at }. */
  let plus = null, plusDe = null, lecture = null;
  const lu = () => (plusDe === root.state?.user?.id ? plus : null);
  /** Abonné ou non, d'après ce que le serveur a dit dans cette page. Un réglage gardé sur l'appareil n'annonce jamais un accès. */
  const actif = () => { const v = root.TitanAdventure?.snapshot; return !guest() && (lu() ? lu().active === true : v?.plus === true && !v.local && v.owner === root.state?.user?.id); };

  /** Ce que le serveur vient de dire : solde, accès et apparence rejoignent l'état local, puis un achat en attente est constaté. */
  function recevoir(d, c) {
    const u = root.state?.user;
    if (!d || !u || !tient(c)) return;
    plus = d.plus || { active: false }; plusDe = c.owner;
    if (d.appearance !== undefined) { u.credits = Number(d.credits) || 0; u.appearance = d.appearance || {}; }
    u.is_elite = plus.active === true;
    if (d.appearance !== undefined) root.titanApplyAtelierAppearance?.(d, u.id);
    root.titanShell?.refresh?.();
    void constater(c);
  }
  /** Avant l'arrivée du catalogue sur un serveur, l'accès se lit dans le profil (lecture seule). */
  async function lireProfil(c, vaut = () => true) {
    try {
      const { data: p } = await c.client.from("profiles").select("is_elite, elite_renews_at, elite_ends_at, elite_refunded_at").eq("id", c.owner).maybeSingle();
      if (!p || !tient(c) || !vaut()) return;
      recevoir({ plus: { active: p.is_elite === true && !p.elite_refunded_at && (!p.elite_ends_at || Date.parse(p.elite_ends_at) > Date.now()), renews_at: p.elite_renews_at, ends_at: p.elite_ends_at } }, c);
    } catch { /* l'état déjà connu reste affiché */ }
  }
  /** Relit l'accès : les dates d'un abonné, ou la confirmation d'un achat. Une lecture à la fois. */
  function lire() {
    const c = contexte();
    if (guest() || !c.client || !navigator.onLine || !tient(c)) return Promise.resolve();
    if (lecture && tient(lecture.c)) return lecture.fini;
    const job = { c, fini: null };
    lecture = job;
    job.fini = (async () => {
      let minuterie;
      try {
        const { data, error } = await Promise.race([Promise.resolve(c.client.rpc("titan_atelier")), new Promise((_, non) => { minuterie = setTimeout(() => non(new Error("PLUS_TIMEOUT")), 15000); })]);
        if (!tient(c)) return;
        if (error?.code === "PGRST202" || /Could not find/.test(error?.message || "")) await lireProfil(c);
        else if (!error && data && (!data.owner || data.owner === c.owner)) recevoir(data, c);
      } catch { /* l'état déjà connu reste affiché */ } finally {
        clearTimeout(minuterie);
        if (lecture === job) lecture = null;
        if (tient(c)) root.TitanProfil?.rendre();
      }
    })();
    return job.fini;
  }

  /* ---------- Le reçu d'un achat commencé ici ----------
     Il ne sert qu'à dire « TITAN+ est actif » une fois, puis à compter une activation si la personne l'accepte. */
  const enCours = new Set(), dits = new Map();
  /** Un achat commencé ici attend encore sa confirmation : l'accès se relit à l'ouverture. */
  const attendu = () => { try { const o = root.state?.user?.id; return Boolean(localStorage.getItem(RECU + o) || localStorage.getItem("titan_checkout_started_v2:" + o)); } catch { return false; } };
  const verrou = (owner, action) => (navigator.locks?.request ? navigator.locks.request("titan_checkout_receipt:" + owner, () => action(true)) : Promise.resolve(action(false)));
  async function constater(c) {
    if (!tient(c)) return;
    const cle = RECU + c.owner;
    if (enCours.has(cle)) return;
    enCours.add(cle);
    try {
      const attente = await verrou(c.owner, (ecrit) => {
        if (!tient(c)) return;
        // L'ancien horodatage n'a pas de propriétaire : il ne passe jamais d'un compte à l'autre.
        if (ecrit) { try { localStorage.removeItem("titan_checkout_started_v1"); } catch { /* sans effet */ } }
        // La version 2 n'a pas gardé le choix de mesure : la confirmation reste, aucun accord n'est supposé.
        let gardee = cle, brut = localStorage.getItem(cle);
        const ancienne = "titan_checkout_started_v2:" + c.owner;
        if (!brut) { gardee = ancienne; brut = localStorage.getItem(ancienne); }
        if (!brut) return;
        const retirer = () => { if (ecrit && tient(c) && localStorage.getItem(gardee) === brut) { localStorage.removeItem(gardee); dits.delete(gardee); } };
        let recu;
        try { recu = JSON.parse(brut); } catch { /* illisible : retiré plus bas */ }
        const now = Date.now();
        if (!recu || ![2, 3].includes(recu.v) || recu.owner !== c.owner || !Number.isSafeInteger(recu.at) || recu.at <= 0 || recu.at > now || now - recu.at >= 3 * 86400000 || typeof recu.notified !== "boolean") return void retirer();
        if (!actif()) return;
        if (!recu.notified) {
          if (localStorage.getItem(gardee) !== brut) return;
          const dejaDit = dits.get(gardee) === brut;
          dits.set(gardee, brut);
          if (ecrit) {
            recu.notified = true;
            const suivant = JSON.stringify(recu);
            try { localStorage.setItem(gardee, suivant); brut = suivant; } catch { /* le message ne se répète pas dans cette page */ }
          }
          if (!dejaDit) dire(T("active"));
        }
        // Sans verrou entre les onglets, la confirmation reste en lecture seule et rien n'est compté.
        if (!ecrit) return;
        const accord = typeof recu.consent === "string" && recu.consent === root.TitanAnalytics?.consentSnapshot?.();
        if (recu.v !== 3 || !accord || root.TitanAnalytics?.consent() === "denied") return void retirer();
        return { brut, consent: recu.consent };
      });
      if (attente && tient(c)) {
        // Aucun réseau ne se fait sous le verrou.
        const compte = await root.TitanAnalytics?.track("premium_activated", { source: "atelier" });
        await verrou(c.owner, (ecrit) => {
          if (ecrit && tient(c) && (compte === true || attente.consent !== root.TitanAnalytics?.consentSnapshot?.() || root.TitanAnalytics?.consent() === "denied") && localStorage.getItem(cle) === attente.brut) {
            localStorage.removeItem(cle);
            dits.delete(cle);
          }
        });
      }
    } catch { /* un reçu n'empêche jamais la page */ } finally { enCours.delete(cle); }
  }

  /* ---------- S'abonner : ce que cet appareil permet ---------- */
  const playPossible = () => root.TITAN_PLAY_BILLING?.enabled === true && root.titanInAndroidApp?.() === true && typeof root.getDigitalGoodsService === "function" && typeof root.PaymentRequest === "function";
  const sitePossible = () => root.TITAN_PAYMENTS?.webCheckout === true && !root.titanInAndroidApp?.();
  const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let prix = null;
  /** Le seul montant écrit sur le site : TITAN+ en France, par mois. Google Play encaisse et a le dernier mot. S'il affiche autre chose,
      mettre null ici : l'écran redit « Prix affiché par Google Play », sans montant. */
  const PRIX_FRANCE = 4.99;
  const prixHtml = () => (PRIX_FRANCE === null ? `<p class="t-secondaire pf-prix">${ecrire(T("prixPlay"))}</p>` : `<div class="pf-prix" data-prix><p class="t-section">${ecrire(T("prixFrance", { prix: PRIX_FRANCE.toLocaleString("fr-FR", { style: "currency", currency: "EUR" }) }))}</p><p class="t-legende">${ecrire(T("prixAilleurs"))}</p></div>`);
  const details = async () => (await (await root.getDigitalGoodsService(CAISSE)).getDetails([root.TITAN_PLAY_BILLING.productId]))[0];
  /** Le prix de Google Play, dans sa monnaie, et sa période quand la boutique la dit. */
  async function lirePrix() {
    if (prix || !playPossible()) return;
    try {
      const d = await details(), montant = Number(d?.price?.value);
      if (!Number.isFinite(montant)) return;
      const somme = montant.toLocaleString("fr-FR", { style: "currency", currency: d.price.currency });
      prix = d.subscriptionPeriod === "P1M" ? T("parMois", { prix: somme }) : d.subscriptionPeriod === "P1Y" ? T("parAn", { prix: somme }) : somme;
      root.TitanProfil?.rendre();
    } catch { /* la boutique dira le prix avant le paiement */ }
  }
  function actionHtml() {
    const offres = (genre) => bouton({ libelle: T("offres"), genre, href: "/titan-plus#concret", attrs: { "data-offres": true } });
    if (guest()) return bouton({ libelle: texte("profil.creer"), href: "/login?mode=signup&next=%2Fprofile%23titan-plus" }) + offres("texte");
    if (playPossible()) return bouton({ libelle: prix ? T("abonnerPrix", { prix }) : T("abonner"), attrs: { "data-play-checkout": true }, inactif: occupe }) + offres("texte");
    if (sitePossible()) return bouton({ libelle: T("abonner"), attrs: { "data-checkout": true }, inactif: occupe }) + offres("texte");
    if (iphone() || root.titanInAndroidApp?.()) return offres("principal");
    return `${prixHtml()}${bouton({ libelle: T("play"), href: `${BOUTIQUE}&referrer=${encodeURIComponent("utm_source=titan-site&utm_medium=web&utm_campaign=profil")}`, attrs: { rel: "noopener", "data-play": true } })}${offres("texte")}`;
  }
  /** L'achat dans l'application Android, par la caisse de Google. Le serveur vérifie le jeton auprès de Google : seul, il ne donne rien. */
  let occupe = false;
  async function acheterPlay() {
    const c = contexte();
    if (occupe || guest() || !tient(c) || !playPossible()) return;
    occupe = true;
    root.TitanProfil?.rendre();
    const sku = root.TITAN_PLAY_BILLING.productId;
    let reponse = null, paye = false;
    try {
      const d = await details();
      if (!d?.price) throw new Error("PLAY_PRODUCT_UNAVAILABLE");
      const demande = new root.PaymentRequest([{ supportedMethods: CAISSE, data: { sku } }], { total: { label: d.title || "TITAN+", amount: { currency: d.price.currency, value: d.price.value } } });
      reponse = await demande.show();
      const jeton = reponse?.details?.purchaseToken;
      if (typeof jeton !== "string" || !jeton) throw new Error("PLAY_NO_TOKEN");
      paye = true;
      const session = (await c.client.auth.getSession())?.data?.session;
      if (!session?.access_token || !tient(c)) throw new Error("ACCOUNT_CHANGED");
      const r = await fetch("/functions/play-billing", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ purchase_token: jeton, product_id: sku }) });
      const resultat = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error("PLAY_SERVER_REFUSED"), { phrase: T(`refusPlay.${{ purchase_already_used: "dejaPris", authentication_required: "session", product_not_allowed: "inconnu" }[resultat?.error] || "attente"}`) });
      await reponse.complete("success");
      reponse = null;
      dire(T(resultat.active ? "active" : "pasEncore"));
      if (tient(c)) await lire();
    } catch (e) {
      if (reponse) await reponse.complete("fail").catch(() => {});
      // Fermer la caisse de Google est un choix, pas une erreur.
      if (e?.name !== "AbortError" && tient(c)) dire(e?.phrase || T(paye ? "refusPlay.attente" : "refusPlay.rate"));
    } finally {
      occupe = false;
      root.TitanProfil?.rendre();
    }
  }
  /** L'ancien achat du site : fermé depuis la décision du 21/10/2026, gardé avec son reçu. */
  async function acheterSite(b) {
    const c = contexte(), consent = root.TitanAnalytics?.consentSnapshot?.() ?? null;
    if (!sitePossible() || guest() || !tient(c)) return;
    b.disabled = true;
    // L'événement compte un appui sur « S'abonner », même si la caisse ne s'ouvre pas.
    root.TitanAnalytics?.track("premium_checkout_started", { source: "atelier" });
    try {
      if ((await root.openEliteCheckout?.({ button: b })) === true && tient(c)) {
        await verrou(c.owner, (ecrit) => {
          if (!ecrit || !tient(c)) return;
          localStorage.setItem(RECU + c.owner, JSON.stringify({ v: 3, owner: c.owner, at: Date.now(), notified: false, consent }));
          localStorage.removeItem("titan_checkout_started_v2:" + c.owner);
        }).catch(() => {});
      }
    } finally { b.disabled = false; }
  }

  /* ---------- L'écran ---------- */
  const O = () => root.TitanOffres;
  const minuscule = (nom) => (/^[A-ZÀ-Ý]{2}/.test(nom) ? nom : nom.charAt(0).toLocaleLowerCase("fr-FR") + nom.slice(1));
  /** Le journal est-il entier depuis ce jour ? Tant qu'il arrive, des semaines d'avant manquent : rien n'est comparé. */
  function couvre(depuis) {
    if (guest()) return true;
    const c = root.titanHistoryCoverageOf?.(root.state?.user?.id || "");
    return c ? root.TitanHistoryWindow?.covers?.(c, depuis.getTime()) !== false : Boolean(root.titanCloudHistoryLoadedAt);
  }
  /** Les deux périodes de cette personne, ou null. */
  const exemple = () => O()?.exemple(root.state?.history || [], new Date(), { couvre }) || null;
  /** Le journal est-il lu ? Avant, « pas assez de séances » serait faux. */
  const journalLu = () => guest() || couvre(root.TitanFormat.addDays(root.TitanFormat.weekStart(new Date()), -56));
  function dessin(e) {
    if (!e) return journalLu() ? `<p class="t-secondaire" data-exemple="rien">${ecrire(T("exemple.pasAssez", { n: O().minimum.semaines, min: O().minimum.actives }))}</p>` : "";
    const F = root.TitanFormat, SP = root.TitanSports, court = (d) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }).replace(/ /g, "\u00A0"), date = (cle) => new Date(`${cle}T12:00:00`);
    const cote = (p, titre) => `<div><span class="t-legende">${ecrire(T(titre, { n: e.semaines }))}</span><span class="t-chiffre-rangee">${ecrire(F.duration(p.minutes))}</span><span class="t-secondaire">${ecrire(T("exemple.seances", { n: p.seances }))}</span></div>`;
    return `<figure class="pf-deux" data-exemple="${e.semaines}"${e.sport ? ` data-sport="${esc(e.sport)}"` : ""} aria-label="${esc(T("exemple.nom"))}">
      <p class="t-ligne">${ecrire(e.sport ? T("exemple.sport", { sport: minuscule(SP.label(e.sport)) }) : T("exemple.tous"))}</p>
      <div class="pf-cotes">${cote(e.avant, "avant")}${cote(e.recent, "recentes")}</div>
      <div aria-hidden="true" inert>${UI.crete({ nom: T("exemple.nom"), minutes: [...e.avant.semaines, ...e.recent.semaines], recentes: e.semaines, tableau: false })}</div>
      <figcaption class="t-legende">${ecrire(T("exemple.bornes", { du: court(date(e.avant.du)), au: court(F.addDays(date(e.recent.au), -1)) }))}${e.avant.estimees + e.recent.estimees ? `. ${ecrire(T("exemple.estimees"))}` : ""}</figcaption></figure>`;
  }
  /** La comparaison montrée ici s'ouvre telle quelle dans les Statistiques. */
  const versComparaison = (e) => (e ? `/stats?comparer=${e.semaines}${e.sport ? `&avec=${encodeURIComponent(e.sport)}` : ""}#analyses` : "/stats#analyses");

  const ouvert = (drapeau) => root.titanFlags?.enabled?.(drapeau, false) === true;
  const AVANTAGES = [["comparer", "chart"], ["bilans", "journal"], ["routines", "weight"], ["laboratoire", "search"], ["piecesDuJour", "sparkle"], ["pub", "close"]];
  /** Ce qui se compare : 4 semaines en gratuit, 12 ou 26 avec TITAN+ (F38). */
  const durees = () => { const libre = O().nombre("semaines", "gratuit"), long = Math.max(...O().SEMAINES); return { libre, long }; };
  const valeurs = () => ({ comparer: durees(), routines: { n: O().nombre("routines", "titan_plus"), vues: O().nombre("vues", "titan_plus"), gratuit: O().nombre("routines", "gratuit") } });
  /** Une ligne dont le drapeau est fermé, ou pas encore arrivé, n'est pas promise. */
  const promis = (id) => O().donne(id === "pub" ? "sansPub" : id, "titan_plus", ouvert);
  /** Le village ouvert, les pièces du jour sont dans l'aventure : la phrase ne parle plus que des défis et des classements. */
  const equite = () => T(ouvert("screens.village") ? "equiteVillage" : "equite");
  /** Un abonné les a déjà : leur nom suffit. Les durées à comparer sont derrière « Comparer les offres » : le prix a pris leur place. */
  const avantages = (detaille = true) => `<div class="pf-avantages">${AVANTAGES.filter(([id]) => promis(id)).map(([id, dessinIcone]) => { const v = valeurs()[id]; return rangee({ visuel: icone(dessinIcone), titre: T(`avantages.${id}`, v), detail: ["pub", "bilans", "comparer", "piecesDuJour"].includes(id) || !detaille ? "" : T(`avantages.${id}Detail`, v), ...(id === "laboratoire" ? { href: "/stats?mesure=laboratoire" } : id === "piecesDuJour" ? { href: "/boutique" } : {}), attrs: { "data-avantage": id } }); }).join("")}</div>`;
  const jour = (v) => new Date(v).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  /** Résilier : le même nombre de gestes que s'abonner. Le bouton ouvre le magasin ; ce qui change et le remboursement sont à côté, pour qui
      veut les lire. TITAN ne sait pas dans quel magasin l'abonnement a été pris : l'autre reste à portée. */
  const magasins = () => (iphone() ? [["apple", APPLE], ["play", ABONNEMENTS]] : [["play", ABONNEMENTS], ["apple", APPLE]]);
  const offerte = () => source?.own === false && source.viaCoach === true;
  const lien = (libelle, href, genre = "texte", attrs = {}) => bouton({ libelle, href, genre, attrs: { ...(href.startsWith("http") ? { rel: "noopener" } : {}), ...attrs } });
  function resilierHtml(p) {
    // Offert par un coach : rien à résilier ni à rembourser. La phrase du haut dit quand il s'arrête.
    if (offerte()) return lien(T("arret.voirCoach"), "/coaching", "second");
    const details = bouton({ libelle: T("partir"), genre: "texte", attrs: { "data-partir": true, "aria-haspopup": "dialog" } });
    const [ici, ailleurs] = magasins();
    // Déjà résilié, ou accès offert jusqu'à une date : il n'y a rien à arrêter.
    if (futur(p.ends_at)) return details;
    const resilier = lien(T("resilier"), ici[1], "second", { "data-resilier": ici[0], "aria-label": T(`resilierDit.${ici[0]}`) });
    // Sur un iPhone, un abonnement pris sur Android s'arrête quand même d'ici. Ailleurs, l'App Store est dans la feuille.
    return `${resilier}${iphone() ? lien(T("autreMagasin.play"), ailleurs[1], "texte", { "data-resilier": ailleurs[0], "aria-label": `${T("autreMagasin.play")} : ${T(`resilierDit.${ailleurs[0]}`)}` }) : ""}${details}`;
  }
  function html() {
    const e = exemple();
    if (actif()) {
      const p = lu() || {};
      return `<section class="pf-offre" data-plus="actif"><h2 class="t-titre">${ecrire(T("actif", { offre: { coach: "Coach", coach_pro: "Coach Ultra" }[source?.coachPlan?.plan] || "TITAN+" }))}</h2><p class="t-secondaire">${ecrire(offerte() ? T("arret.coach", { coach: source.coachName || T("arret.tonCoach") }) : p.ends_at ? T("fin", { jour: jour(p.ends_at) }) : p.renews_at ? T("renouvelle", { jour: jour(p.renews_at) }) : T("origine"))}</p>
        ${dessin(e)}<div class="pf-pied">${bouton({ libelle: T("ouvrirStats"), href: versComparaison(e) })}${resilierHtml(p)}</div>
        ${avantages(false)}<p class="t-secondaire">${ecrire(equite())}</p></section>`;
    }
    return `<section class="pf-offre" data-plus="offre"><h2 class="t-titre">${ecrire(T("titre"))}</h2>${dessin(e)}${avantages()}
      <div class="pf-pied">${actionHtml()}</div><p class="t-secondaire" data-equite>${ecrire(equite())}</p></section>`;
  }

  /* ---------- Ce qui change en partant : une feuille ----------
     La date, ce qui s'arrête, ce qui reste, et le remboursement. Elle ne se met jamais entre la personne et le magasin. */
  const futur = (v) => Boolean(v) && Date.parse(v) > Date.now();
  function arretHtml(p) {
    const A = (cle, v) => T(`arret.${cle}`, v);
    const liste = (titre, cles, dessinIcone) => `<section class="pf-arret"><h3 class="t-ligne">${ecrire(A(titre))}</h3><ul>${cles.map((cle) => `<li>${icone(dessinIcone)}<span class="t-texte">${ecrire(A(cle))}</span></li>`).join("")}</ul></section>`;
    const quand = futur(p.ends_at) ? A("fin", { jour: jour(p.ends_at) }) : futur(p.renews_at) ? A("jusque", { jour: jour(p.renews_at) }) : A("sansDate");
    const magasin = { play: A("play"), apple: A("apple") }, [ici, ailleurs] = magasins();
    return `<p class="t-texte" data-arret="date">${ecrire(quand)}</p>
      ${liste("finit", ["comparaisons", ...(source?.coachPlan ? ["places"] : []), "pieces", "pub"], "close")}${liste("reste", ["journal", "aventure", "acquises"], "check")}
      <div class="pf-arret-magasin"><p class="t-secondaire">${ecrire(A("magasin"))}</p>${lien(magasin[ici[0]], ici[1], "second", { "data-magasin": ici[0] })}
        <p class="t-secondaire">${ecrire(A("remboursement"))}</p><div class="pf-arret-liens">${lien(A("demander"), REMBOURSER)}${lien(magasin[ailleurs[0]], ailleurs[1], "texte", { "data-magasin": ailleurs[0] })}${lien(A("conditions"), "/legal_cgu")}</div></div>`;
  }
  /** D'où vient l'accès : un abonnement à soi, ou la place offerte par un coach. Lu à l'ouverture, pour un abonné seulement. Sans réponse,
      l'écran parle de l'abonnement : il n'y a jamais à attendre pour résilier. */
  let source = null, sourceDe = null;
  async function lireSource() {
    const c = contexte();
    if (guest() || !c.client || !navigator.onLine || !tient(c) || sourceDe === c.owner) return;
    sourceDe = c.owner;
    try {
      const { data, error } = await c.client.rpc("titan_my_plan_v1");
      if (!tient(c)) return;
      if (error) sourceDe = null; else { source = data || null; root.TitanProfil?.rendre(); }
    } catch { if (tient(c)) sourceDe = null; }
  }
  const partir = () => UI.feuille({ titre: T("arret.titre"), contenu: arretHtml(lu() || {}) });
  // De retour du magasin, l'accès se relit : la date de fin apparaît sans recharger la page.
  let parti = false;
  document.addEventListener("click", (e) => { if (e.target instanceof Element && e.target.closest("a[data-resilier], a[data-magasin]")) parti = true; });
  document.addEventListener("visibilitychange", () => { if (parti && document.visibilityState === "visible" && location.hash === "#titan-plus") { parti = false; void lire(); } });

  /* Paddle annonce un paiement fini ; le serveur ouvre l'accès quelques secondes plus tard. On relit un peu. */
  root.addEventListener("titan:paddle", (e) => {
    if (/** @type {CustomEvent} */ (e).detail?.name !== "checkout.completed") return;
    let essais = 0;
    const relire = () => lire().then(() => { if (!actif() && ++essais < 8) setTimeout(relire, 4000); });
    setTimeout(relire, 3000);
  });
  // Le réseau revient pendant que l'offre est ouverte : un achat a pu être confirmé entre-temps.
  root.addEventListener("online", () => { if (location.hash === "#titan-plus") void lire(); });
  root.addEventListener("titan:account-changing", () => { plus = null; plusDe = null; lecture = null; source = null; sourceDe = null; parti = false; });

  root.TitanPlus = {
    id: "titan-plus", titre: () => T("nom"), html, actif, etat: lu, contexte, tient, recevoir, lireProfil,
    ouvrir: () => { void lirePrix(); if (actif() || root.state?.user?.is_elite === true || attendu()) { void lire(); void lireSource(); } },
    toucher: (b) => { if ("playCheckout" in b.dataset) void acheterPlay(); else if ("checkout" in b.dataset) void acheterSite(b); else if ("partir" in b.dataset) partir(); },
  };
})(window);
