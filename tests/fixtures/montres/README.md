# De vrais fichiers de montre

Onze fichiers, huit sorties, écrits par de vrais appareils Garmin et Polar : vélo, course, nage en eau libre, yoga. Ils servent à
`tests/vraies-montres.test.mjs`. **Cela ne remplace pas un essai avec une vraie montre** : ni le partage vers TITAN, ni un appareil récent,
ni une autre marque ne sont vérifiés ici.

- `attendu.json` : ce que chaque appareil a écrit (distance, durée, dénivelé, cardio), et la raison de chaque écart avec TITAN.
- `LICENCES.md` : la source et la licence de chaque fichier. Toutes sont des licences MIT.
- Les positions sont inventées, en plein Pacifique : seules les longueurs entre deux points sont vraies. La forme du parcours n'est donc pas
  celle de la personne. Dates déplacées, altitude décalée, numéros de série, titres, profils et champs inconnus vidés.

## S'en servir

- `node tools/montres/banc.mjs` : le tableau montre et TITAN, avec les écarts. Suivi d'un dossier, il lit tes propres fichiers, sans les copier.
- `node tools/montres/anonymiser.mjs sortie.fit tests/fixtures/montres/nom.fit.gz` : prépare un nouveau fichier. L'outil refuse d'écrire s'il
  reste un lieu, une date ou un numéro. Ajouter ensuite ses chiffres dans `attendu.json`.
- Ne jamais déposer l'original, ni un fichier sans licence claire.

## Lire un écart

- **FIT** : aucun écart. TITAN reprend les totaux de la montre. La colonne « trace seule » montre ce qu'il trouverait sans eux : sur la course
  fēnix 2, 139 m de montée au lieu de 64, à cause du tremblement de l'altitude GPS.
- **TCX de Garmin Connect** : la durée d'un tour y contient les pauses. TITAN les retire quand la montre s'est tue plus de vingt secondes sans
  que sa distance avance.
- **GPX** : aucun total n'y est écrit. Distance, durée et dénivelé sont recalculés et peuvent différer. Mieux vaut importer le FIT.
