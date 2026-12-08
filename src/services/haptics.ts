export type HapticPattern = 'tap' | 'success' | 'error' | 'capture' | 'cell';

const PATTERNS: Record<HapticPattern, number | number[]> = {
  tap: 25,
  success: [45, 45, 70],
  error: [120, 60, 120, 60, 160],
  capture: [35, 30, 90],
  cell: 18,
};

export function triggerHaptic(pattern: HapticPattern, enabled: boolean): void {
  if (!enabled) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    navigator.vibrate(PATTERNS[pattern]);
  } catch {
    // Ignore vibration errors on unsupported browsers
  }
}
