# TITAN — où on en est (9 décembre 2026)

**Ce qui marche et qui est en ligne**
- Le nouveau site est en ligne sur titan-app.fr, et Google peut toujours le lire normalement.
- Les pages ne « partent » plus sur le côté quand on fait défiler au doigt.
- La page d'accueil a un aspect plus sobre.
- La base de données est à jour pour la V2. Une sauvegarde a été faite et vérifiée avant.

**Ce qui est livré**
- **Android** : le fichier définitif `titan-2.0.0-1400-upload.aab`, signé avec ta clé Play, avec les publicités. Il est dans `Downloads\TITAN_E5\release-artifacts\android-play`, avec un `.apk` pour essayer sur ton téléphone.
- **iPhone** : l'app compile et se lance. Les pas sont comptés sur iPhone, et les vraies publicités iPhone sont branchées. Ton certificat Apple et ton profil sont créés.

**Ce que tu dois faire pour publier**
1. **iPhone** : coller les 6 valeurs du dossier `TITAN_ios_signing\A_COLLER_DANS_GITHUB` dans GitHub (Settings › Environments › testflight). Ensuite, je lance le build : il arrive dans TestFlight pour tes essais.
2. **Android** : dans Play Console, choisis Tests internes, dépose l'`.aab` et déclare les publicités.
3. **Essaie sur tes téléphones** : marche (les pas), une séance GPS, une pub de test, un achat de test, « mot de passe oublié ».
4. Si tout va bien, publie toi-même sur les stores, petit à petit.
5. Change le mot de passe de la base dans Supabase : il est passé dans la conversation.
