/* La crête du plan (mission F20) : les semaines d'un objectif daté, en trois langues. Ce fichier est aussi la source du site :
   tools/build-atlas-textes.mjs en tire js/textes/crete.js (français), et tests/crete-textes.test.mjs refuse un oubli.
   Une hauteur est un nombre de séances. Jamais de reproche : une semaine sans séance le dit, sans plus. Quelle phrase dire est décidé par
   src/core/web/crete-plan.js, le même sur le site et ici. */
import { defineMessages } from "../define";

export default defineMessages({
  fr: {
    "crete.semaine": "Semaine {n} sur {total}",
    "crete.semaines": { one: "{count} semaine", other: "{count} semaines" },
    "crete.numero": "Semaine {n}",
    "crete.dates": "Semaine {n}, du {debut} au {fin}",
    "crete.faites": { one: "{count} séance faite", other: "{count} séances faites" },
    "crete.prevues": { one: "{count} séance prévue", other: "{count} séances prévues" },
    "crete.encore": "{faites}, encore {reste}",
    "crete.avec": "{quoi} avec {coach}",
    "crete.complete": "{faites}, semaine complète",
    "crete.allegee": "{quoi}, semaine allégée",
    "crete.allegeeComplete": "{faites}, semaine allégée complète",
    "crete.aucune": "Aucune séance",
    "crete.rien": "Rien de prévu",
    "crete.legende": "Un sommet par semaine. Plus il y a de séances, plus il est haut. La neige marque une semaine complète.",
  },
  en: {
    "crete.semaine": "Week {n} of {total}",
    "crete.semaines": { one: "{count} week", other: "{count} weeks" },
    "crete.numero": "Week {n}",
    "crete.dates": "Week {n}, {debut} to {fin}",
    "crete.faites": { one: "{count} session done", other: "{count} sessions done" },
    "crete.prevues": { one: "{count} session planned", other: "{count} sessions planned" },
    "crete.encore": "{faites}, {reste} to go",
    "crete.avec": "{quoi} with {coach}",
    "crete.complete": "{faites}, full week",
    "crete.allegee": "{quoi}, light week",
    "crete.allegeeComplete": "{faites}, full light week",
    "crete.aucune": "No session",
    "crete.rien": "Nothing planned",
    "crete.legende": "One peak per week. The more sessions, the higher it is. Snow marks a full week.",
  },
  de: {
    "crete.semaine": "Woche {n} von {total}",
    "crete.semaines": { one: "{count} Woche", other: "{count} Wochen" },
    "crete.numero": "Woche {n}",
    "crete.dates": "Woche {n}, {debut} bis {fin}",
    "crete.faites": { one: "{count} Einheit gemacht", other: "{count} Einheiten gemacht" },
    "crete.prevues": { one: "{count} geplante Einheit", other: "{count} geplante Einheiten" },
    "crete.encore": "{faites}, noch {reste}",
    "crete.avec": "{quoi} mit {coach}",
    "crete.complete": "{faites}, volle Woche",
    "crete.allegee": "{quoi}, leichte Woche",
    "crete.allegeeComplete": "{faites}, volle leichte Woche",
    "crete.aucune": "Keine Einheit",
    "crete.rien": "Nichts geplant",
    "crete.legende": "Ein Gipfel pro Woche. Je mehr Einheiten, desto höher. Schnee zeigt eine volle Woche.",
  },
});
