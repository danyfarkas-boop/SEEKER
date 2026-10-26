/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  MessageSquare,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
  Mic,
  MicOff,
  Send,
  Languages,
  Users,
  MapPin,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import { SUPPORTED_LANGUAGES } from '../i18n';
import { TeamChatMessage } from '../types';

export default function ZapiHintsPanel() {
  const {
    geminiMessages,
    isVoiceEnabled,
    toggleVoice,
    speakHint,
    isDarkMode,
    languageCode,
    currentLanguage,
    setLanguage,
    t,
    askZapi,
    isZapiReplying,
    gameState,
    playerId,
    sendTeamChatMessage,
    setMapCenter,
    setIsPostRoundProfessorOpen,
    setPostRoundStep,
  } = useGame();

  // Hidden/collapsed by default! Opens ONLY when the user clicks on it.
  const [isHintsOpen, setIsHintsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'zapi' | 'team'>('zapi');
  const [inputText, setInputText] = useState('');
  const [teamChatInput, setTeamChatInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  const isMultiplayer =
    Boolean(gameState?.roomId) && gameState?.roomId !== 'local_game';
  const currentPlayer = gameState?.players[playerId || ''];
  const myTeamId = currentPlayer?.team || 'A';

  const visibleTeamChat: TeamChatMessage[] = (
    gameState?.teamChat || []
  ).filter((m) => {
    if (gameState?.mode === 'teams_2v2') {
      return m.team === myTeamId;
    }
    return true;
  });

  // Auto-collapse when a new round starts so map stays completely clean
  useEffect(() => {
    setIsHintsOpen(false);
  }, [gameState?.round]);

  useEffect(() => {
    if (isHintsOpen && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [geminiMessages, visibleTeamChat.length, isZapiReplying, isHintsOpen, activeTab]);

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isZapiReplying) return;
    const msg = inputText;
    setInputText('');
    await askZapi(msg);
  };

  const handleSendTeamChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamChatInput.trim()) return;
    const msg = teamChatInput;
    setTeamChatInput('');
    await sendTeamChatMessage(msg, false);
  };

  const toggleMicrophone = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = currentLanguage.bcp47;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = async (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript;
      setIsListening(false);
      if (transcript && transcript.trim()) {
        if (activeTab === 'team' && isMultiplayer) {
          await sendTeamChatMessage(transcript.trim(), false);
        } else {
          await askZapi(transcript.trim());
        }
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  if (
    geminiMessages.length === 0 &&
    gameState?.status !== 'seeking' &&
    gameState?.status !== 'finished'
  ) {
    return null;
  }

  return (
    <div
      dir={currentLanguage.dir || 'ltr'}
      className={`absolute bottom-20 left-3 right-auto ${
        isHintsOpen ? 'w-[calc(100vw-24px)] sm:w-96' : 'w-auto max-w-[calc(100vw-24px)]'
      } backdrop-blur-md rounded-2xl shadow-xl border z-[450] flex flex-col overflow-hidden pointer-events-auto transition-all ${
        isDarkMode
          ? 'bg-slate-900/95 border-slate-700'
          : 'bg-white/95 border-slate-200'
      }`}
    >
      {/* Compact Header Pill (Always visible; clicking expands/collapses the chat) */}
      <div className="bg-slate-950 px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-white">
        <button
          type="button"
          onClick={() => setIsHintsOpen((prev) => !prev)}
          className="flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer"
        >
          <MessageSquare className="w-4 h-4 text-blue-400 shrink-0" />
          <span className="font-bold text-xs sm:text-sm truncate">
            {t.zapiHints} ({geminiMessages.length})
          </span>
          {isMultiplayer && visibleTeamChat.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-mono font-black text-[10px] shrink-0">
              +{visibleTeamChat.length}
            </span>
          )}
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Quick Language Selector for Voice & Text */}
          <div className={`relative flex items-center ${isHintsOpen ? 'flex' : 'hidden sm:flex'}`}>
            <Languages className="w-3.5 h-3.5 text-blue-400 absolute left-2 pointer-events-none" />
            <select
              value={languageCode}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label="Select Language"
              className="pl-6 pr-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-medium border border-slate-700 outline-none cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option
                  key={lang.code}
                  value={lang.code}
                  className="bg-slate-900 text-white"
                >
                  {lang.flag} {lang.nativeName}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={toggleVoice}
            className={`min-h-10 min-w-10 px-2 py-1 rounded-lg text-xs flex items-center justify-center gap-1 transition-colors ${
              isVoiceEnabled
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 text-slate-400'
            }`}
            title={t.listenHint}
          >
            {isVoiceEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline text-[11px] font-medium">{t.voiceLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsHintsOpen((prev) => !prev)}
            className="p-1 text-slate-300 hover:text-white cursor-pointer"
            title={isHintsOpen ? 'Ascunde Chatul' : 'Deschide Chatul'}
          >
            {isHintsOpen ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Expanded Body — ONLY shown when user clicks on the chat bar! */}
      {isHintsOpen && (
        <>
          {/* Optional Switcher between ZAPI Hints & Multiplayer Team Chat */}
          {isMultiplayer && (
            <div className="grid grid-cols-2 gap-1 p-1.5 bg-slate-900 border-b border-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('zapi')}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
                  activeTab === 'zapi'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Chat cu ZAPI</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('team')}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
                  activeTab === 'team'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Chat Echipă ({visibleTeamChat.length})</span>
              </button>
            </div>
          )}

          {activeTab === 'zapi' || !isMultiplayer ? (
            <>
              {/* ZAPI Messages List */}
              <div className="max-h-44 sm:max-h-52 overflow-y-auto p-3 space-y-2">
                {geminiMessages.map((msg) => {
                  const isPlayer = msg.sender === 'player';
                  return (
                    <div
                      key={msg.id}
                      className={`p-2.5 rounded-xl text-xs sm:text-sm border leading-relaxed flex items-start justify-between gap-2 ${
                        isPlayer
                          ? isDarkMode
                            ? 'bg-blue-950/70 border-blue-800/70 text-blue-100 ml-6'
                            : 'bg-blue-50 border-blue-200 text-blue-950 ml-6'
                          : isDarkMode
                          ? 'bg-slate-800/90 border-slate-700 text-slate-100'
                          : 'bg-amber-50/90 border-amber-200/70 text-amber-950'
                      }`}
                    >
                      <span className="flex-1" translate={msg.sender === 'zapi' ? 'yes' : 'no'}>{msg.text}</span>
                      {!isPlayer && (
                        <button
                          type="button"
                          onClick={() => speakHint(msg.text)}
                          className={`p-1.5 rounded-lg shrink-0 transition-colors ${
                            isDarkMode
                              ? 'bg-slate-700 hover:bg-slate-600 text-blue-300'
                              : 'bg-amber-200/60 hover:bg-amber-200 text-amber-900'
                          }`}
                          title={t.listenHint}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}

                {isZapiReplying && (
                  <div
                    className={`p-2.5 rounded-xl text-xs border flex items-center gap-2 ${
                      isDarkMode
                        ? 'bg-slate-800/60 border-slate-700 text-slate-300'
                        : 'bg-slate-100 border-slate-200 text-slate-600'
                    }`}
                  >
                    <div className="w-3.5 h-3.5 rounded-full border-2 border-blue-500 border-t-transparent animate-spin shrink-0" />
                    <span>ZAPI ({currentLanguage.nativeName})...</span>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* LITERĂ DE LEGE: Fără întrebări către ZAPI în timpul rundei (seeking)! Întrebările (max 3) se pun doar la finalul rundei! */}
              {gameState?.status === 'seeking' ? (
                <div
                  className={`p-2.5 border-t text-[11px] font-bold flex items-center justify-between gap-2 ${
                    isDarkMode
                      ? 'bg-slate-950/90 border-slate-800 text-amber-300'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <span>
                    {currentLanguage.code === 'ro'
                      ? '🔒 În timpul rundei nu este voie să pui întrebări lui ZAPI. După Pin se deschide Explicația + 3 Întrebări!'
                      : '🔒 No questions to ZAPI during the round. Place your Pin to unlock Explanation + 3 Questions!'}
                  </span>
                </div>
              ) : gameState?.status === 'finished' ? (
                <div
                  className={`p-2.5 border-t flex items-center justify-between gap-2 ${
                    isDarkMode
                      ? 'bg-slate-950/90 border-slate-800'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setPostRoundStep('qa_window');
                      setIsPostRoundProfessorOpen(true);
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-500 hover:from-amber-400 hover:to-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow cursor-pointer"
                  >
                    <Mic className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {currentLanguage.code === 'ro'
                        ? '🎓 Deschide Superprofesoara ZAPI (Poze, Surse & 3 Întrebări)'
                        : '🎓 Open Superprofessor ZAPI (Photos, Sources & 3 Questions)'}
                    </span>
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            /* Auto-Translated Team Chat Tab */
            <>
              <div className="max-h-44 sm:max-h-52 overflow-y-auto p-3 space-y-2">
                <div className="grid grid-cols-2 gap-1.5 mb-1">
                  <button
                    type="button"
                    onClick={() =>
                      sendTeamChatMessage(
                        '📍 Propun să punem Pinul aici! Ce zici?',
                        true
                      )
                    }
                    className="py-1.5 px-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold text-left"
                  >
                    📍 Propun Pin aici!
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      sendTeamChatMessage(
                        '👍 De acord! Confirmăm zona asta!',
                        false
                      )
                    }
                    className="py-1.5 px-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 text-[11px] font-bold text-left"
                  >
                    👍 De acord! Confirmăm!
                  </button>
                </div>

                {visibleTeamChat.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">
                    Scrie în {currentLanguage.nativeName} — colegul tău primește mesajul tradus automat în limba lui!
                  </p>
                ) : (
                  visibleTeamChat.map((msg) => {
                    const isMe = msg.senderId === playerId;
                    const translatedForMe =
                      msg.translations?.[currentLanguage.code] ||
                      msg.originalText;
                    return (
                      <div
                        key={msg.id}
                        className={`p-2.5 rounded-xl text-xs border ${
                          isMe
                            ? 'bg-blue-950/70 border-blue-500/40 text-blue-100 ml-5'
                            : 'bg-slate-800/90 border-slate-700 text-slate-100 mr-5'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-emerald-300 mb-0.5">
                          <span>
                            {msg.senderFlag} {msg.senderName}{' '}
                            {isMe ? '(Tu)' : ''}
                          </span>
                          {msg.pingLocation && (
                            <button
                              type="button"
                              onClick={() => setMapCenter(msg.pingLocation!)}
                              className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 flex items-center gap-0.5"
                            >
                              <MapPin className="w-2.5 h-2.5" />
                              <span>Vezi Pin</span>
                            </button>
                          )}
                        </div>
                        <p className="leading-snug font-medium">
                          {translatedForMe}
                        </p>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <form
                onSubmit={handleSendTeamChat}
                className={`p-2.5 border-t flex items-center gap-1.5 ${
                  isDarkMode
                    ? 'bg-slate-950/80 border-slate-800'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={toggleMicrophone}
                  className={`p-2 rounded-xl shrink-0 transition-colors ${
                    isListening
                      ? 'bg-red-600 text-white animate-pulse'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  {isListening ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="text"
                  value={teamChatInput}
                  onChange={(e) => setTeamChatInput(e.target.value)}
                  placeholder={`Scrie echipei în ${currentLanguage.nativeName}...`}
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-xl text-xs sm:text-sm border bg-slate-900 border-slate-700 text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="submit"
                  disabled={!teamChatInput.trim()}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </>
          )}
        </>
      )}
    </div>
  );
}
