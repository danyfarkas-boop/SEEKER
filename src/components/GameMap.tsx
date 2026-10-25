/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Map,
  MapMouseEvent,
  MapCameraChangedEvent,
  AdvancedMarker,
  useMap,
  useApiLoadingStatus,
  APILoadingStatus,
} from '@vis.gl/react-google-maps';
import { useGame, getWinningPinSummary, calculateRoundPoints } from '../context/GameContext';
import { Target, Navigation, RefreshCw, Crosshair, ZoomIn, GitCommitHorizontal, Volume2, Trophy, Share2, Info } from 'lucide-react';
import { ZONES } from '../constants';
import { motion, AnimatePresence } from 'motion/react';
import CompassFeedback from './CompassFeedback';
import ZapiHintsPanel from './ZapiHintsPanel';
import { ZapiCometMapDive } from './ZapiFairyMascot';
import { Player } from '../types';

function getAttemptPinStyle(attemptIndex: number) {
  if (attemptIndex === 0) {
    return {
      bg: '#10B981',
      border: '#065F46',
      pulse: 'rgba(16, 185, 129, 0.55)',
      btnClass: 'bg-emerald-600 hover:bg-emerald-500',
    };
  }
  if (attemptIndex === 1) {
    return {
      bg: '#3B82F6',
      border: '#1E3A8A',
      pulse: 'rgba(59, 130, 246, 0.55)',
      btnClass: 'bg-blue-600 hover:bg-blue-500',
    };
  }
  return {
    bg: '#EF4444',
    border: '#7F1D1D',
    pulse: 'rgba(239, 68, 68, 0.55)',
    btnClass: 'bg-red-600 hover:bg-red-500',
  };
}

const OTHER_PLAYER_COLORS = [
  '#A855F7',
  '#F97316',
  '#EC4899',
  '#06B6D4',
  '#EAB308',
  '#14B8A6',
];

