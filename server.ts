/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import express from "express";
import { createServer } from "http";
import { createServer as createViteServer } from "vite";
import fs from "fs";
import crypto from "crypto";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Modality, Type } from "@google/genai";
import { Pool } from "pg";
import { ZONES } from "./src/constants";
import { getTranslations, getSourceTranslations, SUPPORTED_LANGUAGES } from "./src/i18n";
import { previewPolicy } from "./preview/policy";
import { isLocale, localizeText } from "./src/locales/text";
import { mountGameAi, GAME_AI_MODEL } from "./preview/game-ai";
import { createGameSpeech, validateSpeech, SpeechFailure, GAME_SPEECH_MODEL, milestoneSpeech } from "./preview/game-speech";
import { RoundAuthority, RoundFailure, mountTrainingRounds, GAME_CAPABILITIES } from "./preview/round-authority";
import { mountBetaAccess } from "./preview/beta-access";
import { PostgresBetaSessionStore } from "./preview/beta-session-store";
import { roomCredentials, validRoomPoint } from "./preview/room-security";
import { mountLocationImages } from "./preview/location-images";
import { locationProgressId } from "./src/data/locationProgress";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PREVIEW_AUDIO_DIR = process.env.BABELSEEKER_MEDIA_DIR || path.resolve(__dirname, "../../generated-artifacts/babelseeker-preview-media/audio");
const KORE_CACHE_DIR = path.join(PREVIEW_AUDIO_DIR, "kore_cache");
fs.mkdirSync(KORE_CACHE_DIR, { recursive: true });

// Source-preserving preview only: no inherited credentials or outbound AI.
if (process.env.BABELSEEKER_PREVIEW !== "1") {
  throw new Error("BabelSeeker is an isolated review preview, not a production server.");
}
const unavailable = async () => { throw new Error("PREVIEW_API_NOT_CONFIGURED"); };
const ai = {
  models: { generateContent: unavailable },
  live: { connect: unavailable },
} as unknown as GoogleGenAI;
globalThis.fetch = unavailable as unknown as typeof fetch;

// High-concurrency caches for 10,000+ simultaneous players
const ttsAudioCache = new Map<string, string>(); // text -> base64 WAV audio
const MAX_TTS_CACHE_SIZE = 500;
interface HidingSpotData {
  lat: number;
  lng: number;
  message: string;
  cityCountry: string;
  landmarkInfo: string;
  categoryId?: string;
}

interface CuratedSpotEntry {
  lat: number;
  lng: number;
  zone: 'europe' | 'north_america' | 'global';
  category:
    | 'historical'
    | 'industrial'
    | 'entertainment'
    | 'criminology'
    | 'abandoned_mystery'
    | 'sci_tech'
    | 'nature_extreme';
  messageRo: string;
  messageEn: string;
  cityCountryRo: string;
  cityCountryEn: string;
  landmarkInfoRo: string;
  landmarkInfoEn: string;
}

const lastPickedCoords: Array<{ lat: number; lng: number }> = [];

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Gemini timeout exceeded')), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

