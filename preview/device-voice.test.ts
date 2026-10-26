import assert from "node:assert/strict";
import test from "node:test";
import { speakGeminiText, stopGeminiSpeech, isCurrentAudioActivelyPlaying, hasCurrentAudioEnded } from "../src/services/geminiService";
import { getPlaybackStatus, retryPlayback } from "../src/services/audioPlayback";
import { shouldHoldSpeechPresentation, SPEECH_LOAD_TIMEOUT_MS, SPEECH_PRESENTATION_TIMEOUT_MS } from "../src/services/speechTiming";

test("speech presentation waits for delayed audio and long speech, but not failure, mute or completion", () => {
  assert.equal(shouldHoldSpeechPresentation("loading", false, false, true, 10_000, 5), true);
  assert.equal(shouldHoldSpeechPresentation("loading", false, false, true, 10_000, 1), true);
  assert.equal(shouldHoldSpeechPresentation("loading", false, false, true, SPEECH_LOAD_TIMEOUT_MS, 5), false);
  for (const status of ["playing", "device-playing"] as const) {
    assert.equal(shouldHoldSpeechPresentation(status, true, false, true, 20_000, 1), true);
    assert.equal(shouldHoldSpeechPresentation(status, true, false, true, SPEECH_PRESENTATION_TIMEOUT_MS, 1), false);
    assert.equal(shouldHoldSpeechPresentation(status, true, true, true, 20_000, 1), false);
    assert.equal(shouldHoldSpeechPresentation(status, true, false, false, 20_000, 1), false);
  }
  for (const status of ["blocked", "unavailable", "idle"] as const) {
    assert.equal(shouldHoldSpeechPresentation(status, false, false, true, 100, 1), false);
  }
});

test("missing recordings use matching device speech; mute, language and autoplay remain enforced", async () => {
  const originals = Object.getOwnPropertyDescriptors(globalThis);
  const spoken: any[] = [];
  let currentAudio: any;
  let blocked = false;
  class FakeAudio {
    src = ""; paused = true; ended = false; currentTime = 0; duration = NaN;
    onplaying: any; ontimeupdate: any; onended: any; onerror: any; onloadedmetadata: any;
    constructor() { currentAudio = this; }
    play() {
      if (blocked) return Promise.reject(new DOMException("Gesture required", "NotAllowedError"));
      this.paused = false; this.currentTime = 0.03; this.onplaying?.();
      return Promise.resolve();
    }
    pause() { this.paused = true; }
    load() {}
    removeAttribute() { this.src = ""; }
  }
  class FakeUtterance {
    text: string; lang = ""; voice: any; onstart: any; onend: any; onerror: any;
    constructor(text: string) { this.text = text; }
  }
  const engine = {
    paused: false, cancelled: 0,
    getVoices: () => [{ lang: "ro-RO", localService: true }],
    cancel() { this.cancelled++; },
    speak(u: any) { spoken.push(u); u.onstart?.(); },
    addEventListener() {}, removeEventListener() {},
  };
  for (const [key, value] of Object.entries({
    window: { speechSynthesis: engine }, document: { hidden: false },
    Audio: FakeAudio, SpeechSynthesisUtterance: FakeUtterance,
  })) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  try {
    await speakGeminiText("Un indiciu nou", "ro", "ro-RO");
    await Promise.resolve();
    const staleError = currentAudio.onerror;
    currentAudio.onerror();
    assert.equal(spoken.length, 1);
    assert.equal(spoken[0].text, "Un indiciu nou");
    assert.equal(spoken[0].lang, "ro-RO");
    assert.equal(getPlaybackStatus(), "device-playing");
    assert.equal(isCurrentAudioActivelyPlaying(), true);
    spoken[0].onend();
    assert.equal(hasCurrentAudioEnded(), true);
    assert.equal(getPlaybackStatus(), "idle");

    await speakGeminiText("Un autre indice", "fr", "fr-FR");
    await Promise.resolve();
    staleError();
    assert.equal(spoken.length, 1, "stale requests must not speak");
    currentAudio.onerror();
    assert.equal(spoken.length, 1, "never substitute Romanian for unavailable French");
    assert.equal(getPlaybackStatus(), "unavailable");

    blocked = true;
    await speakGeminiText("Voce blocată", "ro", "ro-RO");
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(getPlaybackStatus(), "blocked");
    assert.equal(spoken.length, 1, "autoplay rejection must not silently bypass the gesture");
    blocked = false;
    retryPlayback();
    await Promise.resolve();
    currentAudio.onerror();
    assert.equal(spoken.length, 2);
    stopGeminiSpeech();
    assert.equal(getPlaybackStatus(), "idle");
    assert.equal(isCurrentAudioActivelyPlaying(), false);
    assert.ok(engine.cancelled > 0);
  } finally {
    stopGeminiSpeech();
    for (const key of ["window", "document", "Audio", "SpeechSynthesisUtterance"]) {
      if (originals[key]) Object.defineProperty(globalThis, key, originals[key]);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
