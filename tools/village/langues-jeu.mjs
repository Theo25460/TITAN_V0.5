/* Les phrases du jeu en anglais et en allemand, pour l'application. Le français est celui du jeu lui-même (tools/grand-jeu/village/jeu/textes.mjs).
   Tout ce qui parle de pièces, de prix, de bâtiments ou d'habitants vient de la page, dans la langue de la personne : rien de cela n'est ici.
   tests/village-jeu.test.mjs refuse une phrase du jeu qui manque dans une langue. {nom} : l'autre habitant. */
export const LANGUES = {
  en: {
    voile: ["The village", "Loading"],
    T: { pieces: "coins", fermer: "Close", ouverture: ["The village is in ruins.", "Every session gives you coins to rebuild it."], passer: "Touch the screen to skip", son: "Turn sound off", sonOui: "Turn sound on" },
    VIE: {
      raconte: "Is telling a story by the fire.", conterAttend: "Is waiting for someone to listen.", rondeVa: "Is walking around the village.", ronde: "Is looking at the lake.", becher: "Is digging the vegetable garden.",
      pain: "Is putting the bread away.", marche: "Is going to the next task.", pause: "Is resting for a moment.", parle: "Is talking with {nom}.", buche: "Is splitting wood for the fire.", charrette: "Is mending the cart.",
      bancEst: "Is keeping warm by the fire.", bancSud: "Is keeping warm by the fire.", ponton: "Is fishing at the end of the pier.", pontonPris: "Is putting a fish in the basket.", puiser: "Is fetching water from the lake.",
      arroserVa: "Is carrying water to the garden.", arroser: "Is watering the garden.", potager: "Is picking pumpkins.", route: "Is arriving by the road.", auberge: "Is resting outside the inn.", riveVa: "Is walking around the village.",
      rive: "Is looking at the lake.", poutre: "Is carrying a beam.", lanterne: "Is cleaning the lantern on the road.", balayer: "Is sweeping the square.", linge: "Is hanging out the washing.", lingeOte: "Is bringing in the dry washing.",
      pommes: "Is sorting apples.", lac: "Is looking at the lake.", porteSud: "Is watching who comes along the road.", gerbeVa: "Is carrying straw.", gerbe: "Is carrying straw.", pierres: "Is gathering stones.", chantier: "Is building with the others.",
      eau: "Is drawing water from the well.", joie: "Is celebrating.", abriVa: "Is running to the shelter.", abri: "Is staying in the shelter.", defense: "Is defending the village.",
    },
    label: { auberge: "Inn to repair", tour: "Watchtower to repair" },
  },
  de: {
    voile: ["Das Dorf", "Wird geladen"],
    T: { pieces: "Taler", fermer: "Schließen", ouverture: ["Das Dorf liegt in Trümmern.", "Jede Einheit bringt dir Taler für den Wiederaufbau."], passer: "Zum Überspringen tippen", son: "Ton ausschalten", sonOui: "Ton einschalten" },
    VIE: {
      raconte: "Erzählt eine Geschichte am Feuer.", conterAttend: "Wartet auf jemanden, der zuhört.", rondeVa: "Geht durch das Dorf.", ronde: "Schaut auf den See.", becher: "Gräbt den Gemüsegarten um.",
      pain: "Räumt das Brot weg.", marche: "Geht zur nächsten Aufgabe.", pause: "Ruht sich kurz aus.", parle: "Spricht mit {nom}.", buche: "Spaltet Holz für das Feuer.", charrette: "Repariert den Karren.",
      bancEst: "Wärmt sich am Feuer.", bancSud: "Wärmt sich am Feuer.", ponton: "Angelt am Ende des Stegs.", pontonPris: "Legt einen Fisch in den Korb.", puiser: "Holt Wasser aus dem See.",
      arroserVa: "Trägt Wasser zum Garten.", arroser: "Gießt den Garten.", potager: "Erntet Kürbisse.", route: "Kommt über die Straße ins Dorf.", auberge: "Ruht sich vor dem Gasthaus aus.", riveVa: "Geht durch das Dorf.",
      rive: "Schaut auf den See.", poutre: "Trägt einen Balken.", lanterne: "Putzt die Laterne an der Straße.", balayer: "Fegt den Platz.", linge: "Hängt die Wäsche auf.", lingeOte: "Holt die trockene Wäsche herein.",
      pommes: "Sortiert Äpfel.", lac: "Schaut auf den See.", porteSud: "Schaut, wer über die Straße kommt.", gerbeVa: "Trägt Stroh.", gerbe: "Trägt Stroh.", pierres: "Sammelt Steine.", chantier: "Baut mit den anderen.",
      eau: "Schöpft Wasser aus dem Brunnen.", joie: "Feiert.", abriVa: "Rennt zum Unterschlupf.", abri: "Bleibt im Unterschlupf.", defense: "Verteidigt das Dorf.",
    },
    label: { auberge: "Gasthaus reparieren", tour: "Wachturm reparieren" },
  },
};
