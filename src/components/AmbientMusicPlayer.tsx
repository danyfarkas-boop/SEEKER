/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Music, Volume2, VolumeX } from 'lucide-react';
import { useGame } from '../context/GameContext';

// Relaxing pentatonic/ambient chord frequencies (in Hz) for exploration
const AMBIENT_CHORDS = [
  [130.81, 196.0, 246.94, 293.66, 392.0], // Cmaj9
  [110.0, 164.81, 220.0, 261.63, 329.63], // Am7
  [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
  [146.83, 220.0, 293.66, 349.23, 440.0], // Dm7add11
];

export default function AmbientMusicPlayer({ isDarkMode }: { isDarkMode?: boolean }) {
  const { t } = useGame();
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const intervalRef = useRef<number | null>(null);
  const chordIndexRef = useRef(0);

  const playChord = (ctx: AudioContext, destination: AudioNode, freqs: number[]) => {
    const now = ctx.currentTime;
    const duration = 5.5;

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx - 2) * 4, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, now);

      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.exponentialRampToValueAtTime(0.035 / freqs.length, now + 1.4);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(filter);
      filter.connect(noteGain);
      noteGain.connect(destination);

      osc.start(now + idx * 0.12);
      osc.stop(now + duration + 0.2);
    });
  };

  const startMusic = () => {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContextClass();
      const masterGain = audioCtxRef.current.createGain();
      masterGain.gain.value = isMuted ? 0 : 0.7;
      masterGain.connect(audioCtxRef.current.destination);
      masterGainRef.current = masterGain;
    }

    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }

    const triggerNext = () => {
      if (!audioCtxRef.current || !masterGainRef.current) return;
      const chord = AMBIENT_CHORDS[chordIndexRef.current % AMBIENT_CHORDS.length];
      chordIndexRef.current += 1;
      playChord(audioCtxRef.current, masterGainRef.current, chord);
    };

    triggerNext();
    if (intervalRef.current) window.clearInterval(intervalRef.current);
    intervalRef.current = window.setInterval(triggerNext, 4800);
    setIsPlaying(true);
  };

  const stopMusic = () => {
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state === 'running') {
      audioCtxRef.current.suspend();
    }
    setIsPlaying(false);
  };

  const togglePlay = () => {
    if (isPlaying) {
      stopMusic();
    } else {
      startMusic();
    }
  };

  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (masterGainRef.current && audioCtxRef.current) {
      masterGainRef.current.gain.setValueAtTime(
        nextMuted ? 0 : 0.7,
        audioCtxRef.current.currentTime
      );
    }
  };

  useEffect(() => {
    const stopWhenHidden = () => {
      if (document.hidden) stopMusic();
    };
    document.addEventListener('visibilitychange', stopWhenHidden);
    window.addEventListener('pagehide', stopMusic);
    return () => {
      document.removeEventListener('visibilitychange', stopWhenHidden);
      window.removeEventListener('pagehide', stopMusic);
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  return (
    <div
      className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-xs transition-colors ${
        isDarkMode
          ? 'bg-slate-800/90 border-slate-700 text-slate-200'
          : 'bg-slate-100 border-slate-200 text-slate-700'
      }`}
    >
      <button
        type="button"
        onClick={togglePlay}
        aria-pressed={isPlaying}
        className={`min-h-[30px] px-2 rounded-lg flex items-center gap-1 font-semibold transition-colors whitespace-nowrap ${
          isPlaying
            ? 'bg-blue-600 text-white'
            : isDarkMode
            ? 'hover:bg-slate-700 text-slate-200'
            : 'hover:bg-slate-200 text-slate-700'
        }`}
      >
        <Music className="w-3.5 h-3.5 shrink-0" />
        <span>{isPlaying ? t.musicOn : t.musicOff}</span>
      </button>

      {isPlaying && (
        <button
          type="button"
          onClick={toggleMute}
          aria-label={isMuted ? t.musicOn : t.musicOff}
          aria-pressed={isMuted}
          className={`min-h-[30px] px-1.5 rounded-lg flex items-center justify-center transition-colors ${
            isMuted
              ? 'text-red-400 hover:bg-red-500/10'
              : isDarkMode
              ? 'text-slate-300 hover:bg-slate-700'
              : 'text-slate-600 hover:bg-slate-200'
          }`}
        >
          {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
      )}
    </div>
  );
}
