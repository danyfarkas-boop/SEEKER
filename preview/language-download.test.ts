import assert from "node:assert/strict";
import test from "node:test";
import { LANGUAGE_DOWNLOAD_MESSAGES, SUPPORTED_LANGUAGES } from "../src/i18n";

test("every supported language has localized language-download error and retry copy", () => {
  assert.deepEqual(
    Object.keys(LANGUAGE_DOWNLOAD_MESSAGES).sort(),
    SUPPORTED_LANGUAGES.map(language => language.code).sort(),
  );

  for (const language of SUPPORTED_LANGUAGES) {
    const messages = LANGUAGE_DOWNLOAD_MESSAGES[language.code];
    assert.ok(messages.error.trim(), `${language.code} has an error message`);
    assert.ok(messages.retry.trim(), `${language.code} has retry copy`);
    assert.equal(language.dir === "rtl", ["ar", "he"].includes(language.code));
  }
});