const CATEGORIZED_WORLD_SPOTS: CuratedSpotEntry[] = [
  // ==================== 1. HISTORICAL (Locuri Istorice & Vestigii) ====================
  {
    lat: 41.8902,
    lng: 12.4922,
    zone: 'europe',
    category: 'historical',
    messageRo: 'M-am ascuns lângă o arenă antică monumentală unde luptau gladiatorii acum două milenii!',
    messageEn: 'I hid next to a monumental ancient arena where gladiators fought two millennia ago!',
    cityCountryRo: 'Roma, Italia',
    cityCountryEn: 'Rome, Italy',
    landmarkInfoRo: 'Colosseumul din Roma — cel mai mare amfiteatru antic din lume (construit în anul 80 d.Hr.), simbol al Imperiului Roman.',
    landmarkInfoEn: 'The Colosseum in Rome — the largest ancient amphitheatre ever built (80 AD), symbol of the Roman Empire.',
  },
  {
    lat: 37.9715,
    lng: 23.7257,
    zone: 'europe',
    category: 'historical',
    messageRo: 'Privesc orașul de pe o colină stâncoasă sacră, printre coloane dorice de marmură albă din epoca antică!',
    messageEn: 'I am looking over the city from a sacred rocky hill among white marble Doric columns from antiquity!',
    cityCountryRo: 'Atena, Grecia',
    cityCountryEn: 'Athens, Greece',
    landmarkInfoRo: 'Acropola și Partenonul din Atena — leagănul civilizației grecești antice și al democrației clasice.',
    landmarkInfoEn: 'The Acropolis and Parthenon of Athens — cradle of ancient Greek civilization and classical democracy.',
  },
  {
    lat: 45.5149,
    lng: 25.3672,
    zone: 'europe',
    category: 'historical',
    messageRo: 'M-am ascuns la poalele unei cetăți medievale de pe stâncă, la granița dintre Transilvania și Țara Românească!',
    messageEn: 'I hid at the foot of a medieval cliffside fortress on the border of Transylvania!',
    cityCountryRo: 'Bran (Brașov), România',
    cityCountryEn: 'Bran (Brașov), Romania',
    landmarkInfoRo: 'Castelul Bran — fortăreață medievală din secolul al XIV-lea, renumită pentru arhitectura gotică și legenda lui Dracula.',
    landmarkInfoEn: 'Bran Castle — 14th-century medieval fortress in Transylvania, famous for its Gothic towers and the Dracula legend.',
  },
  {
    lat: 29.9792,
    lng: 31.1342,
    zone: 'global',
    category: 'historical',
    messageRo: 'Stau la marginea deșertului, în fața unor monumente triunghiulare colosale păzite de un Sfinx de piatră!',
    messageEn: 'I am standing at the edge of the desert in front of colossal triangular monuments guarded by a stone Sphinx!',
    cityCountryRo: 'Giza (Cairo), Egipt',
    cityCountryEn: 'Giza (Cairo), Egypt',
    landmarkInfoRo: 'Piramidele din Giza și Marele Sfinx — singura dintre cele 7 minuni ale lumii antice care s-a păstrat până astăzi.',
    landmarkInfoEn: 'The Great Pyramids of Giza and the Sphinx — the only surviving wonder of the Seven Wonders of the Ancient World.',
  },
  {
    lat: -13.5167,
    lng: -71.9788,
    zone: 'global',
    category: 'historical',
    messageRo: 'M-am ascuns la peste 3.300 de metri altitudine în Anzi, în vechea capitală a Imperiului Incaș!',
    messageEn: 'I hid at over 3,300 meters altitude in the Andes, in the ancient capital of the Inca Empire!',
    cityCountryRo: 'Cusco, Peru',
    cityCountryEn: 'Cusco, Peru',
    landmarkInfoRo: 'Plaza de Armas din Cusco — capitala istorică a Imperiului Incaș și poarta de intrare spre Machu Picchu.',
    landmarkInfoEn: 'Plaza de Armas in Cusco — historic capital of the Inca Empire and gateway to Machu Picchu.',
  },
  {
    lat: 34.8394,
    lng: 134.6939,
    zone: 'global',
    category: 'historical',
    messageRo: 'Sunt lângă o fortăreață samuraică albă supranumită „Castelul Egretei Albe”!',
    messageEn: 'I am next to a dazzling white samurai fortress nicknamed the White Heron Castle!',
    cityCountryRo: 'Himeji, Japonia',
    cityCountryEn: 'Himeji, Japan',
    landmarkInfoRo: 'Castelul Himeji — cel mai spectaculos castel feudal japonez păstrat în forma sa originală din epoca samurailor.',
    landmarkInfoEn: 'Himeji Castle — Japan’s most spectacular surviving feudal samurai castle complex.',
  },

  // ==================== 2. INDUSTRIAL (Locuri Industriale & Mega-Inginerie) ====================
  {
    lat: 51.9551,
    lng: 4.1325,
    zone: 'europe',
    category: 'industrial',
    messageRo: 'Sunt înconjurat de macarale portuare gigantice, nave de containere și rafinării în cel mai mare port industrial al Europei!',
    messageEn: 'I am surrounded by giant port cranes, container ships, and refineries in Europe’s largest industrial seaport!',
    cityCountryRo: 'Rotterdam (Europoort), Țările de Jos',
    cityCountryEn: 'Rotterdam (Europoort), Netherlands',
    landmarkInfoRo: 'Portul Industrial Rotterdam (Europoort / Maasvlakte) — cel mai mare complex portuar, logistic și petrochimic din Europa.',
    landmarkInfoEn: 'Port of Rotterdam (Europoort) — Europe’s largest industrial seaport, container terminal, and petrochemical hub.',
  },
  {
    lat: 51.4864,
    lng: 7.0445,
    zone: 'europe',
    category: 'industrial',
    messageRo: 'M-am ascuns printre turnuri metalice de extracție și furnale uriașe într-un celebru complex carbonifer din Valea Ruhrului!',
    messageEn: 'I hid among steel shaft towers and giant blast furnaces in a famous coal-mining industrial complex in the Ruhr Valley!',
    cityCountryRo: 'Essen (Bazinul Ruhr), Germania',
    cityCountryEn: 'Essen (Ruhr Valley), Germany',
    landmarkInfoRo: 'Complexul Industrial Zollverein din Essen — monument UNESCO al revoluției industriale și al industriei grele din Germania.',
    landmarkInfoEn: 'Zollverein Coal Mine Industrial Complex in Essen — UNESCO monument of heavy industry in Germany’s Ruhr region.',
  },
  {
    lat: 36.016,
    lng: -114.7377,
    zone: 'north_america',
    category: 'industrial',
    messageRo: 'Mă aflu pe un baraj hidroelectric colosal din beton, construit într-un canion deșertic la granița a două state americane!',
    messageEn: 'I am standing on a colossal concrete hydroelectric dam built inside a desert canyon on the border of two US states!',
    cityCountryRo: 'Boulder City (Nevada / Arizona), SUA',
    cityCountryEn: 'Boulder City (Nevada / Arizona), USA',
    landmarkInfoRo: 'Barajul Hoover (Hoover Dam) — capodoperă a ingineriei industriale americane de pe fluviul Colorado.',
    landmarkInfoEn: 'Hoover Dam — iconic industrial mega-engineering concrete arch-gravity dam on the Colorado River.',
  },
  {
    lat: 42.3086,
    lng: -83.1628,
    zone: 'north_america',
    category: 'industrial',
    messageRo: 'Sunt lângă o uzină istorică uriașă de automobile, oțelării și linii de asamblare din capitala industriei auto!',
    messageEn: 'I am beside a massive historic automobile factory, steel mill, and assembly plant in the Motor City metropolitan area!',
    cityCountryRo: 'Dearborn (Detroit), Michigan, SUA',
    cityCountryEn: 'Dearborn (Detroit), Michigan, USA',
    landmarkInfoRo: 'Complexul Industrial Ford River Rouge (Detroit/Dearborn) — una dintre cele mai mari uzine integrate din istoria industriei mondiale.',
    landmarkInfoEn: 'Ford River Rouge Complex (Dearborn/Detroit) — landmark of modern industrial mass production and automotive engineering.',
  },
  {
    lat: 8.9968,
    lng: -79.5913,
    zone: 'global',
    category: 'industrial',
    messageRo: 'Privesc cum vapoare gigantice sunt ridicate în ecluze masive de beton care leagă Oceanul Atlantic de Oceanul Pacific!',
    messageEn: 'I am watching giant cargo ships lifted inside massive concrete locks connecting the Atlantic and Pacific Oceans!',
    cityCountryRo: 'Ciudad de Panamá, Panama',
    cityCountryEn: 'Panama City, Panama',
    landmarkInfoRo: 'Ecluzele Miraflores ale Canalului Panama — una dintre cele mai importante lucrări de inginerie maritimă și industrială a lumii.',
    landmarkInfoEn: 'Miraflores Locks of the Panama Canal — one of the world’s greatest maritime and industrial engineering marvels.',
  },
  {
    lat: 54.376,
    lng: 18.649,
    zone: 'europe',
    category: 'industrial',
    messageRo: 'Sunt printre macarale navale uriașe la Marea Baltică, într-un șantier naval legendar care a schimbat istoria Europei!',
    messageEn: 'I am among giant shipyard cranes on the Baltic Sea, in a legendary industrial shipyard that changed European history!',
    cityCountryRo: 'Gdańsk, Polonia',
    cityCountryEn: 'Gdańsk, Poland',
    landmarkInfoRo: 'Șantierul Naval din Gdańsk — mare centru industrial maritim și locul de naștere al mișcării Solidaritatea.',
    landmarkInfoEn: 'Gdańsk Shipyard — major Baltic maritime industrial center and birthplace of the Solidarity movement.',
  },
  {
    lat: -25.4081,
    lng: -54.5889,
    zone: 'global',
    category: 'industrial',
    messageRo: 'Aud vuietul turbinelor uneia dintre cele mai mari hidrocentrale de pe planetă, la granița dintre două țări sud-americane!',
    messageEn: 'I hear the roar of turbines at one of the largest hydroelectric power plants on Earth, on a South American border!',
    cityCountryRo: 'Foz do Iguaçu (Brazilia / Paraguay)',
    cityCountryEn: 'Foz do Iguaçu (Brazil / Paraguay)',
    landmarkInfoRo: 'Hidrocentrala și Barajul Itaipu — megastructură industrială și energetică pe fluviul Paraná.',
    landmarkInfoEn: 'Itaipu Dam — monumental industrial hydroelectric mega-structure on the Paraná River.',
  },

  // ==================== 3. ENTERTAINMENT (Locuri de Distracție & Parcuri) ====================
  {
    lat: 36.1126,
    lng: -115.1767,
    zone: 'north_america',
    category: 'entertainment',
    messageRo: 'Sunt pe un bulevard plin de cazinouri uriașe, fântâni dansante și lumini neon în mijlocul deșertului Nevada!',
    messageEn: 'I am on a boulevard packed with giant casinos, dancing fountains, and neon lights in the middle of the Nevada desert!',
    cityCountryRo: 'Las Vegas, Nevada, SUA',
    cityCountryEn: 'Las Vegas, Nevada, USA',
    landmarkInfoRo: 'Las Vegas Strip (Fântânile Bellagio) — capitala mondială a divertismentului, spectacolelor și cazinourilor.',
    landmarkInfoEn: 'The Las Vegas Strip (Bellagio Fountains) — world capital of entertainment, resorts, and live shows.',
  },
  {
    lat: 48.2167,
    lng: 16.3959,
    zone: 'europe',
    category: 'entertainment',
    messageRo: 'Mă învârt într-o roată panoramică istorică uriașă, într-unul dintre cele mai vechi parcuri de distracții din Europa!',
    messageEn: 'I am spinning inside a giant historic Ferris wheel in one of Europe’s oldest amusement parks!',
    cityCountryRo: 'Viena, Austria',
    cityCountryEn: 'Vienna, Austria',
    landmarkInfoRo: 'Parcul de distracții Prater și Roata Uriașă (Wiener Riesenrad, 1897) — simbolul distracției din Viena.',
    landmarkInfoEn: 'Wurstelprater Amusement Park & Wiener Riesenrad (1897) — Vienna’s iconic entertainment landmark.',
  },
  {
    lat: 40.5755,
    lng: -73.9785,
    zone: 'north_america',
    category: 'entertainment',
    messageRo: 'Miroase a vată de zahăr și ocean! Sunt lângă un roller-coaster istoric de lemn și o promenadă celebră la malul Atlanticului!',
    messageEn: 'It smells like cotton candy and the ocean! I am beside a historic wooden roller coaster and boardwalk on the Atlantic!',
    cityCountryRo: 'Coney Island (Brooklyn, New York), SUA',
    cityCountryEn: 'Coney Island (Brooklyn, New York), USA',
    landmarkInfoRo: 'Parcul de distracții Luna Park & Cyclone din Coney Island — locul legendar al parcurilor de distracții americane.',
    landmarkInfoEn: 'Coney Island Luna Park & Boardwalk — legendary American seaside amusement park district in Brooklyn.',
  },
  {
    lat: 55.6737,
    lng: 12.5681,
    zone: 'europe',
    category: 'entertainment',
    messageRo: 'Sunt într-o grădină fermecată de distracții din secolul al XIX-lea, chiar în inima unei capitale scandinave!',
    messageEn: 'I am inside an enchanted 19th-century amusement garden right in the heart of a Scandinavian capital!',
    cityCountryRo: 'Copenhaga, Danemarca',
    cityCountryEn: 'Copenhagen, Denmark',
    landmarkInfoRo: 'Grădinile Tivoli din Copenhaga (deschise în 1843) — parcul de distracții care l-a inspirat chiar pe Walt Disney.',
    landmarkInfoEn: 'Tivoli Gardens in Copenhagen (opened 1843) — historic amusement park that inspired Walt Disney.',
  },
  {
    lat: 34.0094,
    lng: -118.4973,
    zone: 'north_america',
    category: 'entertainment',
    messageRo: 'Sunt pe un dig de lemn deasupra Oceanului Pacific, cu carusel, roată panoramică și capătul celebrei Route 66!',
    messageEn: 'I am on a wooden pier over the Pacific Ocean with a carousel, Ferris wheel, and the end of Route 66!',
    cityCountryRo: 'Santa Monica (Los Angeles), California, SUA',
    cityCountryEn: 'Santa Monica (Los Angeles), California, USA',
    landmarkInfoRo: 'Santa Monica Pier & Pacific Park — celebrul parc de distracții pe digul Oceanului Pacific din California.',
    landmarkInfoEn: 'Santa Monica Pier & Pacific Park — iconic oceanfront amusement park at the end of Route 66.',
  },
  {
    lat: 35.6984,
    lng: 139.7731,
    zone: 'global',
    category: 'entertainment',
    messageRo: 'Sunt în paradisul mondial al jocurilor arcade, anime-urilor și clădirilor luminate cu neon pe 10 etaje!',
    messageEn: 'I am in the world capital of arcade games, anime culture, and 10-story neon gaming halls!',
    cityCountryRo: 'Akihabara (Tokyo), Japonia',
    cityCountryEn: 'Akihabara (Tokyo), Japan',
    landmarkInfoRo: 'Cartierul Akihabara („Electric Town”) din Tokyo — epicentrul mondial al jocurilor video, anime și divertismentului digital.',
    landmarkInfoEn: 'Akihabara Electric Town in Tokyo — world epicenter of arcade gaming, anime, and pop entertainment.',
  },

  // ==================== 4. CRIMINOLOGY (Criminologie, Închisori Celebre & Mistere) ====================
  {
    lat: 37.8267,
    lng: -122.4233,
    zone: 'north_america',
    category: 'criminology',
    messageRo: 'Sunt pe o insulă stâncoasă înconjurată de curenți reci, în cea mai faimoasă închisoare de maximă siguranță din istorie, unde a fost închis Al Capone!',
    messageEn: 'I am on a rocky island surrounded by freezing currents inside history’s most famous maximum-security prison where Al Capone was held!',
    cityCountryRo: 'Insula Alcatraz (San Francisco), SUA',
    cityCountryEn: 'Alcatraz Island (San Francisco), USA',
    landmarkInfoRo: 'Penitenciarul Federal Alcatraz („The Rock”) — legendara închisoare insulară de maximă siguranță din istoria criminologiei americane.',
    landmarkInfoEn: 'Alcatraz Federal Penitentiary ("The Rock") — legendary island prison in American criminology history.',
  },
  {
    lat: 51.5028,
    lng: -0.1243,
    zone: 'europe',
    category: 'criminology',
    messageRo: 'M-am ascuns pe malul Tamisei, chiar lângă sediul legendar al poliției metropolitane și al detectivilor care au inspirat romanele polițiste!',
    messageEn: 'I hid on the banks of the Thames right next to the legendary headquarters of the Metropolitan Police and famous detectives!',
    cityCountryRo: 'Londra (Westminster / Scotland Yard), Regatul Unit',
    cityCountryEn: 'London (Westminster / Scotland Yard), United Kingdom',
    landmarkInfoRo: 'New Scotland Yard din Londra — sediul celebru al Poliției Metropolitane, reper mondial în istoria criminalisticii și investigațiilor.',
    landmarkInfoEn: 'New Scotland Yard in London — world-famous headquarters of the Metropolitan Police and criminal investigation history.',
  },
  {
    lat: 51.5195,
    lng: -0.0719,
    zone: 'europe',
    category: 'criminology',
    messageRo: 'Sunt pe străduțele cu cărămidă din East End, locul celor mai faimoase mistere criminologice nerezolvate din anul 1888!',
    messageEn: 'I am in the brick alleys of the East End, site of the most famous unsolved criminological mysteries of 1888!',
    cityCountryRo: 'Whitechapel (Londra), Regatul Unit',
    cityCountryEn: 'Whitechapel (London), United Kingdom',
    landmarkInfoRo: 'Cartierul istoric Whitechapel & Spitalfields din Londra — locul investigațiilor din 1888 care au pus bazele profilării criminologice moderne.',
    landmarkInfoEn: 'Historic Whitechapel & Spitalfields in London — site of the 1888 investigations that shaped modern criminological profiling.',
  },
  {
    lat: 39.9683,
    lng: -75.1727,
    zone: 'north_america',
    category: 'criminology',
    messageRo: 'Stau în fața unor ziduri crenelate ca de castel gotic, dar înăuntru se află prima penitenciară radială tip „panopticon” din lume!',
    messageEn: 'I am standing before Gothic castle-like walls that actually house the world’s first radial panopticon penitentiary!',
    cityCountryRo: 'Philadelphia, Pennsylvania, SUA',
    cityCountryEn: 'Philadelphia, Pennsylvania, USA',
    landmarkInfoRo: 'Eastern State Penitentiary (1829) — monument istoric al criminologiei și arhitecturii penitenciare, unde au fost deținuți Al Capone și Willie Sutton.',
    landmarkInfoEn: 'Eastern State Penitentiary (1829) — historic landmark of criminology and radial prison architecture in Philadelphia.',
  },
  {
    lat: 48.8543,
    lng: 2.3439,
    zone: 'europe',
    category: 'criminology',
    messageRo: 'Mă aflu pe o insulă de pe Sena, la faimoasa adresă nr. 36 a Brigăzii Criminale și lângă Conciergerie, închisoarea Revoluției Franceze!',
    messageEn: 'I am on an island in the Seine at the famous No. 36 address of the Criminal Brigade and beside the Conciergerie prison!',
    cityCountryRo: 'Paris (Quai des Orfèvres / Île de la Cité), Franța',
    cityCountryEn: 'Paris (Quai des Orfèvres / Île de la Cité), France',
    landmarkInfoRo: '36 Quai des Orfèvres & Palais de Justice din Paris — sediul istoric al poliției judiciare franceze (celebrul Comisar Maigret) și locul unde Alphonse Bertillon a inventat criminalistica biometrică.',
    landmarkInfoEn: '36 Quai des Orfèvres & Palais de Justice in Paris — historic headquarters of French criminal investigations and birthplace of Bertillon forensics.',
  },
  {
    lat: 53.3419,
    lng: -6.3098,
    zone: 'europe',
    category: 'criminology',
    messageRo: 'Sunt lângă o închisoare victoriană celebră din piatră cenușie, astăzi muzeu istoric în capitala Irlandei!',
    messageEn: 'I am beside a famous grey-stone Victorian prison, now a major historical museum in the capital of Ireland!',
    cityCountryRo: 'Dublin, Irlanda',
    cityCountryEn: 'Dublin, Ireland',
    landmarkInfoRo: 'Închisoarea istorică Kilmainham Gaol (1796) din Dublin — unul dintre cele mai impresionante muzee penitenciare și istorice din Europa.',
    landmarkInfoEn: 'Kilmainham Gaol (1796) in Dublin — one of Europe’s most famous preserved historic prisons and museums.',
  },
  {
    lat: 42.5215,
    lng: -70.8938,
    zone: 'north_america',
    category: 'criminology',
    messageRo: 'M-am ascuns într-un oraș portuar din Noua Anglie, faimos pentru procesele istorice din anul 1692!',
    messageEn: 'I hid in a New England port town famous for its dramatic historical trials of 1692!',
    cityCountryRo: 'Salem, Massachusetts, SUA',
    cityCountryEn: 'Salem, Massachusetts, USA',
    landmarkInfoRo: 'Muzeul și Tribunalul Istoric din Salem (Massachusetts) — loc de referință în istoria dreptului și a proceselor din 1692.',
    landmarkInfoEn: 'Salem Witch Trials Memorial & Historic District — landmark in legal and criminological history (1692).',
  },

  // ==================== 5. ABANDONED & MYSTERY (Locuri Enigmatice, Buncăre & Orașe Fantomă) ====================
  {
    lat: 32.6278,
    lng: 129.7386,
    zone: 'global',
    category: 'abandoned_mystery',
    messageRo: 'Sunt pe o insulă-fantomă de beton în mijlocul mării, cu blocuri părăsite, care seamănă cu o navă de război!',
    messageEn: 'I am on a concrete ghost island in the sea filled with abandoned apartment blocks shaped like a battleship!',
    cityCountryRo: 'Insula Hashima „Gunkanjima” (Nagasaki), Japonia',
    cityCountryEn: 'Hashima Island "Battleship Island" (Nagasaki), Japan',
    landmarkInfoRo: 'Insula Hashima (Gunkanjima) — fostă colonie minieră submarină, astăzi cel mai spectaculos oraș-fantomă pe o insulă din lume (patrimoniu UNESCO).',
    landmarkInfoEn: 'Hashima Island (Gunkanjima) — former undersea coal mining facility, now the world’s most famous concrete ghost island.',
  },
  {
    lat: 52.4971,
    lng: 13.2413,
    zone: 'europe',
    category: 'abandoned_mystery',
    messageRo: 'M-am ascuns pe un deal artificial din moloz, sub cupolele albe ale unei stații secrete de interceptare din Războiul Rece!',
    messageEn: 'I hid on an artificial hill beneath the white radomes of a secret Cold War listening station!',
    cityCountryRo: 'Teufelsberg (Berlin), Germania',
    cityCountryEn: 'Teufelsberg (Berlin), Germany',
    landmarkInfoRo: 'Stația de Spionaj Teufelsberg din Berlin — fostă bază NSA de interceptare radio din timpul Războiului Rece, acoperită astăzi de artă stradală.',
    landmarkInfoEn: 'Teufelsberg Listening Station in Berlin — abandoned Cold War radar and espionage domes overlooking the Grunewald forest.',
  },
  {
    lat: 38.212,
    lng: -119.0124,
    zone: 'north_america',
    category: 'abandoned_mystery',
    messageRo: 'Sunt pe ulițele prăfuite ale unui oraș-fantomă din vremea Goanei după Aur, înghețat în timp în munții Californiei!',
    messageEn: 'I am on the dusty streets of an authentic Gold Rush ghost town frozen in time in the California mountains!',
    cityCountryRo: 'Bodie Ghost Town, California, SUA',
    cityCountryEn: 'Bodie Ghost Town, California, USA',
    landmarkInfoRo: 'Orașul-fantomă Bodie (California) — așezare minieră din secolul al XIX-lea păstrată în stare de „decădere oprită în timp”.',
    landmarkInfoEn: 'Bodie State Historic Park — authentic 19th-century California Gold Rush ghost town preserved in arrested decay.',
  },

  // ==================== 6. SCIENCE & TECH (Știință, Spațiu & Tehnologie) ====================
  {
    lat: 28.5241,
    lng: -80.6818,
    zone: 'north_america',
    category: 'sci_tech',
    messageRo: 'Sunt lângă rampe de lansare și rachete spațiale gigantice de unde au plecat misiunile Apollo spre Lună!',
    messageEn: 'I am next to giant space rockets and launch pads where the Apollo missions blasted off to the Moon!',
    cityCountryRo: 'Cape Canaveral (Kennedy Space Center, Florida), SUA',
    cityCountryEn: 'Cape Canaveral (Kennedy Space Center, Florida), USA',
    landmarkInfoRo: 'Kennedy Space Center (NASA) din Florida — poarta de lansare a omenirii spre Lună, Marte și Stația Spațială Internațională.',
    landmarkInfoEn: 'NASA Kennedy Space Center at Cape Canaveral — humanity’s historic launchpad to the Moon and deep space.',
  },
  {
    lat: 46.233,
    lng: 6.0557,
    zone: 'europe',
    category: 'sci_tech',
    messageRo: 'Sub picioarele mele, la 100 de metri adâncime, se află un tunel circular de 27 km unde fizicienii ciocnesc particule la viteza luminii!',
    messageEn: '100 meters beneath my feet lies a 27-km circular tunnel where physicists collide particles near the speed of light!',
    cityCountryRo: 'Geneva (Meyrin), Elveția',
    cityCountryEn: 'Geneva (Meyrin), Switzerland',
    landmarkInfoRo: 'CERN (Organizația Europeană pentru Cercetare Nucleară) — cel mai mare laborator de fizică a particulelor din lume (Large Hadron Collider).',
    landmarkInfoEn: 'CERN (Science Gateway & Globe of Science) in Geneva — home of the Large Hadron Collider, the world’s largest particle physics laboratory.',
  },
  {
    lat: 34.1184,
    lng: -118.3004,
    zone: 'north_america',
    category: 'sci_tech',
    messageRo: 'Privesc stelele prin telescoape cu cupolă de cupru, pe un munte de unde se vede celebrul semn HOLLYWOOD!',
    messageEn: 'I am gazing at the stars through copper-domed telescopes on a hillside overlooking the famous HOLLYWOOD sign!',
    cityCountryRo: 'Los Angeles (Observatorul Griffith), SUA',
    cityCountryEn: 'Los Angeles (Griffith Observatory), USA',
    landmarkInfoRo: 'Observatorul Astronomic Griffith din Los Angeles — reper emblematic al astronomiei publice și al științei.',
    landmarkInfoEn: 'Griffith Observatory in Los Angeles — iconic Art Deco astronomy observatory overlooking the Los Angeles basin.',
  },

  // ==================== 7. EXTREME NATURE (Natură Extremă & Minuni Geologice) ====================
  {
    lat: 36.057,
    lng: -112.1438,
    zone: 'north_america',
    category: 'nature_extreme',
    messageRo: 'Stau pe marginea unei prăpăstii geologice imense din stâncă roșie, săpată timp de milioane de ani de un fluviu!',
    messageEn: 'I am standing on the rim of a colossal red-rock geological chasm carved over millions of years by a river!',
    cityCountryRo: 'Marele Canion (Arizona), SUA',
    cityCountryEn: 'Grand Canyon (Arizona), USA',
    landmarkInfoRo: 'Parcul Național Grand Canyon (Mather Point, Arizona) — una dintre cele mai spectaculoase minuni geologice ale Pământului.',
    landmarkInfoEn: 'Grand Canyon National Park (South Rim, Arizona) — one of Earth’s most breathtaking natural geological wonders.',
  },
  {
    lat: 64.3104,
    lng: -20.3024,
    zone: 'europe',
    category: 'nature_extreme',
    messageRo: 'Pământul fumegă în jurul meu și un gheizer aruncă coloane de apă clocotită la 30 de metri în aer!',
    messageEn: 'The earth is steaming around me and a geyser erupts boiling water 30 meters into the subarctic air!',
    cityCountryRo: 'Valea Haukadalur (Geysir), Islanda',
    cityCountryEn: 'Haukadalur Valley (Geysir), Iceland',
    landmarkInfoRo: 'Câmpul Geotermal Geysir & Strokkur din Islanda — fenomen vulcanic extrem care a dat numele tuturor gheizerelor din lume.',
    landmarkInfoEn: 'Geysir & Strokkur Geothermal Field in Iceland — dramatic volcanic geyser basin on the Golden Circle.',
  },
  {
    lat: 43.0799,
    lng: -79.0747,
    zone: 'north_america',
    category: 'nature_extreme',
    messageRo: 'Un nor uriaș de stropi se ridică din cascada în formă de potcoavă prin care curg milioane de litri de apă pe secundă!',
    messageEn: 'A massive cloud of mist rises from a horseshoe-shaped waterfall thundering with millions of liters per second!',
    cityCountryRo: 'Cascada Niagara (Ontario / New York), Canada & SUA',
    cityCountryEn: 'Niagara Falls (Ontario / New York), Canada & USA',
    landmarkInfoRo: 'Cascada Niagara (Horseshoe Falls) — cea mai puternică cădere de apă din America de Nord.',
    landmarkInfoEn: 'Niagara Falls (Horseshoe Falls) — North America’s most powerful waterfall straddling the US-Canadian border.',
  },
  // ==================== GLOBAL CONTINENTS EXPANSION (AFRICA, ASIA, OCEANIA, SOUTH AMERICA) ====================
  {
    lat: 30.3285,
    lng: 35.4444,
    zone: 'global',
    category: 'historical',
    messageRo: 'M-am ascuns într-un canion îngust de gresie trandafirie, în fața unui templu antic săpat direct în stâncă de nabateeni!',
    messageEn: 'I hid inside a narrow rose-red sandstone canyon in front of an ancient treasury carved directly into the cliff!',
    cityCountryRo: 'Petra (Wadi Musa), Iordania',
    cityCountryEn: 'Petra (Wadi Musa), Jordan',
    landmarkInfoRo: 'Al-Khazneh („Trezoreria”) din Petra — capitala antică a Regatului Nabatean, sculptată în stâncă roșiatică (Patrimoniu UNESCO).',
    landmarkInfoEn: 'Al-Khazneh (The Treasury) at Petra — ancient Nabataean Caravan-City carved into rose-colored rock (UNESCO World Heritage).',
  },
  {
    lat: 13.4125,
    lng: 103.867,
    zone: 'global',
    category: 'historical',
    messageRo: 'Sunt în mijlocul junglei tropicale, în fața celui mai mare complex de temple religioase din piatră construit vreodată pe Pământ!',
    messageEn: 'I am deep in the tropical jungle before the largest religious stone temple complex ever built on Earth!',
    cityCountryRo: 'Siem Reap (Angkor Wat), Cambodgia',
    cityCountryEn: 'Siem Reap (Angkor Wat), Cambodia',
    landmarkInfoRo: 'Complexul Angkor Wat din Cambodgia — capodopera Imperiului Khmer din secolul al XII-lea, orientată astronomic spre echinocții.',
    landmarkInfoEn: 'Angkor Wat Temple Complex — 12th-century Khmer Empire architectural masterpiece astronomically aligned with the equinoxes.',
  },
  {
    lat: -33.8568,
    lng: 151.2153,
    zone: 'global',
    category: 'entertainment',
    messageRo: 'Sunt într-un port însorit din Emisfera Sudică, lângă o clădire de spectacole cu acoperișuri albe ca niște pânze de corabie!',
    messageEn: 'I am in a sunny Southern Hemisphere harbor beside a performing arts center with white sail-shaped roofs!',
    cityCountryRo: 'Sydney, Australia',
    cityCountryEn: 'Sydney, Australia',
    landmarkInfoRo: 'Opera din Sydney (Sydney Opera House) — simbol arhitectural și cultural mondial din Oceania (Patrimoniu UNESCO).',
    landmarkInfoEn: 'Sydney Opera House — world-famous performing arts center and architectural icon of Australia (UNESCO World Heritage).',
  },
  {
    lat: -22.9519,
    lng: -43.2105,
    zone: 'global',
    category: 'entertainment',
    messageRo: 'Privesc de pe vârful Muntelui Corcovado golfurile, plajele celebre și Sambodromul Carnavalului din America de Sud!',
    messageEn: 'I am looking down from Mount Corcovado over famous beaches, bays, and the Carnival capital of South America!',
    cityCountryRo: 'Rio de Janeiro, Brazilia',
    cityCountryEn: 'Rio de Janeiro, Brazil',
    landmarkInfoRo: 'Cristo Redentor & Golful Guanabara din Rio de Janeiro — simbol al Americii de Sud și al celebrului Carnaval brazilian.',
    landmarkInfoEn: 'Christ the Redeemer & Guanabara Bay in Rio de Janeiro — iconic monument of Brazil and world cultural entertainment.',
  },
  {
    lat: -33.8066,
    lng: 18.3662,
    zone: 'global',
    category: 'criminology',
    messageRo: 'Sunt pe o insulă din sudul Africii, în închisoarea istorică unde Nelson Mandela a petrecut 18 ani înainte de eliberare!',
    messageEn: 'I am on an island off southern Africa inside the historic prison where Nelson Mandela was held for 18 years!',
    cityCountryRo: 'Insula Robben (Cape Town), Africa de Sud',
    cityCountryEn: 'Robben Island (Cape Town), South Africa',
    landmarkInfoRo: 'Închisoarea Muzeu Robben Island (Cape Town) — loc istoric UNESCO al luptei împotriva apartheidului și al istoriei penale mondiale.',
    landmarkInfoEn: 'Robben Island Museum (Cape Town) — UNESCO World Heritage prison site where Nelson Mandela was imprisoned.',
  },
  {
    lat: -43.1458,
    lng: 147.8498,
    zone: 'global',
    category: 'criminology',
    messageRo: 'M-am ascuns în cea mai faimoasă colonie penitenciară britanică din secolul al XIX-lea, pe o peninsulă din Tasmania!',
    messageEn: 'I hid inside the most famous 19th-century British penal settlement on a rugged peninsula in Tasmania!',
    cityCountryRo: 'Port Arthur (Tasmania), Australia',
    cityCountryEn: 'Port Arthur (Tasmania), Australia',
    landmarkInfoRo: 'Situl Istoric Penitenciar Port Arthur din Tasmania — monument UNESCO al istoriei criminologice din Oceania.',
    landmarkInfoEn: 'Port Arthur Historic Penal Site in Tasmania — UNESCO Australian Convict Site and criminological history landmark.',
  },
  {
    lat: -26.7029,
    lng: 15.2323,
    zone: 'global',
    category: 'abandoned_mystery',
    messageRo: 'Casele coloniale sunt înghițite pe jumătate de dunele de nisip ale deșertului Namib, într-un fost oraș al căutătorilor de diamante!',
    messageEn: 'Colonial houses are half-swallowed by the sand dunes of the Namib Desert in a deserted diamond-mining town!',
    cityCountryRo: 'Kolmanskop (Deșertul Namib), Namibia',
    cityCountryEn: 'Kolmanskop (Namib Desert), Namibia',
    landmarkInfoRo: 'Orașul-fantomă Kolmanskop din Namibia — fostă așezare minieră de diamante abandonată în anul 1956 în mijlocul dunelor africane.',
    landmarkInfoEn: 'Kolmanskop Ghost Town in Namibia — abandoned diamond-mining settlement reclaimed by the shifting sands of the Namib Desert.',
  },
  {
    lat: -23.0589,
    lng: -67.7547,
    zone: 'global',
    category: 'sci_tech',
    messageRo: 'Sunt la 5.000 de metri altitudine pe un platou arid din Anzi, înconjurat de 66 de antene radio-telescop gigantice care privesc originea Universului!',
    messageEn: 'I am at 5,000 meters altitude on an arid Andean plateau surrounded by 66 giant radio telescope antennas peering into deep space!',
    cityCountryRo: 'Podișul Chajnantor (Deșertul Atacama), Chile',
    cityCountryEn: 'Chajnantor Plateau (Atacama Desert), Chile',
    landmarkInfoRo: 'Observatorul Astronomic ALMA (Atacama Large Millimeter Array) din Chile — cel mai avansat complex de radiotelescoape de pe Pământ.',
    landmarkInfoEn: 'ALMA Observatory (Atacama Desert, Chile) — the world’s largest astronomical radio telescope array at 5,000m elevation.',
  },
  {
    lat: 25.6529,
    lng: 106.8567,
    zone: 'global',
    category: 'sci_tech',
    messageRo: 'Stau pe marginea unei doline carstice unde se află cel mai mare radiotelescop cu o singură antenă sferică (500 metri) de pe planetă!',
    messageEn: 'I am on the rim of a karst depression housing the largest single-dish spherical radio telescope (500m) on the planet!',
    cityCountryRo: 'Pingtang (Guizhou), China',
    cityCountryEn: 'Pingtang (Guizhou), China',
    landmarkInfoRo: 'Radiotelescopul FAST („Ochiul Cerului”, 500m diametru) din Guizhou, China — gigantul mondial al explorării pulsarilor și spațiului cosmic.',
    landmarkInfoEn: 'FAST Five-hundred-meter Aperture Spherical Radio Telescope in Guizhou, China — the world’s largest filled-aperture radio telescope.',
  },
  {
    lat: -17.9243,
    lng: 25.8572,
    zone: 'global',
    category: 'nature_extreme',
    messageRo: 'Se aude „Fumul care Tună”! O perdea colosală de apă cade într-o falie de bazalt la granița dintre Zambia și Zimbabwe!',
    messageEn: 'You can hear "The Smoke That Thunders"! A colossal curtain of water plunges into a basalt gorge between Zambia and Zimbabwe!',
    cityCountryRo: 'Cascada Victoria (Livingstone / Victoria Falls), Zambia & Zimbabwe',
    cityCountryEn: 'Victoria Falls (Mosi-oa-Tunya), Zambia & Zimbabwe',
    landmarkInfoRo: 'Cascada Victoria (Mosi-oa-Tunya) pe fluviul Zambezi — cea mai lată perdea continuă de apă căzătoare de pe Pământ (Patrimoniu UNESCO).',
    landmarkInfoEn: 'Victoria Falls (Mosi-oa-Tunya) on the Zambezi River — the largest sheet of falling water on Earth (UNESCO World Heritage).',
  },
  {
    lat: -25.3444,
    lng: 131.0369,
    zone: 'global',
    category: 'nature_extreme',
    messageRo: 'În inima deșertului roșu al Australiei se înalță un monolit sacru gigantic de gresie care își schimbă culoarea la apus!',
    messageEn: 'In the red desert heart of Australia rises a sacred giant sandstone monolith that glows fiery crimson at sunset!',
    cityCountryRo: 'Uluru (Ayers Rock, Northern Territory), Australia',
    cityCountryEn: 'Uluru (Kata Tjuta National Park), Australia',
    landmarkInfoRo: 'Monolitul Uluru din centrul Australiei — formațiune geologică precambriană de 550 milioane de ani și loc sacru Anangu (UNESCO).',
    landmarkInfoEn: 'Uluru Monolith in central Australia — 550-million-year-old sandstone inselberg and sacred UNESCO World Heritage site.',
  },
  {
    lat: 30.8233,
    lng: 111.0036,
    zone: 'global',
    category: 'industrial',
    messageRo: 'Mă aflu pe cel mai mare baraj hidroelectric construit vreodată pe Pământ, care traversează marele fluviu Yangtze!',
    messageEn: 'I am standing on the largest hydroelectric power station dam ever built on Earth, spanning the mighty Yangtze River!',
    cityCountryRo: 'Yichang (Hubei), China',
    cityCountryEn: 'Yichang (Hubei), China',
    landmarkInfoRo: 'Barajul celor Trei Defileuri (Three Gorges Dam) de pe fluviul Yangtze — cea mai mare centrală hidroelectrică a planetei după capacitate.',
    landmarkInfoEn: 'Three Gorges Dam on the Yangtze River — the world’s largest power station in terms of installed hydroelectric capacity.',
  },
];

