/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { translateTree } from './locales/text';

export interface LanguageOption {
  code: string;
  flag: string;
  nativeName: string;
  englishName: string;
  bcp47: string;
  dir?: 'ltr' | 'rtl';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'ro', flag: '🇷🇴', nativeName: 'Română', englishName: 'Romanian', bcp47: 'ro-RO' },
  { code: 'en', flag: '🇬🇧', nativeName: 'English', englishName: 'English', bcp47: 'en-US' },
  { code: 'es', flag: '🇪🇸', nativeName: 'Español', englishName: 'Spanish', bcp47: 'es-ES' },
  { code: 'fr', flag: '🇫🇷', nativeName: 'Français', englishName: 'French', bcp47: 'fr-FR' },
  { code: 'de', flag: '🇩🇪', nativeName: 'Deutsch', englishName: 'German', bcp47: 'de-DE' },
  { code: 'it', flag: '🇮🇹', nativeName: 'Italiano', englishName: 'Italian', bcp47: 'it-IT' },
  { code: 'pt', flag: '🇵🇹', nativeName: 'Português', englishName: 'Portuguese', bcp47: 'pt-PT' },
  { code: 'hu', flag: '🇭🇺', nativeName: 'Magyar', englishName: 'Hungarian', bcp47: 'hu-HU' },
  { code: 'pl', flag: '🇵🇱', nativeName: 'Polski', englishName: 'Polish', bcp47: 'pl-PL' },
  { code: 'nl', flag: '🇳🇱', nativeName: 'Nederlands', englishName: 'Dutch', bcp47: 'nl-NL' },
  { code: 'tr', flag: '🇹🇷', nativeName: 'Türkçe', englishName: 'Turkish', bcp47: 'tr-TR' },
  { code: 'el', flag: '🇬🇷', nativeName: 'Ελληνικά', englishName: 'Greek', bcp47: 'el-GR' },
  { code: 'ru', flag: '🇷🇺', nativeName: 'Русский', englishName: 'Russian', bcp47: 'ru-RU' },
  { code: 'uk', flag: '🇺🇦', nativeName: 'Українська', englishName: 'Ukrainian', bcp47: 'uk-UA' },
  { code: 'ar', flag: '🇸🇦', nativeName: 'العربية', englishName: 'Arabic', bcp47: 'ar-SA', dir: 'rtl' },
  { code: 'he', flag: '🇮🇱', nativeName: 'עברית', englishName: 'Hebrew', bcp47: 'he-IL', dir: 'rtl' },
  { code: 'hi', flag: '🇮🇳', nativeName: 'हिन्दी', englishName: 'Hindi', bcp47: 'hi-IN' },
  { code: 'zh', flag: '🇨🇳', nativeName: '中文', englishName: 'Chinese', bcp47: 'zh-CN' },
  { code: 'ja', flag: '🇯🇵', nativeName: '日本語', englishName: 'Japanese', bcp47: 'ja-JP' },
  { code: 'ko', flag: '🇰🇷', nativeName: '한국어', englishName: 'Korean', bcp47: 'ko-KR' },
  { code: 'sv', flag: '🇸🇪', nativeName: 'Svenska', englishName: 'Swedish', bcp47: 'sv-SE' },
  { code: 'cs', flag: '🇨🇿', nativeName: 'Čeština', englishName: 'Czech', bcp47: 'cs-CZ' },
  { code: 'bg', flag: '🇧🇬', nativeName: 'Български', englishName: 'Bulgarian', bcp47: 'bg-BG' },
  { code: 'sr', flag: '🇷🇸', nativeName: 'Српски', englishName: 'Serbian', bcp47: 'sr-RS' },
];

export const LANGUAGE_DOWNLOAD_MESSAGES: Record<
  string,
  { error: string; retry: string }
> = {
  ro: {
    error: 'Nu s-a putut descărca limba selectată. Limba și jocul actuale au rămas neschimbate. Verifică conexiunea și încearcă din nou.',
    retry: 'Reîncearcă descărcarea',
  },
  en: {
    error: 'The selected language could not be downloaded. Your current language and game are unchanged. Check your connection and try again.',
    retry: 'Retry download',
  },
  es: {
    error: 'No se pudo descargar el idioma seleccionado. El idioma actual y la partida no han cambiado. Comprueba tu conexión e inténtalo de nuevo.',
    retry: 'Reintentar descarga',
  },
  fr: {
    error: 'Impossible de télécharger la langue sélectionnée. La langue actuelle et la partie n’ont pas changé. Vérifiez votre connexion et réessayez.',
    retry: 'Réessayer le téléchargement',
  },
  de: {
    error: 'Die ausgewählte Sprache konnte nicht geladen werden. Deine aktuelle Sprache und dein Spiel bleiben unverändert. Prüfe die Verbindung und versuche es erneut.',
    retry: 'Download erneut versuchen',
  },
  it: {
    error: 'Impossibile scaricare la lingua selezionata. La lingua attuale e la partita non sono cambiate. Controlla la connessione e riprova.',
    retry: 'Riprova a scaricare',
  },
  pt: {
    error: 'Não foi possível transferir o idioma selecionado. O idioma atual e o jogo não foram alterados. Verifique a ligação e tente novamente.',
    retry: 'Tentar transferir novamente',
  },
  hu: {
    error: 'A kiválasztott nyelv letöltése nem sikerült. A jelenlegi nyelv és a játék változatlan maradt. Ellenőrizd a kapcsolatot, majd próbáld újra.',
    retry: 'Letöltés újra',
  },
  pl: {
    error: 'Nie udało się pobrać wybranego języka. Obecny język i gra pozostały bez zmian. Sprawdź połączenie i spróbuj ponownie.',
    retry: 'Ponów pobieranie',
  },
  nl: {
    error: 'De gekozen taal kon niet worden gedownload. Je huidige taal en spel zijn ongewijzigd. Controleer je verbinding en probeer het opnieuw.',
    retry: 'Download opnieuw proberen',
  },
  tr: {
    error: 'Seçilen dil indirilemedi. Mevcut diliniz ve oyununuz değişmedi. Bağlantınızı kontrol edip tekrar deneyin.',
    retry: 'İndirmeyi yeniden dene',
  },
  el: {
    error: 'Δεν ήταν δυνατή η λήψη της επιλεγμένης γλώσσας. Η τρέχουσα γλώσσα και το παιχνίδι δεν άλλαξαν. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.',
    retry: 'Επανάληψη λήψης',
  },
  ru: {
    error: 'Не удалось загрузить выбранный язык. Текущий язык и игра не изменились. Проверьте подключение и попробуйте ещё раз.',
    retry: 'Повторить загрузку',
  },
  uk: {
    error: 'Не вдалося завантажити вибрану мову. Поточна мова та гра не змінилися. Перевірте з’єднання й спробуйте ще раз.',
    retry: 'Повторити завантаження',
  },
  ar: {
    error: 'تعذّر تنزيل اللغة المحددة. لم تتغير اللغة الحالية أو اللعبة. تحقق من اتصالك وحاول مرة أخرى.',
    retry: 'إعادة محاولة التنزيل',
  },
  he: {
    error: 'לא ניתן להוריד את השפה שנבחרה. השפה הנוכחית והמשחק לא השתנו. בדקו את החיבור ונסו שוב.',
    retry: 'ניסיון הורדה מחדש',
  },
  hi: {
    error: 'चुनी गई भाषा डाउनलोड नहीं हो सकी। आपकी मौजूदा भाषा और गेम में कोई बदलाव नहीं हुआ। कनेक्शन जाँचें और फिर कोशिश करें।',
    retry: 'डाउनलोड फिर से करें',
  },
  zh: {
    error: '无法下载所选语言。当前语言和游戏均未更改。请检查网络连接后重试。',
    retry: '重新下载',
  },
  ja: {
    error: '選択した言語をダウンロードできませんでした。現在の言語とゲームは変更されていません。接続を確認して再試行してください。',
    retry: 'ダウンロードを再試行',
  },
  ko: {
    error: '선택한 언어를 다운로드할 수 없습니다. 현재 언어와 게임은 변경되지 않았습니다. 연결을 확인하고 다시 시도하세요.',
    retry: '다운로드 다시 시도',
  },
  sv: {
    error: 'Det gick inte att ladda ner det valda språket. Ditt nuvarande språk och spel är oförändrade. Kontrollera anslutningen och försök igen.',
    retry: 'Försök ladda ner igen',
  },
  cs: {
    error: 'Vybraný jazyk se nepodařilo stáhnout. Aktuální jazyk i hra zůstaly beze změny. Zkontrolujte připojení a zkuste to znovu.',
    retry: 'Zkusit stáhnout znovu',
  },
  bg: {
    error: 'Избраният език не може да бъде изтеглен. Текущият език и играта не са променени. Проверете връзката си и опитайте отново.',
    retry: 'Опитай изтеглянето отново',
  },
  sr: {
    error: 'Izabrani jezik nije moguće preuzeti. Trenutni jezik i igra nisu promenjeni. Proverite vezu i pokušajte ponovo.',
    retry: 'Pokušaj ponovo da preuzmeš',
  },
};

export function getLanguageDownloadMessages(languageCode: string) {
  return LANGUAGE_DOWNLOAD_MESSAGES[languageCode] || LANGUAGE_DOWNLOAD_MESSAGES.en;
}

export interface UITranslations {
  round: string;
  joinTitle: string;
  joinDesc: string;
  joinBtn: string;
  selectZone: string;
  startGame: string;
  hidingTitle: string;
  hidingSub: string;
  seekingTitle: string;
  guessesLeft: (left: number) => string;
  finishedTitle: string;
  bestScore: string;
  guessesSummaryTitle: string;
  guessesUsed: (used: number) => string;
  clickMapInstruction: string;
  attempt: string;
  distanceAway: string;
  openMapToGuess: string;
  visualClueStreetView: string;
  visualCluePhotoSat: string;
  fullscreen: string;
  nextRound: string;
  roundEndsAfter: (left: number) => string;
  showLocation: string;
  readyForRound: string;
  zapiHints: string;
  voiceLabel: string;
  listenHint: string;
  askZapiPlaceholder: string;
  speakToZapiTitle: string;
  sendBtn: string;
  confirmGuess: string;
  pinShowsZapi: string;
  zapiLocation: string;
  distanceToZapi: string;
  musicOn: string;
  musicOff: string;
  noActiveClueTitle: string;
  noActiveClueDesc: string;
  goToGameMenu: string;
  menuTab: string;
  clueTabStreet: string;
  clueTabPhoto: string;
  mapTab: string;
  activeBadge: string;
  guessOnMapBtn: string;
  photoLocation: string;
  satellite3D: string;
  loadingPhoto: string;
  noPhotosFound: string;
  viewSatellite: string;
  noStreetView: string;
  zapiSpotlightStartTitle: string;
  zapiSpotlightGuessTitle: (guessNum: number) => string;
  zapiSpotlightFinalTitle: string;
  secondsRemaining: (sec: number) => string;
  tapMapOrButtonToPin: string;
  placePinCenterBtn: string;
  pinPlacedReady: string;
  confirmPinBtn: string;
  babelTravelLoginBtn: string;
  babelTravelSaveNotice: string;
  babelTravelModalTitle: string;
  babelTravelModalDesc: string;
  babelTravelEmailPlaceholder: string;
  babelTravelNamePlaceholder: string;
  babelTravelSubmitBtn: string;
  totalSavedScore: string;
  pointsUnit: string;
  distanceFromZapi: (km: string) => string;
  zoneNames: Record<string, string>;
  categoryMenuTitle: string;
  zapiCategoriesPresentationTitle: string;
  zapiCategoriesPresentationSpeech: string;
  listenCategoriesBtn: string;
  categories: Record<string, { label: string; desc: string }>;
}

