/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import originalZapiImage from '../assets/images/zapi_storybook_fairy_1792622730957.jpg';

export interface ZapiTourSegment {
  id:
    | 'intro'
    | 'all'
    | 'historical'
    | 'industrial'
    | 'entertainment'
    | 'criminology'
    | 'abandoned_mystery'
    | 'sci_tech'
    | 'nature_extreme'
    | 'zone'
    | 'start_btn';
  categoryId: string | null;
  text: string;
  startRatio: number;
  endRatio: number;
}

const CATEGORY_ORDER: Array<{
  num: number;
  id: ZapiTourSegment['id'];
  categoryId: string | null;
}> = [
  { num: 1, id: 'all', categoryId: 'all' },
  { num: 2, id: 'historical', categoryId: 'historical' },
  { num: 3, id: 'industrial', categoryId: 'industrial' },
  { num: 4, id: 'entertainment', categoryId: 'entertainment' },
  { num: 5, id: 'criminology', categoryId: 'criminology' },
  { num: 6, id: 'abandoned_mystery', categoryId: 'abandoned_mystery' },
  { num: 7, id: 'sci_tech', categoryId: 'sci_tech' },
  { num: 8, id: 'nature_extreme', categoryId: 'nature_extreme' },
  { num: 9, id: 'zone', categoryId: null },
  { num: 10, id: 'start_btn', categoryId: null },
];

/**
 * Splits `t.zapiCategoriesPresentationSpeech` in ANY selected language (RO, EN, ES, FR, DE, IT, etc.)
 * into 11 timed segments:
 *   0: Magical Intro ("Bun venit în Babel Seeker! Eu sunt ZAPI! Iată categoriile în care mă pot ascunde:")
 *   1..8: Each of the 8 hiding spot categories ("1. Toate Categoriile...", ..., "8. Natură Extremă...")
 *   9 ('zone'): Game Zone explanation ("9. Selectează Zona de Joc: Toată Lumea, Doar Europa, America de Nord sau Marile Orașe!")
 *   10 ('start_btn'): Start Game button instruction ("Și 10. Apasă pe butonul Start Joc ca să mă ascund pe hartă!")
 */
export function parseZapiPresentationSegments(
  speech: string,
  zoneStepFallbackText?: string,
  startStepFallbackText?: string
): ZapiTourSegment[] {
  const cleanSpeech = String(speech || '').trim();
  if (!cleanSpeech) return [];

  const positions: Array<{ num: number; index: number }> = [];
  for (let n = 1; n <= 10; n++) {
    const regex =
      n >= 8
        ? new RegExp(
            `(?:(?:\\b(?:Și|And|Y|Et|Und|E|És|Oraz|En|Ve|Και|И|Та|و|ו-|और|以及|そして|그리고|Och|A|I)\\s+)?${n}\\.)`,
            'i'
          )
        : new RegExp(`(?:^|[\\s：:。！？.!?])(${n}\\.)`);
    const match = regex.exec(cleanSpeech);
    if (match && match.index !== undefined) {
      const offset =
        n >= 8
          ? match.index
          : match.index + match[0].indexOf(`${n}.`);
      positions.push({ num: n, index: offset });
    }
  }

  const rawParts: Array<{
    id: ZapiTourSegment['id'];
    categoryId: string | null;
    text: string;
  }> = [];

  if (positions.length >= 8) {
    const introText = cleanSpeech.slice(0, positions[0].index).trim();
    if (introText) {
      rawParts.push({
        id: 'intro',
        categoryId: null,
        text: introText,
      });
    }

    const hasExplicit9And10 = positions.length >= 10;

    if (hasExplicit9And10) {
      for (let i = 0; i < positions.length; i++) {
        const start = positions[i].index;
        const end =
          i + 1 < positions.length ? positions[i + 1].index : cleanSpeech.length;
        const segText = cleanSpeech.slice(start, end).trim();
        const catMeta = CATEGORY_ORDER[i];
        if (catMeta) {
          rawParts.push({
            id: catMeta.id,
            categoryId: catMeta.categoryId,
            text: segText,
          });
        }
      }
    } else {
      // Categories 1..7
      for (let i = 0; i < 7; i++) {
        const start = positions[i].index;
        const end = positions[i + 1].index;
        const segText = cleanSpeech.slice(start, end).trim();
        const catMeta = CATEGORY_ORDER[i];
        rawParts.push({
          id: catMeta.id,
          categoryId: catMeta.categoryId,
          text: segText,
        });
      }

      // Split segment 8 into Category 8 + Zone (Step 9) + Start Button (Step 10)
      const seg8Full = cleanSpeech.slice(positions[7].index).trim();
      const bangIdx = seg8Full.search(/[!！]/);
      const cat8Text =
        bangIdx !== -1 && bangIdx < seg8Full.length - 4
          ? seg8Full.slice(0, bangIdx + 1).trim()
          : seg8Full;
      const trailingAfter8 =
        bangIdx !== -1 && bangIdx < seg8Full.length - 4
          ? seg8Full.slice(bangIdx + 1).trim()
          : '';

      rawParts.push({
        id: 'nature_extreme',
        categoryId: 'nature_extreme',
        text: cat8Text,
      });

      rawParts.push({
        id: 'zone',
        categoryId: null,
        text:
          zoneStepFallbackText ||
          '9. Selectează Zona de Joc: Toată Lumea (Global), Doar Europa, America de Nord sau Marile Orașe ale Lumii!',
      });

      rawParts.push({
        id: 'start_btn',
        categoryId: null,
        text:
          startStepFallbackText ||
          trailingAfter8 ||
          '10. Apasă pe butonul Start Joc (Ascunde-l pe ZAPI) ca să mă ascund pe hartă!',
      });
    }
  } else {
    rawParts.push({
      id: 'intro',
      categoryId: null,
      text: cleanSpeech,
    });
  }

  const weights = rawParts.map((p) => {
    const pauseMarks = (p.text.match(/[.!?:。！？：]/g) || []).length;
    const commaMarks = (p.text.match(/[,;，；、]/g) || []).length;
    return Math.max(22, p.text.length + pauseMarks * 10 + commaMarks * 4 + 10);
  });
  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || 1;

  let cumulative = 0;
  return rawParts.map((p, idx) => {
    const startRatio = cumulative / totalWeight;
    cumulative += weights[idx];
    const endRatio = idx === rawParts.length - 1 ? 1 : cumulative / totalWeight;
    return {
      ...p,
      startRatio,
      endRatio,
    };
  });
}

