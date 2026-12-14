# Résultats de la base de départ

Les intitulés ci-dessous proviennent des tests du dépôt. Les 61 cas sont les succès uniques cumulés. Au premier lancement deux scénarios ont échoué avant assertion par absence du fichier axe.min.js. Les suites qg-shortcuts et one-communaute ont ensuite réussi avec axe-core 4.10.2. L’analyse supplémentaire de mise en page emploie la version 4.14.1 et signale A01 et A02, sans contradiction avec ces contrôles plus ciblés.

## Web

Fichiers dans tests/e2e, suffixe .e2e.mjs. Sélection scroll-rails, nav-b1, dialog-return-focus, one-profil-atelier, one-seance-progres, one-entree, one-communaute, qg-shortcuts, one-aventure-live, activation, first-session-confirmation. Lancement par node --test avec un lanceur Chromium local, consentement refusé et trafic tiers bloqué en dehors des réponses synthétiques.

1. activation: free offer separates immediate use from prepared additions at 360px
2. activation: onboarding offers optional adventure before a session without promising a badge at 360px
3. activation: guest recap links directly to signup and keeps the saved session at 360px
4. activation: free offer separates immediate use from prepared additions at 1280px
5. activation: onboarding offers optional adventure before a session without promising a badge at 1280px
6. activation: guest recap links directly to signup and keeps the saved session at 1280px
7. activation: onboarding navigation never covers the sport selection status at 360px
8. activation: onboarding navigation never covers the sport selection status at 390px
9. activation: onboarding navigation never covers the sport selection status at 1280px
10. dialog return: Close restores mobile More after each shell event
11. dialog return: Escape and backdrop dismissal restore the replaced opener
12. dialog return: native restoration without a shell refresh is preserved
13. dialog return: confirmation failure retains retry and success returns to replaced More
14. dialog return: pending confirmation still blocks double action and user cancellation
15. dialog return: onClose can deliberately focus another field
16. dialog return: an onClose callback opening a new dialog keeps its new focus
17. dialog return: a removed logical opener does not send focus elsewhere
18. dialog return: a stable non-navigation opener keeps native focus restoration
19. dialog return: the desktop navigation opener is restored after a sheet API close
20. first real form: granted receipt replaces pending once at 360px
21. first real form: held receipt replaces pending once at 360px
22. first real form: granted receipt replaces pending once at 1280px
23. first real form: held receipt replaces pending once at 1280px
24. flag absent or off: the navigation does not change
25. flag on: Accueil, Journal, Séance, Aventure, Communauté; Profil on the avatar; a Progrès page under Journal
26. Toutes les fonctions: synonyms, honest empty state, three pins at most, shown on the QG
27. a function behind a closed flag is not listed in the directory
28. QG: after « Écarter ce brouillon », the focus lands on the new action, not on the page (critique C-12)
29. QG first view (B1 6.1 and 10.1, R-13): rank, steps of the day, then the whole action of the day, without scrolling
30. aventure: destinations, the world as a scene above the mission, one view at a time, the notebook as objects
31. aventure: a world walked to its end seals its notebook, and its last beacon is a scene of confirmed facts
32. live: three intents told apart before starting, a dark session with large targets, the Camp without a dead button
33. moments: the scene of a new level plays to its end across the redraws of the sheet, then stays still
34. moments: a new level and a record are scenes of what the server confirmed, still with reduced motion, absent before it
35. the spine: the circle on the field, who knocks, one scene featured and the others one tap away, then what happened and the circle
36. a request is answered with one thumb and the page keeps its place; a face opens the friend; a block can be taken back
37. the navigation is drawn without shell.js, from what the device remembers, in the current space
38. a first visit draws the visitor's navigation; the tab bar ends the document once the page is read
39. the pages of Progrès and Séance are links in the page itself, the current one marked, scripts or not
40. TITAN's own « Animations réduites » is on the document before the shell is read
41. QG: the rank is a plate with its crest; nothing leaves a 320 px screen
42. onboarding and sign-in open on the valley, usable at 320 px and on a wide screen
43. Atelier at 320 px: the reserve, collections by real condition, a state in words on every plate, « essayer » that saves nothing
44. Atelier at 390 px: the reserve, collections by real condition, a state in words on every plate, « essayer » that saves nothing
45. Atelier at 1440 px: the reserve, collections by real condition, a state in words on every plate, « essayer » that saves nothing
46. Profil at 320 px: three ways out of the passport, groups one recognises, a drawn switch, the deletion alone
47. Profil at 1440 px: three ways out of the passport, groups one recognises, a drawn switch, the deletion alone
48. TITAN+ at 320 px: the offers in order, the comparison grouped and readable without sideways scroll
49. TITAN+ at 390 px: the offers in order, the comparison grouped and readable without sideways scroll
50. TITAN+ at 1440 px: the offers in order, the comparison grouped and readable without sideways scroll
51. Séance: a sport among 260 is found from the keyboard, families are tabs, and nothing scrolls sideways
52. Séance: the form says its states — last session, offline, a draft found on the device
53. Journal: sessions are on the first screen of a phone and the first-visits note comes after them
54. Records: the relic stands on its plate with the marks beaten this month and what they replaced
55. Carrière: the seven ranks are a ladder — reached, current, to come — and the period does not redraw it
56. Objectifs and Prévoir: where a goal stands is said in words, the week holds on a phone without scrolling sideways
57. shortcuts: nothing is shown until there is a sport to show
58. signed-in and public pages: never wider than the screen, sideways scrolling only in explicit carousels (320/390/430/1440)
59. vertical and diagonal swipes move the page down, never sideways; only a carousel under the finger may slide (390 px, 15° and 45°)
60. a guest who opens a cordée link sees the route, what it asks, what the others will see, and one way in
61. shortcuts: recent sports first, then favourites, at most four, each one opens a session of that sport

