import React from 'react';
import {Check} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {LANGUAGES} from '../config/languages';
import type {LanguageCode} from '../types/app';

interface LanguageScreenProps {
  currentLanguage: LanguageCode;
  onSelectLanguage: (code: LanguageCode) => void;
}

export const LanguageScreen: React.FC<LanguageScreenProps> = ({
  currentLanguage,
  onSelectLanguage,
}) => {
  const {t} = useTranslation();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 px-4 py-5">
      <p className="text-base text-[var(--text-secondary)]">
        {t('languageScreenSubtitle')}
      </p>

      <div
        role="radiogroup"
        aria-label={t('languageScreenTitle')}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {LANGUAGES.map((lang) => {
          const isSelected = lang.code === currentLanguage;
          return (
            <button
              key={lang.code}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`${lang.name} (${lang.englishName})${isSelected ? ', selected' : ''}`}
              onClick={() => onSelectLanguage(lang.code)}
              className="flex min-h-[76px] w-full items-center justify-between gap-4 rounded-2xl border-2 px-6 py-4 text-left transition-colors"
              style={{
                backgroundColor: isSelected ? 'var(--accent-bg)' : 'var(--bg-surface)',
                color: isSelected ? 'var(--accent-fg)' : 'var(--text-primary)',
                borderColor: isSelected ? 'var(--accent-bg)' : 'var(--border-strong)',
              }}
            >
              <span className="min-w-0">
                <span className="block text-xl font-extrabold leading-snug">
                  {lang.name}
                </span>
                {lang.name !== lang.englishName && (
                  <span className="mt-0.5 block text-sm font-medium opacity-80">
                    {lang.englishName}
                  </span>
                )}
              </span>

              {isSelected && (
                <Check className="h-7 w-7 shrink-0" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
