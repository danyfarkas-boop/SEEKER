import { useSyncExternalStore } from 'react';
import { useGame } from '../context/GameContext';
import { stopGeminiSpeech } from '../services/geminiService';
import { getPlaybackStatus, retryPlayback, subscribePlayback } from '../services/audioPlayback';

export default function AudioPlaybackNotice() {
  const status = useSyncExternalStore(subscribePlayback, getPlaybackStatus);
  const { currentLanguage } = useGame();
  const ro = currentLanguage.code === 'ro';
  if (status === 'idle' || status === 'playing' || status === 'loading') return null;
  return (
    <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[1400] max-w-[calc(100%-24px)] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl bg-slate-950/90 backdrop-blur-md px-3 py-1 text-xs text-amber-100 border border-slate-700 shadow-lg">
      <span role="status">
        {status === 'blocked'
          ? ro ? 'Browserul cere o atingere pentru vocea Zapi.' : 'Tap to allow Zapi audio in this browser.'
          : status === 'unavailable'
          ? ro ? 'Vocea nu este disponibilă în limba aleasă pe acest dispozitiv. Textul rămâne afișat.' : 'Voice is unavailable in the selected language on this device. The text remains visible.'
          : status === 'device-playing'
          ? ro ? 'Citire cu vocea dispozitivului' : 'Reading with the device voice'
          : status === 'loading'
          ? ro ? 'Se încarcă înregistrarea Zapi…' : 'Loading Zapi recording…'
          : ro ? 'Zapi vorbește' : 'Zapi is speaking'}
      </span>
      {status === 'blocked' && (
        <button type="button" onClick={retryPlayback} className="min-h-10 rounded-lg border border-amber-300 px-3">
          {ro ? 'Pornește vocea' : 'Play voice'}
        </button>
      )}
      <button type="button" onClick={stopGeminiSpeech} className="min-h-10 rounded-lg border border-slate-500 px-3">
        {ro ? 'Oprește / Închide' : 'Stop / Dismiss'}
      </button>
    </div>
  );
}
