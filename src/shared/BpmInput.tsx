import { useEffect, useState } from 'react';

interface BpmInputProps {
  bpm: number;
  min: number;
  max: number;
  className: string;
  label: string;
  onChange: (value: number) => void;
}

/** Apply a usable tempo immediately, but let the user finish a partial number. */
export function BpmInput({ bpm, min, max, className, label, onChange }: BpmInputProps) {
  const [text, setText] = useState(String(bpm));
  useEffect(() => setText(String(bpm)), [bpm]);

  const commit = () => {
    const n = Number(text);
    const value = text.trim() && Number.isFinite(n)
      ? Math.max(min, Math.min(max, Math.round(n)))
      : bpm;
    setText(String(value));
    if (value !== bpm) onChange(value);
  };

  return (
    <input
      className={className}
      type="number"
      min={min}
      max={max}
      step={1}
      inputMode="numeric"
      aria-label={label}
      value={text}
      onChange={(event) => {
        const { value, valueAsNumber: n } = event.currentTarget;
        setText(value);
        if (Number.isInteger(n) && n >= min && n <= max && n !== bpm) onChange(n);
      }}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          commit();
        }
      }}
    />
  );
}
