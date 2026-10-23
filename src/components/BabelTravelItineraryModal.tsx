/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  useGame,
  buildBabelTravelSearchUrl,
  DiscoveredDestinationItem,
} from '../context/GameContext';
import {
  X,
  Plane,
  ExternalLink,
  Search,
  Sparkles,
  Check,
  Copy,
  RefreshCw,
  Compass,
  MapPin,
  Heart,
  Share2,
} from 'lucide-react';
import { ZapiFairyAvatar } from './ZapiFairyMascot';

export default function BabelTravelItineraryModal() {
  const {
    isTravelListModalOpen,
    setIsTravelListModalOpen,
    isTenRoundMilestoneOpen,
    continueAfterTenRounds,
    changeCategoryFromGame,
    roundHistory,
    gameState,
    hiderCityCountry,
    hiderLandmarkInfo,
    lastRoundPoints,
    totalPoints,
    currentLanguage,
    t,
  } = useGame();

  const isRo = currentLanguage.code === 'ro';

  // Ensure the list always includes at least the current finished round if roundHistory is somehow empty
  const displayLocations: DiscoveredDestinationItem[] = useMemo(() => {
    const recentTen = roundHistory.slice(-10);
    if (recentTen.length > 0) {
      return recentTen;
    }
    const fallbackCity = hiderCityCountry || gameState?.hiderCityCountry || '';
    if (fallbackCity && gameState?.hiderLocation) {
      return [
        {
          id: 'current_round',
          roundNumber: gameState.round || 1,
          cityCountry: fallbackCity.replace(/^★\s*/, '').trim(),
          landmarkInfo: hiderLandmarkInfo || gameState.hiderLandmarkInfo || '',
          lat: gameState.hiderLocation.lat,
          lng: gameState.hiderLocation.lng,
          distanceKm: null,
          pointsEarned: lastRoundPoints || 0,
          categoryId: gameState.categoryId || 'historical',
          timestamp: Date.now(),
        },
      ];
    }
    return [];
  }, [
    roundHistory,
    hiderCityCountry,
    hiderLandmarkInfo,
    gameState?.hiderCityCountry,
    gameState?.hiderLandmarkInfo,
    gameState?.hiderLocation,
    gameState?.round,
    gameState?.categoryId,
    lastRoundPoints,
  ]);

  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [copiedItinerary, setCopiedItinerary] = useState(false);

  useEffect(() => {
    if (isTravelListModalOpen) {
      const nextSel: Record<string, boolean> = {};
      displayLocations.forEach((loc) => {
        nextSel[loc.id] = true;
      });
      setSelectedIds(nextSel);
    }
  }, [isTravelListModalOpen, displayLocations]);

  if (!isTravelListModalOpen) return null;

  const toggleSelectLocation = (id: string) => {
    setSelectedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const selectedDestinations = displayLocations.filter(
    (loc) => selectedIds[loc.id] !== false
  );

  const sessionPointsSum = displayLocations.reduce(
    (acc, item) => acc + (item.pointsEarned || 0),
    0
  );
  const effectivePoints = Math.max(totalPoints, sessionPointsSum);

  const buildShareableItineraryText = () => {
    const header = isRo
      ? `🌍 PAȘAPORTUL MEU BABEL SEEKER (${displayLocations.length} Locuri Descoperite — ${effectivePoints.toLocaleString()} XP/Puncte):\n\n`
      : `🌍 MY BABEL SEEKER PASSPORT (${displayLocations.length} Discovered Places — ${effectivePoints.toLocaleString()} XP/Points):\n\n`;

    const lines = displayLocations.map((item, idx) => {
      const placeId = `loc_${item.lat.toFixed(4)}_${item.lng.toFixed(4)}`.replace(/[^a-zA-Z0-9_-]/g, '_');
      const searchUrl = buildBabelTravelSearchUrl(item.cityCountry, {
        place_id: placeId,
        name: item.landmarkInfo ? item.landmarkInfo.split('—')[0].trim() : item.cityCountry,
        lat: String(item.lat),
        lng: String(item.lng),
        lang: currentLanguage.code,
        round: String(item.roundNumber || idx + 1),
      });
      return `${idx + 1}. ★ ${item.cityCountry} (+${(item.pointsEarned || 0).toLocaleString()} pct)\n   ${
        item.landmarkInfo ? `${item.landmarkInfo}\n   ` : ''
      }✈️ Vreau să ajung aici (BABEL.TRAVEL): ${searchUrl}`;
    });

    return header + lines.join('\n\n');
  };

  const handleCopyFullList = async () => {
    try {
      await navigator.clipboard.writeText(buildShareableItineraryText());
      setCopiedItinerary(true);
      setTimeout(() => setCopiedItinerary(false), 4000);
    } catch {
      // ignore
    }
  };

  const handleShareWhatsAppList = () => {
    const text = buildShareableItineraryText();
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      dir={currentLanguage.dir || 'ltr'}
      className="fixed inset-0 z-[1200] bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
    >
      <div className="bg-slate-900 border-2 border-amber-400/70 rounded-3xl max-w-2xl w-full p-4 sm:p-6 text-white relative shadow-[0_0_50px_rgba(251,191,36,0.28)] space-y-4 my-auto max-h-[94dvh] overflow-y-auto">
        {/* Close Button */}
        <button
          type="button"
          onClick={() => setIsTravelListModalOpen(false)}
          className="absolute top-3.5 right-3.5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          title={isRo ? 'Închide' : 'Close'}
        >
          <X className="w-5 h-5" />
        </button>

        {/* TOP HEADER: ZAPI 10-Round Milestone OR Travel Passport Header */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-emerald-950/95 via-slate-900 to-amber-950/90 border border-amber-400/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 pr-6">
            <ZapiFairyAvatar size="sm" mode="wand-touch" />
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-400/20 border border-amber-400/50 text-amber-300 text-[10px] font-mono font-extrabold uppercase tracking-wider mb-1">
                <Plane className="w-3 h-3" />
                <span>PAȘAPORT LOCURI DESCOPERITE · BABEL SEEKER</span>
              </div>
              <h2 className="text-sm sm:text-lg font-extrabold font-display text-white leading-snug">
                {isTenRoundMilestoneOpen
                  ? isRo
                    ? `🎉 Felicitări! Ai finalizat ${gameState?.round || 10} runde împreună cu ZAPI!`
                    : `🎉 Congratulations! You finished ${gameState?.round || 10} rounds with ZAPI!`
                  : isRo
                  ? `🌍 Locuri Descoperite & Favorite (${displayLocations.length})`
                  : `🌍 Discovered Places & Favorites (${displayLocations.length})`}
              </h2>
              <p className="text-xs text-emerald-200/90 leading-snug mt-0.5">
                {isRo
                  ? 'Apasă pe „Vreau să ajung aici” pentru orice loc dezvăluit ca să continui planificarea călătoriei în Babel.Travel cu coordonatele și limba păstrate.'
                  : 'Click "I want to get here" for any revealed place to continue planning your trip in Babel.Travel with coordinates and language preserved.'}
              </p>
            </div>
          </div>
        </div>

        {/* 10-ROUND MILESTONE QUESTION FROM ZAPI: "Continuăm sau vrei să schimbăm categoria?" */}
        {isTenRoundMilestoneOpen && (
          <div className="p-3.5 rounded-2xl bg-slate-950 border-2 border-emerald-500/60 space-y-2.5 shadow-md">
            <div className="text-xs sm:text-sm font-extrabold text-amber-300 flex items-center gap-2">
              <span>🪄</span>
              <span>
                {isRo
                  ? 'ZAPI întreabă: „Continuăm jocul cu runda următoare sau vrei să schimbăm categoria?”'
                  : 'ZAPI asks: "Do we continue with the next round or would you like to change the category?"'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={continueAfterTenRounds}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                <RefreshCw className="w-4 h-4 shrink-0" />
                <span>
                  {isRo
                    ? `Continuăm Jocul (Runda ${(gameState?.round || 10) + 1})`
                    : `Continue Playing (Round ${(gameState?.round || 10) + 1})`}
                </span>
              </button>
              <button
                type="button"
                onClick={changeCategoryFromGame}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                <Compass className="w-4 h-4 shrink-0" />
                <span>
                  {isRo
                    ? 'Schimbă Categoria (Direct la Categorii)'
                    : 'Change Category (Go to Categories)'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* PASSPORT SUMMARY & FAVORITES */}
        <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="text-xs text-slate-300">
            <span className="font-extrabold text-amber-300">
              {isRo ? 'Progres Sesiune:' : 'Session Progress:'}
            </span>{' '}
            {effectivePoints.toLocaleString()} {t.pointsUnit} · {selectedDestinations.length}{' '}
            {isRo ? 'locuri marcate ca favorite' : 'places marked as favorites'}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyFullList}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedItinerary ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="text-emerald-300">{isRo ? 'Copiat!' : 'Copied!'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{isRo ? 'Copiază Pașaportul' : 'Copy Passport'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleShareWhatsAppList}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/50 text-emerald-300 text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>WhatsApp</span>
            </button>
          </div>
        </div>

        {/* COMPLETE LIST OF DISCOVERED DESTINATIONS (ROUNDS 1..10) WITH DIRECT BABEL.TRAVEL SEARCH LINKS */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                {isRo
                  ? `Destinațiile Descoperite (${displayLocations.length}) — Caută Fiecare Loc pe BABEL.TRAVEL:`
                  : `Discovered Destinations (${displayLocations.length}) — Search Each Place on BABEL.TRAVEL:`}
              </span>
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              {isRo ? 'Bifează ❤️ pt. circuit' : 'Check ❤️ for circuit'}
            </span>
          </div>

          {displayLocations.length === 0 ? (
            <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 text-center text-xs text-slate-400">
              {isRo
                ? 'Joacă prima rundă pentru a adăuga destinații în pașaportul tău BABEL.TRAVEL!'
                : 'Play your first round to add destinations to your BABEL.TRAVEL passport!'}
            </div>
          ) : (
            <div className="space-y-2 max-h-[44dvh] overflow-y-auto pr-1">
              {displayLocations.map((item, idx) => {
                const isChecked = selectedIds[item.id] !== false;
                const placeId = `loc_${item.lat.toFixed(4)}_${item.lng.toFixed(4)}`.replace(
                  /[^a-zA-Z0-9_-]/g,
                  '_'
                );
                const countryPart = item.cityCountry.includes(',')
                  ? item.cityCountry.split(',').slice(-1)[0].trim()
                  : item.cityCountry;
                const isRemoteCategory =
                  item.categoryId === 'abandoned_mystery' ||
                  item.categoryId === 'nature_extreme';
                const accessPointType = isRemoteCategory
                  ? 'nearest_practical_gateway'
                  : 'direct_landmark';

                const mainSearchUrl = buildBabelTravelSearchUrl(item.cityCountry, {
                  place_id: placeId,
                  name: item.landmarkInfo
                    ? item.landmarkInfo.split('—')[0].trim()
                    : item.cityCountry,
                  country: countryPart,
                  lat: String(item.lat),
                  lng: String(item.lng),
                  access_point_type: accessPointType,
                  lang: currentLanguage.code,
                  round: String(item.roundNumber || idx + 1),
                });

                return (
                  <div
                    key={item.id}
                    className={`p-3 rounded-2xl border transition-all flex flex-col gap-2 ${
                      isChecked
                        ? 'bg-slate-950/95 border-amber-500/45 shadow-sm'
                        : 'bg-slate-950/50 border-slate-800 opacity-75'
                    }`}
                  >
                    {/* Top row: Round # Badge, Favorite Checkbox, City & Country, Distance & Points */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleSelectLocation(item.id)}
                          className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                            isChecked
                              ? 'bg-rose-500/20 border-rose-400 text-rose-400'
                              : 'bg-slate-900 border-slate-700 text-slate-500'
                          }`}
                          title={
                            isRo
                              ? 'Marchează ca favorit în Pașaport'
                              : 'Mark as favorite in Passport'
                          }
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${isChecked ? 'fill-rose-400' : ''}`}
                          />
                        </button>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-blue-600/25 border border-blue-500/40 text-blue-300 font-mono text-[10px] font-black">
                              #{idx + 1} (Runda {item.roundNumber})
                            </span>
                            <span className="font-extrabold text-xs sm:text-sm text-amber-400">
                              ★ {item.cityCountry}
                            </span>
                            {isRemoteCategory && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[9px] font-mono text-slate-300">
                                {isRo ? 'Punct acces apropiat' : 'Nearest gateway'}
                              </span>
                            )}
                          </div>
                          {item.landmarkInfo && (
                            <p className="text-[11px] text-slate-300 leading-snug mt-1 line-clamp-2">
                              {item.landmarkInfo}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col items-end shrink-0 gap-1">
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono font-black text-[11px]">
                          +{(item.pointsEarned || 0).toLocaleString()} {t.pointsUnit}
                        </span>
                        {item.distanceKm !== null && (
                          <span className="text-[10px] font-mono text-slate-400">
                            📍 {item.distanceKm.toLocaleString()} km
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Bottom row: Verified Destination Contract Link ("Vreau să ajung aici") */}
                    <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono text-slate-400 truncate">
                        ID: {placeId} · {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                      </span>
                      <a
                        href={mainSearchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[34px] px-3.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px] flex items-center justify-center gap-1.5 shadow-sm cursor-pointer shrink-0"
                      >
                        <Plane className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isRo ? 'Vreau să ajung aici' : 'I want to get here'}
                        </span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
          <a
            href="https://babel.travel/?utm_source=babel_seeker_footer"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-extrabold text-amber-400 hover:underline flex items-center gap-1.5"
          >
            <Plane className="w-3.5 h-3.5" />
            <span>babel.travel</span>
            <ExternalLink className="w-3 h-3" />
          </a>

          <button
            type="button"
            onClick={() => setIsTravelListModalOpen(false)}
            className="min-h-[38px] px-5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
          >
            {isRo ? 'Înapoi la Joc' : 'Back to Game'}
          </button>
        </div>
      </div>
    </div>
  );
}
