"""La page qui montre les huit bâtiments. Elle ne montre que les images déjà calculées : on peut la relancer après chaque bâtiment.

usage : page.py dossier [nom …]        les noms : ne montrer que ces bâtiments ; lit travail/gj-*-fini.png (et travail/gj-poids.json), écrit dossier/index.html et dossier/img/*.webp
"""
import html
import json
import os
import sys

from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, '..', '..', 'atlas-3d'))
from communs import travail

# nom, titre, ce qu'on reconnaît, les trois niveaux, puis (niveau montré, ce qui casse, comment on voit la réparation)
B = [
    ('forge', 'La forge', 'Une grosse cheminée, un foyer ouvert, l’enclume devant. Elle ne change jamais de place.',
     ('On rallume un foyer contre le mur d’une maison tombée. Des planches, des pierres dessus pour que le vent ne les prenne pas.',
      'Le vieux mur est remonté. L’atelier se ferme et l’appentis à charbon s’ajoute à gauche.',
      'Le ruisseau travaille : une roue, un martinet, une seconde cheminée. L’eau arrive du coteau par une auge de bois.'),
     (2, 'La cheminée est tombée à travers le toit.', 'Bardeaux clairs autour du trou. Le haut de la cheminée est en pierre neuve.')),
    ('auberge', 'L’auberge', 'Un toit de chaume bas, une enseigne à la chope, des tables dehors.',
     ('Une seule salle. Les voyageurs dorment à côté, sous une toile tendue entre les murs d’une ruine.',
      'La ruine est devenue une aile, avec des chambres, une galerie et un escalier.',
      'Un porche où passe une charrette, un colombier sur le toit, une treille au-dessus des tables. La première salle n’a pas bougé.'),
     (2, 'Le toit de l’aile est percé. Bardeaux et chevrons sont tombés au pied du mur.', 'Un carré de bardeaux neufs, et l’échelle du couvreur encore appuyée au mur.')),
    ('tour', 'La tour de guet', 'Haute, étroite en bas, large en haut. On la voit de tout le village.',
     ('Quatre troncs, une plate-forme, un toit d’écorce. Une semaine de travail.',
      'Une vieille souche de pierre, trouvée dans l’herbe, porte une chambre de bois et une cloche.',
      'La pierre monte, la galerie fait le tour, un grand feu brûle sous une lanterne. Les troncs du début portent les coins de la galerie.'),
     (2, 'La rambarde a cédé et le toit est crevé.', 'Garde-corps en bois clair, solives doublées et bridées de fer.')),
    ('remparts', 'Les remparts', 'Bois, puis pierre, puis pierre et fer. Le linteau de la première porte est encore là.',
     ('Des pieux taillés en pointe et une porte de planches.',
      'Un vrai mur de pierre. Là où la pierre a manqué, on a gardé les pieux.',
      'Une porte fortifiée, une herse, des ancres de fer, un chemin de ronde.'),
     (2, 'Une brèche. Les pierres ont roulé dehors.', 'Pierres claires au milieu des vieilles, et l’échafaudage pas encore démonté.')),
    ('ecurie', 'L’écurie', 'Un fenil, une poulie, des portes coupées en deux. Le bai passe la tête, le gris broute devant.',
     ('Deux stalles sous des planches, un enclos, une meule de foin.',
      'Une vraie grange. Le foin monte par la poulie. L’abri du début est resté contre elle.',
      'Une remise aux chariots ferme la cour. Sur le toit, un cheval de fer montre le vent.'),
     (2, 'Le coin du toit est tombé avec sa poutre, juste devant une porte.', 'Bardeaux, sablière et battant neufs, bien plus clairs que le reste.')),
    ('infirmerie', 'L’infirmerie', 'La vieille chapelle, son mur à cloche, des herbes partout.',
     ('Une moitié de toit, une toile sur l’autre. On soigne dehors, près du chaudron.',
      'Le toit est complet et la cloche revenue. Une galerie abrite les herbes qui sèchent, avec un jardin de simples.',
      'Une serre de verre et une petite maison de bains, avec sa vapeur.'),
     (3, 'Une branche est tombée sur la serre. Des vitres manquent.', 'Des montants neufs. Faute de verre, quelques carreaux sont en toile huilée.')),
    ('taniere', 'La tanière du renard', 'Tout est à la taille d’un renard. Un adulte doit se baisser.',
     ('Une souche, un trou entre deux racines, une petite porte.',
      'Une butte avec une porte ronde, une cheminée minuscule et des obstacles pour jouer.',
      'Une tourelle d’osier, un pont de rondins et un perchoir d’où il surveille tout.'),
     (2, 'La porte est arrachée et le petit mur s’est ouvert.', 'Pierres neuves à droite, planches neuves dans la porte.')),
    ('marche', 'Le marché', 'Des auvents rayés, un grand toit à quatre pans, des étals bien garnis.',
     ('Deux étals sous une toile, un fanion quand c’est ouvert.',
      'Une halle de bois. Le premier étal est resté devant.',
      'Une grande halle sur piles de pierre, un bandeau vitré qui éclaire la nuit, une fontaine et la balance du village.'),
     (2, 'Un étal renversé, des pommes partout, un poteau cassé, le toit percé.', 'Une pièce cousue sur la toile, un poteau à moitié neuf, des bardeaux clairs.')),
]

