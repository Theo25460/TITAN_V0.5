# Registre des assets V1.3

Le JSON couvre 839 fichiers physiques, 17 familles en code, 346 glyphes, 260 entrées sport du catalogue hors ligne et 406 sources d’écran. Générer avec `node tools/v13-asset-registry.mjs` et vérifier avec `node tools/v13-asset-registry.mjs --check`.

Chaque fichier indique sa provenance, version SHA, poids, dimensions et ratio. Les références littérales et les usages par catalogue sont distingués. Le registre précise cadrage, décision, statut visuel et mesures restantes. Les captures Play Store sont incluses. Les captures de recette restent dans les preuves.

## Familles et coûts

| Famille | Fichiers | Octets dépôt | Octets candidats à la distribution |
|---|---:|---:|---:|
| avatars | 38 | 44963566 | 1771536 |
| brand | 340 | 8836529 | 8836529 |
| guardians | 12 | 574642 | 574642 |
| insignes | 275 | 5769679 | 5769679 |
| legacy-encounters | 80 | 89968606 | 5771850 |
| notifications | 1 | 1382 | 1382 |
| public-auth-hero | 19 | 817140 | 817140 |
| ranks | 28 | 859472 | 859472 |
| store-listing | 9 | 5037497 | 0 |
| subscription | 6 | 214604 | 214604 |
| typography | 12 | 604239 | 604239 |
| world-map-decoration | 1 | 28400 | 28400 |
| worlds | 18 | 2480758 | 2480758 |

Le builder public écarte les originaux avatar, mob et boss lorsqu’un WebP existe. Les valeurs de distribution indiquent le coût brut des fichiers candidats. Le poids du bundle natif et le trafic du premier écran requièrent leurs propres mesures.

## Usages construits en code

| Famille | Surfaces | Source |
|---|---|---|
| public-brand | public, auth, menu, legal | `index.html` |
| icons-web | menu, tutorial, notifications, badges, sports, statistics, routines, records, social, shop, gpx, empty, dialogues, subscription, legal | `js/app/icons.js` |
| icons-native | menu, tutorial, notifications, badges, sports, statistics, routines, records, social, shop, gpx, empty, dialogues, subscription | `mobile/src/core/icons.generated.ts` |
| sport-families | sports | `js/core/sports.js` |
| onboarding | tutorial, auth | `js/app/onboarding.js` |
| shell | menu, notifications | `js/app/shell.js` |
| crest-web | ranks, badges | `js/app/crest.js` |
| crest-native | ranks, badges | `mobile/src/components/Crest.tsx` |
| profile | badges, avatars | `js/app/profil.js` |
| world-web | worlds, beacons, guardians | `js/app/aventure.js` |
| journey-web | worlds, fog, beacons | `js/app/journey.js` |
| notification-channels | notifications | `mobile/src/lib/notificationChannels.ts` |
| avatar-native | avatars | `mobile/src/components/Avatar.tsx` |
| brand-native | brand, auth, menu | `mobile/src/components/Brand.tsx` |
| atelier | shop, subscription | `js/app/atelier.js` |
| gps-native | gpx | `mobile/src/screens/session/GpsRecordScreen.tsx` |
| stats-records | statistics, records | `js/app/records.js` |

## Comparaison Web / Android

| Android | Web | Octets identiques |
|---|---|---|
| `mobile/assets/rpg/archipelago-small.webp` | `assets/renaissance/archipelago-small.webp` | oui |
| `mobile/assets/rpg/artisan-s.webp` | `assets/renaissance/artisan-s.webp` | oui |
| `mobile/assets/rpg/aurora-small.webp` | `assets/renaissance/aurora-small.webp` | oui |
| `mobile/assets/rpg/forge-small.webp` | `assets/renaissance/forge-small.webp` | oui |
| `mobile/assets/rpg/guardian-aube-s.webp` | `assets/renaissance/guardian-aube-s.webp` | oui |
| `mobile/assets/rpg/guardian-aurores-s.webp` | `assets/renaissance/guardian-aurores-s.webp` | oui |
| `mobile/assets/rpg/guardian-forge-s.webp` | `assets/renaissance/guardian-forge-s.webp` | oui |
| `mobile/assets/rpg/guardian-marees-s.webp` | `assets/renaissance/guardian-marees-s.webp` | oui |
| `mobile/assets/rpg/hero-small.webp` | `image/editorial/hero-small.webp` | oui |
| `mobile/assets/rpg/keeper-s.webp` | `assets/renaissance/keeper-s.webp` | oui |
| `mobile/assets/rpg/navigator-s.webp` | `assets/renaissance/navigator-s.webp` | oui |
| `mobile/assets/rpg/ranger-s.webp` | `assets/renaissance/ranger-s.webp` | oui |
| `mobile/assets/rpg/scout-s.webp` | `assets/renaissance/scout-s.webp` | oui |
| `mobile/assets/rpg/sentinel-s.webp` | `assets/renaissance/sentinel-s.webp` | oui |
| `mobile/assets/rpg/valley-small.webp` | `assets/renaissance/valley-small.webp` | oui |

## Inventaire physique

La décision `retain` conserve le fichier. `fix` signale une vérification ou correction de son usage avant retrait. Les licences et propriétaires visuels sont à confirmer lorsque le dépôt ne les établit pas.

