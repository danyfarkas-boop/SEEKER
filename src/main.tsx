/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import {StrictMode, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './preview-bootstrap';
import App from './App.tsx';
import './index.css';
import {getLanguageDownloadMessages, SUPPORTED_LANGUAGES} from './i18n';
import {isLocale, loadLocale} from './locales/text';

const requestedLanguage = new URLSearchParams(window.location.search).get('lang')
  || window.localStorage.getItem('babel_seeker_lang')
  || 'ro';
const startupLanguage = isLocale(requestedLanguage) ? requestedLanguage : 'ro';
const root = createRoot(document.getElementById('root')!);

function renderGame() {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

function StartupCatalogError({language}: {language: string}) {
  const [retrying, setRetrying] = useState(false);
  const messages = getLanguageDownloadMessages(language);
  const direction = SUPPORTED_LANGUAGES.find(option => option.code === language)?.dir;

  async function retry() {
    if (retrying) return;
    setRetrying(true);
    try {
      await loadLocale(language);
      renderGame();
    } catch (error) {
      console.error('Unable to load the selected language catalog:', error);
      setRetrying(false);
    }
  }

  return (
    <main
      dir={direction}
      role="alert"
      className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-center text-white"
    >
      <div className="flex max-w-lg flex-col items-center gap-6">
        <p className="text-lg">{messages.error}</p>
        <button
          type="button"
          onClick={() => void retry()}
          disabled={retrying}
          aria-busy={retrying}
          className="rounded-xl bg-cyan-400 px-6 py-3 font-bold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-wait disabled:opacity-60"
        >
          {messages.retry}
        </button>
      </div>
    </main>
  );
}

void loadLocale(startupLanguage).then(
  renderGame,
  (error: unknown) => {
    console.error('Unable to load the selected language catalog:', error);
    root.render(<StartupCatalogError language={startupLanguage} />);
  },
);
