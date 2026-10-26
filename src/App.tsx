/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { lazy, Suspense, useState, useEffect, useCallback } from 'react';
import { aiMessage } from './locales/ai-messages';
import {
  GameProvider,
  useGame,
  getWinningPinSummary,
  buildBabelTravelSearchUrl,
} from './context/GameContext';
const GameMap = lazy(() => import('./components/GameMap'));
const FreeGameMap = lazy(() => import('./components/FreeGameMap'));
const GameSidebar = lazy(() => import('./components/GameSidebar'));
const StreetView = lazy(() => import('./components/StreetView'));
const FreeLocationClue = lazy(() => import('./components/FreeLocationClue'));
const AudioPlaybackNotice = lazy(() => import('./components/AudioPlaybackNotice'));
const ZapiCountdownOverlay = lazy(() => import('./components/ZapiCountdownOverlay'));
const BabelTravelModal = lazy(() => import('./components/BabelTravelModal'));
const BabelTravelItineraryModal = lazy(() => import('./components/BabelTravelItineraryModal'));
const ZapiPostRoundModal = lazy(() => import('./components/ZapiPostRoundModal'));
const GoogleMapsProvider = lazy(() => import('./components/GoogleMapsProvider'));
import { getMasteryLevelSpec } from './data/zapiProfessorCatalog';
import {
  MapPin,
  SlidersHorizontal,
  Shield,
  Lock,
  X,
  CheckCircle2,
  Navigation,
  Crosshair,
  RefreshCw,
  Settings,
  Volume2,
  Share2,
  Search,
  ExternalLink,
} from 'lucide-react';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; errorMsg: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMsg: error?.message || 'Eroare neașteptată' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.warn('AppErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-[100dvh] w-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
          <div className="p-6 rounded-3xl bg-slate-900 border border-blue-500/40 max-w-md w-full space-y-3 shadow-2xl">
            <h2 className="text-lg font-extrabold font-display text-amber-400">
              BABEL SEEKER
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Ecranul s-a reîmprospătat automat pentru a continua jocul.
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMsg: '' })}
              className="w-full min-h-[44px] py-2.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm cursor-pointer"
            >
              Continuă Jocul
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function MobileMapJoystick({ isDarkMode }: { isDarkMode: boolean }) {
  const padRef = React.useRef<HTMLDivElement>(null);
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const knobPosRef = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isDraggingRef = React.useRef(false);
  const rafRef = React.useRef<number | null>(null);

  const MAX_RADIUS = 22;

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const startLoop = useCallback(() => {
    stopLoop();
    const step = () => {
      if (!isDraggingRef.current) return;
      const { x, y } = knobPosRef.current;
      if (Math.abs(x) > 1.5 || Math.abs(y) > 1.5) {
        window.dispatchEvent(
          new CustomEvent('babel-map-joystick-pan', {
            detail: { dx: x * 0.36, dy: y * 0.36 },
          })
        );
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }, [stopLoop]);

  useEffect(() => {
    return () => stopLoop();
  }, [stopLoop]);

  const updateFromClientXY = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    knobPosRef.current = { x: dx, y: dy };
    setKnobPos({ x: dx, y: dy });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    isDraggingRef.current = true;
    updateFromClientXY(e.clientX, e.clientY);
    const { x, y } = knobPosRef.current;
    if (Math.abs(x) > 2 || Math.abs(y) > 2) {
      window.dispatchEvent(
        new CustomEvent('babel-map-joystick-pan', {
          detail: { dx: x * 1.1, dy: y * 1.1 },
        })
      );
    }
    startLoop();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    e.preventDefault();
    updateFromClientXY(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    stopLoop();
    knobPosRef.current = { x: 0, y: 0 };
    setKnobPos({ x: 0, y: 0 });
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const panByKey: Record<string, { dx: number; dy: number }> = {
      ArrowUp: { dx: 0, dy: -56 },
      ArrowDown: { dx: 0, dy: 56 },
      ArrowLeft: { dx: -56, dy: 0 },
      ArrowRight: { dx: 56, dy: 0 },
    };
    const pan = panByKey[e.key];
    if (!pan) return;
    e.preventDefault();
    e.stopPropagation();
    window.dispatchEvent(new CustomEvent('babel-map-joystick-pan', { detail: pan }));
  };

  return (
    <div className="flex flex-col items-center justify-center shrink-0 select-none">
      <div
        ref={padRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        role="group"
        tabIndex={0}
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
        aria-label="Navigare hartă: săgeata sus spre nord, jos spre sud, stânga spre vest și dreapta spre est."
        style={{ touchAction: 'none' }}
        title="Joystick Navigare Hartă Sus"
        className={`relative w-[68px] h-[68px] rounded-full border-2 flex items-center justify-center cursor-grab active:cursor-grabbing shadow-inner focus:outline-none focus:ring-2 focus:ring-amber-400 focus:ring-offset-2 ${
          isDarkMode
            ? 'bg-slate-950 border-blue-500/60 shadow-[0_0_14px_rgba(59,130,246,0.3)]'
            : 'bg-slate-100 border-blue-400 shadow-inner'
        }`}
      >
        <span className="pointer-events-none absolute top-0.5 text-[8px] font-black text-amber-400 leading-none">
          ▲
        </span>
        <span className="pointer-events-none absolute bottom-0.5 text-[8px] font-black text-blue-400 leading-none">
          ▼
        </span>
        <span className="pointer-events-none absolute left-1 text-[8px] font-black text-blue-400 leading-none">
          ◀
        </span>
        <span className="pointer-events-none absolute right-1 text-[8px] font-black text-blue-400 leading-none">
          ▶
        </span>
        <div className="pointer-events-none w-9 h-9 rounded-full border border-dashed border-blue-400/30" />
        <div
          style={{
            transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
          }}
          className="pointer-events-none absolute w-7 h-7 rounded-full bg-gradient-to-br from-blue-400 via-blue-600 to-indigo-700 border-2 border-white shadow-[0_0_12px_rgba(59,130,246,0.9)] flex items-center justify-center transition-transform duration-75"
        >
          <div className="w-2 h-2 rounded-full bg-amber-300 shadow-[0_0_6px_#FDE047]" />
        </div>
      </div>
      <span className="text-[8px] font-mono font-extrabold uppercase tracking-wider text-blue-400 mt-0.5">
        Săgeți: hartă
      </span>
    </div>
  );
}

function AdminControlModal({
  isOpen,
  onClose,
  apiKey,
  mapMode,
  keyInputError,
  onSaveGoogleKey,
  onSelectFreeMode,
}: {
  isOpen: boolean;
  onClose: () => void;
  apiKey: string;
  mapMode: 'free' | 'google';
  keyInputError: string | null;
  onSaveGoogleKey: (e: React.FormEvent<HTMLFormElement>) => void;
  onSelectFreeMode: () => void;
}) {
  const {
    isAdmin,
    isBabelMember,
    isProSubscriber,
    isUnlocked,
    babelUser,
    totalPoints,
    loginAsAdmin,
    logoutAdmin,
    upgradeToProSubscription,
    swapMapPosition,
    setSwapMapPosition,
    mobileControlsPosition,
    setMobileControlsPosition,
    mobileJoystickSide,
    setMobileJoystickSide,
  } = useGame();

  const [adminName, setAdminName] = useState('');
  const [adminCode, setAdminCode] = useState('');
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const [ssoSuccessNotice, setSsoSuccessNotice] = useState<string | null>(null);
  const [proUpgradeMessage, setProUpgradeMessage] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isUpgradingPro, setIsUpgradingPro] = useState(false);

  // Sync Phone + Email Security Code (OTP) states for changing Admin Code
  const [syncEmail, setSyncEmail] = useState('danyfarkas@gmail.com');
  const [syncPhone, setSyncPhone] = useState('');
  const [securityOtpInput, setSecurityOtpInput] = useState('');
  const [newAdminCodeInput, setNewAdminCodeInput] = useState('');
  const [otpPreviewBanner, setOtpPreviewBanner] = useState<string | null>(null);
  const [changeCodeStatus, setChangeCodeStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isSavingNewCode, setIsSavingNewCode] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setAdminAuthError(null);
    setChangeCodeStatus(null);
    setProUpgradeMessage(null);
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((data) => {
        if (data.adminEmail) setSyncEmail(data.adminEmail);
        if (typeof data.adminPhone === 'string') setSyncPhone(data.adminPhone);
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAdminAuthError(null);
    setSsoSuccessNotice(null);
    setIsLoggingIn(true);
    const res = await loginAsAdmin(adminName, adminCode);
    setIsLoggingIn(false);
    if (res.ok) {
      if (res.adminEmail) setSyncEmail(res.adminEmail);
      if (typeof res.adminPhone === 'string') setSyncPhone(res.adminPhone);
      setAdminName('');
      setAdminCode('');
      if (!res.isAdmin) {
        setSsoSuccessNotice(
          res.ssoMessage ||
            'Cont sincronizat! Cu exact același email și aceeași parolă poți intra acum și pe BABEL.TRAVEL!'
        );
      }
    } else {
      setAdminAuthError(
        res.error ||
          'Numele de utilizator sau parola sunt incorecte. Folosește datele contului tău de pe BABEL.TRAVEL.'
      );
    }
  };

  const handleUpgradeProClick = async () => {
    setIsUpgradingPro(true);
    setProUpgradeMessage(null);
    const res = await upgradeToProSubscription();
    setIsUpgradingPro(false);
    if (res.ok) {
      setProUpgradeMessage(
        res.message ||
          'Abonamentul PRO (£5/lună · Google Play) este activ! Toate cele 8 categorii, toate zonele și 3 Pinuri sunt deschise!'
      );
    }
  };

  const handleSendSecurityCode = async () => {
    setChangeCodeStatus(null);
    setOtpPreviewBanner(null);
    setIsSendingOtp(true);
    try {
      const res = await fetch('/api/admin/send-security-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: syncEmail.trim(),
          phone: syncPhone.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        if (data.securityCode) {
          setSecurityOtpInput(String(data.securityCode));
          setOtpPreviewBanner(
            `📩 Cod de securitate sincronizat pe ${data.email}${
              data.phone ? ` & Tel: ${data.phone}` : ''
            }: ${data.securityCode}`
          );
        }
        setChangeCodeStatus({
          type: 'success',
          text:
            data.message ||
            'Codul de securitate din 6 cifre a fost trimis și sincronizat!',
        });
      } else {
        setChangeCodeStatus({
          type: 'error',
          text: data.error || 'Nu s-a putut trimite codul de securitate.',
        });
      }
    } catch {
      setChangeCodeStatus({
        type: 'error',
        text: 'Eroare de conexiune la trimiterea codului de securitate.',
      });
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleConfirmChangeAdminCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangeCodeStatus(null);
    setIsSavingNewCode(true);
    try {
      const res = await fetch('/api/admin/change-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          securityCode: securityOtpInput.trim(),
          newAdminCode: newAdminCodeInput.trim(),
          email: syncEmail.trim(),
          phone: syncPhone.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setNewAdminCodeInput('');
        setSecurityOtpInput('');
        setOtpPreviewBanner(null);
        setChangeCodeStatus({
          type: 'success',
          text:
            data.message ||
            'Codul de Administrator a fost schimbat și sincronizat cu succes!',
        });
      } else {
        setChangeCodeStatus({
          type: 'error',
          text: data.error || 'Codul de securitate este invalid sau a expirat.',
        });
      }
    } catch {
      setChangeCodeStatus({
        type: 'error',
        text: 'Eroare la schimbarea codului de administrator.',
      });
    } finally {
      setIsSavingNewCode(false);
    }
  };

  const [isDownloadingZip, setIsDownloadingZip] = useState(false);
  const [zipDownloadStatus, setZipDownloadStatus] = useState<string | null>(null);

  const handleDownloadCleanZip = async () => {
    setIsDownloadingZip(true);
    setZipDownloadStatus(null);
    try {
      const res = await fetch('/api/admin/export-source-zip');
      const data = await res.json();
      if (!res.ok || !data.ok || !data.base64) {
        setZipDownloadStatus(data.error || 'Eroare la preluarea arhivei ZIP de pe server.');
        return;
      }
      const binaryStr = window.atob(data.base64);
      const len = binaryStr.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
        setZipDownloadStatus('Eroare: fișierul primit nu este o arhivă ZIP validă.');
        return;
      }
      const blob = new Blob([bytes], { type: 'application/zip' });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = data.filename || 'babelseeker-source-clean.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      setZipDownloadStatus(
        `✅ Arhiva ZIP reală (${Math.round(bytes.length / 1024)} KB, verificată PK) a fost descărcată!`
      );
    } catch {
      setZipDownloadStatus('Eroare la descărcarea arhivei ZIP.');
    } finally {
      setIsDownloadingZip(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1100] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-xl w-full p-5 sm:p-7 text-white relative shadow-2xl max-h-[92dvh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {!isAdmin ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 pr-8">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold font-display">
                  Continuă cu Contul Babel · Creează Cont Babel
                </h2>
                <p className="text-xs text-slate-400">
                  Același Cont Babel în BabelSeeker și Babel.Travel, cu metoda ta de autentificare
                </p>
              </div>
            </div>

            {(ssoSuccessNotice || babelUser?.ssoMessage) && (
              <div className="p-3.5 rounded-2xl bg-emerald-950/90 border border-emerald-400/70 text-emerald-200 text-xs font-semibold space-y-1.5 shadow-lg">
                <div className="font-extrabold text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Cont Babel Verificat (BabelSeeker ↔ Babel.Travel)</span>
                </div>
                <div>{ssoSuccessNotice || babelUser?.ssoMessage}</div>
                {babelUser && (
                  <div className="text-[11px] text-amber-300 font-mono">
                    Progres verificat: {totalPoints.toLocaleString()} XP/pct · Statut:{' '}
                    {isProSubscriber ? 'Premium Activ' : 'Membru Cont Babel (+2 Categorii Bonus)'}
                  </div>
                )}
              </div>
            )}

            {isBabelMember && babelUser && (
              <div className="p-3.5 rounded-2xl bg-blue-950/60 border border-blue-500/50 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold text-blue-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Cont Babel: {babelUser.email}{' '}
                      {isProSubscriber ? '(👑 Premium)' : '(🎁 Membru +2 Categorii)'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">
                    {isProSubscriber
                      ? 'Abonament Premium activ: toate categoriile publicate sunt deschise.'
                      : 'Membru Cont Babel verificat: oferta de bază + exact 2 categorii suplimentare deschise fără abonament.'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={logoutAdmin}
                  className="px-3 py-1.5 rounded-xl bg-red-600/25 hover:bg-red-600/35 border border-red-500/40 text-red-200 text-xs font-bold shrink-0 cursor-pointer"
                >
                  Deconectare locală
                </button>
              </div>
            )}

            {/* 3-Tier Commercial Model (Sec. 2) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="font-extrabold text-slate-300">A. VIZITATOR</div>
                <div className="text-[11px] font-mono text-emerald-400">Demonstrație Gratuită</div>
                <div className="text-[11px] text-slate-400">
                  • 2 Categorii de bază (`historical`, `abandoned_mystery`)
                  <br />• 1 Zonă (`landmarks`) · 1 Pin (#1)
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-blue-950/40 border border-blue-500/40 space-y-1">
                <div className="font-extrabold text-blue-300">B. MEMBRU BABEL</div>
                <div className="text-[11px] font-mono text-blue-200">Cont Babel (Fără Abonament)</div>
                <div className="text-[11px] text-slate-300">
                  • Oferta de bază + <strong>exact 2 categorii bonus</strong>
                  <br />• Progres și locuri descoperite vizibile în Babel.Travel
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-amber-950/40 border border-amber-500/50 space-y-1">
                <div className="font-extrabold text-amber-300">C. PREMIUM</div>
                <div className="text-[11px] font-mono text-amber-200">
                  Propunere UK: £4,99/lună
                </div>
                <div className="text-[11px] text-slate-200">
                  • Toate categoriile publicate
                  <br />• Google Play Billing (preț local din magazin, reînnoire automată)
                  <br />• La expirare revine la Membru
                </div>
              </div>
            </div>

            {/* Google Play Billing Disclosure (Sec. 9) */}
            <div className="p-3.5 rounded-2xl bg-slate-950 border border-amber-500/40 text-[11px] text-slate-300 space-y-1">
              <div className="font-extrabold text-amber-300">
                📱 Abonament Premium în aplicația Android (Google Play Billing)
              </div>
              <div>
                • Propunere preț UK: <strong>£4,99/lună</strong> (cu reînnoire automată; prețul afișat în aplicație provine din Google Play în moneda locală).
              </div>
              <div>
                • Accesul Premium se activează numai după verificarea și confirmarea (acknowledgment) achiziției pe server asociată Contului Babel autentificat (tranzacțiile <code>PENDING</code> nu deblochează accesul). Nu se utilizează checkout web improvizat în aplicația Android.
              </div>
            </div>

            {/* Privacy Notice Before Connecting (Sec. 11) */}
            <div className="p-3 rounded-xl bg-slate-950/90 border border-slate-800 text-[11px] text-slate-400 leading-relaxed">
              🔒 <strong>Confidențialitate Cont Babel:</strong> Prin conectare, progresul verificat, scorurile/XP, rundele finalizate și locurile dezvăluite sunt asociate Contului Babel pentru afișare în secțiunea BabelSeeker din Babel.Travel (privat implicit; nu autorizează marketing opțional, iar scorul nu creează automat reduceri comerciale).
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-3 pt-1 border-t border-slate-800">
              <div className="text-xs font-bold text-blue-300">
                🔑 Continuă cu Contul Babel sau Creează Cont Babel (+2 Categorii Suplimentare):
              </div>
              <div>
                <label
                  htmlFor="adminName"
                  className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1"
                >
                  Identificator / Email Cont Babel
                </label>
                <input
                  id="adminName"
                  type="text"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  placeholder="Emailul asociat Contului Babel"
                  autoComplete="username"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="adminCode"
                  className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1"
                >
                  Parolă Cont Babel
                </label>
                <input
                  id="adminCode"
                  type="password"
                  value={adminCode}
                  onChange={(e) => setAdminCode(e.target.value)}
                  placeholder="Parola Contului Babel"
                  autoComplete="current-password"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                />
              </div>

              {adminAuthError && (
                <p className="text-xs text-red-300 bg-red-950/60 border border-red-800/60 rounded-xl p-3">
                  {adminAuthError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-extrabold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {isLoggingIn ? 'Se verifică...' : 'Continuă cu Contul Babel'}
                  </span>
                </button>

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full min-h-[44px] bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-extrabold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {isLoggingIn ? 'Se înregistrează...' : 'Creează Cont Babel'}
                  </span>
                </button>
              </div>
            </form>

            <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-400">
              <span>Același Cont Babel, cu metoda ta de autentificare:</span>
              <a
                href="https://babel.travel"
                target="_blank"
                rel="noopener noreferrer"
                className="text-amber-400 hover:underline font-extrabold flex items-center gap-1"
              >
                <span>www.babel.travel</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2 pr-8 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold font-display flex items-center gap-2 text-emerald-400">
                  <Shield className="w-5 h-5 shrink-0" />
                  <span>Panou Administrator (Fără Limite)</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Toate cele 8 categorii, toate zonele, 3 Pinuri (#1, #2, #3), poziția hărților și cheia API sunt deblocate!
                </p>
              </div>
              <button
                type="button"
                onClick={logoutAdmin}
                className="px-3 py-1.5 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 text-xs font-bold shrink-0 cursor-pointer"
              >
                Ieși din Admin (Treci pe Demo)
              </button>
            </div>

            {/* EXPORT ARHIVĂ COD SURSĂ PENTRU CONECTAREA CU BABEL.TRAVEL */}
            <div className="p-3.5 rounded-2xl bg-emerald-950/50 border border-emerald-500/40 space-y-2">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs sm:text-sm font-extrabold text-emerald-300">
                    📦 Arhiva Cod Sursă BabelSeeker (Verificată Binar .ZIP)
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Descarcă arhiva reală în memorie (fără pagina „Cookie check”), conținând <strong>package.json</strong>, <strong>server.ts</strong> și <strong>src/</strong>, fără secrete sau date personale.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadCleanZip}
                  disabled={isDownloadingZip}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold shrink-0 shadow-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <span>
                    {isDownloadingZip ? '⏳ Se generează ZIP...' : '⬇️ Descarcă ZIP Real'}
                  </span>
                </button>
              </div>
              {zipDownloadStatus && (
                <div className="text-[11px] font-bold text-emerald-300 bg-slate-950/70 px-3 py-1.5 rounded-xl border border-emerald-500/30">
                  {zipDownloadStatus}
                </div>
              )}
            </div>

            {/* SECTION 1: Poziția Hărților & Poziție Butoane/Joystick */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-blue-500/30 space-y-3">
              <div className="text-xs sm:text-sm font-extrabold text-amber-400 flex items-center gap-1.5">
                <span>🗺️</span>
                <span>1. Schimbă Poziția Hărților, Butoanelor &amp; Joystick-ului</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSwapMapPosition(false)}
                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-extrabold cursor-pointer ${
                    !swapMapPosition
                      ? 'bg-emerald-600 border-amber-300 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-300'
                  }`}
                >
                  ⬆️ Harta Sus / Street View Jos
                </button>
                <button
                  type="button"
                  onClick={() => setSwapMapPosition(true)}
                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-extrabold cursor-pointer ${
                    swapMapPosition
                      ? 'bg-emerald-600 border-amber-300 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-300'
                  }`}
                >
                  🔄 Inversează Poziția Hărților
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMobileControlsPosition('bottom')}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    mobileControlsPosition === 'bottom'
                      ? 'bg-blue-600 border-amber-300 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-300'
                  }`}
                >
                  ⬇️ Butoane Jos (Sub Satelit)
                </button>
                <button
                  type="button"
                  onClick={() => setMobileControlsPosition('middle')}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    mobileControlsPosition === 'middle'
                      ? 'bg-blue-600 border-amber-300 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-300'
                  }`}
                >
                  ↕️ Butoane La Mijloc
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMobileJoystickSide('left')}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    mobileJoystickSide === 'left'
                      ? 'bg-indigo-600 border-amber-300 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-300'
                  }`}
                >
                  👈 Joystick în Stânga
                </button>
                <button
                  type="button"
                  onClick={() => setMobileJoystickSide('right')}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    mobileJoystickSide === 'right'
                      ? 'bg-indigo-600 border-amber-300 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-300'
                  }`}
                >
                  👉 Joystick în Dreapta
                </button>
              </div>
            </div>

            {/* SECTION 2: Schimbă Codul de Admin cu Sincronizare Număr Telefon & Cod de Securitate pe Email */}
            <form
              onSubmit={handleConfirmChangeAdminCode}
              className="p-4 rounded-2xl bg-slate-950 border border-amber-500/40 space-y-3"
            >
              <div className="text-xs sm:text-sm font-extrabold text-amber-400 flex items-center gap-1.5">
                <span>🔐</span>
                <span>
                  2. Schimbă Codul Admin (Sincronizare Telefon &amp; Cod Securitate pe Email)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Email Administrator (pt. Cod Securitate)
                  </label>
                  <input
                    type="email"
                    value={syncEmail}
                    onChange={(e) => setSyncEmail(e.target.value)}
                    placeholder="danyfarkas@gmail.com"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Număr Telefon Sincronizat
                  </label>
                  <input
                    type="tel"
                    value={syncPhone}
                    onChange={(e) => setSyncPhone(e.target.value)}
                    placeholder="+40 7xx xxx xxx"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={isSendingOtp}
                onClick={handleSendSecurityCode}
                className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow"
              >
                <span>📩</span>
                <span>
                  {isSendingOtp
                    ? 'Se generează codul de securitate...'
                    : 'Trimite Cod de Securitate pe Email & Sincronizează Numărul'}
                </span>
              </button>

              {otpPreviewBanner && (
                <div className="p-2.5 rounded-xl bg-emerald-950/80 border border-emerald-400/60 text-emerald-200 text-xs font-mono font-bold">
                  {otpPreviewBanner}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Cod de Securitate (6 cifre primit)
                  </label>
                  <input
                    type="text"
                    value={securityOtpInput}
                    onChange={(e) => setSecurityOtpInput(e.target.value)}
                    placeholder="123456"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-amber-300 font-mono font-bold text-xs outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Noul Cod de Administrator
                  </label>
                  <input
                    type="text"
                    value={newAdminCodeInput}
                    onChange={(e) => setNewAdminCodeInput(e.target.value)}
                    placeholder="Ex: 0000 sau cod nou"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono font-bold text-xs outline-none focus:ring-2 focus:ring-emerald-400"
                  />
                </div>
              </div>

              {changeCodeStatus && (
                <div
                  className={`p-2.5 rounded-xl text-xs font-semibold ${
                    changeCodeStatus.type === 'success'
                      ? 'bg-emerald-950/70 border border-emerald-500/50 text-emerald-300'
                      : 'bg-red-950/70 border border-red-500/50 text-red-300'
                  }`}
                >
                  {changeCodeStatus.text}
                </div>
              )}

              <button
                type="submit"
                disabled={isSavingNewCode}
                className="w-full min-h-[40px] bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold rounded-xl transition-colors cursor-pointer"
              >
                {isSavingNewCode
                  ? 'Se salvează noul cod...'
                  : 'Confirmă Codul de Securitate & Salvează Noul Cod Admin'}
              </button>
            </form>

            {/* SECTION 3: Cheia API Google Maps & Modul Gratuit */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-emerald-500/40 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-xs sm:text-sm text-emerald-400 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>3. Modul Hartă Gratuită vs. Cheie API Google Maps</span>
                </span>
                {mapMode === 'free' && (
                  <span className="text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-md">
                    Gratuit Activ
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={onSelectFreeMode}
                className="w-full min-h-[40px] bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold rounded-xl transition-colors cursor-pointer"
              >
                Activează Harta Gratuită (Fără Cheie API)
              </button>

              <form onSubmit={onSaveGoogleKey} className="space-y-2.5 pt-2 border-t border-slate-800">
                <label htmlFor="apiKey" className="block text-xs font-semibold text-slate-200">
                  Google Maps — dezactivat în previzualizare izolată:
                </label>
                <input
                  type="password"
                  id="apiKey"
                  name="apiKey"
                  value=""
                  placeholder="Harta OpenStreetMap este disponibilă"
                  disabled
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-400 placeholder-slate-500 font-mono text-xs opacity-70"
                />
                {keyInputError && (
                  <p className="text-xs text-amber-300 bg-amber-950/60 border border-amber-700/60 rounded-xl p-2.5 leading-relaxed">
                    {keyInputError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled
                  className="w-full min-h-[40px] bg-slate-700 text-slate-400 text-xs font-extrabold rounded-xl cursor-not-allowed"
                >
                  Salvează și Activează Google Maps + Street View
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ResponsiveWorkspace({
  mapMode,
  onOpenKeyModal,
  onFallbackToFreeMode,
}: {
  mapMode: 'free' | 'google';
  onOpenKeyModal: () => void;
  onFallbackToFreeMode: (reason?: string) => void;
}) {
  const {
    gameState,
    playerId,
    isBabelModalOpen,
    isTravelListModalOpen,
    isPostRoundProfessorOpen,
    zapiSpotlight,
    mobileTab,
    setMobileTab,
    mobileControlsPosition,
    mobileJoystickSide,
    maxGuessesPerRound,
    swapMapPosition,
    selectedLocation,
    placePinAtMapCenter,
    confirmSelectedLocation,
    lastGuessResult,
    isDarkMode,
    t,
    geminiMessages,
    speakHint,
    totalPoints,
    openMenuTab,
    hiderCityCountry,
    roundHistory,
    setIsTravelListModalOpen,
    masteryState,
    roundTimeRemaining,
    roundDurationSeconds,
    setIsPostRoundProfessorOpen,
    setPostRoundStep,
  } = useGame();
  const [hasOpenedBabelModal, setHasOpenedBabelModal] = useState(false);
  const [hasOpenedItineraryModal, setHasOpenedItineraryModal] = useState(false);
  const [hasOpenedPostRoundModal, setHasOpenedPostRoundModal] = useState(false);
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);

  useEffect(() => {
    setMobileTab('map');
  }, [setMobileTab]);

  useEffect(() => {
    const openMenu = () => setIsGameMenuOpen(true);
    window.addEventListener('babel-open-game-menu', openMenu);
    return () => window.removeEventListener('babel-open-game-menu', openMenu);
  }, []);

  useEffect(() => {
    if (isBabelModalOpen) setHasOpenedBabelModal(true);
  }, [isBabelModalOpen]);

  useEffect(() => {
    if (isTravelListModalOpen) setHasOpenedItineraryModal(true);
  }, [isTravelListModalOpen]);

  useEffect(() => {
    if (isPostRoundProfessorOpen) setHasOpenedPostRoundModal(true);
  }, [isPostRoundProfessorOpen]);
  const activeLevelSpec = getMasteryLevelSpec(masteryState.currentLevel);

  const currentPlayer = gameState?.players[playerId || ''];
  const guesses = currentPlayer?.guesses || [];
  const guessesMade = guesses.length;
  const winningPin = getWinningPinSummary(guesses);

  const confirmBtnColorClass =
    guessesMade === 0
      ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
      : guessesMade === 1
      ? 'bg-blue-600 hover:bg-blue-500 text-white cursor-pointer'
      : 'bg-red-600 hover:bg-red-500 text-white cursor-pointer';

  const isGameRoundActive =
    gameState?.status === 'hiding' ||
    gameState?.status === 'seeking' ||
    gameState?.status === 'finished';

  // On mobile, when the game is in 'seeking' or 'finished' and the user isn't explicitly in the menu drawer,
  // show the 50/50 Split-Screen
  // Keep the map as the default play surface. The existing photo/control
  // workspace remains available from the compact header when requested.
  const showMobileSplitGame = isGameRoundActive && mobileTab === 'controls';

  const latestZapiHint = [...geminiMessages]
    .reverse()
    .find((m) => m.sender !== 'player');

  const triggerMapZoom = (deltaZoom: number) => {
    window.dispatchEvent(
      new CustomEvent('babel-map-joystick-zoom', {
        detail: { deltaZoom },
      })
    );
  };

  return (
    <div
      className={`flex flex-col ${
        swapMapPosition ? 'md:flex-row-reverse' : 'md:flex-row'
      } flex-1 min-h-0 w-screen overflow-hidden transition-colors duration-200 ${
        isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* 5 -> 1 Countdown Overlay with ZAPI Voice & Text (at Start, Confirmations 1 & 2, and Final 3rd Confirmation Reveal) */}
      {zapiSpotlight?.active && (
        <Suspense fallback={null}>
          <ZapiCountdownOverlay />
        </Suspense>
      )}

      {/* Separate Settings & BABEL.TRAVEL Account/Logout Menu */}
      {hasOpenedBabelModal && (
        <Suspense fallback={null}>
          <BabelTravelModal onOpenAdminModal={onOpenKeyModal} />
        </Suspense>
      )}

      {/* 10-Round Discovered Destinations List, Custom Circuit Builder & BABEL.TRAVEL Search Modal */}
      {hasOpenedItineraryModal && (
        <Suspense fallback={null}>
          <BabelTravelItineraryModal />
        </Suspense>
      )}

      {/* Post-Round Superprofesoara ZAPI Window (Step 1 Explanation + Photos + Official Sources, Step 2 Three Questions + 3 Presets, Step 3 3D English Badges & Mastery Level) */}
      {hasOpenedPostRoundModal && (
        <Suspense fallback={null}>
          <ZapiPostRoundModal />
        </Suspense>
      )}

      {/* Compact Mobile Top Header (Only on < 768px phones) */}
      <header
        className={`md:hidden h-12 px-3 border-b flex items-center justify-between gap-2 shrink-0 z-30 transition-colors ${
          isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
          <MapPin className="w-4 h-4 text-blue-500 shrink-0" />
          <span
            className={`font-display font-extrabold text-xs sm:text-sm tracking-tight ${
              isDarkMode ? 'text-white' : 'text-slate-900'
            }`}
          >
            BABEL SEEKER
          </span>
          <span className="ml-1 text-[11px] font-mono font-extrabold text-amber-400">
            · 🏆 {totalPoints.toLocaleString()} {t.pointsUnit}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isGameRoundActive && (
            <button
              type="button"
              onClick={() =>
                setMobileTab(mobileTab === 'controls' ? 'map' : 'controls')
              }
              className={`min-h-[32px] px-2.5 py-1 text-xs font-semibold border rounded-xl flex items-center gap-1 ${
                mobileTab === 'controls'
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : isDarkMode
                  ? 'bg-slate-800 border-slate-700 text-slate-300'
                  : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}
              title={t.menuTab}
              data-testid="map-workspace-toggle"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Single Clean Button for Menu (Settings, Rooms/Teams, Social Share, Account) */}
          <button
            type="button"
            onClick={() => {
              if (isGameRoundActive) setIsGameMenuOpen(true);
              else openMenuTab('settings');
            }}
            className={`min-h-[32px] px-3 py-1 text-xs font-bold border rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              isDarkMode
                ? 'bg-slate-800 border-slate-700 text-slate-200 hover:text-white'
                : 'bg-slate-100 border-slate-200 text-slate-700 hover:text-slate-900'
            }`}
            title="Meniu Setări, Echipe & Distribuire"
          >
            <Settings className="w-3.5 h-3.5 text-blue-500" />
            <span>Meniu</span>
          </button>
        </div>
      </header>

      {/* Desktop/Tablet Sidebar (Always visible on >= 768px) */}
      <aside
        className={`hidden md:flex flex-col md:w-[340px] lg:w-[390px] xl:w-[420px] h-full flex-shrink-0 z-20 border-r overflow-hidden transition-colors ${
          isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'
        } ${isGameRoundActive ? 'md:hidden' : ''}`}
      >
        <Suspense fallback={null}>
          <GameSidebar onResetKey={onOpenKeyModal} mapMode={mapMode} />
        </Suspense>
      </aside>

      {/* Main Content Stage (Supports swapMapPosition for Administrator!) */}
      <main
        className={`flex-1 flex ${
          swapMapPosition ? 'flex-col-reverse' : 'flex-col'
        } h-full w-full relative min-h-0 min-w-0 transition-colors ${
          isDarkMode ? 'bg-slate-950' : 'bg-slate-100'
        }`}
      >
        {/* TOP HALF ON MOBILE (50% height) / FULL HEIGHT ON DESKTOP (100% height): GOOGLE MAP / FREE MAP */}
        <div
          className={`w-full relative transition-all ${
            showMobileSplitGame ? 'h-1/2 md:h-full' : 'h-full'
          } md:p-3 xl:p-4`}
        >
          <div
            className={`w-full h-full md:rounded-2xl overflow-hidden border-0 md:border relative transition-colors ${
              isDarkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200/80 bg-white'
            }`}
          >
            <Suspense fallback={null}>
              {mapMode === 'google' ? (
                <GameMap onResetKey={onOpenKeyModal} onFallbackToFreeMode={onFallbackToFreeMode} />
              ) : (
                <FreeGameMap />
              )}
            </Suspense>
          </div>
        </div>

        {/* BOTTOM HALF ON MOBILE (50% height) */}
        {showMobileSplitGame && (
          <div
            className={`md:hidden h-1/2 w-full flex ${
              mobileControlsPosition === 'middle' ? 'flex-col-reverse' : 'flex-col'
            } border-t overflow-hidden ${
              isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            {/* STREET VIEW (Left 50%) + VEDERE DIN SATELIT (Right 50%) Side-by-Side */}
            <div className="flex-1 min-h-0 w-full relative overflow-hidden bg-slate-950">
              {gameState?.hiderLocation &&
                (mapMode === 'google' ? (
                  <Suspense fallback={null}>
                    <StreetView location={gameState.hiderLocation} />
                  </Suspense>
                ) : (
                  <Suspense fallback={null}>
                    <FreeLocationClue location={gameState.hiderLocation} />
                  </Suspense>
                ))}
            </div>

            {/* MOBILE CONTROLS & JOYSTICK BAR */}
            <div
              className={`shrink-0 w-full px-2.5 flex items-center justify-between gap-2 ${
                mobileJoystickSide === 'left' ? 'flex-row-reverse' : 'flex-row'
              } ${
                mobileControlsPosition === 'bottom'
                  ? 'pt-1.5 pb-[max(14px,env(safe-area-inset-bottom))] mb-0.5 border-t'
                  : 'py-1.5 border-b'
              } ${
                isDarkMode
                  ? 'bg-slate-900 border-slate-800 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            >
              {/* Buttons & Pin Indicators Column */}
              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                {/* Row 1 (Poza 4 fix: Removed the ↕Mijloc/⬇Jos and 👈/👉 toggle buttons during gameplay, leaving ONLY − and + zoom buttons on the right!) */}
                <div className="flex items-center justify-between gap-1">
                  {/* Left Group: #1 #2 #3 + ZAPI right beside them */}
                  <div className="flex items-center gap-1 font-mono text-[10px] sm:text-[11px] font-black min-w-0">
                    {/* PIN #1 (Green) */}
                    <span
                      className={`px-1.5 py-0.5 rounded-md border-2 transition-all shrink-0 ${
                        guessesMade >= 1
                          ? 'bg-emerald-500 border-emerald-200 text-white shadow-[0_0_12px_rgba(16,185,129,0.9)]'
                          : guessesMade === 0 && gameState?.status === 'seeking'
                          ? 'bg-emerald-500 border-yellow-300 text-white shadow-[0_0_16px_rgba(16,185,129,1),0_0_26px_rgba(253,224,71,0.85)] ring-1 ring-yellow-300/80 animate-pulse'
                          : 'bg-slate-950/60 border-emerald-500/25 text-emerald-500/45'
                      }`}
                    >
                      #1{guessesMade >= 1 ? '✓' : guessesMade === 0 && gameState?.status === 'seeking' ? '✨' : ''}
                    </span>

                    {/* PIN #2 (Blue — Locked in Free Demo mode when maxGuessesPerRound === 1) */}
                    <span
                      className={`px-1.5 py-0.5 rounded-md border-2 transition-all shrink-0 ${
                        maxGuessesPerRound < 2
                          ? 'bg-slate-950/40 border-slate-800 text-slate-500 opacity-50'
                          : guessesMade >= 2
                          ? 'bg-blue-600 border-blue-200 text-white shadow-[0_0_12px_rgba(59,130,246,0.9)]'
                          : guessesMade === 1 && gameState?.status === 'seeking'
                          ? 'bg-blue-600 border-yellow-300 text-white shadow-[0_0_16px_rgba(59,130,246,1),0_0_26px_rgba(253,224,71,0.85)] ring-1 ring-yellow-300/80 animate-pulse'
                          : 'bg-slate-950/60 border-blue-500/25 text-blue-500/45'
                      }`}
                    >
                      #2{maxGuessesPerRound < 2 ? '🔒' : guessesMade >= 2 ? '✓' : guessesMade === 1 && gameState?.status === 'seeking' ? '✨' : ''}
                    </span>

                    {/* PIN #3 (Red — Locked in Free Demo mode when maxGuessesPerRound === 1) */}
                    <span
                      className={`px-1.5 py-0.5 rounded-md border-2 transition-all shrink-0 ${
                        maxGuessesPerRound < 3
                          ? 'bg-slate-950/40 border-slate-800 text-slate-500 opacity-50'
                          : guessesMade >= 3
                          ? 'bg-red-600 border-red-200 text-white shadow-[0_0_12px_rgba(239,68,68,0.9)]'
                          : guessesMade === 2 && gameState?.status === 'seeking'
                          ? 'bg-red-600 border-yellow-300 text-white shadow-[0_0_16px_rgba(239,68,68,1),0_0_26px_rgba(253,224,71,0.85)] ring-1 ring-yellow-300/80 animate-pulse'
                          : 'bg-slate-950/60 border-red-500/25 text-red-500/45'
                      }`}
                    >
                      #3{maxGuessesPerRound < 3 ? '🔒' : guessesMade >= 3 ? '✓' : guessesMade === 2 && gameState?.status === 'seeking' ? '✨' : ''}
                    </span>

                    {/* Progressive Countdown Timer Badge next to #1 #2 #3 */}
                    {gameState?.status === 'seeking' && (
                      <span
                        className={`ml-0.5 px-1.5 py-0.5 rounded-md border font-mono text-[10px] font-black tabular-nums flex items-center gap-0.5 shrink-0 ${
                          roundTimeRemaining <= 10
                            ? 'bg-red-600 border-amber-300 text-white animate-pulse'
                            : 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                        }`}
                        title={`${activeLevelSpec.englishBadgeTitle} (${roundDurationSeconds}s/pin)`}
                      >
                        ⏱️{roundTimeRemaining}s
                      </span>
                    )}

                    {/* ZAPI Audio Button right next to #1 #2 #3 */}
                    {latestZapiHint && (
                      <button
                        type="button"
                        onClick={() => speakHint(latestZapiHint.text)}
                        className={`ml-0.5 px-1.5 py-0.5 rounded-md border text-[10px] font-extrabold flex items-center gap-0.5 shrink-0 cursor-pointer ${
                          isDarkMode
                            ? 'bg-slate-800 border-slate-700 text-blue-400 hover:bg-slate-700'
                            : 'bg-white border-slate-200 text-blue-600 hover:bg-blue-50'
                        }`}
                        title={t.listenHint}
                      >
                        <Volume2 className="w-3 h-3 shrink-0" />
                        <span>ZAPI</span>
                      </button>
                    )}
                  </div>

                  {/* Right Group: ONLY Zoom − and + buttons for the Top Map (Poza 4 buttons removed!) */}
                  <div className="flex items-center gap-1 shrink-0">
                    {/* Zoom Out (−) on Top Map */}
                    <button
                      type="button"
                      onClick={() => triggerMapZoom(-1)}
                      className={`w-6 h-6 rounded-md border font-mono font-black text-sm leading-none flex items-center justify-center cursor-pointer active:scale-95 ${
                        isDarkMode
                          ? 'bg-slate-800 border-slate-600 text-amber-300 hover:bg-slate-700'
                          : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                      }`}
                      title="Zoom Out Hartă (−)"
                    >
                      −
                    </button>

                    {/* Zoom In (+) on Top Map */}
                    <button
                      type="button"
                      onClick={() => triggerMapZoom(1)}
                      className={`w-6 h-6 rounded-md border font-mono font-black text-sm leading-none flex items-center justify-center cursor-pointer active:scale-95 ${
                        isDarkMode
                          ? 'bg-slate-800 border-slate-600 text-emerald-300 hover:bg-slate-700'
                          : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                      }`}
                      title="Zoom In Hartă (+)"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Row 2: Action Buttons (Pune Pin pe Hartă & Confirmă Pinul) */}
                {gameState?.status === 'seeking' ? (
                  <div className="grid grid-cols-2 gap-1.5">
                    {/* Button 1: PUNE PINUL */}
                    <button
                      type="button"
                      onClick={placePinAtMapCenter}
                      className={`min-h-[40px] py-1.5 px-2 rounded-xl font-extrabold text-[11px] sm:text-xs border transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 shadow-sm cursor-pointer ${
                        selectedLocation
                          ? isDarkMode
                            ? 'bg-slate-800 border-blue-500/50 text-blue-300 hover:bg-slate-700'
                            : 'bg-white border-blue-400 text-blue-700 hover:bg-blue-50'
                          : 'bg-amber-500 hover:bg-amber-400 border-amber-300 text-slate-950 shadow-md'
                      }`}
                    >
                      <Crosshair className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{t.placePinCenterBtn}</span>
                    </button>

                    {/* Button 2: CONFIRMĂ PINUL (#1 in Demo, #1/#2/#3 in Admin) */}
                    <button
                      type="button"
                      disabled={!selectedLocation}
                      onClick={confirmSelectedLocation}
                      className={`min-h-[40px] py-1.5 px-2 rounded-xl font-extrabold text-[11px] sm:text-xs transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 shadow-lg ${
                        selectedLocation
                          ? confirmBtnColorClass
                          : isDarkMode
                          ? 'bg-slate-800/60 text-slate-500 border border-slate-800 cursor-not-allowed'
                          : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Navigation className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {t.confirmPinBtn} #{Math.min(maxGuessesPerRound, guessesMade + 1)}
                      </span>
                    </button>
                  </div>
                ) : gameState?.status === 'finished' ? (
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPostRoundStep('explanation');
                        setIsPostRoundProfessorOpen(true);
                      }}
                      className="min-h-[40px] py-1 px-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-black text-[10px] flex items-center justify-center gap-1 shadow cursor-pointer"
                      title="Explicație, Poze, Linkuri & 3 Întrebări ZAPI"
                    >
                      <span>🎓</span>
                      <span className="truncate">ZAPI 3 Q&amp;A</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPostRoundStep('badges');
                        setIsPostRoundProfessorOpen(true);
                      }}
                      className="min-h-[40px] py-1 px-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-[10px] flex items-center justify-center gap-1 shadow cursor-pointer"
                      title="Insigne 3D & Nivel"
                    >
                      <span>🏅</span>
                      <span className="truncate">Insigne 3D</span>
                    </button>

                  </div>
                ) : null}
              </div>

              {/* Interactive Joystick to navigate the top map */}
              <MobileMapJoystick isDarkMode={isDarkMode} />
            </div>
          </div>
        )}

        {/* Mobile Pre-Game / Menu Drawer Overlay (< 768px when waiting/hiding or when user taps menu button) */}
        {!isGameRoundActive && (
          <div
            className={`md:hidden absolute inset-0 z-20 overflow-hidden flex flex-col ${
              isDarkMode ? 'bg-slate-950' : 'bg-white'
            }`}
          >
            <Suspense fallback={null}>
              <GameSidebar onResetKey={onOpenKeyModal} mapMode={mapMode} />
            </Suspense>
          </div>
        )}
      </main>
      {isGameRoundActive && isGameMenuOpen && (
        <div className="fixed inset-0 z-[900] bg-slate-950/75 backdrop-blur-sm">
          <div className="absolute inset-0 md:inset-y-4 md:left-1/2 md:w-[min(94vw,70rem)] md:-translate-x-1/2 overflow-hidden rounded-none md:rounded-3xl border border-slate-700 shadow-2xl">
            <button
              type="button"
              onClick={() => setIsGameMenuOpen(false)}
              className="absolute right-3 top-3 z-[910] flex h-11 w-11 items-center justify-center rounded-xl border border-slate-600 bg-slate-950/90 text-white shadow-lg"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            <Suspense fallback={null}>
              <GameSidebar onResetKey={onOpenKeyModal} mapMode={mapMode} />
            </Suspense>
            <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-[905] border-t border-amber-300/20 bg-slate-950/95 px-4 py-2 text-center text-[10px] leading-snug text-amber-100">
              <GameAiNotice />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function GameAiNotice() {
  const { currentLanguage } = useGame();
  return <>{aiMessage(currentLanguage.code, 'notice')}</>;
}

export default function App() {
  const [apiKey, setApiKey] = useState<string>('');
  const [mapMode, setMapMode] = useState<'free' | 'google'>('free');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [keyInputError, setKeyInputError] = useState<string | null>(null);

  const handleFallbackToFreeMode = useCallback((reason?: string) => {
    localStorage.setItem('geoseeker_map_mode', 'free');
    setMapMode('free');
    if (reason) {
      setFallbackNotice(
        `Google Maps a raportat „${reason}”. Am comutat automat pe Harta Gratuită ca să poți juca fără întrerupere.`
      );
    }
  }, []);

  // Intercept Google Maps auth/key errors globally so they never crash the app or trigger unhandled console errors
  useEffect(() => {
    (window as any).gm_authFailure = () => {
      handleFallbackToFreeMode('InvalidKeyMapError');
    };

    const origError = console.error;
    console.error = (...args: unknown[]) => {
      const msg = args.map((a) => String(a)).join(' ');
      if (
        msg.includes('Google Maps JavaScript API error:') ||
        msg.includes('InvalidKeyMapError') ||
        msg.includes('ApiTargetBlockedMapError') ||
        msg.includes('BillingNotEnabledMapError') ||
        msg.includes('RefererNotAllowedMapError') ||
        msg.includes('ApiNotActivatedMapError')
      ) {
        const match = msg.match(/Google Maps JavaScript API error:\s*(\w+)/);
        handleFallbackToFreeMode(match?.[1] || 'InvalidKeyMapError');
        return;
      }
      origError.apply(console, args);
    };

    return () => {
      console.error = origError;
    };
  }, [handleFallbackToFreeMode]);

  useEffect(() => {
    localStorage.removeItem('google_maps_api_key');
    localStorage.setItem('geoseeker_map_mode', 'free');
    setApiKey('');
    setMapMode('free');
  }, []);

  const handleOpenAdminModal = () => {
    setKeyInputError(null);
    setIsModalOpen(true);
  };

  const handleCloseAdminModal = () => {
    setIsModalOpen(false);
  };

  const handleSaveGoogleKey = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setKeyInputError('Google Maps nu este conectat în previzualizarea izolată. Harta gratuită OpenStreetMap rămâne disponibilă.');
    setMapMode('free');
    setApiKey('');
  };

  const handleSelectFreeMode = () => {
    localStorage.setItem('geoseeker_map_mode', 'free');
    setMapMode('free');
    setKeyInputError(null);
    setFallbackNotice(null);
    handleCloseAdminModal();
  };

  return (
    <AppErrorBoundary>
      <GameProvider>
        <div className="flex h-dvh flex-col overflow-hidden">
        <Suspense fallback={null}>
          <AudioPlaybackNotice />
        </Suspense>
        {fallbackNotice && (
          <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[1000] max-w-xl w-[calc(100%-24px)] bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl border border-slate-700 flex items-center justify-between gap-3 text-xs sm:text-sm">
            <span>{fallbackNotice}</span>
            <button
              type="button"
              onClick={() => setFallbackNotice(null)}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white shrink-0"
              title="Închide"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {mapMode === 'google' && apiKey ? (
          <Suspense fallback={null}>
            <GoogleMapsProvider apiKey={apiKey}>
              <ResponsiveWorkspace
                mapMode="google"
                onOpenKeyModal={handleOpenAdminModal}
                onFallbackToFreeMode={handleFallbackToFreeMode}
              />
            </GoogleMapsProvider>
          </Suspense>
        ) : (
          <ResponsiveWorkspace
            mapMode="free"
            onOpenKeyModal={handleOpenAdminModal}
            onFallbackToFreeMode={handleFallbackToFreeMode}
          />
        )}

        {/* Full Administrator Modal (Login with admin + 0000, Unlock All, Change Code with Email OTP & Phone Sync, Map Position, API Key) */}
        <AdminControlModal
          isOpen={isModalOpen}
          onClose={handleCloseAdminModal}
          apiKey={apiKey}
          mapMode={mapMode}
          keyInputError={keyInputError}
          onSaveGoogleKey={handleSaveGoogleKey}
          onSelectFreeMode={handleSelectFreeMode}
        />
        </div>
      </GameProvider>
    </AppErrorBoundary>
  );
}




