/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import PreviewLanguageNotice from './PreviewLanguageNotice';
import { BETA_FULL_ACCESS } from '../config/beta';
import {
  useGame,
  getWinningPinSummary,
  buildBabelTravelSearchUrl,
  DEMO_ALLOWED_CATEGORIES,
  BABEL_MEMBER_BONUS_CATEGORIES,
  DEMO_ALLOWED_ZONES,
} from '../context/GameContext';
import { getMasteryLevelSpec } from '../data/zapiProfessorCatalog';
import {
  Trophy,
  MapPin,
  RefreshCw,
  Eye,
  Target,
  Compass,
  Globe,
  Flag,
  Map as MapIcon,
  Settings,
  Volume2,
  VolumeX,
  Users,
  Share2,
  Lock,
  Shield,
  Search,
  ExternalLink,
  Plane,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import StreetView from './StreetView';
import FreeLocationClue from './FreeLocationClue';
import { ZONES, LOCATION_CATEGORIES } from '../constants';
import { SUPPORTED_LANGUAGES } from '../i18n';
import {
  getSharedAudioElement,
  isCurrentAudioActivelyPlaying,
  hasCurrentAudioEnded,
} from '../services/geminiService';
import {
  ZapiFairyAvatar,
  ComicSpeechRectangle,
  parseZapiPresentationSegments,
} from './ZapiFairyMascot';

const ADJECTIVES = [
  'Sneaky',
  'Hidden',
  'Clever',
  'Swift',
  'Silent',
  'Shadowy',
  'Mystic',
  'Brave',
  'Wandering',
  'Lost',
  'Curious',
  'Invisible',
  'Phantom',
  'Ghostly',
];
const NOUNS = [
  'Fox',
  'Dragon',
  'Owl',
  'Ninja',
  'Ghost',
  'Seeker',
  'Hunter',
  'Panda',
  'Tiger',
  'Wolf',
  'Panther',
  'Falcon',
  'Raven',
  'Leopard',
];

function generateName() {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  return `${adj} ${noun}`;
}

export default function GameSidebar({
  onResetKey,
  mapMode = 'free',
}: {
  onResetKey?: () => void;
  mapMode?: 'free' | 'google';
}) {
  const {
    gameState,
    playerId,
    joinGame,
    startGame,
    endRoundEarly,
    resetGame,
    skipSelfIntroInWaiting,
    isTenRoundMilestoneOpen,
    continueAfterTenRounds,
    changeCategoryFromGame,
    setZone,
    setCategory,
    speakCategoriesPresentation,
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
    maxGuessesPerRound,
    swapMapPosition,
    setSwapMapPosition,
    isDarkMode,
    currentLanguage,
    setLanguage,
    isVoiceEnabled,
    toggleVoice,
    t,
    babelUser,
    totalPoints,
    openMenuTab,
    lastRoundPoints,
    hiderCityCountry,
    hiderLandmarkInfo,
    roundHistory,
    setIsTravelListModalOpen,
    selectedLocation,
    placePinAtMapCenter,
    confirmSelectedLocation,
    speakHint,
    masteryState,
    roundTimeRemaining,
    roundDurationSeconds,
    setIsPostRoundProfessorOpen,
    setPostRoundStep,
  } = useGame();
  const activeLevelSpec = getMasteryLevelSpec(masteryState.currentLevel);
  const [hasJoined, setHasJoined] = useState(false);
  const isJoinedOrInRoom =
    hasJoined || Boolean(gameState && gameState.roomId);

  // ZAPI Peter Pan Fairy Animated Tour & Interactive Click Spotlight State
  const [tourRunId, setTourRunId] = useState<number>(1);
  const [isTourActive, setIsTourActive] = useState<boolean>(false);
  const [overallTourProgress, setOverallTourProgress] = useState<number>(0);
  const [manualSpotlight, setManualSpotlight] = useState<{
    id: 'zone' | 'start_btn' | string;
    categoryId: string | null;
    text: string;
    badge: string;
    startedAt: number;
    durationMs: number;
  } | null>(null);
  const [manualProgress, setManualProgress] = useState<number>(0);

  const sidebarScrollContainerRef = useRef<HTMLDivElement | null>(null);
  const categoryCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const introBoxRef = useRef<HTMLDivElement | null>(null);
  const zoneBoxRef = useRef<HTMLDivElement | null>(null);
  const startBtnRef = useRef<HTMLDivElement | null>(null);

  const zoneTourStepText = useMemo(() => {
    const g = t.zoneNames?.global || 'Global';
    const eu = t.zoneNames?.europe || 'Europa';
    const na = t.zoneNames?.north_america || 'America de Nord';
    const lm = t.zoneNames?.landmarks || 'Marile Orașe';
    return `9. ${t.selectZone}: ${g}, ${eu}, ${na}, ${lm}!`;
  }, [t]);

  const startBtnTourStepText = useMemo(() => {
    return `10. ${t.startGame}!`;
  }, [t]);

  // Parse the presentation speech in the currently selected language into:
  // 0: Intro
  // 1..8: Each of the 8 hiding spot categories
  // 9 ('zone'): Selectează Zona de Joc (Poza 3)
  // 10 ('start_btn'): Start Joc (Ascunde-l pe ZAPI) (Poza 4)
  const tourSegments = useMemo(
    () =>
      parseZapiPresentationSegments(
        t.zapiCategoriesPresentationSpeech,
        zoneTourStepText,
        startBtnTourStepText
      ),
    [t.zapiCategoriesPresentationSpeech, zoneTourStepText, startBtnTourStepText]
  );

  const firstCategoryStartRatio = useMemo(() => {
    const firstCat = tourSegments.find((s) => s.id !== 'intro');
    return firstCat ? firstCat.startRatio : 0.11;
  }, [tourSegments]);

  const getZoneExplanationText = (zoneId: string): string => {
    const zoneLabel = t.zoneNames?.[zoneId] || zoneId;
    if (currentLanguage.code === 'ro') {
      if (zoneId === 'global') {
        return 'Global (Toată Lumea): Mă pot ascunde oriunde pe glob, pe toate continentele!';
      }
      if (zoneId === 'europe') {
        return 'Doar Europa: Mă voi ascunde într-un loc fascinant din Europa!';
      }
      if (zoneId === 'north_america') {
        return 'America de Nord: Mă voi ascunde în Statele Unite, Canada sau America Centrală!';
      }
      if (zoneId === 'landmarks') {
        return 'Marile Orașe ale Lumii: Mă voi ascunde într-o metropolă celebră de pe glob!';
      }
    } else if (currentLanguage.code === 'en') {
      if (zoneId === 'global') {
        return 'Global (Anywhere): I can hide on any continent across the globe!';
      }
      if (zoneId === 'europe') {
        return 'Europe Only: I will hide in a fascinating location in Europe!';
      }
      if (zoneId === 'north_america') {
        return 'North America: I will hide in the United States, Canada, or Central America!';
      }
      if (zoneId === 'landmarks') {
        return 'Major World Cities: I will hide in a famous metropolis around the globe!';
      }
    }
    return `${t.selectZone}: ${zoneLabel}!`;
  };

  // Automatically start the ZAPI Fairy Tour when entering the waiting screen or switching languages.
  // If skipSelfIntroInWaiting is true (e.g., player returned to change category after playing rounds),
  // start DIRECTLY at Category 1 without repeating "Bun venit... Eu sunt ZAPI!"
  useEffect(() => {
    if (isJoinedOrInRoom && gameState?.status === 'waiting') {
      setManualSpotlight(null);
      const startRatio = skipSelfIntroInWaiting
        ? firstCategoryStartRatio + 0.002
        : 0.008;
      setOverallTourProgress(startRatio);
      setIsTourActive(true);
      setTourRunId((prev) => prev + 1);
    } else {
      setIsTourActive(false);
      setManualSpotlight(null);
    }
  }, [
    isJoinedOrInRoom,
    gameState?.status,
    currentLanguage.code,
    skipSelfIntroInWaiting,
    firstCategoryStartRatio,
  ]);

  // Synchronize manualSpotlight (when player taps a Category in Poza 2 or a Zone in Poza 3) with spoken audio
  useEffect(() => {
    if (!manualSpotlight) return;

    let voiceStartedAt: number | null = null;
    const interval = window.setInterval(() => {
      const now = performance.now();
      const elapsed = now - manualSpotlight.startedAt;
      const audio = getSharedAudioElement();

      if (isVoiceEnabled && audio) {
        const playing = isCurrentAudioActivelyPlaying();
        const ended = hasCurrentAudioEnded();

        if (playing && audio.currentTime >= 0.02) {
          if (voiceStartedAt === null) voiceStartedAt = now;
          if (Number.isFinite(audio.duration) && audio.duration > 0.8) {
            const r = Math.min(1, audio.currentTime / audio.duration);
            setManualProgress(Math.max(0.06, r));
            return;
          }
        }
        if (voiceStartedAt !== null && ended) {
          setManualProgress(1);
          window.setTimeout(() => {
            setManualSpotlight((prev) =>
              prev && prev.startedAt === manualSpotlight.startedAt ? null : prev
            );
          }, 650);
          return;
        }
      }

      const fallbackRatio = Math.min(1, elapsed / manualSpotlight.durationMs);
      setManualProgress(Math.max(0.06, fallbackRatio));
      if (elapsed >= manualSpotlight.durationMs + 800) {
        setManualSpotlight((prev) =>
          prev && prev.startedAt === manualSpotlight.startedAt ? null : prev
        );
      }
    }, 50);

    return () => clearInterval(interval);
  }, [manualSpotlight, isVoiceEnabled]);

  // Synchronize the Fairy Tour progress with the real spoken audio (plus smooth 60s fallback timer)
  useEffect(() => {
    if (!isTourActive || gameState?.status !== 'waiting') return;

    const mountedAt = performance.now();
    let voiceStartedAt: number | null = null;
    // Full playful fairy intro speech duration (Intro + 8 Categories + Zone + Start Game) is ~58-62 seconds
    const estimatedDurationMs = 60000;
    const minRatio = skipSelfIntroInWaiting
      ? firstCategoryStartRatio + 0.002
      : 0.008;

    const interval = window.setInterval(() => {
      const now = performance.now();
      const audio = getSharedAudioElement();

      if (isVoiceEnabled && audio) {
        const currentAudioPlaying = isCurrentAudioActivelyPlaying();
        const currentAudioFinished = hasCurrentAudioEnded();

        if (currentAudioPlaying && audio.currentTime >= 0.02) {
          if (voiceStartedAt === null) {
            voiceStartedAt = now;
          }
          if (Number.isFinite(audio.duration) && audio.duration > 5) {
            // 1:1 exact sync with ZAPI's spoken audio duration so she never jumps ahead!
            const rawRatio = Math.min(1, audio.currentTime / audio.duration);
            const audioRatio = Math.max(minRatio, rawRatio);
            setOverallTourProgress(audioRatio);
            if (audioRatio >= 0.998) {
              setIsTourActive(false);
            }
            return;
          }
          const sinceVoiceStart = now - voiceStartedAt;
          const fallbackRatio = Math.min(
            1,
            minRatio + (sinceVoiceStart / estimatedDurationMs) * (1 - minRatio)
          );
          setOverallTourProgress(fallbackRatio);
          if (fallbackRatio >= 1) {
            setIsTourActive(false);
          }
          return;
        }

        if (voiceStartedAt !== null && currentAudioFinished) {
          setOverallTourProgress(1);
          setIsTourActive(false);
          return;
        }

        // Hold at the opening words while audio is loading/buffering (up to 6.5s max)
        // so the written words and categories never race ahead of ZAPI's voice!
        if (voiceStartedAt === null && now - mountedAt < 6500) {
          setOverallTourProgress(minRatio);
          return;
        }

        if (voiceStartedAt === null) {
          voiceStartedAt = now;
        }
        const elapsedFallback = now - voiceStartedAt;
        const ratio = Math.min(
          1,
          minRatio + (elapsedFallback / estimatedDurationMs) * (1 - minRatio)
        );
        setOverallTourProgress(ratio);
        if (ratio >= 1) {
          setIsTourActive(false);
        }
        return;
      }

      // Muted mode fallback progression (~60 seconds total)
      const elapsed = now - mountedAt;
      const ratio = Math.min(
        1,
        minRatio + (elapsed / estimatedDurationMs) * (1 - minRatio)
      );
      setOverallTourProgress(ratio);
      if (ratio >= 1) {
        setIsTourActive(false);
      }
    }, 45);

    return () => clearInterval(interval);
  }, [
    isTourActive,
    tourRunId,
    gameState?.status,
    isVoiceEnabled,
    skipSelfIntroInWaiting,
    firstCategoryStartRatio,
  ]);

  // Determine which segment (Intro, Category 1..8, Zone, or Start Game button) ZAPI is currently touching & speaking
  const activeSegmentInfo = useMemo(() => {
    if (manualSpotlight) {
      return {
        segment: {
          id: manualSpotlight.id as any,
          categoryId: manualSpotlight.categoryId,
          text: manualSpotlight.text,
          startRatio: 0,
          endRatio: 1,
        },
        localProgress: manualProgress,
      };
    }

    if (!isTourActive || tourSegments.length === 0 || overallTourProgress >= 1) {
      return null;
    }
    let found =
      tourSegments.find(
        (seg) =>
          overallTourProgress >= seg.startRatio &&
          overallTourProgress < seg.endRatio
      ) || tourSegments[tourSegments.length - 1];

    // If returning to change category after playing rounds, NEVER show segment 'intro' ("Eu sunt ZAPI...") — go straight to Category 1!
    if (skipSelfIntroInWaiting && found?.id === 'intro' && tourSegments.length > 1) {
      found = tourSegments[1];
    }

    if (!found) return null;
    const span = Math.max(0.01, found.endRatio - found.startRatio);
    const localProgress = Math.max(
      0,
      Math.min(1, (overallTourProgress - found.startRatio) / span)
    );
    return {
      segment: found,
      localProgress,
    };
  }, [
    manualSpotlight,
    manualProgress,
    isTourActive,
    tourSegments,
    overallTourProgress,
    skipSelfIntroInWaiting,
  ]);

  // Smoothly scroll the phone/desktop screen so the exact element ZAPI is currently illuminating & explaining is centered in view!
  useEffect(() => {
    const seg = activeSegmentInfo?.segment;
    if (!seg) return;

    const scrollTargetIntoView = () => {
      let targetEl: HTMLElement | null = null;
      if (seg.id === 'intro') {
        targetEl = introBoxRef.current;
      } else if (seg.categoryId) {
        targetEl = categoryCardRefs.current[seg.categoryId] || null;
      } else if (seg.id === 'zone') {
        targetEl = zoneBoxRef.current;
      } else if (seg.id === 'start_btn') {
        targetEl = startBtnRef.current;
      }

      if (!targetEl) return;

      const container = sidebarScrollContainerRef.current;
      if (container) {
        const containerRect = container.getBoundingClientRect();
        const targetRect = targetEl.getBoundingClientRect();
        const currentScrollTop = container.scrollTop;
        const offsetInsideContainer = targetRect.top - containerRect.top;
        const desiredTop =
          seg.id === 'intro'
            ? 0
            : Math.max(
                0,
                currentScrollTop +
                  offsetInsideContainer -
                  containerRect.height * 0.28
              );
        container.scrollTo({
          top: desiredTop,
          behavior: 'smooth',
        });
      } else {
        targetEl.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }
    };

    scrollTargetIntoView();
    const timer = window.setTimeout(scrollTargetIntoView, 160);
    return () => clearTimeout(timer);
  }, [
    activeSegmentInfo?.segment.id,
    activeSegmentInfo?.segment.categoryId,
    manualSpotlight?.startedAt,
  ]);

  const handleSelectCategoryCard = (catId: string, labelText: string, descText: string) => {
    if (!isCategoryAllowed(catId)) {
      // Frozen for current tier — open BABEL.TRAVEL / PRO £5/month modal
      onResetKey?.();
      return;
    }
    setIsTourActive(false);
    setCategory(catId);
    setManualSpotlight({
      id: catId,
      categoryId: catId,
      text: `${labelText}. ${descText}`,
      badge: labelText,
      startedAt: performance.now(),
      durationMs: 5600,
    });
    setManualProgress(0.06);
  };

  const handleSelectZoneOption = (newZoneId: string) => {
    if (!isZoneAllowed(newZoneId)) {
      // Frozen for current tier — open BABEL.TRAVEL / PRO £5/month modal
      onResetKey?.();
      return;
    }
    setIsTourActive(false);
    setZone(newZoneId);
    const zoneLabel = t.zoneNames?.[newZoneId] || newZoneId;
    setManualSpotlight({
      id: 'zone',
      categoryId: null,
      text: getZoneExplanationText(newZoneId),
      badge: zoneLabel,
      startedAt: performance.now(),
      durationMs: 5200,
    });
    setManualProgress(0.06);
  };

  const handleReplayFairyPresentation = () => {
    setManualSpotlight(null);
    speakCategoriesPresentation();
    setOverallTourProgress(
      skipSelfIntroInWaiting ? firstCategoryStartRatio + 0.002 : 0.008
    );
    setIsTourActive(true);
    setTourRunId((prev) => prev + 1);
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();

    const generatedName = generateName();
    const success = await joinGame(generatedName);
    if (success) {
      setHasJoined(true);
    }
  };

  const currentPlayer = gameState?.players[playerId || ''];
  const guesses = currentPlayer?.guesses || [];
  const guessesLeft = Math.max(0, maxGuessesPerRound - guesses.length);
  const nextPinNumber = Math.min(maxGuessesPerRound, guesses.length + 1);
  const nextPinColorClass =
    guesses.length === 0
      ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400 text-white'
      : guesses.length === 1
      ? 'bg-blue-600 hover:bg-blue-500 border-blue-400 text-white'
      : 'bg-red-600 hover:bg-red-500 border-red-400 text-white';

  const activeCategory =
    LOCATION_CATEGORIES.find((c) => c.id === (gameState?.categoryId || 'all')) ||
    LOCATION_CATEGORIES[0];
  const activeCategoryLabel =
    t.categories?.[activeCategory.id]?.label || activeCategory.labelRo;

  const showStreetView =
    gameState && (gameState.status === 'seeking' || gameState.status === 'finished');

  const isInMultiplayerRoom =
    Boolean(gameState?.roomId) && gameState?.roomId !== 'local_game';

  const winningPin = getWinningPinSummary(guesses);
  const finalBestKm =
    winningPin !== null
      ? winningPin.bestDistanceKm
      : currentPlayer?.score !== undefined && currentPlayer.score !== Infinity
      ? Math.round(currentPlayer.score)
      : null;

  const roundPoints =
    lastRoundPoints ?? currentPlayer?.points ?? winningPin?.points ?? 0;
  const isRo = currentLanguage.code === 'ro';

  return (
    <div
      dir={currentLanguage.dir || 'ltr'}
      className={`h-full flex flex-col transition-colors duration-200 ${
        isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* Desktop Header */}
      <div
        className={`hidden md:flex items-center justify-between gap-2 p-4 lg:p-5 border-b transition-colors ${
          isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80'
        }`}
      >
        <div>
          <h1
            className={`text-xl lg:text-2xl font-extrabold tracking-tight flex items-center gap-2 font-display whitespace-nowrap ${
              isDarkMode ? 'text-white' : 'text-slate-900'
            }`}
          >
            <MapPin className="text-blue-500 w-6 h-6 shrink-0" />
            BABEL SEEKER
          </h1>
          <div
            className={`flex items-center gap-2 text-xs mt-1 font-mono tabular-nums ${
              isDarkMode ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            <span>
              {t.round} {gameState?.round || 1}
            </span>
            {isInMultiplayerRoom && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-400 font-bold">
                  {gameState?.roomId}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="text-amber-400 font-extrabold flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>
                {totalPoints.toLocaleString()} {t.pointsUnit}
              </span>
            </span>
          </div>
        </div>

        {/* Clean Menu Button (opens Settings, Multiplayer Rooms/Teams, Social Share, BABEL.TRAVEL) */}
        <button
          type="button"
          onClick={() => openMenuTab('settings')}
          className={`min-h-[38px] px-3.5 py-2 text-xs font-bold border rounded-xl transition-colors flex items-center gap-2 shrink-0 cursor-pointer ${
            isDarkMode
              ? 'bg-slate-800 border-slate-700 text-slate-200 hover:text-white hover:bg-slate-700'
              : 'bg-slate-100 border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-200'
          }`}
          title="Meniu Setări, Echipe & Distribuire"
        >
          <Settings className="w-4 h-4 text-blue-500" />
          <span>Meniu</span>
        </button>
      </div>

      {/* Game Status Banner */}
      {gameState && gameState.status !== 'waiting' && (
        <div
          className={`px-5 py-4 text-white transition-colors duration-300 shrink-0
            ${gameState?.status === 'hiding' ? 'bg-amber-600' : ''}
            ${gameState?.status === 'seeking' ? 'bg-blue-600' : ''}
            ${gameState?.status === 'finished' ? 'bg-emerald-600' : ''}
          `}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {gameState?.status === 'hiding' && (
                <>
                  <Eye className="w-6 h-6 text-white shrink-0" strokeWidth={1.75} />
                  <div>
                    <div className="leading-tight text-base font-bold">{t.hidingTitle}</div>
                    <div className="text-xs text-amber-100 mt-0.5">{t.hidingSub}</div>
                  </div>
                </>
              )}
              {gameState?.status === 'seeking' && (
                <>
                  <Target className="w-6 h-6 text-white shrink-0" strokeWidth={1.75} />
                  <div>
                    <div className="leading-tight text-base font-bold">{t.seekingTitle}</div>
                    <div className="text-xs text-blue-100 mt-0.5 font-mono tabular-nums">
                      {t.guessesLeft(guessesLeft)} · {activeCategory.icon} {activeCategoryLabel}
                    </div>
                  </div>
                </>
              )}
              {gameState?.status === 'finished' && (
                <>
                  <Trophy className="w-6 h-6 text-amber-300 shrink-0" strokeWidth={1.75} />
                  <div>
                    <div className="leading-tight text-base font-bold flex items-center gap-1.5 flex-wrap">
                      <span>{t.finishedTitle}</span>
                      {winningPin && (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-black">
                          🏆 Pin #{winningPin.winningPinNumber}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-emerald-100 mt-0.5 font-mono tabular-nums">
                      {finalBestKm !== null ? `${finalBestKm.toLocaleString()} km` : '—'} · +
                      {roundPoints.toLocaleString()} {t.pointsUnit} · Total:{' '}
                      {totalPoints.toLocaleString()} {t.pointsUnit}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div
        ref={sidebarScrollContainerRef}
        className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 scroll-smooth"
      >
        {/* Join Form */}
        {!isJoinedOrInRoom && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-3"
          >
            <form
              onSubmit={handleJoin}
              className={`p-5 rounded-2xl border transition-colors ${
                isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80'
              }`}
            >
              {/* ZAPI Storybook Fairy Header on Join Card */}
              <div className="flex items-center gap-3 mb-4 p-3.5 rounded-2xl bg-gradient-to-r from-emerald-950/90 via-slate-900 to-amber-950/75 border border-amber-400/50 shadow-[0_0_25px_rgba(16,185,129,0.25)]">
                <ZapiFairyAvatar size="lg" mode="glide-wink" isSpeaking={false} />
                <div className="min-w-0 flex-1">
                  <h2 className="font-extrabold font-display text-lg sm:text-xl leading-tight text-white">
                    {t.joinTitle}
                  </h2>
                  <span className="text-xs font-bold text-emerald-300 block mt-0.5">
                    {currentLanguage.flag} {currentLanguage.nativeName}
                  </span>
                </div>
              </div>

              <p
                className={`text-sm mb-4 leading-relaxed ${
                  isDarkMode ? 'text-slate-300' : 'text-slate-600'
                }`}
              >
                {t.joinDesc}
              </p>

              <div className="mb-4">
                <label
                  className={`block text-xs font-bold mb-1.5 flex items-center gap-1.5 ${
                    isDarkMode ? 'text-slate-300' : 'text-slate-700'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5 text-blue-500" />
                  <span>
                    ZAPI ({t.voiceLabel}): {currentLanguage.flag} {currentLanguage.nativeName}
                  </span>
                </label>
                <select
                  value={currentLanguage.code}
                  onChange={(e) => setLanguage(e.target.value)}
                  aria-label="Select Language"
                  className={`w-full min-h-[40px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
                    isDarkMode
                      ? 'bg-slate-950 border-slate-700 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option translate="no" key={lang.code} value={lang.code}>
                      {lang.flag} {lang.nativeName} ({new Intl.DisplayNames([currentLanguage.bcp47], { type: 'language' }).of(lang.code)})
                    </option>
                  ))}
                </select>
                <PreviewLanguageNotice />
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3.5 px-6 rounded-xl transition-colors active:scale-[0.99] flex items-center justify-center gap-2 whitespace-nowrap shadow-lg cursor-pointer"
              >
                <Target className="w-5 h-5" />
                {t.joinBtn}
              </button>
            </form>

            {/* Button to open Multiplayer Rooms / Teams in the Menu */}
            <button
              type="button"
              onClick={() => openMenuTab('rooms')}
              className={`w-full min-h-[44px] py-2.5 px-4 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                isDarkMode
                  ? 'bg-slate-900 border-slate-800 text-emerald-400 hover:bg-slate-800'
                  : 'bg-white border-slate-200 text-emerald-700 hover:bg-slate-100'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Camere Live &amp; Echipe (1v1, 2v2, Grup) — în Meniu</span>
            </button>
          </motion.div>
        )}

        {/* Waiting State: Category List + Zone Selector + Start Joc with ZAPI 3D Storybook Fairy & Illuminated Edges! */}
        {isJoinedOrInRoom && gameState?.status === 'waiting' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {/* Mode Banner: Free Demo vs BABEL.TRAVEL Member vs Administrator */}
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border bg-slate-900/90 border-slate-800 text-xs">
              {BETA_FULL_ACCESS ? (
                <span className="font-bold text-emerald-300">Beta gratuită · Toate categoriile și zonele · 3 pinuri</span>
              ) : isAdmin ? (
                <div className="flex items-center gap-1.5 text-emerald-400 font-extrabold">
                  <Shield className="w-4 h-4 shrink-0" />
                  <span>MOD ADMINISTRATOR (Fără Limite · 3 Pinuri)</span>
                </div>
              ) : isUnlocked ? (
                <div className="flex items-center gap-1.5 text-emerald-400 font-extrabold truncate">
                  <span>✅</span>
                  <span className="truncate">
                    CONT BABEL.TRAVEL ({babelUser?.name || 'Activ'} · Deblocat)
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-amber-300 font-extrabold">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>VARIANTA DEMO FREE (2 Categorii · 1 Pin)</span>
                </div>
              )}
              {!BETA_FULL_ACCESS && <button
                type="button"
                onClick={() => onResetKey?.()}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer shrink-0 ${
                  isUnlocked
                    ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300 hover:bg-emerald-600/30'
                    : 'bg-amber-500 hover:bg-amber-400 border-amber-300 text-slate-950'
                }`}
              >
                {isAdmin
                  ? '⚙️ Panou Admin'
                  : isUnlocked
                  ? '👤 Cont BABEL.TRAVEL'
                  : '🔑 Logare BABEL.TRAVEL'}
              </button>}
            </div>

            {/* Quick Button to Open Multiplayer Rooms & Teams in Menu */}
            <button
              type="button"
              onClick={() => openMenuTab('rooms')}
              className={`w-full min-h-[42px] py-2.5 px-4 rounded-xl border text-xs font-extrabold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                isInMultiplayerRoom
                  ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                  : isDarkMode
                  ? 'bg-slate-900 border-slate-800 text-blue-400 hover:bg-slate-800'
                  : 'bg-white border-slate-200 text-blue-700 hover:bg-slate-100'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <Users className="w-4 h-4 shrink-0" />
                <span>
                  {isInMultiplayerRoom
                    ? `Cameră Activă: ${gameState.roomId}`
                    : 'Joacă pe Echipe / Camere Live (1v1, 2v2, Grup)'}
                </span>
              </span>
              <span className="px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] shrink-0">
                Meniu
              </span>
            </button>

            {/* Category Menu with ZAPI Peter Pan Fairy + Comic-Strip Speech Bubble */}
            <div
              className={`p-4 rounded-2xl border transition-colors space-y-3 ${
                isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80'
              }`}
            >
              {/* Header + Language Selector + Replay ZAPI Fairy Button */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label
                  className={`text-xs sm:text-sm font-bold flex items-center gap-2 ${
                    isDarkMode ? 'text-slate-100' : 'text-slate-800'
                  }`}
                >
                  <Compass className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{t.categoryMenuTitle}</span>
                </label>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleReplayFairyPresentation}
                    className="min-h-[30px] px-2.5 py-1 rounded-xl bg-gradient-to-r from-emerald-600 to-amber-500 hover:from-emerald-500 hover:to-amber-400 text-slate-950 text-[11px] font-black flex items-center gap-1 shadow-sm transition-all cursor-pointer"
                    title={t.listenCategoriesBtn}
                  >
                    <span>🪄 ZAPI</span>
                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={toggleVoice}
                    className={`p-1.5 rounded-xl border transition-colors cursor-pointer ${
                      isVoiceEnabled
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : isDarkMode
                        ? 'bg-slate-800 border-slate-700 text-slate-400'
                        : 'bg-white border-slate-300 text-slate-500'
                    }`}
                    title={t.voiceLabel}
                  >
                    {isVoiceEnabled ? (
                      <Volume2 className="w-3.5 h-3.5" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Compact Language Selector so ZAPI speaks & writes in the selected language */}
              <div className="flex flex-col items-stretch gap-2">
                <select
                  value={currentLanguage.code}
                  onChange={(e) => setLanguage(e.target.value)}
                  aria-label="Change ZAPI Language"
                  className={`w-full min-h-[36px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
                    isDarkMode
                      ? 'bg-slate-950 border-slate-700 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option translate="no" key={lang.code} value={lang.code}>
                      {lang.flag} {lang.nativeName} ({new Intl.DisplayNames([currentLanguage.bcp47], { type: 'language' }).of(lang.code)})
                    </option>
                  ))}
                </select>
                <PreviewLanguageNotice />
              </div>

              {/* Magical Illuminated Perimeter Keyframes when ZAPI touches a box with her magic wand */}
              <style>{`
                @keyframes zapiWandBorderGlowPulse {
                  0%, 100% {
                    box-shadow: 0 0 18px rgba(251, 191, 36, 0.85), 0 0 36px rgba(16, 185, 129, 0.65), inset 0 0 16px rgba(251, 191, 36, 0.45);
                    border-color: #FDE047;
                  }
                  50% {
                    box-shadow: 0 0 30px rgba(254, 240, 138, 1), 0 0 55px rgba(52, 211, 153, 0.9), inset 0 0 26px rgba(251, 191, 36, 0.7);
                    border-color: #FFFFFF;
                  }
                }
                @keyframes zapiPerimeterSweep {
                  0% { background-position: 0% 50%; }
                  50% { background-position: 100% 50%; }
                  100% { background-position: 0% 50%; }
                }
                .zapi-wand-illuminated-card {
                  background-image: linear-gradient(135deg, rgba(6, 78, 59, 0.92), rgba(15, 23, 42, 0.96), rgba(120, 53, 15, 0.85));
                  border: 2.5px solid #FDE047 !important;
                  animation: zapiWandBorderGlowPulse 1.1s ease-in-out infinite;
                }
                .zapi-wand-perimeter-ring {
                  background: linear-gradient(90deg, #FDE047, #34D399, #FFFFFF, #F59E0B, #6EE7B7, #FDE047);
                  background-size: 300% 300%;
                  animation: zapiPerimeterSweep 2s linear infinite;
                }
              `}</style>

              {/* STEP 0: ZAPI's Magical Storybook Fairy Entrance ("Bun venit în Babel Seeker! Eu sunt ZAPI! Iată categoriile în care mă pot ascunde:") */}
              {activeSegmentInfo &&
                activeSegmentInfo.segment.id === 'intro' && (
                  <div
                    ref={introBoxRef}
                    className="zapi-wand-illuminated-card p-2.5 rounded-2xl flex items-center gap-2 transition-all duration-200"
                  >
                    <ZapiFairyAvatar
                      size="md"
                      mode="glide-wink"
                      wandDirection="right"
                      isSpeaking={activeSegmentInfo.localProgress < 0.9}
                      wandTouchTrigger="intro"
                    />
                    <ComicSpeechRectangle
                      text={activeSegmentInfo.segment.text}
                      progress={activeSegmentInfo.localProgress}
                      tailPosition="left"
                      badgeText={`ZAPI · ${currentLanguage.flag} ${currentLanguage.nativeName}`}
                    />
                  </div>
                )}

              {/* STEPS 1..8 (Poza 1): Category List
                  - During ZAPI's presentation, ZAPI touches and illuminates each category card.
                  - After ZAPI's presentation, in Free Demo mode (!isAdmin), ONLY 'historical' (Locuri Istorice & Antice)
                    and 'abandoned_mystery' (Buncăre, Orașe Fantomă & Mistere) remain active! All other categories are frozen (🔒). */}
              <div className="grid grid-cols-1 gap-2.5">
                {LOCATION_CATEGORIES.map((cat) => {
                  const isSelected = (gameState.categoryId || 'historical') === cat.id;
                  const catTrans = t.categories?.[cat.id];
                  const labelText = catTrans?.label || cat.labelRo;
                  const descText = catTrans?.desc || cat.descRo;

                  const isFairyTouchingThisCategory =
                    activeSegmentInfo?.segment.categoryId === cat.id;

                  const isAllowedInDemo = DEMO_ALLOWED_CATEGORIES.includes(cat.id);
                  const isBabelBonusCat = BABEL_MEMBER_BONUS_CATEGORIES.includes(cat.id);
                  const isAllowedForCurrentUser = isCategoryAllowed(cat.id);
                  // Frozen after presentation if not allowed for current tier
                  const isFrozenInDemo =
                    !isAllowedForCurrentUser && !isFairyTouchingThisCategory;

                  return (
                    <div
                      key={cat.id}
                      ref={(el) => {
                        categoryCardRefs.current[cat.id] = el;
                      }}
                      className="relative"
                    >
                      {/* Glowing Illuminated Perimeter Wrapper when ZAPI touches this Category Card with her Wand! */}
                      <div
                        className={`relative rounded-xl transition-all duration-200 ${
                          isFairyTouchingThisCategory
                            ? 'p-[2.5px] zapi-wand-perimeter-ring shadow-[0_0_28px_rgba(251,191,36,0.9),0_0_48px_rgba(16,185,129,0.65)]'
                            : ''
                        }`}
                      >
                        {/* Corner Magic Sparks along the illuminated border edges */}
                        {isFairyTouchingThisCategory && (
                          <>
                            <span className="pointer-events-none absolute -top-2 -left-1.5 z-20 text-xs animate-ping">
                              ✨
                            </span>
                            <span className="pointer-events-none absolute -top-2 -right-1.5 z-20 text-xs animate-pulse">
                              ✦
                            </span>
                            <span className="pointer-events-none absolute -bottom-2 -right-1.5 z-20 text-xs animate-bounce">
                              ✨
                            </span>
                          </>
                        )}

                        <button
                          type="button"
                          data-testid={`category-${cat.id}`}
                          aria-pressed={isSelected}
                          onClick={() =>
                            handleSelectCategoryCard(cat.id, labelText, descText)
                          }
                          className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-start gap-2.5 cursor-pointer ${
                            isFairyTouchingThisCategory
                              ? 'zapi-wand-illuminated-card text-white'
                              : isFrozenInDemo
                              ? isDarkMode
                                ? 'bg-slate-950/45 border-slate-800/60 text-slate-500 opacity-55 hover:opacity-75'
                                : 'bg-slate-100/70 border-slate-200 text-slate-400 opacity-60'
                              : isSelected
                              ? 'bg-blue-600/20 border-blue-500 text-white shadow-sm ring-1 ring-blue-500/50'
                              : isDarkMode
                              ? 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-700'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span className="text-lg leading-none mt-0.5 shrink-0">
                            {isFrozenInDemo ? '🔒' : cat.icon}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-xs font-extrabold leading-tight flex items-center justify-between gap-1.5 ${
                                isFairyTouchingThisCategory
                                  ? 'text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.8)]'
                                  : isFrozenInDemo
                                  ? 'text-slate-400'
                                  : isSelected
                                  ? isDarkMode
                                    ? 'text-blue-300'
                                    : 'text-blue-700'
                                  : isDarkMode
                                  ? 'text-white'
                                  : 'text-slate-900'
                              }`}
                            >
                              <span className="truncate">{labelText}</span>
                              {isFairyTouchingThisCategory ? (
                                <span className="text-amber-200 animate-pulse text-xs shrink-0">
                                  🪄✨
                                </span>
                              ) : isFrozenInDemo && isBabelBonusCat && !isBabelMember ? (
                                <span className="px-1.5 py-0.5 rounded bg-blue-950/80 border border-blue-500/50 text-[9px] font-mono text-blue-300 shrink-0">
                                  🎁 CONT BABEL.TRAVEL
                                </span>
                              ) : isFrozenInDemo ? (
                                <span className="px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-500/50 text-[9px] font-mono text-amber-300 shrink-0">
                                  👑 PRO £5/lună
                                </span>
                              ) : isBabelBonusCat && isBabelMember && !isProSubscriber ? (
                                <span className="px-1.5 py-0.5 rounded bg-blue-500/20 border border-blue-400/50 text-[9px] font-mono text-blue-300 shrink-0">
                                  ✓ MEMBRU BABEL.TRAVEL
                                </span>
                              ) : !isUnlocked && isAllowedInDemo ? (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-[9px] font-mono text-emerald-300 shrink-0">
                                  FREE DEMO
                                </span>
                              ) : null}
                            </div>
                            <div
                              className={`text-[11px] leading-snug mt-0.5 ${
                                isFairyTouchingThisCategory
                                  ? 'text-emerald-100 font-medium'
                                  : isFrozenInDemo
                                  ? 'text-slate-500'
                                  : isDarkMode
                                  ? 'text-slate-400'
                                  : 'text-slate-500'
                              }`}
                            >
                              {descText}
                            </div>
                          </div>
                        </button>
                      </div>

                      {/* ZAPI Free-Floating Storybook Fairy touching the Category with her Wand + Synchronized Lip-Sync + Comic Speech Rectangle! */}
                      {isFairyTouchingThisCategory && activeSegmentInfo && (
                        <div className="pt-2 pb-1 px-0.5 flex items-center gap-1.5 transition-all duration-200">
                          <ZapiFairyAvatar
                            size="sm"
                            mode="wand-touch"
                            wandDirection="right"
                            isSpeaking={activeSegmentInfo.localProgress < 0.9}
                            wandTouchTrigger={cat.id}
                          />
                          <ComicSpeechRectangle
                            text={activeSegmentInfo.segment.text}
                            progress={activeSegmentInfo.localProgress}
                            tailPosition="left"
                            badgeText={labelText}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* STEP 9 (Poza 2): Zone / Continent Selector — In Free Demo mode, ONLY 'landmarks' (Marile Orașe ale Lumii) is unlocked! */}
            <div ref={zoneBoxRef} className="relative">
              <div
                className={`relative rounded-2xl transition-all duration-200 ${
                  activeSegmentInfo?.segment.id === 'zone'
                    ? 'p-[2.5px] zapi-wand-perimeter-ring shadow-[0_0_28px_rgba(251,191,36,0.9),0_0_48px_rgba(16,185,129,0.65)]'
                    : ''
                }`}
              >
                {activeSegmentInfo?.segment.id === 'zone' && (
                  <>
                    <span className="pointer-events-none absolute -top-2 -left-1.5 z-20 text-xs animate-ping">
                      ✨
                    </span>
                    <span className="pointer-events-none absolute -top-2 -right-1.5 z-20 text-xs animate-pulse">
                      ✦
                    </span>
                    <span className="pointer-events-none absolute -bottom-2 -right-1.5 z-20 text-xs animate-bounce">
                      ✨
                    </span>
                  </>
                )}

                <div
                  className={`p-4 rounded-2xl border transition-all space-y-2.5 ${
                    activeSegmentInfo?.segment.id === 'zone'
                      ? 'zapi-wand-illuminated-card text-white'
                      : isDarkMode
                      ? 'bg-slate-900 border-slate-800'
                      : 'bg-white border-slate-200/80'
                  }`}
                >
                  <label
                    className={`block text-xs sm:text-sm font-bold flex items-center justify-between gap-2 ${
                      activeSegmentInfo?.segment.id === 'zone'
                        ? 'text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.8)]'
                        : isDarkMode
                        ? 'text-slate-200'
                        : 'text-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Globe className="w-4 h-4 text-blue-400 shrink-0" />
                      <span>{t.selectZone}</span>
                      {activeSegmentInfo?.segment.id === 'zone' && (
                        <span className="text-amber-200 animate-pulse text-xs">
                          🪄✨
                        </span>
                      )}
                    </span>
                    {!isUnlocked && (
                      <span className="text-[10px] font-mono text-emerald-400">
                        DEMO: Marile Orașe
                      </span>
                    )}
                  </label>

                  {/* Interactive Clickable Zone Pills (Poza 2: In Free Demo, only 'landmarks' Marile Orașe is unlocked; others are frozen 🔒) */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {Object.values(ZONES).map((zone) => {
                      const isZoneSelected =
                        (gameState.zoneId || 'landmarks') === zone.id;
                      const zoneLabel = t.zoneNames[zone.id] || zone.name;
                      const isZoneAllowedForUser = isZoneAllowed(zone.id);
                      const isZoneFrozen =
                        !isZoneAllowedForUser &&
                        activeSegmentInfo?.segment.id !== 'zone';

                      return (
                        <button
                          key={zone.id}
                          type="button"
                          onClick={() => handleSelectZoneOption(zone.id)}
                          className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-left text-xs font-extrabold transition-all cursor-pointer flex items-center justify-between gap-1.5 ${
                            isZoneFrozen
                              ? isDarkMode
                                ? 'bg-slate-950/40 border-slate-800/60 text-slate-500 opacity-55'
                                : 'bg-slate-100 border-slate-200 text-slate-400 opacity-60'
                              : isZoneSelected
                              ? 'bg-blue-600/30 border-amber-400 text-amber-200 ring-1 ring-amber-400/60 shadow-sm'
                              : isDarkMode || activeSegmentInfo?.segment.id === 'zone'
                              ? 'bg-slate-950/85 border-slate-700 text-slate-200 hover:border-amber-400/70'
                              : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 min-w-0">
                            <span className="shrink-0">
                              {isZoneFrozen
                                ? '🔒'
                                : zone.id === 'global'
                                ? '🌍'
                                : zone.id === 'europe'
                                ? '🇪🇺'
                                : zone.id === 'north_america'
                                ? '🌎'
                                : '🏙️'}
                            </span>
                            <span className="truncate">{zoneLabel}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <select
                    value={gameState.zoneId || 'landmarks'}
                    onChange={(e) => handleSelectZoneOption(e.target.value)}
                    className={`w-full min-h-[42px] px-3.5 py-2 border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-xs sm:text-sm font-semibold transition-colors ${
                      isDarkMode || activeSegmentInfo?.segment.id === 'zone'
                        ? 'bg-slate-950 border-slate-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    {Object.values(ZONES).map((zone) => {
                      const isAllowed = isZoneAllowed(zone.id);
                      return (
                        <option key={zone.id} value={zone.id} disabled={!isAllowed}>
                          {!isAllowed ? '🔒 ' : ''}
                          {t.zoneNames[zone.id] || zone.name}
                          {!isAllowed ? ' (PRO £5/lună)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* ZAPI appearing at Selectează Zona de Joc (during Intro Step 9 OR when user clicks any Zone in Poza 2!) */}
              {activeSegmentInfo?.segment.id === 'zone' && (
                <div className="pt-2 pb-1 px-0.5 flex items-center gap-1.5 transition-all duration-200">
                  <ZapiFairyAvatar
                    size="sm"
                    mode="wand-touch"
                    wandDirection="right"
                    isSpeaking={activeSegmentInfo.localProgress < 0.9}
                    wandTouchTrigger={`zone_${gameState.zoneId || 'landmarks'}`}
                  />
                  <ComicSpeechRectangle
                    text={activeSegmentInfo.segment.text}
                    progress={activeSegmentInfo.localProgress}
                    tailPosition="left"
                    badgeText={t.selectZone}
                  />
                </div>
              )}
            </div>

            {/* Poza 3: Mobile Controls & Joystick Preferences Card
                - In Free Demo mode (!isAdmin), ONLY "La Mijloc (Între Hărți)" and "Joystick în Stânga" are active; the other two are frozen (🔒).
                - When logged in as Administrator (isAdmin), all options + Map Position Swap are 100% unlocked! */}
            <div
              className={`p-3.5 rounded-2xl border transition-colors space-y-2.5 ${
                isDarkMode
                  ? 'bg-slate-900/95 border-slate-800 text-slate-100'
                  : 'bg-white border-slate-200/80 text-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold flex items-center gap-1.5 text-amber-400">
                  <span>🎮</span>
                  <span>
                    {currentLanguage.code === 'ro'
                      ? 'Poziție Butoane & Joystick (Telefon)'
                      : 'Buttons & Joystick Position (Phone)'}
                  </span>
                </span>
                {!isUnlocked && (
                  <span className="text-[10px] font-mono text-amber-300/90">
                    🔒 Fixat în Demo
                  </span>
                )}
              </div>

              {/* Choice 1: Buttons at Bottom vs Middle (Poza 3: In Demo, 'middle' is active and 'bottom' is frozen 🔒) */}
              <div className="space-y-1">
                <span className="text-[11px] font-bold opacity-80 block">
                  {currentLanguage.code === 'ro'
                    ? '1. Unde vrei butoanele de joc?'
                    : '1. Where do you want the game buttons?'}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isUnlocked) {
                        onResetKey?.();
                        return;
                      }
                      setMobileControlsPosition('bottom');
                    }}
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      !isUnlocked
                        ? isDarkMode
                          ? 'bg-slate-950/40 border-slate-800/60 text-slate-500 opacity-55'
                          : 'bg-slate-100 border-slate-200 text-slate-400 opacity-60'
                        : mobileControlsPosition === 'bottom'
                        ? 'bg-emerald-600 border-amber-300 text-white shadow-[0_0_12px_rgba(16,185,129,0.5)]'
                        : isDarkMode
                        ? 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{!isUnlocked ? '🔒' : '⬇️'}</span>
                    <span className="truncate">
                      {currentLanguage.code === 'ro' ? 'Jos (Sub Satelit)' : 'Bottom'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMobileControlsPosition('middle')}
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      mobileControlsPosition === 'middle'
                        ? 'bg-emerald-600 border-amber-300 text-white shadow-[0_0_12px_rgba(16,185,129,0.5)]'
                        : isDarkMode
                        ? 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>↕️</span>
                    <span className="truncate">
                      {currentLanguage.code === 'ro' ? 'La Mijloc (Între Hărți)' : 'Middle'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Choice 2: Joystick on Left vs Right (Poza 3: In Demo, 'left' is active and 'right' is frozen 🔒) */}
              <div className="space-y-1">
                <span className="text-[11px] font-bold opacity-80 block">
                  {currentLanguage.code === 'ro'
                    ? '2. Pe ce parte vrei Joystick-ul?'
                    : '2. Which side for the Joystick?'}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMobileJoystickSide('left')}
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      mobileJoystickSide === 'left'
                        ? 'bg-blue-600 border-amber-300 text-white shadow-[0_0_12px_rgba(59,130,246,0.5)]'
                        : isDarkMode
                        ? 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>👈</span>
                    <span className="truncate">
                      {currentLanguage.code === 'ro' ? 'Joystick în Stânga' : 'Left Side'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!isUnlocked) {
                        onResetKey?.();
                        return;
                      }
                      setMobileJoystickSide('right');
                    }}
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      !isUnlocked
                        ? isDarkMode
                          ? 'bg-slate-950/40 border-slate-800/60 text-slate-500 opacity-55'
                          : 'bg-slate-100 border-slate-200 text-slate-400 opacity-60'
                        : mobileJoystickSide === 'right'
                        ? 'bg-blue-600 border-amber-300 text-white shadow-[0_0_12px_rgba(59,130,246,0.5)]'
                        : isDarkMode
                        ? 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{!isUnlocked ? '🔒' : '👉'}</span>
                    <span className="truncate">
                      {currentLanguage.code === 'ro' ? 'Joystick în Dreapta' : 'Right Side'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Extra Administrator Control: Change Map Position (Harta Sus vs Harta Jos) */}
              {(isAdmin || BETA_FULL_ACCESS) && (
                <div className="space-y-1 pt-1 border-t border-slate-800">
                  <span className="text-[11px] font-bold text-emerald-400 block">
                    3. Poziție Hărți (Doar Administrator):
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSwapMapPosition(false)}
                      className={`min-h-[36px] px-2 py-1 rounded-xl border text-xs font-extrabold cursor-pointer ${
                        !swapMapPosition
                          ? 'bg-emerald-600 border-amber-300 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300'
                      }`}
                    >
                      🗺️ Harta Sus / Street Jos
                    </button>
                    <button
                      type="button"
                      onClick={() => setSwapMapPosition(true)}
                      className={`min-h-[36px] px-2 py-1 rounded-xl border text-xs font-extrabold cursor-pointer ${
                        swapMapPosition
                          ? 'bg-emerald-600 border-amber-300 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300'
                      }`}
                    >
                      🔄 Inversează Poziția Hărților
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* STEP 10 (Poza 4): Start Joc (Ascunde-l pe ZAPI) Button — Illuminated by ZAPI at the end of the intro telling the player where to press! */}
            <div ref={startBtnRef} className="relative pb-2">
              {activeSegmentInfo?.segment.id === 'start_btn' && (
                <div className="pb-2.5 px-0.5 flex items-center gap-1.5 transition-all duration-200">
                  <ZapiFairyAvatar
                    size="sm"
                    mode="wand-touch"
                    wandDirection="right"
                    isSpeaking={activeSegmentInfo.localProgress < 0.9}
                    wandTouchTrigger="start_btn"
                  />
                  <ComicSpeechRectangle
                    text={activeSegmentInfo.segment.text}
                    progress={activeSegmentInfo.localProgress}
                    tailPosition="left"
                    badgeText={t.startGame}
                  />
                </div>
              )}

              <div
                className={`relative rounded-2xl transition-all duration-200 ${
                  activeSegmentInfo?.segment.id === 'start_btn'
                    ? 'p-[3px] zapi-wand-perimeter-ring shadow-[0_0_32px_rgba(251,191,36,0.95),0_0_55px_rgba(16,185,129,0.75)]'
                    : ''
                }`}
              >
                {activeSegmentInfo?.segment.id === 'start_btn' && (
                  <>
                    <span className="pointer-events-none absolute -top-2.5 -left-1.5 z-20 text-sm animate-ping">
                      ✨
                    </span>
                    <span className="pointer-events-none absolute -top-2.5 -right-1.5 z-20 text-sm animate-pulse">
                      ✦
                    </span>
                    <span className="pointer-events-none absolute -bottom-2.5 -right-1.5 z-20 text-sm animate-bounce">
                      ✨
                    </span>
                  </>
                )}

                <button
                  type="button"
                  data-testid="game-start-button"
                  onClick={startGame}
                  className={`w-full min-h-[54px] font-extrabold py-4 px-5 rounded-2xl transition-all active:scale-[0.99] flex items-center justify-center gap-2 text-sm lg:text-base whitespace-nowrap cursor-pointer ${
                    activeSegmentInfo?.segment.id === 'start_btn'
                      ? 'zapi-wand-illuminated-card text-amber-200'
                      : isDarkMode
                      ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg'
                      : 'bg-slate-900 hover:bg-slate-800 text-white shadow-lg'
                  }`}
                >
                  <Target className="w-5 h-5 shrink-0 text-amber-300" />
                  <span>{t.startGame}</span>
                  {activeSegmentInfo?.segment.id === 'start_btn' && (
                    <span className="text-amber-200 animate-pulse">🪄✨</span>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Active Gameplay / Finished Card: ONLY Visual Clue (Street View), Pin Attempts #1/#2/#3, and Final Location Info (Photo 4) */}
        {showStreetView && (
          <div
            className={`p-4 rounded-2xl border space-y-3 transition-colors ${
              isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80'
            }`}
          >
            {/* Header: Indiciu Vizual + Progressive Timer + Attempts Used */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3
                className={`font-bold text-sm flex items-center gap-2 ${
                  isDarkMode ? 'text-white' : 'text-slate-900'
                }`}
              >
                <Compass className="w-4 h-4 text-blue-500 shrink-0" />
                <span>{mapMode === 'google' ? t.visualClueStreetView : t.visualCluePhotoSat}</span>
              </h3>
              <div className="flex items-center gap-1.5">
                {gameState.status === 'seeking' && !isInMultiplayerRoom && (
                  <span
                    className={`text-xs font-mono font-black tabular-nums px-2.5 py-1 rounded-lg border flex items-center gap-1 ${
                      roundTimeRemaining <= 10
                        ? 'bg-red-600 border-amber-300 text-white animate-pulse shadow-[0_0_14px_rgba(239,68,68,0.8)]'
                        : 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                    }`}
                    title={`${activeLevelSpec.englishBadgeTitle} · Max ${activeLevelSpec.maxDistanceKm} km`}
                  >
                    <span>⏱️ {roundTimeRemaining}s</span>
                    <span className="text-[10px] opacity-80">
                      /{roundDurationSeconds}s
                    </span>
                  </span>
                )}
                <span
                  className={`text-xs font-mono font-bold tabular-nums px-2.5 py-1 rounded-lg border ${
                    isDarkMode
                      ? 'bg-slate-950 border-slate-800 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  {t.guessesUsed(guesses.length)}
                </span>
              </div>
            </div>

            {/* Active Mastery Level Bar (Shows English 3D Badge Title + Localized Subtitle + Max Distance Cap) */}
            <div className="px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-amber-500/30 flex items-center justify-between gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setPostRoundStep('badges');
                  setIsPostRoundProfessorOpen(true);
                }}
                className="flex items-center gap-1.5 text-left min-w-0 cursor-pointer hover:opacity-90"
              >
                <span>{activeLevelSpec.emblemIcon}</span>
                <span className="font-black text-amber-300 tracking-wide truncate">
                  LVL {activeLevelSpec.level}: {activeLevelSpec.englishBadgeTitle}
                </span>
              </button>
              <span className="font-mono font-bold text-emerald-300 shrink-0">
                🎯 ≤ {activeLevelSpec.maxDistanceKm} km
              </span>
            </div>

            {/* Attempts Subtitle, 3 Pin Badges (#1 Green, #2 Blue, #3 Red) & Direct Confirm Button */}
            <div
              className={`p-3 rounded-xl border space-y-2.5 ${
                isDarkMode ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                  {t.guessesSummaryTitle}
                </span>
                <div className="flex items-center gap-1.5 font-mono text-[11px] font-black">
                  <span
                    className={`px-2.5 py-0.5 rounded-md border-2 transition-all ${
                      guesses.length >= 1
                        ? 'bg-emerald-500 border-emerald-200 text-white shadow-[0_0_14px_rgba(16,185,129,0.9)]'
                        : guesses.length === 0 && gameState.status === 'seeking'
                        ? 'bg-emerald-500 border-yellow-300 text-white shadow-[0_0_18px_rgba(16,185,129,1),0_0_28px_rgba(253,224,71,0.75)] ring-2 ring-yellow-300/80 scale-105 animate-pulse'
                        : 'bg-slate-900/60 border-emerald-500/25 text-emerald-500/45'
                    }`}
                  >
                    #1 {guesses.length >= 1 ? '✓' : guesses.length === 0 && gameState.status === 'seeking' ? '✨' : ''}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-md border-2 transition-all ${
                      maxGuessesPerRound < 2
                        ? 'bg-slate-900/40 border-slate-800 text-slate-500 opacity-50'
                        : guesses.length >= 2
                        ? 'bg-blue-600 border-blue-200 text-white shadow-[0_0_14px_rgba(59,130,246,0.9)]'
                        : guesses.length === 1 && gameState.status === 'seeking'
                        ? 'bg-blue-600 border-yellow-300 text-white shadow-[0_0_18px_rgba(59,130,246,1),0_0_28px_rgba(253,224,71,0.75)] ring-2 ring-yellow-300/80 scale-105 animate-pulse'
                        : 'bg-slate-900/60 border-blue-500/25 text-blue-500/45'
                    }`}
                  >
                    #2 {maxGuessesPerRound < 2 ? '🔒' : guesses.length >= 2 ? '✓' : guesses.length === 1 && gameState.status === 'seeking' ? '✨' : ''}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-md border-2 transition-all ${
                      maxGuessesPerRound < 3
                        ? 'bg-slate-900/40 border-slate-800 text-slate-500 opacity-50'
                        : guesses.length >= 3
                        ? 'bg-red-600 border-red-200 text-white shadow-[0_0_14px_rgba(239,68,68,0.9)]'
                        : guesses.length === 2 && gameState.status === 'seeking'
                        ? 'bg-red-600 border-yellow-300 text-white shadow-[0_0_18px_rgba(239,68,68,1),0_0_28px_rgba(253,224,71,0.75)] ring-2 ring-yellow-300/80 scale-105 animate-pulse'
                        : 'bg-slate-900/60 border-red-500/25 text-red-500/45'
                    }`}
                  >
                    #3 {maxGuessesPerRound < 3 ? '🔒' : guesses.length >= 3 ? '✓' : guesses.length === 2 && gameState.status === 'seeking' ? '✨' : ''}
                  </span>
                </div>
              </div>

              {gameState.status === 'seeking' && (
                <p className={`text-xs leading-relaxed ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  {selectedLocation
                    ? `${t.pinPlacedReady} (#${nextPinNumber})`
                    : `${t.clickMapInstruction} (#${nextPinNumber})`}
                </p>
              )}

              {/* DIRECT ACTION BUTTONS INSIDE INDICIU VIZUAL: Place Pin & Confirm Pin */}
              {gameState.status === 'seeking' && guesses.length < maxGuessesPerRound && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={placePinAtMapCenter}
                    className={`min-h-[42px] px-3 py-2 rounded-xl font-bold text-xs border transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 ${
                      isDarkMode
                        ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                        : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{t.placePinCenterBtn} #{nextPinNumber}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!selectedLocation}
                    onClick={confirmSelectedLocation}
                    className={`min-h-[42px] px-3 py-2 rounded-xl font-extrabold text-xs border transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 shadow-md ${
                      selectedLocation
                        ? `${nextPinColorClass} animate-pulse cursor-pointer`
                        : isDarkMode
                        ? 'bg-slate-900 border-slate-800 text-slate-500 cursor-not-allowed'
                        : 'bg-slate-200 border-slate-300 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <Target className="w-4 h-4 shrink-0" />
                    <span>
                      {t.confirmPinBtn} #{nextPinNumber}
                    </span>
                  </button>
                </div>
              )}

              {/* Show distances of confirmed pins (#1 Green, #2 Blue, #3 Red) in a clean, non-truncating 3-column grid */}
              {guesses.length > 0 && (
                <div className="grid grid-cols-3 gap-1.5 pt-1 font-mono text-[11px]">
                  {guesses.map((g, idx) => {
                    const pinNum = idx + 1;
                    const isBestPin =
                      guesses.length >= 2 &&
                      Number.isFinite(g.distance) && winningPin?.winningPinNumber === pinNum;
                    const dotColor =
                      idx === 0
                        ? 'text-emerald-400'
                        : idx === 1
                        ? 'text-blue-400'
                        : 'text-red-400';
                    return (
                      <div
                        key={idx}
                        className={`px-2 py-1.5 rounded-lg border text-center flex flex-col items-center justify-center ${
                          isBestPin
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300 font-black ring-1 ring-amber-400/60'
                            : isDarkMode
                            ? 'bg-slate-900 border-slate-800 text-slate-200 font-bold'
                            : 'bg-white border-slate-200 text-slate-800 font-bold'
                        }`}
                      >
                        <span className={`text-[10px] ${isBestPin ? 'text-amber-300' : dotColor}`}>
                          {isBestPin ? `🏆 Pin #${pinNum}` : `Pin #${pinNum}`}
                        </span>
                        <span className="text-xs font-extrabold whitespace-nowrap">
                          {Number.isFinite(g.distance) ? `${Math.round(g.distance).toLocaleString()} km` : '✓'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Street View + Satellite Dual Visual Clue */}
            <div className="h-72 sm:h-80 w-full relative rounded-xl overflow-hidden">
              {!gameState.hiderLocation ? (
                <div className="h-full flex items-center justify-center p-6 text-center">{gameState.hiderMessage}</div>
              ) : mapMode === 'google' ? (
                <StreetView location={gameState.hiderLocation} />
              ) : (
                <FreeLocationClue location={gameState.hiderLocation} />
              )}
            </div>

            {/* Clean, Uncrowded Final Summary Box with Direct BABEL.TRAVEL Search & Quick Travel Links */}
            {gameState.status === 'finished' && (
              <div
                className={`p-3 rounded-xl border space-y-2.5 ${
                  isDarkMode
                    ? 'bg-slate-950/90 border-amber-500/40 text-white'
                    : 'bg-amber-50/80 border-amber-300 text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-extrabold text-xs text-amber-400 truncate">
                    ★ {hiderCityCountry || gameState.hiderCityCountry || t.zapiLocation}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono font-black text-xs shrink-0">
                    +{roundPoints.toLocaleString()} {t.pointsUnit}
                  </span>
                </div>

                {(hiderLandmarkInfo || gameState.hiderLandmarkInfo) && (
                  <p className={`text-[11px] leading-snug line-clamp-2 ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                    {hiderLandmarkInfo || gameState.hiderLandmarkInfo}
                  </p>
                )}

                {/* Prominent Superprofesoara Zapi Post-Round Button (Step 1 Explanation + Photos + Links & Step 2 Three Questions + 3D Badges) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPostRoundStep('explanation');
                      setIsPostRoundProfessorOpen(true);
                    }}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-emerald-400 hover:from-amber-300 hover:to-emerald-300 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                  >
                    <span>🎓</span>
                    <span className="truncate">
                      {isRo ? 'Explicație, Poze & 3 Întrebări' : 'Explanation, Photos & 3 Q&A'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPostRoundStep('badges');
                      setIsPostRoundProfessorOpen(true);
                    }}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/45 border border-indigo-400/50 text-indigo-200 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>🏅</span>
                    <span className="truncate">
                      {isRo ? 'Insigne 3D & Nivel' : '3D Badges & Level'}
                    </span>
                  </button>
                </div>

                {/* Row 1: Ascultă ZAPI + Distribuie Jocul */}
                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      const cityStr = hiderCityCountry || gameState.hiderCityCountry || '';
                      const infoStr = hiderLandmarkInfo || gameState.hiderLandmarkInfo || '';
                      speakHint(`${cityStr}. ${infoStr}`);
                    }}
                    className="min-h-[36px] px-2.5 py-1 rounded-xl bg-blue-600/25 border border-blue-500/40 text-blue-300 hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{isRo ? 'Ascultă ZAPI' : 'Listen ZAPI'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openMenuTab('share')}
                    className="min-h-[36px] px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Share2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{isRo ? 'Distribuie Jocul' : 'Share Game'}</span>
                  </button>
                </div>

                {/* Row 2: "Vreau să ajung aici" — Verified Destination Contract to BABEL.TRAVEL (Sec. 10) */}
                <a
                  href={buildBabelTravelSearchUrl(
                    hiderCityCountry || gameState.hiderCityCountry || 'BABEL.TRAVEL',
                    {
                      place_id: gameState.hiderLocation
                        ? `loc_${gameState.hiderLocation.lat.toFixed(4)}_${gameState.hiderLocation.lng.toFixed(4)}`.replace(
                            /[^a-zA-Z0-9_-]/g,
                            '_'
                          )
                        : 'loc_revealed',
                      name:
                        (hiderLandmarkInfo || gameState.hiderLandmarkInfo || '')
                          .split('—')[0]
                          .trim() ||
                        hiderCityCountry ||
                        gameState.hiderCityCountry ||
                        '',
                      country: (hiderCityCountry || gameState.hiderCityCountry || '')
                        .split(',')
                        .slice(-1)[0]
                        .trim(),
                      lat: gameState.hiderLocation ? String(gameState.hiderLocation.lat) : '',
                      lng: gameState.hiderLocation ? String(gameState.hiderLocation.lng) : '',
                      access_point_type:
                        gameState.categoryId === 'abandoned_mystery' ||
                        gameState.categoryId === 'nature_extreme'
                          ? 'nearest_practical_gateway'
                          : 'direct_landmark',
                      lang: currentLanguage.code,
                      round: String(gameState.round || 1),
                    }
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-[0_0_16px_rgba(16,185,129,0.45)] transition-all cursor-pointer"
                >
                  <Plane className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {isRo
                      ? `Vreau să ajung aici: ${hiderCityCountry || gameState.hiderCityCountry || ''}`
                      : `I want to get here: ${hiderCityCountry || gameState.hiderCityCountry || ''}`}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>

                {/* Row 3: Quick Travel Links (Zbor & Cazare | Ghid Obiectiv | Lista celor 10 Runde) */}
                <div className="grid grid-cols-3 gap-1.5">
                  <a
                    href={buildBabelTravelSearchUrl(
                      hiderCityCountry || gameState.hiderCityCountry || 'BABEL.TRAVEL',
                      { type: 'packages_stays', round: String(gameState.round || 1) }
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[30px] px-2 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-emerald-500/40 text-emerald-300 text-[10px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plane className="w-3 h-3 shrink-0" />
                    <span className="truncate">{isRo ? 'Zbor & Hotel' : 'Flights'}</span>
                  </a>

                  <a
                    href={buildBabelTravelSearchUrl(
                      `${hiderCityCountry || gameState.hiderCityCountry || ''} ${
                        (hiderLandmarkInfo || gameState.hiderLandmarkInfo || '').split('—')[0]
                      }`.trim(),
                      { type: 'guide_attractions', round: String(gameState.round || 1) }
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[30px] px-2 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-blue-500/40 text-blue-300 text-[10px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span>🏛️</span>
                    <span className="truncate">{isRo ? 'Ghid Loc' : 'Guide'}</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setIsTravelListModalOpen(true)}
                    className="min-h-[30px] px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-300 text-[10px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                    title={
                      isRo
                        ? 'Vezi Lista Destinațiilor Descoperite & Circuitul BABEL.TRAVEL'
                        : 'View Discovered Destinations List & BABEL.TRAVEL Circuit'
                    }
                  >
                    <span>📋</span>
                    <span className="truncate">
                      {isRo
                        ? `Lista (${Math.min(10, Math.max(1, roundHistory.length))}/10)`
                        : `List (${Math.min(10, Math.max(1, roundHistory.length))}/10)`}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Quick button on mobile menu drawer to return to the split-screen game */}
            {gameState?.status === 'seeking' && (
              <button
                type="button"
                onClick={() => setMobileTab('map')}
                className="md:hidden w-full min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2"
              >
                <MapIcon className="w-4 h-4" />
                {t.openMapToGuess}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div
        className={`p-4 sm:p-5 border-t shrink-0 transition-colors ${
          isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        {isTenRoundMilestoneOpen ? (
          <div className="p-3 rounded-2xl border border-amber-400/70 bg-gradient-to-r from-emerald-950/90 via-slate-900 to-amber-950/80 space-y-2.5 shadow-lg">
            <div className="flex items-center gap-2.5">
              <ZapiFairyAvatar size="sm" mode="wand-touch" />
              <div className="text-xs font-extrabold text-amber-300 leading-snug">
                {isRo
                  ? `🎉 Am terminat ${gameState?.round || 10} runde împreună! Iată lista destinațiilor descoperite — caută-le pe BABEL.TRAVEL! Continuăm sau schimbăm categoria?`
                  : `🎉 We finished ${gameState?.round || 10} rounds together! Here are your discovered destinations on BABEL.TRAVEL! Continue or change category?`}
              </div>
            </div>

            {/* Inline 10-Round Discovered Locations List with Direct BABEL.TRAVEL Search Links */}
            {roundHistory.length > 0 && (
              <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1 py-1 border-y border-amber-400/30">
                {roundHistory.slice(-10).map((item, idx) => (
                  <div
                    key={item.id}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-extrabold text-amber-300 truncate">
                        #{idx + 1}. ★ {item.cityCountry}{' '}
                        <span className="text-emerald-400 font-mono">
                          (+{(item.pointsEarned || 0).toLocaleString()} {t.pointsUnit})
                        </span>
                      </div>
                    </div>
                    <a
                      href={buildBabelTravelSearchUrl(item.cityCountry, {
                        round: String(item.roundNumber || idx + 1),
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px] flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Search className="w-3 h-3 shrink-0" />
                      <span>BABEL.TRAVEL</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                    </a>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsTravelListModalOpen(true)}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-emerald-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow"
            >
              <Plane className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isRo
                  ? `🌍 Deschide Pașaportul & Circuitul Celor ${Math.min(10, Math.max(1, roundHistory.length))} Destinații pe BABEL.TRAVEL`
                  : `🌍 Open Passport & Circuit of ${Math.min(10, Math.max(1, roundHistory.length))} Destinations on BABEL.TRAVEL`}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={continueAfterTenRounds}
                className="min-h-[42px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isRo
                    ? `Continuăm (Runda ${(gameState?.round || 10) + 1})`
                    : `Continue (Round ${(gameState?.round || 10) + 1})`}
                </span>
              </button>
              <button
                type="button"
                onClick={changeCategoryFromGame}
                className="min-h-[42px] px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
              >
                <Compass className="w-3.5 h-3.5 shrink-0" />
                <span>{isRo ? 'Schimbă Categoria' : 'Change Category'}</span>
              </button>
            </div>
          </div>
        ) : gameState?.status === 'finished' ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetGame}
              className="flex-1 min-h-[48px] flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-extrabold py-3 px-4 rounded-xl transition-colors whitespace-nowrap cursor-pointer shadow-md"
            >
              <RefreshCw className="w-4 h-4 shrink-0" />
              <span>
                {t.nextRound} ({t.round} {(gameState?.round || 1) + 1}/10)
              </span>
            </button>
            <button
              type="button"
              onClick={changeCategoryFromGame}
              className={`min-h-[48px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                isDarkMode
                  ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-amber-300'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
              }`}
              title={isRo ? 'Schimbă Categoria (fără intro)' : 'Change Category'}
            >
              <Compass className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{isRo ? 'Categorii' : 'Categories'}</span>
            </button>
          </div>
        ) : gameState?.status === 'seeking' ? (
          <div className="flex items-center justify-between gap-3">
            <span className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {t.roundEndsAfter(guessesLeft)}
            </span>
            <button
              type="button"
              onClick={endRoundEarly}
              disabled={isInMultiplayerRoom && gameState.hostId !== playerId}
              className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                isDarkMode
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              {t.showLocation}
            </button>
          </div>
        ) : (
          <div className={`text-center text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            {t.readyForRound}
          </div>
        )}
      </div>
    </div>
  );
}
