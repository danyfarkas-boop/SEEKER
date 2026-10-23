import { createContext } from 'react';

// This context is deliberately independent of accounts and of Babel.Travel.
export const TextLocaleContext = createContext('ro');
export const TranslationEnabledContext = createContext(true);
