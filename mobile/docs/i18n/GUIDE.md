# Langues de l'app mobile (C2, V2.1) — conventions

Français = langue de référence. Anglais (en-GB) et allemand (de-DE). Aucune autre langue.

## Où sont les textes

- `src/i18n/messages/<domaine>.ts` : un fichier par domaine (`common`, `auth`, `home`, `session`, `progress`, `settings`,
  `adventure`, `community`, `live`), les trois langues côte à côte (`defineMessages({ fr, en, de })`). Le compilateur refuse
  une clé absente, en trop, ou un pluriel là où le français a une phrase.
- `src/i18n/sports.ts` : noms des 260 sports en anglais et en allemand, **indexés par l'identifiant du catalogue** (jamais
  traduit). Le français vient du catalogue Web (`src/core/web/sports-catalog.js`).
- `src/i18n/glossary.ts` : glossaire FR/EN/DE (sport, RPG, coaching, synchronisation, compte, droits) ; le test refuse les
  synonymes interdits.
- `src/i18n/localize.ts` : `Format` et `Sports` localisés. Le français reste **exactement** la sortie du site (copie Web
  inchangée) ; l'anglais et l'allemand ont leurs mots, séparateurs décimaux et dates. Les valeurs stockées (minutes, km, kg,
  dates ISO, ids) ne changent jamais.

## Écrire un texte

```ts
import { t, rich } from "../../i18n";
t("auth.forgot.title")                                 // phrase simple
t("auth.forgot.sent", { email })                        // {placeholders}
t("common.sessions", { count: n })                      // pluriel { one, other } choisi par la langue, {count} en chiffres locaux
<T>{rich("auth.forgot.body", { email: <T variant="bodyStrong">{email}</T> })}</T>  // nœuds React dans la phrase
```

Règles :

1. **Clés stables** `domaine.écran.rôle` (`session.form.save`, `settings.delete.confirmTitle`) : décrire le rôle, pas le
   texte. Ne jamais renommer une clé pour reformuler un texte.
2. **Valeur française = texte d'origine à l'octet près** (apostrophe ’, espaces insécables, « »). Les tests existants et
   l'app Android française ne changent pas. Seule exception : un texte qui nomme Android sur toutes les plateformes devient
   deux clés `…Android` / `…Ios` choisies par `Platform.OS`.
3. **Une phrase entière par clé**, avec placeholders. Jamais de concaténation de morceaux traduits : l'allemand change
   l'ordre des mots.
4. **Ne pas traduire** : identifiants de sport, de quête, de monde, de drapeau, valeurs envoyées au serveur, unités stockées,
   URL, `testID`, noms d'événements, clés de stockage. Les `accessibilityLabel` **sont** traduits.
5. **Pas de texte figé au chargement d'un module** : une constante `const LABELS = { a: "…" }` devient une fonction
   (`const labels = () => ({ a: t("…") })`) pour qu'un changement de langue s'applique.
6. **Textes métier du site** (`src/core/web/*`, copies vérifiées par empreinte) : interdits de modification. Quand un écran
   affiche une phrase produite par ces modules, la localiser à partir de l'identifiant structuré qu'ils renvoient ; sinon la
   laisser et la lister dans le rapport C2 (« texte métier Web non localisé »).
7. **Allemand** : tutoiement (« du »), phrases courtes ; boutons au plus ~22 caractères quand le français est court.
   **Anglais** : britannique (programme, metres), ton direct et amical. Pas de « ! » ajouté, pas de promesse ajoutée.
8. **Pas de fausse promesse** : une fonction absente sur une plateforme (pas iOS, HealthKit, achats iOS, Google sur iOS,
   publicités) n'est jamais annoncée comme disponible. Aucune valeur fabriquée (pas de pas estimés si la source manque).

## Langue de l'app

Langue du téléphone si TITAN la parle (préférence par app iOS et Android 13 comprise), sinon **anglais** ; choix manuel
dans Réglages › Langue (`titan.locale.v1`, appareil seulement). Une clé absente en anglais ou en allemand affiche le
**français** (jamais la clé) et est enregistrée (`missingKeys()`). Changer de langue recrée l'arbre de navigation en
gardant l'écran courant.

## Contrôles automatiques

- `npx tsc --noEmit` : clés et formes identiques dans les trois langues.
- `npx jest __tests__/i18nCatalog.test.ts __tests__/i18nRuntime.test.ts` : placeholders, pluriels, textes vides, français
  oublié dans EN/DE, typographie française, glossaire, clés utilisées absentes, clés inutilisées, liste des textes allemands
  longs (`docs/i18n/de-long-texts.json`), formats locaux, repli explicite.
- `npm run i18n:report` : couverture par domaine et export CSV de relecture (`docs/i18n/review-*.csv`).

## Statut de relecture

Toutes les traductions EN/DE sont **générées** (Claude Code, C2) et **non relues par un humain**. La relecture humaine se
note dans `src/i18n/review.json` (clé → `{ en?: "relu", de?: "relu" }`), vide à la livraison.
