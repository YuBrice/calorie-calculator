import { describe, expect, it } from 'vitest';
import { DEFAULT_USER_PROFILE } from '../../src/data';
import {
  MAX_PROFILE_AGE,
  MIN_PROFILE_AGE,
  calculateAgeFromBirthDate,
  getNextBirthdayInfo,
  isBirthdayOnDate,
  isValidBirthDateString,
  resolveEffectiveAge,
  syncProfileAgeWithBirthDate,
} from '../../src/domain';

describe('age domain constants & birthDate validation', () => {
  it('exposes expected age bounds', () => {
    expect(MIN_PROFILE_AGE).toBe(10);
    expect(MAX_PROFILE_AGE).toBe(100);
  });

  it('validates format, real calendar dates, year bounds, and referenceDate', () => {
    expect(isValidBirthDateString('1998-05-20')).toBe(true);
    expect(isValidBirthDateString('1900-01-01')).toBe(true);
    expect(isValidBirthDateString('2100-12-31')).toBe(true);
    expect(isValidBirthDateString('2000-02-29')).toBe(true);
    expect(isValidBirthDateString('2024-02-29')).toBe(true);

    // Malformed strings and non-calendar dates
    expect(isValidBirthDateString('')).toBe(false);
    expect(isValidBirthDateString('1998/05/20')).toBe(false);
    expect(isValidBirthDateString('1998-5-20')).toBe(false);
    expect(isValidBirthDateString(' 1998-05-20')).toBe(false);
    expect(isValidBirthDateString('1998-13-01')).toBe(false);
    expect(isValidBirthDateString('1998-00-10')).toBe(false);
    expect(isValidBirthDateString('1998-01-00')).toBe(false);
    expect(isValidBirthDateString('1998-04-31')).toBe(false);
    expect(isValidBirthDateString('2025-02-29')).toBe(false);
    expect(isValidBirthDateString('1900-02-29')).toBe(false);

    // Year range bounds [1900, 2100]
    expect(isValidBirthDateString('1899-12-31')).toBe(false);
    expect(isValidBirthDateString('2101-01-01')).toBe(false);

    // Reference date checks
    expect(isValidBirthDateString('2026-11-30', '2026-11-30')).toBe(true);
    expect(isValidBirthDateString('2026-11-29', '2026-11-30')).toBe(true);
    expect(isValidBirthDateString('2026-12-01', '2026-11-30')).toBe(false);
    // Invalid referenceDate is ignored when validating birthDate alone
    expect(isValidBirthDateString('1998-05-20', 'invalid-ref')).toBe(true);
  });
});

describe('calculateAgeFromBirthDate & isBirthdayOnDate', () => {
  it('increments chronological age exactly on the birthday', () => {
    expect(calculateAgeFromBirthDate('1996-11-30', '2026-11-29')).toBe(29);
    expect(calculateAgeFromBirthDate('1996-11-30', '2026-11-30')).toBe(30);
    expect(calculateAgeFromBirthDate('1996-11-30', '2026-12-01')).toBe(30);

    expect(isBirthdayOnDate('1996-11-30', '2026-11-29')).toBe(false);
    expect(isBirthdayOnDate('1996-11-30', '2026-11-30')).toBe(true);
    expect(isBirthdayOnDate('1996-11-30', '2026-12-01')).toBe(false);
  });

  it('handles Feb 29 birthdates in both leap and non-leap years', () => {
    // Leap year 2024: birthday on Feb 29
    expect(calculateAgeFromBirthDate('2000-02-29', '2024-02-28')).toBe(23);
    expect(calculateAgeFromBirthDate('2000-02-29', '2024-02-29')).toBe(24);
    expect(calculateAgeFromBirthDate('2000-02-29', '2024-03-01')).toBe(24);

    expect(isBirthdayOnDate('2000-02-29', '2024-02-28')).toBe(false);
    expect(isBirthdayOnDate('2000-02-29', '2024-02-29')).toBe(true);
    expect(isBirthdayOnDate('2000-02-29', '2024-03-01')).toBe(false);

    // Non-leap year 2025: birthday observed on Mar 1
    expect(calculateAgeFromBirthDate('2000-02-29', '2025-02-28')).toBe(24);
    expect(calculateAgeFromBirthDate('2000-02-29', '2025-03-01')).toBe(25);
    expect(calculateAgeFromBirthDate('2000-02-29', '2025-03-02')).toBe(25);

    expect(isBirthdayOnDate('2000-02-29', '2025-02-28')).toBe(false);
    expect(isBirthdayOnDate('2000-02-29', '2025-03-01')).toBe(true);
    expect(isBirthdayOnDate('2000-02-29', '2025-03-02')).toBe(false);
  });

  it('returns null / false for invalid or future dates', () => {
    expect(calculateAgeFromBirthDate('2025-02-29', '2026-11-30')).toBeNull();
    expect(calculateAgeFromBirthDate('1996-11-30', '2026-02-29')).toBeNull();
    expect(calculateAgeFromBirthDate('2026-12-01', '2026-11-30')).toBeNull();
    expect(calculateAgeFromBirthDate('2026-11-30', '2026-11-30')).toBe(0);

    expect(isBirthdayOnDate('2025-02-29', '2026-11-30')).toBe(false);
    expect(isBirthdayOnDate('1996-11-30', 'bad-date')).toBe(false);
    expect(isBirthdayOnDate('2026-12-01', '2026-11-30')).toBe(false);
  });

  it('uses today local date by default when referenceDate is omitted', () => {
    expect(calculateAgeFromBirthDate('1990-01-01')).toBeGreaterThanOrEqual(30);
    expect(typeof isBirthdayOnDate('1990-01-01')).toBe('boolean');
  });
});

