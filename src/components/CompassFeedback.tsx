/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Navigation2 } from 'lucide-react';
import { useGame } from '../context/GameContext';

interface CompassFeedbackProps {
  distance: number;
  bearing: number;
  compact?: boolean;
  onClick?: () => void;
}

function getCardinalLabel(bearing: number, isRo: boolean): { short: string; full: string; arrow: string } {
  const normalized = ((bearing % 360) + 360) % 360;
  const idx = Math.round(normalized / 45) % 8;

  const directionsRo = [
    { short: 'N', full: 'Nord', arrow: '↑' },
    { short: 'NE', full: 'Nord-Est', arrow: '↗' },
    { short: 'E', full: 'Est', arrow: '→' },
    { short: 'SE', full: 'Sud-Est', arrow: '↘' },
    { short: 'S', full: 'Sud', arrow: '↓' },
    { short: 'SV', full: 'Sud-Vest', arrow: '↙' },
    { short: 'V', full: 'Vest', arrow: '←' },
    { short: 'NV', full: 'Nord-Vest', arrow: '↖' },
  ];

  const directionsEn = [
    { short: 'N', full: 'North', arrow: '↑' },
    { short: 'NE', full: 'North-East', arrow: '↗' },
    { short: 'E', full: 'East', arrow: '→' },
    { short: 'SE', full: 'South-East', arrow: '↘' },
    { short: 'S', full: 'South', arrow: '↓' },
    { short: 'SW', full: 'South-West', arrow: '↙' },
    { short: 'W', full: 'West', arrow: '←' },
    { short: 'NW', full: 'North-West', arrow: '↖' },
  ];

  return isRo ? directionsRo[idx] : directionsEn[idx];
}

export default function CompassFeedback({
  distance,
  bearing,
  compact = false,
  onClick,
}: CompassFeedbackProps) {
  const { isDarkMode, t, languageCode } = useGame();
  const isRo = languageCode === 'ro';
  const normalizedBearing = Math.round(((bearing % 360) + 360) % 360);
  const cardinal = getCardinalLabel(normalizedBearing, isRo);

  if (compact) {
    return (
      <div
        onClick={onClick}
        title={isRo ? 'Apasă pentru a mări busola 3 secunde' : 'Tap to expand compass for 3s'}
        className="flex items-center gap-1.5 cursor-pointer select-none"
      >
        {/* Mini Translucent Compass Dial */}
        <div
          className={`relative w-7 h-7 rounded-full border flex items-center justify-center shrink-0 ${
            isDarkMode
              ? 'border-emerald-400/50 bg-slate-950/50'
              : 'border-slate-400/60 bg-white/50'
          }`}
        >
          <div className="absolute top-0 text-[6px] font-black text-amber-300 leading-none">
            N
          </div>
          <div
            className="relative z-10 text-emerald-400 drop-shadow-[0_0_5px_rgba(16,185,129,0.8)] transition-transform duration-500 ease-out"
            style={{ transform: `rotate(${normalizedBearing}deg)` }}
          >
            <Navigation2 className="w-3.5 h-3.5 fill-emerald-400/35" strokeWidth={2.5} />
          </div>
        </div>

        {/* Ultra-Compact Distance + Direction */}
        <div className="text-left leading-none">
          <div
            className={`font-mono font-black text-[11px] flex items-center gap-1 ${
              isDarkMode ? 'text-white/95' : 'text-slate-900'
            }`}
          >
            <span className="text-blue-300">{Math.round(distance).toLocaleString()}</span>
            <span className="text-[9px] opacity-80">km</span>
          </div>
          <div className="text-[9px] font-mono font-extrabold text-emerald-300 flex items-center gap-0.5 mt-0.5">
            <span>{cardinal.arrow}</span>
            <span>
              {cardinal.short} ({normalizedBearing}°)
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      className="flex items-center gap-3.5 sm:gap-4 cursor-pointer select-none"
    >
      {/* Steady, Precision Compass Dial (NO shaking/jitter!) */}
      <div
        className={`relative w-16 h-16 rounded-full border-4 shadow-inner flex items-center justify-center shrink-0 ${
          isDarkMode ? 'border-slate-700 bg-slate-950' : 'border-slate-300 bg-slate-50'
        }`}
      >
        {/* Cardinal markings */}
        <div className="absolute top-1 text-[9px] font-extrabold text-amber-400">N</div>
        <div className="absolute bottom-1 text-[9px] font-bold text-slate-400">S</div>
        <div className="absolute right-1.5 text-[9px] font-bold text-slate-400">E</div>
        <div className="absolute left-1.5 text-[9px] font-bold text-slate-400">
          {isRo ? 'V' : 'W'}
        </div>

        {/* Steady Pointer Arrow locked to exact bearing toward ZAPI */}
        <div
          className="relative z-10 text-emerald-400 drop-shadow-[0_0_8px_rgba(16,185,129,0.75)] transition-transform duration-500 ease-out"
          style={{ transform: `rotate(${normalizedBearing}deg)` }}
        >
          <Navigation2 className="w-7 h-7 fill-emerald-400/30" strokeWidth={2.5} />
        </div>
      </div>

      {/* Exact Distance + Explicit Cardinal Direction Text */}
      <div className="text-left min-w-0">
        <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider">
          {t.distanceToZapi}
        </p>
        <p
          className={`font-mono font-black text-base sm:text-xl leading-tight ${
            isDarkMode ? 'text-white' : 'text-slate-900'
          }`}
        >
          <span className="text-blue-400">{Math.round(distance).toLocaleString()}</span> km
        </p>
        <div className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono text-xs font-extrabold">
          <span>{cardinal.arrow}</span>
          <span>
            {isRo ? 'Direcție' : 'Go'}: {cardinal.short} ({cardinal.full} · {normalizedBearing}°)
          </span>
        </div>
      </div>
    </div>
  );
}
