// Maïa : musicienne, vingt ans. Elle entend du rythme partout et ne finit pas ses chansons.
export default {
  id: "maia",
  mot: `J’ai suivi la route en jouant, et elle s’arrêtait chez vous.

Il me manque la fin d’une chanson. Elle est peut-être par ici.`,
  lettres: [
    ["la-musique-te-suivra", "fois-danse", "tendre", false, `Tu as dansé {n} fois depuis {mois}.

Moi, je joue, mais je ne danse pas. Quand on tient l’instrument, on regarde les pieds des autres. Il y a des gens qui arrivent un peu avant la note, et des gens un peu après. J’attends les uns, je rattrape les autres.

Si tu danses ici un jour, ne t’occupe pas de la musique. C’est moi qui te suivrai.`],
    ["onze-couplets", "an-maia", "tendre", false, `Un an ici, depuis le {date}, et je n’ai toujours pas fini ma chanson.

J’ajoute un couplet quand quelqu’un arrive. J’en change un quand quelqu’un change. Le tien, je l’ai recommencé quatre fois. Dans le premier, je décrivais ton allure sans l’avoir jamais vue.

Maintenant, il n’y a plus que deux lignes. Je les chante souvent.`],
    ["l-air-de-rien", "repos", "drole", true, `Tu te reposes, alors j’ai fait pareil. J’ai posé le luth sur une chaise.

Au bout d’une heure, quelque chose jouait encore. Une toile dans le vent, un seau qu’on pose, quelqu’un qui tousse. J’ai tout noté.

C’est mon meilleur morceau, et je n’y suis pour rien.`],
    ["grenouille", "depuis-moi", "drole", true, `Tu as fait {n} séances depuis que je suis là, et je voudrais le mettre dans une chanson.

J’ai cherché une rime tout l’après-midi. J’ai trouvé « grenouille ». Ça ne rime pas, mais elle est arrivée pendant que je cherchais, alors je la garde.

Le refrain parle donc de toi et d’une grenouille. Tout le village le chante déjà.`],
    ["le-la", "moulin-tourne", "drole", true, `Le moulin tourne, et il joue faux. Il grince sur une seule note : un la, un peu trop bas.

Tomaz voulait mettre de la graisse. Je l’ai supplié d’attendre. Tout le village s’est accordé dessus sans le savoir : Lison chante dans ce ton-là, Thaïs tape dans ce ton-là.

S’il le répare, on sonnera tous faux.`, { avec: ["tomaz", "lison", "thais"] }],
    ["la-berceuse", "fois-course", "tendre", false, `Tu as couru {n} fois depuis {mois}. J’ai voulu écrire une musique de course.

J’ai mis des notes partout, très vite, et ça ne ressemblait à rien. Alors je me suis assise au bord du chemin pour écouter quelqu’un courir.

Un pas, un pas, un souffle. Un pas, un pas, un souffle. Je l’ai joué le soir, doucement. Nine s’est endormie.`, { avec: ["nine"] }],
    ["le-soufflet", "fois-rameur", "tendre", false, `{N} séances de rameur depuis {mois}. Je me suis fait expliquer : on tire, on revient, on tire, on revient.

Un soir, dans une ville, j’ai entendu un accordéon. C’était pareil. Tout le monde regardait les doigts. Moi, je regardais le soufflet. C’est quand il revient que la musique respire.

Depuis, dans une chanson, c’est toujours le retour que j’attends.`],
    ["la-corde", "fois-equipe", "tendre", false, `{N} séances en équipe depuis {mois}. Moi, j’ai joué dans un orchestre, une fois. On était six.

Au début, chacun jouait plus fort pour qu’on l’entende. C’était affreux. Puis quelqu’un a cassé une corde. Tout le monde a joué doucement, le temps qu’il la remplace.

C’est le plus beau moment de la soirée. Je ne me souviens pas du reste.`],
  ],
};
