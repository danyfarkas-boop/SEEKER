import type { PlaybackStatus } from './audioPlayback';

// Wait for the actual playback lifecycle, not a guessed five-second sentence.
// A bounded failure path must cancel speech so it cannot start after dismissal.
export const SPEECH_LOAD_TIMEOUT_MS = 30_000;
export const SPEECH_PRESENTATION_TIMEOUT_MS = 120_000;

export function shouldHoldSpeechPresentation(
  status: PlaybackStatus, activelyPlaying: boolean, ended: boolean,
  enabled: boolean, elapsedMs: number, countdown: number,
): boolean {
  if (!enabled || ended) return false;
  if (status === 'loading') return elapsedMs < SPEECH_LOAD_TIMEOUT_MS;
  return countdown <= 1 &&
    (activelyPlaying || status === 'playing' || status === 'device-playing') &&
    elapsedMs < SPEECH_PRESENTATION_TIMEOUT_MS;
}