const RO: UITranslations = {
  round: 'Runda',
  joinTitle: 'Joacă împotriva lui ZAPI',
  joinDesc: 'Tu ești căutătorul (Seeker). Folosește imaginea locației, indiciile scrise și vocea lui ZAPI în orice limbă pentru a găsi din maximum 3 încercări unde se ascunde ZAPI!',
  joinBtn: 'Intră în Joc',
  selectZone: 'Selectează Zona de Joc',
  startGame: 'Start Joc (Ascunde-l pe ZAPI)',
  hidingTitle: 'ZAPI se ascunde...',
  hidingSub: 'Alege o locație pe glob',
  seekingTitle: 'Găsește-l pe ZAPI pe hartă!',
  guessesLeft: (left) => `Mai ai ${left} din 3 încercări`,
  finishedTitle: 'Runda s-a încheiat!',
  bestScore: 'Cel mai bun scor',
  guessesSummaryTitle: 'Încercările tale în această rundă',
  guessesUsed: (used) => `${used} / 3 folosite`,
  clickMapInstruction: 'Apasă oriunde pe hartă și apoi pe butonul Confirmă Încercarea.',
  attempt: 'Încercarea',
  distanceAway: 'km distanță',
  openMapToGuess: 'Deschide Harta pentru a Ghici',
  visualClueStreetView: 'Indiciu Vizual (Street View 360°)',
  visualCluePhotoSat: 'Indiciu Vizual (Foto & Satelit)',
  fullscreen: 'Ecran complet',
  nextRound: 'Runda Următoare',
  roundEndsAfter: (left) => `Runda se încheie după încă ${left} ${left === 1 ? 'încercare' : 'încercări'}`,
  showLocation: 'Arată Locația',
  readyForRound: 'Pregătit pentru o nouă rundă cu ZAPI',
  zapiHints: 'Indicii & Chat ZAPI',
  voiceLabel: 'Voce',
  listenHint: 'Ascultă cu vocea lui ZAPI',
  askZapiPlaceholder: 'Scrie sau vorbește cu ZAPI în orice limbă...',
  speakToZapiTitle: 'Vorbește la microfon cu ZAPI',
  sendBtn: 'Trimite',
  confirmGuess: 'Confirmă Încercarea',
  pinShowsZapi: 'Pin-ul verde arată unde s-a ascuns ZAPI.',
  zapiLocation: 'Locația lui ZAPI!',
  distanceToZapi: 'Distanță până la ZAPI',
  musicOn: 'Muzică: ON',
  musicOff: 'Muzică',
  noActiveClueTitle: 'Niciun indiciu vizual activ',
  noActiveClueDesc: 'Intră în joc și apasă pe „Start Joc” din meniu pentru ca ZAPI să se ascundă.',
  goToGameMenu: 'Mergi la Meniul Jocului',
  menuTab: 'Meniu Joc',
  clueTabStreet: 'Street View',
  clueTabPhoto: 'Indiciu Foto',
  mapTab: 'Hartă',
  activeBadge: 'Activ',
  guessOnMapBtn: 'Ghicește pe Hartă',
  photoLocation: 'Foto Locație',
  satellite3D: 'Satelit 3D',
  loadingPhoto: 'Se încarcă imaginea locației...',
  noPhotosFound: 'Nu s-au găsit fotografii stradale în acest punct.',
  viewSatellite: 'Vezi Imaginea din Satelit',
  noStreetView: 'Nu există imagini Street View în apropierea acestei locații.',
  zapiSpotlightStartTitle: 'ZAPI se ascunde! Ascultă indiciul:',
  zapiSpotlightGuessTitle: (n) => `Confirmarea #${n} — ZAPI îți dă un nou indiciu:`,
  zapiSpotlightFinalTitle: 'A 3-a Confirmare — Iată unde era ZAPI!',
  secondsRemaining: (sec) => `Jocul continuă în ${sec}s`,
  tapMapOrButtonToPin: 'Apasă pe hartă sus sau folosește butonul pentru a pune pinul',
  placePinCenterBtn: 'Pune Pin pe Hartă',
  pinPlacedReady: 'Pin plasat pe hartă! Apasă Confirmă:',
  confirmPinBtn: 'Confirmă Pinul',
  babelTravelLoginBtn: 'Logare Babel.Travel',
  babelTravelSaveNotice: 'Loghează-te în Babel.Travel pentru a păstra punctajul în memorie!',
  babelTravelModalTitle: 'Conectare cu contul Babel.Travel',
  babelTravelModalDesc: 'Punctajul tău cumulativ și istoricul rundelor se salvează automat în memorie doar pentru utilizatorii logați în Babel.Travel.',
  babelTravelEmailPlaceholder: 'Email-ul tău Babel.Travel...',
  babelTravelNamePlaceholder: 'Numele tău de jucător...',
  babelTravelSubmitBtn: 'Conectează-te la Babel.Travel',
  totalSavedScore: 'Punctaj Babel.Travel',
  pointsUnit: 'pct',
  distanceFromZapi: (km) => `Ești la ${km} km distanță de ZAPI!`,
  zoneNames: {
    global: 'Global (Toată Lumea)',
    europe: 'Doar Europa',
    north_america: 'America de Nord',
    landmarks: 'Marile Orașe ale Lumii',
  },
  categoryMenuTitle: 'Categorie Locuri de Ascunzătoare ZAPI',
  zapiCategoriesPresentationTitle: 'ZAPI îți prezintă toate categoriile de joc:',
  zapiCategoriesPresentationSpeech:
    'Bun venit în Babel Seeker! Eu sunt ZAPI! Iată categoriile în care mă pot ascunde: 1. Toate Categoriile la un loc! 2. Locuri Istorice și Antice, cu cetăți, castele și temple. 3. Locuri Industriale și Mega-Inginerie, cu porturi gigantice, baraje și uzine. 4. Locuri de Distracție și Parcuri Tematice, cu roți panoramice, cazinouri și circuite. 5. Criminologie, Închisori celebre precum Alcatraz și sedii de detectivi. 6. Buncăre, Orașe Fantomă și Mistere, ca Cernobîl sau Area 51. 7. Știință, Spațiu și Tehnologie, de la rachete NASA la CERN. 8. Natură Extremă, cu vulcani, gheizere și canioane! 9. Selectează Zona de Joc: Toată Lumea, Doar Europa, America de Nord sau Marile Orașe! Și 10. Apasă pe butonul Start Joc ca să mă ascund pe hartă!',
  listenCategoriesBtn: 'Ascultă prezentarea categoriilor',
  categories: {
    all: {
      label: 'Toate Categoriile (Mix Complet)',
      desc: 'Istorice, Industriale, Distracție, Criminologie, Mistere, Știință & Natură',
    },
    historical: {
      label: 'Locuri Istorice & Antice',
      desc: 'Cetăți, castele, temple antice și monumente legendare',
    },
    industrial: {
      label: 'Locuri Industriale & Mega-Inginerie',
      desc: 'Porturi gigantice de containere, rafinării, baraje hidroelectrice, mine și uzine',
    },
    entertainment: {
      label: 'Locuri de Distracție & Parcuri Tematice',
      desc: 'Parcuri de distracții, roți panoramice, cazinouri faimoase, circuite și stadioane',
    },
    criminology: {
      label: 'Criminologie, Închisori & Detectivi',
      desc: 'Închisori legendare (Alcatraz), cartiere generale ale poliției (Scotland Yard) și tribunale',
    },
    abandoned_mystery: {
      label: 'Buncăre, Orașe Fantomă & Mistere',
      desc: 'Orașe abandonate (Pripyat/Cernobîl, Bodie), buncăre secrete și zone misterioase (Area 51)',
    },
    sci_tech: {
      label: 'Știință, Spațiu & Tehnologie',
      desc: 'Centre spațiale NASA, acceleratoare de particule (CERN) și observatoare astronomice',
    },
    nature_extreme: {
      label: 'Natură Extremă & Minuni Geologice',
      desc: 'Vulcani, gheizere, canioane uriașe și cascade spectaculoase',
    },
  },
};

const EN: UITranslations = {
  round: 'Round',
  joinTitle: 'Play against ZAPI',
  joinDesc: 'You are the Seeker. Use location imagery, directional clues, and ZAPI’s voice in any language to find where ZAPI is hiding within 3 guesses!',
  joinBtn: 'Join Game',
  selectZone: 'Select Game Zone',
  startGame: 'Start Game (Hide ZAPI)',
  hidingTitle: 'ZAPI is hiding...',
  hidingSub: 'Picking a spot on the globe',
  seekingTitle: 'Find ZAPI on the map!',
  guessesLeft: (left) => `${left} of 3 guesses left`,
  finishedTitle: 'Round Finished!',
  bestScore: 'Best score',
  guessesSummaryTitle: 'Your guesses this round',
  guessesUsed: (used) => `${used} / 3 used`,
  clickMapInstruction: 'Click anywhere on the map and press Confirm Guess.',
  attempt: 'Guess',
  distanceAway: 'km away',
  openMapToGuess: 'Open Map to Guess',
  visualClueStreetView: 'Visual Clue (Street View 360°)',
  visualCluePhotoSat: 'Visual Clue (Photo & Satellite)',
  fullscreen: 'Fullscreen',
  nextRound: 'Next Round',
  roundEndsAfter: (left) => `Round ends after ${left} more ${left === 1 ? 'guess' : 'guesses'}`,
  showLocation: 'Reveal Location',
  readyForRound: 'Ready for a new round with ZAPI',
  zapiHints: 'ZAPI Hints & Chat',
  voiceLabel: 'Voice',
  listenHint: 'Listen with ZAPI voice',
  askZapiPlaceholder: 'Write or speak to ZAPI in any language...',
  speakToZapiTitle: 'Speak to ZAPI via microphone',
  sendBtn: 'Send',
  confirmGuess: 'Confirm Guess',
  pinShowsZapi: 'The green pin shows where ZAPI was hiding.',
  zapiLocation: 'ZAPI’s Location!',
  distanceToZapi: 'Distance to ZAPI',
  musicOn: 'Music: ON',
  musicOff: 'Music',
  noActiveClueTitle: 'No active visual clue',
  noActiveClueDesc: 'Join the game and press "Start Game" in the menu so ZAPI can hide.',
  goToGameMenu: 'Go to Game Menu',
  menuTab: 'Game Menu',
  clueTabStreet: 'Street View',
  clueTabPhoto: 'Photo Clue',
  mapTab: 'Map',
  activeBadge: 'Active',
  guessOnMapBtn: 'Guess on Map',
  photoLocation: 'Location Photo',
  satellite3D: '3D Satellite',
  loadingPhoto: 'Loading location imagery...',
  noPhotosFound: 'No street photos found at this spot.',
  viewSatellite: 'Switch to Satellite View',
  noStreetView: 'No Street View imagery available near this location.',
  zapiSpotlightStartTitle: 'ZAPI is hiding! Listen to the clue:',
  zapiSpotlightGuessTitle: (n) => `Confirmation #${n} — ZAPI says:`,
  zapiSpotlightFinalTitle: '3rd Confirmation — Here is where ZAPI was hiding!',
  secondsRemaining: (sec) => `Game continues in ${sec}s`,
  tapMapOrButtonToPin: 'Tap the map above or press below to place your pin',
  placePinCenterBtn: 'Place Pin on Map',
  pinPlacedReady: 'Pin placed on map! Press Confirm:',
  confirmPinBtn: 'Confirm Pin',
  babelTravelLoginBtn: 'Babel.Travel Login',
  babelTravelSaveNotice: 'Log in to Babel.Travel to keep your score in memory!',
  babelTravelModalTitle: 'Sign in with Babel.Travel',
  babelTravelModalDesc: 'Your cumulative score and round history are saved in memory when logged into your Babel.Travel account.',
  babelTravelEmailPlaceholder: 'Your Babel.Travel email...',
  babelTravelNamePlaceholder: 'Your player name...',
  babelTravelSubmitBtn: 'Sign in to Babel.Travel',
  totalSavedScore: 'Babel.Travel Score',
  pointsUnit: 'pts',
  distanceFromZapi: (km) => `You are ${km} km away from ZAPI!`,
  zoneNames: {
    global: 'Global (Anywhere)',
    europe: 'Europe Only',
    north_america: 'North America',
    landmarks: 'Major World Cities',
  },
  categoryMenuTitle: 'ZAPI Hiding Spot Category',
  zapiCategoriesPresentationTitle: 'ZAPI presents all hiding categories:',
  zapiCategoriesPresentationSpeech:
    'Welcome to Babel Seeker! I am ZAPI! Here are all the categories where I can hide: 1. All Categories combined for a full challenge! 2. Historical and Ancient Sites, like castles, temples, and monuments. 3. Industrial and Mega-Engineering sites, such as giant container ports, dams, and steelworks. 4. Entertainment and Theme Parks, including Ferris wheels, famous casinos, race tracks, and stadiums. 5. Criminology, famous prisons like Alcatraz, and detective headquarters like Scotland Yard. 6. Bunkers, Ghost Towns, and Mysteries, like Chernobyl or Area 51. 7. Science, Space, and Technology, from NASA launchpads to CERN. 8. Extreme Nature, featuring volcanoes, geysers, and giant canyons! 9. Select the Game Zone: Global Anywhere, Europe Only, North America, or Major World Cities! And 10. Press the Start Game button so I can hide on the map!',
  listenCategoriesBtn: 'Listen to categories presentation',
  categories: {
    all: {
      label: 'All Categories (Complete Mix)',
      desc: 'Historical, Industrial, Entertainment, Criminology, Mysteries, Science & Nature',
    },
    historical: {
      label: 'Historical & Ancient Sites',
      desc: 'Fortresses, castles, ancient temples, and legendary monuments',
    },
    industrial: {
      label: 'Industrial & Mega-Engineering',
      desc: 'Giant container ports, refineries, hydroelectric dams, mines, and factories',
    },
    entertainment: {
      label: 'Entertainment & Theme Parks',
      desc: 'Amusement parks, giant Ferris wheels, famous casinos, race circuits, and stadiums',
    },
    criminology: {
      label: 'Criminology, Prisons & Detectives',
      desc: 'Legendary prisons (Alcatraz), police headquarters (Scotland Yard), and historic courts',
    },
    abandoned_mystery: {
      label: 'Bunkers, Ghost Towns & Mysteries',
      desc: 'Abandoned towns (Pripyat/Chernobyl, Bodie), secret bunkers, and mysterious zones (Area 51)',
    },
    sci_tech: {
      label: 'Science, Space & Technology',
      desc: 'NASA space centers, particle accelerators (CERN), and astronomy observatories',
    },
    nature_extreme: {
      label: 'Extreme Nature & Geological Wonders',
      desc: 'Volcanoes, geysers, colossal canyons, and breathtaking waterfalls',
    },
  },
};

