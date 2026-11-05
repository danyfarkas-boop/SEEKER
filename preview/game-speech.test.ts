import assert from "node:assert/strict";
import test from "node:test";
import { createGameSpeech, GAME_SPEECH_MODEL, milestoneSpeech, SpeechFailure } from "./game-speech";
import { SUPPORTED_LANGUAGES, getSourceTranslations } from "../src/i18n";

function wave() {
  const wav = Buffer.alloc(244);
  wav.write("RIFF"); wav.writeUInt32LE(wav.length - 8, 4); wav.write("WAVE", 8);
  wav.write("fmt ", 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22); wav.writeUInt32LE(24000, 24);
  wav.writeUInt32LE(48000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write("data", 36); wav.writeUInt32LE(200, 40);
  return wav;
}
function audioResponse(wav = wave(), status = "completed") {
  return Response.json({ status, steps: [{
    type: "model_output", content: [{ type: "audio", mime_type: "audio/wav", data: wav.toString("base64") }],
  }] });
}

test("all 24 selected languages generate the exact native transcript with Zephyr; no device voices required", async () => {
  const calls: any[] = [];
  const speak = createGameSpeech({ apiKey: "isolated-test-key", fetch: async (url, init) => {
    assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/interactions");
    assert.equal((init?.headers as any)["x-goog-api-key"], "isolated-test-key");
    calls.push(JSON.parse(String(init?.body)));
    return audioResponse();
  } });
  for (const language of SUPPORTED_LANGUAGES) {
    assert.ok(milestoneSpeech[language.code]);
    const result = await speak(milestoneSpeech[language.code], language.code);
    assert.equal(result.mimeType, "audio/wav");
    assert.deepEqual(result.buffer, wave());
    const call = calls.at(-1);
    assert.equal(call.model, GAME_SPEECH_MODEL);
    assert.equal(call.store, false);
    assert.equal(call.input[0].content[0].text, milestoneSpeech[language.code]);
    assert.equal(call.generation_config.speech_config[0].voice, "Zephyr");
    assert.equal(call.response_format.mime_type, "audio/wav");
  }
  assert.equal(calls.length, 24);
});

test("server introduction transcripts are native source strings, not unloaded browser-catalog English fallbacks", () => {
  const english = getSourceTranslations("en").zapiCategoriesPresentationSpeech;
  for (const language of SUPPORTED_LANGUAGES) {
    const text = getSourceTranslations(language.code).zapiCategoriesPresentationSpeech;
    assert.ok(text.trim());
    assert.ok(text.length <= 4000);
    if (language.code !== "en") assert.notEqual(text, english, language.code);
  }
});

test("cache and concurrent deduplication avoid charges; selected language is part of the key", async () => {
  let calls = 0;
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  const speak = createGameSpeech({ apiKey: "test", fetch: async () => {
    calls++; await wait; return audioResponse();
  } });
  const first = speak("ZAPI", "ro");
  const duplicate = speak("ZAPI", "ro");
  release();
  await Promise.all([first, duplicate]);
  await speak("ZAPI", "ro");
  assert.equal(calls, 1);
  await speak("ZAPI", "fr");
  assert.equal(calls, 2);
});

test("invalid language, oversized/empty text and absent game key never reach the provider", async () => {
  let calls = 0;
  const fetch: typeof globalThis.fetch = async () => { calls++; return audioResponse(); };
  for (const [text, lang] of [["", "ro"], ["x".repeat(4001), "ro"], ["Hi", "../../en"], ["Hi", "xx"]]) {
    await assert.rejects(createGameSpeech({ apiKey: "test", fetch })(text, lang),
      (error: unknown) => error instanceof SpeechFailure && error.status === 400);
  }
  await assert.rejects(createGameSpeech({ fetch })("Hello", "en"),
    /GAME_SPEECH_NOT_CONFIGURED/);
  assert.equal(calls, 0);
});

test("quota, provider denial, timeout, incomplete and invalid audio fail explicitly and privately", async () => {
  const cases = [
    { fetch: async () => Response.json({ error: "private-provider-message" }, { status: 403 }), code: "GAME_SPEECH_PROVIDER_UNAVAILABLE" },
    { fetch: async () => new Response("", { status: 429 }), code: "GAME_SPEECH_QUOTA" },
    { fetch: async () => { throw new DOMException("private-timeout", "TimeoutError"); }, code: "GAME_SPEECH_UNAVAILABLE" },
    { fetch: async () => audioResponse(wave(), "in_progress"), code: "GAME_SPEECH_INVALID_AUDIO" },
    { fetch: async () => audioResponse(Buffer.from("not audio")), code: "GAME_SPEECH_INVALID_AUDIO" },
    { fetch: async () => audioResponse(wave().subarray(0, 60)), code: "GAME_SPEECH_INVALID_AUDIO" },
  ];
  for (const item of cases) {
    let calls = 0;
    const speak = createGameSpeech({ apiKey: "test", fetch: async () => { calls++; return item.fetch(); } });
    for (let i = 0; i < 2; i++) {
      await assert.rejects(speak("Test", "en"), (error: unknown) =>
        error instanceof SpeechFailure && error.code === item.code && !error.message.includes("private"));
    }
    assert.equal(calls, 1, "temporarily cache failures rather than flooding the provider");
  }
});

test("hourly budget is bounded, cache hits remain playable and transient failures can recover", async () => {
  let now = 1;
  let calls = 0;
  const speak = createGameSpeech({ apiKey: "test", now: () => now, maxCalls: 2, fetch: async () => {
    calls++;
    return calls === 1 ? new Response("", { status: 503 }) : audioResponse();
  } });
  await assert.rejects(speak("Hello", "en"), /GAME_SPEECH_PROVIDER_UNAVAILABLE/);
  now += 15_001;
  await speak("Hello", "en");
  await speak("Hello", "en");
  await assert.rejects(speak("Another", "en"), /GAME_SPEECH_LIMIT/);
  assert.equal(calls, 2);
  now += 3_600_001;
  await speak("Another", "en");
  assert.equal(calls, 3);
});
