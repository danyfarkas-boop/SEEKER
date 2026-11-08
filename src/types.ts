/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type RoomMode = 'solo' | '1v1' | 'teams_2v2' | 'open_party';

export interface TeamInfo {
  id: 'A' | 'B';
  name: string;
  logo: string;
  colorHex: string;
}

export interface TeamChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderLang: string;
  senderFlag: string;
  team: 'A' | 'B' | 'ALL';
  originalText: string;
  translations: Record<string, string>;
  pingLocation?: { lat: number; lng: number } | null;
  timestamp: number;
}

export interface Player {
  id: string;
  name: string;
  role: 'hider' | 'seeker' | 'spectator';
  team?: 'A' | 'B' | null;
  guesses: { lat: number; lng: number; distance?: number }[];
  finishedRound?: boolean;
  draftPin?: { lat: number; lng: number } | null;
  score?: number;
  points?: number;
  netPoints?: number;
  totalPoints?: number;
  winningPinNumber?: number;
  isHost?: boolean;
  languageCode?: string;
  joinedAt?: number;
}

export interface RoomSummary {
  roomId: string;
  roomName: string;
  hostName: string;
  mode: RoomMode;
  isDoorOpen: boolean;
  maxPlayers: number;
  playerCount: number;
  status: 'waiting' | 'hiding' | 'seeking' | 'finished';
  zoneId: string;
  categoryId: string;
  round: number;
  teamA?: TeamInfo;
  teamB?: TeamInfo;
}

export interface GameState {
  authorityRoundId?: string;
  authorityDeadline?: number;
  roomId: string;
  roomName?: string;
  hostId?: string;
  mode?: RoomMode;
  isDoorOpen?: boolean;
  maxPlayers?: number;
  teamA?: TeamInfo;
  teamB?: TeamInfo;
  teamChat?: TeamChatMessage[];
  status: 'waiting' | 'hiding' | 'seeking' | 'finished';
  hiderId: string | null;
  hiderLocation: { lat: number; lng: number } | null;
  hiderCityCountry?: string;
  hiderLandmarkInfo?: string;
  hiderMessage?: string;
  players: Record<string, Player>;
  round: number;
  zoneId: string;
  categoryId?: string;
}

export interface Reaction {
  id: string;
  emoji: string;
  timestamp: number;
  x: number;
}

export const TEAM_EMBLEMS = [
  { logo: '🦅', defaultName: 'Vulturii Babel', colorHex: '#10B981' },
  { logo: '🐺', defaultName: 'Lupii Călători', colorHex: '#3B82F6' },
  { logo: '🐉', defaultName: 'Dragonii Globului', colorHex: '#A855F7' },
  { logo: '🧭', defaultName: 'Exploratorii', colorHex: '#F59E0B' },
  { logo: '⚡', defaultName: 'Titanii Atlas', colorHex: '#06B6D4' },
  { logo: '🦁', defaultName: 'Leii Meridian', colorHex: '#EC4899' },
];
