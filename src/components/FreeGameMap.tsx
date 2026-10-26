/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { localizeLeafletControls } from '../utils/localizeLeafletControls';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useGame, getWinningPinSummary, calculateRoundPoints } from '../context/GameContext';
import { Navigation, RefreshCw, Crosshair, ZoomIn, GitCommitHorizontal, Volume2, Trophy, Share2, Info } from 'lucide-react';
import { ZONES } from '../constants';
import { motion, AnimatePresence } from 'motion/react';
import CompassFeedback from './CompassFeedback';
import ZapiHintsPanel from './ZapiHintsPanel';
import { ZapiFairyAvatar } from './ZapiFairyMascot';
import { Player } from '../types';

// Pin colors strictly by attempt index for YOUR pins:
// 1st Pin (idx 0) = GREEN (#10B981)
// 2nd Pin (idx 1) = BLUE (#3B82F6)
// 3rd Pin (idx 2) = RED (#EF4444)
function getAttemptPinStyle(attemptIndex: number) {
  if (attemptIndex === 0) {
    return {
      hex: '#10B981',
      shadow: 'rgba(16, 185, 129, 0.55)',
      btnClass: 'bg-emerald-600 hover:bg-emerald-500',
    };
  }
  if (attemptIndex === 1) {
    return {
      hex: '#3B82F6',
      shadow: 'rgba(37, 99, 235, 0.55)',
      btnClass: 'bg-blue-600 hover:bg-blue-500',
    };
  }
  return {
    hex: '#EF4444',
    shadow: 'rgba(239, 68, 68, 0.55)',
    btnClass: 'bg-red-600 hover:bg-red-500',
  };
}

// Distinct colors for OTHER players / OTHER teams so their pins & lines stand out clearly
const OTHER_PLAYER_COLORS = [
  '#A855F7', // Purple / Violet
  '#F97316', // Orange
  '#EC4899', // Pink / Magenta
  '#06B6D4', // Cyan / Turquoise
  '#EAB308', // Yellow / Gold
  '#14B8A6', // Teal
];

