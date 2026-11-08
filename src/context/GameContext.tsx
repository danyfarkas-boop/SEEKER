/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { validatePracticeRound, pinRequestId } from '../services/roundService';
import {
  useEffect,
  useState,
  useRef,
  createContext,
  useContext,
  ReactNode,
  useCallback,
} from 'react';
import { getPlaybackStatus } from '../services/audioPlayback';
import { shouldHoldSpeechPresentation, SPEECH_LOAD_TIMEOUT_MS, SPEECH_PRESENTATION_TIMEOUT_MS } from '../services/speechTiming';
import { locationProgressId } from '../data/locationProgress';
// Import through the SAME public entry as automatic JSX. In development Vite
// prebundles this entry; importing its context from source would create a second
// context instance and make the renderer use the default Romanian language.
import { TextLocaleContext } from '@/locales/jsx-runtime';
import { loadLocale } from '../locales/text';
import { BETA_FULL_ACCESS } from '../config/beta';
import { GameState, Reaction, Player, RoomMode, RoomSummary } from '../types';
import {
  geminiHide,
  geminiProvideHint,
  geminiChatWithZapi,
  translateGeminiHints,
  speakGeminiText,
  playPrebundledIntroAudio,
  playMilestone10Audio,
  unlockSharedAudio,
  prefetchGeminiSpeech,
  stopGeminiSpeech,
  getSharedAudioElement,
  isCurrentAudioActivelyPlaying,
  hasCurrentAudioEnded,
} from '../services/geminiService';
import {
  SUPPORTED_LANGUAGES,
  LanguageOption,
  UITranslations,
  getTranslations,
  getLanguageByCode,
  getLanguageDownloadMessages,
} from '../i18n';
import {
  PlayerMasteryState,
  createInitialMasteryState,
  evaluateRoundMasteryTransition,
  getMasteryLevelSpec,
} from '../data/zapiProfessorCatalog';

export interface GeminiMessage {
  id: string;
  text: string;
  type: 'hint' | 'reasoning' | 'chat';
  sender?: 'zapi' | 'player';
}

export interface ZapiSpotlightState {
  active: boolean;
  phase: 'start' | 'guess1' | 'guess2' | 'final';
  countdown: number;
  message: string;
  distanceKm?: number;
  pointsEarned?: number;
  winningPinNumber?: number;
  cityCountry?: string;
  landmarkInfo?: string;
}

export interface BabelTravelUser {
  email: string;
  name: string;
  tier?: 'babel_member' | 'pro_5gbp';
  voucherCode?: string;
  discountPercent?: number;
  isNewAccount?: boolean;
  ssoMessage?: string;
  totalPoints: number;
  roundsPlayed: number;
  bestDistanceKm: number | null;
}

export interface PinBreakdownItem {
  pinNumber: number;
  distanceKm: number;
  points: number;
  isWinner: boolean;
}

export interface DiscoveredDestinationItem {
  id: string;
  roundNumber: number;
  cityCountry: string;
  landmarkInfo: string;
  lat: number;
  lng: number;
  distanceKm: number | null;
  pointsEarned: number;
  categoryId: string;
  timestamp: number;
}

export function buildBabelTravelSearchUrl(
  query: string,
  extraParams?: Record<string, string>
): string {
  const cleanQuery = (query || 'BABEL.TRAVEL').replace(/^★\s*/, '').trim();
  const url = new URL('https://babel.travel/');
  if (cleanQuery && cleanQuery !== 'BABEL.TRAVEL') {
    url.searchParams.set('s', cleanQuery);
    url.searchParams.set('destination', cleanQuery);
  }
  url.searchParams.set('utm_source', 'babel_seeker');
  if (extraParams) {
    Object.entries(extraParams).forEach(([k, v]) => {
      if (v) url.searchParams.set(k, v);
    });
  }
  return url.toString();
}

export type MobileTab = 'map' | 'streetview' | 'controls';

interface GameContextType {
  gameState: GameState | null;
  isConnected: boolean;
  playerId: string | null;
  joinGame: (name: string) => Promise<boolean>;
  startGame: () => void;
  setZone: (zoneId: string) => void;
  setCategory: (categoryId: string) => void;
  speakCategoriesPresentation: () => void;
  sendReaction: (emoji: string) => void;
  makeGuess: (location: { lat: number; lng: number }) => void;
  selectedLocation: { lat: number; lng: number } | null;
  setSelectedLocation: (loc: { lat: number; lng: number } | null) => void;
  mapCenter: { lat: number; lng: number };
  setMapCenter: (loc: { lat: number; lng: number }) => void;
  placePinAtMapCenter: () => void;
  confirmSelectedLocation: () => void;
  endRoundEarly: () => void;
  resetGame: () => void;
  skipSelfIntroInWaiting: boolean;
  isTenRoundMilestoneOpen: boolean;
  continueAfterTenRounds: () => void;
  changeCategoryFromGame: () => void;
  lastGuessResult: { distance: number; location: { lat: number; lng: number }; bearing: number } | null;
  reactions: Reaction[];
  geminiMessages: GeminiMessage[];
  mobileTab: MobileTab;
  setMobileTab: (tab: MobileTab) => void;
  mobileControlsPosition: 'bottom' | 'middle';
  setMobileControlsPosition: (pos: 'bottom' | 'middle') => void;
  mobileJoystickSide: 'right' | 'left';
  setMobileJoystickSide: (side: 'right' | 'left') => void;
  isAdmin: boolean;
  isBabelMember: boolean;
  isProSubscriber: boolean;
  isUnlocked: boolean;
  isCategoryAllowed: (categoryId: string) => boolean;
  isZoneAllowed: (zoneId: string) => boolean;
  upgradeToProSubscription: () => Promise<{ ok: boolean; message?: string }>;
  maxGuessesPerRound: number;
  swapMapPosition: boolean;
  setSwapMapPosition: (swap: boolean) => void;
  loginAsAdmin: (
    name: string,
    code: string
  ) => Promise<{
    ok: boolean;
    role?: 'admin' | 'member';
    isAdmin?: boolean;
    isNewAccount?: boolean;
    tier?: 'babel_member' | 'pro_5gbp' | 'admin';
    ssoMessage?: string;
    error?: string;
    adminEmail?: string;
    adminPhone?: string;
  }>;
  logoutAdmin: () => void;
  isVoiceEnabled: boolean;
  toggleVoice: () => void;
  speakHint: (text: string) => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  languageCode: string;
  currentLanguage: LanguageOption;
  t: UITranslations;
  setLanguage: (code: string) => Promise<void>;
  askZapi: (userMessage: string) => Promise<void>;
  isZapiReplying: boolean;
  zapiSpotlight: ZapiSpotlightState | null;
  dismissSpotlight: () => void;
  babelUser: BabelTravelUser | null;
  loginBabelTravel: (email: string, name: string) => void;
  logoutBabelTravel: () => void;
  isBabelModalOpen: boolean;
  setIsBabelModalOpen: (open: boolean) => void;
  babelModalTab: 'settings' | 'rooms' | 'share';
  setBabelModalTab: (tab: 'settings' | 'rooms' | 'share') => void;
  openMenuTab: (tab: 'settings' | 'rooms' | 'share') => void;
  lastRoundPoints: number | null;
  lastWinningPinNumber: number | null;
  totalPoints: number;
  roundsPlayed: number;
  bestEverDistanceKm: number | null;
  hiderCityCountry: string;
  hiderLandmarkInfo: string;
  roundHistory: DiscoveredDestinationItem[];
  isTravelListModalOpen: boolean;
  setIsTravelListModalOpen: (open: boolean) => void;
  clearRoundHistory: () => void;
  // Multiplayer Rooms, Teams & Open Door System
  openRooms: RoomSummary[];
  roomError: string | null;
  clearRoomError: () => void;
  refreshOpenRooms: () => Promise<void>;
  createMultiplayerRoom: (options: {
    playerName?: string;
    roomName?: string;
    mode: RoomMode;
    maxPlayers?: number;
    isDoorOpen?: boolean;
  }) => Promise<boolean>;
  joinMultiplayerRoom: (
    roomId: string,
    playerName?: string,
    preferredTeam?: 'A' | 'B'
  ) => Promise<boolean>;
  switchTeam: (team: 'A' | 'B') => Promise<void>;
  toggleRoomDoor: (isOpen: boolean) => Promise<void>;
  updateRoomConfig: (config: {
    mode?: RoomMode;
    maxPlayers?: number;
    teamAName?: string;
    teamALogo?: string;
    teamAColor?: string;
    teamBName?: string;
    teamBLogo?: string;
    teamBColor?: string;
  }) => Promise<void>;
  sendTeamChatMessage: (
    text: string,
    includeCurrentPinLocation?: boolean
  ) => Promise<void>;
  leaveRoomToSolo: () => void;
  getShareableRoomUrl: () => string;
  // Superprofesoara Zapi Post-Round Encyclopedia, Q&A (3 Questions) & 7-Level Mastery + Progressive Timer
  masteryState: PlayerMasteryState;
  locationCatalogStatus: 'loading' | 'ready' | 'error';
  reloadLocationCatalog: () => Promise<void>;
  roundTimeRemaining: number;
  roundDurationSeconds: number;
  isPostRoundProfessorOpen: boolean;
  setIsPostRoundProfessorOpen: (open: boolean) => void;
  postRoundStep: 'explanation' | 'qa_window' | 'badges' | 'badges_3d';
  setPostRoundStep: (step: 'explanation' | 'qa_window' | 'badges' | 'badges_3d') => void;
}

export const DEMO_ALLOWED_CATEGORIES = ['historical', 'abandoned_mystery'];
export const BABEL_MEMBER_BONUS_CATEGORIES = ['entertainment', 'nature_extreme'];
export const BABEL_MEMBER_ALLOWED_CATEGORIES = [
  ...DEMO_ALLOWED_CATEGORIES,
  ...BABEL_MEMBER_BONUS_CATEGORIES,
];
export const DEMO_ALLOWED_ZONES = ['landmarks'];
export const BABEL_MEMBER_ALLOWED_ZONES = ['landmarks', 'europe'];

const GameContext = createContext<GameContextType | undefined>(undefined);

// Helper: Calculate Distance (Haversine)
function getDistanceFromLatLonInKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function deg2rad(deg: number) {
  return deg * (Math.PI / 180);
}

