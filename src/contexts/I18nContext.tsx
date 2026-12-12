import React, { createContext, useContext, useEffect, useState } from 'react';
import { STATUS_TRANSLATIONS, translations, type Lang } from '../locales/translations';

interface I18nContextValue {
  lang: Lang;
  dir: 'rtl' | 'ltr';
  setLang: (next: Lang) => void;
  toggleLang: () => void;
  t: (typeof translations)[Lang];
  pick: (ar: string | null | undefined, en: string | null | undefined) => string;
  statusLabel: (status: string) => string;
  formatCurrency: (amount: number) => string;
  formatDate: (iso: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem('sal7lyy_lang');
      if (saved === 'ar' || saved === 'en') return saved;
      const nav = (navigator.language || 'ar').toLowerCase();
      return nav.startsWith('en') ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });

  const dir: 'rtl' | 'ltr' = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const setLang = (next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem('sal7lyy_lang', next);
    } catch {
      // ignore
    }
  };

  const toggleLang = () => setLang(lang === 'ar' ? 'en' : 'ar');

  const pick = (ar: string | null | undefined, en: string | null | undefined) => {
    if (lang === 'ar') return ar || en || '';
    return en || ar || '';
  };

  const statusLabel = (status: string) => {
    const entry = STATUS_TRANSLATIONS[status];
    if (!entry) return status;
    return lang === 'ar' ? entry.ar : entry.en;
  };

  const formatCurrency = (amount: number) => {
    const formatted = new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-EG', {
      maximumFractionDigits: 0,
    }).format(amount || 0);
    return lang === 'ar' ? `${formatted} ج.م` : `${formatted} EGP`;
  };

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <I18nContext.Provider
      value={{
        lang,
        dir,
        setLang,
        toggleLang,
        t: translations[lang],
        pick,
        statusLabel,
        formatCurrency,
        formatDate,
      }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