export default function FreeGameMap() {
  const {
    gameState,
    playerId,
    selectedLocation,
    setSelectedLocation,
    setMapCenter,
    placePinAtMapCenter,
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
    isTenRoundMilestoneOpen,
    continueAfterTenRounds,
    changeCategoryFromGame,
    maxGuessesPerRound,
  } = useGame();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  // Two-step end-of-round camera choreography:
  // 'zoom_zapi' (first 5.5s: close-up zoom on ZAPI's exact spot) -> 'zoom_out_pins' (zoom out to show lines & distances to #1, #2, #3 + other teams)
  const [revealStage, setRevealStage] = useState<'zoom_zapi' | 'zoom_out_pins'>('zoom_zapi');
  const [showLandmarkDetailsOnMap, setShowLandmarkDetailsOnMap] = useState(false);
  const [isCompassCompact, setIsCompassCompact] = useState(false);
  const compassTimerRef = useRef<number | null>(null);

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


  const currentZone = gameState?.zoneId ? ZONES[gameState.zoneId as keyof typeof ZONES] : ZONES.global;
  const currentPlayer = gameState?.players[playerId || ''];
  const currentGuessesCount = currentPlayer?.guesses?.length || 0;
  const myWinningSummary = getWinningPinSummary(currentPlayer?.guesses);
  const canInteract = gameState?.status === 'seeking' && currentGuessesCount < maxGuessesPerRound;
  const pendingStyle = getAttemptPinStyle(currentGuessesCount);

  const canInteractRef = useRef(canInteract);
  useEffect(() => {
    canInteractRef.current = canInteract;
  }, [canInteract]);

  // Listen to Mobile Joystick ('babel-map-joystick-pan' & 'babel-map-joystick-zoom') so the user can smoothly navigate & zoom the top map!
  useEffect(() => {
    const onJoystickPan = (e: Event) => {
      const map = mapRef.current;
      if (!map) return;
      const detail = (e as CustomEvent<{ dx: number; dy: number }>).detail;
      if (!detail) return;
      map.panBy([detail.dx, detail.dy], { animate: false });
      const c = map.getCenter();
      setMapCenter({ lat: c.lat, lng: c.lng });
    };
    const onJoystickZoom = (e: Event) => {
      const map = mapRef.current;
      if (!map) return;
      const detail = (e as CustomEvent<{ deltaZoom: number }>).detail;
      if (!detail) return;
      if (detail.deltaZoom > 0) {
        map.zoomIn(detail.deltaZoom);
      } else if (detail.deltaZoom < 0) {
        map.zoomOut(Math.abs(detail.deltaZoom));
      }
    };
    window.addEventListener('babel-map-joystick-pan', onJoystickPan);
    window.addEventListener('babel-map-joystick-zoom', onJoystickZoom);
    return () => {
      window.removeEventListener('babel-map-joystick-pan', onJoystickPan);
      window.removeEventListener('babel-map-joystick-zoom', onJoystickZoom);
    };
  }, [setMapCenter]);

  // Initialize Leaflet map once with 100% key-free localized world tiles (and automatic OSM fallback)
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [currentZone.center.lat, currentZone.center.lng],
      zoom: currentZone.zoom,
      minZoom: 2,
      maxZoom: 19,
      worldCopyJump: true,
      zoomControl: true,
      dragging: true,
      touchZoom: true,
    });

    map.getContainer().setAttribute('data-map-zoom', String(map.getZoom()));
    map.getContainer().setAttribute('data-map-min-zoom', String(map.getMinZoom()));
    map.getContainer().setAttribute('data-map-max-zoom', String(map.getMaxZoom()));
    map.on('zoomend', () => {
      map.getContainer().setAttribute('data-map-zoom', String(map.getZoom()));
    });

    setMapCenter({ lat: currentZone.center.lat, lng: currentZone.center.lng });

    const primaryTileUrl = `https://mt{s}.google.com/vt/lyrs=m&hl=${encodeURIComponent(
      languageCode || 'ro'
    )}&x={x}&y={y}&z={z}`;

    const tileLayer = L.tileLayer(primaryTileUrl, {
      attribution: '&copy; OpenStreetMap contributors',
      subdomains: ['0', '1', '2', '3'],
      maxZoom: 19,
    }).addTo(map);

    let switchedToOsmFallback = false;
    tileLayer.on('tileerror', () => {
      if (!switchedToOsmFallback) {
        switchedToOsmFallback = true;
        tileLayer.setUrl('https://tile.openstreetmap.org/{z}/{x}/{y}.png');
      }
    });

    tileLayerRef.current = tileLayer;

    const markersLayer = L.layerGroup().addTo(map);
    markersLayerRef.current = markersLayer;

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (!canInteractRef.current) return;
      setSelectedLocation({ lat: e.latlng.lat, lng: e.latlng.lng });
    });

    map.on('moveend', () => {
      const c = map.getCenter();
      setMapCenter({ lat: c.lat, lng: c.lng });
    });

    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(mapContainerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Update map tile language when user switches language
  useEffect(() => {
    localizeLeafletControls(mapRef.current, languageCode);
    if (!tileLayerRef.current) return;
    const nextUrl = `https://mt{s}.google.com/vt/lyrs=m&hl=${encodeURIComponent(
      languageCode || 'ro'
    )}&x={x}&y={y}&z={z}`;
    tileLayerRef.current.setUrl(nextUrl);
  }, [languageCode]);

  // Re-center map when zone changes or round resets to waiting/seeking
  useEffect(() => {
    if (!mapRef.current) return;
    if (gameState?.status === 'finished') return;
    mapRef.current.invalidateSize();
    mapRef.current.setView([currentZone.center.lat, currentZone.center.lng], currentZone.zoom);
    setMapCenter({ lat: currentZone.center.lat, lng: currentZone.center.lng });
  }, [currentZone.id, gameState?.round]);

  useEffect(() => {
    if (!mapRef.current) return;
    const tTimer = setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 100);
    return () => clearTimeout(tTimer);
  }, [mobileTab, gameState?.status]);

  const finalDistanceKm =
    currentPlayer?.score !== undefined && currentPlayer.score !== Infinity
      ? Math.round(currentPlayer.score)
      : lastGuessResult
      ? Math.round(lastGuessResult.distance)
      : null;

  const flyToExactZapiLocation = useCallback(() => {
    const map = mapRef.current;
    if (!map || !gameState?.hiderLocation) return;
    if (
      !Number.isFinite(gameState.hiderLocation.lat) ||
      !Number.isFinite(gameState.hiderLocation.lng)
    ) {
      return;
    }
    setRevealStage('zoom_zapi');
    try {
      map.invalidateSize();
      const size = map.getSize();
      if (size.x > 20 && size.y > 20) {
        map.flyTo([gameState.hiderLocation.lat, gameState.hiderLocation.lng], 16, {
          animate: true,
          duration: 1.4,
        });
      } else {
        map.setView([gameState.hiderLocation.lat, gameState.hiderLocation.lng], 16, {
          animate: false,
        });
      }
    } catch {
      try {
        map.setView([gameState.hiderLocation.lat, gameState.hiderLocation.lng], 16, {
          animate: false,
        });
      } catch {
        // ignore
      }
    }
  }, [gameState?.hiderLocation]);

  const flyOutToAllPins = useCallback(() => {
    const map = mapRef.current;
    if (!map || !gameState?.hiderLocation) return;
    if (
      !Number.isFinite(gameState.hiderLocation.lat) ||
      !Number.isFinite(gameState.hiderLocation.lng)
    ) {
      return;
    }
    setRevealStage('zoom_out_pins');

    try {
      map.invalidateSize();
      const size = map.getSize();

      const allPoints: [number, number][] = [
        [gameState.hiderLocation.lat, gameState.hiderLocation.lng],
      ];
      (Object.values(gameState.players || {}) as Player[]).forEach((p) => {
        if (p.role === 'hider') return;
        (p.guesses || []).forEach((g) => {
          if (Number.isFinite(g.lat) && Number.isFinite(g.lng)) {
            allPoints.push([g.lat, g.lng]);
          }
        });
      });

      if (allPoints.length > 1) {
        const bounds = L.latLngBounds(allPoints);
        const isDistinct =
          bounds.isValid() &&
          !bounds.getSouthWest().equals(bounds.getNorthEast());
        if (isDistinct && size.x > 20 && size.y > 20) {
          map.flyToBounds(bounds, {
            padding: [65, 65],
            maxZoom: 11,
            duration: 1.6,
          });
        } else if (isDistinct) {
          map.fitBounds(bounds, { padding: [50, 50], maxZoom: 11, animate: false });
        } else {
          map.setView([gameState.hiderLocation.lat, gameState.hiderLocation.lng], 10, {
            animate: false,
          });
        }
      } else {
        map.setView([gameState.hiderLocation.lat, gameState.hiderLocation.lng], 10, {
          animate: false,
        });
      }
    } catch {
      try {
        map.setView([gameState.hiderLocation.lat, gameState.hiderLocation.lng], 10, {
          animate: false,
        });
      } catch {
        // ignore
      }
    }
  }, [gameState?.hiderLocation, gameState?.players]);

  // Automatic 2-step camera choreography when round finishes:
  // Step 1 (0s): Zoom in close (Zoom 16) onto ZAPI's exact hiding location while ZAPI explains the location
  // Step 2 (5.5s): Zoom out to show all pins (#1 Green, #2 Blue, #3 Red + other teams) with colored lines & distances!
  useEffect(() => {
    if (gameState?.status !== 'finished' || !gameState.hiderLocation) {
      setRevealStage('zoom_zapi');
      return;
    }

    const startTimer = window.setTimeout(() => {
      flyToExactZapiLocation();
    }, 80);

    const zoomOutTimer = window.setTimeout(() => {
      flyOutToAllPins();
    }, 5500);

    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(zoomOutTimer);
    };
  }, [gameState?.status, gameState?.hiderLocation?.lat, gameState?.hiderLocation?.lng, flyToExactZapiLocation, flyOutToAllPins]);

  // Render markers & colored distance lines
  useEffect(() => {
    const layer = markersLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;

    layer.clearLayers();

    const teamAInfo = gameState?.teamA || { id: 'A', name: 'Vulturii Babel', logo: '🦅', colorHex: '#10B981' };
    const teamBInfo = gameState?.teamB || { id: 'B', name: 'Lupii Călători', logo: '🐺', colorHex: '#3B82F6' };
    const myTeamLogo =
      gameState?.roomId !== 'local_game'
        ? currentPlayer?.team === 'B'
          ? teamBInfo.logo
          : teamAInfo.logo
        : '★';

    const selfYouLabel = languageCode === 'ro' ? 'TU' : languageCode === 'en' ? 'YOU' : '★';

    // 1. Selected location pending confirmation (YOUR OWN unconfirmed pin: 1st Green, 2nd Blue, 3rd Red)
    if (selectedLocation && canInteract) {
      const style = getAttemptPinStyle(currentGuessesCount);
      const selectIcon = L.divIcon({
        className: 'custom-pin-selected',
        html: `<div style="width:36px;height:36px;border-radius:9999px;background:${style.hex};border:3px solid #FFFFFF;box-shadow:0 4px 16px ${style.shadow};color:#FFFFFF;font-size:13px;font-weight:900;display:flex;align-items:center;justify-content:center;font-family:monospace;cursor:pointer;">
          ${currentGuessesCount + 1}
        </div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });
      const selMarker = L.marker([selectedLocation.lat, selectedLocation.lng], { icon: selectIcon }).addTo(layer);
      selMarker.bindTooltip(
        `<strong>${myTeamLogo} ${selfYouLabel} · ✓ ${t.confirmPinBtn} #${currentGuessesCount + 1}</strong>`,
        { permanent: true, direction: 'top', offset: [0, -16] }
      );
      selMarker.on('click', () => {
        confirmSelectedLocation();
      });
    }

    // 1B. Teammate's Live "Ghost / Draft Pin" during seeking
    if (gameState?.roomId && gameState.roomId !== 'local_game' && gameState.status === 'seeking') {
      (Object.values(gameState.players || {}) as Player[]).forEach((player) => {
        if (player.id === playerId || player.role === 'hider') return;
        const isSameTeam =
          Boolean(currentPlayer?.team) && player.team === currentPlayer?.team;
        if (!isSameTeam || !player.draftPin) return;

        const pLogo = player.team === 'B' ? teamBInfo.logo : teamAInfo.logo;
        const draftIcon = L.divIcon({
          className: 'custom-pin-teammate-draft',
          html: `<div style="width:34px;height:34px;border-radius:9999px;background:rgba(16,185,129,0.25);border:3px dashed #34D399;box-shadow:0 0 16px rgba(52,211,153,0.7);display:flex;align-items:center;justify-content:center;font-size:15px;">
            ${pLogo}
          </div>`,
          iconSize: [34, 34],
          iconAnchor: [17, 17],
        });
        const dm = L.marker([player.draftPin.lat, player.draftPin.lng], { icon: draftIcon }).addTo(layer);
        dm.bindTooltip(
          `<strong>${pLogo} ${player.name} 📍</strong>`,
          { permanent: true, direction: 'top', offset: [0, -16] }
        );
      });
    }

    // 2. Confirmed Player Guesses:
    // - YOUR pins: #1 GREEN (#10B981), #2 BLUE (#3B82F6), #3 RED (#EF4444)
    // - The WINNING PIN (fewest km to ZAPI) gets a golden crown/trophy badge and non-overlapping tooltip!
    // - OTHER players / OTHER teams: Distinct colors so everyone sees clearly who placed which pin!
    let otherPlayerIndex = 0;
    (Object.values(gameState?.players || {}) as Player[]).forEach((player) => {
      if (player.role === 'hider') return;
      const isSelf = player.id === playerId;
      const isSameTeam =
        Boolean(currentPlayer?.team) &&
        player.team === currentPlayer?.team &&
        gameState?.roomId !== 'local_game';
      if (!isSelf && !isSameTeam && gameState?.status !== 'finished') return;

      const pTeamInfo = player.team === 'B' ? teamBInfo : teamAInfo;
      const pLogo =
        gameState?.roomId !== 'local_game' ? pTeamInfo.logo : '★';

      const distinctOtherColor = isSameTeam
        ? '#06B6D4' // Cyan for teammate
        : OTHER_PLAYER_COLORS[otherPlayerIndex % OTHER_PLAYER_COLORS.length];
      if (!isSelf && !isSameTeam) {
        otherPlayerIndex += 1;
      }

      const playerWinSummary = getWinningPinSummary(player.guesses);

      (player.guesses || []).forEach((guess, idx) => {
        const selfStyle = getAttemptPinStyle(idx);
        const pinHex = isSelf ? selfStyle.hex : distinctOtherColor;
        const isWinningPinForPlayer =
          ((player.guesses || []).length >= 2 || gameState?.status === 'finished') &&
          idx === playerWinSummary.winningPinIndex;

        const ringStyle = isWinningPinForPlayer
          ? 'border:3px solid #FDE047;outline:3px solid #F59E0B;'
          : isSelf
          ? 'border:3px solid #FFFFFF;'
          : isSameTeam
          ? 'border:3px dashed #FDE047;outline:2px solid #06B6D4;'
          : 'border:3px solid #FFFFFF;outline:2px solid #0F172A;';

        const badgeIcon = isWinningPinForPlayer ? '🏆' : pLogo;

        const guessIcon = L.divIcon({
          className: 'custom-pin-guess',
          html: `<div style="position:relative;width:40px;height:40px;display:flex;align-items:center;justify-content:center;">
            <div style="width:${isWinningPinForPlayer ? '34px' : '30px'};height:${isWinningPinForPlayer ? '34px' : '30px'};border-radius:9999px;background:${pinHex};${ringStyle}box-shadow:0 4px 14px rgba(0,0,0,0.55);color:#FFFFFF;font-size:13px;font-weight:900;display:flex;align-items:center;justify-content:center;font-family:monospace;">
              ${idx + 1}
            </div>
            <span style="position:absolute;top:-10px;right:-6px;font-size:13px;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.85));">${badgeIcon}</span>
          </div>`,
          iconSize: [40, 40],
          iconAnchor: [20, 20],
        });

        const ownerTag = isSelf
          ? `${pLogo} ${selfYouLabel}`
          : isSameTeam
          ? `${pLogo} ${player.name}`
          : `${pLogo} ${player.name} (${pTeamInfo.name})`;

        // Stagger tooltip directions with generous offset so pins #1, #2, #3 NEVER overlap the pin circle!
        const tooltipDir: 'top' | 'left' | 'right' = isWinningPinForPlayer
          ? 'top'
          : idx === 0
          ? 'left'
          : 'right';
        const tooltipOffset: [number, number] =
          tooltipDir === 'top'
            ? [0, -24]
            : tooltipDir === 'left'
            ? [-22, 0]
            : [22, 0];

        const m = L.marker([guess.lat, guess.lng], { icon: guessIcon }).addTo(layer);
        const compactPinLabel = isSelf
          ? `${isWinningPinForPlayer ? '🏆 ' : ''}#${idx + 1}${Number.isFinite(guess.distance) ? ` · ${Math.round(guess.distance).toLocaleString()} km` : ' ✓'}`
          : `${ownerTag} #${idx + 1}${Number.isFinite(guess.distance) ? ` · ${Math.round(guess.distance).toLocaleString()} km` : ' ✓'}`;
        m.bindTooltip(`<strong>${compactPinLabel}</strong>`, {
          permanent: true,
          direction: tooltipDir,
          offset: tooltipOffset,
        });

        // When round is finished, draw a colored line from ZAPI's exact location to EVERY pin (#1, #2, #3 and other players' pins)!
        if (gameState?.status === 'finished' && gameState.hiderLocation) {
          L.polyline(
            [
              [guess.lat, guess.lng],
              [gameState.hiderLocation.lat, gameState.hiderLocation.lng],
            ],
            {
              color: pinHex,
              weight: isWinningPinForPlayer ? 4.5 : isSelf ? 3.5 : 2.5,
              dashArray: isWinningPinForPlayer ? undefined : isSelf ? '8, 6' : '4, 6',
              opacity: isWinningPinForPlayer ? 1 : isSelf ? 0.9 : 0.8,
            }
          ).addTo(layer);
        }
      });
    });

    // 3. Actual ZAPI hider location when round is finished (Short, clean tooltip below star)
    if (gameState?.status === 'finished' && gameState.hiderLocation) {
      const targetIcon = L.divIcon({
        className: 'custom-pin-target',
        html: `<div style="width:40px;height:40px;border-radius:9999px;background:#F59E0B;border:4px solid #FFFFFF;box-shadow:0 0 24px rgba(245,158,11,0.9);display:flex;align-items:center;justify-content:center;color:#0F172A;font-weight:900;font-size:18px;">
          ★
        </div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
      });

      const targetMarker = L.marker([gameState.hiderLocation.lat, gameState.hiderLocation.lng], {
        icon: targetIcon,
      }).addTo(layer);
      const rawTitle = hiderCityCountry || t.zapiLocation;
      const shortTitle = rawTitle.split('(')[0].trim();
      targetMarker.bindTooltip(`<strong>★ ZAPI: ${shortTitle}</strong>`, {
        permanent: true,
        direction: 'bottom',
        offset: [0, 18],
      });
    }
  }, [
    selectedLocation,
    canInteract,
    currentGuessesCount,
    gameState,
    playerId,
    currentPlayer,
    languageCode,
    t.zapiLocation,
    t.confirmPinBtn,
    t.pointsUnit,
    hiderCityCountry,
    finalDistanceKm,
    confirmSelectedLocation,
  ]);

  const handleReplayLocationSpeech = () => {
    const cityStr = hiderCityCountry || gameState?.hiderCityCountry || '';
    const infoStr = hiderLandmarkInfo || gameState?.hiderLandmarkInfo || '';
    const textToSpeak = `${cityStr}${infoStr ? `. ${infoStr}` : ''}`;
    if (textToSpeak) {
      speakHint(textToSpeak);
    }
  };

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


  return (
    <div className={`relative w-full h-full overflow-hidden ${isDarkMode ? 'bg-slate-950' : 'bg-slate-100'}`}>
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Small, persistent ZAPI presence: visible in play without taking the map center. */}
      {gameState?.status !== 'finished' && (
        <div className="absolute top-3 right-3 md:top-14 z-[430] pointer-events-none opacity-90">
          <ZapiFairyAvatar size="sm" mode="wand-touch" />
        </div>
      )}

      {/* Map-first play controls float over the map; photos and the full control
          workspace remain available from the header on demand. */}
      {gameState?.status === 'seeking' && mobileTab !== 'controls' && canInteract && (
        <div data-testid="map-pin-actions" className="absolute bottom-3 left-1/2 -translate-x-1/2 z-[610] w-[min(94%,28rem)] flex items-center justify-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={placePinAtMapCenter}
            className="min-h-12 flex-1 min-w-0 rounded-2xl border border-white/40 bg-slate-950/65 px-2 text-xs sm:text-sm font-bold text-white shadow-xl backdrop-blur-md active:scale-[0.98]"
          >
            <Crosshair className="mr-2 inline h-4 w-4" />
            {t.placePinCenterBtn}
          </button>
          <button
            type="button"
            disabled={!selectedLocation}
            onClick={confirmSelectedLocation}
            className={`min-h-12 flex-1 min-w-0 rounded-2xl border border-white/40 px-2 text-xs sm:text-sm font-extrabold text-white shadow-xl backdrop-blur-md disabled:cursor-not-allowed disabled:opacity-50 ${pendingStyle.btnClass}`}
          >
            <Navigation className="mr-2 inline h-4 w-4" />
            {t.confirmPinBtn} #{currentGuessesCount + 1}
          </button>
        </div>
      )}

      {/* Settings and secondary actions are reachable without reserving a sidebar. */}
      <button
        type="button"
        onClick={() => {
          window.dispatchEvent(new Event('babel-open-game-menu'));
        }}
        className="absolute right-3 top-3 z-[620] hidden min-h-11 items-center gap-2 rounded-xl border border-white/50 bg-slate-950/75 px-3 text-xs font-bold text-white shadow-lg backdrop-blur-md md:flex"
        aria-label={languageCode === 'ro' ? 'Deschide meniul' : 'Open menu'}
      >
        <Info className="h-4 w-4" />
        {languageCode === 'ro' ? 'Meniu' : 'Menu'}
      </button>

      {/* Center Crosshair on Mobile when seeking so 'Pune Pinul' drops right at center */}
      {canInteract && !selectedLocation && (
        <div className="md:hidden pointer-events-none absolute inset-0 flex items-center justify-center z-[420]">
          <Crosshair className="w-7 h-7 text-blue-500/75 drop-shadow" />
        </div>
      )}

      {/* Floating Emojis Overlay */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-[500]">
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

      {/* Top Compass & Distance Feedback Overlay:
          First 3 seconds: Full size in top-center.
          After 3 seconds: Small, translucent badge right next to the + and - zoom buttons (top-2.5 left-12)! */}
      {lastGuessResult && gameState?.status === 'seeking' && (
        <div
          className={`absolute z-[450] transition-all duration-500 ease-in-out ${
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

      {/* Ultra-Clean, Compact Top Bar when Round is Finished (Leaves 90% of the Map Open & Unobstructed!) */}
      {gameState?.status === 'finished' && (
        <div
          className={`absolute top-2.5 left-1/2 -translate-x-1/2 backdrop-blur-md px-3 py-2 rounded-2xl shadow-xl border z-[500] flex flex-col gap-1.5 w-[calc(100%-16px)] max-w-3xl ${
            isDarkMode
              ? 'bg-slate-900/92 border-amber-500/50 text-white'
              : 'bg-white/95 border-amber-500/50 text-slate-900'
          }`}
        >
          {/* Single Compact Row: Location + Winning Pin + Points + Action Icons */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Left: Location & Winning Pin Badge */}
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

            {/* Right: Compact Map Controls + Share Modal Trigger + Next Round */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={flyToExactZapiLocation}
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
                onClick={flyOutToAllPins}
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
                className="flex px-3 py-2 min-h-10 bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold rounded-lg items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{t.nextRound}</span>
              </button>
            </div>
          </div>

          {/* Optional Collapsible Landmark Description (Only when Info icon is clicked) */}
          {showLandmarkDetailsOnMap && hiderLandmarkInfo && (
            <p className={`text-xs leading-snug pt-1 border-t border-slate-700/50 ${isDarkMode ? 'text-slate-200' : 'text-slate-600'}`}>
              {hiderLandmarkInfo}
            </p>
          )}
        </div>
      )}

      {/* 10-Round Milestone Modal Overlay on Map: ZAPI asks whether to continue or change category! */}
      {isTenRoundMilestoneOpen && (
        <div className="absolute inset-0 z-[750] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl border-2 border-amber-400/80 bg-gradient-to-b from-slate-900 via-emerald-950/90 to-slate-950 p-6 shadow-2xl text-white space-y-4">
            <div className="flex items-center gap-3.5">
              <ZapiFairyAvatar size="lg" mode="wand-touch" />
              <div>
                <div className="text-xs font-black uppercase tracking-wider text-amber-400">
                  ✨ ZAPI · {gameState?.round || 10} {languageCode === 'ro' ? 'Runde Complete!' : 'Rounds Completed!'}
                </div>
                <h3 className="text-base sm:text-lg font-extrabold leading-snug mt-0.5">
                  {languageCode === 'ro'
                    ? '„Am terminat 10 runde împreună! Continuăm jocul sau vrei să schimbăm categoria?”'
                    : '“We finished 10 rounds together! Do we continue playing, or would you like to change the category?”'}
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={continueAfterTenRounds}
                className="min-h-[48px] px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-transform active:scale-95"
              >
                <RefreshCw className="w-4 h-4 shrink-0" />
                <span>
                  {languageCode === 'ro'
                    ? `Continuăm! (Runda ${(gameState?.round || 10) + 1})`
                    : `Continue! (Round ${(gameState?.round || 10) + 1})`}
                </span>
              </button>

              <button
                type="button"
                onClick={changeCategoryFromGame}
                className="min-h-[48px] px-4 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-transform active:scale-95"
              >
                <span>🗂️</span>
                <span>
                  {languageCode === 'ro' ? 'Schimbă Categoria' : 'Change Category'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible ZAPI Hints & Team Chat Bar (Closed by default; opens ONLY when clicked!) */}
      <ZapiHintsPanel />

      {/* Confirm Guess Action Button (Desktop/Laptop) */}
        {selectedLocation && canInteract && mobileTab === 'controls' && (
          <div className="hidden md:flex absolute bottom-6 right-6 z-[600] justify-end">
            <button
              type="button"
              onClick={confirmSelectedLocation}
              className={`min-h-[52px] ${pendingStyle.btnClass} text-white font-extrabold py-3.5 px-7 rounded-2xl shadow-2xl border-2 border-white/40 transition-transform active:scale-[0.98] flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer animate-pulse`}
            >
              <Navigation className="w-5 h-5" />
              <span>{t.confirmGuess} #{currentGuessesCount + 1}</span>
            </button>
          </div>
        )}
    </div>
  );
}
