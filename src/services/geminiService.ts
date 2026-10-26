/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { playWithStatus, setPlaybackStatus } from './audioPlayback';
import { localizeText } from '../locales/text';
import { aiMessage } from '../locales/ai-messages';

export async function geminiHide(
  zoneId: string,
  languageCode = "ro",
  languageName = "Romanian",
  categoryId = "all",
  visitedLocationIds: string[] = []
): Promise<{
  lat: number;
  lng: number;
  message: string;
  cityCountry: string;
  landmarkInfo: string;
  categoryId?: string;
}> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);
    const response = await fetch("/api/gemini/hide", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ zoneId, categoryId, languageCode, languageName, visitedLocationIds }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (response.ok) {
      return await response.json();
    }
  } catch (error) {
    console.error("Error getting hiding spot from server:", error);
  }

  return {
    lat: 37.8267,
    lng: -122.4233,
    message:
      languageCode === "ro"
        ? "Sunt pe o insulă stâncoasă înconjurată de curenți reci, în cea mai faimoasă închisoare de maximă siguranță din istorie!"
        : "I am on a rocky island inside history's most famous maximum-security prison!",
    cityCountry:
      languageCode === "ro"
        ? "Insula Alcatraz (San Francisco), SUA"
        : "Alcatraz Island (San Francisco), USA",
    landmarkInfo:
      languageCode === "ro"
        ? "Penitenciarul Federal Alcatraz („The Rock”) — legendara închisoare insulară din istoria criminologiei americane."
        : "Alcatraz Federal Penitentiary — legendary island prison in American criminology history.",
    categoryId: "criminology",
  };
}

export async function geminiProvideHint(
  zoneId: string,
  hiderLocation: { lat: number; lng: number } | null,
  previousGuesses: { lat: number; lng: number; distance?: number; bearing: number }[],
  languageCode = "ro",
  languageName = "Romanian",
  roomId?: string,
): Promise<string> {
  try {
    const response = await fetch("/api/gemini/hint", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        zoneId,
        roomId,
        hiderLocation,
        previousGuesses,
        languageCode,
        languageName,
      }),
    });
    if (response.ok) {
      const data = await response.json();
      return data.hint || "";
    }
  } catch (error) {
    console.error("Error getting hint from server:", error);
  }

  return "";
}

export async function geminiChatWithZapi(
  userMessage: string,
  hiderLocation: { lat: number; lng: number } | null,
  languageCode = "ro",
  languageName = "Romanian"
): Promise<{ reply: string; detectedLanguageCode: string }> {
  try {
    const response = await fetch("/api/gemini/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userMessage,
        hiderLocation,
        languageCode,
        languageName,
      }),
    });
    if (response.ok) {
      return await response.json();
    }
    const failure = await response.json().catch(() => null);
    return {
      reply: typeof failure?.error === "string" ? failure.error : aiMessage(languageCode, "error"),
      detectedLanguageCode: languageCode,
    };
  } catch (error) {
    console.error("Error chatting with ZAPI:", error);
  }
  return {
    reply: aiMessage(languageCode, "error"),
    detectedLanguageCode: languageCode,
  };
}

export async function translateGeminiHints(
  texts: string[],
  targetLanguageCode: string,
  targetLanguageName: string
): Promise<string[]> {
  // Only curated/local messages are translated; player-written text is not sent
  // to a provider. This also works when switching languages during a round.
  return texts.map(text => localizeText(text, targetLanguageCode));
}

let sharedAudio: HTMLAudioElement | null = null;
let activeSpeakRequestId = 0;
let playingSpeakRequestId = 0;
let endedSpeakRequestId = 0;
let deviceSpeakRequestId = 0;
let activeDeviceUtterance: SpeechSynthesisUtterance | null = null;
let cancelPendingDeviceVoice: (() => void) | null = null;
const preloadedIntroCache = new Map<string, string>();

