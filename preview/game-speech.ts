import crypto from "node:crypto";
import { SUPPORTED_LANGUAGES } from "../src/i18n";

// Capture the native client before the legacy server disables outbound fetch.
const providerFetch = globalThis.fetch.bind(globalThis);
export const GAME_SPEECH_MODEL = "gemini-3.8-flash-tts";
export class SpeechFailure extends Error {
  constructor(public status: number, public code: string) { super(code); }
}

export const milestoneSpeech: Record<string, string> = {
  ro: "Am terminat 10 runde împreună! Continuăm jocul sau vrei să schimbăm categoria?",
  en: "We finished 10 rounds together! Shall we continue playing or change the category?",
  es: "¡Hemos completado 10 rondas juntos! ¿Seguimos jugando o cambiamos de categoría?",
  fr: "Nous avons terminé 10 manches ensemble ! On continue à jouer ou on change de catégorie ?",
  de: "Wir haben zusammen 10 Runden geschafft! Spielen wir weiter oder wechseln wir die Kategorie?",
  it: "Abbiamo completato 10 round insieme! Continuiamo a giocare o cambiamo categoria?",
  pt: "Completámos 10 rondas juntos! Continuamos a jogar ou mudamos de categoria?",
  hu: "Együtt teljesítettünk 10 kört! Folytassuk a játékot, vagy váltsunk kategóriát?",
  pl: "Ukończyliśmy razem 10 rund! Gramy dalej czy zmieniamy kategorię?",
  nl: "We hebben samen 10 rondes voltooid! Spelen we verder of veranderen we van categorie?",
  tr: "Birlikte 10 tur tamamladık! Oyuna devam mı edelim, kategoriyi mi değiştirelim?",
  el: "Ολοκληρώσαμε μαζί 10 γύρους! Συνεχίζουμε το παιχνίδι ή αλλάζουμε κατηγορία;",
  ru: "Мы вместе завершили 10 раундов! Продолжим игру или сменим категорию?",
  uk: "Ми разом завершили 10 раундів! Продовжимо гру чи змінимо категорію?",
  ar: "أكملنا عشر جولات معًا! هل نواصل اللعب أم نغيّر الفئة؟",
  he: "סיימנו יחד עשרה סיבובים! נמשיך לשחק או נחליף קטגוריה?",
  hi: "हमने साथ मिलकर दस राउंड पूरे कर लिए! खेल जारी रखें या श्रेणी बदलें?",
  zh: "我们一起完成了十轮！继续游戏还是换个类别？",
  ja: "一緒に十ラウンドを終えたよ！ゲームを続ける？それともカテゴリーを変える？",
  ko: "함께 열 라운드를 마쳤어요! 계속할까요, 아니면 카테고리를 바꿀까요?",
  sv: "Vi har klarat 10 rundor tillsammans! Ska vi fortsätta spela eller byta kategori?",
  cs: "Společně jsme dokončili 10 kol! Budeme hrát dál, nebo změníme kategorii?",
  bg: "Завършихме 10 рунда заедно! Продължаваме ли играта, или сменяме категорията?",
  sr: "Завршили смо 10 рунди заједно! Настављамо игру или мењамо категорију?",
};

export function validateSpeech(text: string, language: string) {
  if (!SUPPORTED_LANGUAGES.some(item => item.code === language)) {
    throw new SpeechFailure(400, "UNSUPPORTED_LANGUAGE");
  }
  if (!text.trim() || text.length > 4000) throw new SpeechFailure(400, "INVALID_SPEECH_TEXT");
}

