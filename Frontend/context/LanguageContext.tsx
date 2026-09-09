import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import * as Haptics from 'expo-haptics';
import { translations, Language, TranslationDictionary } from '@/constants/translations';

export type { Language, TranslationDictionary };

const LANGUAGE_STORAGE_KEY = 'user_preferred_language';

interface LanguageContextType {
  language: Language;
  lang: Language;
  isRTL: boolean;
  isHe: boolean;
  t: TranslationDictionary;
  toggleLanguage: () => Promise<void>;
  setLanguage: (lang: Language) => Promise<void>;
  setLang: (lang: Language) => Promise<void>;
  textAlign: 'left' | 'right';
  flexDirection: 'row' | 'row-reverse';
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Default language is English ('en')
  const [language, setLanguageState] = useState<Language>('en');

  // Load saved language preference on mount
  useEffect(() => {
    async function loadLanguage() {
      try {
        const savedLang = await SecureStore.getItemAsync(LANGUAGE_STORAGE_KEY);
        if (savedLang === 'en' || savedLang === 'he') {
          setLanguageState(savedLang);
        }
      } catch (err) {
        console.warn('Failed to load saved language from SecureStore:', err);
      }
    }
    loadLanguage();
  }, []);

  const setLanguage = async (newLang: Language) => {
    setLanguageState(newLang);
    try {
      await SecureStore.setItemAsync(LANGUAGE_STORAGE_KEY, newLang);
    } catch (err) {
      console.warn('Failed to save language to SecureStore:', err);
    }
  };

  const toggleLanguage = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      // Haptics optional
    }
    const nextLang: Language = language === 'en' ? 'he' : 'en';
    await setLanguage(nextLang);
  };

  const isRTL = language === 'he';
  const textAlign: 'left' | 'right' = isRTL ? 'right' : 'left';
  const flexDirection: 'row' | 'row-reverse' = isRTL ? 'row-reverse' : 'row';

  return (
    <LanguageContext.Provider
      value={{
        language,
        lang: language,
        isRTL,
        isHe: isRTL,
        t: translations[language],
        toggleLanguage,
        setLanguage,
        setLang: setLanguage,
        textAlign,
        flexDirection,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
