/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { getLanguageByCode } from '../i18n';
import {
  RoomMode,
  Player,
  TEAM_EMBLEMS,
  TeamChatMessage,
} from '../types';
import {
  Users,
  DoorOpen,
  DoorClosed,
  Share2,
  Copy,
  Check,
  Swords,
  Shield,
  Globe2,
  LogIn,
  PlusCircle,
  RefreshCw,
  LogOut,
  Crown,
  MessageSquare,
  Send,
  MapPin,
  Languages,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export default function MultiplayerRoomsPanel({
  onJoinedRoom,
}: {
  onJoinedRoom?: () => void;
}) {
  const {
    gameState,
    playerId,
    isDarkMode,
    babelUser,
    openRooms,
    roomError,
    clearRoomError,
    refreshOpenRooms,
    createMultiplayerRoom,
    joinMultiplayerRoom,
    switchTeam,
    toggleRoomDoor,
    updateRoomConfig,
    sendTeamChatMessage,
    leaveRoomToSolo,
    getShareableRoomUrl,
    currentLanguage,
    setMapCenter,
  } = useGame();

  const [selectedMode, setSelectedMode] = useState<RoomMode>('teams_2v2');
  const [customMaxPlayers, setCustomMaxPlayers] = useState<number>(4);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [playerNameInput, setPlayerNameInput] = useState<string>(
    babelUser?.name || ''
  );
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [chatText, setChatText] = useState<string>('');
  const [isSendingChat, setIsSendingChat] = useState<boolean>(false);
  const [editingTeam, setEditingTeam] = useState<'A' | 'B' | null>(null);
  const [teamNameDraft, setTeamNameDraft] = useState<string>('');
  const [isChatExpanded, setIsChatExpanded] = useState<boolean>(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const isInMultiplayerRoom =
    Boolean(gameState?.roomId) && gameState?.roomId !== 'local_game';

  const currentPlayer = gameState?.players[playerId || ''];
  const myTeamId = currentPlayer?.team || 'A';

  const seekers = gameState
    ? (Object.values(gameState.players) as Player[]).filter(
        (p) => p.role === 'seeker'
      )
    : [];

  const teamAPlayers = seekers.filter((p) => (p.team || 'A') === 'A');
  const teamBPlayers = seekers.filter((p) => p.team === 'B');

  const teamAInfo = gameState?.teamA || {
    id: 'A',
    name: 'Vulturii Babel',
    logo: '🦅',
    colorHex: '#10B981',
  };
  const teamBInfo = gameState?.teamB || {
    id: 'B',
    name: 'Lupii Călători',
    logo: '🐺',
    colorHex: '#3B82F6',
  };

  const teamABestDist =
    teamAPlayers.length > 0
      ? Math.min(...teamAPlayers.map((p) => p.score ?? Infinity))
      : Infinity;
  const teamBBestDist =
    teamBPlayers.length > 0
      ? Math.min(...teamBPlayers.map((p) => p.score ?? Infinity))
      : Infinity;

  const teamATotalPoints = teamAPlayers.reduce(
    (acc, p) => acc + (p.points || 0),
    0
  );
  const teamBTotalPoints = teamBPlayers.reduce(
    (acc, p) => acc + (p.points || 0),
    0
  );

  const visibleChatMessages: TeamChatMessage[] = (
    gameState?.teamChat || []
  ).filter((m) => {
    if (gameState?.mode === 'teams_2v2') {
      return m.team === myTeamId;
    }
    return true;
  });

  useEffect(() => {
    if (isChatExpanded && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [visibleChatMessages.length, isChatExpanded]);

  const handleModeSelect = (mode: RoomMode) => {
    setSelectedMode(mode);
    if (mode === '1v1') setCustomMaxPlayers(2);
    else if (mode === 'teams_2v2') setCustomMaxPlayers(4);
    else if (mode === 'open_party') setCustomMaxPlayers(10);
  };

  const handleCreateRoom = async () => {
    setIsBusy(true);
    clearRoomError();
    const ok = await createMultiplayerRoom({
      playerName: playerNameInput.trim() || babelUser?.name || undefined,
      mode: selectedMode,
      maxPlayers:
        selectedMode === '1v1'
          ? 2
          : selectedMode === 'teams_2v2'
          ? 4
          : customMaxPlayers,
      isDoorOpen: true,
    });
    setIsBusy(false);
    if (ok && onJoinedRoom) {
      onJoinedRoom();
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;
    setIsBusy(true);
    clearRoomError();
    const ok = await joinMultiplayerRoom(
      joinCodeInput.trim(),
      playerNameInput.trim() || babelUser?.name || undefined
    );
    setIsBusy(false);
    if (ok) {
      setJoinCodeInput('');
      onJoinedRoom?.();
    }
  };

  const handleJoinOpenRoom = async (roomId: string) => {
    setIsBusy(true);
    clearRoomError();
    const ok = await joinMultiplayerRoom(
      roomId,
      playerNameInput.trim() || babelUser?.name || undefined
    );
    setIsBusy(false);
    if (ok && onJoinedRoom) {
      onJoinedRoom();
    }
  };

  const handleShareRoomLink = async () => {
    const shareUrl = getShareableRoomUrl();
    const shareTitle = `BABEL SEEKER — Intră în camera mea (${gameState?.roomId})!`;
    const shareText = `Ușa este DESCHISĂ! Intră în camera ${gameState?.roomId} (Echipa ${teamAInfo.logo} ${teamAInfo.name} vs ${teamBInfo.logo} ${teamBInfo.name}) să-l căutăm împreună pe ZAPI pe hartă:`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        return;
      }
    } catch {
      // Fall back to clipboard copy
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleCopyRoomCode = async () => {
    if (!gameState?.roomId) return;
    try {
      await navigator.clipboard.writeText(gameState.roomId);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim() || isSendingChat) return;
    const msg = chatText;
    setChatText('');
    setIsSendingChat(true);
    await sendTeamChatMessage(msg, false);
    setIsSendingChat(false);
  };

  const handleQuickSignal = async (signalText: string, includePin = false) => {
    if (isSendingChat) return;
    setIsSendingChat(true);
    await sendTeamChatMessage(signalText, includePin);
    setIsSendingChat(false);
  };

  const shareUrl = getShareableRoomUrl();
  const inviteText = `🌍 Hai în echipa mea (${myTeamId === 'B' ? `${teamBInfo.logo} ${teamBInfo.name}` : `${teamAInfo.logo} ${teamAInfo.name}`}) pe BABEL SEEKER! Ușa camerei ${gameState?.roomId || ''} este DESCHISĂ — intră cu un click: ${shareUrl}`;
  const whatsappInviteUrl = `https://wa.me/?text=${encodeURIComponent(inviteText)}`;
  const telegramInviteUrl = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(inviteText)}`;

  // ==========================================================================
  // VIEW 1: INSIDE AN ACTIVE MULTIPLAYER ROOM
  // ==========================================================================
  if (isInMultiplayerRoom && gameState) {
    const isDoorOpen = gameState.isDoorOpen !== false;
    const maxP = gameState.maxPlayers || 10;
    const mode = gameState.mode || 'open_party';

    return (
      <div
        className={`p-4 rounded-2xl border space-y-4 transition-colors ${
          isDarkMode
            ? 'bg-slate-950/90 border-blue-500/40 text-slate-100'
            : 'bg-blue-50/70 border-blue-200 text-slate-900'
        }`}
      >
        {/* Top Room Header + Code + Door Open/Closed Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-mono font-extrabold text-xs tracking-wider flex items-center gap-1.5">
              <span>{gameState.roomId}</span>
              <button
                type="button"
                onClick={handleCopyRoomCode}
                className="opacity-90 hover:opacity-100"
                title="Copiază codul camerei"
              >
                {copiedCode ? (
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </span>

            <span
              className={`text-xs font-mono font-bold px-2.5 py-1 rounded-lg border ${
                isDarkMode
                  ? 'bg-slate-900 border-slate-700 text-slate-300'
                  : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              {seekers.length}/{maxP} căutători
            </span>
          </div>

          {/* Open / Closed Door Toggle */}
          <button
            type="button"
            onClick={() => toggleRoomDoor(!isDoorOpen)}
            className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-extrabold border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              isDoorOpen
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/30'
                : 'bg-rose-500/20 border-rose-500/50 text-rose-300 hover:bg-rose-500/30'
            }`}
          >
            {isDoorOpen ? (
              <>
                <DoorOpen className="w-4 h-4 shrink-0" />
                <span>Ușă DESCHISĂ</span>
              </>
            ) : (
              <>
                <DoorClosed className="w-4 h-4 shrink-0" />
                <span>Ușă ÎNCHISĂ</span>
              </>
            )}
          </button>
        </div>

        {/* Mode Switcher + Share Link */}
        <div className="space-y-2.5">
          {gameState.status === 'waiting' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => updateRoomConfig({ mode: '1v1', maxPlayers: 2 })}
                className={`min-h-[40px] py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all ${
                  mode === '1v1'
                    ? 'bg-blue-600 border-blue-400 text-white shadow-sm'
                    : isDarkMode
                    ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <span>⚔️ 1 vs 1 (2 Jucători)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  updateRoomConfig({ mode: 'teams_2v2', maxPlayers: 4 })
                }
                className={`min-h-[40px] py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all ${
                  mode === 'teams_2v2'
                    ? 'bg-blue-600 border-blue-400 text-white shadow-sm'
                    : isDarkMode
                    ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <span>🛡️ Echipe 2v2</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  updateRoomConfig({ mode: 'open_party', maxPlayers: 10 })
                }
                className={`min-h-[40px] py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all ${
                  mode === 'open_party'
                    ? 'bg-blue-600 border-blue-400 text-white shadow-sm'
                    : isDarkMode
                    ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <span>🌍 Grup 2–10 Căutători</span>
              </button>
            </div>
          )}

          {/* Direct Social Invite Bar (WhatsApp, Telegram, Link Copy) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <a
              href={whatsappInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm"
            >
              <span>📲 Invită pe WhatsApp</span>
            </a>
            <a
              href={telegramInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] py-2 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm"
            >
              <span>✈️ Invită pe Telegram</span>
            </a>
            <button
              type="button"
              onClick={handleShareRoomLink}
              className="min-h-[40px] py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>Link Copiat!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4 shrink-0" />
                  <span>Copiază Link Cameră</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Team A vs Team B Boards */}
        {mode === 'teams_2v2' || mode === '1v1' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* TEAM A CARD */}
            <div
              className={`p-3 rounded-xl border space-y-2 ${
                myTeamId === 'A'
                  ? isDarkMode
                    ? 'bg-emerald-950/40 border-emerald-500/60 ring-1 ring-emerald-500/40'
                    : 'bg-emerald-50 border-emerald-400'
                  : isDarkMode
                  ? 'bg-slate-900/90 border-slate-800'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditingTeam(editingTeam === 'A' ? null : 'A');
                    setTeamNameDraft(teamAInfo.name);
                  }}
                  className="text-xs font-extrabold text-emerald-400 flex items-center gap-1 hover:underline text-left truncate"
                >
                  <span className="text-base">{teamAInfo.logo}</span>
                  <span className="truncate">{teamAInfo.name}</span>
                </button>
                {myTeamId !== 'A' && (
                  <button
                    type="button"
                    onClick={() => switchTeam('A')}
                    className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold shrink-0"
                  >
                    Intră A
                  </button>
                )}
              </div>

              {editingTeam === 'A' && (
                <div className="p-2 rounded-lg bg-slate-950 border border-emerald-500/40 space-y-1.5">
                  <div className="flex flex-wrap gap-1">
                    {TEAM_EMBLEMS.map((emb) => (
                      <button
                        key={emb.logo}
                        type="button"
                        onClick={() =>
                          updateRoomConfig({
                            teamALogo: emb.logo,
                            teamAName: emb.defaultName,
                          })
                        }
                        className={`p-1 rounded text-sm ${
                          teamAInfo.logo === emb.logo
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-800 hover:bg-slate-700'
                        }`}
                      >
                        {emb.logo}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={teamNameDraft}
                      onChange={(e) => setTeamNameDraft(e.target.value)}
                      placeholder="Nume echipă..."
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        updateRoomConfig({ teamAName: teamNameDraft });
                        setEditingTeam(null);
                      }}
                      className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-bold"
                    >
                      OK
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-1">
                {teamAPlayers.map((p) => (
                  <div
                    key={p.id}
                    className="text-xs flex items-center justify-between gap-1 font-medium truncate"
                  >
                    <span className="truncate flex items-center gap-1">
                      {p.id === gameState.hostId && (
                        <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                      )}
                      <span>{getLanguageByCode(p.languageCode || 'ro').flag}</span>
                      <span
                        className={
                          p.id === playerId ? 'font-extrabold text-white' : ''
                        }
                      >
                        {p.name} {p.id === playerId ? '(Tu)' : ''}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-emerald-400 shrink-0">
                      {(p.guesses || []).length}/3
                    </span>
                  </div>
                ))}
              </div>

              {(teamABestDist !== Infinity || teamATotalPoints > 0) && (
                <div className="pt-1 border-t border-emerald-500/20 flex items-center justify-between text-[11px] font-mono text-emerald-300 font-bold">
                  <span>
                    {teamABestDist !== Infinity
                      ? `${Math.round(teamABestDist).toLocaleString()} km`
                      : '—'}
                  </span>
                  <span>{teamATotalPoints.toLocaleString()} pct</span>
                </div>
              )}
            </div>

            {/* TEAM B CARD */}
            <div
              className={`p-3 rounded-xl border space-y-2 ${
                myTeamId === 'B'
                  ? isDarkMode
                    ? 'bg-blue-950/40 border-blue-500/60 ring-1 ring-blue-500/40'
                    : 'bg-blue-50 border-blue-400'
                  : isDarkMode
                  ? 'bg-slate-900/90 border-slate-800'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditingTeam(editingTeam === 'B' ? null : 'B');
                    setTeamNameDraft(teamBInfo.name);
                  }}
                  className="text-xs font-extrabold text-blue-400 flex items-center gap-1 hover:underline text-left truncate"
                >
                  <span className="text-base">{teamBInfo.logo}</span>
                  <span className="truncate">{teamBInfo.name}</span>
                </button>
                {myTeamId !== 'B' && (
                  <button
                    type="button"
                    onClick={() => switchTeam('B')}
                    className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold shrink-0"
                  >
                    Intră B
                  </button>
                )}
              </div>

              {editingTeam === 'B' && (
                <div className="p-2 rounded-lg bg-slate-950 border border-blue-500/40 space-y-1.5">
                  <div className="flex flex-wrap gap-1">
                    {TEAM_EMBLEMS.map((emb) => (
                      <button
                        key={emb.logo}
                        type="button"
                        onClick={() =>
                          updateRoomConfig({
                            teamBLogo: emb.logo,
                            teamBName: emb.defaultName,
                          })
                        }
                        className={`p-1 rounded text-sm ${
                          teamBInfo.logo === emb.logo
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-800 hover:bg-slate-700'
                        }`}
                      >
                        {emb.logo}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={teamNameDraft}
                      onChange={(e) => setTeamNameDraft(e.target.value)}
                      placeholder="Nume echipă..."
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        updateRoomConfig({ teamBName: teamNameDraft });
                        setEditingTeam(null);
                      }}
                      className="px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-bold"
                    >
                      OK
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-1">
                {teamBPlayers.map((p) => (
                  <div
                    key={p.id}
                    className="text-xs flex items-center justify-between gap-1 font-medium truncate"
                  >
                    <span className="truncate flex items-center gap-1">
                      {p.id === gameState.hostId && (
                        <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                      )}
                      <span>{getLanguageByCode(p.languageCode || 'ro').flag}</span>
                      <span
                        className={
                          p.id === playerId ? 'font-extrabold text-white' : ''
                        }
                      >
                        {p.name} {p.id === playerId ? '(Tu)' : ''}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-blue-400 shrink-0">
                      {(p.guesses || []).length}/3
                    </span>
                  </div>
                ))}
              </div>

              {(teamBBestDist !== Infinity || teamBTotalPoints > 0) && (
                <div className="pt-1 border-t border-blue-500/20 flex items-center justify-between text-[11px] font-mono text-blue-300 font-bold">
                  <span>
                    {teamBBestDist !== Infinity
                      ? `${Math.round(teamBBestDist).toLocaleString()} km`
                      : '—'}
                  </span>
                  <span>{teamBTotalPoints.toLocaleString()} pct</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Open Party (2 to 10+ players) Leaderboard List */
          <div
            className={`p-3 rounded-xl border space-y-1.5 max-h-40 overflow-y-auto ${
              isDarkMode
                ? 'bg-slate-900/80 border-slate-800'
                : 'bg-white border-slate-200'
            }`}
          >
            {seekers.map((p, idx) => (
              <div
                key={p.id}
                className="flex items-center justify-between text-xs py-1 border-b last:border-b-0 border-slate-800/40"
              >
                <span className="flex items-center gap-1.5 truncate font-semibold">
                  <span className="text-slate-400 font-mono">{idx + 1}.</span>
                  <span>{getLanguageByCode(p.languageCode || 'ro').flag}</span>
                  <span className={p.id === playerId ? 'text-blue-400 font-bold' : ''}>
                    {p.name} {p.id === playerId ? '(Tu)' : ''}
                  </span>
                </span>
                <span className="font-mono text-slate-300 shrink-0">
                  Pin {(p.guesses || []).length}/3
                  {p.score !== undefined && p.score !== Infinity
                    ? ` · ${Math.round(p.score).toLocaleString()} km`
                    : ''}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* COLLAPSIBLE TEAM CHAT (Hidden by default unless user clicks on it!) */}
        <div
          className={`rounded-xl border overflow-hidden ${
            isDarkMode
              ? 'bg-slate-900 border-slate-800'
              : 'bg-white border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={() => setIsChatExpanded((prev) => !prev)}
            className="w-full p-3 flex items-center justify-between gap-2 text-left hover:bg-slate-800/40 transition-colors"
          >
            <span className="text-xs font-extrabold text-blue-400 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>
                Chat Echipă ({visibleChatMessages.length}) · Auto-Traducere ({currentLanguage.flag}{' '}
                {currentLanguage.code.toUpperCase()})
              </span>
            </span>
            {isChatExpanded ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {isChatExpanded && (
            <div className="p-3 pt-0 space-y-2.5 border-t border-slate-800/60">
              <div className="grid grid-cols-2 gap-1.5 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    handleQuickSignal(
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
                    handleQuickSignal(
                      '👍 De acord! Confirmăm amândoi zona asta!',
                      false
                    )
                  }
                  className="py-1.5 px-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 text-[11px] font-bold text-left"
                >
                  👍 De acord! Confirmăm!
                </button>
              </div>

              <div className="max-h-36 overflow-y-auto space-y-1.5 p-2 rounded-lg bg-slate-950/70 border border-slate-800/80">
                {visibleChatMessages.length === 0 ? (
                  <p className="text-[11px] text-slate-400 text-center py-2">
                    Scrie în limba ta ({currentLanguage.nativeName}) — colegul tău primește traducerea automat!
                  </p>
                ) : (
                  visibleChatMessages.map((msg) => {
                    const isMe = msg.senderId === playerId;
                    const translatedForMe =
                      msg.translations?.[currentLanguage.code] || msg.originalText;
                    return (
                      <div
                        key={msg.id}
                        className={`p-2 rounded-lg text-xs border ${
                          isMe
                            ? 'bg-blue-950/60 border-blue-500/40 text-blue-100 ml-4'
                            : 'bg-slate-900 border-slate-700 text-slate-100 mr-4'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-blue-300 mb-0.5">
                          <span>
                            {msg.senderFlag} {msg.senderName} {isMe ? '(Tu)' : ''}
                          </span>
                          {msg.pingLocation && (
                            <button
                              type="button"
                              onClick={() => setMapCenter(msg.pingLocation!)}
                              className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 flex items-center gap-0.5 hover:bg-emerald-500/30"
                            >
                              <MapPin className="w-2.5 h-2.5" />
                              <span>Vezi pe hartă</span>
                            </button>
                          )}
                        </div>
                        <p className="leading-snug font-medium">{translatedForMe}</p>
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              <form onSubmit={handleSendChat} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder={`Scrie în ${currentLanguage.nativeName}...`}
                  className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl border bg-slate-950 border-slate-700 text-white text-xs outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="submit"
                  disabled={!chatText.trim() || isSendingChat}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Leave Room Button */}
        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-slate-400">
            {isDoorOpen
              ? 'Ușa e deschisă — prietenii pot intra cu link-ul sau codul.'
              : 'Ușa e închisă — nimeni străin nu mai poate intra.'}
          </span>
          <button
            type="button"
            onClick={leaveRoomToSolo}
            className="text-xs font-semibold text-rose-400 hover:text-rose-300 flex items-center gap-1 shrink-0 ml-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Ieși (Solo)</span>
          </button>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // VIEW 2: LOBBY — CREATE ROOM (1v1, 2v2 Teams, 2-10+ Party) OR JOIN OPEN DOOR
  // ==========================================================================
  return (
    <div
      className={`p-4 rounded-2xl border space-y-3.5 transition-colors ${
        isDarkMode
          ? 'bg-slate-950/90 border-slate-800 text-slate-100'
          : 'bg-white border-slate-200/80 text-slate-900'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-blue-500 shrink-0" />
          <h3 className="font-extrabold text-xs sm:text-sm">
            Joacă pe Echipe &amp; Camere Live (Ușă Deschisă)
          </h3>
        </div>
        <button
          type="button"
          onClick={refreshOpenRooms}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white"
          title="Actualizează camerele deschise"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Player Name Input */}
      <div>
        <input
          type="text"
          value={playerNameInput}
          onChange={(e) => setPlayerNameInput(e.target.value)}
          placeholder="Numele tău în echipă / cameră (ex. Dani)..."
          className={`w-full min-h-[40px] px-3 py-2 rounded-xl border text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500 ${
            isDarkMode
              ? 'bg-slate-900 border-slate-700 text-white placeholder-slate-500'
              : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
          }`}
        />
      </div>

      {/* Choose Mode: 1v1, 2v2 Teams, or 2-10+ Open Party */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => handleModeSelect('1v1')}
          className={`p-2.5 rounded-xl border text-center transition-all flex sm:flex-col items-center justify-center gap-2 sm:gap-1 ${
            selectedMode === '1v1'
              ? 'bg-blue-600/20 border-blue-500 text-blue-300 ring-1 ring-blue-500/50'
              : isDarkMode
              ? 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
              : 'bg-slate-50 border-slate-200 text-slate-600'
          }`}
        >
          <Swords className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="text-xs font-extrabold">1 cu 1 (2 Căutători)</span>
        </button>

        <button
          type="button"
          onClick={() => handleModeSelect('teams_2v2')}
          className={`p-2.5 rounded-xl border text-center transition-all flex sm:flex-col items-center justify-center gap-2 sm:gap-1 ${
            selectedMode === 'teams_2v2'
              ? 'bg-blue-600/20 border-blue-500 text-blue-300 ring-1 ring-blue-500/50'
              : isDarkMode
              ? 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
              : 'bg-slate-50 border-slate-200 text-slate-600'
          }`}
        >
          <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-xs font-extrabold">Echipe 2v2 (Câte 2)</span>
        </button>

        <button
          type="button"
          onClick={() => handleModeSelect('open_party')}
          className={`p-2.5 rounded-xl border text-center transition-all flex sm:flex-col items-center justify-center gap-2 sm:gap-1 ${
            selectedMode === 'open_party'
              ? 'bg-blue-600/20 border-blue-500 text-blue-300 ring-1 ring-blue-500/50'
              : isDarkMode
              ? 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
              : 'bg-slate-50 border-slate-200 text-slate-600'
          }`}
        >
          <Globe2 className="w-4 h-4 text-purple-400 shrink-0" />
          <span className="text-xs font-extrabold">Grup (2–10+ Căutători)</span>
        </button>
      </div>

      {selectedMode === 'open_party' && (
        <div className="flex items-center justify-between gap-2 px-1 text-xs">
          <span className={isDarkMode ? 'text-slate-300' : 'text-slate-700'}>
            Număr maxim de căutători în cameră:
          </span>
          <select
            value={customMaxPlayers}
            onChange={(e) => setCustomMaxPlayers(Number(e.target.value))}
            className={`px-2.5 py-1 rounded-lg border font-mono font-bold text-xs ${
              isDarkMode
                ? 'bg-slate-900 border-slate-700 text-white'
                : 'bg-slate-50 border-slate-200 text-slate-900'
            }`}
          >
            <option value={2}>2 jucători</option>
            <option value={4}>4 jucători</option>
            <option value={6}>6 jucători</option>
            <option value={10}>10 jucători</option>
            <option value={20}>20 jucători</option>
          </select>
        </div>
      )}

      {/* Create Room with Open Door Button */}
      <button
        type="button"
        disabled={isBusy}
        onClick={handleCreateRoom}
        className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
      >
        <PlusCircle className="w-4 h-4 shrink-0" />
        <span>Creează Cameră &amp; Deschide Ușa</span>
      </button>

      {/* Join by Code Input */}
      <form onSubmit={handleJoinByCode} className="flex items-center gap-2">
        <input
          type="text"
          value={joinCodeInput}
          onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
          placeholder="Sau introdu cod cameră (ex. ZAPI-4829)"
          className={`flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-mono uppercase outline-none focus:ring-2 focus:ring-blue-500 ${
            isDarkMode
              ? 'bg-slate-900 border-slate-700 text-white placeholder-slate-500'
              : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
          }`}
        />
        <button
          type="submit"
          disabled={isBusy || !joinCodeInput.trim()}
          className="min-h-[40px] px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-bold text-xs flex items-center gap-1.5 shrink-0"
        >
          <LogIn className="w-3.5 h-3.5" />
          <span>Intră</span>
        </button>
      </form>

      {roomError && (
        <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-200 text-xs">
          {roomError}
        </div>
      )}

      {/* List of Open Door Rooms anyone can click to join */}
      {openRooms.filter((r) => r.isDoorOpen && r.playerCount < r.maxPlayers)
        .length > 0 && (
        <div className="space-y-1.5 pt-1">
          <div className="text-[11px] font-bold text-emerald-400 flex items-center gap-1.5">
            <DoorOpen className="w-3.5 h-3.5" />
            <span>Camere cu Ușa Deschisă acum (Click pentru a intra):</span>
          </div>
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
            {openRooms
              .filter((r) => r.isDoorOpen && r.playerCount < r.maxPlayers)
              .map((room) => (
                <div
                  key={room.roomId}
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                    isDarkMode
                      ? 'bg-slate-900/90 border-slate-800'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate flex items-center gap-1.5">
                      <span className="font-mono text-blue-400">
                        {room.roomId}
                      </span>
                      <span className="truncate">· {room.roomName}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      {room.mode === '1v1'
                        ? '⚔️ 1 vs 1'
                        : room.mode === 'teams_2v2'
                        ? `🛡️ ${room.teamA?.logo || '🦅'} vs ${room.teamB?.logo || '🐺'} 2v2`
                        : '🌍 Grup Deschis'}{' '}
                      · {room.playerCount}/{room.maxPlayers} căutători
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleJoinOpenRoom(room.roomId)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shrink-0"
                  >
                    Intră
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
