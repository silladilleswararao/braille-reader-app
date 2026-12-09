import React from 'react';
import {useTranslation} from 'react-i18next';
import {describeActiveDots} from '../braille/brailleEngine';
import type {DevicePlaybackState} from '../config/protocol';
import type {BrailleCell} from '../types/app';

interface BrailleDotGridProps {
  cells: BrailleCell[];
  activeIndex: number;
  deviceTotal?: number | null;
  deviceState?: DevicePlaybackState;
  onSelectCell: (index: number) => void;
}

/**
 * Standard 6-dot Braille geometry:
 * Left column:  Dot 1 (top), Dot 2 (middle), Dot 3 (bottom)
 * Right column: Dot 4 (top), Dot 5 (middle), Dot 6 (bottom)
 */
const DOT_LAYOUT: Array<{dotNumber: number; dotIndex: number}> = [
  {dotNumber: 1, dotIndex: 0},
  {dotNumber: 4, dotIndex: 3},
  {dotNumber: 2, dotIndex: 1},
  {dotNumber: 5, dotIndex: 4},
  {dotNumber: 3, dotIndex: 2},
  {dotNumber: 6, dotIndex: 5},
];

export const BrailleDotGrid: React.FC<BrailleDotGridProps> = ({
  cells,
  activeIndex,
  deviceTotal,
  deviceState,
  onSelectCell,
}) => {
  const {t} = useTranslation();

  if (cells.length === 0) {
    return null;
  }

  const safeIndex = Math.max(0, Math.min(activeIndex, cells.length - 1));
  const activeCell = cells[safeIndex];
  const displayTotal = deviceTotal && deviceTotal > 0 ? deviceTotal : cells.length;
  const displayCurrent = Math.min(safeIndex + 1, displayTotal);
  const hexByte = `0x${activeCell.byte.toString(16).toUpperCase().padStart(2, '0')}`;

  return (
    <section
      aria-label="Single-cell Braille display"
      className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
    >
      {/* Large single-cell 6-dot pattern */}
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col items-center gap-6 sm:flex-row">
          <div
            role="img"
            aria-label={`${t('characterOf', {current: displayCurrent, total: displayTotal})}. ${activeCell.label}. ${describeActiveDots(activeCell.byte)}`}
            className="grid grid-cols-2 gap-4 rounded-3xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] p-6 shrink-0"
          >
            {DOT_LAYOUT.map(({dotNumber, dotIndex}) => {
              const raised = activeCell.dots[dotIndex];
              return (
                <div
                  key={dotNumber}
                  className="flex h-14 w-14 items-center justify-center rounded-full border-2 transition-transform duration-150"
                  style={{
                    backgroundColor: raised ? 'var(--dot-raised)' : 'var(--dot-flat)',
                    borderColor: raised ? 'var(--dot-raised)' : 'var(--dot-flat-border)',
                  }}
                >
                  <span
                    className="font-mono-tabular text-base font-extrabold"
                    style={{
                      color: raised ? 'var(--accent-fg)' : 'var(--text-muted)',
                    }}
                  >
                    {dotNumber}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="min-w-0 space-y-2 text-center sm:text-left">
            <p
              role="status"
              aria-live="polite"
              className="font-mono-tabular text-lg font-extrabold text-[var(--accent-bg)]"
            >
              {t('characterOf', {current: displayCurrent, total: displayTotal})}
              {deviceState ? ` · ${t(`deviceState.${deviceState}`)}` : ''}
            </p>
            <p className="text-4xl font-extrabold tracking-tight text-[var(--text-primary)]">
              {activeCell.label}{' '}
              <span className="ml-2 text-5xl font-normal" aria-hidden="true">
                {activeCell.unicode}
              </span>
            </p>
            <p className="text-base text-[var(--text-secondary)]">
              {describeActiveDots(activeCell.byte)}
              <span aria-hidden="true"> · </span>
              <span className="font-mono-tabular">
                {activeCell.byte} ({hexByte})
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Tappable Braille cell strip */}
      <div className="mt-6 border-t border-[var(--border-subtle)] pt-4">
        <p className="mb-3 text-sm font-semibold text-[var(--text-secondary)]">
          Unicode Braille ({cells.length} cells)
        </p>
        <div
          className="flex flex-wrap gap-2"
          role="list"
          aria-label="Braille cell sequence"
        >
          {cells.map((cell, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={cell.index}
                type="button"
                role="listitem"
                onClick={() => onSelectCell(idx)}
                aria-current={isActive ? 'true' : undefined}
                aria-label={`${t('characterOf', {current: idx + 1, total: cells.length})}: ${cell.label}, ${describeActiveDots(cell.byte)}`}
                className="flex min-h-[64px] min-w-[58px] flex-col items-center justify-center rounded-xl border-2 px-2.5 py-2 transition-colors duration-150"
                style={{
                  backgroundColor: isActive ? 'var(--accent-bg)' : 'var(--bg-canvas)',
                  color: isActive ? 'var(--accent-fg)' : 'var(--text-primary)',
                  borderColor: isActive ? 'var(--accent-bg)' : 'var(--border-subtle)',
                }}
              >
                <span className="text-2xl leading-none" aria-hidden="true">
                  {cell.unicode}
                </span>
                <span className="mt-1 text-xs font-semibold leading-none">
                  {cell.sourceChar === ' ' ? 'space' : cell.sourceChar}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