/**
 * Splits a segment text into tokens (words for space-delimited languages, or short character groups for CJK)
 * so every word appears inside the comic rectangle right as ZAPI speaks it.
 */
export function splitTextIntoSpokenWords(text: string): string[] {
  const trimmed = String(text || '').trim();
  if (!trimmed) return [];
  const spaceWords = trimmed.split(/\s+/);
  if (spaceWords.length <= 2 && trimmed.length > 12) {
    return trimmed.match(/.{1,2}/g) || [trimmed];
  }
  return spaceWords;
}

interface ZapiFairyAvatarProps {
  /**
   * 'sm' = 76px, 'md' = 96px, 'lg' = 118px (free-floating fairytale character, no circle!)
   */
  size?: 'sm' | 'md' | 'lg';
  /**
   * 'glide-wink' = gentle fairytale glide + one-time wink at start + wing flapping
   * 'wand-touch' = uses her real 3D golden wand + wing flapping
   * 'comet-flight' = turbo wing flapping as ZAPI flies like a comet into the map
   */
  mode?: 'glide-wink' | 'wand-touch' | 'comet-flight';
  /**
   * Which direction the wand points ('right' | 'left' | 'down')
   */
  wandDirection?: 'right' | 'left' | 'down';
  /**
   * Whether ZAPI is currently speaking (drives real-time lip-sync mouth animation!)
   */
  isSpeaking?: boolean;
  /**
   * Optional key that changes whenever ZAPI starts a new sentence/category
   */
  wandTouchTrigger?: string | number;
  className?: string;
}

export function ZapiFairyAvatar({
  size = 'md',
  className = '',
}: ZapiFairyAvatarProps) {
  const dimensions = size === 'sm' ? 'w-20 h-24' : size === 'lg' ? 'w-32 h-36' : 'w-24 h-28';
  return (
    <img
      src={originalZapiImage}
      alt="ZAPI"
      data-zapi-original="true"
      draggable={false}
      className={`shrink-0 object-contain select-none pointer-events-none ${dimensions} ${className}`}
    />
  );
}

let hasWinkedOnceAtSessionStart = false;

/**
 * ZAPI — Free-Floating 3D Storybook Fairy Princess (NO CIRCLE, NO BOUNCING SPRING STAR!).
 * Uses a precision feathered silhouette cutout of the 3D fairytale ZAPI illustration (including her
 * real 3D hand and golden wand on the left) combined with:
 * 1. Articulated, iridescent crystal-blue, emerald & gold filigree fairy wings hinged directly at her shoulders.
 * 2. Real-time synchronized lip-sync mouth animation (5 vowel/consonant visemes) whenever she speaks.
 */
