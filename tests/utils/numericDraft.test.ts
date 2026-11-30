import { describe, expect, it } from 'vitest';
import {
  isWithinRange,
  normalizeNumeric,
  parseNumericDraft,
} from '../../src/utils/numericDraft';

describe('parseNumericDraft', () => {
  it('returns null for empty, whitespace, or non-numeric strings', () => {
    expect(parseNumericDraft('')).toBeNull();
    expect(parseNumericDraft('   ')).toBeNull();
    expect(parseNumericDraft('abc')).toBeNull();
    expect(parseNumericDraft('12abc')).toBeNull();
    expect(parseNumericDraft('.')).toBeNull();
    expect(parseNumericDraft(',')).toBeNull();
    expect(parseNumericDraft('-')).toBeNull();
    expect(parseNumericDraft('1.2.3')).toBeNull();
    expect(parseNumericDraft('1,2,3')).toBeNull();
    expect(parseNumericDraft('1,2.3')).toBeNull();
    expect(parseNumericDraft('NaN')).toBeNull();
    expect(parseNumericDraft('Infinity')).toBeNull();
    expect(parseNumericDraft('1e4')).toBeNull();
  });

  it('trims whitespace and accepts comma or dot as decimal separator', () => {
    expect(parseNumericDraft('1,5')).toBe(1.5);
    expect(parseNumericDraft(' 65.4 ')).toBe(65.4);
    expect(parseNumericDraft(' 25 ')).toBe(25);
    expect(parseNumericDraft(',5')).toBe(0.5);
    expect(parseNumericDraft('12.')).toBe(12);
    expect(parseNumericDraft('-0')).toBe(0);
  });
});

describe('normalizeNumeric', () => {
  it('clamps values to [min, max]', () => {
    expect(normalizeNumeric(5, { min: 10, max: 100, step: 1 })).toBe(10);
    expect(normalizeNumeric(150, { min: 10, max: 100, step: 1 })).toBe(100);
    expect(normalizeNumeric(500, { min: 800, max: 6000, step: 50 })).toBe(800);
    expect(normalizeNumeric(7000, { min: 800, max: 6000, step: 50 })).toBe(6000);
  });

  it('rounds according to step without snapping integer steps to multiples', () => {
    // step 0.1 -> 1 decimal place
    expect(normalizeNumeric(65.34, { min: 30, max: 250, step: 0.1 })).toBe(65.3);
    expect(normalizeNumeric(65.36, { min: 30, max: 250, step: 0.1 })).toBe(65.4);
    expect(normalizeNumeric(0.1 + 0.2, { min: 0, max: 10, step: 0.1 })).toBe(0.3);

    // step 0.5 -> nearest 0.5
    expect(normalizeNumeric(170.24, { min: 100, max: 240, step: 0.5 })).toBe(170);
    expect(normalizeNumeric(170.26, { min: 100, max: 240, step: 0.5 })).toBe(170.5);
    expect(normalizeNumeric(170.74, { min: 100, max: 240, step: 0.5 })).toBe(170.5);
    expect(normalizeNumeric(170.75, { min: 100, max: 240, step: 0.5 })).toBe(171);

    // step 1 -> integer
    expect(normalizeNumeric(25.4, { min: 10, max: 100, step: 1 })).toBe(25);
    expect(normalizeNumeric(25.6, { min: 10, max: 100, step: 1 })).toBe(26);

    // step 50 -> integer without snapping 1234 to a multiple of 50
    expect(normalizeNumeric(1234, { min: 800, max: 6000, step: 50 })).toBe(1234);
    expect(normalizeNumeric(1234.6, { min: 800, max: 6000, step: 50 })).toBe(1235);
  });
});

describe('isWithinRange', () => {
  it('checks inclusive bounds and rejects non-finite numbers', () => {
    expect(isWithinRange(10, { min: 10, max: 100 })).toBe(true);
    expect(isWithinRange(100, { min: 10, max: 100 })).toBe(true);
    expect(isWithinRange(25, { min: 10, max: 100 })).toBe(true);
    expect(isWithinRange(9, { min: 10, max: 100 })).toBe(false);
    expect(isWithinRange(101, { min: 10, max: 100 })).toBe(false);
    expect(isWithinRange(Number.NaN, { min: 10, max: 100 })).toBe(false);
    expect(isWithinRange(Number.POSITIVE_INFINITY, { min: 10, max: 100 })).toBe(false);
  });
});
