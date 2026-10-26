/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { useGame } from '../context/GameContext';
import { Volume2, VolumeX, Sparkles, Compass, FastForward, Trophy, MapPin, Share2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ZapiFairyAvatar, ComicSpeechRectangle } from './ZapiFairyMascot';
import { getPlaybackStatus } from '../services/audioPlayback';
import { SPEECH_LOAD_TIMEOUT_MS } from '../services/speechTiming';
import {
  getSharedAudioElement,
  isCurrentAudioActivelyPlaying,
  hasCurrentAudioEnded,
} from '../services/geminiService';

export default function ZapiCountdownOverlay() {
  const {
    zapiSpotlight,
    dismissSpotlight,
    isVoiceEnabled,
    toggleVoice,
    speakHint,
    t,
    currentLanguage,
    openMenuTab,
  } = useGame();

  const [wordProgress, setWordProgress] = useState(0);
  const [replayNonce, setReplayNonce] = useState(0);

  useEffect(() => {
    if (!zapiSpotlight || !zapiSpotlight.active) {
      setWordProgress(0);
      return;
    }

    // Start at the very first word while waiting for ZAPI's voice to begin speaking
    setWordProgress(0.03);
    const mountedAt = performance.now();
    let voiceStartedAt: number | null = null;
    let readingStartedAt: number | null = null;
    const wordsCount = String(zapiSpotlight.message || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    const estimatedSpeechMs = Math.max(4200, wordsCount * 390);

    const timer = window.setInterval(() => {
      const now = performance.now();
      const audio = getSharedAudioElement();

      if (isVoiceEnabled && audio) {
        // 1. If the CURRENT audio request is actively playing, lock word reveal 1:1 to voice!
        if (isCurrentAudioActivelyPlaying()) {
          if (voiceStartedAt === null) {
            voiceStartedAt = now;
          }
          if (getPlaybackStatus() !== 'device-playing' &&
              Number.isFinite(audio.duration) && audio.duration > 1.2) {
            const effectiveDuration = audio.duration;
            const ratio = Math.min(1, Math.max(0.03, audio.currentTime / effectiveDuration));
            setWordProgress(ratio);
            return;
          }
          const sinceVoiceStart = now - voiceStartedAt;
          setWordProgress(Math.min(0.8, Math.max(0.03, sinceVoiceStart / estimatedSpeechMs)));
          return;
        }

        // 2. If the CURRENT audio request finished playing after actually starting, reveal all words
        if (voiceStartedAt !== null && hasCurrentAudioEnded()) {
          setWordProgress(1);
          clearInterval(timer);
          return;
        }

        // Do not animate the sentence while the recording or device voice is
        // still loading. The context cancels timed-out requests before closing.
        if (!hasCurrentAudioEnded() &&
            ((getPlaybackStatus() === 'loading' && now - mountedAt < SPEECH_LOAD_TIMEOUT_MS) ||
             getPlaybackStatus() === 'playing' || getPlaybackStatus() === 'device-playing')) {
          return;
        }

        // Read normally if voice is blocked/unavailable, without leaving a
        // pending request which could unexpectedly speak after the panel closes.
        if (readingStartedAt === null) readingStartedAt = now;
        const elapsedFallback = now - readingStartedAt;
        const ratio = Math.min(1, Math.max(0.03, elapsedFallback / estimatedSpeechMs));
        setWordProgress(ratio);
        if (ratio >= 1) {
          clearInterval(timer);
        }
        return;
      }

      // Muted mode: smooth wall-clock progression
      const elapsed = now - mountedAt;
      const ratio = Math.min(1, Math.max(0.03, elapsed / estimatedSpeechMs));
      setWordProgress(ratio);
      if (ratio >= 1) {
        clearInterval(timer);
      }
    }, 45);

    return () => clearInterval(timer);
  }, [
    zapiSpotlight?.active,
    zapiSpotlight?.message,
    zapiSpotlight?.phase,
    isVoiceEnabled,
    replayNonce,
  ]);

  if (!zapiSpotlight || !zapiSpotlight.active) return null;

  const isStart = zapiSpotlight.phase === 'start';
  const isFinal = zapiSpotlight.phase === 'final';
  const guessNum = zapiSpotlight.phase === 'guess1' ? 1 : 2;

  const title = isStart
    ? t.zapiSpotlightStartTitle
    : isFinal
    ? t.zapiSpotlightFinalTitle
    : t.zapiSpotlightGuessTitle(guessNum);

  const maxSec = isFinal ? 8 : 5;
  const progressPct = (zapiSpotlight.countdown / maxSec) * 100;

  return (
    <AnimatePresence>
      <motion.div
        key="zapi-spotlight-overlay"
        dir={currentLanguage.dir || 'ltr'}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className={`fixed inset-0 z-[1200] ${
          isStart ? 'bg-slate-950/65 backdrop-blur-xs' : 'bg-slate-950/88 backdrop-blur-lg'
        } flex flex-col items-center justify-center p-4 sm:p-6 text-white select-none overflow-y-auto`}
      >
        <motion.div
          initial={{ scale: 0.92, y: 16, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="w-full max-w-lg bg-slate-900/92 border border-amber-400/50 rounded-3xl p-5 sm:p-7 shadow-2xl flex flex-col items-center text-center relative overflow-hidden my-auto z-10"
        >
          {/* Top Progress Bar */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-slate-800 overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500"
              initial={{ width: '100%' }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.9, ease: 'linear' }}
            />
          </div>

          {/* Header Badge & Voice Controls */}
          <div className="w-full flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Sparkles className="w-4 h-4 animate-pulse" />
              <span>ZAPI · {currentLanguage.flag} {currentLanguage.nativeName}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setReplayNonce((n) => n + 1);
                  speakHint(zapiSpotlight.message);
                }}
                className="min-h-[34px] px-2.5 py-1 rounded-xl bg-blue-600/25 border border-blue-500/40 text-blue-300 hover:text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                title={t.listenHint}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{t.voiceLabel}</span>
              </button>
              <button
                type="button"
                onClick={toggleVoice}
                className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                  isVoiceEnabled
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
                title={t.voiceLabel}
              >
                {isVoiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Countdown Ring */}
          <div className="relative my-1 flex items-center justify-center">
            <div
              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full border-4 flex flex-col items-center justify-center shadow-lg ${
                isFinal
                  ? 'bg-amber-500/15 border-amber-400/70 shadow-[0_0_40px_rgba(245,158,11,0.35)]'
                  : zapiSpotlight.phase === 'guess1'
                  ? 'bg-emerald-500/15 border-emerald-400/70 shadow-[0_0_40px_rgba(16,185,129,0.35)]'
                  : 'bg-blue-600/15 border-blue-500/60 shadow-[0_0_40px_rgba(37,99,235,0.35)]'
              }`}
            >
              <motion.span
                key={zapiSpotlight.countdown}
                initial={{ scale: 1.4, opacity: 0.4 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.25 }}
                className="font-display font-black text-2xl sm:text-3xl text-white font-mono tabular-nums leading-none"
              >
                {zapiSpotlight.countdown}
              </motion.span>
              <span className="text-[10px] uppercase tracking-widest text-blue-300 font-semibold mt-0.5">
                sec
              </span>
            </div>
          </div>

          {/* Spotlight Title */}
          <h2 className="text-base sm:text-xl font-extrabold font-display text-white mt-2 mb-3">
            {title}
          </h2>

          {/* Final 3rd Confirmation Details: Exact Score + City & Country + What it Represents */}
          {isFinal ? (
            <div className="w-full space-y-3 mb-4 text-left">
              {/* Score & Distance Row */}
              <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-amber-300 font-extrabold text-sm sm:text-base font-mono">
                  <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
                  <span>
                    {t.bestScore}: {(zapiSpotlight.pointsEarned ?? 0).toLocaleString()} {t.pointsUnit}
                  </span>
                </div>
                {typeof zapiSpotlight.distanceKm === 'number' && (
                  <span className="text-xs font-mono font-bold text-emerald-300">
                    {t.distanceFromZapi(Math.round(zapiSpotlight.distanceKm).toLocaleString())}
                  </span>
                )}
              </div>

              {/* Exact City & Country + What it Represents */}
              <div className="p-4 rounded-2xl bg-slate-950/90 border border-emerald-500/40 space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 font-extrabold text-sm sm:text-base">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>{zapiSpotlight.cityCountry}</span>
                </div>
                {zapiSpotlight.landmarkInfo && (
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    {zapiSpotlight.landmarkInfo}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Distance badge on Confirmations 1 & 2 */}
              {typeof zapiSpotlight.distanceKm === 'number' && (
                <div className="mb-3 px-4 py-2 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs sm:text-sm font-mono font-bold flex items-center gap-2">
                  <Compass className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    {t.distanceFromZapi(Math.round(zapiSpotlight.distanceKm).toLocaleString())}
                  </span>
                </div>
              )}

              {/* ZAPI Storybook Fairy (Flapping Wings, Lip-Sync & Wand Touch) + Word-by-Word Comic Speech Rectangle */}
              <div className="w-full mb-4 flex items-center gap-3 text-left">
                <ZapiFairyAvatar
                  size="md"
                  mode="wand-touch"
                  wandDirection="right"
                  isSpeaking={wordProgress < 0.92}
                  wandTouchTrigger={`${zapiSpotlight.phase}_${replayNonce}`}
                />
                <ComicSpeechRectangle
                  text={zapiSpotlight.message}
                  revealAhead={false}
                  progress={wordProgress}
                  tailPosition="left"
                  badgeText={`ZAPI (${t.voiceLabel})`}
                />
              </div>
            </>
          )}

          {/* Action Buttons: Clean Continue + Single Share Button on Final Reveal */}
          <div className="w-full flex flex-wrap items-center justify-center gap-2.5">
            {isFinal && (
              <button
                type="button"
                onClick={() => {
                  dismissSpotlight();
                  openMenuTab('share');
                }}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-extrabold transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <Share2 className="w-4 h-4" />
                <span>
                  {currentLanguage.code === 'ro'
                    ? 'Distribuie Jocul'
                    : 'Share Game'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={dismissSpotlight}
              className="min-h-[42px] px-6 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <FastForward className="w-4 h-4" />
              <span>{t.secondsRemaining(zapiSpotlight.countdown)}</span>
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
