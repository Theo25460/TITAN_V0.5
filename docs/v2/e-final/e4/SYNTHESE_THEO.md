# TITAN — Où on en est après E4.1 (une page)

**Verdict : NO GO pour la production, et pas encore de pilote.** Le code des trois missions (Web, Android, iPhone)
est maintenant réuni en une seule version. Elle passe tous les tests automatiques rejoués. Mais plusieurs choses
indispensables n'ont jamais été essayées « pour de vrai », et une partie du travail technique reste à faire.

## Ce qui fonctionne (prouvé par des tests automatiques sur la version réunie)

- Les trois versions réunies sans rien perdre. Les trois désaccords entre missions sont réglés en gardant le meilleur
  des deux.
- Environ 4 700 tests passent : 1 411 sur le site et le serveur, 1 768 sur l'app, 163 sur la base, et 1 352 parcours
  navigateur sur 1 355. Les trois parcours restants échouent par intermittence ; ils sont notés et seront traités.
- Six défauts corrigés. Le plus utile pour les joueurs : sur Android, un très gros journal (10 000 séances) ne remplit
  plus la mémoire de l'app au point d'empêcher la sauvegarde des brouillons.
- Les nouveaux contrôles de paiement Apple et de publicité récompensée ont été relus ligne par ligne. Aucun défaut.

## Ce qui n'a pas été testé « pour de vrai »

E-mail « mot de passe oublié » sur Outlook et iCloud. Achats Play et Apple en test. Publicité de test sur téléphone.
L'app sur ton S23 et sur un iPhone. Relecture humaine de l'anglais et de l'allemand. Pilote avec de vrais sportifs.

## Risques

- **Joueurs qui ne reçoivent pas l'e-mail de mot de passe** : c'est toujours la porte n° 1.
- **Travail technique** : les 417 points ouverts ont tous été repris le 09/12 après-midi. 64 vrais défauts ont été corrigés et testés. 81 étaient déjà réglés, avec la preuve. 23 étaient des vérifications de documents. 252 ont besoin de toi. Plus aucun point technique n'est « en cours ». Le récit des séances live est maintenant traduit en anglais et en allemand ;
  il reste à le faire relire par une personne qui parle chaque langue.
- **Aucun paquet Android ou iPhone** n'a été reconstruit sur cette version : l'environnement de travail ne le permet pas.

## Coûts

0 € dépensé par E4.1. Aucun abonnement, aucun achat, aucune modification de la production.

## Tes actions, dans l'ordre

Le détail est dans `OWNER_CHECKLIST.md` (le temps total dépend de tes accès).
1. Pousser la branche remise et ouvrir une demande de fusion **en brouillon**, sans fusionner.
2. Essai « mot de passe oublié » sur Outlook et iCloud.
3. Construire les versions de test Android et iPhone, puis les essayer sur téléphone.
4. Prendre les décisions écrites listées au § 5.

## Prochaine action exacte

Pousser `integration/e4-candidate` (étape 0 de la check-list), puis relancer une session **Opus** sur `CHECKPOINT.md`
pour le travail technique restant. Fable (E4.2) intervient ensuite pour la contre-expertise. Aucune autorisation de
publication n'est demandée à ce stade.
