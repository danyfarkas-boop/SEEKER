export type PlaybackStatus = 'idle' | 'loading' | 'playing' | 'device-playing' | 'blocked' | 'unavailable';

let status: PlaybackStatus = 'idle';
let retry: (() => void) | null = null;
const listeners = new Set<() => void>();

export const getPlaybackStatus = () => status;
export const subscribePlayback = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export function setPlaybackStatus(next: PlaybackStatus, resume: (() => void) | null = null) {
  status = next;
  retry = resume;
  listeners.forEach((listener) => listener());
}

// Must be called directly by a button, never automatically after a blocked play.
export function retryPlayback() {
  retry?.();
}

export function playWithStatus(audio: HTMLAudioElement, isCurrent: () => boolean, onUnavailable?: () => void) {
  if (!isCurrent() || document.hidden) return;
  setPlaybackStatus('loading');
  void audio.play().then(() => {
    if (isCurrent()) setPlaybackStatus('playing');
  }).catch((error: unknown) => {
    if (!isCurrent()) return;
    const blocked = error instanceof Error && error.name === 'NotAllowedError';
    if (!blocked && onUnavailable) {
      onUnavailable();
      return;
    }
    setPlaybackStatus(blocked ? 'blocked' : 'unavailable',
      blocked ? () => playWithStatus(audio, isCurrent) : null);
  });
}