describe('getNextBirthdayInfo', () => {
  it('computes countdown before, on, and after a normal birthday', () => {
    expect(getNextBirthdayInfo('1996-12-05', '2026-11-30')).toEqual({
      nextBirthdayDate: '2026-12-05',
      daysUntil: 5,
      upcomingAge: 30,
      isBirthdayToday: false,
      usesNonLeapFallback: false,
    });

    expect(getNextBirthdayInfo('1996-11-30', '2026-11-30')).toEqual({
      nextBirthdayDate: '2026-11-30',
      daysUntil: 0,
      upcomingAge: 30,
      isBirthdayToday: true,
      usesNonLeapFallback: false,
    });

    expect(getNextBirthdayInfo('1996-11-29', '2026-11-30')).toEqual({
      nextBirthdayDate: '2027-11-29',
      daysUntil: 364,
      upcomingAge: 31,
      isBirthdayToday: false,
      usesNonLeapFallback: false,
    });
  });

  it('computes Feb 29 next birthday across leap and non-leap years', () => {
    // Day before leap-year birthday
    expect(getNextBirthdayInfo('2000-02-29', '2024-02-28')).toEqual({
      nextBirthdayDate: '2024-02-29',
      daysUntil: 1,
      upcomingAge: 24,
      isBirthdayToday: false,
      usesNonLeapFallback: false,
    });

    // On leap-year birthday
    expect(getNextBirthdayInfo('2000-02-29', '2024-02-29')).toEqual({
      nextBirthdayDate: '2024-02-29',
      daysUntil: 0,
      upcomingAge: 24,
      isBirthdayToday: true,
      usesNonLeapFallback: false,
    });

    // Day after leap-year birthday -> falls back to Mar 1 in 2025
    expect(getNextBirthdayInfo('2000-02-29', '2024-03-01')).toEqual({
      nextBirthdayDate: '2025-03-01',
      daysUntil: 365,
      upcomingAge: 25,
      isBirthdayToday: false,
      usesNonLeapFallback: true,
    });

    // Non-leap year: day before Mar 1 and on Mar 1
    expect(getNextBirthdayInfo('2000-02-29', '2025-02-28')).toEqual({
      nextBirthdayDate: '2025-03-01',
      daysUntil: 1,
      upcomingAge: 25,
      isBirthdayToday: false,
      usesNonLeapFallback: true,
    });

    expect(getNextBirthdayInfo('2000-02-29', '2025-03-01')).toEqual({
      nextBirthdayDate: '2025-03-01',
      daysUntil: 0,
      upcomingAge: 25,
      isBirthdayToday: true,
      usesNonLeapFallback: true,
    });

    // Non-leap year pointing into next leap year 2028
    expect(getNextBirthdayInfo('2000-02-29', '2027-03-02')).toEqual({
      nextBirthdayDate: '2028-02-29',
      daysUntil: 364,
      upcomingAge: 28,
      isBirthdayToday: false,
      usesNonLeapFallback: false,
    });
  });

  it('returns null for invalid or future birthDate', () => {
    expect(getNextBirthdayInfo('2025-02-29', '2026-11-30')).toBeNull();
    expect(getNextBirthdayInfo('2027-01-01', '2026-11-30')).toBeNull();
  });
});

describe('resolveEffectiveAge & syncProfileAgeWithBirthDate', () => {
  it('resolves birthDate age when valid >= 1 and falls back to profile.age otherwise', () => {
    expect(
      resolveEffectiveAge({ age: 28, birthDate: '1996-11-30' }, '2026-11-30'),
    ).toBe(30);
    expect(resolveEffectiveAge({ age: 28 }, '2026-11-30')).toBe(28);
    expect(
      resolveEffectiveAge({ age: 28, birthDate: '2025-02-29' }, '2026-11-30'),
    ).toBe(28);
    // Computed age 0 falls back to profile.age
    expect(
      resolveEffectiveAge({ age: 28, birthDate: '2026-11-30' }, '2026-11-30'),
    ).toBe(28);
  });

  it('preserves object reference when synced age is unchanged and clones only when changed', () => {
    const upToDateProfile = {
      ...DEFAULT_USER_PROFILE,
      age: 30,
      birthDate: '1996-11-30',
    };
    const sameRef = syncProfileAgeWithBirthDate(upToDateProfile, '2026-11-30');
    expect(sameRef).toBe(upToDateProfile);

    const noBirthDateProfile = {
      ...DEFAULT_USER_PROFILE,
      age: 28,
    };
    expect(syncProfileAgeWithBirthDate(noBirthDateProfile, '2026-11-30')).toBe(
      noBirthDateProfile,
    );

    const staleProfile = {
      ...DEFAULT_USER_PROFILE,
      age: 29,
      birthDate: '1996-11-30',
    };
    const updated = syncProfileAgeWithBirthDate(staleProfile, '2026-11-30');
    expect(updated).not.toBe(staleProfile);
    expect(updated.age).toBe(30);
    expect(updated.birthDate).toBe('1996-11-30');
    expect(updated.name).toBe(staleProfile.name);
  });
});
