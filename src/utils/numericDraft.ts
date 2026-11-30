export interface NumericRangeOptions {
  min: number;
  max: number;
  step?: number;
}

const NUMERIC_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function getDecimalPlaces(step: number): number {
  const text = String(step);
  const dotIndex = text.indexOf('.');
  if (dotIndex === -1) {
    return 0;
  }
  return text.length - dotIndex - 1;
}

/**
 * Parses a raw numeric draft string, accepting `.` or `,` as the decimal separator.
 * Returns `null` for empty or non-numeric input.
 */
export function parseNumericDraft(draft: string): number | null {
  const trimmed = draft.trim();
  if (!trimmed) {
    return null;
  }

  const normalized = trimmed.replace(',', '.');
  if (!NUMERIC_PATTERN.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return null;
  }

  return normalizeZero(parsed);
}

/**
 * Clamps a numeric value to `[min, max]` and rounds according to `step`
 * (integers for `step >= 1`, nearest `0.5` for `step === 0.5`, or `step` decimal places).
 */
export function normalizeNumeric(
  value: number,
  opts: NumericRangeOptions,
): number {
  const { min, max, step = 1 } = opts;
  const clamped = Math.min(max, Math.max(min, value));

  if (!Number.isFinite(step) || step <= 0 || step >= 1) {
    return normalizeZero(Math.round(clamped));
  }

  const decimals = getDecimalPlaces(step);
  const inverseStep = 1 / step;
  if (Math.abs(Math.round(inverseStep) - inverseStep) < 1e-9) {
    const inv = Math.round(inverseStep);
    const rounded = Math.round(clamped * inv) / inv;
    return normalizeZero(Number(rounded.toFixed(decimals)));
  }

  const scale = 10 ** decimals;
  return normalizeZero(Math.round(clamped * scale) / scale);
}

/**
 * Returns whether `value` is finite and within `[min, max]` inclusive.
 */
export function isWithinRange(
  value: number,
  opts: NumericRangeOptions,
): boolean {
  return Number.isFinite(value) && value >= opts.min && value <= opts.max;
}
