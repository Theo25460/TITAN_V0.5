/* Les situations, de la plus rare à la plus courante. rang 1 : un jalon. 2 : un progrès mesuré. 3 : un trait de la séance ou de la semaine.
   4 : le sport, ou le lendemain. 5 : ce qui est toujours vrai. La fonction prend le plus petit rang où l'habitant a quelque chose à dire.
   RARES : TITAN récompense la régularité, jamais le surentraînement. Ces réactions sont tendres, sans admiration, et sortent peu.
   Ajouter une situation : une ligne ici, puis des phrases dans voix/. L'ordre d'ici est celui de PHRASES.md. */
import { AUSSI } from "./sports.mjs";

const APIED = ["course", "trail", "tapis", "marche", "rando"], EN_ROUTE = ["course", "trail", "marche", "rando", "velo"];
const RARES = ["semaine-pleine", "deux-jours", "deux-fois"];
const est = (...genres) => (f) => genres.includes(f.genre);
const sport = (g) => (f) => Boolean(f.recente) && (f.genre === g || AUSSI[f.genre] === g);
const jour = (nom) => (f) => f.nomDuJour === nom && f.age <= 7;
const nouveau = (famille) => (f) => Boolean(f.premierDuSport) && f.famille === famille;

export const SITUATIONS = [
  ["aucune", 1, "Aucune séance encore", (f) => f.aucune],
  ["absence", 1, "Rien depuis deux semaines ou plus", (f) => Boolean(f.absence)],
  ["retour", 1, "Une séance après une longue pause", (f) => Boolean(f.retour) && f.age <= 6],

  ["premiere", 1, "La toute première séance", (f) => f.total === 1],
  ["deuxieme", 1, "La deuxième séance", (f) => f.total === 2],
  ["cap10", 1, "La dixième séance", (f) => f.total === 10],
  ["cap50", 1, "La cinquantième séance", (f) => f.total === 50],
  ["cap100", 1, "La centième séance", (f) => f.total === 100],
  ["premier-5", 1, "Premier 5 km en courant", (f) => f.famille === "course" && f.premiereDe?.(5, 7.5)],
  ["premier-10", 1, "Premier 10 km en courant", (f) => f.famille === "course" && f.premiereDe?.(10, 15)],
  ["premier-semi", 1, "Premier semi-marathon", (f) => f.famille === "course" && f.premiereDe?.(21, 25)],
  ["premier-marathon", 1, "Premier marathon", (f) => f.famille === "course" && f.premiereDe?.(42, 45)],
  ["velo-50", 1, "Première sortie à vélo de 50 km", (f) => f.genre === "velo" && f.premiereDe?.(50, 75)],
  ["velo-100", 1, "Première sortie à vélo de 100 km", (f) => f.genre === "velo" && f.premiereDe?.(100, 130)],
  ["nage-1000", 1, "Premier kilomètre à la nage", (f) => f.famille === "natation" && f.premiereDe?.(1000, 1500)],
  ["premier-course", 1, "Première course", nouveau("course")],
  ["premier-velo", 1, "Premier vélo", nouveau("velo")],
  ["premier-nage", 1, "Première natation", nouveau("natation")],
  ["premier-muscu", 1, "Première musculation", (f) => nouveau("muscu")(f) && f.genre === "muscu"],
  ["premier-yoga", 1, "Premier yoga, Pilates ou étirements", nouveau("yoga")],
  ["premier-grimpe", 1, "Première escalade", nouveau("grimpe")],
  ["premier-sport", 1, "Premier essai d’un autre sport", (f) => Boolean(f.premierDuSport) && !["course", "marche", "velo", "natation", "muscu", "yoga", "grimpe"].includes(f.famille)],

  ["allure-record", 2, "Meilleure allure sur cette distance", (f) => Boolean(f.recordAllure) && est(...APIED)(f)],
  ["longue-course", 2, "Plus longue course", (f) => Boolean(f.plusLoin) && est("course", "trail")(f)],
  ["longue-velo", 2, "Plus longue sortie à vélo", (f) => Boolean(f.plusLoin) && f.genre === "velo"],
  ["longue-marche", 2, "Plus longue marche", (f) => Boolean(f.plusLoin) && f.famille === "marche"],
  ["longue-nage", 2, "Plus longue nage", (f) => Boolean(f.plusLoin) && f.famille === "natation"],
  ["longue-duree", 2, "Plus longue séance d’un sport", (f) => Boolean(f.plusLong)],
  ["charge-record", 2, "Jamais soulevé aussi lourd", (f) => Boolean(f.plusLourd)],
  ["denivele-record", 2, "Jamais autant de montée", (f) => Boolean(f.plusHaut) && est(...EN_ROUTE)(f)],
  ["allure-mieux", 2, "À pied, plus vite que d’habitude", (f) => Boolean(f.plusVite) && est(...APIED)(f)],
  ["velo-vite", 2, "À vélo, plus vite que d’habitude", (f) => Boolean(f.plusVite) && f.genre === "velo"],
  ["nage-vite", 2, "À la nage, plus vite que d’habitude", (f) => Boolean(f.plusVite) && f.famille === "natation"],

  ["semaine-1", 3, "Première séance de la semaine", (f) => f.cetteSemaine && f.dansLaSemaine === 1],
  ["semaine-2", 3, "Deuxième séance de la semaine", (f) => f.cetteSemaine && f.dansLaSemaine === 2],
  ["semaine-3", 3, "Troisième séance de la semaine", (f) => f.cetteSemaine && f.dansLaSemaine === 3],
  ["semaine-pleine", 3, "Cinq séances ou plus dans la semaine", (f) => f.cetteSemaine && f.dansLaSemaine >= 5],
  ["deux-jours", 3, "Deux jours de suite", (f) => f.recente && f.deuxJours],
  ["deux-fois", 3, "Deux séances le même jour", (f) => f.recente && f.deuxFois],
  ["regularite", 3, "Au moins quatre semaines de suite", (f) => f.cetteSemaine && f.semainesDeSuite >= 4],
  ["plusieurs-sports", 3, "Plusieurs sports dans la semaine", (f) => f.cetteSemaine && f.sportsDeLaSemaine >= 2],
  ["retour-sport", 3, "Un sport retrouvé", (f) => f.recente && f.retourSport],
  ["ensemble", 3, "Une séance à plusieurs", (f) => f.recente && f.ensemble],
  ["allure-egale", 3, "Même allure que d’habitude", (f) => Boolean(f.memeAllure) && est(...APIED)(f)],
  ["compte-rond", 3, "Une distance toute ronde", (f) => est(...EN_ROUTE, "tapis")(f) && f.enKm >= 5 && Math.abs(f.enKm / 5 - Math.round(f.enKm / 5)) < 0.0005],
  ["denivele", 3, "De la montée (300 m et plus)", (f) => est(...EN_ROUTE)(f) && f.monte >= 300 && f.monte < 1000],
  ["grand-denivele", 3, "Beaucoup de montée (1 000 m et plus)", (f) => est(...EN_ROUTE)(f) && f.monte >= 1000],
  ["plat", 3, "Un parcours tout plat", (f) => est(...EN_ROUTE)(f) && f.enKm >= 5 && f.pente !== null && f.pente <= 3],
  ["tot", 3, "Très tôt (avant 7 h)", (f) => typeof f.debut === "number" && f.debut >= 240 && f.debut < 420],
  ["tard", 3, "Tard le soir (après 21 h)", (f) => typeof f.debut === "number" && f.debut >= 1260],
  ["lundi", 3, "Un lundi", jour("lundi")],
  ["samedi", 3, "Un samedi", jour("samedi")],
  ["dimanche", 3, "Un dimanche", jour("dimanche")],
  ["courte", 3, "Une séance courte (15 minutes ou moins)", (f) => f.enMinutes >= 5 && f.enMinutes <= 15],
  ["heure-pile", 3, "Une heure pile", (f) => f.enMinutes === 60 && f.seance.minutes === 60],
  ["longue", 3, "Une longue séance (1 h 30 et plus)", (f) => f.enMinutes >= 90 && f.enMinutes < 180],
  ["tres-longue", 3, "Une très longue séance (3 h et plus)", (f) => f.enMinutes >= 180],

  ["course", 4, "Course à pied", sport("course")],
  ["marche", 4, "Marche", sport("marche")],
  ["velo", 4, "Vélo", sport("velo")],
  ["muscu", 4, "Musculation", sport("muscu")],
  ["trail", 4, "Trail", sport("trail")],
  ["tapis", 4, "Tapis de course", sport("tapis")],
  ["rando", 4, "Randonnée", sport("rando")],
  ["velo-salle", 4, "Vélo d’intérieur", sport("velo-salle")],
  ["natation", 4, "Natation", sport("natation")],
  ["eau-libre", 4, "Nage en eau libre", sport("eau-libre")],
  ["corps", 4, "Exercices sans matériel", (f) => sport("corps")(f) && !f.charges],
  ["yoga", 4, "Yoga, Pilates, étirements", sport("yoga")],
  ["danse", 4, "Danse", sport("danse")],
  ["grimpe", 4, "Escalade", sport("grimpe")],
  ["equipe", 4, "Sport d’équipe", sport("equipe")],
  ["raquette", 4, "Tennis, padel, badminton", sport("raquette")],
  ["combat", 4, "Sport de combat", sport("combat")],
  ["neige", 4, "Ski et snowboard", sport("neige")],
  ["glisse", 4, "Roller, skate, patin", sport("glisse")],
  ["bateau", 4, "Kayak, aviron, voile, surf", sport("bateau")],
  ["rameur", 4, "Rameur", sport("rameur")],
  ["cardio", 4, "HIIT, CrossFit, cours collectif", sport("cardio")],
  ["precision", 4, "Golf, tir à l’arc, pétanque", sport("precision")],
  ["cheval", 4, "Équitation", sport("cheval")],
  ["multi", 4, "Triathlon, plusieurs sports à la suite", sport("multi")],
  ["lendemain", 4, "Le lendemain, sans séance", (f) => Boolean(f.hier)],

  ["ordinaire", 5, "Une séance comme les autres", (f) => Boolean(f.recente)],
  ["calme", 5, "Un jour sans séance", (f) => Boolean(f.calme)],
].map(([id, rang, titre, vraie]) => ({ id, rang, titre, rare: RARES.includes(id), vraie: (f) => Boolean(vraie(f)) }));

export const SITUATION = Object.fromEntries(SITUATIONS.map((s) => [s.id, s]));
