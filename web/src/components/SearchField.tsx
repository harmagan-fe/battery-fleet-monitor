import { useEffect, useRef } from 'react';

interface SearchFieldProps {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}

/**
 * The value lives in the URL, and the router updates the URL slightly after each key press.
 * A controlled input would fall back to the old text in between and move the cursor,
 * so the input keeps its own text and only follows the URL while nobody is typing.
 */
export function SearchField({ label, placeholder, value, onChange }: SearchFieldProps) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const input = ref.current!;
    if (document.activeElement !== input) input.value = value;
  }, [value]);

  return (
    <label>
      {label}
      <input
        ref={ref}
        type="search"
        placeholder={placeholder}
        defaultValue={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
