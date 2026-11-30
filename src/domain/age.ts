import type { UserProfile } from '../types';
import { getTodayDateString } from './weekly';

export const MIN_PROFILE_AGE = 10;
export const MAX_PROFILE_AGE = 100;

const MIN_BIRTH_YEAR = 1900;
const MAX_BIRTH_YEAR = 2100;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface NextBirthdayInfo {
  nextBirthdayDate: string; // YYYY-MM-DD
  daysUntil: number; // 0 if today is birthday, else >= 1
  upcomingAge: number; // current age if today is birthday, else currentAge + 1
  isBirthdayToday: boolean;
  usesNonLeapFallback: boolean; // true when born Feb 29 and nextBirthdayDate falls on Mar 1 in a non-leap year
}

interface CalendarDateParts {
  year: number;
  month: number;
  day: number;
}

function parseCalendarDateParts(dateStr: string): CalendarDateParts | null {
  if (typeof dateStr !== 'string') {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  // Use local noon to avoid DST midnight boundary shifts when validating or diffing calendar dates.
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function formatDateParts(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function diffLocalCalendarDays(
  from: CalendarDateParts,
  to: CalendarDateParts,
): number {
  const fromNoon = new Date(from.year, from.month - 1, from.day, 12, 0, 0, 0);
  const toNoon = new Date(to.year, to.month - 1, to.day, 12, 0, 0, 0);
  return Math.round((toNoon.getTime() - fromNoon.getTime()) / MS_PER_DAY);
}

function resolveBirthdayInYear(
  birthMonth: number,
  birthDay: number,
  targetYear: number,
): CalendarDateParts & { usesNonLeapFallback: boolean } {
  if (birthMonth === 2 && birthDay === 29 && !isLeapYear(targetYear)) {
    return {
      year: targetYear,
      month: 3,
      day: 1,
      usesNonLeapFallback: true,
    };
  }
  return {
    year: targetYear,
    month: birthMonth,
    day: birthDay,
    usesNonLeapFallback: false,
  };
}

/**
 * Validates that `dateStr` is a real local YYYY-MM-DD calendar date within 1900..2100
 * and, when a valid `referenceDate` is provided, is not in the future relative to it.
 */
export function isValidBirthDateString(
  dateStr: string,
  referenceDate?: string,
): boolean {
  const parts = parseCalendarDateParts(dateStr);
  if (!parts) {
    return false;
  }
  if (parts.year < MIN_BIRTH_YEAR || parts.year > MAX_BIRTH_YEAR) {
    return false;
  }
  if (referenceDate !== undefined) {
    const refParts = parseCalendarDateParts(referenceDate);
    if (refParts && dateStr > referenceDate) {
      return false;
    }
  }
  return true;
}

/**
 * Computes full chronological age in completed years on `referenceDate` (defaults to local today).
 * For Feb 29 birthdates in non-leap years, age increments on Mar 1.
 */
export function calculateAgeFromBirthDate(
  birthDate: string,
  referenceDate: string = getTodayDateString(),
): number | null {
  if (!isValidBirthDateString(birthDate)) {
    return null;
  }
  const birth = parseCalendarDateParts(birthDate);
  const ref = parseCalendarDateParts(referenceDate);
  if (!birth || !ref || birthDate > referenceDate) {
    return null;
  }

  const hasHadBirthdayThisYear =
    ref.month > birth.month ||
    (ref.month === birth.month && ref.day >= birth.day);

  return ref.year - birth.year - (hasHadBirthdayThisYear ? 0 : 1);
}

/**
 * Returns true if `referenceDate` is the user's birthday (Feb 29 falls on Mar 1 in non-leap years).
 */
export function isBirthdayOnDate(
  birthDate: string,
  referenceDate: string = getTodayDateString(),
): boolean {
  if (!isValidBirthDateString(birthDate)) {
    return false;
  }
  const birth = parseCalendarDateParts(birthDate);
  const ref = parseCalendarDateParts(referenceDate);
  if (!birth || !ref || birthDate > referenceDate) {
    return false;
  }

  if (birth.month === 2 && birth.day === 29) {
    if (isLeapYear(ref.year)) {
      return ref.month === 2 && ref.day === 29;
    }
    return ref.month === 3 && ref.day === 1;
  }

  return ref.month === birth.month && ref.day === birth.day;
}

/**
 * Computes upcoming birthday details (date, days until, upcoming age, and Feb 29 non-leap fallback flag).
 */
export function getNextBirthdayInfo(
  birthDate: string,
  referenceDate: string = getTodayDateString(),
): NextBirthdayInfo | null {
  const currentAge = calculateAgeFromBirthDate(birthDate, referenceDate);
  if (currentAge === null) {
    return null;
  }
  const birth = parseCalendarDateParts(birthDate);
  const ref = parseCalendarDateParts(referenceDate);
  if (!birth || !ref) {
    return null;
  }

  const isBirthdayToday = isBirthdayOnDate(birthDate, referenceDate);
  if (isBirthdayToday) {
    const usesNonLeapFallback =
      birth.month === 2 && birth.day === 29 && !isLeapYear(ref.year);
    return {
      nextBirthdayDate: referenceDate,
      daysUntil: 0,
      upcomingAge: currentAge,
      isBirthdayToday: true,
      usesNonLeapFallback,
    };
  }

  const thisYearBirthday = resolveBirthdayInYear(
    birth.month,
    birth.day,
    ref.year,
  );
  const thisYearBirthdayStr = formatDateParts(
    thisYearBirthday.year,
    thisYearBirthday.month,
    thisYearBirthday.day,
  );

  const nextBirthday =
    thisYearBirthdayStr > referenceDate
      ? thisYearBirthday
      : resolveBirthdayInYear(birth.month, birth.day, ref.year + 1);

  const nextBirthdayDate = formatDateParts(
    nextBirthday.year,
    nextBirthday.month,
    nextBirthday.day,
  );

  return {
    nextBirthdayDate,
    daysUntil: diffLocalCalendarDays(ref, nextBirthday),
    upcomingAge: currentAge + 1,
    isBirthdayToday: false,
    usesNonLeapFallback: nextBirthday.usesNonLeapFallback,
  };
}

/**
 * Resolves the effective age for a profile: uses computed age (>= 1) from `birthDate` when valid,
 * otherwise falls back to `profile.age`.
 */
export function resolveEffectiveAge(
  profile: Pick<UserProfile, 'age' | 'birthDate'>,
  referenceDate: string = getTodayDateString(),
): number {
  if (!profile.birthDate) {
    return profile.age;
  }
  const computedAge = calculateAgeFromBirthDate(profile.birthDate, referenceDate);
  if (computedAge !== null && computedAge >= 1) {
    return computedAge;
  }
  return profile.age;
}

/**
 * Synchronizes `profile.age` with `profile.birthDate` on `referenceDate`, returning the exact
 * same profile reference if age is unchanged.
 */
export function syncProfileAgeWithBirthDate(
  profile: UserProfile,
  referenceDate: string = getTodayDateString(),
): UserProfile {
  const nextAge = resolveEffectiveAge(profile, referenceDate);
  if (nextAge === profile.age) {
    return profile;
  }
  return {
    ...profile,
    age: nextAge,
  };
}
