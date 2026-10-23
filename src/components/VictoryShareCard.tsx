/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useCallback } from 'react';
import { useGame, getWinningPinSummary } from '../context/GameContext';
import {
  Trophy,
  Share2,
  Check,
  ExternalLink,
  Plane,
  Sparkles,
  MessageCircle,
  Send,
  Globe,
  Download,
  Image as ImageIcon,
} from 'lucide-react';
import { Player } from '../types';
import { generateGameSharePoster } from '../utils/sharePosterGenerator';

/**
 * Returns a clean public URL for social network crawlers (Facebook, WhatsApp, Telegram, X).
 * CRITICAL: Never returns the internal `ais-dev-*.run.app` or `ais-pre-*.run.app` preview URL
 * to social network scrapers, because Google's preview proxy returns `<title>Cookie check</title>`
 * and the Google AI Studio logo when scraped by Facebook!
 * Instead, uses https://babel.travel (or the custom production domain when deployed on babel.travel).
 */
export function getPublicSocialShareUrl(params: {
  cityTitle: string;
  totalPoints: number;
  roomId?: string;
}): string {
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const isAiStudioPreviewHost =
    !host ||
    host.includes('ais-dev-') ||
    host.includes('ais-pre-') ||
    host.endsWith('.run.app') ||
    host === 'localhost';

  const base = isAiStudioPreviewHost
    ? 'https://babel.travel/'
    : `${window.location.origin}${window.location.pathname}`;

  const url = new URL(base);
  url.searchParams.set('game', 'babel_seeker');
  if (params.cityTitle && params.cityTitle !== 'BABEL.TRAVEL') {
    url.searchParams.set('destination', params.cityTitle);
  }
  if (params.totalPoints > 0) {
    url.searchParams.set('points', String(params.totalPoints));
  }
  if (params.roomId && params.roomId !== 'local_game') {
    url.searchParams.set('room', params.roomId);
  }
  return url.toString();
}