| Fichier | Famille | Octets | Dimensions | Décision |
|---|---|---:|---|---|
| `assets/ascension/contours.svg` | world-map-decoration | 28400 | 800×600 | retain |
| `assets/atlas/carte/archive-chaume.webp` | brand | 7678 | 250×250 | retain |
| `assets/atlas/carte/archive-r.webp` | brand | 7132 | 250×250 | retain |
| `assets/atlas/carte/archive-verre.webp` | brand | 8294 | 250×250 | retain |
| `assets/atlas/carte/archive.webp` | brand | 33278 | 540×540 | retain |
| `assets/atlas/carte/atelier-r.webp` | brand | 8128 | 250×250 | retain |
| `assets/atlas/carte/atelier.webp` | brand | 27080 | 540×540 | retain |
| `assets/atlas/carte/belvedere-r.webp` | brand | 8042 | 250×250 | retain |
| `assets/atlas/carte/belvedere.webp` | brand | 30768 | 475×540 | retain |
| `assets/atlas/carte/cascade.webp` | brand | 25932 | 540×540 | retain |
| `assets/atlas/carte/cercle-r.webp` | brand | 10126 | 250×250 | retain |
| `assets/atlas/carte/cercle.webp` | brand | 34316 | 540×540 | retain |
| `assets/atlas/carte/clairiere-r.webp` | brand | 6666 | 250×250 | retain |
| `assets/atlas/carte/clairiere.webp` | brand | 27784 | 540×540 | retain |
| `assets/atlas/carte/corniche.webp` | brand | 20692 | 540×540 | retain |
| `assets/atlas/carte/escalier.webp` | brand | 30772 | 540×540 | retain |
| `assets/atlas/carte/gorge.webp` | brand | 36130 | 540×526 | retain |
| `assets/atlas/carte/gue.webp` | brand | 27298 | 540×540 | retain |
| `assets/atlas/carte/guet-r.webp` | brand | 6412 | 250×250 | retain |
| `assets/atlas/carte/guet.webp` | brand | 25282 | 540×540 | retain |
| `assets/atlas/carte/halte-r.webp` | brand | 7616 | 250×250 | retain |
| `assets/atlas/carte/halte.webp` | brand | 30152 | 540×540 | retain |
| `assets/atlas/carte/hameau-r.webp` | brand | 15174 | 330×330 | retain |
| `assets/atlas/carte/hameau.webp` | brand | 50056 | 660×660 | retain |
| `assets/atlas/carte/ilot-r.webp` | brand | 4276 | 250×250 | retain |
| `assets/atlas/carte/ilot.webp` | brand | 18444 | 540×540 | retain |
| `assets/atlas/carte/montee-r.webp` | brand | 8144 | 250×250 | retain |
| `assets/atlas/carte/montee.webp` | brand | 27632 | 540×540 | retain |
| `assets/atlas/carte/nuit.webp` | brand | 107844 | 2560×1707 | retain |
| `assets/atlas/carte/passerelle.webp` | brand | 23726 | 540×540 | retain |
| `assets/atlas/carte/pont-bois.webp` | brand | 15626 | 340×340 | retain |
| `assets/atlas/carte/pont-cordes.webp` | brand | 15786 | 340×340 | retain |
| `assets/atlas/carte/pont-r.webp` | brand | 15126 | 340×340 | retain |
| `assets/atlas/carte/pont.webp` | brand | 33962 | 540×540 | retain |
| `assets/atlas/carte/ponton-r.webp` | brand | 7736 | 250×250 | retain |
| `assets/atlas/carte/ponton.webp` | brand | 26986 | 540×540 | retain |
| `assets/atlas/carte/porte-r.webp` | brand | 10468 | 238×340 | retain |
| `assets/atlas/carte/porte.webp` | brand | 22520 | 338×540 | retain |
| `assets/atlas/carte/pre-r.webp` | brand | 10790 | 250×250 | retain |
| `assets/atlas/carte/pre.webp` | brand | 35548 | 540×540 | retain |
| `assets/atlas/carte/refuge-ardoises.webp` | brand | 7608 | 250×250 | retain |
| `assets/atlas/carte/refuge-mousse.webp` | brand | 7490 | 250×250 | retain |
| `assets/atlas/carte/refuge-r.webp` | brand | 7532 | 250×250 | retain |
| `assets/atlas/carte/refuge.webp` | brand | 23122 | 540×540 | retain |
| `assets/atlas/carte/vigie-r.webp` | brand | 10472 | 250×250 | retain |
| `assets/atlas/carte/vigie.webp` | brand | 34930 | 540×540 | retain |
| `assets/atlas/epreuves/cerf-regard.webp` | brand | 42322 | 780×1688 | retain |
| `assets/atlas/epreuves/cerf.webp` | brand | 41546 | 780×1688 | retain |
| `assets/atlas/epreuves/pierres-regard.webp` | brand | 41582 | 780×1688 | retain |
| `assets/atlas/epreuves/pierres.webp` | brand | 41818 | 780×1688 | retain |
| `assets/atlas/epreuves/renard-regard.webp` | brand | 39558 | 780×1688 | retain |
| `assets/atlas/epreuves/renard.webp` | brand | 40610 | 780×1688 | retain |
| `assets/atlas/epreuves/veilleur-regard.webp` | brand | 47976 | 780×1688 | retain |
| `assets/atlas/epreuves/veilleur.webp` | brand | 38070 | 780×1688 | retain |
| `assets/atlas/monde/aube.webp` | brand | 14876 | 640×486 | retain |
| `assets/atlas/monde/aurores.webp` | brand | 15366 | 640×486 | retain |
| `assets/atlas/monde/cime.webp` | brand | 15792 | 640×486 | retain |
| `assets/atlas/monde/marees.webp` | brand | 10654 | 640×486 | retain |
| `assets/atlas/monde/obsidienne.webp` | brand | 10764 | 640×486 | retain |
| `assets/atlas/objets/bocal.webp` | brand | 10952 | 320×320 | retain |
| `assets/atlas/objets/boussole.webp` | brand | 7472 | 320×320 | retain |
| `assets/atlas/objets/broche.webp` | brand | 6230 | 320×320 | retain |
| `assets/atlas/objets/cle.webp` | brand | 8422 | 320×320 | retain |
| `assets/atlas/objets/cloche.webp` | brand | 6836 | 320×320 | retain |
| `assets/atlas/objets/corde.webp` | brand | 8416 | 320×320 | retain |
| `assets/atlas/objets/engrenage.webp` | brand | 10130 | 320×320 | retain |
| `assets/atlas/objets/gourde.webp` | brand | 5876 | 320×320 | retain |
| `assets/atlas/objets/graine.webp` | brand | 7044 | 320×320 | retain |
| `assets/atlas/objets/lanterne.webp` | brand | 5156 | 320×320 | retain |
| `assets/atlas/objets/lettres.webp` | brand | 4252 | 320×320 | retain |
| `assets/atlas/objets/longuevue.webp` | brand | 4248 | 320×320 | retain |
| `assets/atlas/objets/page.webp` | brand | 5872 | 320×320 | retain |
| `assets/atlas/objets/pierre.webp` | brand | 3694 | 320×320 | retain |
| `assets/atlas/objets/renard.webp` | brand | 12246 | 320×320 | retain |
| `assets/atlas/ouvrages/four-0.webp` | brand | 51426 | 1080×720 | retain |
| `assets/atlas/ouvrages/four-1.webp` | brand | 51166 | 1080×720 | retain |
| `assets/atlas/ouvrages/four-2.webp` | brand | 51970 | 1080×720 | retain |
| `assets/atlas/ouvrages/four-3-bois.webp` | brand | 51638 | 1080×720 | retain |
| `assets/atlas/ouvrages/four-3-fanions.webp` | brand | 51828 | 1080×720 | retain |
| `assets/atlas/ouvrages/four-3-lanternes.webp` | brand | 51712 | 1080×720 | retain |
| `assets/atlas/ouvrages/four-3.webp` | brand | 51576 | 1080×720 | retain |
| `assets/atlas/ouvrages/passerelle-0.webp` | brand | 51630 | 1080×720 | retain |
| `assets/atlas/ouvrages/passerelle-1.webp` | brand | 51292 | 1080×720 | retain |
| `assets/atlas/ouvrages/passerelle-2.webp` | brand | 51644 | 1080×720 | retain |
| `assets/atlas/ouvrages/passerelle-3-bois.webp` | brand | 51878 | 1080×720 | retain |
| `assets/atlas/ouvrages/passerelle-3-fanions.webp` | brand | 51952 | 1080×720 | retain |
| `assets/atlas/ouvrages/passerelle-3-lanternes.webp` | brand | 51804 | 1080×720 | retain |
| `assets/atlas/ouvrages/passerelle-3.webp` | brand | 51628 | 1080×720 | retain |
| `assets/atlas/ouvrages/salle-0.webp` | brand | 51800 | 1080×720 | retain |
| `assets/atlas/ouvrages/salle-1.webp` | brand | 51248 | 1080×720 | retain |
| `assets/atlas/ouvrages/salle-2.webp` | brand | 51092 | 1080×720 | retain |
| `assets/atlas/ouvrages/salle-3-bois.webp` | brand | 51370 | 1080×720 | retain |
| `assets/atlas/ouvrages/salle-3-fanions.webp` | brand | 51584 | 1080×720 | retain |
| `assets/atlas/ouvrages/salle-3-lanternes.webp` | brand | 51260 | 1080×720 | retain |
| `assets/atlas/ouvrages/salle-3.webp` | brand | 51268 | 1080×720 | retain |
| `assets/atlas/ouvrages/versants.webp` | brand | 40532 | 1080×720 | retain |
| `assets/atlas/perso/aucune-cape.webp` | brand | 3964 | 600×800 | retain |
| `assets/atlas/perso/aucune-fond.webp` | brand | 34330 | 600×800 | retain |
| `assets/atlas/perso/aucune-ombre.webp` | brand | 17426 | 600×800 | retain |
| `assets/atlas/perso/baton-cape.webp` | brand | 4208 | 600×800 | retain |
| `assets/atlas/perso/baton-fond.webp` | brand | 34300 | 600×800 | retain |
| `assets/atlas/perso/baton-ombre.webp` | brand | 16982 | 600×800 | retain |
| `assets/atlas/perso/bequilles-cape.webp` | brand | 4776 | 600×800 | retain |
| `assets/atlas/perso/bequilles-fond.webp` | brand | 31980 | 600×800 | retain |
| `assets/atlas/perso/bequilles-ombre.webp` | brand | 19080 | 600×800 | retain |
| `assets/atlas/perso/fauteuil-cape.webp` | brand | 3050 | 600×800 | retain |
| `assets/atlas/perso/fauteuil-fond.webp` | brand | 41594 | 600×800 | retain |
| `assets/atlas/perso/fauteuil-ombre.webp` | brand | 10602 | 600×800 | retain |
| `assets/atlas/perso/lame-cape.webp` | brand | 3168 | 600×800 | retain |
| `assets/atlas/perso/lame-fond.webp` | brand | 38680 | 600×800 | retain |
| `assets/atlas/perso/lame-ombre.webp` | brand | 13212 | 600×800 | retain |
| `assets/atlas/perso/renard.webp` | brand | 14942 | 600×800 | retain |
| `assets/atlas/pion/aucune-cape.webp` | brand | 1920 | 240×340 | retain |
| `assets/atlas/pion/aucune-fond.webp` | brand | 4812 | 240×340 | retain |
| `assets/atlas/pion/aucune-ombre.webp` | brand | 7652 | 240×340 | retain |
| `assets/atlas/pion/baton-cape.webp` | brand | 1980 | 240×340 | retain |
| `assets/atlas/pion/baton-fond.webp` | brand | 5544 | 240×340 | retain |
| `assets/atlas/pion/baton-ombre.webp` | brand | 7764 | 240×340 | retain |
| `assets/atlas/pion/bequilles-cape.webp` | brand | 2282 | 240×340 | retain |
| `assets/atlas/pion/bequilles-fond.webp` | brand | 6278 | 240×340 | retain |
| `assets/atlas/pion/bequilles-ombre.webp` | brand | 8354 | 240×340 | retain |
| `assets/atlas/pion/fauteuil-cape.webp` | brand | 1434 | 240×340 | retain |
| `assets/atlas/pion/fauteuil-fond.webp` | brand | 10720 | 240×340 | retain |
| `assets/atlas/pion/fauteuil-ombre.webp` | brand | 5440 | 240×340 | retain |
| `assets/atlas/pion/lame-cape.webp` | brand | 1596 | 240×340 | retain |
| `assets/atlas/pion/lame-fond.webp` | brand | 5612 | 240×340 | retain |
| `assets/atlas/pion/lame-ombre.webp` | brand | 6092 | 240×340 | retain |
| `assets/atlas/scenes/atelier.webp` | brand | 56820 | 780×1688 | retain |
| `assets/atlas/scenes/belvedere.webp` | brand | 52880 | 780×1688 | retain |
| `assets/atlas/scenes/bivouac.webp` | brand | 30326 | 780×1688 | retain |
| `assets/atlas/scenes/cercle.webp` | brand | 45396 | 780×1688 | retain |
| `assets/atlas/scenes/clairiere.webp` | brand | 43642 | 780×1688 | retain |
| `assets/atlas/scenes/debut.webp` | brand | 65456 | 780×1688 | retain |
| `assets/atlas/scenes/halte.webp` | brand | 53908 | 780×1688 | retain |
| `assets/atlas/scenes/ouvert.webp` | brand | 44576 | 780×1688 | retain |
| `assets/atlas/scenes/pont.webp` | brand | 74994 | 780×1688 | retain |
| `assets/atlas/scenes/porte.webp` | brand | 45840 | 780×1688 | retain |
| `assets/atlas/scenes/refuge.webp` | brand | 56566 | 780×1688 | retain |
| `assets/insignes/aube-1-256.webp` | insignes | 14706 | 256×256 | retain |
| `assets/insignes/aube-1-512.webp` | insignes | 36434 | 512×512 | retain |
| `assets/insignes/aube-2-256.webp` | insignes | 15112 | 256×256 | retain |
| `assets/insignes/aube-2-512.webp` | insignes | 37174 | 512×512 | retain |
| `assets/insignes/aube-3-256.webp` | insignes | 15202 | 256×256 | retain |
| `assets/insignes/aube-3-512.webp` | insignes | 37440 | 512×512 | retain |
| `assets/insignes/aube-4-256.webp` | insignes | 14580 | 256×256 | retain |
| `assets/insignes/aube-4-512.webp` | insignes | 34930 | 512×512 | retain |
| `assets/insignes/aube-5-256.webp` | insignes | 14962 | 256×256 | retain |
| `assets/insignes/aube-5-512.webp` | insignes | 36336 | 512×512 | retain |
| `assets/insignes/aube-6-256.webp` | insignes | 14658 | 256×256 | retain |
| `assets/insignes/aube-6-512.webp` | insignes | 35360 | 512×512 | retain |
| `assets/insignes/aube-7-256.webp` | insignes | 14736 | 256×256 | retain |
| `assets/insignes/aube-7-512.webp` | insignes | 35828 | 512×512 | retain |
| `assets/insignes/aube-8-256.webp` | insignes | 14766 | 256×256 | retain |
| `assets/insignes/aube-8-512.webp` | insignes | 35384 | 512×512 | retain |
| `assets/insignes/aube-9-256.webp` | insignes | 16072 | 256×256 | retain |
| `assets/insignes/aube-9-512.webp` | insignes | 40170 | 512×512 | retain |
| `assets/insignes/aurores-1-256.webp` | insignes | 11754 | 256×256 | retain |
| `assets/insignes/aurores-1-512.webp` | insignes | 27582 | 512×512 | retain |
| `assets/insignes/aurores-2-256.webp` | insignes | 12298 | 256×256 | retain |
| `assets/insignes/aurores-2-512.webp` | insignes | 29364 | 512×512 | retain |
| `assets/insignes/aurores-3-256.webp` | insignes | 12506 | 256×256 | retain |
| `assets/insignes/aurores-3-512.webp` | insignes | 30638 | 512×512 | retain |
| `assets/insignes/aurores-4-256.webp` | insignes | 12348 | 256×256 | retain |
| `assets/insignes/aurores-4-512.webp` | insignes | 29144 | 512×512 | retain |
| `assets/insignes/aurores-5-256.webp` | insignes | 12182 | 256×256 | retain |
| `assets/insignes/aurores-5-512.webp` | insignes | 28862 | 512×512 | retain |
| `assets/insignes/aurores-6-256.webp` | insignes | 13158 | 256×256 | retain |
| `assets/insignes/aurores-6-512.webp` | insignes | 32344 | 512×512 | retain |
| `assets/insignes/aurores-7-256.webp` | insignes | 12814 | 256×256 | retain |
| `assets/insignes/aurores-7-512.webp` | insignes | 30906 | 512×512 | retain |
| `assets/insignes/aurores-8-256.webp` | insignes | 12040 | 256×256 | retain |
| `assets/insignes/aurores-8-512.webp` | insignes | 28924 | 512×512 | retain |
| `assets/insignes/aurores-9-256.webp` | insignes | 13628 | 256×256 | retain |
| `assets/insignes/aurores-9-512.webp` | insignes | 32802 | 512×512 | retain |
| `assets/insignes/denivele-1000-256.webp` | insignes | 9044 | 256×256 | retain |
| `assets/insignes/denivele-1000-512.webp` | insignes | 20734 | 512×512 | retain |
| `assets/insignes/denivele-3000-256.webp` | insignes | 10006 | 256×256 | retain |
| `assets/insignes/denivele-3000-512.webp` | insignes | 23206 | 512×512 | retain |
| `assets/insignes/denivele-5000-256.webp` | insignes | 11628 | 256×256 | retain |
| `assets/insignes/denivele-5000-512.webp` | insignes | 27350 | 512×512 | retain |
| `assets/insignes/denivele-8848-256.webp` | insignes | 12816 | 256×256 | retain |
| `assets/insignes/denivele-8848-512.webp` | insignes | 30086 | 512×512 | retain |
| `assets/insignes/distance-100-256.webp` | insignes | 6884 | 256×256 | retain |
| `assets/insignes/distance-100-512.webp` | insignes | 16614 | 512×512 | retain |
| `assets/insignes/distance-200-256.webp` | insignes | 7224 | 256×256 | retain |
| `assets/insignes/distance-200-512.webp` | insignes | 17116 | 512×512 | retain |
| `assets/insignes/distance-300-256.webp` | insignes | 7378 | 256×256 | retain |
| `assets/insignes/distance-300-512.webp` | insignes | 17544 | 512×512 | retain |
| `assets/insignes/distance-50-256.webp` | insignes | 6986 | 256×256 | retain |
| `assets/insignes/distance-50-512.webp` | insignes | 16946 | 512×512 | retain |
| `assets/insignes/distance-500-256.webp` | insignes | 7342 | 256×256 | retain |
| `assets/insignes/distance-500-512.webp` | insignes | 17374 | 512×512 | retain |
| `assets/insignes/duree-12-256.webp` | insignes | 12160 | 256×256 | retain |
| `assets/insignes/duree-12-512.webp` | insignes | 28234 | 512×512 | retain |
| `assets/insignes/duree-24-256.webp` | insignes | 13488 | 256×256 | retain |
| `assets/insignes/duree-24-512.webp` | insignes | 31666 | 512×512 | retain |
| `assets/insignes/duree-4-256.webp` | insignes | 10260 | 256×256 | retain |
| `assets/insignes/duree-4-512.webp` | insignes | 24972 | 512×512 | retain |
| `assets/insignes/duree-8-256.webp` | insignes | 10872 | 256×256 | retain |
| `assets/insignes/duree-8-512.webp` | insignes | 25962 | 512×512 | retain |
| `assets/insignes/expedition-256.webp` | insignes | 13214 | 256×256 | retain |
| `assets/insignes/expedition-512.webp` | insignes | 31082 | 512×512 | retain |
| `assets/insignes/forge-1-256.webp` | insignes | 12678 | 256×256 | retain |
| `assets/insignes/forge-1-512.webp` | insignes | 28444 | 512×512 | retain |
| `assets/insignes/forge-2-256.webp` | insignes | 12728 | 256×256 | retain |
| `assets/insignes/forge-2-512.webp` | insignes | 28582 | 512×512 | retain |
| `assets/insignes/forge-3-256.webp` | insignes | 12544 | 256×256 | retain |
| `assets/insignes/forge-3-512.webp` | insignes | 28670 | 512×512 | retain |
| `assets/insignes/forge-4-256.webp` | insignes | 12882 | 256×256 | retain |
| `assets/insignes/forge-4-512.webp` | insignes | 29664 | 512×512 | retain |
| `assets/insignes/forge-5-256.webp` | insignes | 12996 | 256×256 | retain |
| `assets/insignes/forge-5-512.webp` | insignes | 29616 | 512×512 | retain |
| `assets/insignes/forge-6-256.webp` | insignes | 12994 | 256×256 | retain |
| `assets/insignes/forge-6-512.webp` | insignes | 29476 | 512×512 | retain |
| `assets/insignes/forge-7-256.webp` | insignes | 12596 | 256×256 | retain |
| `assets/insignes/forge-7-512.webp` | insignes | 28226 | 512×512 | retain |
| `assets/insignes/forge-8-256.webp` | insignes | 12756 | 256×256 | retain |
| `assets/insignes/forge-8-512.webp` | insignes | 28620 | 512×512 | retain |
| `assets/insignes/forge-9-256.webp` | insignes | 13106 | 256×256 | retain |
| `assets/insignes/forge-9-512.webp` | insignes | 30212 | 512×512 | retain |
| `assets/insignes/grade-champion-256.webp` | insignes | 14294 | 256×256 | retain |
| `assets/insignes/grade-champion-512.webp` | insignes | 31456 | 512×512 | retain |
| `assets/insignes/grade-eclaireur-256.webp` | insignes | 14456 | 256×256 | retain |
| `assets/insignes/grade-eclaireur-512.webp` | insignes | 41034 | 512×512 | retain |
| `assets/insignes/grade-explorateur-256.webp` | insignes | 13462 | 256×256 | retain |
| `assets/insignes/grade-explorateur-512.webp` | insignes | 35964 | 512×512 | retain |
| `assets/insignes/grade-gardien-256.webp` | insignes | 16468 | 256×256 | retain |
| `assets/insignes/grade-gardien-512.webp` | insignes | 38238 | 512×512 | retain |
| `assets/insignes/grade-legende-256.webp` | insignes | 17322 | 256×256 | retain |
| `assets/insignes/grade-legende-512.webp` | insignes | 45018 | 512×512 | retain |
| `assets/insignes/grade-sentinelle-256.webp` | insignes | 11700 | 256×256 | retain |
| `assets/insignes/grade-sentinelle-512.webp` | insignes | 30974 | 512×512 | retain |
| `assets/insignes/grade-titan-256.webp` | insignes | 17202 | 256×256 | retain |
| `assets/insignes/grade-titan-512.webp` | insignes | 41138 | 512×512 | retain |
| `assets/insignes/heures-10-256.webp` | insignes | 9324 | 256×256 | retain |
| `assets/insignes/heures-10-512.webp` | insignes | 20700 | 512×512 | retain |
| `assets/insignes/heures-100-256.webp` | insignes | 10170 | 256×256 | retain |
| `assets/insignes/heures-100-512.webp` | insignes | 22372 | 512×512 | retain |
| `assets/insignes/heures-1000-256.webp` | insignes | 10308 | 256×256 | retain |
| `assets/insignes/heures-1000-512.webp` | insignes | 22952 | 512×512 | retain |
| `assets/insignes/heures-25-256.webp` | insignes | 9550 | 256×256 | retain |
| `assets/insignes/heures-25-512.webp` | insignes | 21048 | 512×512 | retain |
| `assets/insignes/heures-250-256.webp` | insignes | 10238 | 256×256 | retain |
| `assets/insignes/heures-250-512.webp` | insignes | 22704 | 512×512 | retain |
| `assets/insignes/heures-50-256.webp` | insignes | 9406 | 256×256 | retain |
| `assets/insignes/heures-50-512.webp` | insignes | 20934 | 512×512 | retain |
| `assets/insignes/heures-500-256.webp` | insignes | 10454 | 256×256 | retain |
| `assets/insignes/heures-500-512.webp` | insignes | 23014 | 512×512 | retain |
| `assets/insignes/marees-1-256.webp` | insignes | 15324 | 256×256 | retain |
| `assets/insignes/marees-1-512.webp` | insignes | 36482 | 512×512 | retain |
| `assets/insignes/marees-2-256.webp` | insignes | 16150 | 256×256 | retain |
| `assets/insignes/marees-2-512.webp` | insignes | 40036 | 512×512 | retain |
| `assets/insignes/marees-3-256.webp` | insignes | 16090 | 256×256 | retain |
| `assets/insignes/marees-3-512.webp` | insignes | 40334 | 512×512 | retain |
| `assets/insignes/marees-4-256.webp` | insignes | 15192 | 256×256 | retain |
| `assets/insignes/marees-4-512.webp` | insignes | 36682 | 512×512 | retain |
| `assets/insignes/marees-5-256.webp` | insignes | 16054 | 256×256 | retain |
| `assets/insignes/marees-5-512.webp` | insignes | 38848 | 512×512 | retain |
| `assets/insignes/marees-6-256.webp` | insignes | 16268 | 256×256 | retain |
| `assets/insignes/marees-6-512.webp` | insignes | 40152 | 512×512 | retain |
| `assets/insignes/marees-7-256.webp` | insignes | 16014 | 256×256 | retain |
| `assets/insignes/marees-7-512.webp` | insignes | 38774 | 512×512 | retain |
| `assets/insignes/marees-8-256.webp` | insignes | 16138 | 256×256 | retain |
| `assets/insignes/marees-8-512.webp` | insignes | 39598 | 512×512 | retain |
| `assets/insignes/marees-9-256.webp` | insignes | 16650 | 256×256 | retain |
| `assets/insignes/marees-9-512.webp` | insignes | 41168 | 512×512 | retain |
| `assets/insignes/mois-256.webp` | insignes | 13540 | 256×256 | retain |
| `assets/insignes/mois-512.webp` | insignes | 30472 | 512×512 | retain |
| `assets/insignes/plats.svg` | insignes | 123441 | 24×24 | retain |
| `assets/insignes/record-256.webp` | insignes | 14642 | 256×256 | retain |
| `assets/insignes/record-512.webp` | insignes | 33430 | 512×512 | retain |
| `assets/insignes/seances-1-256.webp` | insignes | 7966 | 256×256 | retain |
| `assets/insignes/seances-1-512.webp` | insignes | 18906 | 512×512 | retain |
| `assets/insignes/seances-10-256.webp` | insignes | 8436 | 256×256 | retain |
| `assets/insignes/seances-10-512.webp` | insignes | 20248 | 512×512 | retain |
| `assets/insignes/seances-100-256.webp` | insignes | 8430 | 256×256 | retain |
| `assets/insignes/seances-100-512.webp` | insignes | 20002 | 512×512 | retain |
| `assets/insignes/seances-1000-256.webp` | insignes | 7658 | 256×256 | retain |
| `assets/insignes/seances-1000-512.webp` | insignes | 18282 | 512×512 | retain |
| `assets/insignes/seances-200-256.webp` | insignes | 8530 | 256×256 | retain |
| `assets/insignes/seances-200-512.webp` | insignes | 20328 | 512×512 | retain |
| `assets/insignes/seances-25-256.webp` | insignes | 8566 | 256×256 | retain |
| `assets/insignes/seances-25-512.webp` | insignes | 20444 | 512×512 | retain |
| `assets/insignes/seances-365-256.webp` | insignes | 8020 | 256×256 | retain |
| `assets/insignes/seances-365-512.webp` | insignes | 19024 | 512×512 | retain |
| `assets/insignes/seances-50-256.webp` | insignes | 8720 | 256×256 | retain |
| `assets/insignes/seances-50-512.webp` | insignes | 20780 | 512×512 | retain |
| `assets/insignes/seances-500-256.webp` | insignes | 7886 | 256×256 | retain |
| `assets/insignes/seances-500-512.webp` | insignes | 19162 | 512×512 | retain |
| `assets/insignes/semaine-256.webp` | insignes | 14218 | 256×256 | retain |
| `assets/insignes/semaine-512.webp` | insignes | 32814 | 512×512 | retain |
| `assets/insignes/tenue-256.webp` | insignes | 14484 | 256×256 | retain |
| `assets/insignes/tenue-512.webp` | insignes | 32812 | 512×512 | retain |
| `assets/modeles/carnet-entrainement-titan.csv` | brand | 355 | sans dimension raster | retain |
| `assets/objects/coffre-tactique-256.webp` | brand | 12952 | 256×256 | fix |
| `assets/objects/coffre-tactique-512.webp` | brand | 34678 | 512×512 | fix |
| `assets/objects/coffre-tactique-96.webp` | brand | 3630 | 96×96 | fix |
| `assets/objects/relique-maitrise-256.webp` | brand | 26090 | 256×256 | fix |
| `assets/objects/relique-maitrise-512.webp` | brand | 74324 | 512×512 | fix |
| `assets/objects/relique-maitrise-96.webp` | brand | 6306 | 96×96 | fix |
| `assets/objects/sceau-exploration-256.webp` | brand | 21422 | 256×256 | fix |
| `assets/objects/sceau-exploration-512.webp` | brand | 65432 | 512×512 | fix |
| `assets/objects/sceau-exploration-96.webp` | brand | 4704 | 96×96 | fix |
| `assets/ranks/champion-256.webp` | ranks | 20294 | 256×256 | retain |
| `assets/ranks/champion-512.webp` | ranks | 55180 | 512×512 | retain |
| `assets/ranks/eclaireur-256.webp` | ranks | 10486 | 256×256 | retain |
| `assets/ranks/eclaireur-512.webp` | ranks | 28222 | 512×512 | retain |
| `assets/ranks/explorateur-256.webp` | ranks | 14284 | 256×256 | retain |
| `assets/ranks/explorateur-512.webp` | ranks | 39548 | 512×512 | retain |
| `assets/ranks/gardien-256.webp` | ranks | 18104 | 256×256 | retain |
| `assets/ranks/gardien-512.webp` | ranks | 46824 | 512×512 | retain |
| `assets/ranks/legende-256.webp` | ranks | 19672 | 256×256 | retain |
| `assets/ranks/legende-512.webp` | ranks | 52452 | 512×512 | retain |
| `assets/ranks/sentinelle-256.webp` | ranks | 14850 | 256×256 | retain |
| `assets/ranks/sentinelle-512.webp` | ranks | 39608 | 512×512 | retain |
| `assets/ranks/titan-256.webp` | ranks | 19226 | 256×256 | retain |
| `assets/ranks/titan-512.webp` | ranks | 50986 | 512×512 | retain |
| `assets/renaissance/archipelago-small.webp` | worlds | 112454 | 800×450 | retain |
| `assets/renaissance/archipelago-xs.webp` | worlds | 44338 | 480×270 | retain |
| `assets/renaissance/archipelago.webp` | worlds | 386128 | 1600×900 | retain |
| `assets/renaissance/artisan-s.webp` | avatars | 10612 | 192×192 | retain |
| `assets/renaissance/artisan.webp` | avatars | 73826 | 640×640 | retain |
| `assets/renaissance/aurora-small.webp` | worlds | 92238 | 800×450 | retain |
| `assets/renaissance/aurora-xs.webp` | worlds | 39816 | 480×270 | retain |
| `assets/renaissance/aurora.webp` | worlds | 301100 | 1600×900 | retain |
| `assets/renaissance/forge-small.webp` | worlds | 106664 | 800×450 | retain |
| `assets/renaissance/forge-xs.webp` | worlds | 44022 | 480×270 | retain |
| `assets/renaissance/forge.webp` | worlds | 357338 | 1600×900 | retain |
| `assets/renaissance/guardian-aube-s.webp` | guardians | 18940 | 256×256 | retain |
| `assets/renaissance/guardian-aube.webp` | guardians | 113714 | 640×640 | retain |
| `assets/renaissance/guardian-aurores-s.webp` | guardians | 17652 | 256×256 | retain |
| `assets/renaissance/guardian-aurores.webp` | guardians | 108482 | 640×640 | retain |
| `assets/renaissance/guardian-forge-s.webp` | guardians | 17508 | 256×256 | retain |
| `assets/renaissance/guardian-forge.webp` | guardians | 111018 | 640×640 | retain |
| `assets/renaissance/guardian-marees-s.webp` | guardians | 16322 | 256×256 | retain |
| `assets/renaissance/guardian-marees.webp` | guardians | 100584 | 640×640 | retain |
| `assets/renaissance/keeper-s.webp` | avatars | 11606 | 192×192 | retain |
| `assets/renaissance/keeper.webp` | avatars | 78366 | 640×640 | retain |
| `assets/renaissance/navigator-s.webp` | avatars | 10130 | 192×192 | retain |
| `assets/renaissance/navigator.webp` | avatars | 66684 | 640×640 | retain |
| `assets/renaissance/ranger-s.webp` | avatars | 11200 | 192×192 | retain |
| `assets/renaissance/ranger.webp` | avatars | 82698 | 640×640 | retain |
| `assets/renaissance/scout-s.webp` | avatars | 10936 | 192×192 | retain |
| `assets/renaissance/scout.webp` | avatars | 74752 | 640×640 | retain |
| `assets/renaissance/sentinel-s.webp` | avatars | 8926 | 192×192 | retain |
| `assets/renaissance/sentinel.webp` | avatars | 57572 | 640×640 | retain |
| `assets/renaissance/valley-small.webp` | worlds | 83722 | 800×450 | retain |
| `assets/renaissance/valley-xs.webp` | worlds | 32900 | 480×270 | retain |
| `assets/renaissance/valley.webp` | worlds | 277988 | 1600×900 | retain |
| `css/fonts/archivo-latin-variable.woff2` | typography | 90104 | sans dimension raster | retain |
| `css/fonts/remixicon.woff2` | typography | 143720 | sans dimension raster | retain |
| `docs/play-store/README.md` | store-listing | 1440 | sans dimension raster | fix |
| `docs/play-store/feature-graphic-1024x500.png` | store-listing | 353883 | 1024×500 | fix |
| `favicon.ico` | brand | 1335 | 48×48 | retain |
| `image/apple-touch-icon.png` | brand | 2447 | 180×180 | retain |
| `image/avatar/avatar_1.png` | avatars | 4386874 | 1600×1600 | retain |
| `image/avatar/avatar_1.webp` | avatars | 137074 | 768×768 | fix |
| `image/avatar/avatar_10.png` | avatars | 4153735 | 1600×1600 | retain |
| `image/avatar/avatar_10.webp` | avatars | 105498 | 768×768 | fix |
| `image/avatar/avatar_2.png` | avatars | 4295501 | 1600×1600 | retain |
| `image/avatar/avatar_2.webp` | avatars | 132336 | 768×768 | fix |
| `image/avatar/avatar_3.png` | avatars | 4403471 | 1600×1600 | retain |
| `image/avatar/avatar_3.webp` | avatars | 111664 | 768×768 | fix |
| `image/avatar/avatar_4.png` | avatars | 4103697 | 1600×1600 | retain |
| `image/avatar/avatar_4.webp` | avatars | 122218 | 768×768 | fix |
| `image/avatar/avatar_5.png` | avatars | 4294427 | 1600×1600 | retain |
| `image/avatar/avatar_5.webp` | avatars | 115162 | 768×768 | fix |
| `image/avatar/avatar_6.png` | avatars | 4345552 | 1600×1600 | retain |
| `image/avatar/avatar_6.webp` | avatars | 114918 | 768×768 | fix |
| `image/avatar/avatar_7.png` | avatars | 4486405 | 1600×1600 | retain |
| `image/avatar/avatar_7.webp` | avatars | 129838 | 768×768 | fix |
| `image/avatar/avatar_8.png` | avatars | 4571768 | 1600×1600 | retain |
| `image/avatar/avatar_8.webp` | avatars | 133602 | 768×768 | fix |
| `image/avatar/avatar_9.png` | avatars | 4150600 | 1600×1600 | retain |
| `image/avatar/avatar_9.webp` | avatars | 108508 | 768×768 | fix |
| `image/boss/boss_1.png` | legacy-encounters | 2838256 | 1600×893 | retain |
| `image/boss/boss_1.webp` | legacy-encounters | 188240 | 1280×714 | fix |
| `image/boss/boss_10.png` | legacy-encounters | 3122627 | 1600×893 | retain |
| `image/boss/boss_10.webp` | legacy-encounters | 236250 | 1280×714 | fix |
| `image/boss/boss_11.png` | legacy-encounters | 3274377 | 1600×893 | retain |
| `image/boss/boss_11.webp` | legacy-encounters | 279824 | 1280×714 | fix |
| `image/boss/boss_12.jpg` | legacy-encounters | 295975 | 1600×893 | retain |
| `image/boss/boss_12.webp` | legacy-encounters | 173916 | 1280×714 | fix |
| `image/boss/boss_13.jpg` | legacy-encounters | 305624 | 1600×893 | retain |
| `image/boss/boss_13.webp` | legacy-encounters | 176444 | 1280×714 | fix |
| `image/boss/boss_14.png` | legacy-encounters | 3088268 | 1600×893 | retain |
| `image/boss/boss_14.webp` | legacy-encounters | 222390 | 1280×714 | fix |
| `image/boss/boss_15.png` | legacy-encounters | 2843837 | 1600×893 | retain |
| `image/boss/boss_15.webp` | legacy-encounters | 183758 | 1280×714 | fix |
| `image/boss/boss_16.png` | legacy-encounters | 3381053 | 1600×893 | retain |
| `image/boss/boss_16.webp` | legacy-encounters | 295506 | 1280×714 | fix |
| `image/boss/boss_17.png` | legacy-encounters | 3021861 | 1600×893 | retain |
| `image/boss/boss_17.webp` | legacy-encounters | 202484 | 1280×714 | fix |
| `image/boss/boss_18.png` | legacy-encounters | 2796871 | 1600×893 | retain |
| `image/boss/boss_18.webp` | legacy-encounters | 182066 | 1280×714 | fix |
| `image/boss/boss_19.png` | legacy-encounters | 2734418 | 1600×893 | retain |
| `image/boss/boss_19.webp` | legacy-encounters | 157990 | 1280×714 | fix |
| `image/boss/boss_2.png` | legacy-encounters | 2634396 | 1600×893 | retain |
| `image/boss/boss_2.webp` | legacy-encounters | 191908 | 1280×714 | fix |
| `image/boss/boss_20.png` | legacy-encounters | 2667851 | 1600×883 | retain |
| `image/boss/boss_20.webp` | legacy-encounters | 178374 | 1280×706 | fix |
| `image/boss/boss_21.jpeg` | legacy-encounters | 142233 | 1024×559 | retain |
| `image/boss/boss_21.webp` | legacy-encounters | 83788 | 1024×559 | fix |
| `image/boss/boss_22.png` | legacy-encounters | 2753553 | 1600×893 | retain |
| `image/boss/boss_22.webp` | legacy-encounters | 196766 | 1280×714 | fix |
| `image/boss/boss_23.png` | legacy-encounters | 2281903 | 1600×873 | retain |
| `image/boss/boss_23.webp` | legacy-encounters | 124626 | 1280×698 | fix |
| `image/boss/boss_24.png` | legacy-encounters | 2816614 | 1600×893 | retain |
| `image/boss/boss_24.webp` | legacy-encounters | 195294 | 1280×714 | fix |
| `image/boss/boss_25.png` | legacy-encounters | 2390944 | 1600×900 | retain |
| `image/boss/boss_25.webp` | legacy-encounters | 166820 | 1280×720 | fix |
| `image/boss/boss_3.png` | legacy-encounters | 3117411 | 1600×893 | retain |
| `image/boss/boss_3.webp` | legacy-encounters | 224082 | 1280×714 | fix |
| `image/boss/boss_4.png` | legacy-encounters | 3124282 | 1600×893 | retain |
| `image/boss/boss_4.webp` | legacy-encounters | 233100 | 1280×714 | fix |
| `image/boss/boss_5.png` | legacy-encounters | 2987246 | 1600×893 | retain |
| `image/boss/boss_5.webp` | legacy-encounters | 223104 | 1280×714 | fix |
| `image/boss/boss_6.png` | legacy-encounters | 2813904 | 1600×893 | retain |
| `image/boss/boss_6.webp` | legacy-encounters | 167968 | 1280×714 | fix |
| `image/boss/boss_7.png` | legacy-encounters | 3162649 | 1600×893 | retain |
| `image/boss/boss_7.webp` | legacy-encounters | 254600 | 1280×714 | fix |
| `image/boss/boss_8.jpg` | legacy-encounters | 173807 | 1024×559 | retain |
| `image/boss/boss_8.webp` | legacy-encounters | 103894 | 1024×559 | fix |
| `image/boss/boss_9.png` | legacy-encounters | 2975699 | 1600×893 | retain |
| `image/boss/boss_9.webp` | legacy-encounters | 225906 | 1280×714 | fix |
| `image/editorial/hero-small.webp` | public-auth-hero | 32704 | 840×473 | retain |
| `image/editorial/hero.webp` | public-auth-hero | 81724 | 1680×946 | fix |
| `image/editorial/valley-hero-1600.webp` | worlds | 150000 | 1600×900 | fix |
| `image/editorial/valley-hero-800.webp` | worlds | 56972 | 800×450 | fix |
| `image/logo-192.png` | brand | 2816 | 192×192 | retain |
| `image/logo-512.png` | brand | 6921 | 512×512 | retain |
| `image/logo-maskable-192.png` | brand | 4395 | 192×192 | retain |
| `image/logo-maskable-512.png` | brand | 14682 | 512×512 | retain |
| `image/logo.png` | brand | 12087 | 512×512 | retain |
| `image/mob/mob_1.jpg` | legacy-encounters | 80037 | 1024×572 | retain |
| `image/mob/mob_1.webp` | legacy-encounters | 43448 | 1024×572 | fix |
| `image/mob/mob_10.png` | legacy-encounters | 1674759 | 1600×893 | retain |
| `image/mob/mob_10.webp` | legacy-encounters | 66922 | 1024×572 | fix |
| `image/mob/mob_11.png` | legacy-encounters | 1366374 | 1600×893 | retain |
| `image/mob/mob_11.webp` | legacy-encounters | 51920 | 1024×572 | fix |
| `image/mob/mob_12.png` | legacy-encounters | 1512353 | 1600×893 | retain |
| `image/mob/mob_12.webp` | legacy-encounters | 51906 | 1024×572 | fix |
| `image/mob/mob_13.png` | legacy-encounters | 1655921 | 1600×893 | retain |
| `image/mob/mob_13.webp` | legacy-encounters | 66680 | 1024×572 | fix |
| `image/mob/mob_14.png` | legacy-encounters | 1855464 | 1600×941 | retain |
| `image/mob/mob_14.webp` | legacy-encounters | 81090 | 1024×602 | fix |
| `image/mob/mob_15.png` | legacy-encounters | 1951252 | 1600×971 | retain |
| `image/mob/mob_15.webp` | legacy-encounters | 69790 | 1024×621 | fix |
| `image/mob/mob_2.png` | legacy-encounters | 1532028 | 1600×893 | retain |
| `image/mob/mob_2.webp` | legacy-encounters | 59326 | 1024×572 | fix |
| `image/mob/mob_3.png` | legacy-encounters | 1576577 | 1600×893 | retain |
| `image/mob/mob_3.webp` | legacy-encounters | 60158 | 1024×572 | fix |
| `image/mob/mob_4.png` | legacy-encounters | 1602226 | 1600×893 | retain |
| `image/mob/mob_4.webp` | legacy-encounters | 66248 | 1024×572 | fix |
| `image/mob/mob_5.png` | legacy-encounters | 1338024 | 1600×893 | retain |
| `image/mob/mob_5.webp` | legacy-encounters | 42978 | 1024×572 | fix |
| `image/mob/mob_6.png` | legacy-encounters | 1750347 | 1600×893 | retain |
| `image/mob/mob_6.webp` | legacy-encounters | 75678 | 1024×572 | fix |
| `image/mob/mob_7.png` | legacy-encounters | 1554978 | 1600×893 | retain |
| `image/mob/mob_7.webp` | legacy-encounters | 57064 | 1024×572 | fix |
| `image/mob/mob_8.png` | legacy-encounters | 1530584 | 1600×893 | retain |
| `image/mob/mob_8.webp` | legacy-encounters | 54310 | 1024×572 | fix |
| `image/mob/mob_9.png` | legacy-encounters | 1470173 | 1600×893 | retain |
| `image/mob/mob_9.webp` | legacy-encounters | 55234 | 1024×572 | fix |
| `image/og-titan-os.png` | public-auth-hero | 106764 | 1200×630 | retain |
| `image/og-titan.jpg` | public-auth-hero | 88658 | 1200×630 | retain |
| `image/produit/accueil-petite.webp` | brand | 34842 | 760×834 | retain |
| `image/produit/accueil.webp` | brand | 58656 | 1240×1360 | retain |
| `image/produit/accueilDe-petite.webp` | brand | 37824 | 760×834 | fix |
| `image/produit/accueilDe.webp` | brand | 58346 | 1240×1360 | fix |
| `image/produit/accueilEn-petite.webp` | brand | 36888 | 760×834 | fix |
| `image/produit/accueilEn.webp` | brand | 58282 | 1240×1360 | fix |
| `image/produit/aventure-petite.webp` | brand | 39936 | 440×722 | retain |
| `image/produit/aventure.webp` | brand | 55316 | 780×1280 | retain |
| `image/produit/coach-petite.webp` | subscription | 19808 | 440×722 | retain |
| `image/produit/coach.webp` | subscription | 39954 | 780×1280 | retain |
| `image/produit/communaute-petite.webp` | brand | 19538 | 440×722 | retain |
| `image/produit/communaute.webp` | brand | 39080 | 780×1280 | retain |
| `image/produit/course-petite.webp` | brand | 15454 | 440×722 | retain |
| `image/produit/course.webp` | brand | 29378 | 780×1280 | retain |
| `image/produit/defis-petite.webp` | brand | 19530 | 440×722 | retain |
| `image/produit/defis.webp` | brand | 39034 | 780×1280 | retain |
| `image/produit/escalade-petite.webp` | brand | 15430 | 440×722 | retain |
| `image/produit/escalade.webp` | brand | 29554 | 780×1280 | retain |
| `image/produit/monCoach-petite.webp` | brand | 18552 | 440×722 | retain |
| `image/produit/monCoach.webp` | brand | 36042 | 780×1280 | retain |
| `image/produit/muscu-petite.webp` | brand | 15510 | 440×722 | retain |
| `image/produit/muscu.webp` | brand | 30316 | 780×1280 | retain |
| `image/produit/planning-petite.webp` | brand | 18326 | 440×722 | retain |
| `image/produit/planning.webp` | brand | 36182 | 780×1280 | retain |
| `image/produit/profil-petite.webp` | brand | 19594 | 440×722 | retain |
| `image/produit/profil.webp` | brand | 42296 | 780×1280 | retain |
| `image/produit/reglages-petite.webp` | brand | 19602 | 440×722 | retain |
| `image/produit/reglages.webp` | brand | 39952 | 780×1280 | retain |
| `image/produit/reglagesDe-petite.webp` | brand | 20436 | 440×722 | fix |
| `image/produit/reglagesDe.webp` | brand | 42022 | 780×1280 | fix |
| `image/produit/reglagesEn-petite.webp` | brand | 18820 | 440×722 | fix |
| `image/produit/reglagesEn.webp` | brand | 39014 | 780×1280 | fix |
| `image/produit/saisie-petite.webp` | brand | 10086 | 440×722 | retain |
| `image/produit/saisie.webp` | brand | 19296 | 780×1280 | retain |
| `image/produit/saisieDe-petite.webp` | brand | 9960 | 440×722 | fix |
| `image/produit/saisieDe.webp` | brand | 19656 | 780×1280 | fix |
| `image/produit/saisieEn-petite.webp` | brand | 9798 | 440×722 | fix |
| `image/produit/saisieEn.webp` | brand | 19168 | 780×1280 | fix |
| `image/produit/seances-petite.webp` | brand | 19734 | 440×722 | retain |
| `image/produit/seances.webp` | brand | 38928 | 780×1280 | retain |
| `image/produit/statistiques-petite.webp` | brand | 18574 | 440×722 | retain |
| `image/produit/statistiques.webp` | brand | 35142 | 780×1280 | retain |
| `image/produit/velo-petite.webp` | brand | 14596 | 440×722 | retain |
| `image/produit/velo.webp` | brand | 28332 | 780×1280 | retain |
| `image/shop/titan-plus-v89.webp` | subscription | 143870 | 1844×853 | fix |
| `image/titan-coach-logo.svg` | subscription | 4404 | 1024×1024 | fix |
| `image/titan-coach-ultra-logo.svg` | subscription | 1866 | 1024×1024 | fix |
| `image/titan-mark.svg` | brand | 467 | 100×100 | retain |
| `image/titan-plus-logo.svg` | subscription | 4702 | 1024×1024 | fix |
| `image/vitrine/aube-1600.webp` | public-auth-hero | 79614 | 1600×900 | retain |
| `image/vitrine/aube-800.webp` | public-auth-hero | 36126 | 800×450 | retain |
| `image/vitrine/aube-haut-780.webp` | public-auth-hero | 40410 | 780×1521 | retain |
| `image/vitrine/cretes-1200.webp` | public-auth-hero | 29476 | 1200×540 | retain |
| `image/vitrine/cretes-780.webp` | public-auth-hero | 16786 | 780×347 | retain |
| `image/vitrine/force-1600.webp` | public-auth-hero | 46814 | 1600×800 | retain |
| `image/vitrine/force-800.webp` | public-auth-hero | 20374 | 800×400 | retain |
| `image/vitrine/force-haut-780.webp` | public-auth-hero | 25384 | 780×858 | retain |
| `image/vitrine/nage-1600.webp` | public-auth-hero | 48348 | 1600×800 | retain |
| `image/vitrine/nage-800.webp` | public-auth-hero | 22418 | 800×400 | retain |
| `image/vitrine/nage-haut-780.webp` | public-auth-hero | 24748 | 780×858 | retain |
| `image/vitrine/velo-1600.webp` | public-auth-hero | 41590 | 1600×800 | retain |
| `image/vitrine/velo-800.webp` | public-auth-hero | 17110 | 800×400 | retain |
| `image/vitrine/velo-haut-780.webp` | public-auth-hero | 25388 | 780×858 | retain |
| `mobile/assets/atlas/carte/archive-chaume.webp` | brand | 7678 | 250×250 | retain |
| `mobile/assets/atlas/carte/archive-r.webp` | brand | 7132 | 250×250 | retain |
| `mobile/assets/atlas/carte/archive-verre.webp` | brand | 8294 | 250×250 | retain |
| `mobile/assets/atlas/carte/archive.webp` | brand | 33278 | 540×540 | retain |
| `mobile/assets/atlas/carte/atelier-r.webp` | brand | 8128 | 250×250 | retain |
| `mobile/assets/atlas/carte/atelier.webp` | brand | 27080 | 540×540 | retain |
| `mobile/assets/atlas/carte/belvedere-r.webp` | brand | 8042 | 250×250 | retain |
| `mobile/assets/atlas/carte/belvedere.webp` | brand | 30768 | 475×540 | retain |
| `mobile/assets/atlas/carte/cascade.webp` | brand | 25932 | 540×540 | retain |
| `mobile/assets/atlas/carte/cercle-r.webp` | brand | 10126 | 250×250 | retain |
| `mobile/assets/atlas/carte/cercle.webp` | brand | 34316 | 540×540 | retain |
| `mobile/assets/atlas/carte/clairiere-r.webp` | brand | 6666 | 250×250 | retain |
| `mobile/assets/atlas/carte/clairiere.webp` | brand | 27784 | 540×540 | retain |
| `mobile/assets/atlas/carte/corniche.webp` | brand | 20692 | 540×540 | retain |
| `mobile/assets/atlas/carte/escalier.webp` | brand | 30772 | 540×540 | retain |
| `mobile/assets/atlas/carte/gorge.webp` | brand | 36130 | 540×526 | retain |
| `mobile/assets/atlas/carte/gue.webp` | brand | 27298 | 540×540 | retain |
| `mobile/assets/atlas/carte/guet-r.webp` | brand | 6412 | 250×250 | retain |
| `mobile/assets/atlas/carte/guet.webp` | brand | 25282 | 540×540 | retain |
| `mobile/assets/atlas/carte/halte-r.webp` | brand | 7616 | 250×250 | retain |
| `mobile/assets/atlas/carte/halte.webp` | brand | 30152 | 540×540 | retain |
| `mobile/assets/atlas/carte/hameau-r.webp` | brand | 15174 | 330×330 | retain |
| `mobile/assets/atlas/carte/hameau.webp` | brand | 50056 | 660×660 | retain |
| `mobile/assets/atlas/carte/ilot-r.webp` | brand | 4276 | 250×250 | retain |
| `mobile/assets/atlas/carte/ilot.webp` | brand | 18444 | 540×540 | retain |
| `mobile/assets/atlas/carte/montee-r.webp` | brand | 8144 | 250×250 | retain |
| `mobile/assets/atlas/carte/montee.webp` | brand | 27632 | 540×540 | retain |
| `mobile/assets/atlas/carte/nuit.webp` | brand | 107844 | 2560×1707 | retain |
| `mobile/assets/atlas/carte/passerelle.webp` | brand | 23726 | 540×540 | retain |
| `mobile/assets/atlas/carte/pont-bois.webp` | brand | 15626 | 340×340 | retain |
| `mobile/assets/atlas/carte/pont-cordes.webp` | brand | 15786 | 340×340 | retain |
| `mobile/assets/atlas/carte/pont-r.webp` | brand | 15126 | 340×340 | retain |
| `mobile/assets/atlas/carte/pont.webp` | brand | 33962 | 540×540 | retain |
| `mobile/assets/atlas/carte/ponton-r.webp` | brand | 7736 | 250×250 | retain |
| `mobile/assets/atlas/carte/ponton.webp` | brand | 26986 | 540×540 | retain |
| `mobile/assets/atlas/carte/porte-r.webp` | brand | 10468 | 238×340 | retain |
| `mobile/assets/atlas/carte/porte.webp` | brand | 22520 | 338×540 | retain |
| `mobile/assets/atlas/carte/pre-r.webp` | brand | 10790 | 250×250 | retain |
| `mobile/assets/atlas/carte/pre.webp` | brand | 35548 | 540×540 | retain |
| `mobile/assets/atlas/carte/refuge-ardoises.webp` | brand | 7608 | 250×250 | retain |
| `mobile/assets/atlas/carte/refuge-mousse.webp` | brand | 7490 | 250×250 | retain |
| `mobile/assets/atlas/carte/refuge-r.webp` | brand | 7532 | 250×250 | retain |
| `mobile/assets/atlas/carte/refuge.webp` | brand | 23122 | 540×540 | retain |
| `mobile/assets/atlas/carte/vigie-r.webp` | brand | 10472 | 250×250 | retain |
| `mobile/assets/atlas/carte/vigie.webp` | brand | 34930 | 540×540 | retain |
| `mobile/assets/atlas/epreuves/cerf-regard.webp` | brand | 42322 | 780×1688 | retain |
| `mobile/assets/atlas/epreuves/cerf.webp` | brand | 41546 | 780×1688 | retain |
| `mobile/assets/atlas/epreuves/pierres-regard.webp` | brand | 41582 | 780×1688 | retain |
| `mobile/assets/atlas/epreuves/pierres.webp` | brand | 41818 | 780×1688 | retain |
| `mobile/assets/atlas/epreuves/renard-regard.webp` | brand | 39558 | 780×1688 | retain |
| `mobile/assets/atlas/epreuves/renard.webp` | brand | 40610 | 780×1688 | retain |
| `mobile/assets/atlas/epreuves/veilleur-regard.webp` | brand | 47976 | 780×1688 | retain |
| `mobile/assets/atlas/epreuves/veilleur.webp` | brand | 38070 | 780×1688 | retain |
| `mobile/assets/atlas/monde/aube.webp` | brand | 14876 | 640×486 | retain |
| `mobile/assets/atlas/monde/aurores.webp` | brand | 15366 | 640×486 | retain |
| `mobile/assets/atlas/monde/cime.webp` | brand | 15792 | 640×486 | retain |
| `mobile/assets/atlas/monde/marees.webp` | brand | 10654 | 640×486 | retain |
| `mobile/assets/atlas/monde/obsidienne.webp` | brand | 10764 | 640×486 | retain |
| `mobile/assets/atlas/objets/bocal.webp` | brand | 10952 | 320×320 | retain |
| `mobile/assets/atlas/objets/boussole.webp` | brand | 7472 | 320×320 | retain |
| `mobile/assets/atlas/objets/broche.webp` | brand | 6230 | 320×320 | retain |
| `mobile/assets/atlas/objets/cle.webp` | brand | 8422 | 320×320 | retain |
| `mobile/assets/atlas/objets/cloche.webp` | brand | 6836 | 320×320 | retain |
| `mobile/assets/atlas/objets/corde.webp` | brand | 8416 | 320×320 | retain |
| `mobile/assets/atlas/objets/engrenage.webp` | brand | 10130 | 320×320 | retain |
| `mobile/assets/atlas/objets/gourde.webp` | brand | 5876 | 320×320 | retain |
| `mobile/assets/atlas/objets/graine.webp` | brand | 7044 | 320×320 | retain |
| `mobile/assets/atlas/objets/lanterne.webp` | brand | 5156 | 320×320 | retain |
| `mobile/assets/atlas/objets/lettres.webp` | brand | 4252 | 320×320 | retain |
| `mobile/assets/atlas/objets/longuevue.webp` | brand | 4248 | 320×320 | retain |
| `mobile/assets/atlas/objets/page.webp` | brand | 5872 | 320×320 | retain |
| `mobile/assets/atlas/objets/pierre.webp` | brand | 3694 | 320×320 | retain |
| `mobile/assets/atlas/objets/renard.webp` | brand | 12246 | 320×320 | retain |
| `mobile/assets/atlas/ouvrages/four-0.webp` | brand | 51426 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/four-1.webp` | brand | 51166 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/four-2.webp` | brand | 51970 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/four-3-bois.webp` | brand | 51638 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/four-3-fanions.webp` | brand | 51828 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/four-3-lanternes.webp` | brand | 51712 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/four-3.webp` | brand | 51576 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/passerelle-0.webp` | brand | 51630 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/passerelle-1.webp` | brand | 51292 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/passerelle-2.webp` | brand | 51644 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/passerelle-3-bois.webp` | brand | 51878 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/passerelle-3-fanions.webp` | brand | 51952 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/passerelle-3-lanternes.webp` | brand | 51804 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/passerelle-3.webp` | brand | 51628 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/salle-0.webp` | brand | 51800 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/salle-1.webp` | brand | 51248 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/salle-2.webp` | brand | 51092 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/salle-3-bois.webp` | brand | 51370 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/salle-3-fanions.webp` | brand | 51584 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/salle-3-lanternes.webp` | brand | 51260 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/salle-3.webp` | brand | 51268 | 1080×720 | retain |
| `mobile/assets/atlas/ouvrages/versants.webp` | brand | 40532 | 1080×720 | retain |
| `mobile/assets/atlas/perso/aucune-cape.webp` | brand | 3964 | 600×800 | retain |
| `mobile/assets/atlas/perso/aucune-fond.webp` | brand | 34330 | 600×800 | retain |
| `mobile/assets/atlas/perso/aucune-ombre.webp` | brand | 17426 | 600×800 | retain |
| `mobile/assets/atlas/perso/baton-cape.webp` | brand | 4208 | 600×800 | retain |
| `mobile/assets/atlas/perso/baton-fond.webp` | brand | 34300 | 600×800 | retain |
| `mobile/assets/atlas/perso/baton-ombre.webp` | brand | 16982 | 600×800 | retain |
| `mobile/assets/atlas/perso/bequilles-cape.webp` | brand | 4776 | 600×800 | retain |
| `mobile/assets/atlas/perso/bequilles-fond.webp` | brand | 31980 | 600×800 | retain |
| `mobile/assets/atlas/perso/bequilles-ombre.webp` | brand | 19080 | 600×800 | retain |
| `mobile/assets/atlas/perso/fauteuil-cape.webp` | brand | 3050 | 600×800 | retain |
| `mobile/assets/atlas/perso/fauteuil-fond.webp` | brand | 41594 | 600×800 | retain |
| `mobile/assets/atlas/perso/fauteuil-ombre.webp` | brand | 10602 | 600×800 | retain |
| `mobile/assets/atlas/perso/lame-cape.webp` | brand | 3168 | 600×800 | retain |
| `mobile/assets/atlas/perso/lame-fond.webp` | brand | 38680 | 600×800 | retain |
| `mobile/assets/atlas/perso/lame-ombre.webp` | brand | 13212 | 600×800 | retain |
| `mobile/assets/atlas/perso/renard.webp` | brand | 14942 | 600×800 | retain |
| `mobile/assets/atlas/pion/aucune-cape.webp` | brand | 1920 | 240×340 | retain |
| `mobile/assets/atlas/pion/aucune-fond.webp` | brand | 4812 | 240×340 | retain |
| `mobile/assets/atlas/pion/aucune-ombre.webp` | brand | 7652 | 240×340 | retain |
| `mobile/assets/atlas/pion/baton-cape.webp` | brand | 1980 | 240×340 | retain |
| `mobile/assets/atlas/pion/baton-fond.webp` | brand | 5544 | 240×340 | retain |
| `mobile/assets/atlas/pion/baton-ombre.webp` | brand | 7764 | 240×340 | retain |
| `mobile/assets/atlas/pion/bequilles-cape.webp` | brand | 2282 | 240×340 | retain |
| `mobile/assets/atlas/pion/bequilles-fond.webp` | brand | 6278 | 240×340 | retain |
| `mobile/assets/atlas/pion/bequilles-ombre.webp` | brand | 8354 | 240×340 | retain |
| `mobile/assets/atlas/pion/fauteuil-cape.webp` | brand | 1434 | 240×340 | retain |
| `mobile/assets/atlas/pion/fauteuil-fond.webp` | brand | 10720 | 240×340 | retain |
| `mobile/assets/atlas/pion/fauteuil-ombre.webp` | brand | 5440 | 240×340 | retain |
| `mobile/assets/atlas/pion/lame-cape.webp` | brand | 1596 | 240×340 | retain |
| `mobile/assets/atlas/pion/lame-fond.webp` | brand | 5612 | 240×340 | retain |
| `mobile/assets/atlas/pion/lame-ombre.webp` | brand | 6092 | 240×340 | retain |
| `mobile/assets/atlas/scenes/atelier.webp` | brand | 56820 | 780×1688 | retain |
| `mobile/assets/atlas/scenes/belvedere.webp` | brand | 52880 | 780×1688 | retain |
| `mobile/assets/atlas/scenes/bivouac.webp` | brand | 30326 | 780×1688 | retain |
| `mobile/assets/atlas/scenes/cercle.webp` | brand | 45396 | 780×1688 | retain |
| `mobile/assets/atlas/scenes/clairiere.webp` | brand | 43642 | 780×1688 | retain |
| `mobile/assets/atlas/scenes/debut.webp` | brand | 65456 | 780×1688 | retain |
| `mobile/assets/atlas/scenes/halte.webp` | brand | 53908 | 780×1688 | retain |
| `mobile/assets/atlas/scenes/ouvert.webp` | brand | 44576 | 780×1688 | retain |
| `mobile/assets/atlas/scenes/pont.webp` | brand | 74994 | 780×1688 | retain |
| `mobile/assets/atlas/scenes/porte.webp` | brand | 45840 | 780×1688 | retain |
| `mobile/assets/atlas/scenes/refuge.webp` | brand | 56566 | 780×1688 | retain |
| `mobile/assets/brand/adaptive-foreground.png` | brand | 15561 | 1024×1024 | retain |
| `mobile/assets/brand/adaptive-monochrome.png` | brand | 16169 | 1024×1024 | retain |
| `mobile/assets/brand/icon.png` | brand | 16531 | 1024×1024 | retain |
| `mobile/assets/brand/mark.png` | brand | 4363 | 256×256 | retain |
| `mobile/assets/brand/notification.png` | notifications | 1382 | 96×96 | retain |
| `mobile/assets/brand/relief.png` | brand | 180158 | 1200×900 | retain |
| `mobile/assets/brand/splash-mark.png` | brand | 18018 | 1024×1024 | retain |
| `mobile/assets/fonts/TitanDisplay-Bold.ttf` | typography | 40620 | sans dimension raster | retain |
| `mobile/assets/fonts/TitanDisplay-Heavy.ttf` | typography | 40624 | sans dimension raster | retain |
| `mobile/assets/fonts/TitanFigure-Bold.ttf` | typography | 40456 | sans dimension raster | retain |
| `mobile/assets/fonts/TitanFigure-Light.ttf` | typography | 40448 | sans dimension raster | retain |
| `mobile/assets/fonts/TitanText-Bold.ttf` | typography | 40696 | sans dimension raster | retain |
| `mobile/assets/fonts/TitanText-ExtraBold.ttf` | typography | 40740 | sans dimension raster | retain |
| `mobile/assets/fonts/TitanText-Medium.ttf` | typography | 40808 | sans dimension raster | retain |
| `mobile/assets/fonts/TitanText-Regular.ttf` | typography | 40796 | sans dimension raster | retain |
| `mobile/assets/fonts/TitanText-SemiBold.ttf` | typography | 40724 | sans dimension raster | retain |
| `mobile/assets/fonts/archivo-OFL.txt` | typography | 4503 | sans dimension raster | fix |
| `mobile/assets/insigne/aube-1-256.webp` | insignes | 14706 | 256×256 | retain |
| `mobile/assets/insigne/aube-1-512.webp` | insignes | 36434 | 512×512 | retain |
| `mobile/assets/insigne/aube-2-256.webp` | insignes | 15112 | 256×256 | retain |
| `mobile/assets/insigne/aube-2-512.webp` | insignes | 37174 | 512×512 | retain |
| `mobile/assets/insigne/aube-3-256.webp` | insignes | 15202 | 256×256 | retain |
| `mobile/assets/insigne/aube-3-512.webp` | insignes | 37440 | 512×512 | retain |
| `mobile/assets/insigne/aube-4-256.webp` | insignes | 14580 | 256×256 | retain |
| `mobile/assets/insigne/aube-4-512.webp` | insignes | 34930 | 512×512 | retain |
| `mobile/assets/insigne/aube-5-256.webp` | insignes | 14962 | 256×256 | retain |
| `mobile/assets/insigne/aube-5-512.webp` | insignes | 36336 | 512×512 | retain |
| `mobile/assets/insigne/aube-6-256.webp` | insignes | 14658 | 256×256 | retain |
| `mobile/assets/insigne/aube-6-512.webp` | insignes | 35360 | 512×512 | retain |
| `mobile/assets/insigne/aube-7-256.webp` | insignes | 14736 | 256×256 | retain |
| `mobile/assets/insigne/aube-7-512.webp` | insignes | 35828 | 512×512 | retain |
| `mobile/assets/insigne/aube-8-256.webp` | insignes | 14766 | 256×256 | retain |
| `mobile/assets/insigne/aube-8-512.webp` | insignes | 35384 | 512×512 | retain |
| `mobile/assets/insigne/aube-9-256.webp` | insignes | 16072 | 256×256 | retain |
| `mobile/assets/insigne/aube-9-512.webp` | insignes | 40170 | 512×512 | retain |
| `mobile/assets/insigne/aurores-1-256.webp` | insignes | 11754 | 256×256 | retain |
| `mobile/assets/insigne/aurores-1-512.webp` | insignes | 27582 | 512×512 | retain |
| `mobile/assets/insigne/aurores-2-256.webp` | insignes | 12298 | 256×256 | retain |
| `mobile/assets/insigne/aurores-2-512.webp` | insignes | 29364 | 512×512 | retain |
| `mobile/assets/insigne/aurores-3-256.webp` | insignes | 12506 | 256×256 | retain |
| `mobile/assets/insigne/aurores-3-512.webp` | insignes | 30638 | 512×512 | retain |
| `mobile/assets/insigne/aurores-4-256.webp` | insignes | 12348 | 256×256 | retain |
| `mobile/assets/insigne/aurores-4-512.webp` | insignes | 29144 | 512×512 | retain |
| `mobile/assets/insigne/aurores-5-256.webp` | insignes | 12182 | 256×256 | retain |
| `mobile/assets/insigne/aurores-5-512.webp` | insignes | 28862 | 512×512 | retain |
| `mobile/assets/insigne/aurores-6-256.webp` | insignes | 13158 | 256×256 | retain |
| `mobile/assets/insigne/aurores-6-512.webp` | insignes | 32344 | 512×512 | retain |
| `mobile/assets/insigne/aurores-7-256.webp` | insignes | 12814 | 256×256 | retain |
| `mobile/assets/insigne/aurores-7-512.webp` | insignes | 30906 | 512×512 | retain |
| `mobile/assets/insigne/aurores-8-256.webp` | insignes | 12040 | 256×256 | retain |
| `mobile/assets/insigne/aurores-8-512.webp` | insignes | 28924 | 512×512 | retain |
| `mobile/assets/insigne/aurores-9-256.webp` | insignes | 13628 | 256×256 | retain |
| `mobile/assets/insigne/aurores-9-512.webp` | insignes | 32802 | 512×512 | retain |
| `mobile/assets/insigne/denivele-1000-256.webp` | insignes | 9044 | 256×256 | retain |
| `mobile/assets/insigne/denivele-3000-256.webp` | insignes | 10006 | 256×256 | retain |
| `mobile/assets/insigne/denivele-5000-256.webp` | insignes | 11628 | 256×256 | retain |
| `mobile/assets/insigne/denivele-8848-256.webp` | insignes | 12816 | 256×256 | retain |
| `mobile/assets/insigne/distance-100-256.webp` | insignes | 6884 | 256×256 | retain |
| `mobile/assets/insigne/distance-200-256.webp` | insignes | 7224 | 256×256 | retain |
| `mobile/assets/insigne/distance-300-256.webp` | insignes | 7378 | 256×256 | retain |
| `mobile/assets/insigne/distance-50-256.webp` | insignes | 6986 | 256×256 | retain |
| `mobile/assets/insigne/distance-500-256.webp` | insignes | 7342 | 256×256 | retain |
| `mobile/assets/insigne/duree-12-256.webp` | insignes | 12160 | 256×256 | retain |
| `mobile/assets/insigne/duree-24-256.webp` | insignes | 13488 | 256×256 | retain |
| `mobile/assets/insigne/duree-4-256.webp` | insignes | 10260 | 256×256 | retain |
| `mobile/assets/insigne/duree-8-256.webp` | insignes | 10872 | 256×256 | retain |
| `mobile/assets/insigne/expedition-256.webp` | insignes | 13214 | 256×256 | retain |
| `mobile/assets/insigne/forge-1-256.webp` | insignes | 12678 | 256×256 | retain |
| `mobile/assets/insigne/forge-1-512.webp` | insignes | 28444 | 512×512 | retain |
| `mobile/assets/insigne/forge-2-256.webp` | insignes | 12728 | 256×256 | retain |
| `mobile/assets/insigne/forge-2-512.webp` | insignes | 28582 | 512×512 | retain |
| `mobile/assets/insigne/forge-3-256.webp` | insignes | 12544 | 256×256 | retain |
| `mobile/assets/insigne/forge-3-512.webp` | insignes | 28670 | 512×512 | retain |
| `mobile/assets/insigne/forge-4-256.webp` | insignes | 12882 | 256×256 | retain |
| `mobile/assets/insigne/forge-4-512.webp` | insignes | 29664 | 512×512 | retain |
| `mobile/assets/insigne/forge-5-256.webp` | insignes | 12996 | 256×256 | retain |
| `mobile/assets/insigne/forge-5-512.webp` | insignes | 29616 | 512×512 | retain |
| `mobile/assets/insigne/forge-6-256.webp` | insignes | 12994 | 256×256 | retain |
| `mobile/assets/insigne/forge-6-512.webp` | insignes | 29476 | 512×512 | retain |
| `mobile/assets/insigne/forge-7-256.webp` | insignes | 12596 | 256×256 | retain |
| `mobile/assets/insigne/forge-7-512.webp` | insignes | 28226 | 512×512 | retain |
| `mobile/assets/insigne/forge-8-256.webp` | insignes | 12756 | 256×256 | retain |
| `mobile/assets/insigne/forge-8-512.webp` | insignes | 28620 | 512×512 | retain |
| `mobile/assets/insigne/forge-9-256.webp` | insignes | 13106 | 256×256 | retain |
| `mobile/assets/insigne/forge-9-512.webp` | insignes | 30212 | 512×512 | retain |
| `mobile/assets/insigne/grade-champion-256.webp` | insignes | 14294 | 256×256 | retain |
| `mobile/assets/insigne/grade-champion-512.webp` | insignes | 31456 | 512×512 | retain |
| `mobile/assets/insigne/grade-eclaireur-256.webp` | insignes | 14456 | 256×256 | retain |
| `mobile/assets/insigne/grade-eclaireur-512.webp` | insignes | 41034 | 512×512 | retain |
| `mobile/assets/insigne/grade-explorateur-256.webp` | insignes | 13462 | 256×256 | retain |
| `mobile/assets/insigne/grade-explorateur-512.webp` | insignes | 35964 | 512×512 | retain |
| `mobile/assets/insigne/grade-gardien-256.webp` | insignes | 16468 | 256×256 | retain |
| `mobile/assets/insigne/grade-gardien-512.webp` | insignes | 38238 | 512×512 | retain |
| `mobile/assets/insigne/grade-legende-256.webp` | insignes | 17322 | 256×256 | retain |
| `mobile/assets/insigne/grade-legende-512.webp` | insignes | 45018 | 512×512 | retain |
| `mobile/assets/insigne/grade-sentinelle-256.webp` | insignes | 11700 | 256×256 | retain |
| `mobile/assets/insigne/grade-sentinelle-512.webp` | insignes | 30974 | 512×512 | retain |
| `mobile/assets/insigne/grade-titan-256.webp` | insignes | 17202 | 256×256 | retain |
| `mobile/assets/insigne/grade-titan-512.webp` | insignes | 41138 | 512×512 | retain |
| `mobile/assets/insigne/heures-10-256.webp` | insignes | 9324 | 256×256 | retain |
| `mobile/assets/insigne/heures-100-256.webp` | insignes | 10170 | 256×256 | retain |
| `mobile/assets/insigne/heures-1000-256.webp` | insignes | 10308 | 256×256 | retain |
| `mobile/assets/insigne/heures-25-256.webp` | insignes | 9550 | 256×256 | retain |
| `mobile/assets/insigne/heures-250-256.webp` | insignes | 10238 | 256×256 | retain |
| `mobile/assets/insigne/heures-50-256.webp` | insignes | 9406 | 256×256 | retain |
| `mobile/assets/insigne/heures-500-256.webp` | insignes | 10454 | 256×256 | retain |
| `mobile/assets/insigne/marees-1-256.webp` | insignes | 15324 | 256×256 | retain |
| `mobile/assets/insigne/marees-1-512.webp` | insignes | 36482 | 512×512 | retain |
| `mobile/assets/insigne/marees-2-256.webp` | insignes | 16150 | 256×256 | retain |
| `mobile/assets/insigne/marees-2-512.webp` | insignes | 40036 | 512×512 | retain |
| `mobile/assets/insigne/marees-3-256.webp` | insignes | 16090 | 256×256 | retain |
| `mobile/assets/insigne/marees-3-512.webp` | insignes | 40334 | 512×512 | retain |
| `mobile/assets/insigne/marees-4-256.webp` | insignes | 15192 | 256×256 | retain |
| `mobile/assets/insigne/marees-4-512.webp` | insignes | 36682 | 512×512 | retain |
| `mobile/assets/insigne/marees-5-256.webp` | insignes | 16054 | 256×256 | retain |
| `mobile/assets/insigne/marees-5-512.webp` | insignes | 38848 | 512×512 | retain |
| `mobile/assets/insigne/marees-6-256.webp` | insignes | 16268 | 256×256 | retain |
| `mobile/assets/insigne/marees-6-512.webp` | insignes | 40152 | 512×512 | retain |
| `mobile/assets/insigne/marees-7-256.webp` | insignes | 16014 | 256×256 | retain |
| `mobile/assets/insigne/marees-7-512.webp` | insignes | 38774 | 512×512 | retain |
| `mobile/assets/insigne/marees-8-256.webp` | insignes | 16138 | 256×256 | retain |
| `mobile/assets/insigne/marees-8-512.webp` | insignes | 39598 | 512×512 | retain |
| `mobile/assets/insigne/marees-9-256.webp` | insignes | 16650 | 256×256 | retain |
| `mobile/assets/insigne/marees-9-512.webp` | insignes | 41168 | 512×512 | retain |
| `mobile/assets/insigne/mois-256.webp` | insignes | 13540 | 256×256 | retain |
| `mobile/assets/insigne/record-256.webp` | insignes | 14642 | 256×256 | retain |
| `mobile/assets/insigne/seances-1-256.webp` | insignes | 7966 | 256×256 | retain |
| `mobile/assets/insigne/seances-10-256.webp` | insignes | 8436 | 256×256 | retain |
| `mobile/assets/insigne/seances-100-256.webp` | insignes | 8430 | 256×256 | retain |
| `mobile/assets/insigne/seances-1000-256.webp` | insignes | 7658 | 256×256 | retain |
| `mobile/assets/insigne/seances-200-256.webp` | insignes | 8530 | 256×256 | retain |
| `mobile/assets/insigne/seances-25-256.webp` | insignes | 8566 | 256×256 | retain |
| `mobile/assets/insigne/seances-365-256.webp` | insignes | 8020 | 256×256 | retain |
| `mobile/assets/insigne/seances-50-256.webp` | insignes | 8720 | 256×256 | retain |
| `mobile/assets/insigne/seances-500-256.webp` | insignes | 7886 | 256×256 | retain |
| `mobile/assets/insigne/semaine-256.webp` | insignes | 14218 | 256×256 | retain |
| `mobile/assets/insigne/tenue-256.webp` | insignes | 14484 | 256×256 | retain |
| `mobile/assets/rank/champion-256.webp` | ranks | 20294 | 256×256 | retain |
| `mobile/assets/rank/champion-512.webp` | ranks | 55180 | 512×512 | retain |
| `mobile/assets/rank/eclaireur-256.webp` | ranks | 10486 | 256×256 | retain |
| `mobile/assets/rank/eclaireur-512.webp` | ranks | 28222 | 512×512 | retain |
| `mobile/assets/rank/explorateur-256.webp` | ranks | 14284 | 256×256 | retain |
| `mobile/assets/rank/explorateur-512.webp` | ranks | 39548 | 512×512 | retain |
| `mobile/assets/rank/gardien-256.webp` | ranks | 18104 | 256×256 | retain |
| `mobile/assets/rank/gardien-512.webp` | ranks | 46824 | 512×512 | retain |
| `mobile/assets/rank/legende-256.webp` | ranks | 19672 | 256×256 | retain |
| `mobile/assets/rank/legende-512.webp` | ranks | 52452 | 512×512 | retain |
| `mobile/assets/rank/sentinelle-256.webp` | ranks | 14850 | 256×256 | retain |
| `mobile/assets/rank/sentinelle-512.webp` | ranks | 39608 | 512×512 | retain |
| `mobile/assets/rank/titan-256.webp` | ranks | 19226 | 256×256 | retain |
| `mobile/assets/rank/titan-512.webp` | ranks | 50986 | 512×512 | retain |
| `mobile/assets/rpg/archipelago-small.webp` | worlds | 112454 | 800×450 | retain |
| `mobile/assets/rpg/artisan-s.webp` | avatars | 10612 | 192×192 | retain |
| `mobile/assets/rpg/aurora-small.webp` | worlds | 92238 | 800×450 | retain |
| `mobile/assets/rpg/forge-small.webp` | worlds | 106664 | 800×450 | retain |
| `mobile/assets/rpg/guardian-aube-s.webp` | guardians | 18940 | 256×256 | retain |
| `mobile/assets/rpg/guardian-aurores-s.webp` | guardians | 17652 | 256×256 | retain |
| `mobile/assets/rpg/guardian-forge-s.webp` | guardians | 17508 | 256×256 | retain |
| `mobile/assets/rpg/guardian-marees-s.webp` | guardians | 16322 | 256×256 | retain |
| `mobile/assets/rpg/hero-small.webp` | public-auth-hero | 32704 | 840×473 | retain |
| `mobile/assets/rpg/keeper-s.webp` | avatars | 11606 | 192×192 | retain |
| `mobile/assets/rpg/navigator-s.webp` | avatars | 10130 | 192×192 | retain |
| `mobile/assets/rpg/ranger-s.webp` | avatars | 11200 | 192×192 | retain |
| `mobile/assets/rpg/scout-s.webp` | avatars | 10936 | 192×192 | retain |
| `mobile/assets/rpg/sentinel-s.webp` | avatars | 8926 | 192×192 | retain |
| `mobile/assets/rpg/valley-small.webp` | worlds | 83722 | 800×450 | retain |
| `mobile/docs/play-store/README.md` | store-listing | 1593 | sans dimension raster | fix |
| `mobile/docs/play-store/phone-01-accueil.png` | store-listing | 1063337 | 1080×2160 | fix |
| `mobile/docs/play-store/phone-02-seance.png` | store-listing | 80919 | 1080×2160 | fix |
| `mobile/docs/play-store/phone-03-statistiques.png` | store-listing | 132566 | 1080×2160 | fix |
| `mobile/docs/play-store/phone-04-records.png` | store-listing | 117701 | 1080×2160 | fix |
| `mobile/docs/play-store/phone-05-aventure.png` | store-listing | 3093621 | 1080×2160 | fix |
| `mobile/docs/play-store/phone-06-communaute.png` | store-listing | 192437 | 1080×2160 | fix |

## Contrôles de rendu restant ouverts

- Comparer les sept blasons à 24/32/48/64/96/128/160 px ou dp. Contrôler silhouette, hiérarchie, contours, contraste, centrage et texte accessible.
- Préserver horizon, visages et silhouettes des quatre mondes, portraits et gardiens. Contrôler recadrages et densités sur les surfaces réelles.
- Examiner les icônes de sport par catégorie et le centre optique à petite taille. Le JSON recense les associations du catalogue hors ligne.
- Vérifier les surfaces à 320/360/390/768/1280, police 200 %, états vides, chargement, erreur et hors ligne. Confirmer clavier et TalkBack selon plateforme.
- Documenter la recette Samsung et les captures manquantes. Les champs de capture restent vides jusqu’à ce qu’une preuve soit disponible.

Examen des sources dans `docs/V13_ASSET_SOURCE_REVIEW.md`.
