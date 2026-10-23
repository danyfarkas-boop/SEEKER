import { useSyncExternalStore } from 'react';
import { useGame } from '../context/GameContext';
import { stopGeminiSpeech } from '../services/geminiService';
import { getPlaybackStatus, retryPlayback, subscribePlayback } from '../services/audioPlayback';

export default function AudioPlaybackNotice() {
  const status = useSyncExternalStore(subscribePlayback, getPlaybackStatus);
  const { currentLanguage } = useGame();
  const ro = currentLanguage.code === 'ro';
  if (status === 'idle') return null;
  return (
    <div className="relative z-[1400] shrink-0 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-slate-900 px-3 py-1 text-xs text-amber-100 border-b border-slate-700">
      <span role="status">
        {status === 'blocked'
          ? ro ? 'Browserul cere o atingere pentru vocea Zapi.' : 'Tap to allow Zapi audio in this browser.'
          : status === 'unavailable'
          ? ro ? 'Replica nu are înregistrare în preview. Citește textul; AI-ul vocal este oprit.' : 'No recording for this reply in preview. Read the text; dynamic voice is off.'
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