export default function VictoryShareCard({
  compact = false,
  alwaysVisibleInMenu = false,
}: {
  compact?: boolean;
  alwaysVisibleInMenu?: boolean;
}) {
  const {
    gameState,
    playerId,
    isDarkMode,
    t,
    lastRoundPoints,
    hiderCityCountry,
    hiderLandmarkInfo,
    babelUser,
    totalPoints,
    languageCode,
  } = useGame();

  const isRo = languageCode === 'ro';
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedImageNotice, setCopiedImageNotice] = useState<string | null>(null);
  const [posterDataUrl, setPosterDataUrl] = useState<string>('');
  const [posterBlob, setPosterBlob] = useState<Blob | null>(null);

  const currentPlayer = gameState?.players[playerId || ''];
  const guesses = currentPlayer?.guesses || [];
  const winningPin = getWinningPinSummary(guesses);
  const winningPinNum =
    winningPin?.winningPinNumber ?? currentPlayer?.winningPinNumber ?? null;

  const bestDist =
    winningPin.bestDistanceKm !== null
      ? winningPin.bestDistanceKm
      : currentPlayer?.score !== undefined && currentPlayer.score !== Infinity
      ? Math.round(currentPlayer.score)
      : babelUser?.bestDistanceKm !== null && babelUser?.bestDistanceKm !== undefined
      ? Math.round(babelUser.bestDistanceKm)
      : 0;

  const points =
    lastRoundPoints ??
    currentPlayer?.points ??
    winningPin?.points ??
    totalPoints ??
    0;
  const cityTitle =
    hiderCityCountry || gameState?.hiderCityCountry || 'BABEL.TRAVEL';
  const landmarkDesc = hiderLandmarkInfo || gameState?.hiderLandmarkInfo || '';

  const isMultiplayer =
    Boolean(gameState?.roomId) && gameState?.roomId !== 'local_game';
  const myTeamId = currentPlayer?.team || 'A';
  const myTeamInfo =
    myTeamId === 'B'
      ? gameState?.teamB || {
          id: 'B',
          name: 'Lupii Călători',
          logo: '🐺',
          colorHex: '#3B82F6',
        }
      : gameState?.teamA || {
          id: 'A',
          name: 'Vulturii Babel',
          logo: '🦅',
          colorHex: '#10B981',
        };

  const seekers = (Object.values(gameState?.players || {}) as Player[]).filter(
    (p) => p.role === 'seeker'
  );
  const myTeammates = seekers.filter((p) => (p.team || 'A') === myTeamId);
  const hasTeamComboBonus =
    isMultiplayer &&
    myTeammates.length >= 2 &&
    myTeammates.every((p) => (p.score ?? Infinity) <= 250);
  const totalDisplayPoints = points + (hasTeamComboBonus ? 1000 : 0);

  const pin1Km = guesses[0] ? Math.round(guesses[0].distance) : null;
  const pin2Km = guesses[1] ? Math.round(guesses[1].distance) : null;
  const pin3Km = guesses[2] ? Math.round(guesses[2].distance) : null;

  const pin1Str = pin1Km !== null ? `${pin1Km.toLocaleString()} km` : '—';
  const pin2Str = pin2Km !== null ? `${pin2Km.toLocaleString()} km` : '—';
  const pin3Str = pin3Km !== null ? `${pin3Km.toLocaleString()} km` : '—';

  // Generate the real 1200x630 Game Round Image Poster ("Jocul în sine" with Map, ZAPI, Pins #1/#2/#3, and Score)
  useEffect(() => {
    let cancelled = false;
    generateGameSharePoster({
      cityTitle,
      landmarkDesc,
      pin1Km,
      pin2Km,
      pin3Km,
      winningPinNum,
      roundPoints: totalDisplayPoints,
      totalPoints: Math.max(totalPoints, totalDisplayPoints),
      teamName: isMultiplayer ? myTeamInfo.name : undefined,
      teamLogo: isMultiplayer ? myTeamInfo.logo : undefined,
      isRo,
    }).then(({ dataUrl, blob }) => {
      if (!cancelled) {
        setPosterDataUrl(dataUrl);
        setPosterBlob(blob);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    cityTitle,
    landmarkDesc,
    pin1Km,
    pin2Km,
    pin3Km,
    winningPinNum,
    totalDisplayPoints,
    totalPoints,
    isMultiplayer,
    myTeamInfo.name,
    myTeamInfo.logo,
    isRo,
  ]);

  if (!alwaysVisibleInMenu && (!gameState || gameState.status !== 'finished')) {
    return null;
  }

  // Clean public URL that NEVER triggers AI Studio's "Cookie check" preview!
  const publicSocialUrl = getPublicSocialShareUrl({
    cityTitle,
    totalPoints: Math.max(totalPoints, totalDisplayPoints),
    roomId: gameState?.roomId,
  });

  const babelTravelDestinationUrl = `https://babel.travel/?destination=${encodeURIComponent(
    cityTitle
  )}&utm_source=babel_seeker_game&points=${totalPoints || totalDisplayPoints}`;

  const shareBragText =
    `🏆 BABEL SEEKER by BABEL.TRAVEL\n` +
    `${isMultiplayer ? `${myTeamInfo.logo} Echipa ${myTeamInfo.name} · ` : ''}Am găsit-o pe ZAPI în ${cityTitle}!\n` +
    `🟢 Pin #1: ${pin1Str}${winningPinNum === 1 ? ` 🏆 CÂȘTIGĂTOR (+${totalDisplayPoints.toLocaleString()} PTS)` : ''}\n` +
    `🔵 Pin #2: ${pin2Str}${winningPinNum === 2 ? ` 🏆 CÂȘTIGĂTOR (+${totalDisplayPoints.toLocaleString()} PTS)` : ''}\n` +
    `🔴 Pin #3: ${pin3Str}${winningPinNum === 3 ? ` 🏆 CÂȘTIGĂTOR (+${totalDisplayPoints.toLocaleString()} PTS)` : ''}\n` +
    `⭐ Scor Total Acumulat: ${Math.max(totalPoints, totalDisplayPoints).toLocaleString()} PUNCTE!\n` +
    `🌍 Poți să mă învingi? Joacă pe: ${publicSocialUrl}`;

  const copyPosterImageToClipboard = async (): Promise<boolean> => {
    try {
      if (
        posterBlob &&
        typeof ClipboardItem !== 'undefined' &&
        navigator.clipboard?.write
      ) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': posterBlob }),
        ]);
        setCopiedImageNotice(
          isRo
            ? '✅ Imaginea Jocului (Harta + Pinurile #1, #2, #3) a fost copiată! Apasă Ctrl+V (Paste) pe Facebook / WhatsApp pentru a lipi poza jocului!'
            : '✅ Game Image (Map + Pins #1, #2, #3) copied! Press Ctrl+V (Paste) on Facebook / WhatsApp to attach the game image!'
        );
        setTimeout(() => setCopiedImageNotice(null), 6000);
        return true;
      }
    } catch {
      // ignore if browser blocks image clipboard
    }
    return false;
  };

  const handleNativeShareWithGameImage = async () => {
    // 1. Try native Web Share API with the actual 1200x630 PNG Game Poster File!
    try {
      if (posterBlob && navigator.share) {
        const posterFile = new File(
          [posterBlob],
          `babel-seeker-${Date.now()}.png`,
          { type: 'image/png' }
        );
        if (navigator.canShare && navigator.canShare({ files: [posterFile] })) {
          await navigator.share({
            files: [posterFile],
            title: `BABEL SEEKER — ${totalDisplayPoints.toLocaleString()} Puncte!`,
            text: shareBragText,
          });
          return;
        }
        await navigator.share({
          title: `BABEL SEEKER — ${totalDisplayPoints.toLocaleString()} Puncte!`,
          text: shareBragText,
          url: publicSocialUrl,
        });
        return;
      }
    } catch {
      // fall through to clipboard copy
    }

    const copiedImg = await copyPosterImageToClipboard();
    if (!copiedImg) {
      try {
        await navigator.clipboard.writeText(shareBragText);
      } catch {
        // ignore
      }
    }
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 3000);
  };

  const handleDownloadPoster = () => {
    if (!posterDataUrl) return;
    const link = document.createElement('a');
    link.href = posterDataUrl;
    link.download = `babel-seeker-trofeu-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareBragText)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    publicSocialUrl
  )}&quote=${encodeURIComponent(shareBragText)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(
    publicSocialUrl
  )}&text=${encodeURIComponent(shareBragText)}`;
  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    shareBragText
  )}`;

  return (
    <div
      className={`rounded-2xl border transition-all ${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3.5'
      } ${
        isDarkMode
          ? 'bg-slate-950/90 border-amber-500/40 text-white shadow-xl'
          : 'bg-amber-50/90 border-amber-400 text-slate-900 shadow-lg'
      }`}
    >
      {/* Top Trophy Banner + Team Emblem */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
          <span className="font-extrabold text-sm sm:text-base text-amber-400 truncate">
            ★ {cityTitle}
          </span>
          {winningPinNum && (
            <span className="px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 font-black text-xs shrink-0">
              🏆 Pin #{winningPinNum} ({bestDist.toLocaleString()} km)
            </span>
          )}
          {isMultiplayer && (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-slate-800 border border-slate-700 text-white shrink-0">
              {myTeamInfo.logo} {myTeamInfo.name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="px-3 py-1 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono font-black text-xs sm:text-sm">
            +{totalDisplayPoints.toLocaleString()} {t.pointsUnit}
          </span>
          <span className="px-3 py-1 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-300 font-mono font-black text-xs sm:text-sm">
            Total: {Math.max(totalPoints, totalDisplayPoints).toLocaleString()} {t.pointsUnit}
          </span>
        </div>
      </div>

      {/* LIVE VISUAL POSTER OF THE GAME ITSELF (Map + ZAPI Star + Pins #1, #2, #3 + Trophy + Score) */}
      {posterDataUrl && (
        <div className="space-y-2">
          <div className="relative rounded-xl overflow-hidden border-2 border-amber-400/70 shadow-lg bg-slate-950">
            <img
              src={posterDataUrl}
              alt="BABEL SEEKER Game Round Poster"
              className="w-full h-auto block select-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleNativeShareWithGameImage}
              className="min-h-[42px] py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <ImageIcon className="w-4 h-4 shrink-0" />
              <span>
                {isRo
                  ? '📸 Copiază / Trimite Poza Jocului'
                  : '📸 Copy / Share Game Image'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPoster}
              className="min-h-[42px] py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-amber-400/50 text-amber-300 font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>
                {isRo
                  ? '⬇️ Descarcă Poza Jocului (PNG)'
                  : '⬇️ Download Game Image (PNG)'}
              </span>
            </button>
          </div>
        </div>
      )}

      {copiedImageNotice && (
        <div className="p-2.5 rounded-xl bg-emerald-950/90 border border-emerald-400 text-emerald-200 text-xs font-bold leading-snug">
          {copiedImageNotice}
        </div>
      )}

      {/* DIRECT TRAFFIC ENGINE TO BABEL.TRAVEL */}
      <a
        href={babelTravelDestinationUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.99]"
      >
        <Plane className="w-4 h-4 shrink-0" />
        <span>
          Descoperă {cityTitle.split(',')[0]} pe BABEL.TRAVEL
        </span>
        <ExternalLink className="w-4 h-4 shrink-0" />
      </a>

      {/* SPACIOUS SOCIAL BRAG BUTTONS */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-slate-400">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Laudă-te &amp; Provocă Prietenii:</span>
          </span>
          {bestDist > 0 && <span>Record: {bestDist.toLocaleString()} km</span>}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => copyPosterImageToClipboard()}
            className="min-h-[42px] py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>WhatsApp</span>
          </a>

          <a
            href={facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => copyPosterImageToClipboard()}
            className="min-h-[42px] py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm"
          >
            <Globe className="w-4 h-4 shrink-0" />
            <span>Facebook</span>
          </a>

          <a
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => copyPosterImageToClipboard()}
            className="min-h-[42px] py-2 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm"
          >
            <Send className="w-4 h-4 shrink-0" />
            <span>Telegram</span>
          </a>

          <a
            href={twitterUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => copyPosterImageToClipboard()}
            className="min-h-[42px] py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm"
          >
            <span className="font-bold">𝕏</span>
            <span>X / Post</span>
          </a>

          <button
            type="button"
            onClick={handleNativeShareWithGameImage}
            className="col-span-2 sm:col-span-2 min-h-[42px] py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            {copiedSummary ? (
              <>
                <Check className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>Poza Jocului &amp; Scorul Copiate!</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4 shrink-0" />
                <span>Distribuie Jocul (Poză + Scor)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Direct one-click Social Share Row displayed right on the Pin #3 Finished Map Card,
 * inside the Final Overlay, and in the Sidebar so the user can share the actual Game Image
 * & clean BABEL.TRAVEL link immediately without ever hitting AI Studio's Cookie check!
 */
export function QuickSocialShareBar() {
  const {
    gameState,
    playerId,
    lastRoundPoints,
    totalPoints,
    hiderCityCountry,
    hiderLandmarkInfo,
    openMenuTab,
    languageCode,
  } = useGame();
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  const isRo = languageCode === 'ro';
  const currentPlayer = gameState?.players[playerId || ''];
  const guesses = currentPlayer?.guesses || [];
  const winningPin = getWinningPinSummary(guesses);
  const winningPinNum =
    winningPin?.winningPinNumber ?? currentPlayer?.winningPinNumber ?? null;

  const roundPts =
    lastRoundPoints ?? currentPlayer?.points ?? winningPin?.points ?? 0;
  const cumulativePts = Math.max(totalPoints, roundPts);
  const cityTitle =
    hiderCityCountry || gameState?.hiderCityCountry || 'BABEL.TRAVEL';
  const landmarkDesc = hiderLandmarkInfo || gameState?.hiderLandmarkInfo || '';

  const pin1Km = guesses[0] ? Math.round(guesses[0].distance) : null;
  const pin2Km = guesses[1] ? Math.round(guesses[1].distance) : null;
  const pin3Km = guesses[2] ? Math.round(guesses[2].distance) : null;

  const pin1Str = pin1Km !== null ? `${pin1Km.toLocaleString()} km` : '—';
  const pin2Str = pin2Km !== null ? `${pin2Km.toLocaleString()} km` : '—';
  const pin3Str = pin3Km !== null ? `${pin3Km.toLocaleString()} km` : '—';

  const publicSocialUrl = getPublicSocialShareUrl({
    cityTitle,
    totalPoints: cumulativePts,
    roomId: gameState?.roomId,
  });

  const shareBragText =
    `🏆 BABEL SEEKER by BABEL.TRAVEL (${cityTitle})\n` +
    `🟢 Pin #1: ${pin1Str}${winningPinNum === 1 ? ` 🏆 WINNER (+${roundPts.toLocaleString()} pts)` : ''}\n` +
    `🔵 Pin #2: ${pin2Str}${winningPinNum === 2 ? ` 🏆 WINNER (+${roundPts.toLocaleString()} pts)` : ''}\n` +
    `🔴 Pin #3: ${pin3Str}${winningPinNum === 3 ? ` 🏆 WINNER (+${roundPts.toLocaleString()} pts)` : ''}\n` +
    `⭐ Total: ${cumulativePts.toLocaleString()} PTS! 🌍 Joacă aici: ${publicSocialUrl}`;

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareBragText)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    publicSocialUrl
  )}&quote=${encodeURIComponent(shareBragText)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(
    publicSocialUrl
  )}&text=${encodeURIComponent(shareBragText)}`;
  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    shareBragText
  )}`;

  const prepareAndCopyPosterImage = useCallback(async () => {
    try {
      const { blob } = await generateGameSharePoster({
        cityTitle,
        landmarkDesc,
        pin1Km,
        pin2Km,
        pin3Km,
        winningPinNum,
        roundPoints: roundPts,
        totalPoints: cumulativePts,
        isRo,
      });
      if (
        blob &&
        typeof ClipboardItem !== 'undefined' &&
        navigator.clipboard?.write
      ) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob }),
        ]);
        setCopiedNotice(
          isRo
            ? '📸 Poza jocului a fost copiată! Apasă Ctrl+V (Paste) în postare!'
            : '📸 Game image copied! Press Ctrl+V (Paste) in your post!'
        );
        setTimeout(() => setCopiedNotice(null), 5000);
        return blob;
      }
      return blob;
    } catch {
      return null;
    }
  }, [cityTitle, landmarkDesc, pin1Km, pin2Km, pin3Km, winningPinNum, roundPts, cumulativePts, isRo]);

  const handleShareGamePoster = async () => {
    const blob = await prepareAndCopyPosterImage();
    try {
      if (blob && navigator.share) {
        const file = new File([blob], `babel-seeker-${Date.now()}.png`, {
          type: 'image/png',
        });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: `BABEL SEEKER — +${roundPts.toLocaleString()} pts!`,
            text: shareBragText,
          });
          return;
        }
        await navigator.share({
          title: `BABEL SEEKER — +${roundPts.toLocaleString()} pts!`,
          text: shareBragText,
          url: publicSocialUrl,
        });
        return;
      }
    } catch {
      // fall through
    }
    try {
      await navigator.clipboard.writeText(shareBragText);
      if (!copiedNotice) {
        setCopiedNotice(isRo ? '✅ Scor & Poză copiate!' : '✅ Score & Image copied!');
        setTimeout(() => setCopiedNotice(null), 3500);
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-1.5 pt-1.5 border-t border-slate-700/60">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1 mr-0.5">
          <Share2 className="w-3 h-3 shrink-0" />
          <span>{isRo ? 'Distribuie Jocul:' : 'Share Game:'}</span>
        </span>

        <button
          type="button"
          onClick={handleShareGamePoster}
          className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-[11px] flex items-center gap-1 shadow-sm transition-colors cursor-pointer"
        >
          <ImageIcon className="w-3 h-3 shrink-0" />
          <span>{isRo ? '📸 Poza Jocului + Scor' : '📸 Game Image + Score'}</span>
        </button>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => prepareAndCopyPosterImage()}
          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[11px] flex items-center gap-1 shadow-sm transition-colors"
        >
          <MessageCircle className="w-3 h-3 shrink-0" />
          <span>WhatsApp</span>
        </a>

        <a
          href={facebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => prepareAndCopyPosterImage()}
          className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-[11px] flex items-center gap-1 shadow-sm transition-colors"
        >
          <Globe className="w-3 h-3 shrink-0" />
          <span>Facebook</span>
        </a>

        <a
          href={telegramUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => prepareAndCopyPosterImage()}
          className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-white font-extrabold text-[11px] flex items-center gap-1 shadow-sm transition-colors"
        >
          <Send className="w-3 h-3 shrink-0" />
          <span>Telegram</span>
        </a>

        <a
          href={twitterUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => prepareAndCopyPosterImage()}
          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-extrabold text-[11px] flex items-center gap-1 shadow-sm transition-colors"
        >
          <span>𝕏</span>
          <span>Post</span>
        </a>

        <button
          type="button"
          onClick={() => openMenuTab('share')}
          className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-[11px] flex items-center gap-1 shadow-sm transition-colors cursor-pointer"
        >
          <Trophy className="w-3 h-3 shrink-0" />
          <span>{isRo ? 'Vezi Posterul' : 'View Poster'}</span>
        </button>
      </div>

      {copiedNotice && (
        <div className="text-[11px] font-bold text-emerald-300 bg-emerald-950/80 border border-emerald-500/40 rounded-lg px-2.5 py-1">
          {copiedNotice}
        </div>
      )}
    </div>
  );
}