function cancelDeviceVoice() {
  cancelPendingDeviceVoice?.();
  cancelPendingDeviceVoice = null;
  deviceSpeakRequestId = 0;
  activeDeviceUtterance = null;
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

// Original recordings always take precedence. Device speech covers text which
// has no imported recording, without a paid API or substituting another language.
function speakWithDeviceVoice(text: string, languageCode: string, bcp47: string, requestId: number) {
  if (requestId !== activeSpeakRequestId) return;
  endedSpeakRequestId = 0;
  if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
    endedSpeakRequestId = requestId;
    setPlaybackStatus('unavailable');
    return;
  }
  const engine = window.speechSynthesis;
  let started = false;
  const speak = () => {
    if (started) return;
    started = true;
    cancelPendingDeviceVoice?.();
    cancelPendingDeviceVoice = null;
    if (requestId !== activeSpeakRequestId) return;
    const voices = engine.getVoices();
    const matching = voices.filter(voice => voice.lang.toLowerCase().split(/[-_]/)[0] === languageCode.toLowerCase());
    if (voices.length > 0 && matching.length === 0) {
      endedSpeakRequestId = requestId;
      setPlaybackStatus('unavailable');
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    activeDeviceUtterance = utterance;
    utterance.lang = bcp47;
    utterance.voice = matching.find(voice => voice.localService) || matching[0] || null;
    utterance.rate = 1;
    utterance.onstart = () => {
      if (requestId !== activeSpeakRequestId) return;
      deviceSpeakRequestId = requestId;
      setPlaybackStatus('device-playing');
    };
    utterance.onend = () => {
      if (requestId !== activeSpeakRequestId) return;
      deviceSpeakRequestId = 0;
      activeDeviceUtterance = null;
      endedSpeakRequestId = requestId;
      setPlaybackStatus('idle');
    };
    utterance.onerror = event => {
      if (requestId !== activeSpeakRequestId) return;
      deviceSpeakRequestId = 0;
      activeDeviceUtterance = null;
      endedSpeakRequestId = requestId;
      const blocked = event.error === 'not-allowed';
      setPlaybackStatus(blocked ? 'blocked' : 'unavailable',
        blocked ? () => speakWithDeviceVoice(text, languageCode, bcp47, requestId) : null);
    };
    setPlaybackStatus('loading');
    engine.speak(utterance);
  };
  if (engine.getVoices().length) speak();
  else {
    const timer = window.setTimeout(speak, 1200);
    engine.addEventListener('voiceschanged', speak);
    cancelPendingDeviceVoice = () => {
      window.clearTimeout(timer);
      engine.removeEventListener('voiceschanged', speak);
    };
  }
}

function getOrCreateSharedAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.preload = "auto";
  }
  return sharedAudio;
}

export function getSharedAudioElement(): HTMLAudioElement | null {
  return getOrCreateSharedAudio();
}

/**
 * Returns true ONLY when the audio element has actually started playing
 * the CURRENT speech request (after onplaying/timeupdate fires).
 */
export function isCurrentAudioActivelyPlaying(): boolean {
  if (deviceSpeakRequestId > 0 && deviceSpeakRequestId === activeSpeakRequestId) {
    return !window.speechSynthesis.paused;
  }
  if (!sharedAudio) return false;
  return (
    playingSpeakRequestId === activeSpeakRequestId &&
    !sharedAudio.paused &&
    !sharedAudio.ended &&
    sharedAudio.currentTime >= 0.02
  );
}

/**
 * Returns true ONLY when the CURRENT speech request has finished playing.
 */
export function hasCurrentAudioEnded(): boolean {
  return (
    activeSpeakRequestId > 0 && endedSpeakRequestId === activeSpeakRequestId
  );
}

/**
 * Call synchronously inside user click handlers (e.g. Start Joc) before any await
 * so mobile & desktop browsers keep the shared HTMLAudioElement unlocked.
 */
