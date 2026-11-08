/**
 * Isolated preview boundary: keep the original game local to this artifact and
 * make every unavailable service fail closed instead of simulating success.
 */
const previewBase = import.meta.env.BASE_URL || '/babelseeker/';
const base = previewBase.endsWith('/') ? previewBase : `${previewBase}/`;
const namespace = 'babelseeker-preview:';

function rewriteAppUrl(value: string): string {
  let path = value;
  try {
    const parsed = new URL(value, window.location.href);
    if (parsed.origin !== window.location.origin) return value;
    path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return value;
  }
  if (!path.startsWith('/') || path.startsWith(base)) return path;
  if (/^\/(?:api|assets|audio|src\/assets|og-babel-seeker\.svg)(?:\/|$)/.test(path)) {
    return `${base}${path.slice(1)}`;
  }
  return path;
}

function getApiPath(value: string): string | null {
  try {
    const parsed = new URL(value, window.location.href);
    if (parsed.pathname === `${base}api`) return '/api';
    if (parsed.pathname.startsWith(`${base}api/`)) {
      return `/api/${parsed.pathname.slice(`${base}api/`.length)}`;
    }
    return null;
  } catch {
    return null;
  }
}

function isApiUrl(value: string): boolean {
  return getApiPath(value) !== null;
}

function isAllowedPreviewApi(value: string): boolean {
  const path = getApiPath(value);
  return ['/api/gemini/hide', '/api/gemini/chat', '/api/gemini/hint', '/api/gemini/professor-qa',
    '/api/gemini/translate', '/api/gemini/transcribe-audio', '/api/tts-stream',
    '/api/gemini/tts', '/api/rooms', '/api/location-catalog', '/api/location-image',
    '/api/game/session', '/api/game/round/guess', '/api/game/round/finish', '/api/game/round/draft'].includes(path ?? '') || path?.startsWith('/api/rooms/') === true;
}

function createNamespacedStorage(storage: Storage): Storage {
  const keyFor = (key: string) => `${namespace}${key}`;
  return {
    get length() {
      let count = 0;
      for (let index = 0; index < storage.length; index += 1) {
        if (storage.key(index)?.startsWith(namespace)) count += 1;
      }
      return count;
    },
    clear() {
      const keys: string[] = [];
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index);
        if (key?.startsWith(namespace)) keys.push(key);
      }
      keys.forEach((key) => storage.removeItem(key));
    },
    getItem(key: string) {
      return storage.getItem(keyFor(key));
    },
    key(index: number) {
      const keys: string[] = [];
      for (let cursor = 0; cursor < storage.length; cursor += 1) {
        const key = storage.key(cursor);
        if (key?.startsWith(namespace)) keys.push(key.slice(namespace.length));
      }
      return keys[index] ?? null;
    },
    removeItem(key: string) {
      storage.removeItem(keyFor(key));
    },
    setItem(key: string, value: string) {
      storage.setItem(keyFor(key), value);
    },
  };
}

Object.defineProperty(window, 'localStorage', {
  configurable: true,
  value: createNamespacedStorage(window.localStorage),
});
Object.defineProperty(window, 'sessionStorage', {
  configurable: true,
  value: createNamespacedStorage(window.sessionStorage),
});

const nativeFetch = window.fetch.bind(window);
window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const rawUrl = input instanceof Request ? input.url : String(input);
  const requestUrl = rewriteAppUrl(rawUrl);
  if (isApiUrl(requestUrl) && !isAllowedPreviewApi(requestUrl)) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: 'Preview mode: Babel accounts, synchronization, multiplayer services, and dynamic AI are not connected.',
      }),
      { status: 503, headers: { 'Content-Type': 'application/json' } },
    );
  }
  if (input instanceof Request) {
    return nativeFetch(new Request(requestUrl, input), init);
  }
  return nativeFetch(requestUrl, init);
}) as typeof window.fetch;

const mediaSrc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
if (mediaSrc?.get && mediaSrc.set) {
  Object.defineProperty(HTMLMediaElement.prototype, 'src', {
    configurable: true,
    enumerable: mediaSrc.enumerable,
    get: mediaSrc.get,
    set(value: string) {
      const rewritten = rewriteAppUrl(String(value));
      mediaSrc.set!.call(this, isApiUrl(rewritten) && !isAllowedPreviewApi(rewritten) ? 'data:audio/wav;base64,' : rewritten);
    },
  });
}
