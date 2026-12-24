// Le faux serveur des analyses TITAN+ (Comparer, Bilan, Mes vues) pour le profil « abonne ». Les réponses ont la forme et les règles des
// fonctions titan_compare_periods, titan_practice_report, titan_analysis_views et titan_mutate_analysis_view, calculées sur l'historique
// livré avec le profil. Cette fonction part dans la page (fixture-connected.mjs) : elle n'utilise rien d'extérieur.
export function analysesDemo(fx) {
  const JOUR = 86400000, midi = (cle) => new Date(`${cle}T12:00:00Z`), cleUtc = (d) => d.toISOString().slice(0, 10);
  const plus = (cle, n, mois) => { const d = midi(cle); if (mois) d.setUTCMonth(d.getUTCMonth() + n); else d.setUTCDate(d.getUTCDate() + n); return cleUtc(d); };
  const jourLocal = (quand, zone) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(quand));
  const seances = (zone, de, a, sport) => fx.history.filter((l) => !l.archived_at && (!sport || l.sport === sport))
    .map((l) => ({ id: l.id, sport: l.sport, date: l.date, jour: jourLocal(l.date, zone), minutes: Number(l.details?.duration) || 45, estimated: !Number(l.details?.duration) }))
    .filter((l) => l.jour >= de && l.jour < a && new Date(l.date) <= new Date())
    .sort((x, y) => new Date(y.date).getTime() - new Date(x.date).getTime() || (x.id < y.id ? 1 : -1));
  const rond = (n) => Math.round(n * 10) / 10;
  const mesures = (xs) => ({ sessions: xs.length, active_days: new Set(xs.map((x) => x.jour)).size, minutes: rond(xs.reduce((n, x) => n + x.minutes, 0)), estimated_sessions: xs.filter((x) => x.estimated).length });
  const sources = (xs) => xs.slice(0, 5).map(({ id, sport, date, minutes, estimated }) => ({ id, sport, date, minutes, estimated }));
  const erreur = (message, code = "P0001") => ({ data: null, error: { code, message, details: null, hint: null } });
  const donne = (data) => ({ data: { version: 1, owner: fx.owner, ...data }, error: null });
  const vues = [];
  return {
    titan_compare_periods({ p_weeks, p_sport, p_timezone }) {
      const jour = jourLocal(Date.now(), p_timezone), lundi = plus(jour, -((midi(jour).getUTCDay() + 6) % 7)), jours = p_weeks * 7;
      const periode = (k) => {
        const from = plus(lundi, -(k + 1) * jours), to = plus(lundi, -k * jours), xs = seances(p_timezone, from, to, p_sport);
        const series = Array.from({ length: p_weeks }, (_, i) => { const de = plus(from, i * 7), a = plus(de, 7), { sessions, active_days, minutes } = mesures(xs.filter((x) => x.jour >= de && x.jour < a)); return { from: de, to: a, sessions, active_days, minutes }; });
        return { from, to, ...mesures(xs), series, sources: sources(xs) };
      };
      return donne({ available: true, as_of: new Date().toISOString(), timezone: p_timezone, weeks: p_weeks, sport: p_sport ?? null, recent: periode(0), previous: periode(1) });
    },
    titan_practice_report({ p_period, p_offset, p_timezone }) {
      const maintenant = new Date().toISOString(), jour = jourLocal(maintenant, p_timezone), an = p_period === "year";
      const from = plus(an ? `${jour.slice(0, 4)}-01-01` : `${jour.slice(0, 7)}-01`, -p_offset * (an ? 12 : 1), true), to = plus(from, an ? 12 : 1, true);
      const xs = seances(p_timezone, from, to, null), taille = p_offset ? (an ? 12 : (midi(to).getTime() - midi(from).getTime()) / JOUR) : Number(an ? jour.slice(5, 7) : jour.slice(8, 10));
      const sports = [...new Set(xs.map((x) => x.sport))].map((sport) => ({ sport, ...mesures(xs.filter((x) => x.sport === sport)) })).sort((x, y) => y.minutes - x.minutes);
      const series = Array.from({ length: taille }, (_, i) => { const de = plus(from, i, an), a = plus(from, i + 1, an); return { from: de, to: a, ...mesures(xs.filter((x) => x.jour >= de && x.jour < a)) }; });
      return donne({ available: true, period: p_period, offset: p_offset, timezone: p_timezone, as_of: maintenant, from, to, current: !p_offset, ...mesures(xs), sports, series, sources: sources(xs) });
    },
    titan_analysis_views({ p_id = null } = {}) {
      const rangees = vues.slice().sort((x, y) => (x.updated_at < y.updated_at ? 1 : x.updated_at > y.updated_at ? -1 : x.id < y.id ? -1 : 1));
      return donne({ available: true, limit: 10, count: vues.length, views: p_id ? rangees.filter((v) => v.id === p_id) : rangees });
    },
    titan_mutate_analysis_view({ p_action, p_id, p_expected_revision, p_name, p_kind, p_options }) {
      const k = vues.findIndex((v) => v.id === p_id), v = vues[k], quand = new Date().toISOString();
      if (p_action === "delete") {
        if (!v) return erreur("VIEW_NOT_FOUND", "P0002");
        if (v.revision !== p_expected_revision) return erreur("VIEW_VERSION_CONFLICT", "PT409");
        vues.splice(k, 1);
        return donne({ action: "delete", deleted_id: p_id });
      }
      if (vues.some((x) => x.id !== p_id && x.name.toLowerCase() === p_name.toLowerCase())) return erreur("VIEW_NAME_TAKEN", "23505");
      if (v && !p_expected_revision) return v.name === p_name && v.revision === 1 ? donne({ action: "save", view: v }) : erreur("VIEW_VERSION_CONFLICT", "PT409");
      if (v && v.revision !== p_expected_revision) return erreur("VIEW_VERSION_CONFLICT", "PT409");
      if (!v && p_expected_revision) return erreur("VIEW_NOT_FOUND", "P0002");
      if (!v && vues.length >= 10) return erreur("VIEW_LIMIT", "23514");
      const vue = { id: p_id, name: p_name.trim(), kind: p_kind, options: p_options, revision: p_expected_revision + 1, created_at: v?.created_at || quand, updated_at: quand };
      if (v) vues[k] = vue; else vues.push(vue);
      return donne({ action: "save", view: vue });
    },
  };
}
