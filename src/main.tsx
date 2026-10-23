/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import {createElement, StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import './preview-bootstrap';
import App from './App.tsx';
import './index.css';
import {isLocale, loadLocale} from './locales/text';

const requestedLanguage = new URLSearchParams(window.location.search).get('lang')
  || window.localStorage.getItem('babel_seeker_lang')
  || 'ro';
const startupLanguage = isLocale(requestedLanguage) ? requestedLanguage : 'ro';
const root = createRoot(document.getElementById('root')!);

void loadLocale(startupLanguage).then(
  () => root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
  (error: unknown) => {
    console.error('Unable to load the selected language catalog:', error);
    root.render(createElement(
      'main',
      { className: 'flex min-h-screen items-center justify-center bg-slate-950 p-6 text-center text-white' },
      'Nu s-a putut încărca limba selectată. Verifică conexiunea și reîncarcă pagina.',
    ));
  },
);