function LegacyAnimatedZapiFairyAvatar({
  size = 'md',
  mode = 'glide-wink',
  isSpeaking,
  className = '',
}: ZapiFairyAvatarProps) {
  const [isWinking, setIsWinking] = useState(false);
  const [visemeIndex, setVisemeIndex] = useState<number>(0);
  const uid = React.useId().replace(/:/g, '');

  // Trigger a single charming wink ONLY ONCE at the very beginning when ZAPI first appears!
  useEffect(() => {
    if (mode !== 'glide-wink' || hasWinkedOnceAtSessionStart) {
      return;
    }
    hasWinkedOnceAtSessionStart = true;
    const initialWinkTimer = window.setTimeout(() => {
      setIsWinking(true);
      window.setTimeout(() => setIsWinking(false), 520);
    }, 420);

    return () => {
      clearTimeout(initialWinkTimer);
    };
  }, [mode]);

  // Real-time Lip-Sync Engine: cycles ZAPI's 3D lips through natural vowel & consonant shapes while she speaks!
  useEffect(() => {
    const syllableOrder = [1, 3, 2, 4, 1, 2, 0, 3, 1, 4, 2];
    let step = 0;
    const interval = window.setInterval(() => {
      const audioActive =
        typeof isSpeaking === 'boolean'
          ? isSpeaking
          : mode === 'wand-touch';
      if (!audioActive) {
        setVisemeIndex(0);
        return;
      }
      step = (step + 1) % syllableOrder.length;
      setVisemeIndex(syllableOrder[step]);
    }, 95);

    return () => clearInterval(interval);
  }, [isSpeaking, mode]);

  const dimensions =
    size === 'sm'
      ? 'w-20 h-24 sm:w-22 sm:h-26'
      : size === 'lg'
      ? 'w-28 h-32 sm:w-32 sm:h-36'
      : 'w-24 h-28 sm:w-28 sm:h-32';

  const flapDuration = mode === 'comet-flight' ? '0.11s' : '0.24s';
  const activelyTalking = visemeIndex > 0;

  return (
    <div
      className={`relative shrink-0 select-none pointer-events-none ${dimensions} ${
        mode === 'glide-wink' ? 'zapi-fairy-glide' : 'zapi-fairy-float'
      } ${className}`}
    >
      <style>{`
        @keyframes zapiGlideTowardScreen {
          0% { transform: scale(0.65) translateY(10px); opacity: 0; }
          65% { transform: scale(1.05) translateY(-2px); opacity: 1; }
          100% { transform: scale(1) translateY(0px); opacity: 1; }
        }
        @keyframes zapiGentleFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-4px); }
        }
        /* Articulated 3D Iridescent Left Upper Wing */
        @keyframes zapiFlap3DLeftUpper {
          0%, 100% { transform: rotate(12deg) scaleX(1.06) scaleY(1.02); opacity: 0.96; }
          50% { transform: rotate(-22deg) scaleX(0.34) scaleY(0.90); opacity: 0.72; }
        }
        /* Articulated 3D Iridescent Right Upper Wing */
        @keyframes zapiFlap3DRightUpper {
          0%, 100% { transform: rotate(-12deg) scaleX(1.06) scaleY(1.02); opacity: 0.96; }
          50% { transform: rotate(22deg) scaleX(0.34) scaleY(0.90); opacity: 0.72; }
        }
        /* Articulated 3D Iridescent Left Lower Wing */
        @keyframes zapiFlap3DLeftLower {
          0%, 100% { transform: rotate(-8deg) scaleX(1.04); opacity: 0.9; }
          50% { transform: rotate(18deg) scaleX(0.40); opacity: 0.65; }
        }
        /* Articulated 3D Iridescent Right Lower Wing */
        @keyframes zapiFlap3DRightLower {
          0%, 100% { transform: rotate(8deg) scaleX(1.04); opacity: 0.9; }
          50% { transform: rotate(-18deg) scaleX(0.40); opacity: 0.65; }
        }
        .zapi-fairy-glide {
          animation: zapiGlideTowardScreen 0.7s ease-out forwards, zapiGentleFloat 2.2s ease-in-out 0.7s infinite;
        }
        .zapi-fairy-float {
          animation: zapiGentleFloat 2s ease-in-out infinite;
        }
        .zapi-3d-wing-lu {
          transform-origin: 0px 0px;
          animation: zapiFlap3DLeftUpper ${flapDuration} ease-in-out infinite;
        }
        .zapi-3d-wing-ru {
          transform-origin: 0px 0px;
          animation: zapiFlap3DRightUpper ${flapDuration} ease-in-out infinite;
        }
        .zapi-3d-wing-ll {
          transform-origin: 0px 0px;
          animation: zapiFlap3DLeftLower ${flapDuration} ease-in-out 0.03s infinite;
        }
        .zapi-3d-wing-rl {
          transform-origin: 0px 0px;
          animation: zapiFlap3DRightLower ${flapDuration} ease-in-out 0.03s infinite;
        }
      `}</style>

      {/* Soft Magical Fairy Glow Behind ZAPI (No Circle Border!) */}
      <div className="absolute inset-2 rounded-full bg-gradient-to-tr from-emerald-400/30 via-amber-300/35 to-cyan-300/30 blur-xl pointer-events-none" />

      <svg
        viewBox="0 0 1000 1050"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full relative z-10 overflow-visible drop-shadow-[0_8px_20px_rgba(16,185,129,0.45)]"
      >
        <defs>
          {/* Soft Feathered Silhouette Mask for ZAPI's Head & Emerald Dress */}
          <filter id={`zapiFeather_${uid}`} x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="8" />
          </filter>

          {/* Crisp Tight Edge Filter for ZAPI's Hand, Forearm & Magic Wand (Zero dark background halo!) */}
          <filter id={`zapiWandHandCrisp_${uid}`} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="1.8" />
          </filter>

          <mask id={`zapiBodyCutout_${uid}`}>
            <rect x="0" y="0" width="1000" height="1050" fill="black" />

            {/* 1. Head, Hair, Neck & Emerald Leaf Dress (Soft Feathered Contour) */}
            <g filter={`url(#zapiFeather_${uid})`} fill="white">
              {/* Golden Hair Bun & Crystal Tiara Crown */}
              <ellipse cx="548" cy="148" rx="115" ry="84" />
              <ellipse cx="535" cy="225" rx="140" ry="92" />
              {/* Fairytale Head, Cheeks & Hair (tightened on left so no dark gap near wand is exposed) */}
              <ellipse cx="522" cy="342" rx="130" ry="148" />
              {/* Neck & Emerald Leaf Shoulder Epaulettes (starts at x=370 on left shoulder, avoiding dark gap above forearm) */}
              <ellipse cx="508" cy="485" rx="64" ry="46" />
              <path d="M370 516 C408 482, 625 480, 695 528 C680 618, 625 688, 595 720 L412 720 C392 685, 374 605, 370 516 Z" />
              {/* Emerald Leaf Ballgown Skirt */}
              <path d="M412 690 L595 690 C685 755, 765 865, 795 995 C650 1030, 360 1030, 215 995 C245 865, 325 755, 412 690 Z" />
            </g>

            {/* 2. Exact Tight Cutout of ZAPI's Right Hand, Bent Forearm, Thin Wand Shaft & 5-Pointed Star (Zero black background!) */}
            <g filter={`url(#zapiWandHandCrisp_${uid})`} fill="white">
              {/* Exact 5-Pointed Golden Star Tip of the Wand (no dark sky between star points!) */}
              <path d="M209 296 L228 328 L267 324 L241 354 L261 390 L225 374 L198 402 L199 365 L166 344 L200 333 Z" />

              {/* Thin Golden Wand Shaft (from star collar through hand down to bottom pommel tip) */}
              <path
                d="M225 372 L258 525 M275 588 L295 684"
                stroke="white"
                strokeWidth="13"
                strokeLinecap="round"
              />
              {/* Bottom Golden Wand Pommel Tip */}
              <circle cx="295" cy="684" r="9" />

              {/* Exact Contour of ZAPI's Right Hand, Fingers & Bent Forearm (dips into inner elbow at 336,584 to exclude dark background) */}
              <path d="M256 519 C270 516, 284 522, 294 542 C302 558, 318 580, 336 584 C350 586, 362 556, 372 518 L412 535 L406 646 C380 654, 354 656, 334 650 C306 642, 282 614, 267 592 C252 580, 245 562, 246 542 C247 528, 251 521, 256 519 Z" />
            </g>
          </mask>

          {/* Iridescent Crystal-Blue, Emerald & Gold Filigree Wing Gradients */}
          <linearGradient id={`wingUpperGrad_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.96" />
            <stop offset="40%" stopColor="#38BDF8" stopOpacity="0.88" />
            <stop offset="75%" stopColor="#34D399" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#FDE047" stopOpacity="0.95" />
          </linearGradient>

          <linearGradient id={`wingLowerGrad_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.92" />
            <stop offset="55%" stopColor="#6EE7B7" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.92" />
          </linearGradient>

          {/* 3D Porcelain Skin Gradient for Seamless Lip-Sync Chin/Mouth Blend */}
          <radialGradient id={`skinMouthPatch_${uid}`} cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#F6B69E" stopOpacity="1" />
            <stop offset="68%" stopColor="#EDA38A" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#E5957B" stopOpacity="0" />
          </radialGradient>

          {/* Subtle Warm Halo on ZAPI's Real 3D Wand when she speaks */}
          <radialGradient id={`realWandAura_${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.65" />
            <stop offset="60%" stopColor="#F59E0B" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* =====================================================================
            1. ARTICULATED 3D IRIDESCENT FAIRY WINGS (Attached directly to ZAPI's shoulders!)
           ===================================================================== */}
        {/* Left Upper Wing hinged at ZAPI's left shoulder (415, 535) */}
        <g transform="translate(415, 535)">
          <g className="zapi-3d-wing-lu">
            <path
              d="M0 0 C-140 -150, -345 -285, -385 -195 C-415 -125, -310 25, -165 75 C-85 100, -25 55, 0 0 Z"
              fill={`url(#wingUpperGrad_${uid})`}
              stroke="#FEF08A"
              strokeWidth="8"
            />
            {/* Golden Filigree Wing Veins */}
            <path
              d="M-15 -10 C-135 -115, -265 -190, -355 -180 M-55 -35 C-165 -65, -255 -55, -315 -20 M-85 -15 C-145 25, -205 45, -245 42"
              stroke="#FEF08A"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeOpacity="0.88"
            />
            <circle cx="-260" cy="-120" r="9" fill="#FFFFFF" fillOpacity="0.9" />
            <circle cx="-190" cy="-45" r="7" fill="#FEF08A" fillOpacity="0.9" />
          </g>
        </g>

        {/* Left Lower Wing hinged at (425, 610) */}
        <g transform="translate(425, 610)">
          <g className="zapi-3d-wing-ll">
            <path
              d="M0 0 C-135 25, -275 115, -235 215 C-195 295, -75 205, 0 35 Z"
              fill={`url(#wingLowerGrad_${uid})`}
              stroke="#A7F3D0"
              strokeWidth="6.5"
            />
            <path
              d="M-15 15 C-105 65, -175 125, -205 185"
              stroke="#FEF08A"
              strokeWidth="4"
              strokeLinecap="round"
              strokeOpacity="0.85"
            />
          </g>
        </g>

        {/* Right Upper Wing hinged at ZAPI's right shoulder (595, 535) */}
        <g transform="translate(595, 535)">
          <g className="zapi-3d-wing-ru">
            <path
              d="M0 0 C140 -150, 345 -285, 385 -195 C415 -125, 310 25, 165 75 C85 100, 25 55, 0 0 Z"
              fill={`url(#wingUpperGrad_${uid})`}
              stroke="#FEF08A"
              strokeWidth="8"
            />
            {/* Golden Filigree Wing Veins */}
            <path
              d="M15 -10 C135 -115, 265 -190, 355 -180 M55 -35 C165 -65, 255 -55, 315 -20 M85 -15 C145 25, 205 45, 245 42"
              stroke="#FEF08A"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeOpacity="0.88"
            />
            <circle cx="260" cy="-120" r="9" fill="#FFFFFF" fillOpacity="0.9" />
            <circle cx="190" cy="-45" r="7" fill="#FEF08A" fillOpacity="0.9" />
          </g>
        </g>

        {/* Right Lower Wing hinged at (585, 610) */}
        <g transform="translate(585, 610)">
          <g className="zapi-3d-wing-rl">
            <path
              d="M0 0 C135 25, 275 115, 235 215 C195 295, 75 205, 0 35 Z"
              fill={`url(#wingLowerGrad_${uid})`}
              stroke="#A7F3D0"
              strokeWidth="6.5"
            />
            <path
              d="M15 15 C105 65, 175 125, 205 185"
              stroke="#FEF08A"
              strokeWidth="4"
              strokeLinecap="round"
              strokeOpacity="0.85"
            />
          </g>
        </g>

        {/* =====================================================================
            2. ZAPI'S 3D STORYBOOK FAIRY BODY & REAL 3D GOLDEN WAND (Cut out cleanly without any circle!)
           ===================================================================== */}
        <g mask={`url(#zapiBodyCutout_${uid})`}>
          <image
            href={`${import.meta.env.BASE_URL}src/assets/images/zapi_storybook_fairy_1792622730957.jpg`}
            x="0"
            y="0"
            width="1000"
            height="1000"
            preserveAspectRatio="xMidYMid slice"
          />
        </g>

        {/* Subtle warm glow on her real 3D wand at (222, 348) only when actively speaking */}
        {activelyTalking && (
          <circle
            cx="222"
            cy="348"
            r="70"
            fill={`url(#realWandAura_${uid})`}
          />
        )}

        {/* =====================================================================
            3. ONE-TIME ENTRANCE EYE WINK (Right Eye at cx=548, cy=360 — ONLY ONCE at start!)
           ===================================================================== */}
        {isWinking && (
          <g>
            <ellipse cx="550" cy="358" rx="40" ry="32" fill="#F4B29B" />
            <path
              d="M514 362 Q550 332 586 362"
              stroke="#2A1810"
              strokeWidth="9"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M576 352 L595 340 M550 342 L554 326"
              stroke="#2A1810"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* =====================================================================
            4. REAL-TIME SYNCHRONIZED LIP-SYNC MOUTH AT (cx=502, cy=433)
               Moves her lips naturally through vowel/consonant shapes in sync with her speech!
           ===================================================================== */}
        {activelyTalking && (
          <g>
            {/* Seamless 3D porcelain-peach skin patch over static smile */}
            <ellipse
              cx="502"
              cy="434"
              rx="56"
              ry="28"
              fill={`url(#skinMouthPatch_${uid})`}
            />

            {/* Viseme 1: Wide Open 'A' / 'Ah' */}
            {visemeIndex === 1 && (
              <g>
                <path
                  d="M466 426 Q502 417 538 426 Q532 454 502 456 Q472 454 466 426 Z"
                  fill="#681226"
                  stroke="#D94862"
                  strokeWidth="6.5"
                  strokeLinejoin="round"
                />
                {/* Upper White Teeth */}
                <path
                  d="M475 426 Q502 421 529 426 Q526 434 502 434 Q478 434 475 426 Z"
                  fill="#FFFFFF"
                />
                {/* Warm Tongue */}
                <ellipse cx="502" cy="447" rx="18" ry="7" fill="#F4728C" />
              </g>
            )}

            {/* Viseme 2: Medium Smile-Talk 'E' / 'I' */}
            {visemeIndex === 2 && (
              <g>
                <path
                  d="M464 429 Q502 424 540 429 Q528 446 502 447 Q476 446 464 429 Z"
                  fill="#7A162D"
                  stroke="#E0526B"
                  strokeWidth="6"
                  strokeLinejoin="round"
                />
                <path
                  d="M474 429 Q502 426 530 429 Q526 435 502 435 Q478 435 474 429 Z"
                  fill="#FFFFFF"
                />
              </g>
            )}

            {/* Viseme 3: Rounded 'O' / 'U' */}
            {visemeIndex === 3 && (
              <g>
                <ellipse
                  cx="502"
                  cy="436"
                  rx="22"
                  ry="16"
                  fill="#631023"
                  stroke="#D94862"
                  strokeWidth="7"
                />
                <path
                  d="M488 426 Q502 423 516 426"
                  stroke="#FFFFFF"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
              </g>
            )}

            {/* Viseme 4: Soft Consonant / Syllabic Close 'M' / 'B' / 'P' */}
            {visemeIndex === 4 && (
              <g>
                <path
                  d="M468 432 Q502 439 536 432"
                  stroke="#C83E58"
                  strokeWidth="8.5"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M478 435 Q502 442 526 435"
                  stroke="#F48A9E"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            )}
          </g>
        )}
      </svg>
    </div>
  );
}

/**
 * ZAPI COMET DIVE INTO MAP ("SA BATA DIN ARIPI SI SA SE DUCA IN HARTA CAND SE ASCUNDE SA SE VADA CA O COMETA")
 * Renders ZAPI flapping her wings rapidly inside a blazing golden-emerald comet head with a long
 * sparkling stardust tail, streaking across the sky in a dramatic arc and diving into the World Map
 * with a glowing starburst shockwave impact!
 */
export function ZapiCometMapDive({
  active = true,
  labelText,
}: {
  active?: boolean;
  labelText?: string;
}) {
  const [hasFinishedFlight, setHasFinishedFlight] = useState(false);

  useEffect(() => {
    if (!active) {
      setHasFinishedFlight(false);
      return;
    }
    setHasFinishedFlight(false);
    // Fly strictly ONCE (2.2s arc into the map) and then disappear completely!
    const timer = window.setTimeout(() => {
      setHasFinishedFlight(true);
    }, 2250);
    return () => clearTimeout(timer);
  }, [active]);

  if (!active || hasFinishedFlight) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[480] overflow-hidden select-none"
    >
      <style>{`
        /* Sweeping Comet Flight Trajectory from top-left sky into the center of the Map (SINGLE FLIGHT) */
        @keyframes zapiCometArcIntoMap {
          0% {
            transform: translate(-38vw, -34vh) rotate(28deg) scale(1.18);
            opacity: 0;
          }
          12% {
            transform: translate(-26vw, -25vh) rotate(30deg) scale(1.12);
            opacity: 1;
          }
          48% {
            transform: translate(-6vw, -8vh) rotate(35deg) scale(0.92);
            opacity: 1;
          }
          78% {
            transform: translate(0vw, 0vh) rotate(42deg) scale(0.45);
            opacity: 1;
          }
          92% {
            transform: translate(2vw, 2vh) rotate(45deg) scale(0.12);
            opacity: 0.4;
          }
          100% {
            transform: translate(2vw, 2vh) rotate(45deg) scale(0.02);
            opacity: 0;
          }
        }

        /* Pulsing Stardust Comet Tail */
        @keyframes zapiCometTailPulse {
          0%, 100% {
            transform: scaleX(1) scaleY(1);
            opacity: 0.95;
          }
          50% {
            transform: scaleX(1.14) scaleY(0.86);
            opacity: 1;
          }
        }

        /* Magical Impact Shockwave Rings on the Map when the Comet dives into the Map */
        @keyframes zapiCometImpactBurst {
          0%, 66% {
            transform: scale(0.1);
            opacity: 0;
          }
          76% {
            transform: scale(0.55);
            opacity: 1;
          }
          94% {
            transform: scale(2.4);
            opacity: 0.55;
          }
          100% {
            transform: scale(3.1);
            opacity: 0;
          }
        }

        @keyframes zapiCometImpactCore {
          0%, 68% {
            transform: scale(0);
            opacity: 0;
          }
          78% {
            transform: scale(1.35);
            opacity: 1;
          }
          92% {
            transform: scale(0.6);
            opacity: 0.7;
          }
          100% {
            transform: scale(0);
            opacity: 0;
          }
        }

        .zapi-comet-carrier {
          animation: zapiCometArcIntoMap 2.15s cubic-bezier(0.22, 0.8, 0.36, 1) 1 forwards;
        }
        .zapi-comet-tail-stream {
          transform-origin: 100% 50%;
          animation: zapiCometTailPulse 0.16s ease-in-out 13 forwards;
        }
        .zapi-comet-impact-ring-1 {
          animation: zapiCometImpactBurst 2.15s ease-out 1 forwards;
        }
        .zapi-comet-impact-ring-2 {
          animation: zapiCometImpactBurst 2.15s ease-out 0.12s 1 forwards;
        }
        .zapi-comet-impact-star {
          animation: zapiCometImpactCore 2.15s ease-out 1 forwards;
        }
      `}</style>

      {/* Center of the Map where ZAPI's Comet Dives & Vanishes into Hiding */}
      <div className="absolute inset-0 flex items-center justify-center">
        {/* Impact Shockwave Ring 1 (Golden Stardust) */}
        <div className="zapi-comet-impact-ring-1 absolute w-28 h-28 sm:w-36 sm:h-36 rounded-full border-4 border-amber-300 shadow-[0_0_50px_rgba(251,191,36,0.95),inset_0_0_30px_rgba(16,185,129,0.75)]" />

        {/* Impact Shockwave Ring 2 (Emerald Fairy Aura) */}
        <div className="zapi-comet-impact-ring-2 absolute w-20 h-20 sm:w-28 sm:h-28 rounded-full border-2 border-emerald-300 bg-amber-300/20 shadow-[0_0_40px_rgba(52,211,153,0.95)]" />

        {/* Impact Starburst Flash at Map Dive Point */}
        <div className="zapi-comet-impact-star absolute flex items-center justify-center">
          <div className="w-16 h-16 rounded-full bg-gradient-to-r from-amber-200 via-yellow-300 to-emerald-300 blur-md" />
          <span className="relative text-3xl sm:text-4xl drop-shadow-[0_0_18px_rgba(251,191,36,1)]">
            ✨
          </span>
        </div>

        {/* THE FLYING ZAPI COMET (Long Blazing Tail + Flapping ZAPI Fairy inside the Glowing Comet Head) */}
        <div className="zapi-comet-carrier relative flex items-center">
          {/* Blazing Multi-Layer Comet Tail streaming behind ZAPI */}
          <div className="zapi-comet-tail-stream relative flex items-center -mr-6">
            <svg
              width="310"
              height="96"
              viewBox="0 0 310 96"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-56 sm:w-76 h-20 sm:h-24 overflow-visible"
            >
              <defs>
                <linearGradient id="cometOuterPlasma" x1="0%" y1="50%" x2="100%" y2="50%">
                  <stop offset="0%" stopColor="#10B981" stopOpacity="0" />
                  <stop offset="35%" stopColor="#34D399" stopOpacity="0.45" />
                  <stop offset="72%" stopColor="#FBBF24" stopOpacity="0.88" />
                  <stop offset="100%" stopColor="#FEF08A" stopOpacity="1" />
                </linearGradient>
                <linearGradient id="cometInnerCore" x1="15%" y1="50%" x2="100%" y2="50%">
                  <stop offset="0%" stopColor="#F59E0B" stopOpacity="0" />
                  <stop offset="50%" stopColor="#FDE047" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
                </linearGradient>
              </defs>

              {/* Outer Emerald-Gold Comet Tail Cone */}
              <path
                d="M0 48 C95 40, 210 16, 302 32 C310 42, 310 54, 302 64 C210 80, 95 56, 0 48 Z"
                fill="url(#cometOuterPlasma)"
                style={{ filter: 'blur(3px)' }}
              />

              {/* Inner White-Hot Golden Comet Beam */}
              <path
                d="M55 48 C135 44, 230 31, 304 40 C308 45, 308 51, 304 56 C230 65, 135 52, 55 48 Z"
                fill="url(#cometInnerCore)"
              />

              {/* Sparkling Stardust Trail Stars along the Comet Tail */}
              <circle cx="45" cy="46" r="2.2" fill="#FEF08A" />
              <circle cx="82" cy="53" r="3" fill="#6EE7B7" />
              <circle cx="118" cy="41" r="2.5" fill="#FFFFFF" />
              <circle cx="154" cy="56" r="3.4" fill="#FDE047" />
              <circle cx="188" cy="38" r="2.8" fill="#6EE7B7" />
              <circle cx="222" cy="52" r="3.8" fill="#FFFFFF" />
              <circle cx="256" cy="40" r="4.2" fill="#FDE047" />
              <circle cx="280" cy="54" r="3.5" fill="#FFFFFF" />
            </svg>
          </div>

          {/* Blazing Comet Head + ZAPI Flapping Her Wings Inside */}
          <div className="relative flex items-center justify-center">
            {/* White-Hot + Golden Comet Head Halo */}
            <div className="absolute -inset-4 rounded-full bg-gradient-to-r from-amber-300 via-yellow-200 to-emerald-300 opacity-90 blur-md animate-pulse" />
            <div className="absolute -inset-1.5 rounded-full bg-white/80 blur-xs" />

            {/* ZAPI with Turbo Wing Flapping inside the Comet Core */}
            <div className="-rotate-12">
              <ZapiFairyAvatar
                size="md"
                mode="comet-flight"
                wandDirection="right"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Optional Floating Caption Badge */}
      {labelText && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-slate-950/85 border border-amber-400/70 text-amber-300 text-xs sm:text-sm font-extrabold tracking-wide shadow-[0_0_25px_rgba(251,191,36,0.45)] flex items-center gap-2 whitespace-nowrap">
          <span>☄️✨</span>
          <span>{labelText}</span>
        </div>
      )}
    </div>
  );
}

interface ComicSpeechRectangleProps {
  text: string;
  /**
   * Progress between 0 and 1 within this segment.
   * Determines how many words have appeared inside the comic rectangle!
   */
  progress: number;
  revealAhead?: boolean;
  /**
   * Position of the triangular comic pointer ('left' | 'top' | 'bottom')
   */
  tailPosition?: 'left' | 'top' | 'bottom';
  badgeText?: string;
  isDarkMode?: boolean;
  onReplayClick?: () => void;
}

/**
 * Comic-book / Cartoon rectangular speech bubble ("dreptunghi ca în desenele animate - benzile desenate")
 * with a triangular pointer ("ca un triunghi") where each word appears right as ZAPI speaks it!
 */
export function ComicSpeechRectangle({
  text,
  progress,
  revealAhead = true,
  tailPosition = 'left',
  badgeText,
  onReplayClick,
}: ComicSpeechRectangleProps) {
  const words = splitTextIntoSpokenWords(text);
  const clamped = Math.max(0, Math.min(1, progress));
  // Category introductions can reveal early during a breath pause; spoken
  // in-round hints follow the full playback duration instead.
  const wordRevealRatio = Math.min(1, clamped / (revealAhead ? 0.82 : 1));
  const visibleCount = Math.max(
    1,
    Math.min(words.length, Math.ceil(wordRevealRatio * words.length))
  );
  const visibleWords = words.slice(0, visibleCount);

  return (
    <div className="relative flex-1 min-w-0 transition-all duration-200" data-speech-progress={clamped}>
      {/* Triangular Comic-Strip Pointer ("ca un triunghi") */}
      {tailPosition === 'left' && (
        <div
          aria-hidden="true"
          className="absolute -left-2.5 top-5 w-0 h-0 border-t-[9px] border-t-transparent border-r-[11px] border-r-amber-400 border-b-[9px] border-b-transparent drop-shadow-sm"
        >
          <div className="absolute -left-[-2px] -top-[7px] w-0 h-0 border-t-[7px] border-t-transparent border-r-[9px] border-r-amber-50 border-b-[7px] border-b-transparent" />
        </div>
      )}

      {tailPosition === 'top' && (
        <div
          aria-hidden="true"
          className="absolute left-7 -top-2.5 w-0 h-0 border-l-[9px] border-l-transparent border-b-[11px] border-b-amber-400 border-r-[9px] border-r-transparent"
        >
          <div className="absolute -left-[7px] top-[2px] w-0 h-0 border-l-[7px] border-l-transparent border-b-[9px] border-b-amber-50 border-r-[7px] border-r-transparent" />
        </div>
      )}

      {/* Cartoon / Comic-Book Rectangle ("dreptunghi ca în desenele animate - benzile desenate") */}
      <div className="relative rounded-2xl bg-gradient-to-br from-amber-50 via-white to-emerald-50 border-2 border-amber-400 px-3.5 py-2.5 text-slate-900 shadow-[0_5px_0_rgba(15,23,42,0.75),0_0_22px_rgba(251,191,36,0.35)]">
        {badgeText && (
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-100/90 border border-emerald-300 px-2 py-0.5 rounded-md">
              <span>🪄 {badgeText}</span>
            </span>
            {onReplayClick && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onReplayClick();
                }}
                className="text-[10px] font-bold text-amber-700 hover:text-amber-900 underline cursor-pointer"
              >
                ↻
              </button>
            )}
          </div>
        )}

        {/* Word-by-Word Live Spoken Text inside the Comic Rectangle */}
        <p className="text-xs sm:text-[13px] font-extrabold leading-snug tracking-tight text-slate-900">
          {visibleWords.map((word, idx) => {
            const isNewestWord = idx === visibleWords.length - 1 && clamped < 0.98;
            return (
              <React.Fragment key={idx}>
                <span
                  className={`inline-block transition-all duration-100 ${
                    isNewestWord
                      ? 'text-emerald-700 bg-amber-300/60 px-1 rounded scale-[1.04]'
                      : 'text-slate-900'
                  }`}
                >
                  {word}
                </span>{' '}
              </React.Fragment>
            );
          })}
          {clamped < 0.99 && (
            <span className="inline-block text-amber-500 animate-pulse ml-0.5">
              ✨
            </span>
          )}
        </p>
      </div>
    </div>
  );
}