export function unlockSharedAudio(languageCode = "ro"): void {
  const audio = getOrCreateSharedAudio();
  if (!audio) return;
  if (!audio.src) {
    audio.src = `/api/tts-stream?intro=1&v=fairy3&lang=${encodeURIComponent(languageCode)}`;
    audio.load();
  }
}

/**
 * Plays the Gemini "Zephyr" playful, warm, human female fairy voice intro directly from the persistent disk cache
 * (/public/audio/kore_cache/intro_<lang>.wav via /api/tts-stream?intro=1&v=fairy4&lang=...).
 * When `skipSelfIntro` is true (e.g. when returning to change category after Round 10),
 * skips ZAPI's self-introduction ("Bun venit în Babel Seeker! Eu sunt ZAPI!...") and starts directly at Category 1!
 */
export function playPrebundledIntroAudio(
  languageCode = "ro",
  skipSelfIntro = false,
  skipRatio = 0.125
): void {
  const requestId = ++activeSpeakRequestId;
  playingSpeakRequestId = 0;
  endedSpeakRequestId = 0;

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  const audio = getOrCreateSharedAudio();
  if (!audio) return;

  audio.pause();
  audio.onloadedmetadata = null;
  audio.onplaying = null;
  audio.ontimeupdate = null;
  audio.onended = null;
  audio.onerror = null;

  const introUrl = `/api/tts-stream?intro=1&v=fairy5&lang=${encodeURIComponent(
    languageCode
  )}`;

  const applySkipIfNeeded = () => {
    if (!skipSelfIntro) return;
    if (Number.isFinite(audio.duration) && audio.duration > 10) {
      const targetTime = Math.min(
        audio.duration - 1,
        Math.max(4.5, audio.duration * skipRatio)
      );
      if (Math.abs(audio.currentTime - targetTime) > 0.5) {
        audio.currentTime = targetTime;
      }
    } else if (audio.currentTime < 4.5) {
      audio.currentTime = 5.8;
    }
  };

  audio.onloadedmetadata = () => {
    if (requestId === activeSpeakRequestId && skipSelfIntro) {
      applySkipIfNeeded();
    }
  };

  audio.onplaying = () => {
    if (requestId === activeSpeakRequestId) {
      if (skipSelfIntro && audio.currentTime < 3.5) {
        applySkipIfNeeded();
      }
      playingSpeakRequestId = requestId;
    }
  };
  audio.ontimeupdate = () => {
    if (requestId === activeSpeakRequestId && audio.currentTime >= 0.02 && !audio.paused) {
      playingSpeakRequestId = requestId;
    }
  };
  audio.onended = () => {
    if (requestId === activeSpeakRequestId) {
      endedSpeakRequestId = requestId;
      setPlaybackStatus('idle');
    }
  };
  audio.onerror = () => {
    if (requestId === activeSpeakRequestId) {
      endedSpeakRequestId = requestId;
      setPlaybackStatus('unavailable');
    }
  };

  audio.src = introUrl;
  audio.currentTime = skipSelfIntro ? 5.8 : 0;
  playWithStatus(audio, () => requestId === activeSpeakRequestId);
}

/**
 * Plays ZAPI's playful human fairy voice asking at Round 10:
 * "Am terminat 10 runde împreună! Continuăm jocul sau vrei să schimbăm categoria?"
 */
