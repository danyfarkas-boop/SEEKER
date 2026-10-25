import { createHash } from "node:crypto";
import { BETA_MESSAGES } from "./beta-messages";

// Only this small public catalog is embedded, never the authenticated game.
// Escape script delimiters even if a future translation contains HTML.
const catalog = JSON.stringify(BETA_MESSAGES).replace(/</g, "\\u003c")
  .replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
export const betaLanguageScript = `(() => {
  const messages = ${catalog};
  const gate = document.querySelector(".beta-gate");
  const form = gate.querySelector('form[method="get"]');
  const select = form.querySelector("select");
  const submittedLanguage = gate.querySelector('input[type="hidden"][name="lang"]');
  const apply = form.querySelector("button");
  const error = gate.querySelector(".beta-error");
  const notice = gate.querySelector(".beta-language-notice");
  const started = performance.now();
  const retry = Number(error?.dataset.retrySeconds || 0);
  const fields = {
    ".beta-subtitle": "title", ".beta-language-label": "language",
    ".beta-instructions": "instructions", ".beta-password-label": "password",
    ".beta-enter": "enter", ".beta-note": "note", ".beta-apply": "apply"
  };
  function update() {
    const language = Object.hasOwn(messages, select.value) ? select.value : "en";
    const text = messages[language];
    select.value = submittedLanguage.value = language;
    document.documentElement.lang = language;
    document.documentElement.dir = gate.dir = language === "ar" || language === "he" ? "rtl" : "ltr";
    document.title = "BabelSeeker — " + text.title;
    for (const [selector, key] of Object.entries(fields)) {
      gate.querySelector(selector).textContent = text[key];
    }
    if (error) {
      const seconds = Math.max(0, Math.ceil(retry - (performance.now() - started) / 1000));
      error.textContent = error.dataset.status === "429"
        ? text.throttled + " " + text.waitTime.replace("{seconds}", String(seconds))
        : text.incorrect;
    }
    // Synchronous writes cannot finish out of order. The URL is also a reload
    // fallback when cookies are disabled, and supersedes an older ?lang value.
    let savedUrl = false, savedCookie = false;
    const url = new URL(location.href);
    url.searchParams.delete("lang");
    url.searchParams.set("lang", language);
    try {
      history.replaceState(null, "", url);
      savedUrl = true;
    } catch { /* Keep a usable explicit GET fallback if history is unavailable. */ }
    try {
      document.cookie = "babelseeker_beta_language=" + language +
        "; Path=" + new URL(form.action).pathname + "; Max-Age=31536000; SameSite=Lax" +
        (gate.dataset.secureCookie === "true" ? "; Secure" : "");
      savedCookie = document.cookie.split(";").some(part =>
        part.trim() === "babelseeker_beta_language=" + language);
    } catch { /* The URL still persists the choice if cookie writes are denied. */ }
    const staleQuery = !savedUrl && new URL(location.href).searchParams.has("lang");
    const needsApply = !savedUrl && (!savedCookie || staleQuery);
    apply.hidden = notice.hidden = !needsApply;
    notice.textContent = needsApply ? text.apply : "";
    gate.dispatchEvent(new Event("beta:languagechange"));
  }
  select.addEventListener("change", update);
  // Handle native browser form restoration, including back/forward navigation.
  window.addEventListener("pageshow", () => {
    if (select.value !== document.documentElement.lang) update();
  });
  apply.hidden = true;
})();`;
export const betaLanguageScriptHash = createHash("sha256").update(betaLanguageScript).digest("base64");