export default function GameMap({
  onResetKey,
  onFallbackToFreeMode,
}: {
  onResetKey?: () => void;
  onFallbackToFreeMode?: (reason?: string) => void;
}) {
  const {
    gameState,
    playerId,
    selectedLocation,
    setSelectedLocation,
    setMapCenter,
    confirmSelectedLocation,
    resetGame,
    lastGuessResult,
    reactions,
    mobileTab,
    isDarkMode,
    languageCode,
    t,
    lastRoundPoints,
    totalPoints,
    hiderCityCountry,
    hiderLandmarkInfo,
    speakHint,
    zapiSpotlight,
    openMenuTab,
    maxGuessesPerRound,
  } = useGame();
  const map = useMap();
  const apiLoadingStatus = useApiLoadingStatus();
  const [revealStage, setRevealStage] = useState<'zoom_zapi' | 'zoom_out_pins'>('zoom_zapi');
  const [showPostSpotlightComet, setShowPostSpotlightComet] = useState(false);
  const [showLandmarkDetailsOnMap, setShowLandmarkDetailsOnMap] = useState(false);
  const [isCompassCompact, setIsCompassCompact] = useState(false);
  const compassTimerRef = useRef<number | null>(null);
  const lastCometRoundRef = useRef<number | null>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  // Poza 5: Show full Compass for the first 3 seconds of Pin #2 / #3, then shrink, make translucent, and move next to + / -!
  useEffect(() => {
    if (compassTimerRef.current) {
      window.clearTimeout(compassTimerRef.current);
      compassTimerRef.current = null;
    }
    if (!lastGuessResult || gameState?.status !== 'seeking') {
      setIsCompassCompact(false);
      return;
    }
    setIsCompassCompact(false);
    compassTimerRef.current = window.setTimeout(() => {
      setIsCompassCompact(true);
    }, 3000);

    return () => {
      if (compassTimerRef.current) {
        window.clearTimeout(compassTimerRef.current);
        compassTimerRef.current = null;
      }
    };
  }, [lastGuessResult?.distance, lastGuessResult?.bearing, gameState?.status]);

  const handleCompassTap = useCallback(() => {
    if (compassTimerRef.current) {
      window.clearTimeout(compassTimerRef.current);
      compassTimerRef.current = null;
    }
    setIsCompassCompact(false);
    compassTimerRef.current = window.setTimeout(() => {
      setIsCompassCompact(true);
    }, 3000);
  }, []);

  // Listen to Mobile Joystick ('babel-map-joystick-pan' & 'babel-map-joystick-zoom') so the user can smoothly navigate & zoom the top map!
  useEffect(() => {
    const onJoystickPan = (e: Event) => {
      if (!map) return;
      const detail = (e as CustomEvent<{ dx: number; dy: number }>).detail;
      if (!detail) return;
      map.panBy(detail.dx, detail.dy);
      const c = map.getCenter();
      if (c) {
        setMapCenter({ lat: c.lat(), lng: c.lng() });
      }
    };
    const onJoystickZoom = (e: Event) => {
      if (!map) return;
      const detail = (e as CustomEvent<{ deltaZoom: number }>).detail;
      if (!detail) return;
      const currentZoom = map.getZoom() ?? 4;
      map.setZoom(Math.max(2, Math.min(20, currentZoom + detail.deltaZoom)));
    };
    window.addEventListener('babel-map-joystick-pan', onJoystickPan);
    window.addEventListener('babel-map-joystick-zoom', onJoystickZoom);
    return () => {
      window.removeEventListener('babel-map-joystick-pan', onJoystickPan);
      window.removeEventListener('babel-map-joystick-zoom', onJoystickZoom);
    };
  }, [map, setMapCenter]);

  useEffect(() => {
    if (gameState?.status === 'waiting') {
      lastCometRoundRef.current = null;
      setShowPostSpotlightComet(false);
      return;
    }
    const activeRound = gameState?.round ?? 1;
    if (
      gameState?.status === 'seeking' &&
      (gameState?.players[playerId || '']?.guesses?.length || 0) === 0 &&
      !zapiSpotlight?.active &&
      lastCometRoundRef.current !== activeRound
    ) {
      lastCometRoundRef.current = activeRound;
      setShowPostSpotlightComet(true);
      const timer = window.setTimeout(() => setShowPostSpotlightComet(false), 2250);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [gameState?.status, gameState?.round, zapiSpotlight?.active, playerId]);

  useEffect(() => {
    if (
      apiLoadingStatus === APILoadingStatus.AUTH_FAILURE ||
      apiLoadingStatus === APILoadingStatus.FAILED
    ) {
      onFallbackToFreeMode?.('AuthFailure');
    }
  }, [apiLoadingStatus, onFallbackToFreeMode]);

  const currentZone = gameState?.zoneId ? ZONES[gameState.zoneId as keyof typeof ZONES] : ZONES.global;

  useEffect(() => {
    if (map && currentZone && gameState?.status !== 'finished') {
      map.setCenter(currentZone.center);
      map.setZoom(currentZone.zoom);
      setMapCenter(currentZone.center);
    }
  }, [map, currentZone.id, gameState?.round]);

  const zoomToExactZapi = useCallback(() => {
    if (!map || !gameState?.hiderLocation) return;
    setRevealStage('zoom_zapi');
    map.panTo(gameState.hiderLocation);
    map.setZoom(16);
  }, [map, gameState?.hiderLocation]);

  const zoomOutToAllPins = useCallback(() => {
    if (!map || !gameState?.hiderLocation) return;
    setRevealStage('zoom_out_pins');
    if (typeof google !== 'undefined' && google.maps?.LatLngBounds) {
      const bounds = new google.maps.LatLngBounds();
      bounds.extend(gameState.hiderLocation);
      let count = 1;
      (Object.values(gameState.players || {}) as Player[]).forEach((p) => {
        if (p.role === 'hider') return;
        (p.guesses || []).forEach((g) => {
          bounds.extend({ lat: g.lat, lng: g.lng });
          count += 1;
        });
      });
      if (count > 1) {
        map.fitBounds(bounds, 65);
      } else {
        map.panTo(gameState.hiderLocation);
        map.setZoom(10);
      }
    }
  }, [map, gameState?.hiderLocation, gameState?.players]);

  // Two-step end-of-round camera choreography:
  // 1. Zoom in close (Zoom 16) on ZAPI's exact hiding location
  // 2. After 5.5s, zoom out to frame all pins (#1, #2, #3 + other teams) and draw lines
  useEffect(() => {
    if (!map || gameState?.status !== 'finished' || !gameState.hiderLocation) {
      setRevealStage('zoom_zapi');
      return;
    }

    zoomToExactZapi();

    const timer = window.setTimeout(() => {
      zoomOutToAllPins();
    }, 5500);

    return () => window.clearTimeout(timer);
  }, [map, gameState?.status, gameState?.hiderLocation?.lat, gameState?.hiderLocation?.lng]);

  // Draw colored lines from ZAPI's exact location to all confirmed pins (#1, #2, #3 & other players) when round finishes
  useEffect(() => {
    polylinesRef.current.forEach((line) => line.setMap(null));
    polylinesRef.current = [];

    if (
      !map ||
      gameState?.status !== 'finished' ||
      !gameState.hiderLocation ||
      typeof google === 'undefined' ||
      !google.maps?.Polyline
    ) {
      return;
    }

    const currentPlayer = gameState.players[playerId || ''];
    let otherIdx = 0;

    (Object.values(gameState.players || {}) as Player[]).forEach((player) => {
      if (player.role === 'hider') return;
      const isSelf = player.id === playerId;
      const isSameTeam =
        Boolean(currentPlayer?.team) &&
        player.team === currentPlayer?.team &&
        gameState?.roomId !== 'local_game';
      const otherColor = isSameTeam
        ? '#06B6D4'
        : OTHER_PLAYER_COLORS[otherIdx % OTHER_PLAYER_COLORS.length];
      if (!isSelf && !isSameTeam) otherIdx += 1;

      (player.guesses || []).forEach((guess, idx) => {
        const lineColor = isSelf ? getAttemptPinStyle(idx).bg : otherColor;
        const poly = new google.maps.Polyline({
          path: [
            { lat: guess.lat, lng: guess.lng },
            gameState.hiderLocation!,
          ],
          geodesic: true,
          strokeColor: lineColor,
          strokeOpacity: 0.9,
          strokeWeight: isSelf ? 3.5 : 2.5,
          map,
        });
        polylinesRef.current.push(poly);
      });
    });

    return () => {
      polylinesRef.current.forEach((line) => line.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, gameState, playerId]);

  const handleMapClick = (e: MapMouseEvent) => {
    if (!e.detail.latLng) return;

    const latLng = e.detail.latLng as any;
    const lat = typeof latLng.lat === 'function' ? latLng.lat() : latLng.lat;
    const lng = typeof latLng.lng === 'function' ? latLng.lng() : latLng.lng;

    setSelectedLocation({ lat, lng });
  };

  const handleCameraChanged = (ev: MapCameraChangedEvent) => {
    if (ev.detail?.center) {
      setMapCenter({ lat: ev.detail.center.lat, lng: ev.detail.center.lng });
    }
  };

  const currentPlayer = gameState?.players[playerId || ''];
  const currentGuessesCount = currentPlayer?.guesses?.length || 0;
  const myWinningSummary = getWinningPinSummary(currentPlayer?.guesses);
  const canInteract = gameState?.status === 'seeking' && currentGuessesCount < maxGuessesPerRound;
  const pendingStyle = getAttemptPinStyle(currentGuessesCount);

  const finalDistanceKm =
    currentPlayer?.score !== undefined && currentPlayer.score !== Infinity
      ? Math.round(currentPlayer.score)
      : lastGuessResult
      ? Math.round(lastGuessResult.distance)
      : null;

  const handleReplayLocationSpeech = () => {
    const cityStr = hiderCityCountry || gameState?.hiderCityCountry || '';
    const infoStr = hiderLandmarkInfo || gameState?.hiderLandmarkInfo || '';
    const textToSpeak = `${cityStr}${infoStr ? `. ${infoStr}` : ''}`;
    if (textToSpeak) {
      speakHint(textToSpeak);
    }
  };

  const selfYouLabel = languageCode === 'ro' ? 'TU' : languageCode === 'en' ? 'YOU' : '★';
  const activeRoundPoints = lastRoundPoints ?? myWinningSummary.winningPoints;
  const zoomZapiBtnLabel =
    languageCode === 'ro'
      ? 'Zoom Exact pe Locația lui ZAPI'
      : "Exact Zoom on ZAPI's Location";
  const showAllPinsBtnLabel =
    languageCode === 'ro'
      ? 'Arată Pinurile #1, #2, #3 & Distanțele'
      : 'Show Pins #1, #2, #3 & Distances';
  const winnerTagLabel =
    languageCode === 'ro' ? 'CÂȘTIGĂTOR' : 'WINNER';

  let otherPlayerColorCounter = 0;

  return (
    <div className={`relative w-full h-full overflow-hidden ${isDarkMode ? 'bg-slate-950' : 'bg-slate-100'}`}>
      <Map
        style={{ width: '100%', height: '100%' }}
        defaultCenter={currentZone.center}
        defaultZoom={currentZone.zoom}
        gestureHandling={'greedy'}
        disableDefaultUI={false}
        onClick={canInteract ? handleMapClick : undefined}
        onCameraChanged={handleCameraChanged}
        mapId="DEMO_MAP_ID"
        colorScheme={isDarkMode ? 'DARK' : 'LIGHT'}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        restriction={currentZone.bounds ? { latLngBounds: currentZone.bounds, strictBounds: false } : undefined}
      >
        {selectedLocation && canInteract && (
          <AdvancedMarker
            position={selectedLocation}
            onClick={() => confirmSelectedLocation()}
          >
            <div className="flex flex-col items-center pointer-events-auto cursor-pointer select-none">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  confirmSelectedLocation();
                }}
                className={`mb-1.5 px-3 py-1.5 rounded-xl ${pendingStyle.btnClass} text-white text-xs font-extrabold shadow-xl border-2 border-white flex items-center gap-1.5 whitespace-nowrap cursor-pointer animate-bounce`}
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>
                  ✓ {t.confirmPinBtn} #{currentGuessesCount + 1}
                </span>
              </button>
              <div
                style={{
                  backgroundColor: pendingStyle.bg,
                  borderColor: '#FFFFFF',
                  boxShadow: `0 4px 16px ${pendingStyle.pulse}`,
                }}
                className="w-9 h-9 rounded-full border-[3px] text-white font-mono font-black text-sm flex items-center justify-center shadow-xl"
              >
                {currentGuessesCount + 1}
              </div>
            </div>
          </AdvancedMarker>
        )}

        {/* Teammate's Live Ghost / Draft Pin */}
        {gameState?.roomId &&
          gameState.roomId !== 'local_game' &&
          gameState.status === 'seeking' &&
          (Object.values(gameState.players || {}) as Player[]).map((player) => {
            if (player.id === playerId || player.role === 'hider') return null;
            const isSameTeam =
              Boolean(currentPlayer?.team) &&
              player.team === currentPlayer?.team;
            if (!isSameTeam || !player.draftPin) return null;
            const pLogo =
              player.team === 'B'
                ? gameState.teamB?.logo || '🐺'
                : gameState.teamA?.logo || '🦅';
            return (
              <AdvancedMarker
                key={`draft-${player.id}`}
                position={player.draftPin}
              >
                <div className="flex flex-col items-center pointer-events-none select-none">
                  <div className="mb-1 px-2.5 py-1 rounded-lg bg-emerald-950/95 border border-emerald-400 text-emerald-300 text-[10px] font-extrabold shadow-lg whitespace-nowrap">
                    {pLogo} COechipier {player.name} țintește aici!
                  </div>
                  <div className="w-8 h-8 rounded-full bg-emerald-500/30 border-2 border-dashed border-emerald-300 flex items-center justify-center text-sm animate-pulse">
                    {pLogo}
                  </div>
                </div>
              </AdvancedMarker>
            );
          })}

        {/* Confirmed guesses: YOUR pins (#1 Green, #2 Blue, #3 Red) + OTHER teams/players in distinct colors */}
        {(Object.values(gameState?.players || {}) as Player[]).map((player) => {
          if (player.role === 'hider') return null;
          const isSelf = player.id === playerId;
          const isSameTeam =
            Boolean(currentPlayer?.team) &&
            player.team === currentPlayer?.team &&
            gameState?.roomId !== 'local_game';
          if (!isSelf && !isSameTeam && gameState?.status !== 'finished') return null;

          const pTeamInfo =
            player.team === 'B'
              ? gameState?.teamB || { name: 'Lupii Călători', logo: '🐺' }
              : gameState?.teamA || { name: 'Vulturii Babel', logo: '🦅' };
          const pLogo =
            gameState?.roomId !== 'local_game' ? pTeamInfo.logo : '★';

          const distinctOtherColor = isSameTeam
            ? '#06B6D4'
            : OTHER_PLAYER_COLORS[otherPlayerColorCounter % OTHER_PLAYER_COLORS.length];
          if (!isSelf && !isSameTeam) {
            otherPlayerColorCounter += 1;
          }

          const ownerLabel = isSelf
            ? `${pLogo} ${selfYouLabel} · `
            : isSameTeam
            ? `${pLogo} ${player.name} · `
            : `${pLogo} ${player.name} (${pTeamInfo.name}) · `;

          const playerWinSummary = getWinningPinSummary(player.guesses);

          return (player.guesses || []).map((guess, idx) => {
            const style = getAttemptPinStyle(idx);
            const pinBg = isSelf ? style.bg : distinctOtherColor;
            const isWinningPin =
              (player.guesses || []).length > 0 &&
              idx === playerWinSummary.winningPinIndex;
            const pinPts = calculateRoundPoints(guess.distance);

            return (
              <AdvancedMarker key={`${player.id}-guess-${idx}`} position={{ lat: guess.lat, lng: guess.lng }}>
                <div className="relative flex flex-col items-center select-none pointer-events-none">
                  <div
                    className={`mb-1 text-[11px] px-2.5 py-1 rounded-lg whitespace-nowrap font-mono tabular-nums shadow-lg border ${
                      isWinningPin
                        ? 'bg-amber-950/95 text-amber-200 border-amber-400 ring-1 ring-amber-400/70'
                        : 'bg-slate-900/95 text-white border-white/20'
                    }`}
                  >
                    <span className="font-sans font-extrabold">
                      {isWinningPin ? '🏆 ' : ''}
                      {ownerLabel}Pin #{idx + 1} ✓{Number.isFinite(guess.distance) ? ` · ${Math.round(guess.distance).toLocaleString()} km` : ''}
                      {isWinningPin ? ` (+${pinPts.toLocaleString()} ${t.pointsUnit})` : ''}
                    </span>
                  </div>
                  <div className="relative flex items-center justify-center">
                    <div
                      style={{
                        backgroundColor: pinBg,
                        borderColor: isWinningPin
                          ? '#FDE047'
                          : isSelf
                          ? '#FFFFFF'
                          : isSameTeam
                          ? '#FDE047'
                          : '#FFFFFF',
                        boxShadow: `0 4px 14px rgba(0,0,0,0.45)`,
                      }}
                      className="relative w-8 h-8 rounded-full border-[3px] text-white font-mono font-black text-xs flex items-center justify-center"
                    >
                      {idx + 1}
                      <span className="absolute -top-2 -right-2 text-xs">
                        {isWinningPin ? '🏆' : pLogo}
                      </span>
                    </div>
                  </div>
                </div>
              </AdvancedMarker>
            );
          });
        })}

        {/* Actual ZAPI location when round is finished */}
        {gameState?.status === 'finished' && gameState.hiderLocation && (
          <AdvancedMarker position={gameState.hiderLocation}>
            <div className="flex flex-col items-center select-none pointer-events-none">
              <div className="w-10 h-10 rounded-full bg-amber-400 border-[3px] border-white shadow-xl flex items-center justify-center animate-bounce">
                <Target className="text-slate-950 w-5 h-5" />
              </div>
              <div className="mt-1 px-3 py-1 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold shadow-xl whitespace-nowrap border-2 border-white">
                ★ ZAPI: {hiderCityCountry || t.zapiLocation}
              </div>
            </div>
          </AdvancedMarker>
        )}
      </Map>

      {/* ZAPI Comet Flight Into the Map when hiding! */}
      <ZapiCometMapDive
        active={gameState?.status === 'hiding' || showPostSpotlightComet}
        labelText={t.hidingTitle}
      />

      {canInteract && !selectedLocation && (
        <div className="md:hidden pointer-events-none absolute inset-0 flex items-center justify-center z-10">
          <Crosshair className="w-7 h-7 text-blue-500/75 drop-shadow" />
        </div>
      )}

      <div className="absolute inset-0 pointer-events-none overflow-hidden z-20">
        <AnimatePresence>
          {reactions.map((reaction) => (
            <motion.div
              key={reaction.id}
              initial={{ opacity: 1, y: '100vh', x: `${reaction.x}vw`, scale: 0.5 }}
              animate={{ opacity: 0, y: '-20vh', scale: 2 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 3, ease: 'easeOut' }}
              className="absolute text-5xl sm:text-6xl drop-shadow-lg"
            >
              {reaction.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Top-Left + / - Zoom Controls on Google Map (matching Leaflet so the compact compass sits right beside them at left-12) */}
      <div className="absolute top-2.5 left-2.5 z-30 flex flex-col rounded-md overflow-hidden border border-slate-400/60 shadow bg-white text-slate-900">
        <button
          type="button"
          onClick={() => map && map.setZoom((map.getZoom() || 4) + 1)}
          className="w-7 h-7 flex items-center justify-center font-bold text-base leading-none hover:bg-slate-100 border-b border-slate-300 cursor-pointer"
          title="Zoom In"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => map && map.setZoom((map.getZoom() || 4) - 1)}
          className="w-7 h-7 flex items-center justify-center font-bold text-base leading-none hover:bg-slate-100 cursor-pointer"
          title="Zoom Out"
        >
          −
        </button>
      </div>

      {lastGuessResult && gameState?.status === 'seeking' && (
        <div
          className={`absolute z-30 transition-all duration-500 ease-in-out ${
            isCompassCompact
              ? `top-2.5 left-12 translate-x-0 px-2 py-1 rounded-xl border shadow-sm backdrop-blur-[2px] opacity-70 hover:opacity-100 ${
                  isDarkMode
                    ? 'bg-slate-900/45 border-slate-600/40'
                    : 'bg-white/55 border-slate-300/50'
                }`
              : `top-2.5 left-1/2 -translate-x-1/2 backdrop-blur-md px-3.5 py-2 sm:px-6 sm:py-3.5 rounded-2xl shadow-lg border ${
                  isDarkMode ? 'bg-slate-900/95 border-slate-700' : 'bg-white/95 border-slate-200'
                }`
          }`}
        >
          <CompassFeedback
            distance={lastGuessResult.distance}
            bearing={lastGuessResult.bearing}
            compact={isCompassCompact}
            onClick={handleCompassTap}
          />
        </div>
      )}

      {/* Ultra-Clean, Compact Top Bar when Round is Finished */}
      {gameState?.status === 'finished' && (
        <div
          className={`absolute top-2.5 left-1/2 -translate-x-1/2 backdrop-blur-md px-3 py-2 rounded-2xl shadow-xl border z-30 flex flex-col gap-1.5 w-[calc(100%-16px)] max-w-3xl ${
            isDarkMode
              ? 'bg-slate-900/92 border-amber-500/50 text-white'
              : 'bg-white/95 border-amber-500/50 text-slate-900'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="font-extrabold text-xs sm:text-sm text-amber-400 truncate max-w-[220px] sm:max-w-[300px]">
                ★ {hiderCityCountry || t.zapiSpotlightFinalTitle}
              </span>

              {myWinningSummary.bestDistanceKm !== null && (
                <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/60 text-amber-300 font-mono font-extrabold text-[11px] flex items-center gap-1 shrink-0">
                  <Trophy className="w-3 h-3 text-amber-400 shrink-0" />
                  <span>
                    Pin #{myWinningSummary.winningPinNumber} ({Math.round(myWinningSummary.bestDistanceKm).toLocaleString()} km)
                  </span>
                </span>
              )}

              {activeRoundPoints > 0 && (
                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 font-mono font-extrabold text-[11px] shrink-0">
                  +{activeRoundPoints.toLocaleString()} {t.pointsUnit}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={zoomToExactZapi}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                  revealStage === 'zoom_zapi'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
                title={zoomZapiBtnLabel}
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">ZAPI</span>
              </button>

              <button
                type="button"
                onClick={zoomOutToAllPins}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                  revealStage === 'zoom_out_pins'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
                title={showAllPinsBtnLabel}
              >
                <GitCommitHorizontal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">#1-#3</span>
              </button>

              {hiderLandmarkInfo && (
                <button
                  type="button"
                  onClick={() => setShowLandmarkDetailsOnMap((v) => !v)}
                  className={`p-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                    showLandmarkDetailsOnMap
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                  title="Detalii Locație"
                >
                  <Info className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={handleReplayLocationSpeech}
                className="p-1.5 rounded-lg bg-blue-600/25 border border-blue-500/40 text-blue-300 hover:text-white text-[11px] font-bold cursor-pointer"
                title="Ascultă ZAPI"
              >
                <Volume2 className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => openMenuTab('share')}
                className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer shadow-sm"
                title="Distribuie Poza Jocului & Scorul"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>

              <button
                type="button"
                onClick={resetGame}
                className="hidden md:flex px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold rounded-lg items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{t.nextRound}</span>
              </button>
            </div>
          </div>

          {showLandmarkDetailsOnMap && hiderLandmarkInfo && (
            <p className={`text-xs leading-snug pt-1 border-t border-slate-700/50 ${isDarkMode ? 'text-slate-200' : 'text-slate-600'}`}>
              {hiderLandmarkInfo}
            </p>
          )}
        </div>
      )}

      {/* Collapsible ZAPI Hints & Team Chat Bar (Closed by default; opens ONLY when clicked!) */}
      <ZapiHintsPanel />

      {selectedLocation && canInteract && (
        <div className="hidden md:flex absolute bottom-6 right-6 z-[600] justify-end">
          <button
            type="button"
            onClick={confirmSelectedLocation}
            className={`min-h-[52px] ${pendingStyle.btnClass} text-white font-extrabold py-3.5 px-7 rounded-2xl shadow-2xl border-2 border-white/40 transition-transform active:scale-[0.98] flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer animate-pulse`}
          >
            <Navigation className="w-5 h-5" />
            <span>
              {t.confirmGuess} #{currentGuessesCount + 1}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
