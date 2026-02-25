import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import translationPT from './locales/pt.json';
import translationEN from './locales/en.json';
import translationID from './locales/id.json';

const resources = {
    pt: {
        translation: translationPT
    },
    en: {
        translation: translationEN
    },
    id: {
        translation: translationID
    }
};

i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        resources,
        fallbackLng: 'en', // default fallback
        supportedLngs: ['pt', 'en', 'id'],
        interpolation: {
            escapeValue: false // react already safes from xss
        },
        detection: {
            order: ['localStorage', 'navigator'],
            caches: ['localStorage'] // cache user language on
        }
    });

export default i18n;