export function createGameSpeech(options: {
  apiKey?: string; fetch?: typeof fetch; maxCalls?: number; now?: () => number;
}) {
  const fetchProvider = options.fetch ?? providerFetch;
  const now = options.now ?? Date.now;
  const cache = new Map<string, Buffer>();
  const pending = new Map<string, Promise<{ buffer: Buffer; mimeType: string }>>();
  const failures = new Map<string, { until: number; status: number; code: string }>();
  let bytes = 0;
  let windowStart = now();
  let calls = 0;
  return async function speak(text: string, language: string) {
    validateSpeech(text, language);
    const clean = text.trim();
    const key = crypto.createHash("sha256").update(`${language}:${clean}`).digest("hex");
    const hit = cache.get(key);
    if (hit) return { buffer: hit, mimeType: "audio/wav" };
    if (!options.apiKey) throw new SpeechFailure(503, "GAME_SPEECH_NOT_CONFIGURED");
    const failed = failures.get(key);
    if (failed && failed.until > now()) throw new SpeechFailure(failed.status, failed.code);
    if (pending.has(key)) return pending.get(key)!;
    if (now() - windowStart >= 3_600_000) { windowStart = now(); calls = 0; }
    if (pending.size >= 3 || calls >= (options.maxCalls ?? 240)) {
      throw new SpeechFailure(429, "GAME_SPEECH_LIMIT");
    }
    calls++;
    const job = (async () => {
      try {
        const response = await fetchProvider("https://generativelanguage.googleapis.com/v1beta/interactions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": options.apiKey! },
          signal: AbortSignal.timeout(25_000),
          body: JSON.stringify({
            model: GAME_SPEECH_MODEL,
            store: false,
            input: [{ type: "user_input", content: [{
              type: "text", text: clean,
              annotations: [{ type: "speech_metadata", style: "cheerful and friendly" }],
            }] }],
            response_format: { type: "audio", mime_type: "audio/wav" },
            generation_config: { speech_config: [{ voice: "Zephyr" }] },
          }),
        });
        if (!response.ok) {
          await response.body?.cancel();
          throw new SpeechFailure(response.status === 429 ? 429 : 503,
            response.status === 429 ? "GAME_SPEECH_QUOTA" : "GAME_SPEECH_PROVIDER_UNAVAILABLE");
        }
        // Bound the encoded response as well as the decoded cache.
        const reader = response.body?.getReader();
        if (!reader) throw new SpeechFailure(502, "GAME_SPEECH_INVALID_AUDIO");
        const chunks: Uint8Array[] = [];
        let size = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 12_000_000) {
            await reader.cancel();
            throw new SpeechFailure(502, "GAME_SPEECH_TOO_LARGE");
          }
          chunks.push(value);
        }
        const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        const audio = data.status === "completed" && data.steps?.flatMap((step: any) =>
          step.type === "model_output" ? step.content ?? [] : [])
          .filter((part: any) => part.type === "audio");
        if (!audio || audio.length !== 1 || audio[0].mime_type !== "audio/wav" ||
            typeof audio[0].data !== "string") throw new SpeechFailure(502, "GAME_SPEECH_INVALID_AUDIO");
        const buffer = Buffer.from(audio[0].data, "base64");
        if (buffer.length < 44 || buffer.length > 8_000_000 ||
            buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WAVE" ||
            buffer.readUInt32LE(4) + 8 !== buffer.length) {
          throw new SpeechFailure(502, "GAME_SPEECH_INVALID_AUDIO");
        }
        while (cache.size && (cache.size >= 64 || bytes + buffer.length > 16_000_000)) {
          const oldest = cache.keys().next().value!;
          bytes -= cache.get(oldest)!.length;
          cache.delete(oldest);
        }
        cache.set(key, buffer);
        bytes += buffer.length;
        failures.delete(key);
        return { buffer, mimeType: "audio/wav" };
      } catch (error) {
        const failure = error instanceof SpeechFailure ? error : new SpeechFailure(503, "GAME_SPEECH_UNAVAILABLE");
        if (failures.size >= 100) failures.delete(failures.keys().next().value!);
        failures.set(key, { until: now() + 15_000, status: failure.status, code: failure.code });
        throw failure;
      }
    })();
    pending.set(key, job);
    try { return await job; } finally { pending.delete(key); }
  };
}
