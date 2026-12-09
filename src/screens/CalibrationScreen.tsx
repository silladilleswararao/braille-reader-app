import React, {useState} from 'react';
import {ArrowDown, ArrowUp, Bluetooth, Check, Minus, Plus} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import type {BleStatus, CalibrationAngles} from '../types/app';

type DotNumber = 1 | 2 | 3 | 4 | 5 | 6;

const PHYSICAL_DOT_GRID: DotNumber[] = [1, 4, 2, 5, 3, 6];

interface CalibrationScreenProps {
  bleStatus: BleStatus;
  deviceName: string | null;
  angles: CalibrationAngles;
  activeDot: DotNumber | null;
  onConnect: () => void;
  onTestDot: (dot: DotNumber) => void;
  onRaiseAll: () => void;
  onLowerAll: () => void;
  onSaveAngles: (dot: DotNumber, up: number, down: number) => void;
}

export const CalibrationScreen: React.FC<CalibrationScreenProps> = ({
  bleStatus,
  deviceName,
  angles,
  activeDot,
  onConnect,
  onTestDot,
  onRaiseAll,
  onLowerAll,
  onSaveAngles,
}) => {
  const {t} = useTranslation();
  const [selectedDot, setSelectedDot] = useState<DotNumber>(activeDot ?? 1);
  const [upAngle, setUpAngle] = useState<number>(angles[selectedDot].up);
  const [downAngle, setDownAngle] = useState<number>(angles[selectedDot].down);

  const selectDotForTuning = (dot: DotNumber) => {
    setSelectedDot(dot);
    setUpAngle(angles[dot].up);
    setDownAngle(angles[dot].down);
  };

  const handleDotButton = (dot: DotNumber) => {
    selectDotForTuning(dot);
    onTestDot(dot);
  };

  const adjustUp = (delta: number) => {
    setUpAngle((prev) => Math.max(0, Math.min(180, prev + delta)));
  };

  const adjustDown = (delta: number) => {
    setDownAngle((prev) => Math.max(0, Math.min(180, prev + delta)));
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-5">
      {/* Device connection status */}
      <section
        aria-label={t('espDeviceHeading')}
        className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-base font-bold text-[var(--text-primary)]">
            {t('statusPrefix')}:{' '}
            <span className="text-[var(--accent-bg)]">
              {bleStatus === 'connected'
                ? `${t('bleConnected')}${deviceName ? ` · ${deviceName}` : ''}`
                : bleStatus === 'connecting'
                  ? t('bleConnecting')
                  : t('bleNotConnected')}
            </span>
          </p>
          {bleStatus !== 'connected' && (
            <button
              type="button"
              onClick={onConnect}
              className="flex min-h-[56px] items-center justify-center gap-2 rounded-xl bg-[var(--accent-bg)] px-5 py-3 text-base font-extrabold text-[var(--accent-fg)] hover:bg-[var(--accent-bg-hover)]"
            >
              <Bluetooth className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{t('connectDeviceBtn')}</span>
            </button>
          )}
        </div>
      </section>

      {/* Test individual dots in physical 2x3 Braille layout */}
      <section
        aria-label={t('testDotsHeading')}
        className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
      >
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            {t('testDotsHeading')}
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {t('testDotsHint')}
          </p>
        </div>

        <div className="mx-auto grid max-w-md grid-cols-2 gap-4">
          {PHYSICAL_DOT_GRID.map((dot) => {
            const isSelected = selectedDot === dot;
            return (
              <button
                key={dot}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleDotButton(dot)}
                className="flex min-h-[80px] flex-col items-center justify-center rounded-2xl border-2 px-4 py-4 text-center transition-colors"
                style={{
                  backgroundColor: isSelected ? 'var(--accent-bg)' : 'var(--bg-canvas)',
                  color: isSelected ? 'var(--accent-fg)' : 'var(--text-primary)',
                  borderColor: isSelected ? 'var(--accent-bg)' : 'var(--border-strong)',
                }}
              >
                <span className="text-xl font-extrabold">
                  {t('dotNumberLabel', {dot})}
                </span>
                <span className="mt-1 font-mono-tabular text-xs font-semibold opacity-85">
                  {angles[dot].up}° / {angles[dot].down}°
                </span>
              </button>
            );
          })}
        </div>

        {/* Raise All / Lower All */}
        <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={onRaiseAll}
            className="flex min-h-[68px] items-center justify-center gap-3 rounded-xl bg-[var(--accent-bg)] px-5 py-4 text-lg font-extrabold text-[var(--accent-fg)] hover:bg-[var(--accent-bg-hover)]"
          >
            <ArrowUp className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span>{t('raiseAllBtn')}</span>
          </button>

          <button
            type="button"
            onClick={onLowerAll}
            className="flex min-h-[68px] items-center justify-center gap-3 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-5 py-4 text-lg font-bold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
          >
            <ArrowDown className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span>{t('lowerAllBtn')}</span>
          </button>
        </div>
      </section>

      {/* Up / Down Angle Tuning per Dot */}
      <section
        aria-label={t('anglesHeading', {dot: selectedDot})}
        className="rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5"
      >
        <h2 className="text-xl font-bold text-[var(--text-primary)]">
          {t('anglesHeading', {dot: selectedDot})}
        </h2>

        {/* Up Angle */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="cal-up-angle"
              className="text-base font-bold text-[var(--text-primary)]"
            >
              {t('upAngleLabel')}
            </label>
            <span className="font-mono-tabular text-lg font-extrabold text-[var(--accent-bg)]">
              {upAngle}°
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => adjustUp(-5)}
              aria-label={`Decrease ${t('upAngleLabel')}`}
              className="flex min-h-[56px] min-w-[64px] items-center justify-center gap-1 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-base font-bold text-[var(--text-primary)]"
            >
              <Minus className="h-5 w-5" aria-hidden="true" />
              <span>5</span>
            </button>
            <input
              id="cal-up-angle"
              type="range"
              min={0}
              max={180}
              step={1}
              value={upAngle}
              onChange={(e) => setUpAngle(parseInt(e.target.value, 10))}
              className="h-10 flex-1 cursor-pointer accent-[var(--accent-bg)]"
            />
            <button
              type="button"
              onClick={() => adjustUp(5)}
              aria-label={`Increase ${t('upAngleLabel')}`}
              className="flex min-h-[56px] min-w-[64px] items-center justify-center gap-1 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-base font-bold text-[var(--text-primary)]"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>5</span>
            </button>
          </div>
        </div>

        {/* Down Angle */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="cal-down-angle"
              className="text-base font-bold text-[var(--text-primary)]"
            >
              {t('downAngleLabel')}
            </label>
            <span className="font-mono-tabular text-lg font-extrabold text-[var(--accent-bg)]">
              {downAngle}°
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => adjustDown(-5)}
              aria-label={`Decrease ${t('downAngleLabel')}`}
              className="flex min-h-[56px] min-w-[64px] items-center justify-center gap-1 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-base font-bold text-[var(--text-primary)]"
            >
              <Minus className="h-5 w-5" aria-hidden="true" />
              <span>5</span>
            </button>
            <input
              id="cal-down-angle"
              type="range"
              min={0}
              max={180}
              step={1}
              value={downAngle}
              onChange={(e) => setDownAngle(parseInt(e.target.value, 10))}
              className="h-10 flex-1 cursor-pointer accent-[var(--accent-bg)]"
            />
            <button
              type="button"
              onClick={() => adjustDown(5)}
              aria-label={`Increase ${t('downAngleLabel')}`}
              className="flex min-h-[56px] min-w-[64px] items-center justify-center gap-1 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-base font-bold text-[var(--text-primary)]"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>5</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSaveAngles(selectedDot, upAngle, downAngle)}
          className="flex min-h-[68px] w-full items-center justify-center gap-3 rounded-xl bg-[var(--accent-bg)] px-6 py-4 text-lg font-extrabold text-[var(--accent-fg)] hover:bg-[var(--accent-bg-hover)]"
        >
          <Check className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span>{t('saveAnglesBtn', {dot: selectedDot})}</span>
        </button>
      </section>
    </div>
  );
};