const ES: UITranslations = {
  ...EN,
  round: 'Ronda',
  joinTitle: 'Juega contra ZAPI',
  joinDesc: 'Eres el buscador. ¡Usa las imágenes, las pistas y la voz de ZAPI en cualquier idioma para encontrar dónde se esconde en 3 intentos!',
  joinBtn: 'Entrar al Juego',
  selectZone: 'Selecciona la Zona',
  startGame: 'Iniciar Juego (Esconder a ZAPI)',
  hidingTitle: 'ZAPI se está escondiendo...',
  hidingSub: 'Eligiendo un lugar en el mundo',
  seekingTitle: '¡Encuentra a ZAPI en el mapa!',
  guessesLeft: (left) => `Te quedan ${left} de 3 intentos`,
  finishedTitle: '¡Ronda terminada!',
  bestScore: 'Mejor puntuación',
  guessesSummaryTitle: 'Tus intentos en esta ronda',
  guessesUsed: (used) => `${used} / 3 usados`,
  clickMapInstruction: 'Haz clic en el mapa y pulsa Confirmar Intento.',
  attempt: 'Intento',
  distanceAway: 'km de distancia',
  openMapToGuess: 'Abrir Mapa para Adivinar',
  visualClueStreetView: 'Pista Visual (Street View 360°)',
  visualCluePhotoSat: 'Pista Visual (Foto y Satélite)',
  fullscreen: 'Pantalla completa',
  nextRound: 'Siguiente Ronda',
  roundEndsAfter: (left) => `La ronda termina tras ${left} ${left === 1 ? 'intento' : 'intentos'}`,
  showLocation: 'Mostrar Ubicación',
  readyForRound: 'Listo para una nueva ronda con ZAPI',
  zapiHints: 'Pistas y Chat de ZAPI',
  voiceLabel: 'Voz',
  listenHint: 'Escuchar la voz de ZAPI',
  askZapiPlaceholder: 'Escribe o habla con ZAPI en cualquier idioma...',
  confirmGuess: 'Confirmar Intento',
  pinShowsZapi: 'El marcador verde muestra dónde se escondía ZAPI.',
  zapiLocation: '¡Ubicación de ZAPI!',
  distanceToZapi: 'Distancia hasta ZAPI',
  musicOn: 'Música: ON',
  musicOff: 'Música',
  menuTab: 'Menú',
  clueTabPhoto: 'Pista Foto',
  mapTab: 'Mapa',
  guessOnMapBtn: 'Adivinar en el Mapa',
  zoneNames: {
    global: 'Global (Todo el Mundo)',
    europe: 'Solo Europa',
    north_america: 'América del Norte',
    landmarks: 'Grandes Ciudades del Mundo',
  },
  categoryMenuTitle: 'Categoría de Escondites de ZAPI',
  zapiCategoriesPresentationTitle: 'ZAPI te presenta todas las categorías del juego:',
  zapiCategoriesPresentationSpeech:
    '¡Bienvenido a Babel Seeker! ¡Soy ZAPI! Te presento todas las categorías donde puedo esconderme: 1. ¡Todas las Categorías combinadas! 2. Lugares Históricos y Antiguos, como castillos y templos. 3. Lugares Industriales y Megaingeniería, como grandes puertos, presas y fábricas. 4. Lugares de Entretenimiento y Parques Temáticos, con norias, casinos y estadios. 5. Criminología, prisiones famosas como Alcatraz y sedes policiales. 6. Búnkeres, Pueblos Fantasma y Misterios, como Chernóbil o el Área 51. 7. Ciencia, Espacio y Tecnología, desde la NASA hasta el CERN. ¡Y 8. Naturaleza Extrema, con volcanes, géiseres y cañones! ¡Elige tu categoría y pulsa Iniciar Juego!',
  listenCategoriesBtn: 'Escuchar presentación de categorías',
  categories: {
    all: { label: 'Todas las Categorías (Mezcla Completa)', desc: 'Históricos, Industriales, Entretenimiento, Criminología, Misterios, Ciencia y Naturaleza' },
    historical: { label: 'Lugares Históricos y Antiguos', desc: 'Fortalezas, castillos, templos antiguos y monumentos legendarios' },
    industrial: { label: 'Lugares Industriales y Megaingeniería', desc: 'Puertos gigantes de contenedores, refinerías, presas hidroeléctricas, minas y fábricas' },
    entertainment: { label: 'Entretenimiento y Parques Temáticos', desc: 'Parques de atracciones, norias gigantes, casinos famosos, circuitos y estadios' },
    criminology: { label: 'Criminología, Prisiones y Detectives', desc: 'Prisiones legendarias (Alcatraz), sedes policiales (Scotland Yard) y tribunales' },
    abandoned_mystery: { label: 'Búnkeres, Pueblos Fantasma y Misterios', desc: 'Ciudades abandonadas (Prípiat/Chernóbil, Bodie), búnkeres secretos y Área 51' },
    sci_tech: { label: 'Ciencia, Espacio y Tecnología', desc: 'Centros espaciales de la NASA, aceleradores de partículas (CERN) y observatorios' },
    nature_extreme: { label: 'Naturaleza Extrema y Maravillas Geológicas', desc: 'Volcanes, géiseres, cañones gigantes y cataratas espectaculares' },
  },
};

const FR: UITranslations = {
  ...EN,
  round: 'Manche',
  joinTitle: 'Jouer contre ZAPI',
  joinDesc: 'Vous êtes le chercheur. Utilisez les images, les indices et la voix de ZAPI dans toutes les langues pour trouver où ZAPI se cache en 3 essais !',
  joinBtn: 'Rejoindre le Jeu',
  selectZone: 'Choisir la Zone',
  startGame: 'Démarrer (Cacher ZAPI)',
  hidingTitle: 'ZAPI se cache...',
  hidingSub: 'Choix d’un lieu sur le globe',
  seekingTitle: 'Trouvez ZAPI sur la carte !',
  guessesLeft: (left) => `${left} essai(s) sur 3 restants`,
  finishedTitle: 'Manche terminée !',
  bestScore: 'Meilleur score',
  guessesSummaryTitle: 'Vos essais dans cette manche',
  guessesUsed: (used) => `${used} / 3 utilisés`,
  clickMapInstruction: 'Cliquez sur la carte puis appuyez sur Confirmer.',
  attempt: 'Essai',
  distanceAway: 'km',
  openMapToGuess: 'Ouvrir la Carte',
  visualClueStreetView: 'Indice Visuel (Street View 360°)',
  visualCluePhotoSat: 'Indice Visuel (Photo & Satellite)',
  fullscreen: 'Plein écran',
  nextRound: 'Manche Suivante',
  roundEndsAfter: (left) => `Fin de la manche après ${left} essai(s)`,
  showLocation: 'Révéler le Lieu',
  readyForRound: 'Prêt pour une nouvelle manche avec ZAPI',
  zapiHints: 'Indices & Chat ZAPI',
  voiceLabel: 'Voix',
  listenHint: 'Écouter la voix de ZAPI',
  askZapiPlaceholder: 'Écrivez ou parlez à ZAPI dans n’importe quelle langue...',
  confirmGuess: 'Confirmer mon Essai',
  pinShowsZapi: 'Le repère vert indique où ZAPI se cachait.',
  zapiLocation: 'Position de ZAPI !',
  distanceToZapi: 'Distance jusqu’à ZAPI',
  musicOn: 'Musique: ON',
  musicOff: 'Musique',
  menuTab: 'Menu',
  clueTabPhoto: 'Indice Photo',
  mapTab: 'Carte',
  guessOnMapBtn: 'Deviner sur la Carte',
  zoneNames: {
    global: 'Monde Entier',
    europe: 'Europe Uniquement',
    north_america: 'Amérique du Nord',
    landmarks: 'Grandes Villes du Monde',
  },
  categoryMenuTitle: 'Catégorie de Cachettes de ZAPI',
  zapiCategoriesPresentationTitle: 'ZAPI vous présente toutes les catégories du jeu :',
  zapiCategoriesPresentationSpeech:
    'Bienvenue dans Babel Seeker ! Je suis ZAPI ! Voici toutes les catégories où je peux me cacher : 1. Toutes les Catégories réunies ! 2. Lieux Historiques et Antiques, avec châteaux, temples et monuments. 3. Sites Industriels et Méga-Ingénierie, comme les ports géants, barrages et usines. 4. Divertissement et Parcs d’Attractions, avec grandes roues, casinos et stades. 5. Criminologie, prisons célèbres comme Alcatraz et quartiers généraux de détectives. 6. Bunkers, Villes Fantômes et Mystères, comme Tchernobyl ou la Zone 51. 7. Science, Espace et Technologie, de la NASA au CERN. Et 8. Nature Extrême, avec volcans, geysers et canyons ! Choisissez votre catégorie et lancez la partie !',
  listenCategoriesBtn: 'Écouter la présentation des catégories',
  categories: {
    all: { label: 'Toutes les Catégories (Mix Complet)', desc: 'Historiques, Industriels, Divertissement, Criminologie, Mystères, Science & Nature' },
    historical: { label: 'Lieux Historiques & Antiques', desc: 'Forteresses, châteaux, temples antiques et monuments légendaires' },
    industrial: { label: 'Sites Industriels & Méga-Ingénierie', desc: 'Ports géants de conteneurs, raffineries, barrages hydroélectriques, mines et usines' },
    entertainment: { label: 'Divertissement & Parcs d’Attractions', desc: 'Parcs à thèmes, grandes roues, casinos célèbres, circuits automobiles et stades' },
    criminology: { label: 'Criminologie, Prisons & Détectives', desc: 'Prisons légendaires (Alcatraz), QG de police (Scotland Yard) et cours historiques' },
    abandoned_mystery: { label: 'Bunkers, Villes Fantômes & Mystères', desc: 'Villes abandonnées (Pripiat/Tchernobyl, Bodie), bunkers secrets et Zone 51' },
    sci_tech: { label: 'Science, Espace & Technologie', desc: 'Centres spatiaux NASA, accélérateurs de particules (CERN) et observatoires' },
    nature_extreme: { label: 'Nature Extrême & Merveilles Géologiques', desc: 'Volcans, geysers, canyons géants et chutes d’eau spectaculaires' },
  },
};

const DE: UITranslations = {
  ...EN,
  round: 'Runde',
  joinTitle: 'Spiele gegen ZAPI',
  joinDesc: 'Du bist der Sucher. Nutze Bilder, Richtungsweiser und ZAPIs Stimme in jeder Sprache, um ZAPI in maximal 3 Versuchen zu finden!',
  joinBtn: 'Spiel Beitreten',
  selectZone: 'Spielzone Wählen',
  startGame: 'Spiel Starten (ZAPI verstecken)',
  hidingTitle: 'ZAPI versteckt sich...',
  hidingSub: 'Wählt einen Ort auf der Welt',
  seekingTitle: 'Finde ZAPI auf der Karte!',
  guessesLeft: (left) => `Noch ${left} von 3 Versuchen`,
  finishedTitle: 'Runde beendet!',
  bestScore: 'Bestes Ergebnis',
  guessesSummaryTitle: 'Deine Versuche in dieser Runde',
  guessesUsed: (used) => `${used} / 3 genutzt`,
  clickMapInstruction: 'Klicke auf die Karte und drücke Versuch Bestätigen.',
  attempt: 'Versuch',
  distanceAway: 'km entfernt',
  openMapToGuess: 'Karte Öffnen',
  visualClueStreetView: 'Visueller Hinweis (Street View 360°)',
  visualCluePhotoSat: 'Visueller Hinweis (Foto & Satellit)',
  fullscreen: 'Vollbild',
  nextRound: 'Nächste Runde',
  roundEndsAfter: (left) => `Runde endet nach ${left} Versuch(en)`,
  showLocation: 'Ort Zeigen',
  readyForRound: 'Bereit für eine neue Runde mit ZAPI',
  zapiHints: 'ZAPI Hinweise & Chat',
  voiceLabel: 'Stimme',
  listenHint: 'ZAPIs Stimme anhören',
  askZapiPlaceholder: 'Schreibe oder sprich mit ZAPI in jeder Sprache...',
  confirmGuess: 'Versuch Bestätigen',
  pinShowsZapi: 'Der grüne Pin zeigt, wo sich ZAPI versteckt hat.',
  zapiLocation: 'ZAPIs Standort!',
  distanceToZapi: 'Entfernung zu ZAPI',
  musicOn: 'Musik: AN',
  musicOff: 'Musik',
  menuTab: 'Menü',
  clueTabPhoto: 'Foto-Hinweis',
  mapTab: 'Karte',
  guessOnMapBtn: 'Auf Karte Raten',
  zoneNames: {
    global: 'Weltweit (Überall)',
    europe: 'Nur Europa',
    north_america: 'Nordamerika',
    landmarks: 'Große Weltstädte',
  },
  categoryMenuTitle: 'Kategorie für ZAPIs Versteck',
  zapiCategoriesPresentationTitle: 'ZAPI stellt dir alle Spielkategorien vor:',
  zapiCategoriesPresentationSpeech:
    'Willkommen bei Babel Seeker! Ich bin ZAPI! Hier sind alle Kategorien, in denen ich mich verstecken kann: 1. Alle Kategorien gemischt! 2. Historische und Antike Orte wie Burgen, Tempel und Denkmäler. 3. Industrieorte und Mega-Engineering wie riesige Containerhäfen, Staudämme und Fabriken. 4. Unterhaltung und Freizeitparks mit Riesenrädern, berühmten Casinos und Stadien. 5. Kriminologie, berühmte Gefängnisse wie Alcatraz und Detektivzentralen. 6. Bunker, Geisterstädte und Mysterien wie Tschernobyl oder Area 51. 7. Wissenschaft, Raumfahrt und Technik von der NASA bis zum CERN. Und 8. Extreme Natur mit Vulkanen, Geysiren und Schluchten! Wähle deine Kategorie und starte das Spiel!',
  listenCategoriesBtn: 'Kategorien-Vorstellung anhören',
  categories: {
    all: { label: 'Alle Kategorien (Kompletter Mix)', desc: 'Historisch, Industrie, Unterhaltung, Kriminologie, Mysterien, Wissenschaft & Natur' },
    historical: { label: 'Historische & Antike Orte', desc: 'Festungen, Schlösser, antike Tempel und legendäre Monumente' },
    industrial: { label: 'Industrie & Mega-Engineering', desc: 'Riesige Containerhäfen, Raffinerien, Staudämme, Minen und Stahlwerke' },
    entertainment: { label: 'Unterhaltung & Freizeitparks', desc: 'Vergnügungsparks, Riesenräder, berühmte Casinos, Rennstrecken und Stadien' },
    criminology: { label: 'Kriminologie, Gefängnisse & Detektive', desc: 'Legendäre Gefängnisse (Alcatraz), Polizeizentralen (Scotland Yard) und Gerichte' },
    abandoned_mystery: { label: 'Bunker, Geisterstädte & Mysterien', desc: 'Verlassene Städte (Prypjat/Tschernobyl, Bodie), geheime Bunker und Area 51' },
    sci_tech: { label: 'Wissenschaft, Raumfahrt & Technik', desc: 'NASA-Raumfahrtzentren, Teilchenbeschleuniger (CERN) und Sternwarten' },
    nature_extreme: { label: 'Extreme Natur & Geologische Wunder', desc: 'Vulkane, Geysire, riesige Canyons und spektakuläre Wasserfälle' },
  },
};