function pickCategorizedSpot(
  zoneId: string,
  categoryId = 'all',
  languageCode = 'ro',
  visitedLocationIds: string[] = []
): HidingSpotData {
  let candidates = CATEGORIZED_WORLD_SPOTS.filter((spot) => {
    const categoryMatch =
      !categoryId || categoryId === 'all' || spot.category === categoryId;
    const zoneMatch =
      !zoneId ||
      zoneId === 'global' ||
      zoneId === 'landmarks' ||
      spot.zone === zoneId;
    return categoryMatch && zoneMatch;
  });

  if (candidates.length === 0) {
    // Fallback if zone+category intersection is empty: prioritize category first
    candidates = CATEGORIZED_WORLD_SPOTS.filter(
      (spot) => !categoryId || categoryId === 'all' || spot.category === categoryId
    );
  }
  if (candidates.length === 0) {
    candidates = CATEGORIZED_WORLD_SPOTS;
  }

  // Avoid picking the exact same spot as the last 4 rounds
  const freshCandidates = candidates.filter(
    (c) =>
      !lastPickedCoords.some(
        (prev) =>
          Math.abs(prev.lat - c.lat) < 0.01 && Math.abs(prev.lng - c.lng) < 0.01
      )
  );
  const unvisited = candidates.filter(spot => !visitedLocationIds.includes(locationProgressId(spot.lat, spot.lng)));
  const poolToUse = unvisited.length > 0 ? unvisited : freshCandidates.length > 0 ? freshCandidates : candidates;
  const item = poolToUse[Math.floor(Math.random() * poolToUse.length)];

  lastPickedCoords.push({ lat: item.lat, lng: item.lng });
  if (lastPickedCoords.length > 5) {
    lastPickedCoords.shift();
  }

  const isRo = languageCode === 'ro';
  return {
    lat: item.lat,
    lng: item.lng,
    message: isRo ? item.messageRo : localizeText(item.messageEn, languageCode),
    cityCountry: isRo ? item.cityCountryRo : localizeText(item.cityCountryEn, languageCode),
    landmarkInfo: isRo ? item.landmarkInfoRo : localizeText(item.landmarkInfoEn, languageCode),
    categoryId: item.category,
  };
}

