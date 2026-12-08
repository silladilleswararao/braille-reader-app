import React from 'react';
import {ClipboardPaste, Mic, MicOff, Send, Trash2, Volume2} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {countWords} from '../utils/text';

interface TypeScreenProps {
  text: string;
  isDictating: boolean;
  onTextChange: (value: string) => void;
  onPaste: () => void;
  onToggleDictation: () => void;
  onReadText: () => void;
  onClear: () => void;
  onGoToBraille: () => void;
}

export const TypeScreen: React.FC<TypeScreenProps> = ({
  text,
  isDictating,
  onTextChange,
  onPaste,
  onToggleDictation,
  onReadText,
  onClear,
  onGoToBraille,
}) => {
  const {t} = useTranslation();
  const words = countWords(text);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 px-4 py-5">
      <section aria-label={t('typeTitle')} className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <label
            htmlFor="braille-text-input"
            className="text-lg font-bold text-[var(--text-primary)]"
          >
            {t('typeTitle')}
          </label>
          <span className="font-mono-tabular text-sm font-medium text-[var(--text-secondary)]">
            {t('wordCount', {count: words})}
          </span>
        </div>

        <textarea
          id="braille-text-input"
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          rows={7}
          placeholder={t('typePlaceholder')}
          aria-describedby="type-hint"
          className="min-h-[200px] w-full rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-input)] p-5 text-xl leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-bg)]"
        />
        <p id="type-hint" className="text-sm text-[var(--text-secondary)]">
          {isDictating ? t('dictationStarted') : t('typeHint')}
        </p>
      </section>

      <section aria-label="Text actions" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={onPaste}
          className="flex min-h-[68px] items-center justify-center gap-3 rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-4 text-lg font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)]"
        >
          <ClipboardPaste className="h-6 w-6 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
          <span>{t('pasteBtn')}</span>
        </button>

        <button
          type="button"
          onClick={onToggleDictation}
          aria-pressed={isDictating}
          className="flex min-h-[68px] items-center justify-center gap-3 rounded-2xl border-2 px-5 py-4 text-lg font-bold transition-colors"
          style={{
            backgroundColor: isDictating ? 'var(--accent-bg)' : 'var(--bg-surface)',
            color: isDictating ? 'var(--accent-fg)' : 'var(--text-primary)',
            borderColor: isDictating ? 'var(--accent-bg)' : 'var(--border-strong)',
          }}
        >
          {isDictating ? (
            <MicOff className="h-6 w-6 shrink-0" aria-hidden="true" />
          ) : (
            <Mic className="h-6 w-6 shrink-0 text-[var(--accent-bg)]" aria-hidden="true" />
          )}
          <span>{isDictating ? t('stopDictationBtn') : t('dictateBtn')}</span>
        </button>

        <button
          type="button"
          onClick={onReadText}
          className="flex min-h-[68px] items-center justify-center gap-3 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 text-lg font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)]"
        >
          <Volume2 className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span>{t('readTextBtn')}</span>
        </button>

        <button
          type="button"
          onClick={onClear}
          className="flex min-h-[68px] items-center justify-center gap-3 rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 text-lg font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)]"
        >
          <Trash2 className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span>{t('clearBtn')}</span>
        </button>
      </section>

      <button
        type="button"
        onClick={onGoToBraille}
        className="flex min-h-[72px] w-full items-center justify-center gap-3 rounded-2xl bg-[var(--accent-bg)] px-6 py-4 text-xl font-extrabold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-bg-hover)]"
      >
        <Send className="h-6 w-6 shrink-0" aria-hidden="true" />
        <span>{t('sendToBrailleBtn')}</span>
      </button>
    </div>
  );
};