export function playMilestone10Audio(languageCode = "ro"): void {
  const requestId = ++activeSpeakRequestId;
  playingSpeakRequestId = 0;
  endedSpeakRequestId = 0;

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  const audio = getOrCreateSharedAudio();
  if (!audio) return;

  audio.pause();
  audio.onloadedmetadata = null;
  audio.onplaying = null;
  audio.ontimeupdate = null;
  audio.onended = null;
  audio.onerror = null;

  const url = `/api/tts-stream?milestone10=1&v=fairy4&lang=${encodeURIComponent(
    languageCode
  )}`;

  audio.onplaying = () => {
    if (requestId === activeSpeakRequestId) {
      playingSpeakRequestId = requestId;
    }
  };
  audio.ontimeupdate = () => {
    if (requestId === activeSpeakRequestId && audio.currentTime >= 0.02 && !audio.paused) {
      playingSpeakRequestId = requestId;
    }
  };
  audio.onended = () => {
    if (requestId === activeSpeakRequestId) {
      endedSpeakRequestId = requestId;
      setPlaybackStatus('idle');
    }
  };
  audio.onerror = () => {
    if (requestId === activeSpeakRequestId) {
      endedSpeakRequestId = requestId;
      setPlaybackStatus('unavailable');
    }
  };

  audio.src = url;
  audio.currentTime = 0;
  playWithStatus(audio, () => requestId === activeSpeakRequestId);
}

export function prefetchGeminiSpeech(text: string, languageCode = "ro"): void {
  if (typeof window === "undefined") return;
  const clean = String(text || "").trim();
  if (!clean) return;
  const cacheKey = `${languageCode}:${clean}`;
  if (!preloadedIntroCache.has(cacheKey)) {
    const streamUrl = `/api/tts-stream?intro=1&v=fairy5&lang=${encodeURIComponent(
      languageCode
    )}`;
    preloadedIntroCache.set(cacheKey, streamUrl);
    fetch(streamUrl).catch(() => {});
  }
}

export async function speakGeminiText(
  text: string,
  languageCode = 'ro',
  _bcp47 = 'ro-RO'
): Promise<void> {
  const cleanText = String(text || '').trim();
  if (!cleanText) return;

  const requestId = ++activeSpeakRequestId;
  cancelDeviceVoice();
  playingSpeakRequestId = 0;
  endedSpeakRequestId = 0;

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }

  const audio = getOrCreateSharedAudio();
  if (!audio) return;

  audio.pause();
  audio.onloadedmetadata = null;
  audio.onplaying = null;
  audio.ontimeupdate = null;
  audio.onended = null;
  audio.onerror = null;

  // Preview serves exact, prerecorded text hashes. Splitting a cached sentence
  // changes its hash and makes an otherwise available recording return 503.
  audio.onplaying = () => {
    if (requestId === activeSpeakRequestId) playingSpeakRequestId = requestId;
  };
  audio.ontimeupdate = audio.onplaying;
  audio.onended = () => {
    if (requestId !== activeSpeakRequestId) return;
    endedSpeakRequestId = requestId;
    setPlaybackStatus('idle');
  };
  let fallbackStarted = false;
  const deviceFallback = () => {
    if (requestId !== activeSpeakRequestId) return;
    if (fallbackStarted) return;
    fallbackStarted = true;
    audio.onerror = null;
    audio.onplaying = null;
    audio.ontimeupdate = null;
    audio.onended = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    speakWithDeviceVoice(cleanText, languageCode, _bcp47, requestId);
  };
  audio.onerror = deviceFallback;
  audio.src = `/api/tts-stream?v=fairy6&lang=${encodeURIComponent(languageCode)}&text=${encodeURIComponent(cleanText)}`;
  audio.currentTime = 0;
  playWithStatus(audio, () => requestId === activeSpeakRequestId, deviceFallback);
}

export function stopGeminiSpeech(): void {
  activeSpeakRequestId++;
  cancelDeviceVoice();
  playingSpeakRequestId = 0;
  endedSpeakRequestId = 0;
  setPlaybackStatus('idle');
  if (sharedAudio) {
    sharedAudio.pause();
    sharedAudio.onloadedmetadata = null;
    sharedAudio.onplaying = null;
    sharedAudio.ontimeupdate = null;
    sharedAudio.onended = null;
    sharedAudio.onerror = null;
    sharedAudio.removeAttribute('src');
    sharedAudio.load();
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}
