/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

export const ZONES = {
  global: { 
    id: 'global', 
    name: 'Global (Anywhere)', 
    bounds: null, 
    center: { lat: 20, lng: 0 }, 
    zoom: 2 
  },
  europe: { 
    id: 'europe', 
    name: 'Europe Only', 
    bounds: { north: 71.5, south: 35.0, west: -25.0, east: 40.0 }, 
    center: { lat: 50, lng: 10 }, 
    zoom: 4 
  },
  north_america: { 
    id: 'north_america', 
    name: 'North America', 
    bounds: { north: 83.0, south: 15.0, west: -168.0, east: -52.0 }, 
    center: { lat: 45, lng: -100 }, 
    zoom: 3 
  },
  landmarks: {
    id: 'landmarks',
    name: 'Major Cities (Global)',
    bounds: null,
    center: { lat: 20, lng: 0 },
    zoom: 2
  }
};

export type LocationCategoryId =
  | 'all'
  | 'historical'
  | 'industrial'
  | 'entertainment'
  | 'criminology'
  | 'abandoned_mystery'
  | 'sci_tech'
  | 'nature_extreme';

export interface LocationCategoryOption {
  id: LocationCategoryId;
  icon: string;
  labelRo: string;
  labelEn: string;
  descRo: string;
  descEn: string;
}

export const LOCATION_CATEGORIES: LocationCategoryOption[] = [
  {
    id: 'all',
    icon: '🌍',
    labelRo: 'Toate Categoriile (Mix Complet)',
    labelEn: 'All Categories (Full Mix)',
    descRo: 'Istorice, industriale, distracție, criminologie, buncăre, știință și natură',
    descEn: 'Historical, industrial, entertainment, criminology, bunkers, science & nature',
  },
  {
    id: 'historical',
    icon: '🏛️',
    labelRo: 'Locuri Istorice & Vestigii',
    labelEn: 'Historical & Ancient Sites',
    descRo: 'Cetăți, castele, monumente antice și piețe istorice celebre',
    descEn: 'Fortresses, castles, ancient monuments, and historic squares',
  },
  {
    id: 'industrial',
    icon: '🏭',
    labelRo: 'Locuri Industriale & Mega-Inginerie',
    labelEn: 'Industrial & Mega-Engineering',
    descRo: 'Porturi gigantice de containere, uzine, baraje, mine și șantiere navale',
    descEn: 'Giant container ports, factories, dams, mines, and shipyards',
  },
  {
    id: 'entertainment',
    icon: '🎢',
    labelRo: 'Locuri de Distracție & Parcuri',
    labelEn: 'Entertainment & Theme Parks',
    descRo: 'Parcuri de distracții, roți panoramice, cazinouri, bulevarde neon și stadioane',
    descEn: 'Theme parks, Ferris wheels, casinos, neon boulevards, and stadiums',
  },
  {
    id: 'criminology',
    icon: '🕵️',
    labelRo: 'Criminologie, Închisori & Mistere',
    labelEn: 'Criminology, Famous Prisons & Mysteries',
    descRo: 'Alcatraz, Scotland Yard, Whitechapel, penitenciare istorice și locuri de investigații',
    descEn: 'Alcatraz, Scotland Yard, Whitechapel, historic penitentiaries & crime history',
  },
  {
    id: 'abandoned_mystery',
    icon: '🏚️',
    labelRo: 'Locuri Enigmatice, Buncăre & Orașe Fantomă',
    labelEn: 'Enigmatic Sites, Bunkers & Ghost Towns',
    descRo: 'Insule fortificate, stații radar din Războiul Rece și fortărețe abandonate',
    descEn: 'Fortified islands, Cold War radar stations, and abandoned fortresses',
  },
  {
    id: 'sci_tech',
    icon: '🚀',
    labelRo: 'Știință, Spațiu & Tehnologie',
    labelEn: 'Science, Space & Future Tech',
    descRo: 'Centre spațiale NASA/ESA, acceleratoare de particule și observatoare',
    descEn: 'Space launch centers, particle accelerators, and observatories',
  },
  {
    id: 'nature_extreme',
    icon: '🌋',
    labelRo: 'Natură Extremă & Minuni Geologice',
    labelEn: 'Extreme Nature & Geological Wonders',
    descRo: 'Vulcani, gheizere, canioane uriașe, cascade și fiorduri spectaculoase',
    descEn: 'Volcanoes, geysers, giant canyons, waterfalls, and dramatic fjords',
  },
];

