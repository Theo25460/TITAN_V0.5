# Product Evolution II : maquettes et prototypes de conception

Rien ici n'est branché à l'application, à Supabase ou au site publié. Les personnes, séances et chiffres affichés sont fictifs.

- `maquettes/` : captures des écrans proposés.
- `prototype/` : écrans HTML isolés. `jeu.html` est jouable du début à l'ouverture de la première porte. À servir par un serveur
  statique local (`npx serve prototype`), aucun appel réseau.
- `chaine-3d/` : scripts Blender (`bpy` 5.2) et Python qui calculent la carte, les scènes, les objets et les personnages. Aucune
  image n'est générée par une IA d'image. Corps : MakeHuman / MPFB2 (CC0), chemin donné par `MPFB2_DATA`. Reliefs : Terrain Tiles
  (attributions des sources à reprendre dans l'application). Fichiers de travail (relief, scènes `.blend`) non versionnés.
- `economie/` : simulation d'une année (`node economie/sim.mjs`), exploration complète des épreuves (`node economie/solve.mjs`) et
  robot qui joue la région (`robot.mjs`, prototype servi sur le port 8802).
