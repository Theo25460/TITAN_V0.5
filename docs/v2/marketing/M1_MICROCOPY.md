# M1 — Registre de microcopy et des CTA

État : **N** = nouveau en M1, **M** = modifié en M1, **C** = conservé (B2). Chaque libellé dit ce qu'il ouvre ; aucun bouton d'exploration n'ouvre une inscription.

| Lieu | Libellé | État | Intention | Destination / effet | Source |
|---|---|---|---|---|---|
| Accueil, héros, primaire | « Commencer · 2 minutes » | C | Action utile immédiate | `/onboarding` | `tools/build-public-site.mjs` |
| Accueil, héros, secondaire | « Essayer un exemple » (remplace « Voir comment ça marche ») | M | Voir la valeur avant tout engagement | `#essayer` | idem |
| Accueil, sous-titre du héros | « Gratuit · Site sans publicité · Sans carte bancaire · Essai sans compte » | C | Réassurance factuelle | — | idem |
| Aperçu, surtitre | « Essayer sans compte » | N | Annoncer la condition avant l'effort | — | `tools/lib/m1-preview.mjs` |
| Aperçu, titre (accueil) | « Choisis un sport. Vois ce que TITAN en fait. » | N | Invitation à une interaction simple | — | idem |
| Aperçu, titre (page sport) | « Une séance de {sport} en exemple, avant de t'inscrire. » | N | Continuité avec l'intention de recherche | — | idem |
| Aperçu, chapeau | « Un exemple, pas ta séance : ni compte, ni e-mail, ni enregistrement. Tu vois ce que TITAN garde et ce qu'il en tire, puis tu décides. » | N | Mode démo explicite | — | idem |
| Aperçu, étiquette de carte | « Exemple · données fictives · rien n'est enregistré » | N | Ne jamais confondre exemple et séance réelle | — | idem |
| Aperçu, interrupteur | « Voir aussi la couche aventure » · « Facultative : le suivi fonctionne pleinement sans elle. » | N | RPG en second niveau | Montre l'estimation | idem |
| Aperçu, XP | « ≈ {n} XP estimés pour {m} min d'effort {ressenti}. … Le calcul officiel est fait par le serveur, avec les mêmes plafonds pour tous ; un exemple ne rapporte rien. » | N | Lien effort → progression sans faux gain | — | idem (`js/core/effort.js`) |
| Aperçu, records | « Premier repère : la prochaine séance comparable dira si tu le bats. » | N | Pas de record inventé | — | idem |
| Aperçu, CTA | « Enregistrer une vraie séance de {sport} » | N | Passage explicite de l'exemple au réel | `/onboarding?sport={id}` | idem |
| Aperçu, mention | « Sans compte : ta séance reste sur cet appareil, et tu pourras la rattacher à un compte gratuit plus tard. Déjà inscrit ? Se connecter » | N | Statut et alternative honnête | `/login?next=/training?sport={id}` | idem |
| Page sport, CTA primaire | Libellé de la page (« Commencer », « Commencer mon journal »…), désormais avec le sport de la page | M | Garder l'intention | `/onboarding?sport={id}` | `tools/build-public-docs.mjs` |
| Page sport, CTA secondaire | « Voir un exemple » | N | Démonstration | `#essayer` | idem |
| Premier écran, statut | « Mode découverte, sans compte : tes séances restent sur cet appareil et pourront rejoindre un compte plus tard. J'ai déjà un compte » | M (déplacé dans la première vue) | Savoir quand on est en démo / en local | `/login?next=…` | `js/app/onboarding.js` |
| Premier écran, intention | « Saisir ma séance · {sport} » | N | Reprise de l'intention | `/training?sport={id}` | idem |
| Premier écran (connecté) | « {N} séance(s) de découverte sur cet appareil. Les ajouter à mon compte depuis le QG : rien n'est ajouté sans ton accord. » | N | Fusion explicite, jamais silencieuse | `/aujourdhui` | idem |
| QG invité | « Mode découverte · tes séances restent sur cet appareil. Créer un compte pour les sauvegarder et les reprendre partout. » | M (retour au QG) | Compte = service qui garde | `/login?mode=signup&next=/aujourdhui` | `js/app/qg.js` |
| Profil invité | « Créer un compte » · « J'ai déjà un compte » | M (retour au QG) | idem | `next=/aujourdhui` | `js/app/profil.js` |
| Profil invité, conservation | « Elles restent sur cet appareil jusqu'à ce que tu les ajoutes à un compte, que tu les effaces ci-dessous ou que ton navigateur efface ses données. Rien n'est envoyé tant que tu n'as pas de compte. » | N | Durée de conservation dite | — | idem |
| Profil invité, effacement | « Effacer la découverte » → « Effacer la découverte ? Tes séances, objectifs et préférences de découverte sont effacés de cet appareil. Ce n'est pas réversible, et rien n'en existe ailleurs. » [Annuler] [Effacer] | N | Contrôle des données | Effacement local, retour à `/` | idem |
| Inscription | « Créer mon compte » ; cases CGU (obligatoire) et statistiques (facultative), **aucune pré-cochée** | C | — | `next` respecté (même origine) | `js/app/auth.js` |
| Bandeau GA4 | « Refuser » / « Accepter », même poids | C | Consentement | — | `js/ga4-consent.js` |

Libellés refusés : « Ne perds pas tes séances ! », « Offre limitée », « Rejoins des milliers de sportifs », « Débloque ton XP », « Gagne XP gratuitement ». Ce sont des formes de pression, de chiffre invérifiable ou de faux gain.
