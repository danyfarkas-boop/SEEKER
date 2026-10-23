/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import {
  Trophy,
  CheckCircle2,
  LogOut,
  X,
  UserCheck,
  Settings,
  Languages,
  Volume2,
  VolumeX,
  Sun,
  Moon,
  Shield,
  Users,
  Share2,
} from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../i18n';
import AmbientMusicPlayer from './AmbientMusicPlayer';
import MultiplayerRoomsPanel from './MultiplayerRoomsPanel';
import VictoryShareCard from './VictoryShareCard';

export default function BabelTravelModal({
  onOpenAdminModal,
}: {
  onOpenAdminModal?: () => void;
}) {
  const {
    babelUser,
    isAdmin,
    totalPoints,
    roundsPlayed,
    bestEverDistanceKm,
    loginAsAdmin,
    logoutBabelTravel,
    isBabelModalOpen,
    setIsBabelModalOpen,
    babelModalTab,
    setBabelModalTab,
    t,
    currentLanguage,
    languageCode,
    setLanguage,
    isVoiceEnabled,
    toggleVoice,
    isDarkMode,
    toggleDarkMode,
    gameState,
  } = useGame();

  const [name, setName] = useState(babelUser?.name || '');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isBabelModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !password.trim()) {
      setError('Introdu numele de utilizator (sau emailul) și parola contului tău BABEL.TRAVEL.');
      return;
    }
    setIsSubmitting(true);
    setError(null);
    const res = await loginAsAdmin(name.trim(), password.trim());
    setIsSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Date de autentificare invalide.');
      return;
    }
    setPassword('');
    if (res.role === 'admin' && onOpenAdminModal) {
      setIsBabelModalOpen(false);
      onOpenAdminModal();
    }
  };

  const isInRoom =
    Boolean(gameState?.roomId) && gameState?.roomId !== 'local_game';

  return (
    <div
      dir={currentLanguage.dir || 'ltr'}
      className="fixed inset-0 z-[1150] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl max-w-xl w-full p-4 sm:p-6 text-white relative shadow-2xl space-y-4 my-auto max-h-[92dvh] overflow-y-auto">
        <button
          type="button"
          onClick={() => setIsBabelModalOpen(false)}
          className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
          title="Închide"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 pr-8">
          <div className="w-10 h-10 rounded-2xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400 shrink-0">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-xl font-extrabold font-display tracking-tight">
              Meniu Joc · Echipe · Distribuire &amp; Cont
            </h2>
            <p className="text-xs text-slate-400">
              Setări, Echipe &amp; Camere Live, Laudă Socială &amp; Cont BABEL.TRAVEL
            </p>
          </div>
        </div>

        {/* 3 Clean Navigation Tabs Inside Menu */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-950 border border-slate-800">
          <button
            type="button"
            onClick={() => setBabelModalTab('settings')}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              babelModalTab === 'settings'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Settings className="w-3.5 h-3.5 shrink-0" />
            <span>Setări &amp; Cont</span>
          </button>

          <button
            type="button"
            onClick={() => setBabelModalTab('rooms')}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              babelModalTab === 'rooms'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>
              Echipe &amp; Camere {isInRoom ? `(${gameState?.roomId})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setBabelModalTab('share')}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              babelModalTab === 'share'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Share2 className="w-3.5 h-3.5 shrink-0" />
            <span>Laudă &amp; Share</span>
          </button>
        </div>

        {/* TAB 1: SETTINGS & BABEL.TRAVEL ACCOUNT */}
        {babelModalTab === 'settings' && (
          <div className="space-y-4">
            {/* SECTION 1: ALL SETTINGS (Language, ZAPI Voice, Music, Dark/Light Theme) */}
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Setări Joc &amp; Audio
              </h3>

              {/* Language Selector (Written + Spoken Voice) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Languages className="w-4 h-4 text-blue-400" />
                  <span>
                    Limbă Scris &amp; Voce ZAPI ({currentLanguage.flag}{' '}
                    {currentLanguage.nativeName})
                  </span>
                </label>
                <select
                  value={languageCode}
                  onChange={(e) => setLanguage(e.target.value)}
                  aria-label="Select Language"
                  className="w-full min-h-[42px] px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl border bg-slate-900 border-slate-700 text-white outline-none cursor-pointer"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option
                      translate="no"
                      key={lang.code}
                      value={lang.code}
                      className="bg-slate-900 text-white"
                    >
                      {lang.flag} {lang.nativeName} ({new Intl.DisplayNames([currentLanguage.bcp47], { type: 'language' }).of(lang.code)})
                    </option>
                  ))}
                </select>
              </div>

              {/* Voice, Music, and Dark/Light Mode Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={toggleVoice}
                  className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
                    isVoiceEnabled
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {isVoiceEnabled ? (
                    <Volume2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <VolumeX className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {t.voiceLabel}: {isVoiceEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <div className="flex items-center justify-center">
                  <AmbientMusicPlayer isDarkMode={true} />
                </div>

                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="min-h-[42px] px-3 py-2 text-xs font-semibold border rounded-xl bg-slate-900 border-slate-700 text-amber-300 hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
                >
                  {isDarkMode ? (
                    <Sun className="w-4 h-4 shrink-0" />
                  ) : (
                    <Moon className="w-4 h-4 shrink-0" />
                  )}
                  <span>{isDarkMode ? 'Mod: Dark' : 'Mod: Light'}</span>
                </button>
              </div>
            </div>

            {/* SECTION 2: BABEL.TRAVEL ACCOUNT, SCORE MEMORY & LOGOUT */}
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {t.babelTravelModalTitle}
                </h3>
                <a
                  href="https://babel.travel"
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-blue-400 hover:underline font-mono"
                >
                  babel.travel
                </a>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {t.babelTravelModalDesc}
              </p>

              {/* Persistent Score Wallet Banner (Always active even before email login) */}
              <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold text-amber-300">
                      {t.totalSavedScore} (Portofel Joc)
                    </div>
                    <div className="text-[11px] text-slate-300 font-mono">
                      Runde jucate: {roundsPlayed}
                      {bestEverDistanceKm !== null
                        ? ` · Record: ${Math.round(bestEverDistanceKm).toLocaleString()} km`
                        : ''}
                    </div>
                  </div>
                </div>
                <div className="px-3 py-1 rounded-xl bg-amber-400 text-slate-950 font-mono font-black text-sm">
                  {totalPoints.toLocaleString()} {t.pointsUnit}
                </div>
              </div>

              {babelUser ? (
                <div className="space-y-3 pt-1">
                  <div className="p-3.5 rounded-2xl bg-emerald-950/50 border border-emerald-500/40 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs sm:text-sm">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{babelUser.name}</span>
                      </div>
                      <span className="text-xs text-slate-400 font-mono truncate">
                        {babelUser.email}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-emerald-800/50 flex items-center justify-between text-xs font-mono">
                      <span className="text-slate-300">
                        {t.totalSavedScore}:
                      </span>
                      <span className="text-sm sm:text-base font-extrabold text-amber-300 flex items-center gap-1">
                        <Trophy className="w-4 h-4 text-amber-400" />
                        {totalPoints.toLocaleString()} {t.pointsUnit}
                      </span>
                    </div>

                    {babelUser.bestDistanceKm !== null && (
                      <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                        <span>{t.bestScore}:</span>
                        <span>
                          {Math.round(
                            babelUser.bestDistanceKm
                          ).toLocaleString()}{' '}
                          km
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={logoutBabelTravel}
                    className="w-full min-h-[42px] px-4 py-2 bg-red-950/60 hover:bg-red-900/70 border border-red-800/60 text-red-200 text-xs sm:text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Deconectare Cont (Logout BABEL.TRAVEL)</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3 pt-1">
                  <div>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Nume de utilizator sau Email (babel.travel)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 focus:ring-2 focus:ring-blue-500 outline-none text-xs sm:text-sm"
                    />
                  </div>

                  <div>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Parola contului tău BABEL.TRAVEL"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 focus:ring-2 focus:ring-blue-500 outline-none text-xs sm:text-sm"
                    />
                  </div>

                  {error && (
                    <p className="text-xs text-red-300 bg-red-950/60 border border-red-800/60 rounded-xl p-2.5">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[44px] bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2 shadow-lg"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>
                      {isSubmitting
                        ? 'Se conectează contul BABEL.TRAVEL...'
                        : 'Logare cu Contul BABEL.TRAVEL & Deblocare Joc'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: MULTIPLAYER ROOMS, TEAMS (1v1, 2v2, 2-10+) & OPEN DOOR */}
        {babelModalTab === 'rooms' && (
          <div className="space-y-3">
            <MultiplayerRoomsPanel />
          </div>
        )}

        {/* TAB 3: SOCIAL SHARE (Facebook, WhatsApp, Telegram, X, BABEL.TRAVEL) */}
        {babelModalTab === 'share' && (
          <div className="space-y-3">
            <VictoryShareCard alwaysVisibleInMenu={true} />
          </div>
        )}

        {/* FOOTER: BABEL.TRAVEL LOGIN / ADMIN PANEL (only when admin) & CLOSE */}
        <div className="flex items-center justify-between gap-3 pt-1">
          {onOpenAdminModal && (
            <button
              type="button"
              onClick={() => {
                setIsBabelModalOpen(false);
                onOpenAdminModal();
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>
                {isAdmin
                  ? '⚙️ Panou Admin'
                  : babelUser
                    ? `👤 Cont: ${babelUser.name}`
                    : '🔑 Logare BABEL.TRAVEL'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsBabelModalOpen(false)}
            className="ml-auto min-h-[40px] px-6 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
          >
            Închide Meniul
          </button>
        </div>
      </div>
    </div>
  );
}