## Mobile

Jest en série avec --ci --forceExit et sélection des 18 suites suivantes depuis mobile. 143 assertions de test réussies au sens du compteur Jest. Avertissements de console et fermeture forcée, sans échec déclaré. Aucun test sur émulateur.

- [__tests__/gpsLiveScreen.test.tsx](../../../mobile/__tests__/gpsLiveScreen.test.tsx)
- [__tests__/titanPlusScreen.test.tsx](../../../mobile/__tests__/titanPlusScreen.test.tsx)
- [__tests__/gpsRecordScreen.test.tsx](../../../mobile/__tests__/gpsRecordScreen.test.tsx)
- [__tests__/iosAdSlot.test.tsx](../../../mobile/__tests__/iosAdSlot.test.tsx)
- [__tests__/iosArchitecture.test.ts](../../../mobile/__tests__/iosArchitecture.test.ts)
- [__tests__/healthConnectScreen.test.tsx](../../../mobile/__tests__/healthConnectScreen.test.tsx)
- [__tests__/titanPlusIos.test.tsx](../../../mobile/__tests__/titanPlusIos.test.tsx)
- [__tests__/pedometerIos.test.tsx](../../../mobile/__tests__/pedometerIos.test.tsx)
- [__tests__/adBanner.test.tsx](../../../mobile/__tests__/adBanner.test.tsx)
- [__tests__/atelierScreen.test.tsx](../../../mobile/__tests__/atelierScreen.test.tsx)
- [__tests__/b2Tabs.test.tsx](../../../mobile/__tests__/b2Tabs.test.tsx)
- [__tests__/iosCadence.test.ts](../../../mobile/__tests__/iosCadence.test.ts)
- [__tests__/e3IosHardening.test.tsx](../../../mobile/__tests__/e3IosHardening.test.tsx)
- [__tests__/iosFreeLoop.test.ts](../../../mobile/__tests__/iosFreeLoop.test.ts)
- [__tests__/adsPolicy.test.ts](../../../mobile/__tests__/adsPolicy.test.ts)
- [__tests__/coachOffersIos.test.tsx](../../../mobile/__tests__/coachOffersIos.test.tsx)
- [__tests__/navigationMotion.test.tsx](../../../mobile/__tests__/navigationMotion.test.tsx)
- [__tests__/textAccessibility.test.tsx](../../../mobile/__tests__/textAccessibility.test.tsx)