const IT: UITranslations = {
  ...EN,
  round: 'Turno',
  joinTitle: 'Gioca contro ZAPI',
  joinDesc: 'Sei il cercatore. Usa le immagini, gli indizi e la voce di ZAPI in qualsiasi lingua per trovare dove si nasconde ZAPI in 3 tentativi!',
  joinBtn: 'Entra nel Gioco',
  selectZone: 'Seleziona Zona',
  startGame: 'Inizia Gioco (Nascondi ZAPI)',
  hidingTitle: 'ZAPI si sta nascondendo...',
  hidingSub: 'Scegliendo un luogo sul globo',
  seekingTitle: 'Trova ZAPI sulla mappa!',
  guessesLeft: (left) => `Hai ancora ${left} su 3 tentativi`,
  finishedTitle: 'Turno completato!',
  bestScore: 'Miglior punteggio',
  guessesSummaryTitle: 'I tuoi tentativi in questo turno',
  guessesUsed: (used) => `${used} / 3 usati`,
  clickMapInstruction: 'Clicca sulla mappa e premi Conferma Tentativo.',
  attempt: 'Tentativo',
  distanceAway: 'km di distanza',
  openMapToGuess: 'Apri Mappa per Indovinare',
  visualClueStreetView: 'Indizio Visivo (Street View 360°)',
  visualCluePhotoSat: 'Indizio Visivo (Foto & Satellite)',
  fullscreen: 'Schermo intero',
  nextRound: 'Prossimo Turno',
  roundEndsAfter: (left) => `Il turno termina dopo ${left} tentativo/i`,
  showLocation: 'Mostra Posizione',
  readyForRound: 'Pronto per un nuovo turno con ZAPI',
  zapiHints: 'Indizi & Chat ZAPI',
  voiceLabel: 'Voce',
  listenHint: 'Ascolta la voce di ZAPI',
  askZapiPlaceholder: 'Scrivi o parla con ZAPI in qualsiasi lingua...',
  confirmGuess: 'Conferma Tentativo',
  pinShowsZapi: 'Il pin verde mostra dove si nascondeva ZAPI.',
  zapiLocation: 'Posizione di ZAPI!',
  distanceToZapi: 'Distanza da ZAPI',
  musicOn: 'Musica: ON',
  musicOff: 'Musica',
  menuTab: 'Menu',
  clueTabPhoto: 'Foto Indizio',
  mapTab: 'Mappa',
  guessOnMapBtn: 'Indovina sulla Mappa',
  zoneNames: {
    global: 'Globale (Ovunque)',
    europe: 'Solo Europa',
    north_america: 'Nord America',
    landmarks: 'Grandi Città del Mondo',
  },
  categoryMenuTitle: 'Categoria Nascondigli di ZAPI',
  zapiCategoriesPresentationTitle: 'ZAPI ti presenta tutte le categorie di gioco:',
  zapiCategoriesPresentationSpeech:
    'Benvenuto su Babel Seeker! Io sono ZAPI! Ecco tutte le categorie in cui posso nascondermi: 1. Tutte le Categorie insieme! 2. Luoghi Storici e Antichi, come castelli, templi e monumenti. 3. Siti Industriali e Mega-Ingegneria, con porti giganti, dighe e fabbriche. 4. Divertimento e Parchi a Tema, con ruote panoramiche, casinò famosi e stadi. 5. Criminologia, prigioni leggendarie come Alcatraz e sedi investigative. 6. Bunker, Città Fantasma e Misteri, come Chernobyl o l’Area 51. 7. Scienza, Spazio e Tecnologia, dalla NASA al CERN. E 8. Natura Estrema, con vulcani, geyser e canyon! Scegli la categoria e premi Inizia Gioco!',
  listenCategoriesBtn: 'Ascolta la presentazione delle categorie',
  categories: {
    all: { label: 'Tutte le Categorie (Mix Completo)', desc: 'Storici, Industriali, Divertimento, Criminologia, Misteri, Scienza e Natura' },
    historical: { label: 'Luoghi Storici e Antichi', desc: 'Fortezze, castelli, templi antichi e monumenti leggendari' },
    industrial: { label: 'Luoghi Industriali e Mega-Ingegneria', desc: 'Porti container giganti, raffinerie, dighe idroelettriche, miniere e fabbriche' },
    entertainment: { label: 'Divertimento e Parchi a Tema', desc: 'Parchi divertimento, ruote panoramiche, casinò famosi, circuiti e stadi' },
    criminology: { label: 'Criminologia, Prigioni e Detective', desc: 'Prigioni leggendarie (Alcatraz), quartieri generali di polizia (Scotland Yard) e tribunali' },
    abandoned_mystery: { label: 'Bunker, Città Fantasma e Misteri', desc: 'Città abbandonate (Pripyat/Chernobyl, Bodie), bunker segreti e Area 51' },
    sci_tech: { label: 'Scienza, Spazio e Tecnologia', desc: 'Centri spaziali NASA, acceleratori di particelle (CERN) e osservatori astronomici' },
    nature_extreme: { label: 'Natura Estrema e Meraviglie Geologiche', desc: 'Vulcani, geyser, canyon giganteschi e cascate spettacolari' },
  },
};

const PT: UITranslations = {
  ...EN,
  round: 'Rodada',
  joinTitle: 'Jogue contra o ZAPI',
  joinDesc: 'Você é o buscador. Use as imagens, dicas e a voz do ZAPI em qualquer idioma para encontrar onde o ZAPI se esconde em 3 tentativas!',
  joinBtn: 'Entrar no Jogo',
  selectZone: 'Selecionar Zona',
  startGame: 'Iniciar Jogo (Esconder ZAPI)',
  hidingTitle: 'ZAPI está se escondendo...',
  seekingTitle: 'Encontre o ZAPI no mapa!',
  guessesLeft: (left) => `Restam ${left} de 3 tentativas`,
  finishedTitle: 'Rodada encerrada!',
  zapiHints: 'Dicas & Chat do ZAPI',
  voiceLabel: 'Voz',
  askZapiPlaceholder: 'Escreva ou fale com o ZAPI em qualquer idioma...',
  confirmGuess: 'Confirmar Tentativa',
  nextRound: 'Próxima Rodada',
  showLocation: 'Mostrar Local',
  categoryMenuTitle: 'Categoria de Esconderijos do ZAPI',
  zapiCategoriesPresentationTitle: 'ZAPI apresenta todas as categorias do jogo:',
  zapiCategoriesPresentationSpeech:
    'Bem-vindo ao Babel Seeker! Eu sou o ZAPI! Aqui estão todas as categorias onde posso me esconder: 1. Todas as Categorias juntas! 2. Locais Históricos e Antigos. 3. Locais Industriais e Megaengenharia. 4. Entretenimento e Parques Temáticos. 5. Criminologia, Prisões Famosas como Alcatraz e Detetives. 6. Bunkers, Cidades Fantasmas e Mistérios como Chernobyl e Área 51. 7. Ciência, Espaço e Tecnologia, da NASA ao CERN. E 8. Natureza Extrema, com vulcões, gêiseres e cânions! Escolha a categoria e clique em Iniciar Jogo!',
  listenCategoriesBtn: 'Ouvir apresentação das categorias',
  categories: {
    all: { label: 'Todas as Categorias (Mix Completo)', desc: 'Históricos, Industriais, Entretenimento, Criminologia, Mistérios, Ciência e Natureza' },
    historical: { label: 'Locais Históricos e Antigos', desc: 'Fortalezas, castelos, templos antigos e monumentos lendários' },
    industrial: { label: 'Locais Industriais e Megaengenharia', desc: 'Portos gigantes, refinarias, hidrelétricas, minas e usinas' },
    entertainment: { label: 'Entretenimento e Parques Temáticos', desc: 'Parques de diversões, rodas-gigantes, cassinos famosos, circuitos e estádios' },
    criminology: { label: 'Criminologia, Prisões e Detetives', desc: 'Prisões lendárias (Alcatraz), sedes policiais (Scotland Yard) e tribunais' },
    abandoned_mystery: { label: 'Bunkers, Cidades Fantasmas e Mistérios', desc: 'Cidades abandonadas (Chernobyl, Bodie), bunkers secretos e Área 51' },
    sci_tech: { label: 'Ciência, Espaço e Tecnologia', desc: 'Centros espaciais da NASA, aceleradores de partículas (CERN) e observatórios' },
    nature_extreme: { label: 'Natureza Extrema e Maravilhas Geológicas', desc: 'Vulcões, gêiseres, cânions gigantes e cachoeiras espetaculares' },
  },
};

const HU: UITranslations = {
  ...EN,
  round: 'Kör',
  joinTitle: 'Játssz ZAPI ellen',
  joinDesc: 'Te vagy a kereső. Használd a képeket, nyomokat és ZAPI hangját bármilyen nyelven, hogy 3 próbálkozásból megtaláld, hol rejtőzik ZAPI!',
  joinBtn: 'Belépés a Játékba',
  selectZone: 'Játékzóna kiválasztása',
  startGame: 'Játék Indítása (ZAPI elrejtése)',
  hidingTitle: 'ZAPI elrejtőzik...',
  seekingTitle: 'Találd meg ZAPI-t a térképen!',
  guessesLeft: (left) => `Még ${left} / 3 próbálkozás`,
  finishedTitle: 'A kör véget ért!',
  zapiHints: 'ZAPI Tippek & Chat',
  voiceLabel: 'Hang',
  askZapiPlaceholder: 'Írj vagy beszélj ZAPI-hoz bármilyen nyelven...',
  confirmGuess: 'Tipp Megerősítése',
  nextRound: 'Következő Kör',
  showLocation: 'Hely Mutatása',
  categoryMenuTitle: 'ZAPI Rejtekhely Kategóriák',
  zapiCategoriesPresentationTitle: 'ZAPI bemutatja az összes játékkategóriát:',
  zapiCategoriesPresentationSpeech:
    'Üdvözöllek a Babel Seeker játékban! Én ZAPI vagyok! Íme az összes kategória, ahol elrejtőzhetek: 1. Összes kategória együtt! 2. Történelmi és ókori helyszínek, várak és templomok. 3. Ipari helyszínek és mega-mérnöki létesítmények, kikötők és gátak. 4. Szórakozás és vidámparkok, óriáskerekek, kaszinók és stadionok. 5. Kriminológia, híres börtönök, mint az Alcatraz, és nyomozóközpontok. 6. Bunkerek, szellemvárosok és rejtélyek, mint Csernobil vagy az 51-es körzet. 7. Tudomány, űrkutatás és technológia a NASA-tól a CERN-ig. És 8. Extrém természet, vulkánokkal, gejzírekkel és kanyonokkal! Válassz kategóriát és indítsd a játékot!',
  listenCategoriesBtn: 'Kategóriák bemutatásának meghallgatása',
  categories: {
    all: { label: 'Összes Kategória (Teljes Mix)', desc: 'Történelmi, Ipari, Szórakozás, Kriminológia, Rejtélyek, Tudomány és Természet' },
    historical: { label: 'Történelmi és Ókori Helyek', desc: 'Erődök, kastélyok, ókori templomok és legendás műemlékek' },
    industrial: { label: 'Ipari Helyszínek és Mega-Mérnöki Művek', desc: 'Óriási konténerkikötők, finomítók, vízerőművek, bányák és gyárak' },
    entertainment: { label: 'Szórakozás és Vidámparkok', desc: 'Vidámparkok, óriáskerekek, híres kaszinók, versenypályák és stadionok' },
    criminology: { label: 'Kriminológia, Börtönök és Nyomozók', desc: 'Legendás börtönök (Alcatraz), rendőrközpontok (Scotland Yard) és bíróságok' },
    abandoned_mystery: { label: 'Bunkerek, Szellemvárosok és Rejtélyek', desc: 'Elhagyatott városok (Pripjaty/Csernobil), titkos bunkerek és az 51-es körzet' },
    sci_tech: { label: 'Tudomány, Űrkutatás és Technológia', desc: 'NASA űrközpontok, részecskegyorsítók (CERN) és csillagvizsgálók' },
    nature_extreme: { label: 'Extrém Természet és Geológiai Csodák', desc: 'Vulkánok, gejzírek, hatalmas kanyonok és vízesések' },
  },
};