CSS = """
:root,:root[data-theme]{color-scheme:dark;--nuit:#0f1e2b;--encre:#eaf1f3;--doux:#a9bfca;--trait:#2a4152;--vif:#f2c98a}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--nuit);color:var(--encre);font:16.5px/1.5 Archivo,system-ui,sans-serif;overflow-x:clip}
img{display:block;width:100%;height:auto}
h1,h2,h3{line-height:1.05;margin:0;text-wrap:balance}
h1,h2{font-stretch:88%;font-weight:750;letter-spacing:-.01em}
h1{font-size:clamp(34px,5vw,52px)}h2{font-size:clamp(32px,4.2vw,46px)}h3{font-size:19px;font-weight:650}
p{margin:0;max-width:64ch;text-wrap:pretty}figure{margin:0}
.b{padding:clamp(36px,5vw,72px) max(16px,calc((100vw - 1240px)/2))}
@media(min-width:760px){.b{padding-inline:max(32px,calc((100vw - 1240px)/2))}}
.e{border-top:1px solid var(--trait)}
.e>p{margin:12px 0 24px;font-size:18px;color:var(--doux)}
header.b{padding-top:clamp(24px,3vw,44px);padding-bottom:clamp(24px,3vw,44px)}
header p{margin:10px 0 18px;font-size:18px;color:var(--doux)}
.vue{position:relative;aspect-ratio:4/3;overflow:hidden;background:#0a151f}
.vue img{position:absolute;inset:0;opacity:0;transition:opacity .5s}.vue img.on{opacity:1}
.choix{display:flex;flex-wrap:wrap;gap:10px 24px;padding-top:14px}
.choix div{display:flex}
button{font:650 16px/1 Archivo,system-ui,sans-serif;min-height:44px;padding:0 18px;border:1px solid #4a6a7e;background:none;color:var(--encre);cursor:pointer}
.choix button+button{border-left:0}
button[aria-pressed=true]{background:var(--vif);border-color:var(--vif);color:#1a1409}
button:focus-visible,.z:focus-visible{outline:3px solid var(--vif);outline-offset:3px}
nav{display:flex;gap:4px 22px;overflow-x:auto;padding-block:10px;border-top:1px solid var(--trait)}
nav a{flex:none;color:var(--encre);text-decoration-color:#4a6a7e;text-underline-offset:5px;padding:11px 0}
.trois,.duo{display:grid;gap:22px clamp(6px,1vw,14px)}
@media(min-width:640px){.trois{grid-template-columns:repeat(3,minmax(0,1fr))}.duo{grid-template-columns:repeat(2,minmax(0,1fr))}}
.duo{margin-top:28px}
.z{display:block;width:100%;padding:0;border:0;min-height:0;cursor:zoom-in}
figcaption{padding-top:9px;font-size:15.5px;color:var(--doux)}figcaption b{display:block;color:var(--encre);font-size:17px;font-weight:650}
.duo:empty{display:none}
dialog{border:0;padding:0;background:#08121a;max-width:100vw;max-height:100dvh;width:100vw;height:100dvh;margin:0}
dialog img{width:100%;height:100%;object-fit:contain;cursor:zoom-out}dialog::backdrop{background:#08121a}
dialog button{position:absolute;right:12px;top:12px;background:#0f1e2bdd}
.barres{display:grid;gap:10px;margin:22px 0;max-width:820px}
.barres div{display:grid;grid-template-columns:minmax(0,15em) minmax(0,1fr) 5em;gap:12px;align-items:center}
.barres i{display:block;height:18px;background:var(--vif)}.barres b{text-align:right;font-variant-numeric:tabular-nums}
@media(max-width:560px){.barres div{grid-template-columns:minmax(0,1fr) 5em}.barres i{grid-column:1/-1;grid-row:2}}
ul{margin:0;padding-left:1.1em;max-width:68ch}li+li{margin-top:8px}
footer{color:var(--doux);border-top:1px solid var(--trait);font-size:15px}
@media(prefers-reduced-motion:reduce){.vue img{transition:none}}
"""

JS = """{
const v=document.querySelector('.vue'),d=document.querySelector('dialog'),g=d.querySelector('img');
if(v){const e={niveau:v.dataset.niveau,heure:'jour'};
const pose=()=>{v.querySelectorAll('img').forEach(i=>i.classList.toggle('on',i.id===`v-${e.niveau}-${e.heure}`));
document.querySelectorAll('.choix button').forEach(b=>b.setAttribute('aria-pressed',e[b.dataset.k]===b.dataset.v))};
document.querySelectorAll('.choix button').forEach(b=>b.addEventListener('click',()=>{e[b.dataset.k]=b.dataset.v;pose()}));pose()}
document.querySelectorAll('.z').forEach(z=>z.addEventListener('click',()=>{const i=z.querySelector('img');g.src=i.src;g.alt=i.alt;d.showModal()}));
d.addEventListener('click',()=>d.close());
}"""


