/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { locationCoverage } from '../data/locationProgress';
import { aiMessage } from '../locales/ai-messages';

import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Send,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Share2,
  FastForward,
  BookOpen,
  Globe,
  HelpCircle,
  Award,
  X,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import {
  MASTERY_LEVELS,
  MasteryLevelSpec,
  getLocalizedBadgeSubtitle,
  buildLocationEncyclopedia,
  ALL_THEMATIC_SUBJECTS,
} from '../data/zapiProfessorCatalog';
import { LOCATION_CATEGORIES } from '../constants';
import { ZapiFairyAvatar } from './ZapiFairyMascot';

interface QaAnswerEntry {
  id: string;
  question: string;
  answer: string;
  sourceLabel: string;
  sourceUrl: string;
  isOnTopic: boolean;
}

export function Badge3DCard({
  spec,
  langCode,
  unlocked,
  isCurrent,
  onShareBadge,
}: {
  spec: MasteryLevelSpec;
  langCode: string;
  unlocked: boolean;
  isCurrent: boolean;
  onShareBadge?: (spec: MasteryLevelSpec) => void;
}) {
  const localSub = getLocalizedBadgeSubtitle(spec, langCode);

  return (
    <div
      className={`relative rounded-2xl p-3.5 border transition-all flex flex-col items-center text-center ${
        unlocked
          ? 'bg-slate-900/95 border-amber-400/70 shadow-[0_10px_30px_rgba(245,158,11,0.25)]'
          : isCurrent
          ? 'bg-slate-900/90 border-blue-500/60 shadow-[0_8px_24px_rgba(59,130,246,0.2)]'
          : 'bg-slate-950/75 border-slate-800 opacity-75'
      }`}
    >
      {/* 3D EMBOSSED MEDALLION — STRICTLY ENGLISH TEXT ON THE BADGE ITSELF */}
      <div
        className={`relative w-full max-w-[230px] rounded-2xl p-[3px] bg-gradient-to-br ${spec.gradientClass} shadow-[0_10px_22px_rgba(0,0,0,0.65),inset_0_2px_4px_rgba(255,255,255,0.6)] transform transition-transform hover:scale-[1.02]`}
      >
        <div className="rounded-[13px] bg-gradient-to-b from-slate-900/90 via-slate-950/95 to-slate-900/95 px-3 py-3 border border-white/20 shadow-inner flex flex-col items-center">
          <div className="text-2xl sm:text-3xl mb-1 drop-shadow-[0_4px_8px_rgba(0,0,0,0.8)]">
            {spec.emblemIcon}
          </div>
          {/* ENGLISH ONLY TITLE ON 3D BADGE */}
          <div translate="no" className="font-display font-black text-xs sm:text-sm tracking-wider uppercase text-amber-200 drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)] leading-tight">
            {spec.englishBadgeTitle}
          </div>
          <div translate="no" className="text-[9px] font-mono font-bold tracking-widest uppercase text-slate-300 mt-0.5">
            {spec.englishBadgeMotto}
          </div>
          <div className="mt-1.5 px-2 py-0.5 rounded bg-white/10 border border-white/15 text-[9px] font-mono font-bold text-emerald-300">
            LEVEL {spec.level} · MAX {spec.maxDistanceKm} KM
          </div>
        </div>
      </div>

      {/* SMALL SUBTITLE IN PLAYER'S LANGUAGE BELOW THE 3D BADGE */}
      <div className="mt-2 text-[11px] font-bold text-slate-200 leading-tight">
        {localSub}
      </div>
      <div className="text-[10px] text-slate-400 font-mono mt-0.5">
        {spec.roundRangeLabel} · {spec.secondsPerPin}s/pin · Min{' '}
        {(spec.minPointsPerSubject20 / 1000).toFixed(0)}k pct/subiect
      </div>

      <div className="mt-2 flex items-center gap-1.5">
        {unlocked ? (
          <span className="text-[10px] font-extrabold text-emerald-400 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              {langCode === 'ro'
                ? 'Deblocată & Sincronizată Babel.Travel'
                : 'Unlocked & Synced to Babel.Travel'}
            </span>
          </span>
        ) : isCurrent ? (
          <span className="text-[10px] font-bold text-amber-300">
            {langCode === 'ro' ? 'Nivel Curent în Curs' : 'Current Active Level'}
          </span>
        ) : (
          <span className="text-[10px] text-slate-500">
            {langCode === 'ro'
              ? 'Necesită 20 runde × 7 subiecte globale'
              : 'Requires 20 rounds × 7 global subjects'}
          </span>
        )}
      </div>

      {(unlocked || isCurrent) && onShareBadge && (
        <button
          type="button"
          onClick={() => onShareBadge(spec)}
          className="mt-2 w-full min-h-[34px] px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shadow"
        >
          <Share2 className="w-3.5 h-3.5 shrink-0" />
          <span>
            {langCode === 'ro'
              ? 'Arată pe Rețelele Sociale & Babel.Travel'
              : 'Share on Social Media & Babel.Travel'}
          </span>
        </button>
      )}
    </div>
  );
}