const PL: UITranslations = {
  ...EN,
  round: 'Runda',
  joinTitle: 'Zagraj przeciwko ZAPI',
  joinDesc: 'Jesteś szukającym. Użyj zdjęć, wskazówek i głosu ZAPI w dowolnym języku, aby w 3 próbach odnaleźć kryjówkę ZAPI!',
  joinBtn: 'Dołącz do Gry',
  selectZone: 'Wybierz Strefę',
  startGame: 'Start Gry (Ukryj ZAPI)',
  hidingTitle: 'ZAPI się ukrywa...',
  seekingTitle: 'Znajdź ZAPI na mapie!',
  guessesLeft: (left) => `Pozostało prób: ${left} z 3`,
  finishedTitle: 'Runda zakończona!',
  zapiHints: 'Wskazówki i Czat ZAPI',
  voiceLabel: 'Głos',
  askZapiPlaceholder: 'Napisz lub powiedz coś do ZAPI w dowolnym języku...',
  confirmGuess: 'Potwierdź Wybór',
  nextRound: 'Następna Runda',
  showLocation: 'Pokaż Lokalizację',
  categoryMenuTitle: 'Kategoria Kryjówek ZAPI',
  zapiCategoriesPresentationTitle: 'ZAPI prezentuje wszystkie kategorie gry:',
  zapiCategoriesPresentationSpeech:
    'Witaj w Babel Seeker! Jestem ZAPI! Oto wszystkie kategorie miejsc, w których mogę się ukryć: 1. Wszystkie kategorie razem! 2. Miejsca historyczne i starożytne. 3. Obiekty przemysłowe i wielka inżynieria, jak porty, tamy i huty. 4. Rozrywka i parki rozrywki, kasyna, tory wyścigowe i stadiony. 5. Kryminologia, słynne więzienia jak Alcatraz oraz siedziby detektywów. 6. Bunkry, miasta widma i tajemnice, jak Czarnobyl czy Strefa 51. 7. Nauka, kosmos i technologia, od NASA po CERN. Oraz 8. Ekstremalna natura: wulkany, gejzery i kaniony! Wybierz kategorię i rozpocznij grę!',
  listenCategoriesBtn: 'Posłuchaj prezentacji kategorii',
  categories: {
    all: { label: 'Wszystkie Kategorie (Pełny Miks)', desc: 'Historyczne, Przemysłowe, Rozrywka, Kryminologia, Tajemnice, Nauka i Natura' },
    historical: { label: 'Miejsca Historyczne i Starożytne', desc: 'Twierdze, zamki, starożytne świątynie i legendarne zabytki' },
    industrial: { label: 'Przemysł i Wielka Inżynieria', desc: 'Gigantyczne porty kontenerowe, rafinerie, zapory wodne, kopalnie i fabryki' },
    entertainment: { label: 'Rozrywka i Parki Tematyczne', desc: 'Parki rozrywki, diabelskie młyny, słynne kasyna, tory wyścigowe i stadiony' },
    criminology: { label: 'Kryminologia, Więzienia i Detektywi', desc: 'Legendarne więzienia (Alcatraz), centrale policji (Scotland Yard) i sądy' },
    abandoned_mystery: { label: 'Bunkry, Miasta Widma i Tajemnice', desc: 'Opuszczone miasta (Prypeć/Czarnobyl), tajne bunkry i Strefa 51' },
    sci_tech: { label: 'Nauka, Kosmos i Technologia', desc: 'Centra kosmiczne NASA, akceleratory cząstek (CERN) i obserwatoria' },
    nature_extreme: { label: 'Ekstremalna Natura i Cuda Geologiczne', desc: 'Wulkany, gejzery, gigantyczne kaniony i wodospady' },
  },
};

const NL: UITranslations = {
  ...EN,
  round: 'Ronde',
  joinTitle: 'Speel tegen ZAPI',
  joinDesc: 'Jij bent de zoeker. Gebruik foto’s, aanwijzingen en ZAPI’s stem in elke taal om binnen 3 pogingen te vinden waar ZAPI zich verstopt!',
  joinBtn: 'Start Spel',
  selectZone: 'Kies Speelzone',
  startGame: 'Start (Verstop ZAPI)',
  hidingTitle: 'ZAPI verstopt zich...',
  seekingTitle: 'Vind ZAPI op de kaart!',
  guessesLeft: (left) => `Nog ${left} van 3 pogingen`,
  finishedTitle: 'Ronde afgelopen!',
  zapiHints: 'ZAPI Hints & Chat',
  voiceLabel: 'Stem',
  askZapiPlaceholder: 'Schrijf of spreek met ZAPI in elke taal...',
  confirmGuess: 'Bevestig Gok',
  nextRound: 'Volgende Ronde',
  showLocation: 'Toon Locatie',
  categoryMenuTitle: 'ZAPI Verstopplek Categorie',
  zapiCategoriesPresentationTitle: 'ZAPI presenteert alle spelcategorieën:',
  zapiCategoriesPresentationSpeech:
    'Welkom bij Babel Seeker! Ik ben ZAPI! Hier zijn alle categorieën waarin ik me kan verstoppen: 1. Alle Categorieën samen! 2. Historische en Oude Plaatsen. 3. Industriële Locaties en Mega-Engineering zoals wereldhavens en dammen. 4. Entertainment en Pretparken, met reuzenraden, casino’s en stadions. 5. Criminologie, beroemde gevangenissen zoals Alcatraz en politiebureaus. 6. Bunkers, Spooksteden en Mysteries zoals Tsjernobyl en Area 51. 7. Wetenschap, Ruimtevaart en Technologie van NASA tot CERN. En 8. Extreme Natuur met vulkanen, geisers en canyons! Kies je categorie en start het spel!',
  listenCategoriesBtn: 'Beluister de categoriepresentatie',
  categories: {
    all: { label: 'Alle Categorieën (Volledige Mix)', desc: 'Historisch, Industrieel, Entertainment, Criminologie, Mysteries, Wetenschap & Natuur' },
    historical: { label: 'Historische & Oude Plaatsen', desc: 'Forten, kastelen, oude tempels en legendarische monumenten' },
    industrial: { label: 'Industrie & Mega-Engineering', desc: 'Gigantische containerhavens, raffinaderijen, stuwdammen, mijnen en fabrieken' },
    entertainment: { label: 'Entertainment & Pretparken', desc: 'Themaparken, reuzenraden, beroemde casino’s, racecircuits en stadions' },
    criminology: { label: 'Criminologie, Gevangenissen & Detectives', desc: 'Legendarische gevangenissen (Alcatraz), Scotland Yard en historische rechtbanken' },
    abandoned_mystery: { label: 'Bunkers, Spooksteden & Mysteries', desc: 'Verlaten steden (Tsjernobyl, Bodie), geheime bunkers en Area 51' },
    sci_tech: { label: 'Wetenschap, Ruimtevaart & Technologie', desc: 'NASA ruimtevaartcentra, deeltjesversnellers (CERN) en sterrenwachten' },
    nature_extreme: { label: 'Extreme Natuur & Geologische Wonderen', desc: 'Vulkanen, geisers, gigantische canyons en watervallen' },
  },
};

const TR: UITranslations = {
  ...EN,
  round: 'Tur',
  joinTitle: 'ZAPI’ye Karşı Oyna',
  joinDesc: 'Arayan sensin. ZAPI’nin nerede saklandığını 3 tahminde bulmak için konum görsellerini, ipuçlarını ve her dilde ZAPI’nin sesini kullan!',
  joinBtn: 'Oyuna Katıl',
  selectZone: 'Oyun Bölgesi Seç',
  startGame: 'Oyunu Başlat (ZAPI Saklansın)',
  hidingTitle: 'ZAPI saklanıyor...',
  seekingTitle: 'Haritada ZAPI’yi bul!',
  guessesLeft: (left) => `3 tahminden ${left} kaldı`,
  finishedTitle: 'Tur Bitti!',
  zapiHints: 'ZAPI İpuçları & Sohbet',
  voiceLabel: 'Ses',
  askZapiPlaceholder: 'ZAPI ile istediğiniz dilde yazışın veya konuşun...',
  confirmGuess: 'Tahmini Onayla',
  nextRound: 'Sonraki Tur',
  showLocation: 'Konumu Göster',
  categoryMenuTitle: 'ZAPI Saklanma Kategorisi',
  zapiCategoriesPresentationTitle: 'ZAPI tüm oyun kategorilerini sunar:',
  zapiCategoriesPresentationSpeech:
    'Babel Seeker oyununa hoş geldin! Ben ZAPI! Saklanabileceğim tüm kategoriler şunlar: 1. Tüm Kategoriler bir arada! 2. Tarihi ve Antik Mekanlar. 3. Endüstriyel Alanlar ve Dev Mühendislik yapıları, limanlar ve barajlar. 4. Eğlence ve Tema Parkları, dönme dolaplar, kumarhaneler ve stadyumlar. 5. Kriminoloji, Alcatraz gibi ünlü hapishaneler ve dedektif merkezleri. 6. Sığınaklar, Hayalet Şehirler ve Gizemler, Çernobil veya 51. Bölge gibi. 7. Bilim, Uzay ve Teknoloji, NASA ve CERN. Ve 8. Ekstrem Doğa, yanardağlar, gayzerler ve kanyonlar! Kategorini seç ve Oyunu Başlat!',
  listenCategoriesBtn: 'Kategori tanıtımını dinle',
  categories: {
    all: { label: 'Tüm Kategoriler (Tam Karışım)', desc: 'Tarihi, Endüstriyel, Eğlence, Kriminoloji, Gizemler, Bilim ve Doğa' },
    historical: { label: 'Tarihi ve Antik Mekanlar', desc: 'Kaleler, saraylar, antik tapınaklar ve efsanevi anıtlar' },
    industrial: { label: 'Endüstriyel ve Dev Mühendislik', desc: 'Dev konteyner limanları, rafineriler, barajlar, madenler ve fabrikalar' },
    entertainment: { label: 'Eğlence ve Tema Parkları', desc: 'Lunaparklar, dev dönme dolaplar, ünlü kumarhaneler, yarış pistleri ve stadyumlar' },
    criminology: { label: 'Kriminoloji, Hapishaneler ve Dedektifler', desc: 'Efsanevi hapishaneler (Alcatraz), polis merkezleri (Scotland Yard) ve mahkemeler' },
    abandoned_mystery: { label: 'Sığınaklar, Hayalet Şehirler ve Gizemler', desc: 'Terk edilmiş şehirler (Çernobil), gizli sığınaklar ve 51. Bölge' },
    sci_tech: { label: 'Bilim, Uzay ve Teknoloji', desc: 'NASA uzay merkezleri, parçacık hızlandırıcılar (CERN) ve gözlemevleri' },
    nature_extreme: { label: 'Ekstrem Doğa ve Jeolojik Harikalar', desc: 'Yanardağlar, gayzerler, dev kanyonlar ve şelaleler' },
  },
};

const EL: UITranslations = {
  ...EN,
  round: 'Γύρος',
  joinTitle: 'Παίξε εναντίον του ZAPI',
  joinDesc: 'Είσαι ο αναζητητής. Χρησιμοποίησε τις εικόνες, τα στοιχεία και τη φωνή του ZAPI σε κάθε γλώσσα για να βρεις πού κρύβεται σε 3 προσπάθειες!',
  joinBtn: 'Είσοδος στο Παιχνίδι',
  selectZone: 'Επιλογή Ζώνης',
  startGame: 'Έναρξη (Κρύψε τον ZAPI)',
  hidingTitle: 'Ο ZAPI κρύβεται...',
  seekingTitle: 'Βρες τον ZAPI στον χάρτη!',
  guessesLeft: (left) => `Απομένουν ${left} από 3 προσπάθειες`,
  finishedTitle: 'Ο γύρος ολοκληρώθηκε!',
  zapiHints: 'Στοιχεία & Συνομιλία ZAPI',
  voiceLabel: 'Φωνή',
  askZapiPlaceholder: 'Γράψε ή μίλα στον ZAPI σε οποιαδήποτε γλώσσα...',
  confirmGuess: 'Επιβεβαίωση',
  nextRound: 'Επόμενος Γύρος',
  showLocation: 'Εμφάνιση Τοποθεσίας',
  categoryMenuTitle: 'Κατηγορία Κρυψώνων του ZAPI',
  zapiCategoriesPresentationTitle: 'Ο ZAPI παρουσιάζει όλες τις κατηγορίες παιχνιδιού:',
  zapiCategoriesPresentationSpeech:
    'Καλώς ήρθες στο Babel Seeker! Είμαι ο ZAPI! Ιδού όλες οι κατηγορίες όπου μπορώ να κρυφτώ: 1. Όλες οι Κατηγορίες μαζί! 2. Ιστορικά και Αρχαία Μνημεία. 3. Βιομηχανικές Περιοχές και Μεγάλα Έργα Μηχανικής. 4. Ψυχαγωγία και Θεματικά Πάρκα. 5. Εγκληματολογία, διάσημες φυλακές όπως το Αλκατράζ και αρχηγεία ντετέκτιβ. 6. Καταφύγια, Πόλεις-Φαντάσματα και Μυστήρια όπως το Τσερνόμπιλ. 7. Επιστήμη, Διάστημα και Τεχνολογία, από τη NASA έως το CERN. Και 8. Ακραία Φύση με ηφαίστεια, θερμοπίδακες και φαράγγια! Διάλεξε κατηγορία και πάτησε Έναρξη!',
  listenCategoriesBtn: 'Άκουσε την παρουσίαση κατηγοριών',
  categories: {
    all: { label: 'Όλες οι Κατηγορίες (Πλήρης Μίξη)', desc: 'Ιστορικά, Βιομηχανικά, Ψυχαγωγία, Εγκληματολογία, Μυστήρια, Επιστήμη & Φύση' },
    historical: { label: 'Ιστορικά & Αρχαία Μνημεία', desc: 'Κάστρα, αρχαίοι ναοί και θρυλικά μνημεία' },
    industrial: { label: 'Βιομηχανία & Μεγάλα Έργα', desc: 'Γιγάντια λιμάνια, διυλιστήρια, φράγματα, ορυχεία και εργοστάσια' },
    entertainment: { label: 'Ψυχαγωγία & Θεματικά Πάρκα', desc: 'Λούνα παρκ, ρόδες παρατήρησης, καζίνο, πίστες αγώνων και στάδια' },
    criminology: { label: 'Εγκληματολογία, Φυλακές & Ντετέκτιβ', desc: 'Θρυλικές φυλακές (Αλκατράζ), Scotland Yard και ιστορικά δικαστήρια' },
    abandoned_mystery: { label: 'Καταφύγια, Πόλεις-Φαντάσματα & Μυστήρια', desc: 'Εγκαταλελειμμένες πόλεις (Τσερνόμπιλ), μυστικά καταφύγια και Περιοχή 51' },
    sci_tech: { label: 'Επιστήμη, Διάστημα & Τεχνολογία', desc: 'Διαστημικά κέντρα NASA, επιταχυντές σωματιδίων (CERN) και αστεροσκοπεία' },
    nature_extreme: { label: 'Ακραία Φύση & Γεωλογικά Θαύματα', desc: 'Ηφαίστεια, θερμοπίδακες, φαράγγια και καταρράκτες' },
  },
};