def image(nom, dossier, larg, q=84):
    f = travail(f'gj-{nom}-fini.png')
    if not os.path.exists(f):
        return None
    s = os.path.join(dossier, 'img', nom + '.webp')
    if not os.path.exists(s) or os.path.getmtime(s) < os.path.getmtime(f):
        im = Image.open(f).convert('RGB')
        im.resize((larg, round(im.height * larg / im.width)), Image.LANCZOS).save(s, 'WEBP', quality=q, method=6)
    return 'img/' + nom + '.webp'


def figure(nom, dossier, titre, texte, alt):
    s = image(nom, dossier, 1200)
    t = f'<figcaption><b>{titre}</b>{texte}</figcaption>'
    if not s:
        return ''
    return f'<figure><button class="z" aria-label="Agrandir : {html.escape(alt)}"><img src="{s}" width="1200" height="960" loading="lazy" alt="{html.escape(alt)}"></button>{t}</figure>'


def poids():
    f = os.path.join(ICI, 'poids.html')
    return open(f).read() if os.path.exists(f) else ''


def main(dossier, *noms):
    os.makedirs(os.path.join(dossier, 'img'), exist_ok=True)
    V = [(k, a, image(f'village-{k}-{a}', dossier, 1600)) for k in (1, 3) for a in ('jour', 'nuit')]
    vues = ''
    if all(s for *_, s in V):
        vues = '<div class="vue" data-niveau="3">' + ''.join(f'<img id="v-{k}-{a}"{" class=on" if (k, a) == (3, "jour") else ""} src="{s}" width="1600" height="1200" alt="Le village au niveau {k}, {"le jour" if a == "jour" else "la nuit"}">' for k, a, s in V) + '</div>'
        vues += '<div class="choix"><div role="group" aria-label="Niveau"><button data-k="niveau" data-v="1">Niveau 1</button><button data-k="niveau" data-v="3">Niveau 3</button></div><div role="group" aria-label="Heure"><button data-k="heure" data-v="jour">Le jour</button><button data-k="heure" data-v="nuit">La nuit</button></div></div>'
    S = []
    pret = [b for b in B if (not noms or b[0] in noms) and all(os.path.exists(travail(f'gj-{b[0]}-{i}-matin-fini.png')) for i in (1, 2, 3))]
    for nom, titre, quoi, niv, (k, casse, repare) in pret:
        n = titre.replace('L’', 'l’').replace('La ', 'la ').replace('Le ', 'le ').replace('Les ', 'les ')
        S.append(f'<section class="b e" id="{nom}"><h2>{titre}</h2><p>{quoi}</p><div class="trois">'
                 + ''.join(figure(f'{nom}-{i + 1}-matin', dossier, f'Niveau {i + 1}', t, f'{titre}, niveau {i + 1}') for i, t in enumerate(niv))
                 + '</div><div class="duo">' + figure(f'{nom}-{k}-abime-matin', dossier, 'Abîmé', casse, f'{titre}, niveau {k}, abîmé') + figure(f'{nom}-{k}-repare-matin', dossier, 'Réparé', repare, f'{titre}, niveau {k}, réparé') + '</div></section>')
    p = poids()
    reste = [b[1].lower() for b in B if b not in pret]
    suite = f'<section class="b e"><h2>La suite se calcule</h2><p>Il manque encore : {", ".join(reste)}, et les états abîmés et réparés.</p></section>' if reste else ''
    nav = '<nav class="b" style="padding-block:6px" aria-label="Bâtiments">' + ''.join(f'<a href="#{b[0]}">{b[1]}</a>' for b in pret) + ('<a href="#poids">Le poids</a>' if p else '') + '</nav>'
    page = f"""<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8">
<title>Bâtiments du village</title>
<meta name="claude:search" content="Planches des huit bâtiments du village dans le grand jeu de TITAN : tour de guet, remparts, auberge, forge, écurie, infirmerie, tanière du renard et marché. Chacun est montré à trois niveaux, puis abîmé et réparé, dans une vallée au bord d'un lac. Images réalistes calculées avec Blender, page sombre et bleue, vue du village de jour et de nuit à basculer.">
<meta name="viewport" content="width=device-width">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@75..110,400..800&display=swap">
<style>{CSS}</style></head><body>
<header class="b"><h1>Le village grandit, bâtiment par bâtiment</h1><p>Huit bâtiments, trois niveaux chacun. Ce qui existait au début reste visible jusqu’à la fin.</p>{vues}</header>
{nav}
{''.join(S)}
{suite}
{p}
<footer class="b"><p>Toutes les images sont calculées par des scripts (Blender), sans texture ni image extérieure. Aucune n’est générée par une IA. Rien n’est dans l’application : ce sont des propositions.</p></footer>
<dialog aria-label="Image agrandie"><img alt=""><button>Fermer</button></dialog>
<script>{JS}</script>
</body></html>"""
    open(os.path.join(dossier, 'index.html'), 'w').write(page)
    print(len(pret), 'bâtiments,', len(os.listdir(os.path.join(dossier, 'img'))), 'images')


if __name__ == '__main__':
    main(*sys.argv[1:])