export default function ZapiPostRoundModal() {
  const {
    gameState,
    playerId,
    isPostRoundProfessorOpen,
    setIsPostRoundProfessorOpen,
    postRoundStep,
    setPostRoundStep,
    hiderCityCountry,
    hiderLandmarkInfo,
    lastRoundPoints,
    lastWinningPinNumber,
    currentLanguage,
    languageCode,
    isVoiceEnabled,
    toggleVoice,
    speakHint,
    resetGame,
    masteryState,
    locationCatalogStatus,
    reloadLocationCatalog,
    openMenuTab,
    t,
  } = useGame();

  const [questionsAskedCount, setQuestionsAskedCount] = useState(0);
  const [answeredItems, setAnsweredItems] = useState<QaAnswerEntry[]>([]);
  const [customQuestionInput, setCustomQuestionInput] = useState('');
  const [isAskingServer, setIsAskingServer] = useState(false);
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [micStatusMessage, setMicStatusMessage] = useState<string | null>(null);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  const [imageRetries, setImageRetries] = useState<Record<number, number>>({});
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const speechTranscriptRef = useRef<string>('');

  const isRo = languageCode === 'ro';
  const coverage = locationCoverage(masteryState.requiredLocationIds, masteryState.visitedLocationIds);
  useEffect(() => {
    setFailedImages({});
    setImageRetries({});
  }, [gameState?.hiderLocation?.lat, gameState?.hiderLocation?.lng]);

  const cleanupMicStream = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  // Reset per-round Q&A state whenever round changes or modal opens for a new round
  useEffect(() => {
    setQuestionsAskedCount(0);
    setAnsweredItems([]);
    setCustomQuestionInput('');
    setFailedImages({});
    setMicStatusMessage(null);
    setIsListeningMic(false);
    cleanupMicStream();
  }, [gameState?.round, gameState?.hiderLocation?.lat, gameState?.hiderLocation?.lng]);

  // When transitioning to Step 2 ("Mergem mai departe sau ai întrebări despre locația asta?"),
  // Zapi automatically speaks in the player's language!
  useEffect(() => {
    if (
      !isPostRoundProfessorOpen ||
      gameState?.status !== 'finished' ||
      postRoundStep !== 'qa_window'
    ) {
      return;
    }
    const promptSpeech =
      languageCode === 'ro'
        ? 'Mergem mai departe sau ai întrebări despre locația asta? Ai voie să îmi pui trei întrebări la microfon sau în scris, ori poți alege direct din cele trei întrebări afișate pe ecran!'
        : languageCode === 'en'
        ? 'Shall we move on, or do you have questions about this location? You may ask three questions by voice or text, or choose from the three questions on screen!'
        : `${hiderCityCountry}. ${
            languageCode === 'es'
              ? '¿Continuamos o tienes hasta 3 preguntas sobre este lugar?'
              : languageCode === 'fr'
              ? 'On continue ou avez-vous jusqu’à 3 questions sur ce lieu ?'
              : languageCode === 'de'
              ? 'Gehen wir weiter oder hast du bis zu 3 Fragen zu diesem Ort?'
              : languageCode === 'it'
              ? 'Andiamo avanti o hai fino a 3 domande su questo luogo?'
              : 'Shall we continue or do you have up to 3 questions about this location?'
          }`;

    if (isVoiceEnabled) {
      speakHint(promptSpeech);
    }
  }, [isPostRoundProfessorOpen, postRoundStep, gameState?.status, languageCode]);

  if (!isPostRoundProfessorOpen || !gameState || gameState.status !== 'finished') {
    return null;
  }

  const currentPlayer = gameState.players[playerId || ''];
  const guesses = currentPlayer?.guesses || [];
  const bestDistanceKm =
    guesses.length > 0
      ? Math.round(Math.min(...guesses.map((g) => Number.isFinite(g.distance) ? g.distance : 0)))
      : null;

  const fallbackPointsFromDistance =
    bestDistanceKm !== null
      ? bestDistanceKm === 0
        ? 5000
        : Math.max(0, Math.round(5000 * Math.exp(-bestDistanceKm / 2000)))
      : 0;
  const safeRoundPoints =
    typeof lastRoundPoints === 'number' && Number.isFinite(lastRoundPoints)
      ? Math.max(0, Math.round(lastRoundPoints))
      : fallbackPointsFromDistance;

  const cityStr = hiderCityCountry || gameState.hiderCityCountry || 'Roma, Italia';
  const infoStr = hiderLandmarkInfo || gameState.hiderLandmarkInfo || '';
  const loc = gameState.hiderLocation || { lat: 41.8902, lng: 12.4922 };

  const encyclopedia = buildLocationEncyclopedia({
    lat: loc.lat,
    lng: loc.lng,
    cityCountryRo: cityStr,
    cityCountryEn: cityStr,
    landmarkInfoRo: infoStr,
    landmarkInfoEn: infoStr,
    categoryId: gameState.categoryId || 'historical',
  });

  const currentLevelSpec = MASTERY_LEVELS[Math.max(0, Math.min(6, masteryState.currentLevel - 1))];
  const questionsRemaining = Math.max(0, 3 - questionsAskedCount);

  const shouldShowPenaltyBanner = Boolean(
    masteryState.lastPenaltyApplied &&
      Number.isFinite(masteryState.lastPenaltyApplied.pointsDeducted) &&
      masteryState.lastPenaltyApplied.pointsDeducted > 0 &&
      bestDistanceKm !== null &&
      bestDistanceKm > currentLevelSpec.maxDistanceKm
  );

  const handleSelectPresetQuestion = (presetIndex: number) => {
    const preset = encyclopedia.presetQuestions[presetIndex];
    if (!preset) return;
    const alreadyAnswered = answeredItems.some((a) => a.id === preset.id);
    if (!alreadyAnswered && questionsAskedCount >= 3) return;

    const qText = isRo ? preset.questionRo : preset.questionEn;
    const aText = isRo ? preset.answerRo : preset.answerEn;

    if (!alreadyAnswered) {
      setQuestionsAskedCount((c) => Math.min(3, c + 1));
      setAnsweredItems((prev) => [
        ...prev,
        {
          id: preset.id,
          question: qText,
          answer: aText,
          sourceLabel: `Wikipedia & NASA / UNESCO (${cityStr})`,
          sourceUrl: preset.sourceUrl,
          isOnTopic: true,
        },
      ]);
    }
    if (isVoiceEnabled) {
      speakHint(aText);
    }
  };

  const handleAnswerAllThreePresets = () => {
    const newEntries: QaAnswerEntry[] = encyclopedia.presetQuestions.map((p) => ({
      id: p.id,
      question: isRo ? p.questionRo : p.questionEn,
      answer: isRo ? p.answerRo : p.answerEn,
      sourceLabel: `Wikipedia & NASA / UNESCO (${cityStr})`,
      sourceUrl: p.sourceUrl,
      isOnTopic: true,
    }));
    setAnsweredItems(newEntries);
    setQuestionsAskedCount(3);
    if (isVoiceEnabled) {
      const combinedSpeech = newEntries.map((e) => e.answer).join(' ');
      speakHint(combinedSpeech);
    }
  };

  const submitCustomQuestion = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || isAskingServer || questionsAskedCount >= 3) return;

    setIsAskingServer(true);
    setMicStatusMessage(null);
    try {
      const res = await fetch('/api/gemini/professor-qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: clean,
          lat: loc.lat,
          lng: loc.lng,
          cityCountry: cityStr,
          landmarkInfo: infoStr,
          languageCode: currentLanguage.code,
          languageName: currentLanguage.englishName,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.reply) {
        setCustomQuestionInput(clean);
        setMicStatusMessage(data.code === "GAME_AI_ACCESS_DENIED"
          ? (isRo
            ? 'Serviciul AI nu are acces cu cheia configurată. Întrebarea este păstrată și nu a fost consumată.'
            : 'The AI service cannot access the configured key. Your question is saved and has not been counted.')
          : typeof data.error === "string" ? data.error : aiMessage(currentLanguage.code, "error"));
        return;
      }
      if (res.ok && data.reply) {
        setCustomQuestionInput('');
        if (data.consumeQuestionQuota !== false) {
          setQuestionsAskedCount((c) => Math.min(3, c + 1));
        }
        setAnsweredItems((prev) => [
          ...prev,
          {
            id: `custom_${Date.now()}`,
            question: clean,
            answer: data.reply,
            sourceLabel: data.sourceLabel || "AI",
            sourceUrl: typeof data.sourceUrl === "string" ? data.sourceUrl : "",
            isOnTopic: Boolean(data.isOnTopic),
          },
        ]);
        if (isVoiceEnabled) {
          speakHint(data.reply);
        }
      }
    } catch {
      setMicStatusMessage(aiMessage(currentLanguage.code, "error"));
    } finally {
      setIsAskingServer(false);
    }
  };

  const transcribeRecordedAudioBlob = async (blob: Blob) => {
    if (!blob || blob.size < 400) {
      setMicStatusMessage(
        isRo
          ? '⚠️ Nu s-a detectat sunet în microfon. Încearcă din nou sau scrie întrebarea în câmpul de mai jos.'
          : '⚠️ No audio detected from microphone. Please try again or type your question.'
      );
      return;
    }

    setMicStatusMessage(
      isRo
        ? '⏳ Zapi îți procesează vocea...'
        : '⏳ Zapi is transcribing your voice...'
    );

    try {
      const base64Audio = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const resStr = String(reader.result || '');
          const commaIdx = resStr.indexOf(',');
          resolve(commaIdx >= 0 ? resStr.slice(commaIdx + 1) : resStr);
        };
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });

      const resp = await fetch('/api/gemini/transcribe-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64Audio,
          mimeType: blob.type || 'audio/webm',
          languageCode: currentLanguage.code,
          languageName: currentLanguage.englishName,
          cityCountry: cityStr,
        }),
      });
      const data = await resp.json();
      const text = String(data?.transcript || '').trim();
      if (text) {
        setCustomQuestionInput(text);
        setMicStatusMessage(null);
        await submitCustomQuestion(text);
      } else {
        setMicStatusMessage(
          isRo
            ? '⚠️ Nu am putut desluși întrebarea vocală. Vorbește mai aproape de microfon sau scrie întrebarea!'
            : '⚠️ Could not catch your voice question clearly. Speak closer or type your question!'
        );
      }
    } catch {
      setMicStatusMessage(
        isRo
          ? '⚠️ Eroare la transcrierea vocii. Poți scrie întrebarea sau alege una dintre cele 3 întrebări de pe ecran.'
          : '⚠️ Voice transcription failed. You can type your question or pick one of the 3 preset questions.'
      );
    }
  };

  const toggleMicrophoneInput = async () => {
    // If already listening, stop and submit whatever was captured!
    if (isListeningMic) {
      setIsListeningMic(false);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
        return;
      }
      const capturedText = (speechTranscriptRef.current || customQuestionInput).trim();
      if (capturedText) {
        speechTranscriptRef.current = '';
        await submitCustomQuestion(capturedText);
      }
      return;
    }

    speechTranscriptRef.current = '';
    recordedChunksRef.current = [];
    setMicStatusMessage(
      isRo
        ? '🎙️ Microfon Activ — Vorbește acum cu Zapi! (Apasă din nou pe butonul roșu când ai terminat de vorbit)'
        : '🎙️ Microphone Active — Speak to Zapi now! (Click the red button again when finished)'
    );

    // 1. Start MediaRecorder via getUserMedia so microphone works in ALL browsers & iframes
    let mediaRecorderStarted = false;
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const mimeType =
          typeof MediaRecorder !== 'undefined' &&
          MediaRecorder.isTypeSupported &&
          MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : typeof MediaRecorder !== 'undefined' &&
              MediaRecorder.isTypeSupported &&
              MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';

        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            recordedChunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = async () => {
          const chunks = recordedChunksRef.current.slice();
          recordedChunksRef.current = [];
          if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((t) => t.stop());
            mediaStreamRef.current = null;
          }
          // If Web Speech API already produced a transcript, submit that immediately
          const liveSpeech = speechTranscriptRef.current.trim();
          if (liveSpeech) {
            speechTranscriptRef.current = '';
            setMicStatusMessage(null);
            await submitCustomQuestion(liveSpeech);
            return;
          }
          // Otherwise transcribe the recorded audio via /api/gemini/transcribe-audio
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          await transcribeRecordedAudioBlob(blob);
        };

        mediaRecorderRef.current = recorder;
        recorder.start();
        mediaRecorderStarted = true;
        setIsListeningMic(true);
      } catch {
        // Permission denied or hardware unavailable — will try SpeechRecognition below
      }
    }

    // 2. Also start browser SpeechRecognition in parallel for instant live preview if supported
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = currentLanguage.bcp47 || 'ro-RO';
        recognition.interimResults = true;
        recognition.continuous = false;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          setIsListeningMic(true);
        };
        recognition.onresult = (event: any) => {
          let fullTranscript = '';
          for (let i = 0; i < (event?.results?.length || 0); i++) {
            fullTranscript += event.results[i][0]?.transcript || '';
          }
          const cleaned = fullTranscript.trim();
          if (cleaned) {
            speechTranscriptRef.current = cleaned;
            setCustomQuestionInput(cleaned);
          }
          const lastResult = event?.results?.[event.results.length - 1];
          if (lastResult?.isFinal && cleaned) {
            setIsListeningMic(false);
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
              try {
                mediaRecorderRef.current.stop();
              } catch {
                // ignore
              }
            } else {
              speechTranscriptRef.current = '';
              setMicStatusMessage(null);
              submitCustomQuestion(cleaned);
            }
          }
        };
        recognition.onerror = () => {
          if (!mediaRecorderStarted) {
            setIsListeningMic(false);
            setMicStatusMessage(
              isRo
                ? '⚠️ Permisiunea pentru microfon este blocată în browser. Permite accesul la microfon (🔒 lângă URL) sau scrie întrebarea mai jos.'
                : '⚠️ Microphone permission is blocked in browser. Please allow microphone access or type your question below.'
            );
          }
        };
        recognition.onend = () => {
          if (!mediaRecorderStarted) {
            setIsListeningMic(false);
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
        return;
      } catch {
        // Ignore SpeechRecognition error if MediaRecorder is running
      }
    }

    if (!mediaRecorderStarted) {
      setIsListeningMic(false);
      setMicStatusMessage(
        isRo
          ? '⚠️ Microfonul nu a putut fi pornit (verifică permisiunea microfonului în browser sau scrie întrebarea direct în căsuță).'
          : '⚠️ Could not start microphone (check browser microphone permission or type your question directly).'
      );
    }
  };

  const handleShareBadge = async (spec: MasteryLevelSpec) => {
    const sub = getLocalizedBadgeSubtitle(spec, languageCode);
    const shareText = isRo
      ? `Antrenament BabelSeeker — previzualizare insignă „${spec.englishBadgeTitle}” (${sub} · Nivelul ${spec.level} · ${spec.secondsPerPin}s/pin). Fără recompense sau beneficii Babel.Travel.`
      : `BabelSeeker training — badge preview "${spec.englishBadgeTitle}" (${sub} · Level ${spec.level} · ${spec.secondsPerPin}s/pin). No rewards or Babel.Travel benefits.`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `${spec.englishBadgeTitle} — BabelSeeker training`,
          text: shareText,
          url: window.location.origin,
        });
        return;
      } catch {
        // fallback to clipboard + share menu
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText} ${window.location.origin}`);
      setShareToast(
        isRo
          ? `✅ Insigna „${spec.englishBadgeTitle}” a fost copiată pentru Facebook / Instagram / WhatsApp / Babel.Travel!`
          : `✅ Badge "${spec.englishBadgeTitle}" copied for Social Media & Babel.Travel!`
      );
      setTimeout(() => setShareToast(null), 4000);
    } catch {
      openMenuTab('share');
    }
  };

  const isBadgesStep = postRoundStep === 'badges_3d' || (postRoundStep as string) === 'badges';

  return (
    <div
      dir={currentLanguage.dir || 'ltr'}
      className="fixed inset-0 z-[1150] bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-3xl bg-slate-900 border border-amber-400/50 rounded-3xl p-4 sm:p-6 text-white shadow-2xl max-h-[92dvh] overflow-y-auto space-y-4 relative">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ZapiFairyAvatar size="sm" mode="wand-touch" isSpeaking={false} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300 uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  SUPERPROFESOARA ZAPI · {currentLanguage.flag} {currentLanguage.nativeName}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-extrabold font-display text-white truncate">
                {postRoundStep === 'explanation'
                  ? isRo
                    ? `Pasul 1: Pinul, Distanța & Istoria Locului (${cityStr})`
                    : `Step 1: Pin, Distance & Location History (${cityStr})`
                  : postRoundStep === 'qa_window'
                  ? isRo
                    ? 'Pasul 2: Mergem mai departe sau ai întrebări despre locația asta?'
                    : 'Step 2: Move on or ask up to 3 questions about this location?'
                  : isRo
                  ? 'Pasul 3: Insigne 3D (în Engleză) & Calificare pe Cele 7 Subiecte Globale'
                  : 'Step 3: 3D English Badges & 7-Subject Global Qualification'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleVoice}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                isVoiceEnabled
                  ? 'bg-blue-600 border-blue-400 text-white'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              {isVoiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span className="hidden sm:inline">{t.voiceLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPostRoundProfessorOpen(false)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
              title="Vezi Harta"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Step Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 rounded-2xl border border-slate-800">
          <button
            type="button"
            onClick={() => setPostRoundStep('explanation')}
            className={`min-h-[38px] px-2 py-1.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              postRoundStep === 'explanation'
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {isRo ? '1. Explicație & Surse' : '1. Explanation & Sources'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPostRoundStep('qa_window')}
            className={`min-h-[38px] px-2 py-1.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              postRoundStep === 'qa_window'
                ? 'bg-emerald-500 text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {isRo
                ? `2. Întrebări (${questionsRemaining}/3)`
                : `2. Q&A (${questionsRemaining}/3)`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPostRoundStep('badges_3d')}
            className={`min-h-[38px] px-2 py-1.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              isBadgesStep
                ? 'bg-blue-600 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Award className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {isRo ? '3. Insigne 3D & Nivel' : '3. 3D Badges & Level'}
            </span>
          </button>
        </div>

        {/* =====================================================================
            STEP 1: PIN, DISTANCE, PENALTY, ENCYCLOPEDIA (EARTH & SPACE), PHOTOS & SOURCES
           ===================================================================== */}
        {postRoundStep === 'explanation' && (
          <div className="space-y-4">
            {/* Pin Result + Level Distance Cap & Penalty Box */}
            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-300 font-mono font-black text-xs">
                    Pin #{lastWinningPinNumber || 1} ·{' '}
                    {bestDistanceKm !== null
                      ? `${bestDistanceKm.toLocaleString()} km`
                      : isRo
                      ? 'Fără Pin (Timp Expirat)'
                      : 'No Pin (Time Expired)'}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-mono font-black text-xs">
                    +{safeRoundPoints.toLocaleString()} {t.pointsUnit}
                  </span>
                </div>

                <div className="text-xs font-mono text-slate-300">
                  <strong className="text-amber-300">{currentLevelSpec.englishBadgeTitle}</strong> (
                  {getLocalizedBadgeSubtitle(currentLevelSpec, languageCode)}) · Max{' '}
                  <strong className="text-emerald-400">{currentLevelSpec.maxDistanceKm} km</strong>{' '}
                  de Zapi
                </div>
              </div>

              {shouldShowPenaltyBanner && masteryState.lastPenaltyApplied && (
                <div className="p-2.5 rounded-xl bg-red-950/70 border border-red-500/50 flex items-start gap-2 text-xs text-red-200">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-extrabold text-red-300">
                      {isRo
                        ? 'Avertisment Precizie / Penalizare Nivel:'
                        : 'Level Precision Warning / Penalty:'}
                    </div>
                    <p className="mt-0.5">
                      {isRo
                        ? masteryState.lastPenaltyApplied.reasonRo
                        : masteryState.lastPenaltyApplied.reasonEn}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* 3-Act Encyclopedia Narrative: History + Earth + Space */}
            <div className="p-4 rounded-2xl bg-slate-950/90 border border-amber-400/40 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm sm:text-base font-extrabold text-amber-300 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span data-testid="round-location-reveal">★ {cityStr}</span>
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    speakHint(
                      isRo
                        ? `${encyclopedia.historyNarrativeRo} ${encyclopedia.earthGeographyRo} ${encyclopedia.spaceCosmosRo}`
                        : `${encyclopedia.historyNarrativeEn} ${encyclopedia.earthGeographyEn} ${encyclopedia.spaceCosmosEn}`
                    )
                  }
                  className="px-3 py-1 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{isRo ? 'Ascultă Lecția lui Zapi' : 'Listen to Zapi’s Lesson'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs leading-relaxed">
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="font-extrabold text-amber-300 mb-1">
                    {isRo ? '🏛️ I. Istoria & Oamenii' : '🏛️ I. History & Heritage'}
                  </div>
                  <p className="text-slate-200">
                    {isRo ? encyclopedia.historyNarrativeRo : encyclopedia.historyNarrativeEn}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="font-extrabold text-emerald-300 mb-1">
                    {isRo ? '🌍 II. Pământul & Geografia' : '🌍 II. Earth & Geography'}
                  </div>
                  <p className="text-slate-200">
                    {isRo ? encyclopedia.earthGeographyRo : encyclopedia.earthGeographyEn}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="font-extrabold text-cyan-300 mb-1">
                    {isRo ? '🪐 III. Vederea din Spațiu & Cerul' : '🪐 III. Space & Cosmos View'}
                  </div>
                  <p className="text-slate-200">
                    {isRo ? encyclopedia.spaceCosmosRo : encyclopedia.spaceCosmosEn}
                  </p>
                </div>
              </div>

              {/* Verified Photos Gallery with Attribution Links */}
              <div>
                <div className="text-xs font-extrabold text-slate-300 mb-2">
                  {isRo
                    ? '📸 Imagini Satelitare & Galerie Documentară (cu link către sursa oficială):'
                    : '📸 Satellite Imagery & Documentary Gallery (with official source links):'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {encyclopedia.photos.map((photo, idx) => (
                    <div
                      key={idx}
                      className="group relative rounded-xl overflow-hidden border border-slate-800 bg-slate-900 flex flex-col hover:border-amber-400/60 transition-colors"
                    >
                      <a href={photo.sourcePageUrl} target="_blank" rel="noopener noreferrer">
                      {!failedImages[idx] ? (
                        <img
                          data-testid={`location-image-${idx}`}
                          src={`${photo.imageUrl}&retry=${imageRetries[idx] || 0}`}
                          alt={photo.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [idx]: true }))
                          }
                          className="w-full h-32 object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-32 bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950 flex flex-col items-center justify-center p-3 text-center">
                          <Globe className="w-6 h-6 text-amber-400 mb-1" />
                          <span className="text-xs font-bold text-slate-200">{photo.title}</span>
                          <span className="text-xs text-amber-200">{isRo ? 'Imagine indisponibilă momentan' : 'Image temporarily unavailable'}</span>
                        </div>
                      )}
                      <div className="p-2 bg-slate-950/95 flex items-center justify-between gap-2 text-[11px]">
                        <div className="truncate">
                          <span className="font-bold text-slate-200">{photo.title}</span>
                          <span className="block text-[10px] text-slate-400">
                            Sursă: {photo.attribution}
                          </span>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      </div>
                      </a>
                      {failedImages[idx] && (
                        <button type="button" data-testid={`retry-location-image-${idx}`}
                          className="min-h-11 px-3 py-2 bg-slate-800 text-amber-200 text-xs font-bold"
                          onClick={() => {
                            setImageRetries(prev => ({ ...prev, [idx]: (prev[idx] || 0) + 1 }));
                            setFailedImages(prev => ({ ...prev, [idx]: false }));
                          }}>
                          {isRo ? 'Reîncearcă imaginea' : 'Retry image'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Official Verifiable Source Links (Wikipedia, Wikimedia, NASA, UNESCO) */}
              <div className="pt-1">
                <div className="text-[11px] font-bold text-slate-400 mb-1.5">
                  {isRo
                    ? '🔗 Surse Documentare Oficiale (Fără Halucinații — Verificabile Direct):'
                    : '🔗 Official Documentary Sources (Zero Hallucinations — Directly Verifiable):'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {encyclopedia.sources.map((src, idx) => (
                    <a
                      key={idx}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 text-[11px] font-bold flex items-center gap-1"
                    >
                      <span>{src.authority}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Action: Open the New Q&A Window ("Mergem mai departe sau ai întrebări despre locația asta?") */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPostRoundStep('qa_window')}
                className="w-full sm:flex-1 min-h-[46px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-emerald-500 hover:from-amber-400 hover:to-emerald-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  {isRo
                    ? 'Deschide Fereastra lui Zapi: „Ai 3 Întrebări despre Locație?”'
                    : 'Open Zapi’s Window: "Do You Have 3 Questions About This Location?"'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsPostRoundProfessorOpen(false);
                  resetGame();
                }}
                className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <FastForward className="w-4 h-4 shrink-0" />
                <span>{isRo ? 'Mergem mai departe' : 'Next Round'}</span>
              </button>
            </div>
          </div>
        )}

        {/* =====================================================================
            STEP 2: NEW WINDOW — "MERGEM MAI DEPARTE SAU AI ÎNTREBĂRI DESPRE LOCAȚIA ASTA?"
            - Zapi asks by voice in the player's language
            - Player has max 3 questions (Mic or Written)
            - 3 Ready-Made Questions on screen (can click one by one or all 3!)
           ===================================================================== */}
        {postRoundStep === 'qa_window' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/90 via-slate-900 to-amber-950/80 border border-amber-400/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ZapiFairyAvatar size="md" mode="wand-touch" isSpeaking={isAskingServer} />
                <div>
                  <div className="text-xs sm:text-sm font-extrabold text-amber-300">
                    {isRo
                      ? `🎙️ Zapi te întreabă în ${currentLanguage.nativeName}: „Mergem mai departe sau ai întrebări despre ${cityStr}?”`
                      : `🎙️ Zapi asks in ${currentLanguage.nativeName}: "Shall we move on, or do you have questions about ${cityStr}?"`}
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    {isRo
                      ? 'Ai voie să pui 3 întrebări strict despre această locație (la microfon sau în scris) sau să alegi direct din cele 3 întrebări pregătite de Zapi pe ecran!'
                      : 'You may ask up to 3 questions strictly about this location (by voice or text) or pick from Zapi’s 3 ready-made questions below!'}
                  </p>
                </div>
              </div>

              <span className="px-3 py-1.5 rounded-xl bg-slate-950 border border-emerald-500/50 text-emerald-300 font-mono font-black text-xs shrink-0">
                {isRo
                  ? `Întrebări rămase: ${questionsRemaining} / 3`
                  : `Questions left: ${questionsRemaining} / 3`}
              </span>
            </div>

            {/* 3 READY-MADE QUESTIONS ON SCREEN FROM ZAPI */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-amber-300">
                  {isRo
                    ? '✨ Nu știi ce să întrebi? Alege dintre cele 3 întrebări pregătite de Zapi pe ecran:'
                    : '✨ Not sure what to ask? Choose from Zapi’s 3 ready-made questions on screen:'}
                </span>
                <button
                  type="button"
                  onClick={handleAnswerAllThreePresets}
                  className="px-3 py-1 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-300 text-[11px] font-extrabold cursor-pointer"
                >
                  {isRo ? '🔊 Răspunde la toate cele 3 întrebări' : '🔊 Answer all 3 questions'}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {encyclopedia.presetQuestions.map((pq, idx) => {
                  const isAlreadyPicked = answeredItems.some((a) => a.id === pq.id);
                  const qLabel = isRo ? pq.questionRo : pq.questionEn;
                  return (
                    <button
                      key={pq.id}
                      type="button"
                      disabled={!isAlreadyPicked && questionsRemaining === 0}
                      onClick={() => handleSelectPresetQuestion(idx)}
                      className={`w-full text-left p-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition-all cursor-pointer ${
                        isAlreadyPicked
                          ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-200'
                          : questionsRemaining === 0
                          ? 'bg-slate-900/40 border-slate-800 text-slate-500 cursor-not-allowed'
                          : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-100'
                      }`}
                    >
                      <span>
                        #{idx + 1}. {qLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-blue-600/30 border border-blue-400/40 text-blue-200 text-[10px] font-extrabold shrink-0">
                        {isAlreadyPicked
                          ? isRo
                            ? '🔊 Ascultă din nou'
                            : '🔊 Replay'
                          : isRo
                          ? 'Întreabă & Ascultă'
                          : 'Ask & Listen'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* MICROPHONE + WRITTEN QUESTION BAR (Strictly On-Topic, Max 3 Questions) */}
            {questionsRemaining > 0 && (
              <div className="space-y-2">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitCustomQuestion(customQuestionInput);
                  }}
                  className="p-3 rounded-2xl bg-slate-950 border border-blue-500/40 flex items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={toggleMicrophoneInput}
                    className={`min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-all font-extrabold text-xs ${
                      isListeningMic
                        ? 'bg-red-600 hover:bg-red-500 text-white animate-pulse shadow-[0_0_16px_rgba(220,38,38,0.7)]'
                        : 'bg-blue-600 hover:bg-blue-500 text-white'
                    }`}
                    title={isRo ? 'Vorbește la Microfon cu Zapi' : 'Speak into Microphone to Zapi'}
                  >
                    {isListeningMic ? (
                      <>
                        <MicOff className="w-4 h-4 shrink-0" />
                        <span>{isRo ? 'Stop & Trimite' : 'Stop & Send'}</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4 shrink-0" />
                        <span className="hidden sm:inline">{isRo ? 'Microfon' : 'Mic'}</span>
                      </>
                    )}
                  </button>

                  <input
                    type="text"
                    value={customQuestionInput}
                    onChange={(e) => setCustomQuestionInput(e.target.value)}
                    placeholder={
                      isRo
                        ? `Întreab-o pe Zapi (vocal sau scris în ${currentLanguage.nativeName}) strict despre ${cityStr}...`
                        : `Ask Zapi (by voice or text in ${currentLanguage.nativeName}) strictly about ${cityStr}...`
                    }
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-400 text-xs sm:text-sm outline-none focus:ring-2 focus:ring-amber-400"
                  />

                  <button
                    type="submit"
                    disabled={!customQuestionInput.trim() || isAskingServer}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-extrabold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isAskingServer ? '...' : isRo ? 'Întreabă' : 'Ask'}</span>
                  </button>
                </form>

                {micStatusMessage && (
                  <div
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
                      isListeningMic
                        ? 'bg-red-950/75 border-red-500/60 text-red-200'
                        : 'bg-slate-900 border-amber-500/40 text-amber-200'
                    }`}
                  >
                    <span>{micStatusMessage}</span>
                    {isListeningMic && (
                      <button
                        type="button"
                        onClick={toggleMicrophoneInput}
                        className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-extrabold shrink-0 cursor-pointer"
                      >
                        {isRo ? 'Trimite Vocea Acum' : 'Send Voice Now'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ANSWERS LIST WITH VOICE REPLAY & VERIFIED SOURCE LINKS */}
            {answeredItems.length > 0 && (
              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {answeredItems.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3.5 rounded-2xl border space-y-1.5 ${
                      item.isOnTopic
                        ? 'bg-slate-950/95 border-emerald-500/40'
                        : 'bg-amber-950/40 border-amber-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-amber-300">
                        ❓ {item.question}
                      </span>
                      <button
                        type="button"
                        onClick={() => speakHint(item.answer)}
                        className="px-2.5 py-1 rounded-lg bg-blue-600/30 hover:bg-blue-600/50 border border-blue-400/40 text-blue-200 text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>{isRo ? 'Ascultă' : 'Listen'}</span>
                      </button>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                      {item.answer}
                    </p>
                    <div className="pt-1 flex items-center justify-between text-[10px] text-slate-400">
                      <span>{item.sourceLabel === "AI" ? "AI" : <>Sursă verificată: {item.sourceLabel}</>}</span>
                      {item.sourceUrl && <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-amber-300 hover:underline font-bold flex items-center gap-1"
                      >
                        <span>Deschide Sursa</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Bottom Actions: Mergem mai departe (Runda Următoare) sau Vezi Insignele 3D */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPostRoundStep('badges_3d')}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-amber-400/40 text-amber-300 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Award className="w-4 h-4 shrink-0" />
                <span>
                  {isRo
                    ? 'Vezi Insignele 3D (în Engleză) & Calificarea'
                    : 'View 3D English Badges & Qualification'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsPostRoundProfessorOpen(false);
                  resetGame();
                }}
                className="w-full sm:flex-1 min-h-[46px] px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <FastForward className="w-4 h-4 shrink-0" />
                <span>
                  {isRo
                    ? 'Mergem mai departe (Runda Următoare)'
                    : 'Move On (Start Next Round)'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* =====================================================================
            STEP 3: 3D ENGLISH BADGES & 7-SUBJECT WORLDWIDE QUALIFICATION MATRIX
           ===================================================================== */}
        {isBadgesStep && (
          <div className="space-y-4">
            {masteryState.currentLevel === 1 && (
              <div className="p-4 rounded-2xl bg-slate-950 border border-amber-500/50 text-sm text-slate-200"
                data-testid="first-badge-location-progress">
                <p className="font-bold text-amber-300">
                  {isRo ? 'Prima insignă — locații distincte vizitate' : 'First badge — unique locations visited'}:
                  {' '}{coverage.completed} / {coverage.total || '…'}
                </p>
                <p>{isRo
                  ? 'Toate locațiile sunt obligatorii, pe lângă cele 20 de runde și 75.000 de puncte în fiecare categorie. O locație repetată nu se numără din nou.'
                  : 'Visit every location, in addition to 20 rounds and 75,000 points in every category. Repeat visits do not increase this count.'}</p>
                <p>{isRo
                  ? 'Cel mai bun pin peste 30 km: −1.000 de puncte o singură dată pe rundă, de la prima depășire.'
                  : 'Best pin over 30 km: −1,000 points once per round, from the first violation.'}</p>
                {locationCatalogStatus !== 'ready' && (
                  <p role="status">
                    {isRo ? 'Catalogul locațiilor nu este încă disponibil; insigna nu poate fi acordată până la verificare.' : 'Location catalogue is not ready; the badge cannot be awarded until it is verified.'}
                    {locationCatalogStatus === 'error' && <button type="button" className="underline ml-2 min-h-11"
                      onClick={() => void reloadLocationCatalog()}>{isRo ? 'Reîncearcă' : 'Retry'}</button>}
                  </p>
                )}
              </div>
            )}
            {shareToast && (
              <div className="p-3 rounded-xl bg-emerald-950 border border-emerald-400 text-emerald-200 text-xs font-extrabold">
                {shareToast}
              </div>
            )}

            {/* Current Level Progress across all 7 Thematic Subjects from around the world */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-amber-300 uppercase">
                    {isRo
                      ? `Barem Calificare Nivel ${currentLevelSpec.level}: ${currentLevelSpec.englishBadgeTitle}`
                      : `Level ${currentLevelSpec.level} Qualification: ${currentLevelSpec.englishBadgeTitle}`}
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    {isRo
                      ? `Necesită câte 20 de runde (1–10 + 11–20) în FIECARE din cele 7 subiecte din toată lumea, cu minimum ${(
                          currentLevelSpec.minPointsPerSubject20 / 1000
                        ).toFixed(0)}.000 puncte/subiect și pin la cel mult ${
                          currentLevelSpec.maxDistanceKm
                        } km de Zapi.`
                      : `Requires 20 rounds in EACH of the 7 subjects worldwide, with min ${currentLevelSpec.minPointsPerSubject20.toLocaleString()} pts/subject and pin within ${currentLevelSpec.maxDistanceKm} km of Zapi.`}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {ALL_THEMATIC_SUBJECTS.map((subjId) => {
                  const catMeta = LOCATION_CATEGORIES.find((c) => c.id === subjId);
                  const prog = masteryState.subjectProgress[subjId];
                  const rCount = prog?.roundsCompletedInCurrentLevel || 0;
                  const pts = prog?.pointsInCurrentLevel || 0;
                  const strikes = prog?.strikesOverDistanceLimit || 0;
                  return (
                    <div
                      key={subjId}
                      className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px] space-y-1"
                    >
                      <div className="font-extrabold text-white truncate">
                        {catMeta?.icon || '🌍'} {catMeta?.labelRo || subjId}
                      </div>
                      <div className="font-mono text-emerald-300 font-bold">
                        Runde: {rCount} / 20
                      </div>
                      <div className="font-mono text-amber-300">
                        {pts.toLocaleString()} /{' '}
                        {(currentLevelSpec.minPointsPerSubject20 / 1000).toFixed(0)}k pct
                      </div>
                      {strikes > 0 && (
                        <div className="font-mono text-red-400 text-[10px]">
                          {isRo ? 'Depășiri' : 'Over limit'} &gt;{currentLevelSpec.maxDistanceKm}km: {strikes}
                          {currentLevelSpec.level === 1 ? ' (−1.000 / rundă)' : `/${currentLevelSpec.maxStrikesBeforePenalty}`}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3D BADGES GRID (STRICTLY ENGLISH ON BADGE + SMALL SUBTITLE IN PLAYER'S LANGUAGE) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {MASTERY_LEVELS.map((spec) => (
                <Badge3DCard
                  key={spec.badgeId}
                  spec={spec}
                  langCode={languageCode}
                  unlocked={masteryState.unlockedBadgeIds.includes(spec.badgeId)}
                  isCurrent={masteryState.currentLevel === spec.level}
                  onShareBadge={handleShareBadge}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