const RU: UITranslations = {
  ...EN,
  round: 'Раунд',
  joinTitle: 'Играй против ZAPI',
  joinDesc: 'Ты искатель. Используй фото, подсказки и голос ZAPI на любом языке, чтобы за 3 попытки найти, где прячется ZAPI!',
  joinBtn: 'Войти в Игру',
  selectZone: 'Выберите Зону',
  startGame: 'Начать Игру (Спрятать ZAPI)',
  hidingTitle: 'ZAPI прячется...',
  seekingTitle: 'Найди ZAPI на карте!',
  guessesLeft: (left) => `Осталось попыток: ${left} из 3`,
  finishedTitle: 'Раунд завершен!',
  zapiHints: 'Подсказки и Чат ZAPI',
  voiceLabel: 'Голос',
  askZapiPlaceholder: 'Напишите или скажите ZAPI на любом языке...',
  confirmGuess: 'Подтвердить Выбор',
  nextRound: 'Следующий Раунд',
  showLocation: 'Показать Место',
  categoryMenuTitle: 'Категория Тайников ZAPI',
  zapiCategoriesPresentationTitle: 'ZAPI представляет все категории игры:',
  zapiCategoriesPresentationSpeech:
    'Добро пожаловать в Babel Seeker! Я ZAPI! Вот все категории мест, где я могу спрятаться: 1. Все категории сразу! 2. Исторические и древние места: замки, храмы и памятники. 3. Промышленные гиганты и мега-инженерия: порты, плотины и заводы. 4. Развлечения и тематические парки: колеса обозрения, казино, трассы и стадионы. 5. Криминология, знаменитые тюрьмы вроде Алькатраса и штаб-квартиры детективов. 6. Бункеры, города-призраки и тайны, такие как Чернобыль и Зона 51. 7. Наука, космос и технологии: от НАСА до ЦЕРН. И 8. Экстремальная природа: вулканы, гейзеры и каньоны! Выбирай категорию и нажимай Начать Игру!',
  listenCategoriesBtn: 'Прослушать презентацию категорий',
  categories: {
    all: { label: 'Все Категории (Полный Микс)', desc: 'Исторические, Промышленные, Развлечения, Криминология, Тайны, Наука и Природа' },
    historical: { label: 'Исторические и Древние Места', desc: 'Крепости, замки, древние храмы и легендарные памятники' },
    industrial: { label: 'Промышленность и Мега-Инженерия', desc: 'Гигантские порты, нефтезаводы, гидроэлектростанции, карьеры и заводы' },
    entertainment: { label: 'Развлечения и Парки Аттракционов', desc: 'Парки развлечений, колеса обозрения, знаменитые казино, автодромы и стадионы' },
    criminology: { label: 'Криминология, Тюрьмы и Детективы', desc: 'Легендарные тюрьмы (Алькатрас), Скотленд-Ярд и исторические суды' },
    abandoned_mystery: { label: 'Бункеры, Города-Призраки и Тайны', desc: 'Заброшенные города (Припять/Чернобыль), секретные бункеры и Зона 51' },
    sci_tech: { label: 'Наука, Космос и Технологии', desc: 'Космические центры НАСА, коллайдер ЦЕРН и обсерватории' },
    nature_extreme: { label: 'Экстремальная Природа и Геология', desc: 'Вулканы, гейзеры, гигантские каньоны и водопады' },
  },
};

const UK: UITranslations = {
  ...EN,
  round: 'Раунд',
  joinTitle: 'Грай проти ZAPI',
  joinDesc: 'Ти шукач. Використовуй фото, підказки та голос ZAPI будь-якою мовою, щоб за 3 спроби знайти, де ховається ZAPI!',
  joinBtn: 'Увійти в Гру',
  selectZone: 'Оберіть Зону',
  startGame: 'Почати Гру (Сховати ZAPI)',
  hidingTitle: 'ZAPI ховається...',
  seekingTitle: 'Знайди ZAPI на карті!',
  guessesLeft: (left) => `Залишилося спроб: ${left} з 3`,
  finishedTitle: 'Раунд завершено!',
  zapiHints: 'Підказки та Чат ZAPI',
  voiceLabel: 'Голос',
  askZapiPlaceholder: 'Напишіть або скажіть ZAPI будь-якою мовою...',
  confirmGuess: 'Підтвердити Вибір',
  nextRound: 'Наступний Раунд',
  showLocation: 'Показати Місце',
  categoryMenuTitle: 'Категорія Схованок ZAPI',
  zapiCategoriesPresentationTitle: 'ZAPI представляє всі категорії гри:',
  zapiCategoriesPresentationSpeech:
    'Ласкаво просимо до Babel Seeker! Я ZAPI! Ось усі категорії місць, де я можу сховатися: 1. Усі категорії разом! 2. Історичні та стародавні місця. 3. Промислові об’єкти та мега-інженерія: порти, греблі та заводи. 4. Розваги та тематичні парки, казино й стадіони. 5. Кримінологія, легендарні в’язниці як Алькатрас та штаб-квартири детективів. 6. Бункери, міста-привиди та таємниці, як Прип’ять і Зона 51. 7. Наука, космос і технології, від НАСА до ЦЕРН. Та 8. Екстремальна природа: вулкани, гейзери й каньйони! Обирай категорію та натискай Почати Гру!',
  listenCategoriesBtn: 'Прослухати презентацію категорій',
  categories: {
    all: { label: 'Усі Категорії (Повний Мікс)', desc: 'Історичні, Промислові, Розваги, Кримінологія, Таємниці, Наука та Природа' },
    historical: { label: 'Історичні та Стародавні Місця', desc: 'Фортеці, замки, стародавні храми та легендарні пам’ятки' },
    industrial: { label: 'Промисловість та Мега-Інженерія', desc: 'Гігантські порти, нафтозаводи, ГЕС, кар’єри та фабрики' },
    entertainment: { label: 'Розваги та Тематичні Парки', desc: 'Парки атракціонів, оглядові колеса, знамениті казино, автодроми та стадіони' },
    criminology: { label: 'Кримінологія, В’язниці та Детективи', desc: 'Легендарні в’язниці (Алькатрас), Скотленд-Ярд та історичні суди' },
    abandoned_mystery: { label: 'Бункери, Міста-Привиди та Таємниці', desc: 'Покинуті міста (Прип’ять/Чорнобиль), секретні бункери та Зона 51' },
    sci_tech: { label: 'Наука, Космос і Технології', desc: 'Космічні центри НАСА, прискорювачі частинок (ЦЕРН) та обсерваторії' },
    nature_extreme: { label: 'Екстремальна Природа та Геологія', desc: 'Вулкани, гейзери, величезні каньйони та водоспади' },
  },
};

const AR: UITranslations = {
  ...EN,
  round: 'جولة',
  joinTitle: 'العب ضد ZAPI',
  joinDesc: 'أنت الباحث. استخدم الصور والتلميحات وصوت ZAPI بأي لغة للعثور على مكان اختباء ZAPI في 3 محاولات!',
  joinBtn: 'ابدأ اللعب',
  selectZone: 'اختر منطقة اللعب',
  startGame: 'ابدأ الجولة (إخفاء ZAPI)',
  hidingTitle: 'ZAPI يختبئ الآن...',
  seekingTitle: 'اعثر على ZAPI على الخريطة!',
  guessesLeft: (left) => `المتبقي ${left} من 3 محاولات`,
  finishedTitle: 'انتهت الجولة!',
  zapiHints: 'تلميحات ومحادثة ZAPI',
  voiceLabel: 'صوت',
  askZapiPlaceholder: 'اكتب أو تحدث مع ZAPI بأي لغة...',
  confirmGuess: 'تأكيد التخمين',
  nextRound: 'الجولة التالية',
  showLocation: 'إظهار الموقع',
  categoryMenuTitle: 'فئة أماكن اختباء ZAPI',
  zapiCategoriesPresentationTitle: 'يقدم لك ZAPI جميع فئات اللعب:',
  zapiCategoriesPresentationSpeech:
    'مرحباً بك في Babel Seeker! أنا ZAPI! إليك جميع الفئات التي يمكنني الاختباء فيها: 1. جميع الفئات معاً! 2. الأماكن التاريخية والقديمة مثل القلاع والمعابد. 3. المواقع الصناعية والهندسة العملاقة مثل الموانئ والسدود والمصانع. 4. أماكن الترفيه والمدن الترفيهية والملاعب. 5. علم الجريمة والسجون الشهيرة مثل ألكاتراز ومقرات المحققين. 6. المخابئ ومدن الأشباح والأسرار مثل تشيرنوبيل والمنطقة 51. 7. العلوم والفضاء والتكنولوجيا من وكالة ناسا إلى سيرن. و8. الطبيعة الخارقة مع البراكين والينابيع الحارة والأخاديد! اختر الفئة واضغط ابدأ الجولة!',
  listenCategoriesBtn: 'استمع إلى عرض الفئات',
  categories: {
    all: { label: 'جميع الفئات (مزيج كامل)', desc: 'تاريخية، صناعية، ترفيهية، علم الجريمة، أسرار، علوم وطبيعة' },
    historical: { label: 'الأماكن التاريخية والقديمة', desc: 'القلاع والحصون والمعابد القديمة والمعالم الأسطورية' },
    industrial: { label: 'المواقع الصناعية والهندسة العملاقة', desc: 'الموانئ العملاقة والمصافي والسدود الكهرومائية والمناجم والمصانع' },
    entertainment: { label: 'الترفيه والمدن الترفيهية', desc: 'مدن الملاهي وعجلات المراقبة والكازينوهات الشهيرة وحلبات السباق والملاعب' },
    criminology: { label: 'علم الجريمة والسجون والمحققون', desc: 'السجون الشهيرة (ألكاتراز) ومقرات الشرطة (سكوتلاند يارد) والمحاكم' },
    abandoned_mystery: { label: 'المخابئ ومدن الأشباح والأسرار', desc: 'المدن المهجورة (تشيرنوبيل) والمخابئ السرية والمنطقة 51' },
    sci_tech: { label: 'العلوم والفضاء والتكنولوجيا', desc: 'مراكز ناسا الفضائية ومسرعات الجسيمات (سيرن) والمراصد الفلكية' },
    nature_extreme: { label: 'الطبيعة الخارقة والعجائب الجيولوجية', desc: 'البراكين والينابيع الحارة والأخاديد العملاقة والشلالات' },
  },
};

const HE: UITranslations = {
  ...EN,
  round: 'סיבוב',
  joinTitle: 'שחק נגד ZAPI',
  joinDesc: 'אתה המחפש. השתמש בתמונות, ברמזים ובקול של ZAPI בכל שפה כדי למצוא איפה ZAPI מסתתר תוך 3 ניסיונות!',
  joinBtn: 'היכנס למשחק',
  selectZone: 'בחר אזור משחק',
  startGame: 'התחל משחק (הסתר את ZAPI)',
  hidingTitle: 'ZAPI מסתתר...',
  seekingTitle: 'מצא את ZAPI על המפה!',
  guessesLeft: (left) => `נותרו ${left} מתוך 3 ניסיונות`,
  finishedTitle: 'הסיבוב הסתיים!',
  zapiHints: 'רמזים וצ׳אט עם ZAPI',
  voiceLabel: 'קול',
  askZapiPlaceholder: 'כתוב או דבר אל ZAPI בכל שפה...',
  confirmGuess: 'אשר ניחוש',
  nextRound: 'הסיבוב הבא',
  showLocation: 'הצג מיקום',
  categoryMenuTitle: 'קטגוריית מקומות המסתור של ZAPI',
  zapiCategoriesPresentationTitle: 'ZAPI מציג את כל קטגוריות המשחק:',
  zapiCategoriesPresentationSpeech:
    'ברוכים הבאים ל-Babel Seeker! אני ZAPI! הנה כל הקטגוריות שבהן אני יכול להסתתר: 1. כל הקטגוריות יחד! 2. אתרים היסטוריים ועתיקים. 3. אתרי תעשייה והנדסת ענק כמו נמלים וסכרים. 4. בידור ופארקי שעשועים, גלגלי ענק ואצטדיונים. 5. קרימינולוגיה, בתי סוהר מפורסמים כמו אלקטרז ומפקדות בילוש. 6. בונקרים, ערי רפאים ותעלומות כמו צ׳רנוביל ואזור 51. 7. מדע, חלל וטכנולוגיה מנאס״א ועד CERN. ו-8. טבע קיצוני עם הרי געש, גייזרים וקניונים! בחר קטגוריה ולחץ התחל משחק!',
  listenCategoriesBtn: 'האזן להצגת הקטגוריות',
  categories: {
    all: { label: 'כל הקטגוריות (שילוב מלא)', desc: 'היסטוריה, תעשייה, בידור, קרימינולוגיה, תעלומות, מדע וטבע' },
    historical: { label: 'אתרים היסטוריים ועתיקים', desc: 'מבצרים, טירות, מקדשים עתיקים ומונומנטים אגדיים' },
    industrial: { label: 'תעשייה והנדסת ענק', desc: 'נמלי מכולות עצומים, בתי זיקוק, סכרים, מכרות ומפעלים' },
    entertainment: { label: 'בידור ופארקי שעשועים', desc: 'פארקי שעשועים, גלגלי ענק, בתי קזינו מפורסמים, מסלולי מרוצים ואצטדיונים' },
    criminology: { label: 'קרימינולוגיה, בתי סוהר ובלשים', desc: 'בתי כלא אגדיים (אלקטרז), סקוטלנד יארד ובתי משפט היסטוריים' },
    abandoned_mystery: { label: 'בונקרים, ערי רפאים ותעלומות', desc: 'ערים נטושות (צ׳רנוביל), בונקרים סודיים ואזור 51' },
    sci_tech: { label: 'מדע, חלל וטכנולוגיה', desc: 'מרכזי חלל של נאס״א, מאיץ החלקיקים CERN ומצפי כוכבים' },
    nature_extreme: { label: 'טבע קיצוני ופלאים גיאולוגיים', desc: 'הרי געש, גייזרים, קניוני ענק ומפלים מרהיבים' },
  },
};

