import React from 'react';
import {Send, Trash2, Volume2} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {isSupabaseConfigured} from '../services/historyService';
import type {HistoryEntry} from '../types/app';

interface HistoryScreenProps {
  items: HistoryEntry[];
  onReadItem: (index: number) => void;
  onUseItem: (entry: HistoryEntry) => void;
  onDeleteItem: (id: string) => void;
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  items,
  onReadItem,
  onUseItem,
  onDeleteItem,
}) => {
  const {t} = useTranslation();
  const cloudEnabled = isSupabaseConfigured();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 px-4 py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-[var(--text-secondary)]">
          {cloudEnabled ? t('historySyncedSupabase') : t('historyLocalOnly')}
        </p>
        <p className="text-sm text-[var(--text-muted)]">{t('historyVoiceTip')}</p>
      </div>

      {items.length === 0 ? (
        <section className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="text-lg font-medium text-[var(--text-secondary)]">
            {t('historyEmpty')}
          </p>
        </section>
      ) : (
        <ol className="space-y-4" aria-label={t('historyTitle')}>
          {items.map((entry, idx) => {
            const itemNumber = idx + 1;
            const dateLabel = new Date(entry.createdAt).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <li
                key={entry.id}
                className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-sm text-[var(--text-secondary)]">
                    <span className="font-mono-tabular font-bold text-[var(--accent-bg)]">
                      {t('itemLabel', {index: itemNumber})}
                    </span>
                    <span>
                      {entry.source}
                      <span aria-hidden="true"> · </span>
                      {dateLabel}
                    </span>
                  </div>
                  <p className="text-lg font-medium leading-relaxed text-[var(--text-primary)] break-words">
                    {entry.content}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => onReadItem(itemNumber)}
                    className="flex min-h-[64px] items-center justify-center gap-2 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-base font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                  >
                    <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{t('readItemBtn')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onUseItem(entry)}
                    className="flex min-h-[64px] items-center justify-center gap-2 rounded-xl bg-[var(--accent-bg)] px-4 py-3 text-base font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-bg-hover)]"
                  >
                    <Send className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{t('useItemBtn')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteItem(entry.id)}
                    className="flex min-h-[64px] items-center justify-center gap-2 rounded-xl border-2 border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-base font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                  >
                    <Trash2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{t('deleteItemBtn')}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
};
