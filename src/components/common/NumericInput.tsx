import {
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import {
  isWithinRange,
  normalizeNumeric,
  parseNumericDraft,
} from '../../utils/numericDraft';

export interface NumericInputProps {
  value: number;
  onCommit: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  liveCommit?: boolean;
  id?: string;
  name?: string;
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
}

/**
 * Controlled numeric text input that preserves raw user drafts while focused,
 * validates and commits on live input (optional) or blur/Enter, and supports
 * Escape revert and ArrowUp/ArrowDown stepping.
 */
export function NumericInput({
  value,
  onCommit,
  min,
  max,
  step = 1,
  liveCommit = true,
  id,
  name,
  className,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
}: NumericInputProps) {
  const [draft, setDraft] = useState(() => String(value));
  const [prevValue, setPrevValue] = useState(value);
  const [isFocused, setIsFocused] = useState(false);

  if (value !== prevValue) {
    setPrevValue(value);
    if (!isFocused) {
      setDraft(String(value));
    }
  }

  const parsedDraft = parseNumericDraft(draft);
  const isInvalid =
    draft.length > 0 &&
    (parsedDraft === null || !isWithinRange(parsedDraft, { min, max }));

  const commitDraft = () => {
    const parsed = parseNumericDraft(draft);
    if (parsed === null) {
      setDraft(String(value));
      return;
    }

    const normalized = normalizeNumeric(parsed, { min, max, step });
    setDraft(String(normalized));
    if (normalized !== value) {
      onCommit(normalized);
    }
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextDraft = event.target.value;
    setDraft(nextDraft);

    if (!liveCommit) {
      return;
    }

    const parsed = parseNumericDraft(nextDraft);
    if (parsed !== null && isWithinRange(parsed, { min, max })) {
      const normalized = normalizeNumeric(parsed, { min, max, step });
      if (normalized !== value) {
        onCommit(normalized);
      }
    }
  };

  const handleFocus = () => {
    setIsFocused(true);
  };

  const handleBlur = () => {
    setIsFocused(false);
    commitDraft();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commitDraft();
      return;
    }

    if (event.key === 'Escape') {
      setDraft(String(value));
      return;
    }

    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const base = parseNumericDraft(draft) ?? value;
      const delta = event.key === 'ArrowUp' ? step : -step;
      const next = normalizeNumeric(base + delta, { min, max, step });
      setDraft(String(next));
      if (next !== value) {
        onCommit(next);
      }
    }
  };

  return (
    <input
      id={id}
      name={name}
      type="text"
      inputMode={step < 1 ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={draft}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      className={className}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      aria-invalid={isInvalid || undefined}
    />
  );
}