const HI: UITranslations = {
  ...EN,
  round: 'राउंड',
  joinTitle: 'ZAPI के खिलाफ खेलें',
  joinDesc: 'आप खोजकर्ता हैं। 3 प्रयासों में ZAPI कहाँ छिपा है यह खोजने के लिए किसी भी भाषा में ZAPI की आवाज़ और संकेतों का उपयोग करें!',
  joinBtn: 'खेल में शामिल हों',
  selectZone: 'खेल क्षेत्र चुनें',
  startGame: 'खेल शुरू करें (ZAPI को छिपाएं)',
  hidingTitle: 'ZAPI छिप रहा है...',
  seekingTitle: 'नक्शे पर ZAPI को खोजें!',
  guessesLeft: (left) => `3 में से ${left} प्रयास शेष`,
  finishedTitle: 'राउंड समाप्त!',
  zapiHints: 'ZAPI संकेत और चैट',
  voiceLabel: 'आवाज़',
  askZapiPlaceholder: 'किसी भी भाषा में ZAPI से लिखें या बोलें...',
  confirmGuess: 'अनुमान की पुष्टि करें',
  nextRound: 'अगला राउंड',
  showLocation: 'स्थान दिखाएं',
  categoryMenuTitle: 'ZAPI के छिपने की श्रेणी',
  zapiCategoriesPresentationTitle: 'ZAPI सभी खेल श्रेणियों का परिचय देता है:',
  zapiCategoriesPresentationSpeech:
    'Babel Seeker में आपका स्वागत है! मैं ZAPI हूँ! यहाँ वे सभी श्रेणियाँ हैं जहाँ मैं छिप सकता हूँ: 1. सभी श्रेणियाँ एक साथ! 2. ऐतिहासिक और प्राचीन स्थान जैसे किले और मंदिर। 3. औद्योगिक और मेगा-इंजीनियरिंग स्थान जैसे विशाल बंदरगाह, बाँध और कारखाने। 4. मनोरंजन और थीम पार्क, स्टेडियम और कैसीनो। 5. अपराध विज्ञान (क्रिमिनोलॉजी), अल्काट्राज़ जैसी प्रसिद्ध जेलें और जासूसी मुख्यालय। 6. बंकर, भूतिया शहर और रहस्य जैसे चेरनोबिल या एरिया 51। 7. विज्ञान, अंतरिक्ष और प्रौद्योगिकी, नासा से सर्न तक। और 8. अद्भुत प्रकृति: ज्वालामुखी, गीज़र और विशाल घाटियाँ! अपनी श्रेणी चुनें और खेल शुरू करें!',
  listenCategoriesBtn: 'श्रेणियों का परिचय सुनें',
  categories: {
    all: { label: 'सभी श्रेणियाँ (संपूर्ण मिश्रण)', desc: 'ऐतिहासिक, औद्योगिक, मनोरंजन, अपराध विज्ञान, रहस्य, विज्ञान और प्रकृति' },
    historical: { label: 'ऐतिहासिक और प्राचीन स्थान', desc: 'किले, महल, प्राचीन मंदिर और प्रसिद्ध स्मारक' },
    industrial: { label: 'औद्योगिक और मेगा-इंजीनियरिंग', desc: 'विशाल बंदरगाह, रिफाइनरी, जलविद्युत बाँध, खदानें और कारखाने' },
    entertainment: { label: 'मनोरंजन और थीम पार्क', desc: 'एम्यूज़मेंट पार्क, विशाल झूले, प्रसिद्ध कैसीनो, रेस ट्रैक और स्टेडियम' },
    criminology: { label: 'अपराध विज्ञान, जेलें और जासूस', desc: 'प्रसिद्ध जेलें (अल्काट्राज़), स्कॉटलैंड यार्ड और ऐतिहासिक न्यायालय' },
    abandoned_mystery: { label: 'बंकर, भूतिया शहर और रहस्य', desc: 'वीरान शहर (चेरनोबिल), गुप्त बंकर और एरिया 51' },
    sci_tech: { label: 'विज्ञान, अंतरिक्ष और प्रौद्योगिकी', desc: 'नासा अंतरिक्ष केंद्र, सर्न (CERN) और खगोलीय वेधशालाएँ' },
    nature_extreme: { label: 'अद्भुत प्रकृति और भूवैज्ञानिक आश्चर्य', desc: 'ज्वालामुखी, गीज़र, विशाल कैन्यन और झरने' },
  },
};

const ZH: UITranslations = {
  ...EN,
  round: '回合',
  joinTitle: '与 ZAPI 对战',
  joinDesc: '你是寻找者。使用街景图片、方向提示以及任何语言的 ZAPI 语音，在 3 次机会内找到 ZAPI 藏在哪里！',
  joinBtn: '进入游戏',
  selectZone: '选择游戏区域',
  startGame: '开始游戏 (让 ZAPI 藏起来)',
  hidingTitle: 'ZAPI 正在藏身...',
  seekingTitle: '在地图上找到 ZAPI！',
  guessesLeft: (left) => `剩余 ${left} / 3 次机会`,
  finishedTitle: '本回合结束！',
  zapiHints: 'ZAPI 提示与对话',
  voiceLabel: '语音',
  askZapiPlaceholder: '用任何语言向 ZAPI 打字或语音提问...',
  confirmGuess: '确认猜测位置',
  nextRound: '下一回合',
  showLocation: '显示位置',
  categoryMenuTitle: 'ZAPI 藏身地点类别',
  zapiCategoriesPresentationTitle: 'ZAPI 为你介绍所有游戏类别：',
  zapiCategoriesPresentationSpeech:
    '欢迎来到 Babel Seeker！我是 ZAPI！以下是我可以藏身的所有地点类别：1. 全部类别混合挑战！2. 历史与古迹，包括城堡、古庙和著名纪念碑。3. 工业与超级工程，如巨型集装箱港口、大坝、矿山和工厂。4. 娱乐与主题公园，包括摩天轮、著名赌场、赛道和体育场。5. 犯罪学、著名监狱（如恶魔岛）与侦探总部（如苏格兰场）。6. 地堡、鬼城与神秘禁区，如切尔诺贝利和51区。7. 科学、航天与科技，从美国宇航局发射场到欧洲核子研究中心。以及 8. 极限自然奇观，如火山、间歇泉和大峡谷！请选择类别并点击开始游戏！',
  listenCategoriesBtn: '收听类别介绍',
  categories: {
    all: { label: '全部类别（完整混合）', desc: '历史、工业、娱乐、犯罪学、神秘禁区、科技与极限自然' },
    historical: { label: '历史与古代遗迹', desc: '堡垒、城堡、古老神庙和传奇纪念碑' },
    industrial: { label: '工业与超级工程', desc: '巨型集装箱港口、炼油厂、水电站大坝、矿山和钢铁厂' },
    entertainment: { label: '娱乐与主题公园', desc: '游乐园、巨型摩天轮、著名赌场、F1赛道和体育场' },
    criminology: { label: '犯罪学、监狱与侦探', desc: '传奇监狱（恶魔岛）、警察总部（苏格兰场）与历史法院' },
    abandoned_mystery: { label: '地堡、鬼城与神秘地点', desc: '废弃城市（切尔诺贝利/普里皮亚季）、秘密地堡与51区' },
    sci_tech: { label: '科学、航天与科技', desc: 'NASA航天中心、粒子加速器（CERN）与天文台' },
    nature_extreme: { label: '极限自然与地质奇观', desc: '火山、间歇泉、大峡谷与壮观瀑布' },
  },
};

const JA: UITranslations = {
  ...EN,
  round: 'ラウンド',
  joinTitle: 'ZAPI と対戦する',
  joinDesc: 'あなたは探し手です。風景写真やヒント、あらゆる言語に対応する ZAPI の音声を使って、3回以内に ZAPI の隠れ場所を見つけましょう！',
  joinBtn: 'ゲームに参加',
  selectZone: 'エリアを選択',
  startGame: 'ゲーム開始 (ZAPI が隠れる)',
  hidingTitle: 'ZAPI が隠れています...',
  seekingTitle: '地図上で ZAPI を見つけよう！',
  guessesLeft: (left) => `残り ${left} / 3 回`,
  finishedTitle: 'ラウンド終了！',
  zapiHints: 'ZAPI ヒント＆チャット',
  voiceLabel: '音声',
  askZapiPlaceholder: '好きな言語で ZAPI に書く・話す...',
  confirmGuess: 'この場所にする',
  nextRound: '次のラウンド',
  showLocation: '正解を表示',
  categoryMenuTitle: 'ZAPI の隠れ場所カテゴリー',
  zapiCategoriesPresentationTitle: 'ZAPI がすべてのゲームカテゴリーを紹介します：',
  zapiCategoriesPresentationSpeech:
    'Babel Seeker へようこそ！私は ZAPI です！私が隠れることができるすべてのカテゴリーを紹介します：1. 全カテゴリーミックス！2. 歴史的建造物と古代遺跡。3. 巨大港やダム、工場などの産業・メガエンジニアリング施設。4. 遊園地、観覧車、カジノ、スタジアムなどのエンターテインメント施設。5. 犯罪学、アルカトラズ島などの有名な刑務所や探偵本部。6. バンカー、ゴーストタウン、チェルノブイリやエリア51などのミステリースポット。7. NASA や CERN などの科学・宇宙・テクノロジー施設。そして 8. 火山、間欠泉、大渓谷などの大自然！カテゴリーを選んでゲーム開始を押してください！',
  listenCategoriesBtn: 'カテゴリー紹介を聞く',
  categories: {
    all: { label: 'すべてのカテゴリー（完全ミックス）', desc: '歴史、産業、エンタメ、犯罪学、ミステリー、科学＆大自然' },
    historical: { label: '歴史的建造物＆古代遺跡', desc: '要塞、城、古代寺院、伝説的なモニュメント' },
    industrial: { label: '産業＆メガエンジニアリング', desc: '巨大コンテナ港、製油所、水力発電ダム、鉱山、製鉄所' },
    entertainment: { label: 'エンターテインメント＆テーマパーク', desc: '遊園地、大観覧車、有名カジノ、サーキット、スタジアム' },
    criminology: { label: '犯罪学・刑務所＆探偵', desc: '伝説の刑務所（アルカトラズ）、スコットランドヤード、歴史的裁判所' },
    abandoned_mystery: { label: '地下壕・ゴーストタウン＆ミステリー', desc: '廃墟都市（プリピャチ/チェルノブイリ）、秘密バンカー、エリア51' },
    sci_tech: { label: '科学・宇宙＆テクノロジー', desc: 'NASA宇宙センター、粒子加速器（CERN）、天文台' },
    nature_extreme: { label: '極限の自然＆地質学的驚異', desc: '火山、間欠泉、大渓谷、壮大な滝' },
  },
};

const KO: UITranslations = {
  ...EN,
  round: '라운드',
  joinTitle: 'ZAPI와 대결하기',
  joinDesc: '당신은 술래입니다. 위치 사진과 힌트, 모든 언어로 말하는 ZAPI의 음성을 활용해 3번의 기회 안에 ZAPI가 숨은 곳을 찾아보세요!',
  joinBtn: '게임 시작',
  selectZone: '게임 구역 선택',
  startGame: '라운드 시작 (ZAPI 숨기기)',
  hidingTitle: 'ZAPI가 숨는 중...',
  seekingTitle: '지도에서 ZAPI를 찾으세요!',
  guessesLeft: (left) => `남은 기회 ${left} / 3`,
  finishedTitle: '라운드 종료!',
  zapiHints: 'ZAPI 힌트 & 채팅',
  voiceLabel: '음성',
  askZapiPlaceholder: '모든 언어로 ZAPI에게 쓰거나 말해보세요...',
  confirmGuess: '위치 확정',
  nextRound: '다음 라운드',
  showLocation: '정답 위치 보기',
  categoryMenuTitle: 'ZAPI 은신처 카테고리',
  zapiCategoriesPresentationTitle: 'ZAPI가 모든 게임 카테고리를 소개합니다:',
  zapiCategoriesPresentationSpeech:
    'Babel Seeker에 오신 것을 환영합니다! 저는 ZAPI입니다! 제가 숨을 수 있는 모든 카테고리를 소개합니다: 1. 모든 카테고리 통합! 2. 역사 및 고대 유적지. 3. 초대형 항구, 댐, 제철소 같은 산업 및 메가 엔지니어링 시설. 4. 테마파크, 대관람차, 카지노, 경기장 같은 엔터테인먼트 명소. 5. 범죄학, 알카트라즈 같은 유명 교도소 및 탐정 본부. 6. 벙커, 유령 도시 및 체르노빌이나 51구역 같은 미스터리 장소. 7. NASA부터 CERN까지 과학, 우주 및 기술 연구소. 그리고 8. 화산, 간헐천, 대협곡 같은 극한의 자연! 원하는 카테고리를 선택하고 라운드 시작을 누르세요!',
  listenCategoriesBtn: '카테고리 소개 듣기',
  categories: {
    all: { label: '모든 카테고리 (전체 믹스)', desc: '역사, 산업, 엔터테인먼트, 범죄학, 미스터리, 과학 및 자연' },
    historical: { label: '역사 및 고대 유적지', desc: '요새, 성, 고대 사원 및 전설적인 기념물' },
    industrial: { label: '산업 및 메가 엔지니어링', desc: '초대형 컨테이너 항만, 정유소, 수력 발전 댐, 광산 및 공장' },
    entertainment: { label: '엔터테인먼트 및 테마파크', desc: '놀이공원, 대관람차, 유명 카지노, 레이싱 서킷 및 경기장' },
    criminology: { label: '범죄학, 교도소 및 탐정', desc: '전설적인 교도소(알카트라즈), 스코틀랜드 야드 및 역사적 법원' },
    abandoned_mystery: { label: '벙커, 유령 도시 및 미스터리', desc: '버려진 도시(체르노빌), 비밀 벙커 및 51구역' },
    sci_tech: { label: '과학, 우주 및 기술', desc: 'NASA 우주 센터, 입자 가속기(CERN) 및 천문대' },
    nature_extreme: { label: '극한의 자연 및 지질학적 경이', desc: '화산, 간헐천, 거대 협곡 및 폭포' },
  },
};

