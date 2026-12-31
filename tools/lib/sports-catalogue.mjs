// Inputs are [label, initial text, parser, minimum, maximum]. All durations are in seconds after parsing.
const val=(label,x,min,max)=>[label,String(x),"decimal",min,max];
const whole=(label,x,min,max)=>[label,String(x),"int",min,max];
const duration=(label,x,min=1,max=359999)=>[label,x,"time",min,max];
const distance=x=>val("Distance (km)",x,0.1,500);
const group={
 running:["Course à pied","/journal-course-a-pied","journal de course","Noter ma course"],
 cycling:["Vélo","/suivi-velo","carnet de vélo","Noter ma sortie"],
 trail:["Trail","/progression-sportive","guide de progression","Noter mon trail"],
 swimming:["Natation","/suivi-sportif","guide multisport","Noter ma nage"],
 triathlon:["Triathlon","/journal-entrainement","journal multisport","Noter mon triathlon"],
 muscu_gym:["Musculation","/carnet-musculation","carnet de musculation","Noter ma séance"]
};
export const hub="/outils-sport";
export const tools=[];
function tool(id,slug,sport,name,title,intro,fields,metric,how,example,question,answer,tip,more){
 const [category,guide,guideName,cta]=group[sport];
 tools.push({id,path:"/"+slug,sport,name,title,intro,fields,metric,how,example,question,answer,tip,more,category,guide,guideName,cta});
}
/** A page with a layout of its own: its words are in tool-pages.mjs, only the first calculation is described here. */
const bare=(id,slug,sport,name,fields,metric)=>tool(id,slug,sport,name,"","",fields,metric);
tool("allure","calcul-allure-course","running","Allure de course","Calcul d’allure en course à pied · min/km et km/h",
"Tu viens de courir 8 km en 44 minutes. Retrouve ton rythme au kilomètre et le chrono que donnerait la même allure sur 5 ou 10 km.",
[distance(8),duration("Temps de course","44:00")],"Allure moyenne",
"Ramène la durée en secondes et divise-la par la distance en kilomètres. Le quotient donne le temps nécessaire pour parcourir un kilomètre. La vitesse fait le chemin inverse. Elle indique la distance couverte en une heure.",
"44 minutes font 2 640 secondes. En divisant par huit, tu obtiens 330 secondes par kilomètre, soit 5 minutes 30. Sur 10 km, ce rythme donne 55 minutes.",
"Pourquoi 5,5 minutes ne font-elles pas 5 min 50 ?",
"La partie décimale vaut une fraction de minute. Une demi-minute vaut trente secondes. Les équivalences sur 5 et 10 km supposent que le rythme reste constant, même sur une distance plus longue.",
"Pour comparer deux sorties, garde la même convention pour les arrêts au feu et note le parcours.","passages record tapis");
bare("passages","temps-passage-course","running","Temps de passage",[distance("21,0975"),duration("Chrono visé","1:45:00"),whole("Un repère tous les (km)",5,1,25)],"Allure cible");
tool("fractionne","calcul-seance-fractionne","running","Séance de fractionné","Fractionné · calcul du temps et de la distance",
"Combien de temps réserver à une série de 400 m ? Additionne les efforts et les récupérations entre les répétitions, sans compter une pause après la dernière.",
[whole("Répétitions",8,2,100),whole("Distance par effort (m)",400,10,20000),duration("Chrono par effort","01:45",1,7200),duration("Récupération","01:00",0,3600)],"Durée du bloc",
"Multiplie le nombre de répétitions par la durée d’un effort. Ajoute ensuite une récupération par intervalle entre les départs, donc une de moins que le nombre de répétitions. La distance rapide ne comprend que les fractions.",
"Huit fois 400 m représentent 3,2 km rapides. Huit efforts de 1 min 45 durent 14 minutes. Avec sept récupérations d’une minute, le bloc se termine après 21 minutes.",
"Et si je récupère en trottinant ?",
"Le temps de récupération compte dans le bloc, que tu marches ou que tu coures. Ajoute séparément les mètres de récupération, l’échauffement et le retour au calme pour retrouver la distance totale de ta montre.",
"Dans ton journal, distingue le chrono des fractions de l’allure moyenne de toute la séance.","piste allure");
bare("piste","temps-tour-piste","running","Temps au tour",[whole("Distance cible (m)",5000,100,100000),duration("Objectif","22:30"),whole("Longueur du tour (m)",400,50,5000)],"Chrono par tour");
bare("tapis","distance-tapis-course","running","Distance sur tapis",[val("Vitesse de départ (km/h)",6,0.1,40),duration("Premier bloc","10:00"),val("Deuxième vitesse (km/h)",12,0.1,40),duration("Deuxième bloc","20:00")],"Distance totale");
tool("ftp","calcul-ftp-watts-kg","cycling","FTP et watts par kilo","Calcul FTP vélo sur 20 minutes et watts par kilo",
"À partir de la puissance moyenne d’un test de vingt minutes, estime ta FTP et distingue les watts par kilo du test de ceux du seuil estimé.",
[val("Moyenne sur 20 min (W)",240,1,2500),val("Masse du cycliste (kg)",75,10,400)],"FTP estimée",
"La convention du test de vingt minutes retient 95 % de la puissance moyenne mesurée pendant le bloc. Divise cette estimation par la masse du cycliste, sans le vélo, pour obtenir sa valeur relative.",
"Avec 240 W pendant vingt minutes, le calcul donne 228 W. Pour 75 kg, cela correspond à 3,04 W/kg au seuil estimé, contre 3,20 W/kg sur le bloc mesuré.",
"Puis-je entrer les vingt meilleures minutes d’une sortie tranquille ?",
"Le coefficient est lié à un protocole de test. Une moyenne de balade, un pic, une puissance normalisée ou le résultat d’un test progressif ne sont pas interchangeables. L’estimation peut différer du seuil réel selon le profil et les conditions.",
"Ajoute le protocole et le matériel dans ta note. Compare deux tests effectués dans des conditions proches.","braquet vam");
bare("braquet","calcul-braquet-velo","cycling","Braquet et cadence",[whole("Plateau (dents)",34,10,100),whole("Pignon (dents)",28,8,90),whole("Tour de roue (mm)",2100,500,3500),whole("Cadence (tr/min)",80,1,250)],"Vitesse théorique");
tool("pente","calcul-pente-pourcentage","cycling","Pente en pourcentage","Calcul de pente en % et en degrés avec le dénivelé",
"Une montée de 80 m sur un kilomètre horizontal donne-t-elle 8 % ou 8 degrés ? Compare les deux mesures et la longueur directe de la rampe.",
[val("Gain d’altitude (m)",80,0,10000),val("Distance horizontale (m)",1000,1,500000)],"Pente moyenne",
"Divise le gain d’altitude entre le pied et le sommet par la distance horizontale dans la même unité. Multiplie par cent pour le pourcentage. L’arc tangente du rapport donne l’angle, converti ici en degrés.",
"Avec 80 m de gain et 1 000 m horizontaux, le rapport vaut 0,08. La pente est de 8 % pour un angle d’environ 4,57 degrés. La ligne droite inclinée mesure près de 1 003 m.",
"Est-ce que je peux utiliser le kilométrage de mon compteur ?",
"Un compteur suit le sol. La projection horizontale est plus courte sur une pente. Sur un tracé irrégulier, la différence d’altitude entre les extrémités ne vaut pas nécessairement le cumul des montées. Ce calcul ne donne pas le passage le plus raide.",
"Pour comparer deux côtes, note les points de départ et d’arrivée du segment mesuré.","vam braquet");
tool("moyenne","vitesse-moyenne-pauses","cycling","Vitesse et pauses","Vitesse moyenne à vélo avec et sans pauses",
"Ta montre affiche une vitesse plus élevée que celle déduite de l’heure de retour ? Sépare le temps roulé des arrêts et mesure leur effet sur la moyenne.",
[distance(60),duration("Temps en mouvement","2:00:00"),duration("Arrêts cumulés","15:00",0)],"Moyenne pauses comprises",
"La distance divisée par les heures réellement roulées donne la moyenne en mouvement. En ajoutant le temps des pauses au dénominateur, tu obtiens la moyenne sur toute la sortie, utile pour estimer une heure de retour.",
"Sur 60 km parcourus en deux heures de selle, le compteur indique 30 km/h. Un quart d’heure à la fontaine ramène la moyenne globale à 26,67 km/h. Les deux chiffres décrivent la même sortie.",
"Que faire si la pause automatique est activée ?",
"Vérifie si ta montre donne le temps écoulé ou le temps en mouvement. Si tu ne connais que la durée totale, retire les pauses avant de remplir le premier champ de temps pour éviter de les compter deux fois.",
"Précise la convention utilisée quand tu compares une sortie en ville à un trajet sans arrêt.","braquet tri");
tool("vam","vitesse-ascensionnelle","trail","Vitesse ascensionnelle","Vitesse ascensionnelle · calcul en mètres par heure",
"Combien de temps prévoir pour la prochaine montée ? Calcule ta vitesse verticale à partir du dénivelé positif et du chrono d’une ascension connue.",
[whole("Montée mesurée (m D+)",450,1,30000),duration("Temps de montée","36:00"),whole("Prochaine montée (m D+)",600,1,30000)],"Vitesse verticale",
"Divise les mètres de montée par le nombre d’heures passées à monter. Pour obtenir un temps de passage sur un autre dénivelé, divise la nouvelle hauteur par cette vitesse verticale.",
"Gravir 450 mètres en 36 minutes revient à monter à 750 mètres par heure. Dans les mêmes conditions, 600 mètres de montée prendraient 48 minutes. Le calcul fonctionne aussi sur un col à vélo.",
"Faut-il inclure la descente ?",
"Pour estimer une ascension isolée, chronomètre uniquement la montée. Une randonnée complète, avec des replats et des descentes, donne une autre mesure. Une pente plus raide, le terrain, la météo ou l’altitude peuvent rendre la projection peu réaliste.",
"Note si le sentier est roulant ou technique. Le même dénivelé sur un pierrier et un chemin forestier se compare mal.","barriere pente");
bare("barriere","barriere-horaire-trail","trail","Barrière horaire",[distance(12),duration("Délai restant","2:00:00"),duration("Pauses et marge prévues","12:00",0)],"Allure moyenne à tenir");
bare("natation","allure-natation-100m","swimming","Allure aux 100 m",[whole("Distance nagée (m)",800,25,100000),duration("Temps de nage","16:00")],"Allure de nage");
bare("bassin","longueurs-piscine","swimming","Longueurs de piscine",[whole("Objectif (m)",1000,1,100000),val("Longueur du bassin (m)",25,5,150)],"Pour atteindre la distance");
tool("tri","calcul-temps-triathlon","triathlon","Chrono de triathlon","Calcul du temps en triathlon avec les deux transitions",
"Additionne ta nage, ton vélo, ta course et les deux changements de discipline. Le résultat donne aussi l’instant où tu commenceras à courir.",
[duration("Nage complète","15:00"),duration("Transition T1","02:00",0),distance(20),val("Moyenne vélo (km/h)",30,0.1,150),duration("Transition T2","01:00",0),distance(5),duration("Allure à pied par km","05:00",1,7200)],"Chrono total",
"La natation est saisie comme un temps complet. La durée du vélo est la distance divisée par la vitesse. Pour la course à pied, multiplie les kilomètres par les secondes au kilomètre. Ajoute séparément les deux transitions.",
"Quinze minutes de nage, deux de transition, 20 km à 30 km/h, une minute de transition et 5 km à 5 minutes au kilomètre donnent 1 h 23. Le départ à pied intervient après 58 minutes.",
"Comment simuler un parcours différent ?",
"Modifie les distances et adapte le temps de nage à la longueur prévue. Les allures restent indépendantes dans ce calcul. Il ne simule ni la fatigue en sortie de vélo, ni les conditions de l’épreuve.",
"Compare les temps intermédiaires au résultat final et garde une note sur la transition qui a pris le plus de temps.","natation moyenne");
tools.at(-1).fields[2][0]="Vélo (km)";
tools.at(-1).fields[5][0]="Course (km)";
bare("force","calcul-1rm-musculation","muscu_gym","Maximum sur une répétition",[val("Charge totale (kg)",60,0.01,1500),whole("Répétitions réalisées",6,1,10)],"1RM estimé");
tool("record","comparer-chronos","running","Comparer deux chronos","Comparer deux chronos · gain de temps et de vitesse",
"Sur une même distance, mesure les secondes gagnées ou perdues. Compare la variation du temps à celle de la vitesse pour lire correctement ta progression.",
[distance(10),duration("Premier chrono","50:00"),duration("Nouveau chrono","45:00")],"Écart sur la distance",
"La différence de temps se calcule en secondes. Pour la variation relative, divise la différence par le premier chrono. La vitesse étant inversement proportionnelle au temps sur une distance fixe, son évolution utilise le rapport inverse.",
"Un 10 km couru en 45 minutes au lieu de 50 représente cinq minutes gagnées. Le temps baisse de 10 %, mais la vitesse augmente de 11,11 %. Le nouvel effort se court à 4 min 30 par kilomètre.",
"Deux records sont-ils toujours comparables ?",
"Un parcours en descente, un arrêt au feu ou une pause automatique changent le résultat. Garde des conditions et une distance proches. Le calcul ne corrige ni le vent, ni le dénivelé, ni les différences de mesure GPS.",
"Rouvre la séance correspondant à ton record puis vérifie la distance exacte avant de comparer les allures.","allure passages");