// Helper: Calculate Bearing
function getBearing(lat1: number, lon1: number, lat2: number, lon2: number) {
  const dLon = deg2rad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(deg2rad(lat2));
  const x =
    Math.cos(deg2rad(lat1)) * Math.sin(deg2rad(lat2)) -
    Math.sin(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * Math.cos(dLon);
  const brng = Math.atan2(y, x);
  return ((brng * 180) / Math.PI + 360) % 360;
}

export function calculateRoundPoints(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return 0;
  if (distanceKm <= 1) return 5000;
  if (distanceKm <= 100) {
    // Between 1 km and 100 km: reward every single km closer to ZAPI (e.g. 38 km = 4,810 pts)
    return Math.max(4500, Math.round(5000 - distanceKm * 5));
  }
  const raw = 4500 * Math.exp(-(distanceKm - 100) / 1800);
  return Math.max(50, Math.min(4500, Math.round(raw)));
}

export function getWinningPinSummary(
  guesses: { lat: number; lng: number; distance?: number }[] | undefined | null
): {
  winningPinNumber: number;
  winningPinIndex: number;
  bestDistanceKm: number | null;
  winningPoints: number;
  points: number;
  breakdown: PinBreakdownItem[];
} {
  if (!guesses || guesses.length === 0 || guesses.some(g => !Number.isFinite(g.distance))) {
    return {
      winningPinNumber: 1,
      winningPinIndex: -1,
      bestDistanceKm: null,
      winningPoints: 0,
      points: 0,
      breakdown: [],
    };
  }
  let bestIdx = 0;
  let bestDist = guesses[0].distance;
  guesses.forEach((g, idx) => {
    if (g.distance < bestDist) {
      bestDist = g.distance;
      bestIdx = idx;
    }
  });
  const roundedBestDist = Math.round(bestDist);
  const winningPoints = calculateRoundPoints(bestDist);
  const breakdown: PinBreakdownItem[] = guesses.map((g, idx) => ({
    pinNumber: idx + 1,
    distanceKm: Math.round(g.distance),
    points: calculateRoundPoints(g.distance),
    isWinner: idx === bestIdx,
  }));
  return {
    winningPinNumber: bestIdx + 1,
    winningPinIndex: bestIdx,
    bestDistanceKm: roundedBestDist,
    winningPoints,
    points: winningPoints,
    breakdown,
  };
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({ lat: 20, lng: 0 });
  const [lastGuessResult, setLastGuessResult] = useState<{
    distance: number;
    location: { lat: number; lng: number };
    bearing: number;
  } | null>(null);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [geminiMessages, setGeminiMessages] = useState<GeminiMessage[]>([]);
  const [mobileTab, setMobileTab] = useState<MobileTab>('controls');
  const [isVoiceEnabled, setIsVoiceEnabled] = useState<boolean>(true);
  const [isZapiReplying, setIsZapiReplying] = useState<boolean>(false);
  const [zapiSpotlight, setZapiSpotlight] = useState<ZapiSpotlightState | null>(null);
  const [lastRoundPoints, setLastRoundPoints] = useState<number | null>(null);
  const [lastWinningPinNumber, setLastWinningPinNumber] = useState<number | null>(null);
  const [isBabelModalOpen, setIsBabelModalOpen] = useState<boolean>(false);
  const [babelModalTab, setBabelModalTab] = useState<'settings' | 'rooms' | 'share'>('settings');
  const openMenuTab = useCallback((tab: 'settings' | 'rooms' | 'share') => {
    setBabelModalTab(tab);
    setIsBabelModalOpen(true);
  }, []);
  const [hiderCityCountry, setHiderCityCountry] = useState<string>('');
  const [hiderLandmarkInfo, setHiderLandmarkInfo] = useState<string>('');
  const [openRooms, setOpenRooms] = useState<RoomSummary[]>([]);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [skipSelfIntroInWaiting, setSkipSelfIntroInWaiting] = useState<boolean>(false);
  const [isTenRoundMilestoneOpen, setIsTenRoundMilestoneOpen] = useState<boolean>(false);

  // Superprofesoara Zapi Post-Round Modal & 7-Level Mastery State
  const [masteryState, setMasteryState] = useState<PlayerMasteryState>(() => {
    const initial = createInitialMasteryState();
    try {
      const raw = localStorage.getItem('babel_seeker_mastery_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.currentLevel === 'number') {
          const sanitizedPenalty =
            parsed.lastPenaltyApplied &&
            Number.isFinite(parsed.lastPenaltyApplied.pointsDeducted) &&
            parsed.lastPenaltyApplied.pointsDeducted > 0 &&
            parsed.lastPenaltyApplied.distanceKm !== 9999
              ? parsed.lastPenaltyApplied
              : null;
          return {
            ...initial,
            ...parsed,
            requiredLocationIds: [],
            visitedLocationIds: Array.isArray(parsed.visitedLocationIds)
              ? parsed.visitedLocationIds.filter((id: unknown) => typeof id === 'string') : [],
            lastPenaltyApplied: sanitizedPenalty,
          };
        }
      }
    } catch {
      // ignore
    }
    return initial;
  });
  const masteryStateRef = useRef<PlayerMasteryState>(masteryState);
  const [locationCatalogStatus, setLocationCatalogStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const reloadLocationCatalog = useCallback(async () => {
    setLocationCatalogStatus('loading');
    try {
      const response = await fetch('/api/location-catalog', { signal: AbortSignal.timeout(10_000) });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.locationIds) || !data.locationIds.length ||
          !data.locationIds.every((id: unknown) => typeof id === 'string' && /^location_[0-9a-f]+$/.test(id))) {
        throw new Error('CATALOG_UNAVAILABLE');
      }
      const ids = [...new Set<string>(data.locationIds)];
      // Migrate only genuinely recorded old destinations; never infer visits
      // from round counts or award unknown locations.
      let recovered: string[] = [];
      try {
        const history = JSON.parse(localStorage.getItem('babel_seeker_round_history_v1') || '[]');
        if (Array.isArray(history)) recovered = history
          .filter(item => Number.isFinite(item?.lat) && Number.isFinite(item?.lng))
          .map(item => locationProgressId(item.lat, item.lng));
      } catch { /* Keep current progress if old history is unavailable. */ }
      setMasteryState(prev => ({
        ...prev, requiredLocationIds: ids,
        visitedLocationIds: [...new Set([...(prev.visitedLocationIds || []), ...recovered.filter(id => ids.includes(id))])],
      }));
      setLocationCatalogStatus('ready');
    } catch {
      setMasteryState(prev => ({ ...prev, requiredLocationIds: [] }));
      setLocationCatalogStatus('error');
    }
  }, []);
  useEffect(() => { void reloadLocationCatalog(); }, [reloadLocationCatalog]);
  useEffect(() => {
    masteryStateRef.current = masteryState;
    try {
      localStorage.setItem('babel_seeker_mastery_v1', JSON.stringify(masteryState));
    } catch {
      // ignore
    }
  }, [masteryState]);

  const currentLevelSpec = getMasteryLevelSpec(masteryState.currentLevel);
  const roundDurationSeconds = currentLevelSpec.secondsPerPin;
  const [roundTimeRemaining, setRoundTimeRemaining] = useState<number>(roundDurationSeconds);
  const [isPostRoundProfessorOpen, setIsPostRoundProfessorOpen] = useState<boolean>(false);
  const [postRoundStep, setPostRoundStep] = useState<'explanation' | 'qa_window' | 'badges' | 'badges_3d'>('explanation');

  const isSubmittingGuessRef = useRef<boolean>(false);
  const lastConfirmTimestampRef = useRef<number>(0);
  const prevRoomStatusRef = useRef<string>('waiting');
  const prevRoomRoundRef = useRef<number>(1);
  const skipSelfIntroRef = useRef<boolean>(false);

  // The isolated preview never restores or manufactures Babel.Travel accounts.
  const [babelUser, setBabelUser] = useState<BabelTravelUser | null>(null);

  // Persistent score wallet so points won from the closest pin (#1, #2, or #3) ALWAYS accumulate across rounds!
  const [scoreWallet, setScoreWallet] = useState<{
    totalPoints: number;
    roundsPlayed: number;
    bestDistanceKm: number | null;
  }>(() => {
    try {
      const raw = localStorage.getItem('babel_seeker_score_wallet');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          totalPoints: Number(parsed.totalPoints) || 0,
          roundsPlayed: Number(parsed.roundsPlayed) || 0,
          bestDistanceKm:
            typeof parsed.bestDistanceKm === 'number' ? parsed.bestDistanceKm : null,
        };
      }
    } catch {
      // ignore
    }
    return {
      totalPoints: 0,
      roundsPlayed: 0,
      bestDistanceKm: null,
    };
  });

  // Persistent history of discovered locations across rounds (Rounds #1..#10+) for the BABEL.TRAVEL Itinerary & Search List
  const [roundHistory, setRoundHistory] = useState<DiscoveredDestinationItem[]>(() => {
    try {
      const raw = localStorage.getItem('babel_seeker_round_history_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [isTravelListModalOpen, setIsTravelListModalOpen] = useState<boolean>(false);

  const recordDiscoveredDestination = useCallback(
    (entry: Omit<DiscoveredDestinationItem, 'id' | 'timestamp'>) => {
      if (!entry.cityCountry) return;
      setRoundHistory((prev) => {
        const cleanCity = entry.cityCountry.replace(/^★\s*/, '').trim();
        // Avoid duplicate consecutive entries for the exact same round & city
        const filtered = prev.filter(
          (item) =>
            !(
              item.roundNumber === entry.roundNumber &&
              item.cityCountry.toLowerCase() === cleanCity.toLowerCase()
            )
        );
        const newItem: DiscoveredDestinationItem = {
          ...entry,
          cityCountry: cleanCity,
          id: `${entry.roundNumber}_${Date.now()}`,
          timestamp: Date.now(),
        };
        const nextList = [...filtered, newItem].slice(-20);
        try {
          localStorage.setItem(
            'babel_seeker_round_history_v1',
            JSON.stringify(nextList)
          );
        } catch {
          // ignore
        }
        return nextList;
      });
    },
    []
  );

  const clearRoundHistory = useCallback(() => {
    setRoundHistory([]);
    try {
      localStorage.removeItem('babel_seeker_round_history_v1');
    } catch {
      // ignore
    }
  }, []);

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('babel_seeker_dark_mode');
    return saved !== null ? saved === 'true' : true;
  });
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const isAdminRef = useRef<boolean>(isAdmin);
  useEffect(() => {
    isAdminRef.current = isAdmin;
  }, [isAdmin]);

  // 3-Tier Access System + Owner Admin:
  // - Tier 1 (Free Demo): 2 categories ('historical', 'abandoned_mystery'), 1 zone ('landmarks'), 1 Pin (#1)
  // - Tier 2 (Membru Cont BABEL.TRAVEL): +2 extra categories ('entertainment', 'nature_extreme' -> 4 categories total), 2 zones ('landmarks', 'europe'), 2 Pins (#1, #2)
  // - Tier 3 (Abonament PRO £5/lună Google Play / Web) & Tier 4 (Owner Admin): All 8 categories, all 4 zones, 3 Pins (#1, #2, #3), customizable mobile buttons & joystick
  const isBabelMember = Boolean(babelUser);
  const isProSubscriber = isAdmin || babelUser?.tier === 'pro_5gbp';
  const isUnlocked = BETA_FULL_ACCESS || isProSubscriber;

  const isBabelMemberRef = useRef<boolean>(isBabelMember);
  const isUnlockedRef = useRef<boolean>(isUnlocked);
  useEffect(() => {
    isBabelMemberRef.current = isBabelMember;
    isUnlockedRef.current = isUnlocked;
  }, [isBabelMember, isUnlocked]);

  const isCategoryAllowed = useCallback(
    (categoryId: string): boolean => {
      if (isUnlocked) return true;
      if (isBabelMember) return BABEL_MEMBER_ALLOWED_CATEGORIES.includes(categoryId);
      return DEMO_ALLOWED_CATEGORIES.includes(categoryId);
    },
    [isUnlocked, isBabelMember]
  );

  const isZoneAllowed = useCallback(
    (zoneId: string): boolean => {
      if (isUnlocked) return true;
      if (isBabelMember) return BABEL_MEMBER_ALLOWED_ZONES.includes(zoneId);
      return DEMO_ALLOWED_ZONES.includes(zoneId);
    },
    [isUnlocked, isBabelMember]
  );

  const maxGuessesPerRound = BETA_FULL_ACCESS || (gameState?.roomId && gameState.roomId !== 'local_game') ? 3 : currentLevelSpec.forceSinglePin
    ? 1
    : isUnlocked
    ? 3
    : isBabelMember
    ? 2
    : 1;

  // Local wallets, history and badge previews are training-only. Never export
  // browser progress as account proof, entitlements or Babel.Travel rewards.

  const [swapMapPosition, setSwapMapPositionState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('babel_seeker_swap_map_pos') === 'true';
    } catch {
      return false;
    }
  });

  const setSwapMapPosition = useCallback((swap: boolean) => {
    setSwapMapPositionState(swap);
    try {
      localStorage.setItem('babel_seeker_swap_map_pos', String(swap));
    } catch {
      // ignore
    }
  }, []);

  const [mobileControlsPosition, setMobileControlsPositionState] = useState<'bottom' | 'middle'>(() => {
    return 'middle';
  });
  const [mobileJoystickSide, setMobileJoystickSideState] = useState<'right' | 'left'>(() => {
    return 'left';
  });

  const setMobileControlsPosition = useCallback((pos: 'bottom' | 'middle') => {
    if (!isUnlockedRef.current && pos !== 'middle') {
      return;
    }
    setMobileControlsPositionState(pos);
    try {
      localStorage.setItem('babel_seeker_mobile_controls_pos', pos);
    } catch {
      // ignore
    }
  }, []);

  const setMobileJoystickSide = useCallback((side: 'right' | 'left') => {
    if (!isUnlockedRef.current && side !== 'left') {
      return;
    }
    setMobileJoystickSideState(side);
    try {
      localStorage.setItem('babel_seeker_mobile_joystick_side', side);
    } catch {
      // ignore
    }
  }, []);

  const upgradeToProSubscription = useCallback(async (): Promise<{
    ok: boolean;
    message?: string;
  }> => {
    return { ok: false, message: 'Abonamentele și plățile nu sunt disponibile în previzualizarea izolată.' };
  }, []);

  const loginAsAdmin = useCallback(
    async (
      name: string,
      code: string
    ): Promise<{
      ok: boolean;
      role?: 'admin' | 'member';
      isAdmin?: boolean;
      isNewAccount?: boolean;
      tier?: 'babel_member' | 'pro_5gbp' | 'admin';
      ssoMessage?: string;
      error?: string;
      adminEmail?: string;
      adminPhone?: string;
    }> => {
      const cleanName = name.trim();
      const cleanCode = code.trim();
      if (!cleanName || !cleanCode) {
        return {
          ok: false,
          error: 'Te rugăm să introduci numele / emailul și parola contului tău BABEL.TRAVEL.',
        };
      }
      return {
        ok: false,
        error: 'Autentificarea Babel.Travel nu este conectată în previzualizarea izolată.',
      };
    },
    []
  );

  const logoutAdmin = useCallback(() => {
    setIsAdmin(false);
    isAdminRef.current = false;
    setBabelUser(null);
    isUnlockedRef.current = BETA_FULL_ACCESS;
    setSwapMapPositionState(false);
    setMobileControlsPositionState('middle');
    setMobileJoystickSideState('left');
    try {
      localStorage.removeItem('babel_seeker_is_admin');
      localStorage.removeItem('babel_travel_active_user');
      localStorage.setItem('babel_seeker_mobile_controls_pos', 'middle');
      localStorage.setItem('babel_seeker_mobile_joystick_side', 'left');
    } catch {
      // ignore
    }
    setGameState((prev) =>
      prev
        ? {
            ...prev,
            zoneId: 'landmarks',
            categoryId: DEMO_ALLOWED_CATEGORIES.includes(prev.categoryId || '')
              ? prev.categoryId
              : 'historical',
          }
        : null
    );
  }, []);

  const [languageCode, setLanguageCode] = useState<string>(() => {
    const requested = new URLSearchParams(window.location.search).get('lang');
    if (requested && SUPPORTED_LANGUAGES.some(l => l.code === requested)) return requested;
    const saved = localStorage.getItem('babel_seeker_lang');
    if (saved && SUPPORTED_LANGUAGES.some((l) => l.code === saved)) {
      return saved;
    }
    return 'ro';
  });
  const [languageLoadErrorCode, setLanguageLoadErrorCode] = useState<string | null>(null);
  const [languageLoadingCode, setLanguageLoadingCode] = useState<string | null>(null);
  const languageRequestIdRef = useRef(0);

  const currentLanguage = getLanguageByCode(languageCode);
  useEffect(() => {
    document.documentElement.lang = currentLanguage.bcp47;
    document.documentElement.dir = currentLanguage.dir || 'ltr';
  }, [currentLanguage]);
  const t = getTranslations(languageCode);
  const languageCodeRef = useRef<string>(languageCode);
  const isVoiceEnabledRef = useRef<boolean>(isVoiceEnabled);

  useEffect(() => {
    languageCodeRef.current = languageCode;
  }, [languageCode]);

  useEffect(() => {
    isVoiceEnabledRef.current = isVoiceEnabled;
  }, [isVoiceEnabled]);

  useEffect(() => {
    const stopWhenHidden = () => {
      if (document.hidden) stopGeminiSpeech();
    };
    document.addEventListener('visibilitychange', stopWhenHidden);
    window.addEventListener('pagehide', stopGeminiSpeech);
    return () => {
      document.removeEventListener('visibilitychange', stopWhenHidden);
      window.removeEventListener('pagehide', stopGeminiSpeech);
      stopGeminiSpeech();
    };
  }, []);

  useEffect(() => {
    let storedId = sessionStorage.getItem('geoseeker_player_id');
    if (!storedId) {
      storedId = 'player_' + Math.random().toString(36).substring(2, 15);
      sessionStorage.setItem('geoseeker_player_id', storedId);
    }
    setPlayerId(storedId);
    setIsConnected(true);
  }, []);

  // Preload the active language's built-in /audio/intro/intro_<lang>.mp3 file
  useEffect(() => {
    const activeT = getTranslations(languageCode);
    prefetchGeminiSpeech(activeT.zapiCategoriesPresentationSpeech, languageCode);
  }, [languageCode]);

  const clearRoomError = () => setRoomError(null);

  const refreshOpenRooms = useCallback(async () => {
    try {
      const res = await fetch('/api/rooms');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.rooms)) {
        setOpenRooms(data.rooms);
      }
    } catch {
      // ignore network error
    }
  }, []);

  // Periodically refresh open rooms list & sync active multiplayer room
  useEffect(() => {
    refreshOpenRooms();
    const interval = window.setInterval(() => {
      refreshOpenRooms();
    }, 3000);
    return () => clearInterval(interval);
  }, [refreshOpenRooms]);

  // Real-time room polling when inside a shared room (roomId !== 'local_game')
  useEffect(() => {
    if (!gameState || !gameState.roomId || gameState.roomId === 'local_game') {
      return;
    }
    const activeRoomId = gameState.roomId;
    const syncTimer = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(activeRoomId)}`);
        if (!res.ok) return;
        const data = await res.json();
        const remote: GameState | undefined = data.room;
        if (!remote) return;

        // Detect transition from waiting -> seeking (when host or teammate starts round)
        if (
          (prevRoomStatusRef.current === 'waiting' || remote.round !== prevRoomRoundRef.current) &&
          remote.status === 'seeking'
        ) {
          prevRoomStatusRef.current = 'seeking';
          prevRoomRoundRef.current = remote.round;
          setSelectedLocation(null);
          setLastGuessResult(null);
          setLastRoundPoints(null);
          setHiderCityCountry(remote.hiderCityCountry || '');
          setHiderLandmarkInfo(remote.hiderLandmarkInfo || '');
          const startMsg = remote.hiderMessage || '';
          if (startMsg) {
            setGeminiMessages([
              { id: Date.now().toString(), text: startMsg, type: 'hint', sender: 'zapi' },
            ]);
            setZapiSpotlight({
              active: true,
              phase: 'start',
              countdown: 5,
              message: startMsg,
            });
            const activeLang = getLanguageByCode(languageCodeRef.current);
            if (isVoiceEnabledRef.current) {
              speakGeminiText(startMsg, activeLang.code, activeLang.bcp47);
            }
          }
          setMobileTab('map');
        } else if (
          prevRoomStatusRef.current !== 'waiting' &&
          remote.status === 'waiting' &&
          remote.round !== prevRoomRoundRef.current
        ) {
          prevRoomStatusRef.current = 'waiting';
          prevRoomRoundRef.current = remote.round;
          setSelectedLocation(null);
          setLastGuessResult(null);
          setLastRoundPoints(null);
        } else {
          prevRoomStatusRef.current = remote.status;
          prevRoomRoundRef.current = remote.round;
        }

        setHiderCityCountry(remote.hiderCityCountry || '');
        setHiderLandmarkInfo(remote.hiderLandmarkInfo || '');

        setGameState((prev) => {
          if (!prev || prev.roomId !== remote.roomId) return prev;
          return {
            ...prev,
            ...remote,
          };
        });
      } catch {
        // ignore transient sync errors
      }
    }, 1500);

    return () => clearInterval(syncTimer);
  }, [gameState?.roomId]);

  // Auto-join room from URL parameter ?room=ZAPI-XXXX if present
  useEffect(() => {
    if (!playerId) return;
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam && roomParam.trim()) {
      const code = roomParam.trim().toUpperCase();
      const defaultName =
        babelUser?.name || `Seeker ${playerId.substring(7, 11).toUpperCase()}`;
      joinMultiplayerRoom(code, defaultName);
    }
  }, [playerId]);

  // Countdown timer for ZAPI Spotlight synchronized with voice playback
  useEffect(() => {
    if (!zapiSpotlight || !zapiSpotlight.active) return;

    const mountedAt = performance.now();
    let lastTickAt = mountedAt;
    let countdown = zapiSpotlight.countdown;

    const interval = window.setInterval(() => {
      const now = performance.now();
      const status = getPlaybackStatus();
      const playing = isCurrentAudioActivelyPlaying();
      const ended = hasCurrentAudioEnded();
      const elapsed = now - mountedAt;
      if (shouldHoldSpeechPresentation(status, playing, ended,
        isVoiceEnabledRef.current, elapsed, countdown)) {
        lastTickAt = now;
        return;
      }
      if (isVoiceEnabledRef.current && !ended &&
        ((status === 'loading' && elapsed >= SPEECH_LOAD_TIMEOUT_MS) ||
         ((playing || status === 'playing' || status === 'device-playing') &&
          elapsed >= SPEECH_PRESENTATION_TIMEOUT_MS))) {
        stopGeminiSpeech();
      }
      if (now - lastTickAt < 1000) {
        return;
      }
      lastTickAt = now;
      countdown--;
      if (countdown <= 0) {
        clearInterval(interval);
        stopGeminiSpeech();
        setZapiSpotlight(null);
      } else {
        setZapiSpotlight(prev => prev?.active ? { ...prev, countdown } : prev);
      }
    }, 80);

    return () => clearInterval(interval);
  }, [zapiSpotlight?.active, zapiSpotlight?.phase, zapiSpotlight?.message]);

  const dismissSpotlight = () => {
    stopGeminiSpeech();
    setZapiSpotlight(null);
  };

  const loginBabelTravel = (email: string, name: string) => {
    void email;
    void name;
    // No local-only login success in the isolated preview.
  };

  const logoutBabelTravel = () => {
    localStorage.removeItem('babel_travel_active_user');
    setBabelUser(null);
  };

  const saveScoreToBabelTravelMemory = (roundPoints: number, bestDistance: number) => {
    setScoreWallet((prev) => {
      const nextTotal = Math.max(0, (prev.totalPoints || 0) + roundPoints);
      const nextWallet = {
        totalPoints: nextTotal,
        roundsPlayed: (prev.roundsPlayed || 0) + 1,
        bestDistanceKm:
          prev.bestDistanceKm === null
            ? bestDistance
            : Math.min(prev.bestDistanceKm, bestDistance),
      };
      try {
        localStorage.setItem('babel_seeker_score_wallet', JSON.stringify(nextWallet));
      } catch {
        // ignore
      }
      return nextWallet;
    });

    if (babelUser) {
      const updated: BabelTravelUser = {
        ...babelUser,
        totalPoints: Math.max(0, babelUser.totalPoints + roundPoints),
        roundsPlayed: babelUser.roundsPlayed + 1,
        bestDistanceKm:
          babelUser.bestDistanceKm === null
            ? bestDistance
            : Math.min(babelUser.bestDistanceKm, bestDistance),
      };
      const storageKey = `babel_travel_memory_${babelUser.email}`;
      try {
        localStorage.setItem(storageKey, JSON.stringify(updated));
        localStorage.setItem('babel_travel_active_user', JSON.stringify(updated));
      } catch {
        // ignore
      }
      setBabelUser(updated);
    }
  };

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      localStorage.setItem('babel_seeker_dark_mode', String(next));
      return next;
    });
  };

  const toggleVoice = () => {
    // Audio subscribers update another component; do not notify them from a
    // React state updater, which may run during render or be replayed.
    const next = !isVoiceEnabledRef.current;
    isVoiceEnabledRef.current = next;
    setIsVoiceEnabled(next);
    if (!next) stopGeminiSpeech();
  };

  const speakHint = (text: string) => {
    const activeCode = languageCodeRef.current;
    const activeLang = getLanguageByCode(activeCode);
    const activeT = getTranslations(activeCode);
    if (text.trim() === activeT.zapiCategoriesPresentationSpeech.trim()) {
      playPrebundledIntroAudio(activeLang.code);
      return;
    }
    speakGeminiText(text, activeLang.code, activeLang.bcp47);
  };

  const speakCategoriesPresentation = () => {
    const activeCode = languageCodeRef.current;
    const activeLang = getLanguageByCode(activeCode);
    setIsVoiceEnabled(true);
    isVoiceEnabledRef.current = true;
    playPrebundledIntroAudio(activeLang.code, skipSelfIntroRef.current);
  };

  const setLanguage = async (code: string) => {
    const langObj = getLanguageByCode(code);
    const requestId = ++languageRequestIdRef.current;
    setLanguageLoadErrorCode(null);
    setLanguageLoadingCode(langObj.code);
    try {
      await loadLocale(langObj.code);
    } catch {
      if (requestId === languageRequestIdRef.current) {
        setLanguageLoadErrorCode(langObj.code);
        setLanguageLoadingCode(null);
      }
      return;
    }
    if (requestId !== languageRequestIdRef.current) return;
    setLanguageLoadingCode(null);
    const newT = getTranslations(langObj.code);
    languageCodeRef.current = langObj.code;
    setLanguageCode(langObj.code);
    localStorage.setItem('babel_seeker_lang', langObj.code);
    stopGeminiSpeech();

    if (gameState?.roomId && gameState.roomId !== 'local_game' && playerId) {
      fetch('/api/rooms/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: gameState.roomId,
          playerId,
          languageCode: langObj.code,
        }),
      }).catch(() => {});
    }

    if (gameState?.status === 'waiting') {
      setGeminiMessages([]);
      if (isVoiceEnabledRef.current) {
        playPrebundledIntroAudio(langObj.code, skipSelfIntroRef.current);
      }
      return;
    }

    if (geminiMessages.length > 0 || hiderCityCountry || hiderLandmarkInfo) {
      setIsZapiReplying(true);
      try {
        const msgTexts = geminiMessages.map((m) => m.text);
        const allToTranslate = [
          ...msgTexts,
          hiderCityCountry || '',
          hiderLandmarkInfo || '',
        ];
        const translatedAll = await translateGeminiHints(
          allToTranslate,
          langObj.code,
          langObj.englishName
        );
        if (requestId !== languageRequestIdRef.current) return;
        const translatedMsgs = translatedAll.slice(0, msgTexts.length);
        const newCityCountry = translatedAll[msgTexts.length] || hiderCityCountry;
        const newLandmarkInfo = translatedAll[msgTexts.length + 1] || hiderLandmarkInfo;

        if (newCityCountry) setHiderCityCountry(newCityCountry);
        if (newLandmarkInfo) setHiderLandmarkInfo(newLandmarkInfo);

        setGeminiMessages((prev) =>
          prev.map((m, i) => ({
            ...m,
            text: translatedMsgs[i] || m.text,
          }))
        );
        const lastZapiMsg = [...translatedMsgs].reverse()[0];
        if (lastZapiMsg) {
          setZapiSpotlight((prev) =>
            prev && prev.active ? { ...prev, message: lastZapiMsg } : prev
          );
        }
        if (isVoiceEnabledRef.current && lastZapiMsg) {
          speakGeminiText(lastZapiMsg, langObj.code, langObj.bcp47);
        }
      } finally {
        if (requestId === languageRequestIdRef.current) {
          setIsZapiReplying(false);
        }
      }
    }
  };

  const askZapi = async (userMessage: string) => {
    // LITERĂ DE LEGE: Nu este voie să i se pună întrebări lui Zapi în timpul rundei (status === 'seeking')!
    // Întrebările (maxim 3) sunt permise EXCLUSIV la sfârșitul rundei, în fereastra Superprofesoarei Zapi.
    if (gameState?.status === 'seeking') {
      return;
    }
    const trimmed = userMessage.trim();
    if (!trimmed) return;

    const activeCode = languageCodeRef.current;
    const activeLang = getLanguageByCode(activeCode);
    unlockSharedAudio(activeLang.code);

    const playerMsg: GeminiMessage = {
      id: Date.now().toString() + '_p',
      text: trimmed,
      type: 'chat',
      sender: 'player',
    };
    setGeminiMessages((prev) => [...prev, playerMsg]);
    setIsZapiReplying(true);

    try {
      const { reply, detectedLanguageCode } = await geminiChatWithZapi(
        trimmed,
        gameState?.hiderLocation || null,
        activeLang.code,
        activeLang.englishName
      );
      const replyLang = getLanguageByCode(detectedLanguageCode || activeLang.code);
      const zapiMsg: GeminiMessage = {
        id: Date.now().toString() + '_z',
        text: reply,
        type: 'chat',
        sender: 'zapi',
      };
      setGeminiMessages((prev) => [...prev, zapiMsg]);
      if (isVoiceEnabledRef.current && reply) {
        speakGeminiText(reply, replyLang.code, replyLang.bcp47);
      }
    } finally {
      setIsZapiReplying(false);
    }
  };

  const joinGame = async (name: string): Promise<boolean> => {
    if (!playerId) return false;

    const geminiId = 'gemini_ai';
    const newPlayer: Player = {
      id: playerId,
      name: babelUser?.name || name || `Player ${playerId.substr(0, 4)}`,
      role: 'seeker',
      team: 'A',
      guesses: [],
      score: Infinity,
      points: 0,
      isHost: true,
    };

    const geminiPlayer: Player = {
      id: geminiId,
      name: 'ZAPI',
      role: 'hider',
      team: null,
      guesses: [],
      score: Infinity,
      points: 0,
    };

    // In Free Demo mode (!isAdmin), default to:
    // - Category: 'historical' (Locuri Istorice & Antice — Poza 1)
    // - Zone: 'landmarks' (Marile Orașe ale Lumii — Poza 2)
    // - Controls: 'middle' + 'left' (Poza 3)
    if (!isAdminRef.current) {
      setMobileControlsPositionState('middle');
      setMobileJoystickSideState('left');
    }

    setGameState({
      roomId: 'local_game',
      roomName: 'Solo vs ZAPI',
      mode: 'solo',
      isDoorOpen: true,
      maxPlayers: 1,
      status: 'waiting',
      hiderId: geminiId,
      hiderLocation: null,
      players: {
        [playerId]: newPlayer,
        [geminiId]: geminiPlayer,
      },
      round: 1,
      zoneId: isAdminRef.current ? 'global' : 'landmarks',
      categoryId: isAdminRef.current ? 'all' : 'historical',
    });

    const activeCode = languageCodeRef.current;
    const activeLang = getLanguageByCode(activeCode);

    setGeminiMessages([]);
    setSelectedLocation(null);
    setLastRoundPoints(null);
    setLastGuessResult(null);
    setHiderCityCountry('');
    setHiderLandmarkInfo('');
    isSubmittingGuessRef.current = false;

    setIsVoiceEnabled(true);
    isVoiceEnabledRef.current = true;
    skipSelfIntroRef.current = false;
    setSkipSelfIntroInWaiting(false);
    playPrebundledIntroAudio(activeLang.code, false);

    return true;
  };

  // Create a Multiplayer Room (Teams 2v2, 1v1, or Open Party 2-10+ players)
  const createMultiplayerRoom = async (options: {
    playerName?: string;
    roomName?: string;
    mode: RoomMode;
    maxPlayers?: number;
    isDoorOpen?: boolean;
  }): Promise<boolean> => {
    if (!playerId) return false;
    setRoomError(null);
    try {
      const currentName =
        options.playerName?.trim() ||
        babelUser?.name ||
        gameState?.players[playerId]?.name ||
        `Explorer ${playerId.substring(7, 11).toUpperCase()}`;

      const res = await fetch('/api/rooms/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          playerName: currentName,
          languageCode: languageCodeRef.current,
          roomName: options.roomName,
          mode: options.mode,
          maxPlayers: options.maxPlayers || 10,
          isDoorOpen: options.isDoorOpen ?? true,
          zoneId: gameState?.zoneId || 'global',
          categoryId: gameState?.categoryId || 'all',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.room) {
        setRoomError(data.error || 'Nu s-a putut crea camera.');
        return false;
      }
      prevRoomStatusRef.current = data.room.status;
      prevRoomRoundRef.current = data.room.round;
      setGameState(data.room);
      refreshOpenRooms();

      if (data.room.status === 'waiting' && isVoiceEnabledRef.current) {
        playPrebundledIntroAudio(languageCodeRef.current);
      }

      // Update URL with ?room=CODE without reloading so user can copy/share easily
      const url = new URL(window.location.href);
      url.searchParams.set('room', data.room.roomId);
      window.history.replaceState({}, '', url.toString());
      return true;
    } catch {
      setRoomError('Eroare de conexiune la crearea camerei.');
      return false;
    }
  };

  const joinMultiplayerRoom = async (
    roomId: string,
    playerName?: string,
    preferredTeam?: 'A' | 'B'
  ): Promise<boolean> => {
    if (!playerId) return false;
    setRoomError(null);
    try {
      const cleanCode = roomId.trim().toUpperCase();
      const currentName =
        playerName?.trim() ||
        babelUser?.name ||
        gameState?.players[playerId]?.name ||
        `Explorer ${playerId.substring(7, 11).toUpperCase()}`;

      const res = await fetch('/api/rooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: cleanCode,
          playerId,
          playerName: currentName,
          languageCode: languageCodeRef.current,
          preferredTeam,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.room) {
        setRoomError(data.error || 'Nu s-a putut intra în cameră.');
        return false;
      }
      prevRoomStatusRef.current = data.room.status;
      prevRoomRoundRef.current = data.room.round;
      setGameState(data.room);
      if (data.room.hiderCityCountry) setHiderCityCountry(data.room.hiderCityCountry);
      if (data.room.hiderLandmarkInfo) setHiderLandmarkInfo(data.room.hiderLandmarkInfo);

      if (data.room.status === 'seeking' && data.room.hiderMessage) {
        setGeminiMessages([
          {
            id: Date.now().toString() + '_cat_intro',
            text: data.room.hiderMessage,
            type: 'hint',
            sender: 'zapi',
          },
        ]);
      } else {
        setGeminiMessages([]);
        if (data.room.status === 'waiting' && isVoiceEnabledRef.current) {
          playPrebundledIntroAudio(languageCodeRef.current);
        }
      }

      const url = new URL(window.location.href);
      url.searchParams.set('room', data.room.roomId);
      window.history.replaceState({}, '', url.toString());
      refreshOpenRooms();
      return true;
    } catch {
      setRoomError('Eroare la conectarea în cameră.');
      return false;
    }
  };

  const switchTeam = async (team: 'A' | 'B') => {
    if (!gameState || !playerId || gameState.roomId === 'local_game') return;
    try {
      const res = await fetch('/api/rooms/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: gameState.roomId,
          playerId,
          team,
        }),
      });
      const data = await res.json();
      if (res.ok && data.room) {
        setGameState(data.room);
      }
    } catch {
      // ignore
    }
  };

  const toggleRoomDoor = async (isOpen: boolean) => {
    if (!gameState || !playerId || gameState.roomId === 'local_game') return;
    try {
      const res = await fetch('/api/rooms/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: gameState.roomId,
          playerId,
          isDoorOpen: isOpen,
        }),
      });
      const data = await res.json();
      if (res.ok && data.room) {
        setGameState(data.room);
        refreshOpenRooms();
      }
    } catch {
      // ignore
    }
  };

  const updateRoomConfig = async (config: {
    mode?: RoomMode;
    maxPlayers?: number;
    teamAName?: string;
    teamALogo?: string;
    teamAColor?: string;
    teamBName?: string;
    teamBLogo?: string;
    teamBColor?: string;
  }) => {
    if (!gameState || !playerId || gameState.roomId === 'local_game') return;
    try {
      const res = await fetch('/api/rooms/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: gameState.roomId,
          playerId,
          ...config,
        }),
      });
      const data = await res.json();
      if (res.ok && data.room) {
        setGameState(data.room);
        refreshOpenRooms();
      }
    } catch {
      // ignore
    }
  };

  const sendTeamChatMessage = async (
    text: string,
    includeCurrentPinLocation = false
  ) => {
    if (!gameState || !playerId || gameState.roomId === 'local_game') return;
    const clean = text.trim();
    if (!clean) return;
    const activeLang = getLanguageByCode(languageCodeRef.current);
    const pingLoc = includeCurrentPinLocation
      ? selectedLocation || mapCenter
      : null;

    try {
      const res = await fetch('/api/rooms/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: gameState.roomId,
          playerId,
          text: clean,
          senderLang: activeLang.code,
          senderFlag: activeLang.flag,
          pingLocation: pingLoc,
        }),
      });
      const data = await res.json();
      if (res.ok && data.room) {
        setGameState(data.room);
      }
    } catch {
      // ignore
    }
  };

  // Keep a server-side draft so timeout auto-confirmation cannot use a late
  // browser-supplied position, including in solo training.
  useEffect(() => {
    if (gameState?.roomId !== 'local_game' || gameState.status !== 'seeking' || !gameState.authorityRoundId) return;
    fetch('/api/game/round/draft', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roundId: gameState.authorityRoundId, draftPin: selectedLocation }),
    }).catch(() => {});
  }, [selectedLocation, gameState?.authorityRoundId, gameState?.status]);

  // Sync player's unconfirmed "Ghost / Draft Pin" to teammates in real time!
  useEffect(() => {
    if (
      !gameState ||
      !playerId ||
      gameState.roomId === 'local_game' ||
      gameState.status !== 'seeking'
    ) {
      return;
    }
    fetch('/api/rooms/draft-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomId: gameState.roomId,
        playerId,
        draftPin: selectedLocation,
      }),
    }).catch(() => {});
  }, [selectedLocation, gameState?.roomId, gameState?.status, playerId]);

  const leaveRoomToSolo = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
    const currentName =
      (playerId && gameState?.players[playerId]?.name) || babelUser?.name || 'Explorer';
    joinGame(currentName);
  };

  const getShareableRoomUrl = (): string => {
    const url = new URL(window.location.origin + window.location.pathname);
    if (gameState?.roomId && gameState.roomId !== 'local_game') {
      url.searchParams.set('room', gameState.roomId);
    }
    return url.toString();
  };

  const startGame = async () => {
    if (!gameState) return;
    if (gameState.status !== 'waiting') return;
    if (gameState.roomId !== 'local_game' && gameState.hostId !== playerId) return;

    const activeCode = languageCodeRef.current;
    const activeLang = getLanguageByCode(activeCode);

    // Mark that the player has already completed the initial intro so any future category changes skip "Eu sunt ZAPI..."
    skipSelfIntroRef.current = true;
    setSkipSelfIntroInWaiting(true);
    setIsTenRoundMilestoneOpen(false);

    stopGeminiSpeech();
    unlockSharedAudio(activeLang.code);

    setGameState((prev) => (prev ? { ...prev, status: 'hiding' } : null));
    setSelectedLocation(null);
    setLastRoundPoints(null);
    setIsPostRoundProfessorOpen(false);
    setPostRoundStep('explanation');
    setRoundTimeRemaining(getMasteryLevelSpec(masteryStateRef.current.currentLevel).secondsPerPin);
    setMobileTab('map');
    isSubmittingGuessRef.current = false;

    // Ensure the unobstructed ZAPI Comet Flight into the Map plays for at least 1.95s
    const cometFlightDelay = new Promise((resolve) => setTimeout(resolve, 1950));

    // If inside a multiplayer room, start on server so all players get the exact same ZAPI hiding spot!
    if (gameState.roomId && gameState.roomId !== 'local_game') {
      try {
        const [res] = await Promise.all([
          fetch('/api/rooms/start', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              roomId: gameState.roomId,
              languageCode: activeLang.code,
            }),
          }),
          cometFlightDelay,
        ]);
        const data = await res.json();
        if (res.ok && data.room) {
          prevRoomStatusRef.current = 'seeking';
          setHiderCityCountry(data.room.hiderCityCountry || '');
          setHiderLandmarkInfo(data.room.hiderLandmarkInfo || '');
          setRoundTimeRemaining(getMasteryLevelSpec(masteryStateRef.current.currentLevel).secondsPerPin);
          setGameState(data.room);
          const msg = data.room.hiderMessage || '';
          setGeminiMessages([
            { id: Date.now().toString(), text: msg, type: 'hint', sender: 'zapi' },
          ]);
          setMobileTab('map');
          setZapiSpotlight({
            active: true,
            phase: 'start',
            countdown: 5,
            message: msg,
          });
          if (isVoiceEnabledRef.current && msg) {
            speakGeminiText(msg, activeLang.code, activeLang.bcp47);
          }
          return;
        }
        setRoomError(data.error || 'Round could not start');
      } catch {
        setRoomError('Round could not start');
      }
      setGameState(gameState);
      return;
    }

    // Solo / Local mode: run geminiHide in parallel with the 1.95s Comet Dive into the Map
    let result: Awaited<ReturnType<typeof geminiHide>>;
    try {
    [result] = await Promise.all([
      geminiHide(
        gameState.zoneId,
        activeLang.code,
        activeLang.englishName,
        gameState.categoryId || 'all',
        masteryStateRef.current.visitedLocationIds || []
      ),
      cometFlightDelay,
    ]);
    } catch (error) {
      setRoomError(error instanceof Error ? error.message : 'Round could not start');
      setGameState(prev => prev ? { ...prev, status: 'waiting' } : prev);
      return;
    }
    setHiderCityCountry(result.cityCountry || '');
    setHiderLandmarkInfo(result.landmarkInfo || '');
    setRoundTimeRemaining(getMasteryLevelSpec(masteryStateRef.current.currentLevel).secondsPerPin);
    setGameState((prev) =>
      prev
        ? {
            ...prev,
            hiderLocation: { lat: result.lat, lng: result.lng },
            authorityRoundId: result.authority?.roundId,
            authorityDeadline: result.authority?.deadline,
            status: 'seeking',
          }
        : null
    );
    setGeminiMessages([
      { id: Date.now().toString(), text: result.message, type: 'hint', sender: 'zapi' },
    ]);
    setMobileTab('map');

    setZapiSpotlight({
      active: true,
      phase: 'start',
      countdown: 5,
      message: result.message,
    });

    if (isVoiceEnabledRef.current && result.message) {
      speakGeminiText(result.message, activeLang.code, activeLang.bcp47);
    }
  };

  const setZone = async (zoneId: string) => {
    if (!gameState) return;
    if (gameState.status !== 'waiting') return;
    const allowedZones = isUnlockedRef.current
      ? null
      : isBabelMemberRef.current
        ? BABEL_MEMBER_ALLOWED_ZONES
        : DEMO_ALLOWED_ZONES;
    if (allowedZones && !allowedZones.includes(zoneId)) {
      return;
    }

    setGameState((prev) => (prev ? { ...prev, zoneId } : null));
    if (gameState.roomId && gameState.roomId !== 'local_game') {
      fetch('/api/rooms/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: gameState.roomId, playerId, zoneId }),
      }).catch(() => {});
    }

    const activeCode = languageCodeRef.current;
    const activeLang = getLanguageByCode(activeCode);
    const activeT = getTranslations(activeCode);
    const zoneLabel = activeT.zoneNames?.[zoneId] || zoneId;

    let zoneSpeech = `${activeT.selectZone}: ${zoneLabel}!`;
    if (activeCode === 'ro') {
      if (zoneId === 'global') {
        zoneSpeech =
          'Global, Toată Lumea! Mă pot ascunde oriunde pe glob, pe toate continentele!';
      } else if (zoneId === 'europe') {
        zoneSpeech =
          'Doar Europa! Mă voi ascunde într-un loc fascinant din Europa!';
      } else if (zoneId === 'north_america') {
        zoneSpeech =
          'America de Nord! Mă voi ascunde în Statele Unite, Canada sau America Centrală!';
      } else if (zoneId === 'landmarks') {
        zoneSpeech =
          'Marile Orașe ale Lumii! Mă voi ascunde într-o metropolă celebră de pe glob!';
      }
    } else if (activeCode === 'en') {
      if (zoneId === 'global') {
        zoneSpeech =
          'Global, Anywhere in the World! I can hide on any continent across the globe!';
      } else if (zoneId === 'europe') {
        zoneSpeech =
          'Europe Only! I will hide in a fascinating location in Europe!';
      } else if (zoneId === 'north_america') {
        zoneSpeech =
          'North America! I will hide in the United States, Canada, or Central America!';
      } else if (zoneId === 'landmarks') {
        zoneSpeech =
          'Major World Cities! I will hide in a famous metropolis around the globe!';
      }
    }

    if (isVoiceEnabledRef.current) {
      speakGeminiText(zoneSpeech, activeLang.code, activeLang.bcp47);
    }
  };

  const setCategory = (categoryId: string) => {
    if (!gameState) return;
    if (gameState.status !== 'waiting') return;
    const allowedCats = isUnlockedRef.current
      ? null
      : isBabelMemberRef.current
        ? BABEL_MEMBER_ALLOWED_CATEGORIES
        : DEMO_ALLOWED_CATEGORIES;
    if (allowedCats && !allowedCats.includes(categoryId)) {
      return;
    }

    setGameState((prev) => (prev ? { ...prev, categoryId } : null));
    if (gameState.roomId && gameState.roomId !== 'local_game') {
      fetch('/api/rooms/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: gameState.roomId, playerId, categoryId }),
      }).catch(() => {});
    }

    const activeCode = languageCodeRef.current;
    const activeLang = getLanguageByCode(activeCode);
    const activeT = getTranslations(activeCode);
    const catTrans = activeT.categories?.[categoryId];
    if (isVoiceEnabledRef.current && catTrans) {
      speakGeminiText(
        `${catTrans.label}. ${catTrans.desc}`,
        activeLang.code,
        activeLang.bcp47
      );
    }
  };

  const sendReaction = async (emoji: string) => {
    const reaction: Reaction = {
      id: Math.random().toString(36).substr(2, 9),
      emoji,
      timestamp: Date.now(),
      x: Math.random() * 80 + 10,
    };

    setReactions((prev) => [...prev, reaction]);
    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== reaction.id));
    }, 3000);
  };

  const getCompassDirectionArrow = (bearing: number): string => {
    const dirs = ['↑ N', '↗ NE', '→ E', '↘ SE', '↓ S', '↙ SW', '← W', '↖ NW'];
    return dirs[Math.round(bearing / 45) % 8];
  };

  const makeGuess = async (location: { lat: number; lng: number }) => {
    if (!gameState || !playerId) return;
    if (gameState.status !== 'seeking') return;
    if (gameState.players[playerId]?.role === 'hider') return;
    if (gameState.roomId !== 'local_game') {
      if (isSubmittingGuessRef.current || gameState.players[playerId]?.finishedRound) return;
      isSubmittingGuessRef.current = true;
      const roomId = gameState.roomId;
      const round = gameState.round;
      fetch('/api/rooms/guess', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId, playerId, round, lat: location.lat, lng: location.lng,
          requestId: pinRequestId(`${roomId}:${round}`, gameState.players[playerId]?.guesses.length || 0, location.lat, location.lng) }),
      }).then(async res => {
        const data = await res.json();
        if (!res.ok || !data.room) throw new Error(data.error || 'Guess failed');
        setGameState(prev => prev?.roomId === roomId && prev.round === round ? data.room : prev);
        setSelectedLocation(null);
        setRoundTimeRemaining(getMasteryLevelSpec(masteryStateRef.current.currentLevel).secondsPerPin);
        if (data.room.status === 'seeking' && !data.room.players[playerId]?.finishedRound) {
          const hint = await geminiProvideHint(
            gameState.zoneId, null, [], languageCodeRef.current,
            getLanguageByCode(languageCodeRef.current).englishName, roomId,
          );
          if (hint) setGeminiMessages(prev => [...prev, {
            id: `${Date.now()}_hint`, text: hint, type: 'hint', sender: 'zapi',
          }]);
        }
      }).catch(error => setRoomError(error.message))
        .finally(() => { isSubmittingGuessRef.current = false; });
      return;
    }
    if (!gameState.hiderLocation) return;

    const player = gameState.players[playerId];
    if (!player) return;

    const activeSpec = getMasteryLevelSpec(masteryStateRef.current.currentLevel);
    const allowedMaxPins = BETA_FULL_ACCESS ? 3 : activeSpec.forceSinglePin
      ? 1
      : isUnlockedRef.current
      ? 3
      : isBabelMemberRef.current
      ? 2
      : 1;
    const existingGuesses = player.guesses || [];
    if (existingGuesses.length >= allowedMaxPins) return;
    if (isSubmittingGuessRef.current) return;
    isSubmittingGuessRef.current = true;
    let validated: Awaited<ReturnType<typeof validatePracticeRound>>;
    try {
      validated = await validatePracticeRound(gameState.authorityRoundId, location, existingGuesses.length);
    } catch (error) {
      isSubmittingGuessRef.current = false;
      setRoomError(error instanceof Error ? error.message : 'Guess failed');
      if (error instanceof Error && error.message === 'ROUND_CLOSED_OR_EXPIRED') {
        void endRoundEarlyRef.current();
      }
      return;
    }

    const now = Date.now();
    isSubmittingGuessRef.current = true;
    lastConfirmTimestampRef.current = now;
    setTimeout(() => {
      isSubmittingGuessRef.current = false;
    }, 250);

    setSelectedLocation(null);

    const hiderLoc = gameState.hiderLocation;
    const distance = validated.guesses.at(-1)!.distance;

    const bearing = getBearing(
      location.lat,
      location.lng,
      hiderLoc.lat,
      hiderLoc.lng
    );

    const newGuess = { lat: location.lat, lng: location.lng, distance };
    const newGuesses = validated.guesses;
    const winningSummary = getWinningPinSummary(newGuesses);
    const newScore = winningSummary.bestDistanceKm ?? distance;
    const winningPinNumber = winningSummary.winningPinNumber;
    const attemptNumber = newGuesses.length; // 1 (in Demo) or 1, 2, 3 (in Admin)
    const pointsForBest = winningSummary.winningPoints;
    const pointsForThisPin = calculateRoundPoints(distance);

    // Poza 1 Rule: If player hits 0 km on Pin #1 or Pin #2 (exact bullseye!), finish the round immediately!
    const isExactZeroKmHit = Math.round(distance) === 0 || Math.round(newScore) === 0;
    const isPlayerFinished = validated.finished;

    // Reset progressive timer for the next pin if round continues
    if (!isPlayerFinished) {
      setRoundTimeRemaining(activeSpec.secondsPerPin);
    }

    const activeCode = languageCodeRef.current;
    const activeLang = getLanguageByCode(activeCode);
    const activeT = getTranslations(activeCode);

    // Evaluate Mastery Transition (distance caps, penalties, level up / demotion, 3D badges) when round finishes
    const masteryEval = isPlayerFinished
      ? evaluateRoundMasteryTransition(masteryStateRef.current, {
          roundNumber: gameState.round || 1,
          categoryId: gameState.categoryId || 'historical',
          lat: hiderLoc.lat,
          lng: hiderLoc.lng,
          distanceKm: newScore,
          rawPointsEarned: pointsForBest,
          guessesCount: newGuesses.length,
        })
      : null;

    const effectiveRoundPoints = validated.finished ? validated.netPoints : pointsForBest;

    setGameState((prev) => {
      if (!prev) return null;
      const currentP = prev.players[playerId] || player;
      const isSoloOrAllDone =
        prev.roomId === 'local_game'
          ? isPlayerFinished
          : isPlayerFinished &&
            Object.values(prev.players)
              .filter((p) => p.role === 'seeker' && p.id !== playerId)
              .every((p) => (p.guesses || []).length >= allowedMaxPins);

      return {
        ...prev,
        authorityDeadline: validated.deadline,
        status: isSoloOrAllDone ? 'finished' : prev.status,
        players: {
          ...prev.players,
          [playerId]: {
            ...currentP,
            guesses: newGuesses,
            score: newScore,
            points: effectiveRoundPoints,
            winningPinNumber,
            totalPoints: isPlayerFinished
              ? Math.max(0, (currentP.totalPoints || scoreWallet.totalPoints || 0) + effectiveRoundPoints)
              : currentP.totalPoints || scoreWallet.totalPoints || 0,
          },
        },
      };
    });

    setLastGuessResult({ distance, location, bearing });
    setLastWinningPinNumber(winningPinNumber);

    if (isPlayerFinished && masteryEval) {
      setMasteryState(masteryEval.nextState);
      setLastRoundPoints(effectiveRoundPoints);
      saveScoreToBabelTravelMemory(effectiveRoundPoints, newScore);

      const bestDistStr = Math.round(newScore).toLocaleString();
      const cityStr = hiderCityCountry || gameState.hiderCityCountry || 'Roma, Italia';
      const infoStr = hiderLandmarkInfo || gameState.hiderLandmarkInfo || '';

      recordDiscoveredDestination({
        roundNumber: gameState.round || 1,
        cityCountry: cityStr,
        landmarkInfo: infoStr,
        lat: hiderLoc.lat,
        lng: hiderLoc.lng,
        distanceKm: Math.round(newScore),
        pointsEarned: effectiveRoundPoints,
        categoryId: gameState.categoryId || 'historical',
      });

      const pointsDisplayStr =
        effectiveRoundPoints >= 0
          ? `+${effectiveRoundPoints.toLocaleString()}`
          : `${effectiveRoundPoints.toLocaleString()}`;

      let finalRevealText = '';
      if (newGuesses.length === 1) {
        finalRevealText =
          activeCode === 'ro'
            ? `🏆 Pinul #1 este la ${bestDistStr} km de ZAPI → ${pointsDisplayStr} ${activeT.pointsUnit}! ${cityStr}${infoStr ? ` — ${infoStr}` : ''}`
            : activeCode === 'en'
            ? `🏆 Pin #1 is ${bestDistStr} km from ZAPI → ${pointsDisplayStr} ${activeT.pointsUnit}! ${cityStr}${infoStr ? ` — ${infoStr}` : ''}`
            : `🏆 Pin #1 (${bestDistStr} km) → ${pointsDisplayStr} ${activeT.pointsUnit}! ${cityStr}${infoStr ? ` — ${infoStr}` : ''}`;
      } else if (newGuesses.length === 2) {
        const pin1Km = Math.round(newGuesses[0].distance).toLocaleString();
        const pin2Km = Math.round(newGuesses[1]?.distance ?? newScore).toLocaleString();
        finalRevealText =
          activeCode === 'ro'
            ? `🏆 Pinul #${winningPinNumber} a găsit exact locul lui ZAPI (${bestDistStr} km) → ${pointsDisplayStr} ${activeT.pointsUnit}! (Pin #1: ${pin1Km} km · Pin #2: ${pin2Km} km). ${cityStr}${infoStr ? ` — ${infoStr}` : ''}`
            : activeCode === 'en'
            ? `🏆 Pin #${winningPinNumber} found ZAPI's exact spot (${bestDistStr} km) → ${pointsDisplayStr} ${activeT.pointsUnit}! (Pin #1: ${pin1Km} km · Pin #2: ${pin2Km} km). ${cityStr}${infoStr ? ` — ${infoStr}` : ''}`
            : `🏆 Pin #${winningPinNumber} (${bestDistStr} km) → ${pointsDisplayStr} ${activeT.pointsUnit}! (#1: ${pin1Km} km · #2: ${pin2Km} km). ${cityStr}${infoStr ? ` — ${infoStr}` : ''}`;
      } else {
        const pin1Km = Math.round(newGuesses[0].distance).toLocaleString();
        const pin2Km = Math.round(newGuesses[1]?.distance ?? newScore).toLocaleString();
        const pin3Km = Math.round(newGuesses[2]?.distance ?? newScore).toLocaleString();
        finalRevealText =
          activeCode === 'ro'
            ? `🏆 Pinul #${winningPinNumber} a câștigat cu cei mai puțini kilometri (${bestDistStr} km) → ${pointsDisplayStr} ${activeT.pointsUnit}! (Pin #1: ${pin1Km} km · Pin #2: ${pin2Km} km · Pin #3: ${pin3Km} km). ${cityStr}${infoStr ? ` — ${infoStr}` : ''}`
            : activeCode === 'en'
            ? `🏆 Pin #${winningPinNumber} won with the fewest kilometers (${bestDistStr} km) → ${pointsDisplayStr} ${activeT.pointsUnit}! (Pin #1: ${pin1Km} km · Pin #2: ${pin2Km} km · Pin #3: ${pin3Km} km). ${cityStr}${infoStr ? ` — ${infoStr}` : ''}`
            : `🏆 Pin #${winningPinNumber} (${bestDistStr} km) → ${pointsDisplayStr} ${activeT.pointsUnit}! (#1: ${pin1Km} km · #2: ${pin2Km} km · #3: ${pin3Km} km). ${cityStr}${infoStr ? ` — ${infoStr}` : ''}`;
      }

      if (masteryEval.nextState.lastPenaltyApplied?.reasonRo) {
        finalRevealText += ` ⚠️ ${
          activeCode === 'ro'
            ? masteryEval.nextState.lastPenaltyApplied.reasonRo
            : masteryEval.nextState.lastPenaltyApplied.reasonEn
        }`;
      }

      const spokenFinalReveal =
        activeCode === 'ro'
          ? `Pinul numărul ${winningPinNumber} este la ${bestDistStr} kilometri și ți-a adus ${effectiveRoundPoints} puncte! ${cityStr}. ${infoStr}`
          : activeCode === 'en'
          ? `Pin number ${winningPinNumber} is at ${bestDistStr} kilometers and earned ${effectiveRoundPoints} points! ${cityStr}. ${infoStr}`
          : `Pin #${winningPinNumber}: ${bestDistStr} km, ${pointsDisplayStr} ${activeT.pointsUnit}. ${cityStr}. ${infoStr}`;

      setGeminiMessages((prev) => [
        ...prev,
        { id: Date.now().toString() + '_final', text: finalRevealText, type: 'hint', sender: 'zapi' },
      ]);

      setZapiSpotlight(null);

      // Open Step 1 of Superprofesoara Zapi Post-Round Window (Explicația + Poze + Linkuri + Butonul spre cele 3 Întrebări)
      setPostRoundStep('explanation');
      setIsPostRoundProfessorOpen(true);

      if (isVoiceEnabledRef.current) {
        speakGeminiText(spokenFinalReveal, activeLang.code, activeLang.bcp47);
      }
      return;
    }

    // Confirmation #1 (Green Pin) or Confirmation #2 (Blue Pin)
    const distRounded = Math.round(distance).toLocaleString();
    const bestKmSoFar = Math.round(newScore).toLocaleString();
    const dirArrow = getCompassDirectionArrow(bearing);

    let instantHint = '';
    let spokenInstantHint = '';

    if (attemptNumber === 1) {
      if (activeCode === 'ro') {
        instantHint = `🟢 Pinul #1 este la ${distRounded} km de ZAPI (${dirArrow}) — valorează ${pointsForThisPin.toLocaleString()} puncte! Mai ai 2 încercări: pune Pinul #2 la și mai puțini kilometri!`;
        spokenInstantHint = `Pinul 1 este la ${distRounded} kilometri de ZAPI și valorează ${pointsForThisPin} puncte! Mai ai două încercări: pune Pinul 2 la și mai puțini kilometri!`;
      } else if (activeCode === 'en') {
        instantHint = `🟢 Pin #1 is ${distRounded} km away from ZAPI (${dirArrow}) — worth ${pointsForThisPin.toLocaleString()} points! You have 2 guesses left: place Pin #2 with even fewer kilometers!`;
        spokenInstantHint = `Pin 1 is ${distRounded} kilometers away from ZAPI, worth ${pointsForThisPin} points! You have 2 guesses left: place Pin 2 with even fewer kilometers!`;
      } else {
        instantHint = `🟢 Pin #1: ${activeT.distanceFromZapi(distRounded)} (${dirArrow}) · ${pointsForThisPin.toLocaleString()} ${activeT.pointsUnit}. ${activeT.guessesLeft(2)}`;
        spokenInstantHint = `Pin 1: ${activeT.distanceFromZapi(distRounded)}. ${pointsForThisPin} ${activeT.pointsUnit}. ${activeT.guessesLeft(2)}`;
      }
    } else {
      // attemptNumber === 2: Compare Pin #2 with Pin #1 so player knows which Pin has fewer km!
      const pin1Km = Math.round(existingGuesses[0].distance).toLocaleString();
      if (activeCode === 'ro') {
        if (winningPinNumber === 2) {
          instantHint = `🔵 Pinul #2 este la ${distRounded} km de ZAPI (${dirArrow})! 🏆 Bravo, Pinul #2 conduce acum cu cei mai puțini kilometri (${distRounded} km vs Pin #1: ${pin1Km} km → +${pointsForBest.toLocaleString()} puncte)! Mai ai o încercare cu Pinul #3!`;
          spokenInstantHint = `Pinul 2 este la ${distRounded} kilometri de ZAPI! Bravo, Pinul 2 conduce acum cu cei mai puțini kilometri, în fața Pinului 1 care avea ${pin1Km} kilometri! Mai ai o ultimă încercare cu Pinul 3!`;
        } else {
          instantHint = `🔵 Pinul #2 este la ${distRounded} km de ZAPI (${dirArrow}). 🏆 Pinul #1 conduce în continuare cu cei mai puțini kilometri (${pin1Km} km → +${pointsForBest.toLocaleString()} puncte)! Mai ai o încercare cu Pinul #3!`;
          spokenInstantHint = `Pinul 2 este la ${distRounded} kilometri de ZAPI. Pinul 1 conduce în continuare cu cei mai puțini kilometri: ${pin1Km} kilometri! Mai ai o ultimă încercare cu Pinul 3!`;
        }
      } else if (activeCode === 'en') {
        if (winningPinNumber === 2) {
          instantHint = `🔵 Pin #2 is ${distRounded} km away from ZAPI (${dirArrow})! 🏆 Great job, Pin #2 now leads with the fewest kilometers (${distRounded} km vs Pin #1: ${pin1Km} km → +${pointsForBest.toLocaleString()} pts)! 1 final guess left with Pin #3!`;
          spokenInstantHint = `Pin 2 is ${distRounded} kilometers away from ZAPI! Great job, Pin 2 now leads with the fewest kilometers ahead of Pin 1! You have 1 final guess with Pin 3!`;
        } else {
          instantHint = `🔵 Pin #2 is ${distRounded} km away from ZAPI (${dirArrow}). 🏆 Pin #1 still leads with the fewest kilometers (${pin1Km} km → +${pointsForBest.toLocaleString()} pts)! 1 final guess left with Pin #3!`;
          spokenInstantHint = `Pin 2 is ${distRounded} kilometers away from ZAPI. Pin 1 still leads with the fewest kilometers: ${pin1Km} kilometers! You have 1 final guess with Pin 3!`;
        }
      } else {
        instantHint = `🔵 Pin #2: ${activeT.distanceFromZapi(distRounded)} (${dirArrow}) · 🏆 Pin #${winningPinNumber} (${bestKmSoFar} km = +${pointsForBest.toLocaleString()} ${activeT.pointsUnit}). ${activeT.guessesLeft(1)}`;
        spokenInstantHint = `Pin 2: ${activeT.distanceFromZapi(distRounded)}. Pin ${winningPinNumber}: ${bestKmSoFar} km. ${activeT.guessesLeft(1)}`;
      }
    }

    const msgId = `${Date.now()}_hint_${attemptNumber}`;

    setGeminiMessages((prev) => [
      ...prev,
      { id: msgId, text: instantHint, type: 'hint', sender: 'zapi' },
    ]);

    setZapiSpotlight({
      active: true,
      phase: attemptNumber === 1 ? 'guess1' : 'guess2',
      countdown: 5,
      message: instantHint,
      distanceKm: distance,
      pointsEarned: pointsForBest,
      winningPinNumber,
    });

    if (isVoiceEnabledRef.current) {
      speakGeminiText(spokenInstantHint, activeLang.code, activeLang.bcp47);
    }

    const guessesWithBearing = newGuesses.map((g) => ({
      ...g,
      bearing: getBearing(g.lat, g.lng, hiderLoc.lat, hiderLoc.lng),
    }));

    geminiProvideHint(
      gameState.zoneId,
      hiderLoc,
      guessesWithBearing,
      activeLang.code,
      activeLang.englishName
    )
      .then((aiHint) => {
        if (!aiHint) return;
        const combinedHint = `${instantHint} — ${aiHint}`;
        setGeminiMessages((prev) =>
          prev.map((m) => (m.id === msgId ? { ...m, text: combinedHint } : m))
        );
      })
      .catch(() => {});
  };

  const placePinAtMapCenter = () => {
    if (gameState?.status !== 'seeking') return;
    setSelectedLocation({ lat: mapCenter.lat, lng: mapCenter.lng });
  };

  const confirmSelectedLocation = () => {
    if (!selectedLocation) return;
    makeGuess(selectedLocation);
  };

  const endRoundEarly = async () => {
    if (!gameState || gameState.status === 'finished') return;
    if (gameState.roomId !== 'local_game') {
      if (gameState.hostId !== playerId) return;
      fetch('/api/rooms/reset', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: gameState.roomId, round: gameState.round, finishEarly: true }),
      }).then(async res => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Round could not finish');
        if (data.room) setGameState(data.room);
      }).catch(error => setRoomError(error.message));
      return;
    }
    if (isSubmittingGuessRef.current) return;
    isSubmittingGuessRef.current = true;
    let validated: Awaited<ReturnType<typeof validatePracticeRound>>;
    try {
      validated = await validatePracticeRound(gameState.authorityRoundId);
    } catch (error) {
      isSubmittingGuessRef.current = false;
      setRoomError(error instanceof Error ? error.message : 'Round could not finish');
      return;
    }
    isSubmittingGuessRef.current = false;
    stopGeminiSpeech();
    setZapiSpotlight(null);

    const activeCode = languageCodeRef.current;
    const activeLang = getLanguageByCode(activeCode);
    const currentP = playerId && gameState?.players[playerId];
    const existingGuesses = validated.guesses;
    const summary = getWinningPinSummary(existingGuesses);
    const rawPts = summary.bestDistanceKm !== null ? summary.winningPoints : 0;

    const hiderLoc = gameState?.hiderLocation || { lat: 41.8902, lng: 12.4922 };
    const masteryEval = evaluateRoundMasteryTransition(masteryStateRef.current, {
      roundNumber: gameState?.round || 1,
      categoryId: gameState?.categoryId || 'historical',
      lat: hiderLoc.lat,
      lng: hiderLoc.lng,
      distanceKm: summary.bestDistanceKm,
      rawPointsEarned: rawPts,
      guessesCount: existingGuesses.length,
    });
    setMasteryState(masteryEval.nextState);
    const pts = validated.netPoints;
    setLastRoundPoints(pts);

    if (summary.bestDistanceKm !== null) {
      setLastWinningPinNumber(summary.winningPinNumber);
      saveScoreToBabelTravelMemory(pts, summary.bestDistanceKm);
    } else if (pts !== 0) {
      saveScoreToBabelTravelMemory(pts, 9999);
    }

    const cityStr = hiderCityCountry || gameState?.hiderCityCountry || 'Roma, Italia';
    const infoStr = hiderLandmarkInfo || gameState?.hiderLandmarkInfo || '';
    if (gameState?.hiderLocation) {
      recordDiscoveredDestination({
        roundNumber: gameState.round || 1,
        cityCountry: cityStr,
        landmarkInfo: infoStr,
        lat: gameState.hiderLocation.lat,
        lng: gameState.hiderLocation.lng,
        distanceKm:
          summary.bestDistanceKm !== null ? Math.round(summary.bestDistanceKm) : null,
        pointsEarned: pts,
        categoryId: gameState.categoryId || 'historical',
      });
    }
    const spokenReveal = `${cityStr}${infoStr ? ` — ${infoStr}` : ''}`;
    if (isVoiceEnabledRef.current && spokenReveal) {
      speakGeminiText(spokenReveal, activeLang.code, activeLang.bcp47);
    }

    setGameState((prev) => (prev ? { ...prev, status: 'finished' } : null));
    setPostRoundStep('explanation');
    setIsPostRoundProfessorOpen(true);
    setMobileTab('map');
  };

  const appliedSharedResultRef = useRef<string | null>(null);
  useEffect(() => {
    if (!gameState || gameState.roomId === 'local_game' ||
        gameState.status !== 'finished' || !gameState.hiderLocation || !playerId) return;
    const key = `${gameState.roomId}:${gameState.round}`;
    if (appliedSharedResultRef.current === key) return;
    const player = gameState.players[playerId];
    if (!player || player.role !== 'seeker') return;
    appliedSharedResultRef.current = key;
    const points = player.points || 0;
    const summary = getWinningPinSummary(player.guesses);
    setLastRoundPoints(points);
    setLastWinningPinNumber(player.winningPinNumber || 1);
    setHiderCityCountry(gameState.hiderCityCountry || '');
    setHiderLandmarkInfo(gameState.hiderLandmarkInfo || '');
    const last = player.guesses.at(-1);
    if (last && Number.isFinite(last.distance)) {
      setLastGuessResult({
        distance: last.distance, location: { lat: last.lat, lng: last.lng },
        bearing: getBearing(last.lat, last.lng, gameState.hiderLocation.lat, gameState.hiderLocation.lng),
      });
    }
    // Polling/rejoining a revealed round must not credit the wallet twice.
    const creditKey = `${key}:${playerId}`;
    let credited: string[] = [];
    try {
      const stored = JSON.parse(localStorage.getItem('babel_seeker_shared_results') || '[]');
      if (Array.isArray(stored)) credited = stored.filter(item => typeof item === 'string');
    } catch { /* The in-memory guard still prevents duplicate polling credits. */ }
    if (!credited.includes(creditKey)) {
      const evaluation = evaluateRoundMasteryTransition(masteryStateRef.current, {
        roundNumber: gameState.round, categoryId: gameState.categoryId || 'historical',
        ...gameState.hiderLocation, distanceKm: summary.bestDistanceKm,
        rawPointsEarned: points, guessesCount: player.guesses.length,
      });
      setMasteryState(evaluation.nextState);
      const netPoints = player.netPoints ?? evaluation.netPointsDelta;
      setLastRoundPoints(netPoints);
      saveScoreToBabelTravelMemory(netPoints, player.score ?? Infinity);
      recordDiscoveredDestination({
        roundNumber: gameState.round, cityCountry: gameState.hiderCityCountry || '',
        landmarkInfo: gameState.hiderLandmarkInfo || '', ...gameState.hiderLocation,
        distanceKm: summary.bestDistanceKm, pointsEarned: points,
        categoryId: gameState.categoryId || 'historical',
      });
      try {
        localStorage.setItem('babel_seeker_shared_results', JSON.stringify([...credited, creditKey].slice(-200)));
      } catch { /* Storage may be unavailable; this mounted view is still guarded. */ }
    }
    setZapiSpotlight(null);
    setPostRoundStep('explanation');
    setIsPostRoundProfessorOpen(true);
    setMobileTab('map');
  }, [gameState, playerId]);

  // Progressive Pin Countdown Timer (60s -> 50s -> 40s -> 30s -> 20s -> 10s -> 5s at Super Apprentice)
  // When timer hits 00:00: automatically confirms selectedLocation if placed, or ends round with 0 pts and opens Zapi's story!
  const selectedLocationRef = useRef<{ lat: number; lng: number } | null>(selectedLocation);
  useEffect(() => {
    selectedLocationRef.current = selectedLocation;
  }, [selectedLocation]);

  const makeGuessRef = useRef(makeGuess);
  makeGuessRef.current = makeGuess;
  const endRoundEarlyRef = useRef(endRoundEarly);
  endRoundEarlyRef.current = endRoundEarly;

  useEffect(() => {
    if (gameState?.status !== 'seeking') return;
    // Shared rounds end on the server, not on one browser's personal timer.
    if (gameState.roomId !== 'local_game') return;
    if (zapiSpotlight?.active) return;

    const timer = window.setInterval(() => {
      setRoundTimeRemaining((prev) => {
        const remaining = gameState.authorityDeadline === undefined ? prev - 1
          : Math.min(prev - 1, Math.max(0, Math.ceil((gameState.authorityDeadline - Date.now()) / 1000)));
        if (remaining <= 0) {
          clearInterval(timer);
          window.setTimeout(() => {
            if (selectedLocationRef.current) {
              makeGuessRef.current(selectedLocationRef.current);
              // Ensure the round finishes if player still had extra pins remaining when time expired
              window.setTimeout(() => {
                endRoundEarlyRef.current();
              }, 120);
            } else {
              endRoundEarlyRef.current();
            }
          }, 0);
          return 0;
        }
        return remaining;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameState?.status, gameState?.authorityDeadline, zapiSpotlight?.active]);

  // Directly starts the next round (Round 2, 3, ..., 10, or 11+) in the same category & zone
  // WITHOUT returning to the category menu and WITHOUT repeating ZAPI's intro!
  const advanceToNextRoundDirectly = async () => {
    if (!gameState) return;
    if (gameState.roomId !== 'local_game' && gameState.hostId !== playerId) return;
    const activeCode = languageCodeRef.current;
    const activeLang = getLanguageByCode(activeCode);

    stopGeminiSpeech();
    unlockSharedAudio(activeLang.code);
    setIsTenRoundMilestoneOpen(false);
    setIsPostRoundProfessorOpen(false);
    setPostRoundStep('explanation');
    setRoundTimeRemaining(getMasteryLevelSpec(masteryStateRef.current.currentLevel).secondsPerPin);
    setZapiSpotlight(null);
    setSelectedLocation(null);
    setLastGuessResult(null);
    setLastRoundPoints(null);
    setLastWinningPinNumber(null);
    setHiderCityCountry('');
    setHiderLandmarkInfo('');
    setGeminiMessages([]);
    isSubmittingGuessRef.current = false;
    setMobileTab('map');

    const nextRoundNum = (gameState.round || 1) + 1;
    const playerIds = Object.keys(gameState.players);
    const nextHiderId = 'gemini_ai';

    setGameState((prev) => {
      if (!prev) return null;
      const newPlayers = { ...prev.players };
      playerIds.forEach((id) => {
        newPlayers[id] = {
          ...newPlayers[id],
          role: id === nextHiderId ? 'hider' : 'seeker',
          guesses: [],
          score: Infinity,
          points: 0,
          winningPinNumber: 1,
          totalPoints: newPlayers[id].totalPoints || scoreWallet.totalPoints || 0,
        };
      });
      return {
        ...prev,
        status: 'hiding',
        hiderLocation: null,
        round: nextRoundNum,
        hiderId: nextHiderId,
        players: newPlayers,
      };
    });

    const cometFlightDelay = new Promise((resolve) => setTimeout(resolve, 1950));

    if (gameState.roomId && gameState.roomId !== 'local_game') {
      try {
        const [res] = await Promise.all([
          fetch('/api/rooms/reset', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              roomId: gameState.roomId,
              round: gameState.round,
              advanceDirect: true,
              languageCode: activeLang.code,
            }),
          }),
          cometFlightDelay,
        ]);
        const data = await res.json();
        if (res.ok && data.room) {
          prevRoomStatusRef.current = 'seeking';
          prevRoomRoundRef.current = data.room.round;
          setHiderCityCountry(data.room.hiderCityCountry || '');
          setHiderLandmarkInfo(data.room.hiderLandmarkInfo || '');
          setGameState(data.room);
          const msg = data.room.hiderMessage || '';
          setGeminiMessages([
            { id: Date.now().toString(), text: msg, type: 'hint', sender: 'zapi' },
          ]);
          setZapiSpotlight({
            active: true,
            phase: 'start',
            countdown: 5,
            message: msg,
          });
          if (isVoiceEnabledRef.current && msg) {
            speakGeminiText(msg, activeLang.code, activeLang.bcp47);
          }
          return;
        }
        setRoomError(data.error || 'Next round could not start');
      } catch {
        setRoomError('Next round could not start');
      }
      setGameState(gameState);
      return;
    }

    let result: Awaited<ReturnType<typeof geminiHide>>;
    try {
    [result] = await Promise.all([
      geminiHide(
        gameState.zoneId,
        activeLang.code,
        activeLang.englishName,
        gameState.categoryId || 'all',
        masteryStateRef.current.visitedLocationIds || []
      ),
      cometFlightDelay,
    ]);
    } catch (error) {
      setRoomError(error instanceof Error ? error.message : 'Next round could not start');
      setGameState(prev => prev ? { ...prev, status: 'finished' } : prev);
      return;
    }
    setHiderCityCountry(result.cityCountry || '');
    setHiderLandmarkInfo(result.landmarkInfo || '');
    setGameState((prev) =>
      prev
        ? {
            ...prev,
            hiderLocation: { lat: result.lat, lng: result.lng },
            authorityRoundId: result.authority?.roundId,
            authorityDeadline: result.authority?.deadline,
            status: 'seeking',
          }
        : null
    );
    setGeminiMessages([
      { id: Date.now().toString(), text: result.message, type: 'hint', sender: 'zapi' },
    ]);
    setZapiSpotlight({
      active: true,
      phase: 'start',
      countdown: 5,
      message: result.message,
    });
    if (isVoiceEnabledRef.current && result.message) {
      speakGeminiText(result.message, activeLang.code, activeLang.bcp47);
    }
  };

  // Switch to the Category Menu WITHOUT ZAPI repeating "Bun venit în Babel Seeker! Eu sunt ZAPI!"
  // Instead, ZAPI goes straight to Category 1 ("1. Toate Categoriile...")!
  const changeCategoryFromGame = async () => {
    if (!gameState) return;
    if (gameState.roomId !== 'local_game' && gameState.hostId !== playerId) return;
    if (gameState.roomId === 'local_game' && gameState.authorityRoundId && gameState.status !== 'finished') {
      try {
        await validatePracticeRound(gameState.authorityRoundId);
      } catch (error) {
        setRoomError(error instanceof Error ? error.message : 'Round could not finish');
        return;
      }
    }
    stopGeminiSpeech();
    setIsTenRoundMilestoneOpen(false);
    setIsTravelListModalOpen(false);
    setZapiSpotlight(null);
    setSelectedLocation(null);
    setLastGuessResult(null);
    setLastRoundPoints(null);
    setLastWinningPinNumber(null);
    setHiderCityCountry('');
    setHiderLandmarkInfo('');
    setGeminiMessages([]);
    isSubmittingGuessRef.current = false;

    skipSelfIntroRef.current = true;
    setSkipSelfIntroInWaiting(true);

    const shouldIncrementRound = gameState.status === 'finished';

    if (gameState.roomId && gameState.roomId !== 'local_game') {
      try {
        const res = await fetch('/api/rooms/reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            roomId: gameState.roomId,
            round: gameState.round,
            advanceDirect: false,
          }),
        });
        const data = await res.json();
        if (res.ok && data.room) {
          prevRoomStatusRef.current = 'waiting';
          prevRoomRoundRef.current = data.room.round;
          setGameState(data.room);
        }
      } catch {
        // ignore
      }
    } else {
      const playerIds = Object.keys(gameState.players);
      const nextHiderId = 'gemini_ai';
      setGameState((prev) => {
        if (!prev) return null;
        const newPlayers = { ...prev.players };
        playerIds.forEach((id) => {
          newPlayers[id] = {
            ...newPlayers[id],
            role: id === nextHiderId ? 'hider' : 'seeker',
            guesses: [],
            score: Infinity,
            points: 0,
            winningPinNumber: 1,
            totalPoints: newPlayers[id].totalPoints || scoreWallet.totalPoints || 0,
          };
        });
        return {
          ...prev,
          status: 'waiting',
          hiderLocation: null,
          round: shouldIncrementRound ? prev.round + 1 : prev.round,
          hiderId: nextHiderId,
          players: newPlayers,
        };
      });
    }

    const activeCode = languageCodeRef.current;
    if (isVoiceEnabledRef.current) {
      // Skip self-introduction ("Bun venit... Eu sunt ZAPI!") and start directly at Category 1!
      playPrebundledIntroAudio(activeCode, true);
    }
    setMobileTab('controls');
  };

  const continueAfterTenRounds = () => {
    setIsTenRoundMilestoneOpen(false);
    setIsTravelListModalOpen(false);
    advanceToNextRoundDirectly();
  };

  const resetGame = async () => {
    if (!gameState) return;

    // Every 10th round (Round 10, 20, 30...), ZAPI asks:
    // "Am terminat 10 runde împreună! Continuăm sau vrei să schimbăm categoria?"
    // AND we open the 10-Round Discovered Destinations List with BABEL.TRAVEL search links!
    const currentRound = gameState.round || 1;
    if (currentRound > 0 && currentRound % 10 === 0) {
      stopGeminiSpeech();
      setZapiSpotlight(null);
      setIsTenRoundMilestoneOpen(true);
      setIsTravelListModalOpen(true);
      if (isVoiceEnabledRef.current) {
        playMilestone10Audio(languageCodeRef.current);
      }
      return;
    }

    // For Rounds 1..9 (and 11..19, etc.), start the next round DIRECTLY without returning to the intro screen!
    await advanceToNextRoundDirectly();
  };

  const effectiveTotalPoints = Math.max(
    scoreWallet.totalPoints || 0,
    babelUser?.totalPoints || 0
  );
  const effectiveRoundsPlayed = Math.max(
    scoreWallet.roundsPlayed || 0,
    babelUser?.roundsPlayed || 0
  );
  const effectiveBestDistanceKm =
    scoreWallet.bestDistanceKm !== null && babelUser?.bestDistanceKm !== null && babelUser?.bestDistanceKm !== undefined
      ? Math.min(scoreWallet.bestDistanceKm, babelUser.bestDistanceKm)
      : scoreWallet.bestDistanceKm ?? babelUser?.bestDistanceKm ?? null;

  return (
    <TextLocaleContext.Provider value={languageCode}>
    <GameContext.Provider
      value={{
        gameState,
        isConnected,
        playerId,
        joinGame,
        startGame,
        setZone,
        setCategory,
        speakCategoriesPresentation,
        sendReaction,
        makeGuess,
        selectedLocation,
        setSelectedLocation,
        mapCenter,
        setMapCenter,
        placePinAtMapCenter,
        confirmSelectedLocation,
        endRoundEarly,
        resetGame,
        skipSelfIntroInWaiting,
        isTenRoundMilestoneOpen,
        continueAfterTenRounds,
        changeCategoryFromGame,
        lastGuessResult,
        reactions,
        geminiMessages,
        mobileTab,
        setMobileTab,
        mobileControlsPosition,
        setMobileControlsPosition,
        mobileJoystickSide,
        setMobileJoystickSide,
        isAdmin,
        isBabelMember,
        isProSubscriber,
        isUnlocked,
        isCategoryAllowed,
        isZoneAllowed,
        upgradeToProSubscription,
        maxGuessesPerRound,
        swapMapPosition,
        setSwapMapPosition,
        loginAsAdmin,
        logoutAdmin,
        isVoiceEnabled,
        toggleVoice,
        speakHint,
        isDarkMode,
        toggleDarkMode,
        languageCode,
        currentLanguage,
        t,
        setLanguage,
        askZapi,
        isZapiReplying,
        zapiSpotlight,
        dismissSpotlight,
        babelUser,
        loginBabelTravel,
        logoutBabelTravel,
        isBabelModalOpen,
        setIsBabelModalOpen,
        babelModalTab,
        setBabelModalTab,
        openMenuTab,
        lastRoundPoints,
        lastWinningPinNumber,
        totalPoints: effectiveTotalPoints,
        roundsPlayed: effectiveRoundsPlayed,
        bestEverDistanceKm: effectiveBestDistanceKm,
        hiderCityCountry,
        hiderLandmarkInfo,
        roundHistory,
        isTravelListModalOpen,
        setIsTravelListModalOpen,
        clearRoundHistory,
        openRooms,
        roomError,
        clearRoomError,
        refreshOpenRooms,
        createMultiplayerRoom,
        joinMultiplayerRoom,
        switchTeam,
        toggleRoomDoor,
        updateRoomConfig,
        sendTeamChatMessage,
        leaveRoomToSolo,
        getShareableRoomUrl,
        masteryState,
        locationCatalogStatus,
        reloadLocationCatalog,
        roundTimeRemaining,
        roundDurationSeconds,
        isPostRoundProfessorOpen,
        setIsPostRoundProfessorOpen,
        postRoundStep,
        setPostRoundStep,
      }}
    >
      {children}
      {languageLoadErrorCode && (() => {
        const messages = getLanguageDownloadMessages(languageCode);
        return (
          <div
            role="alert"
            aria-live="assertive"
            dir={currentLanguage.dir || 'ltr'}
            className="fixed bottom-4 left-4 right-4 z-[1300] mx-auto flex max-w-xl flex-col gap-3 rounded-2xl border border-amber-400/50 bg-slate-950 p-4 text-white shadow-2xl sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-sm leading-relaxed">{messages.error}</p>
            <button
              type="button"
              disabled={languageLoadingCode !== null}
              onClick={() => void setLanguage(languageLoadErrorCode)}
              className="min-h-[40px] shrink-0 rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300 disabled:cursor-wait disabled:opacity-60"
            >
              {messages.retry}
            </button>
          </div>
        );
      })()}
    </GameContext.Provider>
    </TextLocaleContext.Provider>
  );
}

export function useGame() {
  const context = useContext(GameContext);
  if (context === undefined) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
}