const SV: UITranslations = {
  ...EN,
  round: 'Runda',
  joinTitle: 'Spela mot ZAPI',
  joinBtn: 'Gå med i spelet',
  startGame: 'Starta Spel (Göm ZAPI)',
  seekingTitle: 'Hitta ZAPI på kartan!',
  zapiHints: 'ZAPI Ledtrådar & Chatt',
  voiceLabel: 'Röst',
  confirmGuess: 'Bekräfta Gissning',
  nextRound: 'Nästa Runda',
  categoryMenuTitle: 'Kategori för ZAPIs Gömställe',
  zapiCategoriesPresentationTitle: 'ZAPI presenterar alla spelkategorier:',
  zapiCategoriesPresentationSpeech:
    'Välkommen till Babel Seeker! Jag är ZAPI! Här är alla kategorier där jag kan gömma mig: 1. Alla kategorier tillsammans! 2. Historiska och antika platser. 3. Industriella platser och megateknik som hamnar och dammar. 4. Nöjesparker, pariserhjul, kasinon och arenor. 5. Kriminologi, berömda fängelser som Alcatraz och detektivhögkvarter. 6. Bunkrar, spökstäder och mysterier som Tjernobyl och Area 51. 7. Vetenskap, rymd och teknik från NASA till CERN. Och 8. Extrem natur med vulkaner, gejsrar och kanjoner! Välj kategori och tryck på Starta Spel!',
  listenCategoriesBtn: 'Lyssna på kategoripresentationen',
  categories: {
    all: { label: 'Alla Kategorier (Komplett Mix)', desc: 'Historiska, Industriella, Nöje, Kriminologi, Mysterier, Vetenskap & Natur' },
    historical: { label: 'Historiska & Antika Platser', desc: 'Fästningar, slott, antika tempel och legendariska monument' },
    industrial: { label: 'Industri & Megateknik', desc: 'Enorma containerhamnar, raffinaderier, kraftverksdammar, gruvor och fabriker' },
    entertainment: { label: 'Underhållning & Nöjesparker', desc: 'Temaparker, pariserhjul, berömda kasinon, racerbanor och arenor' },
    criminology: { label: 'Kriminologi, Fängelser & Detektiver', desc: 'Legendariska fängelser (Alcatraz), Scotland Yard och domstolar' },
    abandoned_mystery: { label: 'Bunkrar, Spökstäder & Mysterier', desc: 'Övergivna städer (Tjernobyl), hemliga bunkrar och Area 51' },
    sci_tech: { label: 'Vetenskap, Rymd & Teknik', desc: 'NASA rymdcenter, partikelacceleratorer (CERN) och observatorier' },
    nature_extreme: { label: 'Extrem Natur & Geologiska Underverk', desc: 'Vulkaner, gejsrar, enorma kanjoner och vattenfall' },
  },
};

const CS: UITranslations = {
  ...EN,
  round: 'Kolo',
  joinTitle: 'Hraj proti ZAPI',
  joinBtn: 'Vstoupit do Hry',
  startGame: 'Spustit Hru (Schovat ZAPI)',
  seekingTitle: 'Najdi ZAPI na mapě!',
  zapiHints: 'Nápovědy a Chat ZAPI',
  voiceLabel: 'Hlas',
  confirmGuess: 'Potvrdit Tip',
  nextRound: 'Další Kolo',
  categoryMenuTitle: 'Kategorie Úkrytů ZAPI',
  zapiCategoriesPresentationTitle: 'ZAPI ti představuje všechny herní kategorie:',
  zapiCategoriesPresentationSpeech:
    'Vítej v Babel Seeker! Já jsem ZAPI! Zde jsou všechny kategorie míst, kde se mohu schovat: 1. Všechny kategorie dohromady! 2. Historická a starověká místa jako hrady a chrámy. 3. Průmyslové areály a mega-inženýrství jako obří přístavy, přehrady a továrny. 4. Zábava a tematické parky, ruská kola, kasina a stadiony. 5. Kriminologie, slavné věznice jako Alcatraz a ústředí detektivů. 6. Bunkry, města duchů a záhady jako Černobyl nebo Oblast 51. 7. Věda, vesmír a technologie od NASA po CERN. A 8. Extrémní příroda se sopkami, gejzíry a kaňony! Vyber si kategorii a stiskni Spustit Hru!',
  listenCategoriesBtn: 'Poslechnout představení kategorií',
  categories: {
    all: { label: 'Všechny Kategorie (Kompletní Mix)', desc: 'Historické, Průmyslové, Zábava, Kriminologie, Záhady, Věda a Příroda' },
    historical: { label: 'Historická a Starověká Místa', desc: 'Pevnosti, hrady, starověké chrámy a legendární památky' },
    industrial: { label: 'Průmysl a Mega-Inženýrství', desc: 'Obří kontejnerové přístavy, rafinérie, přehrady, doly a ocelárny' },
    entertainment: { label: 'Zábava a Tematické Parky', desc: 'Zábavní parky, obří ruská kola, slavná kasina, závodní okruhy a stadiony' },
    criminology: { label: 'Kriminologie, Věznice a Detektivové', desc: 'Legendární věznice (Alcatraz), Scotland Yard a historické soudy' },
    abandoned_mystery: { label: 'Bunkry, Města Duchů a Záhady', desc: 'Opuštěná města (Pripjať/Černobyl), tajné bunkry a Oblast 51' },
    sci_tech: { label: 'Věda, Vesmír a Technologie', desc: 'Vesmírná centra NASA, urychlovač částic CERN a hvězdárny' },
    nature_extreme: { label: 'Extrémní Příroda a Geologické Divy', desc: 'Sopky, gejzíry, obří kaňony a vodopády' },
  },
};

const BG: UITranslations = {
  ...EN,
  round: 'Рунд',
  joinTitle: 'Играй срещу ZAPI',
  joinBtn: 'Влез в Играта',
  startGame: 'Старт на Играта (Скрий ZAPI)',
  seekingTitle: 'Намери ZAPI на картата!',
  zapiHints: 'Жокери и Чат със ZAPI',
  voiceLabel: 'Глас',
  confirmGuess: 'Потвърди Опита',
  nextRound: 'Следващ Рунд',
  categoryMenuTitle: 'Категория Скривалища на ZAPI',
  zapiCategoriesPresentationTitle: 'ZAPI представя всички категории в играта:',
  zapiCategoriesPresentationSpeech:
    'Добре дошли в Babel Seeker! Аз съм ZAPI! Ето всички категории места, където мога да се скрия: 1. Всички категории заедно! 2. Исторически и древни места като замъци и храмове. 3. Индустриални зони и мега-инженерство като огромни пристанища, язовири и заводи. 4. Забавления и увеселителни паркове, виенски колела, казина и стадиони. 5. Криминология, известни затвори като Алкатраз и детективски централи. 6. Бункери, градове-призраци и мистерии като Чернобил и Зона 51. 7. Наука, космос и технологии от НАСА до ЦЕРН. И 8. Екстремна природа с вулкани, гейзери и каньони! Избери категория и натисни Старт на Играта!',
  listenCategoriesBtn: 'Чуй представянето на категориите',
  categories: {
    all: { label: 'Всички Категории (Пълен Микс)', desc: 'Исторически, Индустриални, Забавления, Криминология, Мистерии, Наука и Природа' },
    historical: { label: 'Исторически и Древни Места', desc: 'Крепости, замъци, древни храмове и легендарни паметници' },
    industrial: { label: 'Индустрия и Мега-Инженерство', desc: 'Гигантски пристанища, рафинерии, язовири, мини и заводи' },
    entertainment: { label: 'Забавления и Тематични Паркове', desc: 'Увеселителни паркове, виенски колела, известни казина, писти и стадиони' },
    criminology: { label: 'Криминология, Затвори и Детективи', desc: 'Легендарни затвори (Алкатраз), Скотланд Ярд и исторически съдилища' },
    abandoned_mystery: { label: 'Бункери, Градове-Призраци и Мистерии', desc: 'Изоставени градове (Чернобил), тайни бункери и Зона 51' },
    sci_tech: { label: 'Наука, Космос и Технологии', desc: 'Космически центрове на НАСА, колайдерът ЦЕРН и обсерватории' },
    nature_extreme: { label: 'Екстремна Природа и Геоложки Чудеса', desc: 'Вулкани, гейзери, огромни каньони и водопади' },
  },
};

const SR: UITranslations = {
  ...EN,
  round: 'Runda',
  joinTitle: 'Igraj protiv ZAPI-ja',
  joinBtn: 'Uđi u Igru',
  startGame: 'Pokreni Igru (Sakrij ZAPI-ja)',
  seekingTitle: 'Pronađi ZAPI-ja na mapi!',
  zapiHints: 'ZAPI Tragovi & Ćaskanje',
  voiceLabel: 'Glas',
  confirmGuess: 'Potvrdi Pokušaj',
  nextRound: 'Sledeća Runda',
  categoryMenuTitle: 'Kategorija ZAPI-jevih Skrovišta',
  zapiCategoriesPresentationTitle: 'ZAPI predstavlja sve kategorije igre:',
  zapiCategoriesPresentationSpeech:
    'Dobrodošli u Babel Seeker! Ja sam ZAPI! Evo svih kategorija mesta gde mogu da se sakrijem: 1. Sve kategorije zajedno! 2. Istorijska i drevna mesta poput tvrđava, dvoraca i hramova. 3. Industrijska mesta i mega-inženjering kao što su ogromne luke, brane i fabrike. 4. Zabava i tematski parkovi, panoramski točkovi, kazina i stadioni. 5. Kriminologija, čuveni zatvori poput Alkatraza i sedišta detektiva. 6. Bunkeri, gradovi duhova i misterije kao Černobilj ili Oblast 51. 7. Nauka, svemir i tehnologija od NASA-e do CERN-a. I 8. Ekstremna priroda sa vulkanima, gejzirima i kanjonima! Izaberi kategoriju i pritisni Pokreni Igru!',
  listenCategoriesBtn: 'Poslušaj predstavljanje kategorija',
  categories: {
    all: { label: 'Sve Kategorije (Kompletan Miks)', desc: 'Istorijska, Industrijska, Zabava, Kriminologija, Misterije, Nauka i Priroda' },
    historical: { label: 'Istorijska i Drevna Mesta', desc: 'Tvrđave, zamkovi, drevni hramovi i legendarni spomenici' },
    industrial: { label: 'Industrija i Mega-Inženjering', desc: 'Ogromne kontejnerske luke, rafinerije, brane, rudnici i čeličane' },
    entertainment: { label: 'Zabava i Tematski Parkovi', desc: 'Zabavni parkovi, panoramski točkovi, čuvena kazina, trkačke staze i stadioni' },
    criminology: { label: 'Kriminologija, Zatvori i Detektivi', desc: 'Legendarni zatvori (Alkatraz), Skotland Jard i istorijski sudovi' },
    abandoned_mystery: { label: 'Bunkeri, Gradovi Duhova i Misterije', desc: 'Napušteni gradovi (Pripjat/Černobilj), tajni bunkeri i Oblast 51' },
    sci_tech: { label: 'Nauka, Svemir i Tehnologija', desc: 'NASA svemirski centri, akcelerator čestica CERN i opservatorije' },
    nature_extreme: { label: 'Ekstremna Priroda i Geološka Čuda', desc: 'Vulkani, gejziri, ogromni kanjoni i vodopadi' },
  },
};

const TRANSLATIONS_MAP: Record<string, UITranslations> = {
  ro: RO,
  en: EN,
  es: ES,
  fr: FR,
  de: DE,
  it: IT,
  pt: PT,
  hu: HU,
  pl: PL,
  nl: NL,
  tr: TR,
  el: EL,
  ru: RU,
  uk: UK,
  ar: AR,
  he: HE,
  hi: HI,
  zh: ZH,
  ja: JA,
  ko: KO,
  sv: SV,
  cs: CS,
  bg: BG,
  sr: SR,
};

export function getSourceTranslations(langCode: string): UITranslations {
  return TRANSLATIONS_MAP[langCode] || EN;
}

const localized = new Map<string, UITranslations>();
export function getTranslations(langCode: string): UITranslations {
  if (!localized.has(langCode)) localized.set(langCode, translateTree(EN, langCode));
  return localized.get(langCode)!;
}

export function getLanguageByCode(langCode: string): LanguageOption {
  return (
    SUPPORTED_LANGUAGES.find((l) => l.code === langCode) ||
    SUPPORTED_LANGUAGES[0]
  );
}