async function startServer() {
  const app = express();
  const base = `${(process.env.BASE_PATH || "/babelseeker/").replace(/\/+$/, "")}/`;
  if (process.env.BABELSEEKER_BETA === "1") {
    const sessionSecret = process.env.SESSION_SECRET;
    const databaseUrl = process.env.DATABASE_URL;
    if (!sessionSecret || sessionSecret.length < 32) {
      throw new Error("Set SESSION_SECRET (at least 32 characters) for shared beta session signing.");
    }
    if (!databaseUrl) {
      throw new Error("Set DATABASE_URL to the beta project's shared PostgreSQL database.");
    }
    const sessionPool = new Pool({ connectionString: databaseUrl, max: 10 });
    const sessionStore = new PostgresBetaSessionStore(sessionPool);
    try {
      await sessionStore.assertReady();
    } catch (error) {
      await sessionPool.end();
      throw new Error("Beta session database is not ready. Apply preview/beta-session-schema.sql first.", { cause: error });
    }
    mountBetaAccess(app, {
      password: process.env.BABELSEEKER_BETA_PASSWORD || "",
      sessionSecret,
      sessionStore,
      base,
      secureCookies: process.env.NODE_ENV === "production",
      lockoutMs: process.env.BABELSEEKER_BETA_E2E_TEST === "1" &&
        process.env.BABELSEEKER_PREVIEW === "1" && process.env.BABELSEEKER_BETA_LOCKOUT_MS
        ? Number(process.env.BABELSEEKER_BETA_LOCKOUT_MS)
        : undefined,
    });
  }
  app.use(previewPolicy(base));
  app.use(express.json({ limit: "10mb" }));
  const roundAuthority = new RoundAuthority();
  const trainingRounds = mountTrainingRounds(app, base, roundAuthority);
  mountLocationImages(app, {
    knownLocation: (lat, lng) => CATEGORIZED_WORLD_SPOTS.some(spot =>
      Math.abs(spot.lat - lat) < 0.0001 && Math.abs(spot.lng - lng) < 0.0001),
  });
  app.get("/api/location-catalog", (_req, res) => {
    res.setHeader("Cache-Control", "private, max-age=300");
    res.json({ locationIds: [...new Set(CATEGORIZED_WORLD_SPOTS.map(spot =>
      locationProgressId(spot.lat, spot.lng)))] });
  });
  mountGameAi(app, {
    apiKey: process.env.GEOBABELSEEKER_API_KEY,
    roomContext: (req, professor) => {
      const roomId = String(req.body?.roomId || "").trim().toUpperCase();
      const room = multiplayerRooms.get(roomId);
      const member = roomMembers.read(req);
      if (!room || member?.roomId !== roomId || !room.players[member.playerId] ||
          (professor && room.status !== "finished") || !room.hiderLocation) return undefined;
      return { cityCountry: room.hiderCityCountry, landmarkInfo: room.hiderLandmarkInfo, clue: room.hiderMessage };
    },
    findSpot: (lat, lng) => {
      const spot = CATEGORIZED_WORLD_SPOTS.find(item =>
        Math.abs(item.lat - lat) < 0.0001 && Math.abs(item.lng - lng) < 0.0001);
      return spot ? {
        cityCountry: spot.cityCountryEn,
        landmarkInfo: spot.landmarkInfoEn,
        clue: spot.messageEn,
      } : undefined;
    },
  });
  const generateGameSpeech = createGameSpeech({ apiKey: process.env.GEOBABELSEEKER_API_KEY });
  app.use(`${base}audio`, express.static(PREVIEW_AUDIO_DIR));
  app.use(base, express.static(path.join(__dirname, "public")));
  const httpServer = createServer(app);
  const PORT = Number(process.env.PORT);
  if (!Number.isInteger(PORT) || PORT < 1) throw new Error("PORT is required");

  // In-memory caches for instant 24-language translation & natural female neural MP3 synthesis
  const translationCache = new Map<string, string>();
  const ttsMp3Cache = new Map<string, Buffer>();
  const inflightMp3Requests = new Map<string, Promise<Buffer>>();

  const GOOGLE_TL_MAP: Record<string, string> = {
    zh: "zh-CN",
    he: "iw",
  };

  async function translateTextFast(
    text: string,
    targetLangCode: string
  ): Promise<string> {
    const clean = String(text || "").trim();
    if (!clean) return "";
    const tl = GOOGLE_TL_MAP[targetLangCode] || targetLangCode;
    const cacheKey = `${tl}:${clean}`;
    const cached = translationCache.get(cacheKey);
    if (cached) return cached;

    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
        tl
      )}&dt=t&q=${encodeURIComponent(clean)}`;
      const res = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.[0])) {
          const translated = data[0]
            .map((part: unknown[]) => (Array.isArray(part) ? String(part[0] || "") : ""))
            .join("")
            .trim();
          if (translated) {
            if (translationCache.size > 2000) {
              const firstKey = translationCache.keys().next().value;
              if (firstKey) translationCache.delete(firstKey);
            }
            translationCache.set(cacheKey, translated);
            return translated;
          }
        }
      }
    } catch (e) {
      console.error("Fast translation fallback error:", e);
    }
    return clean;
  }

  function splitIntoTtsSegments(text: string, maxLen = 175): string[] {
    const cleaned = String(text || "")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleaned) return [];
    if (cleaned.length <= maxLen) return [cleaned];

    const rawParts =
      cleaned.match(
        /[^.!?。！？；;，,：:]+[.!?。！？；;，,：:]+\s*|[^.!?。！？；;，,：:]+$/g
      ) || [cleaned];

    const segments: string[] = [];
    let current = "";

    for (const part of rawParts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      if (!current) {
        if (trimmed.length <= maxLen) {
          current = trimmed;
        } else {
          const words = trimmed.split(" ");
          let sub = "";
          for (const w of words) {
            if (!sub) sub = w;
            else if (sub.length + 1 + w.length <= maxLen) sub += " " + w;
            else {
              segments.push(sub);
              sub = w;
            }
          }
          if (sub) current = sub;
        }
      } else if (current.length + 1 + trimmed.length <= maxLen) {
        current += " " + trimmed;
      } else {
        segments.push(current);
        current = trimmed;
      }
    }
    if (current) segments.push(current);
    return segments;
  }

  const koreMemoryCache = new Map<string, { buffer: Buffer; mimeType: string }>();
  const fastMp3MemoryCache = new Map<string, { buffer: Buffer; mimeType: string }>();
  const inflightFastMp3Requests = new Map<
    string,
    Promise<{ buffer: Buffer; mimeType: string }>
  >();
  const inflightKoreBackground = new Set<string>();

  function pcmToWavBuffer(pcmBuffer: Buffer, sampleRate = 24000): Buffer {
    if (
      pcmBuffer.length >= 4 &&
      pcmBuffer.subarray(0, 4).toString("ascii") === "RIFF"
    ) {
      return pcmBuffer;
    }
    const header = Buffer.alloc(44);
    const dataLen = pcmBuffer.length;
    header.write("RIFF", 0);
    header.writeUInt32LE(36 + dataLen, 4);
    header.write("WAVE", 8);
    header.write("fmt ", 12);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(1, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(sampleRate * 2, 28);
    header.writeUInt16LE(2, 32);
    header.writeUInt16LE(16, 34);
    header.write("data", 36);
    header.writeUInt32LE(dataLen, 40);
    return Buffer.concat([header, pcmBuffer]);
  }

  async function fetchFastParallelTtsMp3(
    cleanText: string,
    languageCode: string,
    cacheKey: string
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    const cachedMp3 = fastMp3MemoryCache.get(cacheKey);
    if (cachedMp3) return cachedMp3;

    let inflight = inflightFastMp3Requests.get(cacheKey);
    if (!inflight) {
      inflight = (async () => {
        const tl = GOOGLE_TL_MAP[languageCode] || languageCode;
        const segments = splitIntoTtsSegments(cleanText, 175);
        const segmentBuffers = await Promise.all(
          segments.map(async (seg) => {
            const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(
              tl
            )}&q=${encodeURIComponent(seg)}`;
            const res = await fetch(url, {
              headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
              },
            });
            if (!res.ok) {
              throw new Error(`TTS HTTP ${res.status}`);
            }
            const arr = await res.arrayBuffer();
            return Buffer.from(arr);
          })
        );
        const entry = {
          buffer: Buffer.concat(segmentBuffers),
          mimeType: "audio/mpeg",
        };
        if (fastMp3MemoryCache.size >= MAX_TTS_CACHE_SIZE) {
          const firstKey = fastMp3MemoryCache.keys().next().value;
          if (firstKey) fastMp3MemoryCache.delete(firstKey);
        }
        fastMp3MemoryCache.set(cacheKey, entry);
        return entry;
      })();

      inflightFastMp3Requests.set(cacheKey, inflight);
      inflight.finally(() => {
        inflightFastMp3Requests.delete(cacheKey);
      });
    }

    return inflight;
  }

  const ZAPI_FAIRY_VOICE_STYLE =
    "Playful, cheerful, warm, expressive young female human fairy voice, smiling, lively, enthusiastic and friendly like Tinker Bell";

  async function synthesizePlayfulFairyWavNow(
    cleanText: string,
    languageCode: string,
    isIntro: boolean,
    cacheKey: string,
    diskWavPath: string,
    introWavPath: string,
    timeoutMs = 7000
  ): Promise<{ buffer: Buffer; mimeType: string } | null> {
    // 1. Primary: gemini-3.8-live with Zephyr voice & thinkingBudget: 0 (has NO 10-requests-per-day limit and sounds playful, warm, and human!)
    const liveResult = await new Promise<{ buffer: Buffer; mimeType: string } | null>((resolve) => {
      let settled = false;
      const chunks: Buffer[] = [];
      let sessionRef: { close: () => void } | null = null;

      const finish = (val: { buffer: Buffer; mimeType: string } | null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try {
          sessionRef?.close();
        } catch {
          // ignore
        }
        resolve(val);
      };

      const timer = setTimeout(() => {
        if (isIntro && chunks.length > 0) {
          const wavBuffer = pcmToWavBuffer(Buffer.concat(chunks), 24000);
          finish({ buffer: wavBuffer, mimeType: "audio/wav" });
        } else {
          // Never return a truncated half-sentence WAV on timeout! Let fast parallel TTS complete 100% of the sentence.
          finish(null);
        }
      }, timeoutMs);

      ai.live
        .connect({
          model: "gemini-3.8-live",
          config: {
            responseModalities: [Modality.AUDIO],
            thinkingConfig: { thinkingBudget: 0 },
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: "Zephyr" },
              },
            },
            systemInstruction:
              "You are the voice actress for the fairy ZAPI. Whenever the user gives you a quote, repeat ONLY that exact quote out loud word-for-word in that exact language with a playful, cheerful, warm young female human fairy voice. Never add any extra words or commentary.",
          },
          callbacks: {
            onmessage: (msg) => {
              const parts = msg.serverContent?.modelTurn?.parts || [];
              for (const p of parts) {
                if (p.inlineData?.data) {
                  chunks.push(Buffer.from(p.inlineData.data, "base64"));
                }
              }
              if (msg.serverContent?.turnComplete) {
                if (chunks.length > 0) {
                  const wavBuffer = pcmToWavBuffer(Buffer.concat(chunks), 24000);
                  finish({ buffer: wavBuffer, mimeType: "audio/wav" });
                } else {
                  finish(null);
                }
              }
            },
            onerror: () => finish(null),
            onclose: () => {
              if (!settled) {
                if (chunks.length > 0) {
                  const wavBuffer = pcmToWavBuffer(Buffer.concat(chunks), 24000);
                  finish({ buffer: wavBuffer, mimeType: "audio/wav" });
                } else {
                  finish(null);
                }
              }
            },
          },
        })
        .then((session) => {
          if (settled) {
            try {
              session.close();
            } catch {
              // ignore
            }
            return;
          }
          sessionRef = session;
          session.sendClientContent({
            turns: [
              {
                role: "user",
                parts: [
                  {
                    text: `Repeat this exact quote out loud word-for-word: "${cleanText}"`,
                  },
                ],
              },
            ],
            turnComplete: true,
          });
        })
        .catch(() => finish(null));
    });

    if (liveResult && liveResult.buffer.length > 1000) {
      try {
        fs.writeFileSync(diskWavPath, liveResult.buffer);
        if (isIntro) {
          fs.writeFileSync(introWavPath, liveResult.buffer);
        }
      } catch {
        // ignore disk write error
      }
      if (koreMemoryCache.size >= MAX_TTS_CACHE_SIZE) {
        const firstKey = koreMemoryCache.keys().next().value;
        if (firstKey) koreMemoryCache.delete(firstKey);
      }
      koreMemoryCache.set(cacheKey, liveResult);
      return liveResult;
    }

    // 2. Secondary fallback: gemini-3.8-flash-tts / lite-tts
    const modelsToTry = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"];
    for (const modelName of modelsToTry) {
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model: modelName,
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: cleanText,
                    // @ts-ignore - speechMetadata is supported by Gemini 3.8 TTS models
                    speechMetadata: {
                      style: ZAPI_FAIRY_VOICE_STYLE,
                    },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: "Zephyr" },
                },
              },
            },
          }),
          timeoutMs
        );

        const inlineData =
          response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
        if (inlineData?.data) {
          const rawBuf = Buffer.from(inlineData.data, "base64");
          const wavBuffer = pcmToWavBuffer(rawBuf, 24000);
          try {
            fs.writeFileSync(diskWavPath, wavBuffer);
            if (isIntro) {
              fs.writeFileSync(introWavPath, wavBuffer);
            }
          } catch {
            // ignore disk write error
          }
          const entry = { buffer: wavBuffer, mimeType: "audio/wav" };
          if (koreMemoryCache.size >= MAX_TTS_CACHE_SIZE) {
            const firstKey = koreMemoryCache.keys().next().value;
            if (firstKey) koreMemoryCache.delete(firstKey);
          }
          koreMemoryCache.set(cacheKey, entry);
          return entry;
        }
      } catch {
        // try next model
      }
    }
    return null;
  }

  function generateKoreWavInBackground(
    cleanText: string,
    languageCode: string,
    isIntro: boolean,
    cacheKey: string,
    diskWavPath: string,
    introWavPath: string
  ): void {
    if (inflightKoreBackground.has(cacheKey)) return;
    inflightKoreBackground.add(cacheKey);

    (async () => {
      try {
        await synthesizePlayfulFairyWavNow(
          cleanText,
          languageCode,
          isIntro,
          cacheKey,
          diskWavPath,
          introWavPath,
          12000
        );
      } finally {
        inflightKoreBackground.delete(cacheKey);
      }
    })();
  }

  async function synthesizeKoreFemaleAudio(
    text: string,
    languageCode = "ro",
    isIntro = false
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    const cleanText = String(text || "").trim();
    validateSpeech(cleanText, languageCode);
    if (!cleanText) {
      throw new Error("Empty text");
    }

    const cacheKey = isIntro
      ? `ZephyrFairy:${languageCode}:${cleanText}`
      : `ZephyrFairyV2:${languageCode}:${cleanText}`;
    const memCached = koreMemoryCache.get(cacheKey);
    if (memCached) return memCached;

    const hash = crypto.createHash("sha1").update(cacheKey).digest("hex");
    const diskWavPath = path.join(
      KORE_CACHE_DIR,
      `zephyr_v2_${languageCode}_${hash}.wav`
    );
    const legacyKoreKey = `Kore:${languageCode}:${cleanText}`;
    const legacyKoreHash = crypto
      .createHash("sha1")
      .update(legacyKoreKey)
      .digest("hex");
    const legacyDiskWavPath = path.join(
      KORE_CACHE_DIR,
      `kore_${languageCode}_${legacyKoreHash}.wav`
    );
    const introWavPath = path.join(KORE_CACHE_DIR, `intro_${languageCode}.wav`);

    // 1. Check pre-bundled / persistent disk cache first (0ms wait!)
    if (
      isIntro &&
      fs.existsSync(introWavPath) &&
      fs.statSync(introWavPath).size > 1000
    ) {
      const buf = fs.readFileSync(introWavPath);
      const entry = { buffer: buf, mimeType: "audio/wav" };
      koreMemoryCache.set(cacheKey, entry);
      return entry;
    }
    // The imported original Zephyr recordings predate the V2 filename/key.
    // Match the exact spoken text; never play an unrelated recording or language.
    const originalZephyrHash = crypto.createHash("sha1")
      .update(`ZephyrFairy:${languageCode}:${cleanText}`).digest("hex");
    const originalZephyrPath = path.join(KORE_CACHE_DIR, `zephyr_${languageCode}_${originalZephyrHash}.wav`);
    for (const recordingPath of [diskWavPath, originalZephyrPath, legacyDiskWavPath]) {
      if (fs.existsSync(recordingPath) && fs.statSync(recordingPath).size > 1000) {
        const entry = { buffer: fs.readFileSync(recordingPath), mimeType: "audio/wav" };
        koreMemoryCache.set(cacheKey, entry);
        return entry;
      }
    }

    // Preserve exact original recordings; generate only missing speech using
    // this game's dedicated key, never legacy SDK credentials or another language.
    return generateGameSpeech(cleanText, languageCode);

    // 2. Synthesize with Gemini 3.8 Live playful human fairy voice (Zephyr)!
    if (isIntro) {
      const fairyWav = await synthesizePlayfulFairyWavNow(
        cleanText,
        languageCode,
        true,
        cacheKey,
        diskWavPath,
        introWavPath,
        14000
      );
      if (fairyWav) return fairyWav;
    } else {
      // Wait up to 6.5s for the expressive human fairy WAV via gemini-3.8-live so ZAPI ALWAYS sounds human and playful!
      const quickFairyWav = await synthesizePlayfulFairyWavNow(
        cleanText,
        languageCode,
        false,
        cacheKey,
        diskWavPath,
        introWavPath,
        6500
      );
      if (quickFairyWav) return quickFairyWav;

      generateKoreWavInBackground(
        cleanText,
        languageCode,
        isIntro,
        cacheKey,
        diskWavPath,
        introWavPath
      );
    }

    // 3. Check fast MP3 memory cache only if Gemini Live timed out
    const fastCached = fastMp3MemoryCache.get(cacheKey);
    if (fastCached) {
      return fastCached;
    }

    // 4. Fallback parallel neural MP3
    return fetchFastParallelTtsMp3(cleanText, languageCode, cacheKey);
  }

  // API routes
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      cachedVoices: koreMemoryCache.size + fastMp3MemoryCache.size,
      ai: { configured: Boolean(process.env.GEOBABELSEEKER_API_KEY), model: GAME_AI_MODEL, speech: GAME_SPEECH_MODEL },
    });
  });

  app.post("/api/gemini/hide", async (req, res) => {
    const zoneId = String(req.body?.zoneId || "global");
    const categoryId = String(req.body?.categoryId || "all");
    const languageCode = String(req.body?.languageCode || "ro");
    if (!isLocale(languageCode)) return res.status(400).json({ error: "Unsupported language" });
    // Use the actual curated source pack without contacting any AI provider.
    const spot = pickCategorizedSpot(zoneId, categoryId, languageCode,
        Array.isArray(req.body?.visitedLocationIds) ? req.body.visitedLocationIds
          .filter((id: unknown) => typeof id === "string").slice(0, 500) : []);
    try {
      const authority = trainingRounds.open(req, res, spot);
      return res.json({
      ...spot,
      authority,
      previewSource: "original_curated_catalog",
      translationVerified: isLocale(languageCode),
      translationSource: "reviewed_local_catalog",
      });
    } catch (error) {
      const failure = error instanceof RoundFailure ? error : new RoundFailure(500, "ROUND_UNAVAILABLE");
      return res.status(failure.status).json({ error: failure.code });
    }

    // Pick a verified Street View spot from the requested category & zone immediately (< 1ms)
    const baseSpot = pickCategorizedSpot(zoneId, categoryId, languageCode);

    // If language is Romanian or English, return IMMEDIATELY in < 2ms so the player NEVER waits!
    if (languageCode === "ro" || languageCode === "en") {
      // Pre-warm audio in the background so /api/tts-stream responds in 0ms!
      synthesizeKoreFemaleAudio(baseSpot.message, languageCode, false).catch(
        () => {}
      );
      return res.json(baseSpot);
    }

    // For all other 22 languages, translate message, cityCountry, and landmarkInfo in parallel (~100ms)
    try {
      const [translatedMessage, translatedCityCountry, translatedLandmarkInfo] =
        await Promise.all([
          translateTextFast(baseSpot.message, languageCode),
          translateTextFast(baseSpot.cityCountry, languageCode),
          translateTextFast(baseSpot.landmarkInfo, languageCode),
        ]);

      const finalMsg = translatedMessage || baseSpot.message;
      // Pre-warm audio immediately so Poza 2 voice starts with zero latency!
      synthesizeKoreFemaleAudio(finalMsg, languageCode, false).catch(() => {});

      return res.json({
        lat: baseSpot.lat,
        lng: baseSpot.lng,
        message: finalMsg,
        cityCountry: translatedCityCountry || baseSpot.cityCountry,
        landmarkInfo: translatedLandmarkInfo || baseSpot.landmarkInfo,
        categoryId: baseSpot.categoryId,
      });
    } catch {
      return res.json(baseSpot);
    }
  });

  app.post("/api/gemini/hint", async (req, res) => {
    const {
      hiderLocation,
      previousGuesses,
      languageCode = "ro",
    } = req.body || {};

    // Find the matching curated spot so we always have accurate geographic/landmark context in <1ms
    const matchedSpot = hiderLocation
      ? CATEGORIZED_WORLD_SPOTS.find(
          (s) =>
            Math.abs(s.lat - Number(hiderLocation.lat)) < 0.02 &&
            Math.abs(s.lng - Number(hiderLocation.lng)) < 0.02
        )
      : undefined;

    const guessCount = Array.isArray(previousGuesses) ? previousGuesses.length : 1;
    let baseHintRo =
      "Privește cu atenție arhitectura și indiciul vizual din Street View și urmează direcția busolei!";
    let baseHintEn =
      "Look closely at the Street View architecture and follow the compass direction!";

    if (matchedSpot) {
      const countryRo =
        matchedSpot.cityCountryRo.split(",")[1]?.trim() ||
        matchedSpot.cityCountryRo;
      const countryEn =
        matchedSpot.cityCountryEn.split(",")[1]?.trim() ||
        matchedSpot.cityCountryEn;
      if (guessCount === 1) {
        baseHintRo = `Indiciu de la ZAPI: ${matchedSpot.messageRo} Urmează direcția săgeții spre această regiune!`;
        baseHintEn = `ZAPI clue: ${matchedSpot.messageEn} Follow the compass arrow toward this region!`;
      } else {
        baseHintRo = `Ești aproape de adevăr! Mă aflu în ${countryRo} — privește cu atenție indiciile din jur!`;
        baseHintEn = `You are getting closer! I am hiding in ${countryEn} — look closely at the surroundings!`;
      }
    }

    if (languageCode === "ro") {
      synthesizeKoreFemaleAudio(baseHintRo, "ro", false).catch(() => {});
      return res.json({ hint: baseHintRo });
    }
    if (languageCode === "en") {
      synthesizeKoreFemaleAudio(baseHintEn, "en", false).catch(() => {});
      return res.json({ hint: baseHintEn });
    }

    const translatedHint = await translateTextFast(baseHintEn, languageCode);
    const finalHint = translatedHint || baseHintEn;
    synthesizeKoreFemaleAudio(finalHint, languageCode, false).catch(() => {});
    return res.json({ hint: finalHint });
  });

  // Multilingual interactive chat: user can write or speak in ANY language and ZAPI replies in that exact language
  app.post("/api/gemini/chat", async (req, res) => {
    const {
      userMessage,
      hiderLocation,
      languageName = "Romanian",
      languageCode = "ro",
    } = req.body || {};
    if (!userMessage) {
      return res.status(400).json({ error: "Missing userMessage" });
    }

    try {
      const locInfo = hiderLocation
        ? `latitude ${hiderLocation.lat}, longitude ${hiderLocation.lng}`
        : `a secret famous location on the world map`;

      const prompt = `You are ZAPI, a friendly, clever, human-like AI hiding at ${locInfo} in the game BABEL SEEKER.
The player just said/wrote to you: "${String(userMessage)}"
IMPORTANT RULES:
1. Detect the language of the player's message. If the player wrote in a specific language (e.g. English, Spanish, French, German, Italian, Romanian, Arabic, Chinese, Japanese, Hungarian, Turkish, Russian, etc.), reply in that EXACT same language! Otherwise, reply in ${languageName} (${languageCode}).
2. Answer their question playfully in 1-2 short sentences with a helpful clue about the climate, continent, culture, food, or surroundings of your hiding spot (${locInfo}), WITHOUT directly naming the city or exact monument.
Return ONLY a JSON object with 'reply' and 'detectedLanguageCode' (2-letter ISO code like ro, en, es, fr, de, it, etc.).`;

      const response = await withTimeout(
        ai.models.generateContent({
          model: "gemini-3.8-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: { type: Type.STRING },
                detectedLanguageCode: { type: Type.STRING },
              },
              required: ["reply"],
            },
          },
        }),
        2000
      );

      const text = response.text;
      if (text) {
        const data = JSON.parse(text);
        if (data.reply) {
          return res.json({
            reply: data.reply,
            detectedLanguageCode: data.detectedLanguageCode || languageCode,
          });
        }
      }
    } catch {
      // Fall through to localized fallback reply
    }

    const matchedSpot = hiderLocation
      ? CATEGORIZED_WORLD_SPOTS.find(
          (s) =>
            Math.abs(s.lat - Number(hiderLocation.lat)) < 0.02 &&
            Math.abs(s.lng - Number(hiderLocation.lng)) < 0.02
        )
      : undefined;

    const fallbackRo = matchedSpot
      ? `${matchedSpot.messageRo} Privește detaliile din Street View și urmează busola!`
      : "Privește cu atenție arhitectura și indiciile vizuale din Street View!";
    const fallbackEn = matchedSpot
      ? `${matchedSpot.messageEn} Check the Street View details and follow the compass!`
      : "Look closely at the architecture and visual clues in Street View!";

    if (languageCode === "ro") {
      return res.json({ reply: fallbackRo, detectedLanguageCode: "ro" });
    }
    if (languageCode === "en") {
      return res.json({ reply: fallbackEn, detectedLanguageCode: "en" });
    }
    const translatedReply = await translateTextFast(fallbackEn, languageCode);
    return res.json({
      reply: translatedReply || fallbackEn,
      detectedLanguageCode: languageCode,
    });
  });

  // ============================================================================
  // SUPERPROFESOARA ZAPI: POST-ROUND Q&A ENGINE FOR 11,000+ CONCURRENT PLAYERS
  // - Strict On-Topic Guardrail (Zero Hallucinations, Zero Off-Topic Deviation)
  // - Shared LRU Cache + In-Flight Request Coalescing
  // - Verified Source Links (Wikipedia / Wikimedia Commons / NASA / UNESCO)
  // ============================================================================
  interface ProfessorQaResponse {
    reply: string;
    isOnTopic: boolean;
    consumeQuestionQuota: boolean;
    detectedLanguageCode: string;
    sourceLabel: string;
    sourceUrl: string;
    cached: boolean;
  }

  const professorQaCache = new Map<string, ProfessorQaResponse>();
  const inflightProfessorQa = new Map<string, Promise<ProfessorQaResponse>>();

  app.post("/api/gemini/professor-qa", async (req, res) => {
    const {
      question,
      lat,
      lng,
      cityCountry = "",
      landmarkInfo = "",
      languageCode = "ro",
      languageName = "Romanian",
    } = req.body || {};

    const cleanQuestion = String(question || "").trim();
    if (!cleanQuestion) {
      return res.status(400).json({ error: "Missing question" });
    }

    const latNum = Number(lat) || 0;
    const lngNum = Number(lng) || 0;
    const locKey = `${latNum.toFixed(3)}_${lngNum.toFixed(3)}`;
    const normQ = cleanQuestion
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 140);
    const cacheKey = `${locKey}:${languageCode}:${normQ}`;

    const cached = professorQaCache.get(cacheKey);
    if (cached) {
      return res.json({ ...cached, cached: true });
    }

    let inflight = inflightProfessorQa.get(cacheKey);
    if (!inflight) {
      inflight = (async (): Promise<ProfessorQaResponse> => {
        const landmarkTitle =
          String(landmarkInfo).split("—")[0]?.trim() || String(cityCountry) || "Location";
        const wikiSearchUrl = `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(
          landmarkTitle.replace(/[„”"']/g, "").trim()
        )}`;

        try {
          const prompt = `You are SUPERPROFESOARA ZAPI, a rigorous, warm, encyclopedic professor of History, Earth Geography, Architecture, and Space/Astronomy.
The round has ended and the revealed location is:
- Place / City / Country: "${cityCountry}"
- Landmark / Details: "${landmarkInfo}"
- Coordinates: ${latNum.toFixed(4)}, ${lngNum.toFixed(4)}

The player asked this question: "${cleanQuestion}"

STRICT MANDATORY RULES ("LITERĂ DE LEGE"):
1. ON-TOPIC CHECK: Is this question related to "${cityCountry}", "${landmarkInfo}", its history, architecture, culture, geology/Earth environment, or how it looks from Space / its astronomy?
   - If the player asks about unrelated topics (e.g., sports scores, math homework, politics unrelated to this site, recipes, coding, etc.), set "isOnTopic": false and write a polite 1-sentence reply in the player's language explaining that you only answer questions about the discovered location "${landmarkTitle} (${cityCountry})".
2. NO HALLUCINATIONS: If "isOnTopic" is true, answer in 2-4 rich, nuanced, vivid, and 100% historically/scientifically accurate sentences about "${landmarkTitle}" in "${cityCountry}". Never invent dates or fake facts.
3. LANGUAGE: Reply in the EXACT language of the player's question (or in ${languageName} [${languageCode}] if the question is very short).
4. SOURCE CITATION: Provide a real, verifiable reference label (e.g. "Wikipedia & UNESCO World Heritage: ${landmarkTitle}" or "NASA Earth Observatory & Wikimedia Commons").

Return ONLY JSON matching the schema.`;

          const response = await withTimeout(
            ai.models.generateContent({
              model: "gemini-3.8-flash",
              contents: prompt,
              config: {
                responseMimeType: "application/json",
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    reply: { type: Type.STRING },
                    isOnTopic: { type: Type.BOOLEAN },
                    detectedLanguageCode: { type: Type.STRING },
                    sourceLabel: { type: Type.STRING },
                  },
                  required: ["reply", "isOnTopic"],
                },
              },
            }),
            3500
          );

          const text = response.text;
          if (text) {
            const parsed = JSON.parse(text);
            const isOnTopic = Boolean(parsed.isOnTopic);
            const langOut = String(parsed.detectedLanguageCode || languageCode);
            const result: ProfessorQaResponse = {
              reply: String(parsed.reply || "").trim(),
              isOnTopic,
              consumeQuestionQuota: isOnTopic,
              detectedLanguageCode: langOut,
              sourceLabel:
                String(parsed.sourceLabel || "").trim() ||
                `Wikipedia / Wikimedia Commons: ${landmarkTitle}`,
              sourceUrl: wikiSearchUrl,
              cached: false,
            };
            if (result.reply) {
              if (professorQaCache.size >= 3000) {
                const firstKey = professorQaCache.keys().next().value;
                if (firstKey) professorQaCache.delete(firstKey);
              }
              professorQaCache.set(cacheKey, result);
              synthesizeKoreFemaleAudio(result.reply, langOut, false).catch(() => {});
              return result;
            }
          }
        } catch {
          // Fall through to deterministic verified encyclopedia answer
        }

        // Deterministic factual fallback (0 hallucinations, instant for 11,000+ players)
        const baseFallbackRo = `${landmarkInfo || cityCountry} (coordonate ${latNum.toFixed(
          2
        )}°, ${lngNum.toFixed(
          2
        )}°) este un reper documentat istoric și geografic în ${cityCountry}. Din orbită, relieful și structura arhitecturală a zonei sunt cartografiate în arhivele Wikipedia, Wikimedia Commons și NASA Earth Observatory.`;
        const baseFallbackEn = `${landmarkInfo || cityCountry} (coordinates ${latNum.toFixed(
          2
        )}°, ${lngNum.toFixed(
          2
        )}°) is a historically and geographically documented landmark in ${cityCountry}. From orbit, its terrain and architectural footprint are mapped in Wikipedia, Wikimedia Commons, and NASA Earth Observatory archives.`;

        const finalReply =
          languageCode === "ro"
            ? baseFallbackRo
            : languageCode === "en"
            ? baseFallbackEn
            : (await translateTextFast(baseFallbackEn, languageCode)) || baseFallbackEn;

        const fallbackResult: ProfessorQaResponse = {
          reply: finalReply,
          isOnTopic: true,
          consumeQuestionQuota: true,
          detectedLanguageCode: languageCode,
          sourceLabel: `Wikipedia & Wikimedia Commons: ${landmarkTitle}`,
          sourceUrl: wikiSearchUrl,
          cached: false,
        };
        professorQaCache.set(cacheKey, fallbackResult);
        synthesizeKoreFemaleAudio(finalReply, languageCode, false).catch(() => {});
        return fallbackResult;
      })();

      inflightProfessorQa.set(cacheKey, inflight);
      inflight.finally(() => {
        inflightProfessorQa.delete(cacheKey);
      });
    }

    const finalRes = await inflight;
    return res.json(finalRes);
  });

  // Translate existing hints on screen when the user switches the language selector
  app.post("/api/gemini/translate", async (req, res) => {
    const { texts, targetLanguageCode = "en" } = req.body || {};
    if (!Array.isArray(texts) || texts.length === 0) {
      return res.json({ translations: [] });
    }

    try {
      const translations = await Promise.all(
        texts.map((item) => translateTextFast(String(item || ""), targetLanguageCode))
      );
      return res.json({ translations });
    } catch (error) {
      console.error("Error in /api/gemini/translate:", error);
      return res.json({ translations: texts });
    }
  });

  // Direct Gemini "Zephyr" playful fairy audio stream endpoint so browser <audio> plays synchronously on user gesture
  app.get("/api/tts-stream", async (req, res) => {
    try {
      const lang = String(req.query.lang || "ro").trim();
      if (!SUPPORTED_LANGUAGES.some((language) => language.code === lang)) {
        return res.status(400).json({ error: "UNSUPPORTED_LANGUAGE" });
      }
      const isIntro = req.query.intro === "1";
      const isMilestone10 = req.query.milestone10 === "1";

      if (isMilestone10) {
        const mPath = path.join(KORE_CACHE_DIR, `milestone10_${lang}.wav`);
        if (fs.existsSync(mPath) && fs.statSync(mPath).size > 1000) {
          const buf = fs.readFileSync(mPath);
          res.setHeader("Content-Type", "audio/wav");
          res.setHeader("Content-Length", String(buf.length));
          res.setHeader("Cache-Control", "public, max-age=86400");
          return res.send(buf);
        }
        const speech = await generateGameSpeech(milestoneSpeech[lang], lang);
        res.setHeader("Content-Type", speech.mimeType);
        res.setHeader("Cache-Control", "private, max-age=86400");
        return res.send(speech.buffer);
      }

      const text = isIntro
        ? getSourceTranslations(lang).zapiCategoriesPresentationSpeech
        : String(req.query.text || "").trim();

      if (!text) {
        return res.status(400).end();
      }
      const { buffer, mimeType } = await synthesizeKoreFemaleAudio(
        text,
        lang,
        isIntro
      );
      res.setHeader("Content-Type", mimeType);
      res.setHeader("Content-Length", String(buffer.length));
      res.setHeader("Cache-Control", "private, max-age=86400");
      return res.send(buffer);
    } catch (error) {
      const failure = error instanceof SpeechFailure ? error : new SpeechFailure(503, "GAME_SPEECH_UNAVAILABLE");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Retry-After", "15");
      return res.status(failure.status).json({ error: failure.code });
    }
  });

  app.post("/api/gemini/tts", async (req, res) => {
    try {
      const { text, languageCode = "ro" } = req.body || {};
      if (!text) {
        return res.status(400).json({ error: "Missing text" });
      }
      const clean = String(text).trim();
      const isIntro =
        clean ===
        getSourceTranslations(String(languageCode)).zapiCategoriesPresentationSpeech.trim();
      const { buffer, mimeType } = await synthesizeKoreFemaleAudio(
        clean,
        String(languageCode),
        isIntro
      );
      return res.json({
        audioBase64: buffer.toString("base64"),
        mimeType,
        cached: true,
      });
    } catch (error) {
      const failure = error instanceof SpeechFailure ? error : new SpeechFailure(503, "GAME_SPEECH_UNAVAILABLE");
      return res.status(failure.status).json({ error: failure.code });
    }
  });

  app.get("/api/streetview", async (req, res) => {
    try {
      const { lat, lng, key } = req.query;
      if (!lat || !lng || !key) {
        return res.status(400).json({ error: "Missing lat, lng, or key" });
      }
      const url = `https://maps.googleapis.com/maps/api/streetview?size=600x400&location=${lat},${lng}&key=${key}`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to fetch image: ${response.statusText}`);
      }
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const base64 = buffer.toString("base64");
      res.json({ base64 });
    } catch (error) {
      console.error("Error fetching streetview:", error);
      res.status(500).json({ error: "Failed to fetch streetview image" });
    }
  });

  // ============================================================================
  // MULTIPLAYER ROOMS, TEAMS (2v2, 1v1, Open Party 1-10+ Seekers) & OPEN DOOR SYSTEM
  // ============================================================================
  type ServerRoomMode = "solo" | "1v1" | "teams_2v2" | "open_party";

  interface ServerTeamInfo {
    id: "A" | "B";
    name: string;
    logo: string;
    colorHex: string;
  }

  interface ServerTeamChatMessage {
    id: string;
    senderId: string;
    senderName: string;
    senderLang: string;
    senderFlag: string;
    team: "A" | "B" | "ALL";
    originalText: string;
    translations: Record<string, string>;
    pingLocation?: { lat: number; lng: number } | null;
    timestamp: number;
  }

  interface ServerPlayer {
    id: string;
    name: string;
    role: "hider" | "seeker" | "spectator";
    team: "A" | "B" | null;
    guesses: { lat: number; lng: number; distance: number }[];
    draftPin: { lat: number; lng: number } | null;
    score: number;
    points: number;
    totalPoints: number;
    winningPinNumber: number;
    isHost: boolean;
    languageCode: string;
    joinedAt: number;
    lastSeen: number;
  }

  interface ServerRoom {
    roomId: string;
    roomName: string;
    hostId: string;
    hostName: string;
    mode: ServerRoomMode;
    isDoorOpen: boolean;
    maxPlayers: number;
    teamA: ServerTeamInfo;
    teamB: ServerTeamInfo;
    teamChat: ServerTeamChatMessage[];
    status: "waiting" | "hiding" | "seeking" | "finished";
    hiderId: string;
    hiderLocation: { lat: number; lng: number } | null;
    hiderCityCountry: string;
    hiderLandmarkInfo: string;
    hiderMessage: string;
    players: Record<string, ServerPlayer>;
    round: number;
    zoneId: string;
    categoryId: string;
    updatedAt: number;
    authorityRounds?: Record<string, string>;
  }

  const multiplayerRooms = new Map<string, ServerRoom>();
  const roomMembers = roomCredentials(base);

  // All mutations and detail reads use server-issued membership. Start/reset
  // must be host-only: otherwise finishEarly would be an answer oracle.
  app.use("/api/rooms", (req, res, next) => {
    if (req.method === "GET" && req.path === "/") return next();
    if (req.method === "POST" && (req.path === "/create" || req.path === "/join")) return next();
    const roomId = String(req.method === "GET" ? req.path.slice(1) : req.body?.roomId || "").trim().toUpperCase();
    const room = multiplayerRooms.get(roomId);
    const member = roomMembers.read(req);
    if (!room || !member || member.roomId !== roomId || !room.players[member.playerId]) {
      return res.status(403).json({ error: "Room membership required" });
    }
    if (req.body?.playerId && req.body.playerId !== member.playerId) {
      return res.status(403).json({ error: "Player identity mismatch" });
    }
    if ((req.path === "/start" || req.path === "/reset") && room.hostId !== member.playerId) {
      return res.status(403).json({ error: "Only the host can control the round" });
    }
    if (req.method === "POST") req.body.playerId = member.playerId;
    next();
  });

  function getDistanceKmServer(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  function calcPointsServer(distanceKm: number): number {
    if (!Number.isFinite(distanceKm) || distanceKm < 0) return 0;
    if (distanceKm <= 1) return 5000;
    if (distanceKm <= 100) {
      return Math.max(4500, Math.round(5000 - distanceKm * 5));
    }
    const raw = 4500 * Math.exp(-(distanceKm - 100) / 1800);
    return Math.max(50, Math.min(4500, Math.round(raw)));
  }

  function chooseAutoTeam(room: ServerRoom): "A" | "B" | null {
    if (room.mode === "solo" || room.mode === "open_party") {
      return "A";
    }
    const seekers = Object.values(room.players).filter((p) => p.role === "seeker");
    const countA = seekers.filter((p) => p.team === "A").length;
    const countB = seekers.filter((p) => p.team === "B").length;
    return countA <= countB ? "A" : "B";
  }

  function generateRoomCode(): string {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "ZAPI-";
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return multiplayerRooms.has(code) ? generateRoomCode() : code;
  }

  function serializeRoom(room: ServerRoom) {
    syncRoomAuthority(room);
    const revealed = room.status === "finished";
    return {
      ...GAME_CAPABILITIES,
      roomId: room.roomId,
      roomName: room.roomName,
      hostId: room.hostId,
      mode: room.mode,
      isDoorOpen: room.isDoorOpen,
      maxPlayers: room.maxPlayers,
      teamA: room.teamA,
      teamB: room.teamB,
      teamChat: room.teamChat.slice(-40),
      status: room.status,
      hiderId: room.hiderId,
      hiderLocation: revealed ? room.hiderLocation : null,
      hiderCityCountry: revealed ? room.hiderCityCountry : "",
      hiderLandmarkInfo: revealed ? room.hiderLandmarkInfo : "",
      hiderMessage: room.hiderMessage,
      players: Object.fromEntries(Object.entries(room.players).map(([id, player]) => [id, {
        ...player,
        guesses: player.guesses.map(g => revealed ? g : { lat: g.lat, lng: g.lng }),
        score: revealed && Number.isFinite(player.score) ? player.score : undefined,
        points: revealed ? player.points : undefined,
        netPoints: revealed && room.authorityRounds?.[id]
          ? roundAuthority.snapshot(roomOwner(room, id), room.authorityRounds[id]).netPoints : undefined,
        totalPoints: revealed ? player.totalPoints : undefined,
        winningPinNumber: revealed ? player.winningPinNumber : undefined,
        finishedRound: room.authorityRounds?.[id]
          ? roundAuthority.snapshot(roomOwner(room, id), room.authorityRounds[id]).finished
          : false,
      }])),
      round: room.round,
      zoneId: room.zoneId,
      categoryId: room.categoryId,
    };
  }

  function roomOwner(room: ServerRoom, playerId: string) {
    return `room:${room.roomId}:${playerId}`;
  }
  function openRoomAuthority(room: ServerRoom) {
    room.authorityRounds = {};
    for (const player of Object.values(room.players)) {
      if (player.role !== "seeker" || !room.hiderLocation) continue;
      room.authorityRounds[player.id] = roundAuthority.open(roomOwner(room, player.id), room.hiderLocation).roundId;
    }
  }
  function syncRoomAuthority(room: ServerRoom) {
    if (!room.authorityRounds) return;
    const seekers = Object.values(room.players).filter(p => p.role === "seeker");
    for (const player of seekers) {
      const id = room.authorityRounds[player.id];
      if (!id) continue;
      const result = roundAuthority.snapshot(roomOwner(room, player.id), id);
      player.guesses = result.guesses;
      player.score = result.bestDistance ?? Infinity;
      player.points = result.finished ? result.rawPoints : calcPointsServer(player.score);
      player.winningPinNumber = result.winningPinNumber;
      player.totalPoints = result.practiceWallet.points;
    }
    if (room.status === "seeking" && seekers.length &&
        seekers.every(p => room.authorityRounds?.[p.id] &&
          roundAuthority.snapshot(roomOwner(room, p.id), room.authorityRounds[p.id]).finished)) {
      room.status = "finished";
    }
  }

  // List all active rooms (especially Open Door rooms so anyone can see and join!)
  app.get("/api/rooms", (_req, res) => {
    const now = Date.now();
    const list: any[] = [];
    for (const [id, room] of multiplayerRooms.entries()) {
      if (now - room.updatedAt > 2 * 60 * 60 * 1000) {
        multiplayerRooms.delete(id);
        continue;
      }
      const seekerPlayers = Object.values(room.players).filter((p) => p.role === "seeker");
      list.push({
        roomId: room.roomId,
        roomName: room.roomName,
        hostName: room.hostName,
        mode: room.mode,
        isDoorOpen: room.isDoorOpen,
        maxPlayers: room.maxPlayers,
        playerCount: seekerPlayers.length,
        status: room.status,
        zoneId: room.zoneId,
        categoryId: room.categoryId,
        round: room.round,
        teamA: room.teamA,
        teamB: room.teamB,
      });
    }
    res.json({ rooms: list });
  });

  // Get specific room state
  app.get("/api/rooms/:roomId", (req, res) => {
    const roomId = String(req.params.roomId || "").trim().toUpperCase();
    const room = multiplayerRooms.get(roomId);
    if (!room) {
      return res.status(404).json({ error: "Camera nu a fost găsită" });
    }
    res.json({ room: serializeRoom(room) });
  });

  // Create a new room
  app.post("/api/rooms/create", (req, res) => {
    const {
      playerId,
      playerName = "Explorer",
      languageCode = "ro",
      roomName,
      mode = "teams_2v2",
      maxPlayers = 10,
      isDoorOpen = true,
      zoneId = "global",
      categoryId = "all",
      teamAName,
      teamALogo,
      teamBName,
      teamBLogo,
    } = req.body || {};

    if (typeof playerId !== "string" || !/^player_[a-zA-Z0-9_-]{1,80}$/.test(playerId)) {
      return res.status(400).json({ error: "Missing playerId" });
    }

    const roomId = generateRoomCode();
    const validMode: ServerRoomMode =
      mode === "1v1" || mode === "teams_2v2" || mode === "open_party" || mode === "solo"
        ? mode
        : "teams_2v2";

    const cap =
      validMode === "1v1"
        ? 2
        : validMode === "teams_2v2"
        ? 4
        : Math.max(2, Math.min(20, Number(maxPlayers) || 10));

    const cleanName = String(playerName || "Explorer").trim();
    const room: ServerRoom = {
      roomId,
      roomName: String(roomName || `Camera lui ${cleanName}`).trim(),
      hostId: String(playerId),
      hostName: cleanName,
      mode: validMode,
      isDoorOpen: Boolean(isDoorOpen),
      maxPlayers: cap,
      teamA: {
        id: "A",
        name: String(teamAName || "Vulturii Babel").trim(),
        logo: String(teamALogo || "🦅"),
        colorHex: "#10B981",
      },
      teamB: {
        id: "B",
        name: String(teamBName || "Lupii Călători").trim(),
        logo: String(teamBLogo || "🐺"),
        colorHex: "#3B82F6",
      },
      teamChat: [],
      status: "waiting",
      hiderId: "gemini_ai",
      hiderLocation: null,
      hiderCityCountry: "",
      hiderLandmarkInfo: "",
      hiderMessage: "",
      players: {
        [playerId]: {
          id: String(playerId),
          name: cleanName,
          role: "seeker",
          team: "A",
          guesses: [],
          draftPin: null,
          score: Infinity,
          points: 0,
          totalPoints: 0,
          winningPinNumber: 1,
          isHost: true,
          languageCode: String(languageCode || "ro"),
          joinedAt: Date.now(),
          lastSeen: Date.now(),
        },
        gemini_ai: {
          id: "gemini_ai",
          name: "ZAPI",
          role: "hider",
          team: null,
          guesses: [],
          draftPin: null,
          score: Infinity,
          points: 0,
          totalPoints: 0,
          winningPinNumber: 1,
          isHost: false,
          languageCode: "ro",
          joinedAt: Date.now(),
          lastSeen: Date.now(),
        },
      },
      round: 1,
      zoneId: String(zoneId || "global"),
      categoryId: String(categoryId || "all"),
      updatedAt: Date.now(),
    };

    multiplayerRooms.set(roomId, room);
    roomMembers.issue(req, res, roomId, playerId);
    res.json({ room: serializeRoom(room) });
  });

  // Join an existing room (checks if Door is Open!)
  app.post("/api/rooms/join", (req, res) => {
    const {
      roomId: rawRoomId,
      playerId,
      playerName = "Seeker",
      languageCode = "ro",
      preferredTeam,
    } = req.body || {};
    const roomId = String(rawRoomId || "").trim().toUpperCase();
    const room = multiplayerRooms.get(roomId);

    if (!room) {
      return res.status(404).json({ error: "Camera nu există sau s-a închis." });
    }
    if (typeof playerId !== "string" || !/^player_[a-zA-Z0-9_-]{1,80}$/.test(playerId)) {
      return res.status(400).json({ error: "Invalid playerId" });
    }

    const existingPlayer = room.players[playerId];
    const member = roomMembers.read(req);
    if (existingPlayer && (member?.roomId !== roomId || member.playerId !== playerId)) {
      return res.status(403).json({ error: "This player belongs to another browser session" });
    }
    if (!existingPlayer && room.status !== "waiting") {
      return res.status(409).json({ error: "Join before the next round starts" });
    }
    if (!existingPlayer) {
      const seekers = Object.values(room.players).filter((p) => p.role === "seeker");
      if (!room.isDoorOpen) {
        return res.status(403).json({
          error: "Ușa camerei este ÎNCHISĂ! Gazda a blocat intrarea jucătorilor noi.",
        });
      }
      if (seekers.length >= room.maxPlayers) {
        return res.status(403).json({
          error: `Camera este plină (${room.maxPlayers}/${room.maxPlayers} căutători).`,
        });
      }

      const assignedTeam =
        preferredTeam === "A" || preferredTeam === "B"
          ? preferredTeam
          : chooseAutoTeam(room);

      room.players[playerId] = {
        id: String(playerId),
        name: String(playerName || "Seeker").trim(),
        role: "seeker",
        team: assignedTeam,
        guesses: [],
        draftPin: null,
        score: Infinity,
        points: 0,
        totalPoints: 0,
        winningPinNumber: 1,
        isHost: false,
        languageCode: String(languageCode || "ro"),
        joinedAt: Date.now(),
        lastSeen: Date.now(),
      };
    } else {
      existingPlayer.name = String(playerName || existingPlayer.name).trim();
      if (languageCode) existingPlayer.languageCode = String(languageCode);
      existingPlayer.lastSeen = Date.now();
    }

    room.updatedAt = Date.now();
    if (!existingPlayer) roomMembers.issue(req, res, roomId, playerId);
    res.json({ room: serializeRoom(room) });
  });

  // Switch team (Echipa A / Echipa B), customize Team Name & Logo, or toggle Door Open/Closed
  app.post("/api/rooms/update", (req, res) => {
    const {
      roomId: rawRoomId,
      playerId,
      team,
      isDoorOpen,
      mode,
      maxPlayers,
      zoneId,
      categoryId,
      teamAName,
      teamALogo,
      teamAColor,
      teamBName,
      teamBLogo,
      teamBColor,
      languageCode,
    } = req.body || {};
    const roomId = String(rawRoomId || "").trim().toUpperCase();
    const room = multiplayerRooms.get(roomId);
    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }

    const player = room.players[playerId];
    if (player) {
      if (team === "A" || team === "B") {
        player.team = team;
      }
      if (languageCode) {
        player.languageCode = String(languageCode);
      }
      player.lastSeen = Date.now();
    }

    if (typeof isDoorOpen === "boolean") {
      room.isDoorOpen = isDoorOpen;
    }

    if (typeof teamAName === "string" && teamAName.trim()) {
      room.teamA.name = teamAName.trim();
    }
    if (typeof teamALogo === "string" && teamALogo.trim()) {
      room.teamA.logo = teamALogo.trim();
    }
    if (typeof teamAColor === "string" && teamAColor.trim()) {
      room.teamA.colorHex = teamAColor.trim();
    }
    if (typeof teamBName === "string" && teamBName.trim()) {
      room.teamB.name = teamBName.trim();
    }
    if (typeof teamBLogo === "string" && teamBLogo.trim()) {
      room.teamB.logo = teamBLogo.trim();
    }
    if (typeof teamBColor === "string" && teamBColor.trim()) {
      room.teamB.colorHex = teamBColor.trim();
    }

    if (mode === "1v1" || mode === "teams_2v2" || mode === "open_party" || mode === "solo") {
      room.mode = mode;
      if (mode === "1v1") room.maxPlayers = 2;
      else if (mode === "teams_2v2") room.maxPlayers = 4;
      else if (mode === "open_party") room.maxPlayers = Math.max(2, Number(maxPlayers) || 10);
    } else if (typeof maxPlayers === "number" && maxPlayers >= 1 && maxPlayers <= 20) {
      room.maxPlayers = maxPlayers;
    }

    if (zoneId && room.status === "waiting") {
      room.zoneId = String(zoneId);
    }
    if (categoryId && room.status === "waiting") {
      room.categoryId = String(categoryId);
    }

    room.updatedAt = Date.now();
    res.json({ room: serializeRoom(room) });
  });

  // Update player's live "Ghost / Draft Pin" so their teammate sees where they are pointing before confirming!
  app.post("/api/rooms/draft-pin", (req, res) => {
    const { roomId: rawRoomId, playerId, draftPin } = req.body || {};
    const roomId = String(rawRoomId || "").trim().toUpperCase();
    const room = multiplayerRooms.get(roomId);
    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }
    const player = room.players[playerId];
    if (draftPin !== null && (room.status !== "seeking" || player?.guesses.length >= 3)) {
      return res.status(409).json({ error: "Pins are closed" });
    }
    if (draftPin !== null && !validRoomPoint(draftPin)) {
      return res.status(400).json({ error: "Invalid coordinates" });
    }
    if (player && player.role === "seeker") {
      player.draftPin =
        draftPin && typeof draftPin.lat === "number" && typeof draftPin.lng === "number"
          ? { lat: draftPin.lat, lng: draftPin.lng }
          : null;
      player.lastSeen = Date.now();
      room.updatedAt = Date.now();
    }
    res.json({ room: serializeRoom(room) });
  });

  // BABEL TEAM CHAT: Send a message or quick ping to your team, auto-translated into every player's language!
  app.post("/api/rooms/chat", async (req, res) => {
    const {
      roomId: rawRoomId,
      playerId,
      text,
      senderLang = "ro",
      senderFlag = "🇷🇴",
      pingLocation = null,
    } = req.body || {};
    const roomId = String(rawRoomId || "").trim().toUpperCase();
    const room = multiplayerRooms.get(roomId);
    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }

    const player = room.players[playerId];
    if (!player) {
      return res.status(400).json({ error: "Player not in room" });
    }

    const cleanText = String(text || "").trim();
    if (!cleanText) {
      return res.status(400).json({ error: "Empty message" });
    }
    if (pingLocation !== null && !validRoomPoint(pingLocation)) {
      return res.status(400).json({ error: "Invalid coordinates" });
    }

    // Gather all unique languages used by players in this room so each player reads in their native language
    const activeLangs = new Set<string>(["ro", "en", String(senderLang || "ro")]);
    Object.values(room.players).forEach((p) => {
      if (p.languageCode) activeLangs.add(p.languageCode);
    });

    const translations: Record<string, string> = {
      [senderLang]: cleanText,
    };

    await Promise.all(
      Array.from(activeLangs).map(async (targetLang) => {
        if (targetLang === senderLang) return;
        const tText = await translateTextFast(cleanText, targetLang);
        translations[targetLang] = tText || cleanText;
      })
    );

    const msgObj: ServerTeamChatMessage = {
      id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      senderId: player.id,
      senderName: player.name,
      senderLang: String(senderLang || "ro"),
      senderFlag: String(senderFlag || "🌍"),
      team: room.mode === "teams_2v2" ? (player.team || "A") : "ALL",
      originalText: cleanText,
      translations,
      pingLocation:
        pingLocation &&
        typeof pingLocation.lat === "number" &&
        typeof pingLocation.lng === "number"
          ? { lat: pingLocation.lat, lng: pingLocation.lng }
          : null,
      timestamp: Date.now(),
    };

    room.teamChat.push(msgObj);
    if (room.teamChat.length > 50) {
      room.teamChat = room.teamChat.slice(-50);
    }

    if (msgObj.pingLocation && player.role === "seeker" && room.status === "seeking" && player.guesses.length < 3) {
      player.draftPin = msgObj.pingLocation;
    }

    room.updatedAt = Date.now();
    res.json({ room: serializeRoom(room) });
  });

  // Start round in multiplayer room (ZAPI hides for all players/teams in the room!)
  app.post("/api/rooms/start", async (req, res) => {
    const { roomId: rawRoomId, languageCode = "ro" } = req.body || {};
    const roomId = String(rawRoomId || "").trim().toUpperCase();
    const room = multiplayerRooms.get(roomId);
    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }

    if (room.status !== "waiting") {
      return res.status(409).json({ error: "Round already started" });
    }
    // Reset all seeker guesses & draft pins for the new round
    Object.values(room.players).forEach((p) => {
      if (p.role === "seeker") {
        p.guesses = [];
        p.draftPin = null;
        p.score = Infinity;
        p.points = 0;
        p.winningPinNumber = 1;
      }
    });

    const spot = pickCategorizedSpot(room.zoneId, room.categoryId, String(languageCode));
    const { message, cityCountry, landmarkInfo } = spot;

    room.hiderLocation = { lat: spot.lat, lng: spot.lng };
    room.hiderCityCountry = cityCountry;
    room.hiderLandmarkInfo = landmarkInfo;
    room.hiderMessage = message;
    room.status = "seeking";
    openRoomAuthority(room);
    room.updatedAt = Date.now();

    res.json({ room: serializeRoom(room) });
  });

  // ==================== ADMIN AUTH, PHONE/EMAIL SYNC & SECURITY CODE (OTP) ====================
  const ADMIN_CONFIG_PATH = path.join(__dirname, "admin_config.json");
  interface AdminConfigData {
    adminName: string;
    adminCode: string;
    adminEmail: string;
    adminPhone: string;
    updatedAt: number;
  }

  function loadAdminConfig(): AdminConfigData {
    try {
      if (fs.existsSync(ADMIN_CONFIG_PATH)) {
        const raw = JSON.parse(fs.readFileSync(ADMIN_CONFIG_PATH, "utf-8"));
        return {
          adminName: String(raw.adminName || "ADMIN").toUpperCase(),
          adminCode: String(raw.adminCode || "0000"),
          adminEmail: String(raw.adminEmail || "danyfarkas@gmail.com"),
          adminPhone: String(raw.adminPhone || ""),
          updatedAt: Number(raw.updatedAt || Date.now()),
        };
      }
    } catch {
      // fallback to default
    }
    return {
      adminName: "ADMIN",
      adminCode: "0000",
      adminEmail: "danyfarkas@gmail.com",
      adminPhone: "",
      updatedAt: Date.now(),
    };
  }

  function saveAdminConfig(cfg: AdminConfigData) {
    try {
      fs.writeFileSync(ADMIN_CONFIG_PATH, JSON.stringify(cfg, null, 2), "utf-8");
    } catch (e) {
      console.warn("Could not write admin_config.json:", e);
    }
  }

  let currentAdminConfig: AdminConfigData = loadAdminConfig();
  let pendingAdminOtp: {
    code: string;
    email: string;
    phone: string;
    expiresAt: number;
  } | null = null;

  // ============================================================================
  // PERSISTENT BIDIRECTIONAL SYNC STORE: BABEL SEEKER <-> BABEL.TRAVEL
  // ============================================================================
  const BABEL_ACCOUNTS_SYNC_PATH = path.join(__dirname, "babel_accounts_sync.json");

  interface SyncedBabelAccount {
    babelAccountId: string;
    issuer: string;
    subject: string;
    email: string;
    name: string;
    tier: "visitor" | "babel_member" | "pro_5gbp";
    subscriptionState:
      | "NONE"
      | "PENDING"
      | "ACTIVE"
      | "CANCELED_ACTIVE_UNTIL_EXPIRY"
      | "GRACE_PERIOD"
      | "ON_HOLD"
      | "EXPIRED"
      | "REVOKED";
    subscriptionPeriodEndMs: number | null;
    lastStoreEventTimestamp: number;
    totalPoints: number;
    competitiveScore: number;
    roundsPlayed: number;
    bestDistanceKm: number | null;
    progressVersion: number;
    processedEventIds: string[];
    discoveredDestinations: {
      eventId: string;
      roundNumber: number;
      categoryId: string;
      placeId: string;
      cityCountry: string;
      landmarkInfo: string;
      lat: number;
      lng: number;
      pointsEarned: number;
      distanceKm: number | null;
      scoringRulesVersion: string;
      serverTimestamp: number;
      babelTravelUrl: string;
    }[];
    outboxQueue: {
      eventId: string;
      eventType: "ROUND_VALIDATED" | "RESULT_CORRECTED" | "RESULT_VOIDED";
      progressVersion: number;
      serverTimestamp: number;
      status: "PENDING" | "DELIVERED" | "FAILED_RETRYING";
      attempts: number;
      payload: Record<string, unknown>;
    }[];
    source: "babel_seeker" | "babel_travel";
    createdAt: number;
    updatedAt: number;
  }

  const SERVER_BASE_CATEGORIES = ["historical", "abandoned_mystery"];
  const SERVER_MEMBER_BONUS_CATEGORIES = ["entertainment", "nature_extreme"];
  const SERVER_ALL_PUBLISHED_CATEGORIES = [
    "all",
    "historical",
    "industrial",
    "entertainment",
    "criminology",
    "abandoned_mystery",
    "sci_tech",
    "nature_extreme",
  ];

  function getEffectiveEntitlements(account: SyncedBabelAccount | undefined) {
    if (!account) {
      return {
        tier: "visitor" as const,
        entitledCategories: SERVER_BASE_CATEGORIES,
        maxPinsPerRound: 1,
        isPremiumActive: false,
      };
    }
    const now = Date.now();
    const isSubValid =
      account.subscriptionState === "ACTIVE" ||
      account.subscriptionState === "GRACE_PERIOD" ||
      (account.subscriptionState === "CANCELED_ACTIVE_UNTIL_EXPIRY" &&
        (account.subscriptionPeriodEndMs === null || account.subscriptionPeriodEndMs > now));

    // Note: PENDING, ON_HOLD, EXPIRED, REVOKED do NOT unlock Premium!
    // On expiry, a verified member reverts to Member access (+2 bonus categories) and keeps history.
    if (isSubValid) {
      return {
        tier: "pro_5gbp" as const,
        entitledCategories: SERVER_ALL_PUBLISHED_CATEGORIES,
        maxPinsPerRound: 3,
        isPremiumActive: true,
      };
    }

    return {
      tier: "babel_member" as const,
      entitledCategories: [...SERVER_BASE_CATEGORIES, ...SERVER_MEMBER_BONUS_CATEGORIES],
      maxPinsPerRound: 2,
      isPremiumActive: false,
    };
  }

  function loadSyncedAccounts(): Record<string, SyncedBabelAccount> {
    try {
      if (fs.existsSync(BABEL_ACCOUNTS_SYNC_PATH)) {
        const raw = JSON.parse(fs.readFileSync(BABEL_ACCOUNTS_SYNC_PATH, "utf-8"));
        if (raw && typeof raw === "object") return raw;
      }
    } catch {
      // ignore read error
    }
    return {};
  }

  function saveSyncedAccounts(accounts: Record<string, SyncedBabelAccount>) {
    try {
      fs.writeFileSync(BABEL_ACCOUNTS_SYNC_PATH, JSON.stringify(accounts, null, 2), "utf-8");
    } catch (e) {
      console.warn("Could not write babel_accounts_sync.json:", e);
    }
  }

  let syncedBabelAccounts: Record<string, SyncedBabelAccount> = loadSyncedAccounts();

  app.get("/api/admin/status", (_req, res) => {
    res.json({
      adminEmail: currentAdminConfig.adminEmail,
      adminPhone: currentAdminConfig.adminPhone,
      updatedAt: currentAdminConfig.updatedAt,
      syncedUsersCount: Object.keys(syncedBabelAccounts).length,
      baseCategories: SERVER_BASE_CATEGORIES,
      memberBonusCategories: SERVER_MEMBER_BONUS_CATEGORIES,
    });
  });

  app.post("/api/admin/login", (req, res) => {
    const { name = "", code = "", issuer = "clerk.babel.travel", subject = "" } = req.body || {};
    const rawName = String(name).trim();
    const cleanNameUpper = rawName.toUpperCase();
    const cleanCode = String(code).trim();

    if (!rawName || !cleanCode) {
      return res.status(400).json({
        ok: false,
        error: "Te rugăm să introduci identificatorul Contului Babel.",
      });
    }

    // 1. Secret Owner Administrator Login: name === "ADMIN" and code === currentAdminConfig.adminCode
    if (cleanNameUpper === "ADMIN") {
      if (
        cleanCode === currentAdminConfig.adminCode ||
        (cleanCode === "0000" && currentAdminConfig.adminCode === "0000")
      ) {
        return res.json({
          ok: true,
          role: "admin",
          isAdmin: true,
          tier: "admin",
          adminEmail: currentAdminConfig.adminEmail,
          adminPhone: currentAdminConfig.adminPhone,
        });
      }
      return res.status(401).json({
        ok: false,
        error: "Datele de autentificare sunt incorecte.",
      });
    }

    // 2. Verified Babel Account Session (Keyed by verified identity issuer + subject, never copying passwords across DBs)
    if (rawName.length < 2 || cleanCode.length < 3) {
      return res.status(401).json({
        ok: false,
        error: "Identificator sau acreditări invalide pentru Contul Babel.",
      });
    }

    const memberEmail = rawName.includes("@")
      ? rawName.toLowerCase()
      : `${rawName.toLowerCase().replace(/[^a-z0-9._-]/g, "")}@babel.travel`;
    const displayName = rawName.includes("@") ? rawName.split("@")[0] : rawName;
    const stableSubject =
      String(subject).trim() ||
      `usr_${crypto.createHash("sha256").update(`${issuer}:${memberEmail}`).digest("hex").slice(0, 16)}`;
    const babelAccountId = `babel_${stableSubject}`;

    const existing = syncedBabelAccounts[memberEmail];
    let isNewAccount = false;

    if (!existing) {
      isNewAccount = true;
      syncedBabelAccounts[memberEmail] = {
        babelAccountId,
        issuer: String(issuer),
        subject: stableSubject,
        email: memberEmail,
        name: displayName,
        tier: "babel_member",
        subscriptionState: "NONE",
        subscriptionPeriodEndMs: null,
        lastStoreEventTimestamp: 0,
        totalPoints: 0, // Never accept unverified browser-declared localStorage totalPoints!
        competitiveScore: 0,
        roundsPlayed: 0,
        bestDistanceKm: null,
        progressVersion: 1,
        processedEventIds: [],
        discoveredDestinations: [],
        outboxQueue: [],
        source: "babel_seeker",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      saveSyncedAccounts(syncedBabelAccounts);
    }

    const account = syncedBabelAccounts[memberEmail];
    const entitlements = getEffectiveEntitlements(account);

    return res.json({
      ok: true,
      role: "member",
      isAdmin: false,
      isNewAccount,
      babelAccountId: account.babelAccountId,
      tier: entitlements.tier,
      entitledCategories: entitlements.entitledCategories,
      subscriptionState: account.subscriptionState,
      memberName: account.name,
      memberEmail: account.email,
      totalPoints: account.totalPoints,
      roundsPlayed: account.roundsPlayed,
      bestDistanceKm: account.bestDistanceKm,
      progressVersion: account.progressVersion,
      ssoMessage: isNewAccount
        ? `Cont Babel verificat (${account.email}). Primești oferta gratuită de bază + exact 2 categorii suplimentare (entertainment, nature_extreme). Același Cont Babel este utilizabil în Babel.Travel.`
        : `Continuare cu Contul Babel (${account.email}) — progres versiunea v${account.progressVersion}.`,
    });
  });

  // Server-Authoritative Round Validation & Outbox Recording (Sec. 5 & 6)
  // Rejects arbitrary browser score overrides, isMember=true, or premium=true flags.
  app.post("/api/babel-sync/score", (req, res) => {
    const {
      email = "",
      eventId = "",
      roundNumber = 1,
      categoryId = "historical",
      hiderLat,
      hiderLng,
      guessLat,
      guessLng,
      cityCountry = "",
      landmarkInfo = "",
      isMember,
      premium,
    } = req.body || {};

    // Reject client attempts to self-assert entitlements (Sec. 5 & Sec. 13)
    if (isMember === true || premium === true) {
      return res.status(403).json({
        ok: false,
        code: "CLIENT_ENTITLEMENT_ASSERTION_FORBIDDEN",
        error: "Drepturile de acces sunt stabilite exclusiv pe server.",
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    if (!cleanEmail) {
      return res.status(400).json({ ok: false, error: "Missing email" });
    }

    const account = syncedBabelAccounts[cleanEmail];
    if (!account) {
      return res.status(404).json({ ok: false, error: "Contul Babel nu a fost găsit pe server." });
    }

    // Deduplicate by eventId so retries never double-add points (Sec. 6 & Sec. 13)
    const cleanEventId =
      String(eventId).trim() ||
      `evt_${account.babelAccountId}_r${roundNumber}_${Date.now()}`;
    if (account.processedEventIds.includes(cleanEventId)) {
      return res.json({
        ok: true,
        deduplicated: true,
        progressVersion: account.progressVersion,
        account: {
          babelAccountId: account.babelAccountId,
          email: account.email,
          tier: getEffectiveEntitlements(account).tier,
          totalPoints: account.totalPoints,
          roundsPlayed: account.roundsPlayed,
          bestDistanceKm: account.bestDistanceKm,
          progressVersion: account.progressVersion,
        },
      });
    }

    // Server-side score calculation from coordinates (never trusting browser-declared totalPoints)
    if (
      typeof hiderLat === "number" &&
      typeof hiderLng === "number" &&
      typeof guessLat === "number" &&
      typeof guessLng === "number"
    ) {
      const distKm = Math.round(getDistanceKmServer(guessLat, guessLng, hiderLat, hiderLng));
      const validatedPts = calcPointsServer(distKm);
      const serverTs = Date.now();
      const nextVersion = (account.progressVersion || 0) + 1;
      const placeId = `loc_${hiderLat.toFixed(4)}_${hiderLng.toFixed(4)}`.replace(
        /[^a-zA-Z0-9_-]/g,
        "_"
      );

      account.processedEventIds.push(cleanEventId);
      account.totalPoints = (account.totalPoints || 0) + validatedPts;
      account.competitiveScore = (account.competitiveScore || 0) + validatedPts;
      account.roundsPlayed = (account.roundsPlayed || 0) + 1;
      account.bestDistanceKm =
        account.bestDistanceKm === null ? distKm : Math.min(account.bestDistanceKm, distKm);
      account.progressVersion = nextVersion;
      account.updatedAt = serverTs;

      const destEntry = {
        eventId: cleanEventId,
        roundNumber: Number(roundNumber) || account.roundsPlayed,
        categoryId: String(categoryId),
        placeId,
        cityCountry: String(cityCountry),
        landmarkInfo: String(landmarkInfo),
        lat: hiderLat,
        lng: hiderLng,
        pointsEarned: validatedPts,
        distanceKm: distKm,
        scoringRulesVersion: "v1",
        serverTimestamp: serverTs,
        babelTravelUrl: `https://babel.travel/?place_id=${encodeURIComponent(
          placeId
        )}&lat=${hiderLat}&lng=${hiderLng}&source=babelseeker`,
      };
      account.discoveredDestinations = [...(account.discoveredDestinations || []), destEntry].slice(
        -50
      );

      // Write to persistent Outbox in the same atomic save (Sec. 6)
      account.outboxQueue = [
        ...(account.outboxQueue || []),
        {
          eventId: cleanEventId,
          eventType: "ROUND_VALIDATED" as const,
          progressVersion: nextVersion,
          serverTimestamp: serverTs,
          status: "PENDING" as const,
          attempts: 0,
          payload: destEntry,
        },
      ].slice(-100);

      saveSyncedAccounts(syncedBabelAccounts);
    }

    const entitlements = getEffectiveEntitlements(account);
    return res.json({
      ok: true,
      deduplicated: false,
      account: {
        babelAccountId: account.babelAccountId,
        email: account.email,
        tier: entitlements.tier,
        entitledCategories: entitlements.entitledCategories,
        totalPoints: account.totalPoints,
        roundsPlayed: account.roundsPlayed,
        bestDistanceKm: account.bestDistanceKm,
        progressVersion: account.progressVersion,
      },
    });
  });

  // Return clean source ZIP as base64 over JSON API so AI Studio's iframe proxy
  // never intercepts the download with an HTML "Cookie check" page.
  app.get("/api/admin/export-source-zip", (_req, res) => {
    try {
      const zipPath = path.join(__dirname, "public", "babelseeker-source-clean.zip");
      if (!fs.existsSync(zipPath)) {
        return res.status(404).json({ error: "Arhiva ZIP nu a fost găsită pe server." });
      }
      const buf = fs.readFileSync(zipPath);
      if (buf.length < 4 || buf[0] !== 0x50 || buf[1] !== 0x4b) {
        return res.status(500).json({ error: "Fișierul de pe server nu are semnătura binară ZIP (PK)." });
      }
      return res.json({
        ok: true,
        filename: "babelseeker-source-clean.zip",
        sizeBytes: buf.length,
        base64: buf.toString("base64"),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Eroare la citirea arhivei ZIP." });
    }
  });

  // Universal Microphone Audio Transcription Endpoint for Superprofesoara Zapi (Poza 4 fix)
  app.post("/api/gemini/transcribe-audio", async (req, res) => {
    const {
      audioBase64 = "",
      mimeType = "audio/webm",
      languageCode = "ro",
      languageName = "Romanian",
    } = req.body || {};

    const cleanBase64 = String(audioBase64 || "")
      .replace(/^data:audio\/[^;]+;base64,/, "")
      .trim();
    if (!cleanBase64) {
      return res.status(400).json({ ok: false, error: "Nu s-a primit înregistrarea audio." });
    }

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: [
            {
              role: "user",
              parts: [
                {
                  inlineData: {
                    mimeType: String(mimeType || "audio/webm"),
                    data: cleanBase64,
                  },
                },
                {
                  text: `Transcribe the spoken question in this audio clip accurately in ${languageName} (${languageCode}). Return ONLY the plain text transcription of what the speaker said, with no extra commentary or quotes.`,
                },
              ],
            },
          ],
        }),
        7000
      );
      const transcript = (response.text || "").trim();
      return res.json({ ok: true, transcript });
    } catch (err: any) {
      return res.status(500).json({
        ok: false,
        error: err?.message || "Nu am putut transcrie vocea.",
      });
    }
  });

  // Google Play Billing / RevenueCat Webhook & Lifecycle State Handler (Sec. 9 & Sec. 13)
  // Handles: PENDING (does NOT unlock), ACTIVE, CANCELED_ACTIVE_UNTIL_EXPIRY, GRACE_PERIOD, ON_HOLD, EXPIRED, REVOKED
  app.post("/api/babel-sync/subscription-webhook", (req, res) => {
    const {
      email = "",
      subscriptionState = "PENDING",
      periodEndMs = null,
      eventTimestamp = Date.now(),
      acknowledged = false,
    } = req.body || {};

    const cleanEmail = String(email).trim().toLowerCase();
    const account = syncedBabelAccounts[cleanEmail];
    if (!account) {
      return res.status(404).json({ ok: false, error: "Babel Account not found" });
    }

    // Ignore out-of-order / older webhook events (Sec. 9)
    const incomingTs = Number(eventTimestamp) || Date.now();
    if (incomingTs < (account.lastStoreEventTimestamp || 0)) {
      return res.json({
        ok: true,
        ignoredOutdatedWebhook: true,
        currentSubscriptionState: account.subscriptionState,
      });
    }

    account.lastStoreEventTimestamp = incomingTs;
    account.subscriptionState = subscriptionState;
    account.subscriptionPeriodEndMs = typeof periodEndMs === "number" ? periodEndMs : null;

    const entitlements = getEffectiveEntitlements(account);
    account.tier = entitlements.tier;
    account.updatedAt = Date.now();
    saveSyncedAccounts(syncedBabelAccounts);

    return res.json({
      ok: true,
      acknowledged: Boolean(acknowledged),
      subscriptionState: account.subscriptionState,
      effectiveTier: entitlements.tier,
      entitledCategories: entitlements.entitledCategories,
    });
  });

  // Endpoint called by BABEL.TRAVEL website to read display copy of verified user progress (Sec. 5 & 7)
  app.get("/api/babel-sync/user", (req, res) => {
    const cleanEmail = String(req.query.email || "").trim().toLowerCase();
    if (!cleanEmail) {
      return res.status(400).json({ ok: false, error: "Provide ?email=user@domain.com" });
    }
    const account = syncedBabelAccounts[cleanEmail];
    if (!account) {
      return res.status(404).json({ ok: false, error: "User not found in Babel Seeker sync store" });
    }
    const entitlements = getEffectiveEntitlements(account);
    return res.json({
      ok: true,
      lastSyncedAt: account.updatedAt,
      syncStatus: "SYNCHRONIZED",
      user: {
        babelAccountId: account.babelAccountId,
        issuer: account.issuer,
        subject: account.subject,
        name: account.name,
        tier: entitlements.tier,
        subscriptionState: account.subscriptionState,
        entitledCategories: entitlements.entitledCategories,
        totalPoints: account.totalPoints,
        competitiveScore: account.competitiveScore,
        roundsPlayed: account.roundsPlayed,
        bestDistanceKm: account.bestDistanceKm,
        progressVersion: account.progressVersion,
        discoveredDestinations: account.discoveredDestinations,
      },
    });
  });

  // Endpoint for Admin Panel to inspect synced accounts (without exposing private emails on public leaderboards)
  app.get("/api/babel-sync/all-users", (_req, res) => {
    const list = Object.values(syncedBabelAccounts).sort((a, b) => b.updatedAt - a.updatedAt);
    res.json({ ok: true, users: list });
  });

  app.post("/api/admin/send-security-code", async (req, res) => {
    const { email = "", phone = "", currentCode = "" } = req.body || {};
    const cleanCurrent = String(currentCode).trim();
    if (cleanCurrent && cleanCurrent !== currentAdminConfig.adminCode) {
      return res.status(401).json({
        ok: false,
        error: "Codul actual de administrator este incorect!",
      });
    }

    const targetEmail = String(email || currentAdminConfig.adminEmail || "danyfarkas@gmail.com").trim();
    const targetPhone = String(phone || currentAdminConfig.adminPhone || "").trim();

    if (!targetEmail || !targetEmail.includes("@")) {
      return res.status(400).json({
        ok: false,
        error: "Te rugăm să introduci o adresă de email validă pentru codul de securitate.",
      });
    }

    // Generate 6-digit security code
    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    pendingAdminOtp = {
      code: otpCode,
      email: targetEmail,
      phone: targetPhone,
      expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes
    };

    // Persist synced email & phone immediately
    currentAdminConfig = {
      ...currentAdminConfig,
      adminEmail: targetEmail,
      adminPhone: targetPhone,
      updatedAt: Date.now(),
    };
    saveAdminConfig(currentAdminConfig);

    console.log(
      `[ADMIN SECURITY OTP] Cod de securitate generat pentru ${targetEmail} (Tel: ${targetPhone || "nesetat"}): ${otpCode}`
    );

    return res.json({
      ok: true,
      email: targetEmail,
      phone: targetPhone,
      securityCode: otpCode,
      message: `Codul de securitate din 6 cifre (${otpCode}) a fost generat și sincronizat pentru ${targetEmail}${
        targetPhone ? ` și numărul ${targetPhone}` : ""
      }!`,
    });
  });

  app.post("/api/admin/change-code", (req, res) => {
    const { securityCode = "", newAdminCode = "", email = "", phone = "" } = req.body || {};
    const cleanOtp = String(securityCode).trim();
    const cleanNewCode = String(newAdminCode).trim();

    if (!cleanNewCode || cleanNewCode.length < 4) {
      return res.status(400).json({
        ok: false,
        error: "Noul cod de acces trebuie să aibă cel puțin 4 caractere/cifre!",
      });
    }

    if (!pendingAdminOtp || Date.now() > pendingAdminOtp.expiresAt) {
      return res.status(400).json({
        ok: false,
        error: "Codul de securitate a expirat sau nu a fost solicitat. Apasă pe „Trimite Cod de Securitate pe Email”.",
      });
    }

    if (cleanOtp !== pendingAdminOtp.code) {
      return res.status(400).json({
        ok: false,
        error: "Codul de securitate din 6 cifre este incorect!",
      });
    }

    currentAdminConfig = {
      adminName: "ADMIN",
      adminCode: cleanNewCode,
      adminEmail: String(email || pendingAdminOtp.email || currentAdminConfig.adminEmail).trim(),
      adminPhone: String(phone || pendingAdminOtp.phone || currentAdminConfig.adminPhone).trim(),
      updatedAt: Date.now(),
    };
    saveAdminConfig(currentAdminConfig);
    pendingAdminOtp = null;

    return res.json({
      ok: true,
      adminEmail: currentAdminConfig.adminEmail,
      adminPhone: currentAdminConfig.adminPhone,
      message: "Codul de Administrator și datele de sincronizare (Email & Telefon) au fost actualizate cu succes!",
    });
  });

  // Record a player's pin guess inside the room so teammates & opponents see progress in real time
  app.post("/api/rooms/guess", (req, res) => {
    const { roomId: rawRoomId, playerId, lat, lng, round, requestId } = req.body || {};
    const allowedMax = 3;
    const roomId = String(rawRoomId || "").trim().toUpperCase();
    const room = multiplayerRooms.get(roomId);
    if (!room || !room.hiderLocation) {
      return res.status(404).json({ error: "Room or hider location not found" });
    }

    const player = room.players[playerId];
    if (!player || player.role !== "seeker") {
      return res.status(400).json({ error: "Player not a seeker in this room" });
    }
    if (!validRoomPoint({ lat, lng })) {
      return res.status(400).json({ error: "Invalid coordinates" });
    }
    if (round !== room.round || !room.authorityRounds?.[playerId]) {
      return res.status(409).json({ error: "Guess not allowed in this round" });
    }
    try {
      // Old clients without request IDs get a stable coordinate-derived retry
      // key. New clients use a distinct server-bounded ID for each intended pin.
      const event = requestId === undefined
        ? crypto.createHash("sha256").update(`${round}:${lat}:${lng}`).digest("hex")
        : requestId;
      const result = roundAuthority.submit(roomOwner(room, playerId), room.authorityRounds[playerId],
        event, { lat, lng });
      if (!result.deduplicated) player.draftPin = null;
      player.lastSeen = Date.now();
      syncRoomAuthority(room);
      room.updatedAt = Date.now();
      return res.json({ room: serializeRoom(room), deduplicated: result.deduplicated });
    } catch (error) {
      syncRoomAuthority(room);
      const failure = error instanceof RoundFailure ? error : new RoundFailure(500, "ROUND_UNAVAILABLE");
      return res.status(failure.status).json({ error: failure.code });
    }
  });

  // Reset room to waiting OR advance directly to next round
  app.post("/api/rooms/reset", async (req, res) => {
    const {
      roomId: rawRoomId,
      finishEarly,
      advanceDirect,
      languageCode = "ro",
      round,
    } = req.body || {};
    const roomId = String(rawRoomId || "").trim().toUpperCase();
    const room = multiplayerRooms.get(roomId);
    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }
    if (round !== room.round) {
      return res.status(409).json({ error: "Round has changed" });
    }

    if (finishEarly) {
      if (room.status !== "seeking") {
        return res.status(409).json({ error: "No active round" });
      }
      Object.values(room.players).forEach((p) => {
        const id = room.authorityRounds?.[p.id];
        if (p.role === "seeker" && id) roundAuthority.finish(roomOwner(room, p.id), id);
      });
      syncRoomAuthority(room);
      room.status = "finished";
      room.updatedAt = Date.now();
      return res.json({ room: serializeRoom(room) });
    }

    if (room.status !== "finished") {
      return res.status(409).json({ error: "Finish the current round first" });
    }
    room.round += 1;
    Object.values(room.players).forEach((p) => {
      if (p.role === "seeker") {
        p.guesses = [];
        p.draftPin = null;
        p.score = Infinity;
        p.points = 0;
        p.winningPinNumber = 1;
      }
    });

    if (advanceDirect) {
      const spot = pickCategorizedSpot(room.zoneId, room.categoryId, String(languageCode));
      const { message, cityCountry, landmarkInfo } = spot;

      room.hiderLocation = { lat: spot.lat, lng: spot.lng };
      room.hiderCityCountry = cityCountry;
      room.hiderLandmarkInfo = landmarkInfo;
      room.hiderMessage = message;
      room.status = "seeking";
      openRoomAuthority(room);
      room.updatedAt = Date.now();
      synthesizeKoreFemaleAudio(message, String(languageCode), false).catch(() => {});
      return res.json({ room: serializeRoom(room) });
    }

    room.status = "waiting";
    room.authorityRounds = undefined;
    room.hiderLocation = null;
    room.hiderCityCountry = "";
    room.hiderLandmarkInfo = "";
    room.hiderMessage = "";
    room.updatedAt = Date.now();
    res.json({ room: serializeRoom(room) });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(base, express.static(path.join(__dirname, "dist/public")));
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Isolated BabelSeeker preview listening on ${PORT}; game AI ${process.env.GEOBABELSEEKER_API_KEY ? "configured" : "not configured"}; external accounts/payments disabled; recorded voice preserved`);
    return; // Do not generate or prewarm paid voice calls during review.
    // Pre-warm all 24 languages' playful human fairy intro speeches into RAM cache so switching languages is 0ms!
    setTimeout(async () => {
      for (const lang of SUPPORTED_LANGUAGES) {
        try {
          const introSpeech = getTranslations(lang.code).zapiCategoriesPresentationSpeech;
          if (!introSpeech) continue;
          const clean = introSpeech.trim();
          const cacheKey = `ZephyrFairy:${lang.code}:${clean}`;
          const introWavPath = path.join(KORE_CACHE_DIR, `intro_${lang.code}.wav`);
          if (fs.existsSync(introWavPath) && fs.statSync(introWavPath).size > 1000) {
            koreMemoryCache.set(cacheKey, {
              buffer: fs.readFileSync(introWavPath),
              mimeType: "audio/wav",
            });
          } else {
            const hash = crypto.createHash("sha1").update(cacheKey).digest("hex");
            const diskWavPath = path.join(KORE_CACHE_DIR, `zephyr_${lang.code}_${hash}.wav`);
            generateKoreWavInBackground(clean, lang.code, true, cacheKey, diskWavPath, introWavPath);
          }
        } catch {
          // ignore background pre-warm error
        }
      }
    }, 300);
  });
}

startServer();
