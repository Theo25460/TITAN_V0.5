/* Les mentions de la carte. Le style les porte (style.mjs), la page des mentions légales les écrit dans les trois langues. */
/** À écrire dans les mentions. */
export const CREDITS = {
  carte: '© OpenStreetMap, données sous licence ODbL (openstreetmap.org/copyright). Fond de carte : Protomaps. Littoral et petites échelles : Natural Earth, domaine public.',
  relief: 'Relief : produit à partir de Copernicus WorldDEM-30 © DLR e.V. 2010-2014 et © Airbus Defence and Space GmbH 2014-2018, fourni dans le cadre de COPERNICUS par l’Union européenne et l’ESA ; tous droits réservés',
  responsabilite: 'Les organismes chargés du programme Copernicus n’assument aucune responsabilité pour l’usage du relief Copernicus WorldDEM-30.',
};
/** Les mêmes mentions dans les trois langues, écrites dans la page des mentions légales (tools/build-public-docs.mjs). */
export const CREDITS_LANGUES = {
  fr: CREDITS,
  en: {
    carte: '© OpenStreetMap, data available under the ODbL licence (openstreetmap.org/copyright). Base map: Protomaps. Coastline and small scales: Natural Earth, public domain.',
    relief: 'Relief: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved',
    responsabilite: 'The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.',
  },
  de: {
    carte: '© OpenStreetMap, Daten unter der ODbL-Lizenz (openstreetmap.org/copyright). Grundkarte: Protomaps. Küstenlinien und kleine Maßstäbe: Natural Earth, gemeinfrei.',
    relief: 'Relief: erstellt mit Copernicus WorldDEM-30 © DLR e.V. 2010-2014 und © Airbus Defence and Space GmbH 2014-2018, bereitgestellt im Rahmen von COPERNICUS durch die Europäische Union und die ESA; alle Rechte vorbehalten',
    responsabilite: 'Die für das Copernicus-Programm zuständigen Organisationen übernehmen keine Haftung für die Nutzung des Reliefs Copernicus WorldDEM-30.',
  },
};
