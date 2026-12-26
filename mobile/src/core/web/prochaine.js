/* TITAN · La première semaine d'un inscrit (R8) : quelle question se pose après une séance (la prochaine séance, puis les jours visés), ce qui
   est déjà prévu, et le fichier de calendrier d'une séance prévue. Module pur, partagé avec l'application. Une question à la fois, jamais
   avant une séance ; « Je ne sais pas » vaut trente jours. Rien ne presse et rien n'est choisi d'avance. */
(function (root) {
  "use strict";
  const W = () => root.TitanWeekPlan;
  const JOUR = 86400000, SILENCE = 30, HORIZON = 5;

  /** Cette réponse a-t-elle été donnée il y a moins de trente jours ? Une date lointaine à venir (horloge changée) ne fait pas
      taire ; un écart de quelques instants entre deux lectures de l'heure, si. */
  const tue = (at, now) => { const t = Number(at) || 0, age = new Date(now).getTime() - t; return t > 0 && age > -JOUR && age < SILENCE * JOUR; };

  /** La question à poser maintenant, ou null.
      logs : le carnet ; cible : les jours visés, null tant que la personne ne les a pas choisis ; prevue : une séance est déjà prévue ;
      refus : { jour, but }, l'heure de « Je ne sais pas » et de « Plus tard » ; vient : une séance vient d'être notée, même datée d'hier.
      @returns {"jour" | "but" | null} */
  function question({ logs = [], cible = null, prevue = false, refus = {}, vient = false, now = new Date() } = {}) {
    const siennes = root.TitanProgress.activeLogs(logs || [], now), ici = root.TitanFormat.dateKey(now);
    if (!siennes.length || !(vient || siennes.some((l) => root.TitanTraining.dayOf(l) === ici))) return null;
    if (siennes.length > 1 && cible === null && !tue(refus?.but, now)) return "but";
    // Après la première séance ; ensuite, seulement à qui a déjà répondu « Je ne sais pas », et pas avant trente jours.
    if (!prevue && !tue(refus?.jour, now) && (siennes.length === 1 || Number(refus?.jour) > 0)) return "jour";
    return null;
  }

  /** Les séances prévues à partir d'aujourd'hui (après : à partir de demain), la plus proche d'abord, sur cinq semaines. */
  function avenir(schedule, logs, { today, zone = null, pauses = [], apres = false }) {
    const liste = [];
    for (let n = 0, lundi = W().weekOf(today); n < HORIZON; n++, lundi = W().addDays(lundi, 7)) {
      const s = root.TitanPrevision.semaine(W().week(schedule || {}, logs || [], { week: lundi, today, zone, pauses }), logs || [], { today, zone });
      for (const j of s.jours) if (apres ? j.jour > today : j.jour >= today) liste.push(...j.prevues.filter((p) => p.etat === "avenir" || p.etat === "aujourdhui"));
    }
    return liste;
  }

  /** Un nombre de jours visés, ou null : ni choisi, ni gardé d'avant. */
  function cible(brut) {
    const n = parseInt(String(brut ?? ""), 10);
    return Number.isFinite(n) ? Math.min(7, Math.max(1, n || 3)) : null;
  }

  /* ---------- Le fichier de calendrier (RFC 5545) ---------- */
  const deux = (n) => String(n).padStart(2, "0"), chiffres = (jour) => jour.replace(/-/g, "");
  const net = (v) => String(v ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n|\r|\n/g, "\\n");
  const instant = (d) => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const octets = (c) => { const p = c.codePointAt(0); return p < 0x80 ? 1 : p < 0x800 ? 2 : p < 0x10000 ? 3 : 4; };
  /** 75 octets au plus par ligne ; la suite commence par une espace. */
  function plier(ligne) {
    let sortie = "", n = 0;
    for (const c of ligne) { const o = octets(c); if (n + o > 75) { sortie += "\r\n "; n = 1; } sortie += c; n += o; }
    return sortie;
  }
  /** heure : « 18:00 », l'heure de l'endroit où l'on est ; sans elle, la séance tient toute la journée. Aucune alarme : c'est le calendrier
      de la personne qui décide. */
  function calendrier({ id = "", jour, titre, minutes = null, heure = "", adresse = "", now = new Date() }) {
    const h = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(heure), fin = (d) => `${d.getUTCFullYear()}${deux(d.getUTCMonth() + 1)}${deux(d.getUTCDate())}`;
    const debut = new Date(`${jour}T${h ? heure : "00:00"}:00Z`), apres = new Date(debut.getTime() + (h ? (Number(minutes) > 0 ? Number(minutes) : 60) * 60000 : JOUR));
    const quand = h ? [`DTSTART:${chiffres(jour)}T${h[1]}${h[2]}00`, `DTEND:${fin(apres)}T${deux(apres.getUTCHours())}${deux(apres.getUTCMinutes())}00`] : [`DTSTART;VALUE=DATE:${chiffres(jour)}`, `DTEND;VALUE=DATE:${fin(apres)}`];
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TITAN//Seance prevue//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT", `UID:${chiffres(jour)}-${String(id).replace(/[^\w-]/g, "-") || "seance"}@titan`, `DTSTAMP:${instant(now)}`, ...quand, `SUMMARY:${net(titre)}`, ...(adresse ? [`URL:${String(adresse).replace(/[\r\n]/g, "")}`] : []), "TRANSP:TRANSPARENT", "END:VEVENT", "END:VCALENDAR", ""].map(plier).join("\r\n");
  }

  const api = { question, avenir, cible, calendrier, SILENCE };
  root.TitanProchaine = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
