# L'atelier des sons de l'attaque

`fabriquer.py` assemble les 87 sons à partir d'enregistrements libres, `mesurer.py` les contrôle tels qu'un lecteur les décode, `ranger.py` les pose dans
`../../sons-attaque/` avec `sons.json` et le registre. Il faut Python (numpy, scipy), ffmpeg et fluidsynth.

```
export SOURCES=/dossier/des/sources
python3 fabriquer.py sortie            # une minute ; « python3 fabriquer.py sortie tour » ne refait que la tour
python3 mesurer.py sortie --tout
python3 ranger.py sortie
```

`SOURCES` contient, hors du dépôt :

| Dossier | Origine |
|---|---|
| `kn/` | `public/sounds` du paquet npm `game-sound-effects` 0.2.6. Seuls les dossiers de Kenney servent : le paquet ne dit pas qui a fait les autres |
| `sp/` et `npm/supersonic-scsynth-samples/` | paquet npm `supersonic-scsynth-samples` 0.107.2 |
| `fd/` | les sons du paquet Ubuntu `freedoom` 0.13.0-1, sortis par `python3 wad.py freedoom2.wad fd` |
| `banque.sf3` | paquet Ubuntu `musescore-general-soundfont-small` 0.2.1-1 |
| `deb/x/` | les deux paquets Ubuntu dépliés, pour recopier leurs licences |

Freesound, OpenGameArt, Kenney et Sonniss refusent les agents automatiques (robots.txt ou erreur 403) : rien n'y a été pris directement.
