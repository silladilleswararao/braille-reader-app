import React from 'react';
import {describeActiveDots} from '../braille/brailleEngine';
import type {BrailleCell} from '../types/app';

interface BrailleDotGridProps {
  cells: BrailleCell[];
  activeIndex: number;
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
  onSelectCell,
}) => {
  if (cells.length === 0) {
    return null;
  }

  const safeIndex = Math.max(0, Math.min(activeIndex, cells.length - 1));
  const activeCell = cells[safeIndex];
  const hexByte = `0x${activeCell.byte.toString(16).toUpperCase().padStart(2, '0')}`;

  return (
    <section
      aria-label="Braille cell preview and 6-dot matrix"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
    >
      {/* Active cell enlarged 6-dot tactile visual */}
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-6">
          <div
            role="img"
            aria-label={`Braille cell for ${activeCell.label}. ${describeActiveDots(activeCell.byte)}`}
            className="grid grid-cols-2 gap-3.5 rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] p-5 shrink-0"
          >
            {DOT_LAYOUT.map(({dotNumber, dotIndex}) => {
              const raised = activeCell.dots[dotIndex];
              return (
                <div
                  key={dotNumber}
                  className="flex h-10 w-10 items-center justify-center rounded-full border-2 transition-transform duration-150"
                  style={{
                    backgroundColor: raised ? 'var(--dot-raised)' : 'var(--dot-flat)',
                    borderColor: raised ? 'var(--dot-raised)' : 'var(--dot-flat-border)',
                  }}
                >
                  <span
                    className="font-mono-tabular text-xs font-bold"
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

          <div className="min-w-0 space-y-1.5">
            <p className="text-sm font-medium text-[var(--text-secondary)]">
              Cell{' '}
              <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                {safeIndex + 1} / {cells.length}
              </span>
            </p>
            <p className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              {activeCell.label}{' '}
              <span className="ml-2 text-4xl font-normal" aria-hidden="true">
                {activeCell.unicode}
              </span>
            </p>
            <p className="text-sm text-[var(--text-secondary)]">
              {describeActiveDots(activeCell.byte)}
              <span aria-hidden="true"> · </span>
              <span className="font-mono-tabular">Byte {hexByte}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Full Unicode Braille sequence with tappable cells */}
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
                aria-label={`Cell ${idx + 1}: ${cell.label}, ${describeActiveDots(cell.byte)}`}
                className="flex min-h-[64px] min-w-[56px] flex-col items-center justify-center rounded-xl border-2 px-2.5 py-2 transition-colors duration-150"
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
