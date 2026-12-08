# M1 — Marketing comportemental et conversion : dossier

Branche `claude/amazing-ride-nc1rhe`, partie du SHA B2 `16f3880`. Rien n'est fusionné, publié, migré ou ouvert par flag.

| Livrable | Fichier |
|---|---|
| Baseline, carte de parcours, frictions | `M1_BASELINE.md`, `captures/avant/` |
| Benchmark sourcé, principes et hypothèses | `M1_BENCHMARK.md` |
| Variantes A/B/C, choix, alternatives écartées, parcours cibles | `M1_PARCOURS_VARIANTES.md`, `captures/variantes/` |
| Registre de microcopy et CTA | `M1_MICROCOPY.md` |
| Matrice acquisition → destinations, UTM | `M1_ACQUISITION.md` |
| Spécification exemple, découverte, intention, effacement | `M1_DECOUVERTE_INTENTION.md` |
| Dictionnaire d'événements, consentement, formules, plan expérimental | `M1_MESURE.md` |
| Preuves avant / après | `M1_PREUVES.md`, `captures/apres/` |
| Matrice MREC-01 à 18 | `M1_MREC.md` |
| Performance, SEO, sécurité, accessibilité | `M1_PERF_SEO_SECURITE.md` |
| Handoff B3, backlog, rollback | `M1_HANDOFF_B3.md` |

## Verdict : GO conditionnel

**GO** pour une recette B3 du candidat :

- aucun P0 ou P1 introduit (Bouclier SEO PASS) ;
- les contrôles techniques critiques sont automatisés et passent ;
- aucun compte, gain, flag ou migration n'est créé ;
- l'exemple ne stocke rien et ne crédite rien.

**Conditions** avant toute publication :

1. tests humains et sur appareil des MREC non validés (01, 02, 04, 08 à 11, 15), surtout la compréhension à 5 s ;
2. recette contre un vrai Supabase (retour après inscription, import, deux comptes) ;
3. accord du propriétaire sur les 4 nouveaux événements GA4 consentis et sur le backlog R-1 à R-9 ;
4. aucune conversion ni rétention n'est revendiquée. Ce sont des hypothèses à mesurer après trafic.

Reproduire :

```bash
node tools/build-public.mjs && node tools/v2/m1-journeys.mjs /tmp/m1 && node tools/v2/m1-variants.mjs /tmp/m1-variantes
```
