"use client";

import { useRef, useEffect } from "react";

interface CurrencyInputProps {
  value: number | ""; // numeric value in reais (e.g. 1234.56)
  onChange: (value: number | "") => void;
  placeholder?: string;
  className?: string;
  required?: boolean;
  autoFocus?: boolean;
  min?: number;
}

/** Format a numeric value (reais) to Brazilian display string: "1.234,56" */
export function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Parse a formatted string back to number. Returns "" if empty. */
function parseFormatted(raw: string): number | "" {
  const digits = raw.replace(/\D/g, "");
  if (!digits || digits === "0" || digits === "00") return "";
  const cents = parseInt(digits, 10);
  return cents / 100;
}

/**
 * Currency input that formats as the user types.
 * Internally works in "cents as string of digits" and displays as "1.234,56".
 * `value` and `onChange` deal with plain numbers (reais, e.g. 1234.56).
 */
export function CurrencyInput({
  value,
  onChange,
  placeholder = "0,00",
  className = "",
  required,
  autoFocus,
  min,
}: CurrencyInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Display string derived from numeric value
  const displayValue = value === "" ? "" : formatCurrency(value as number);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    // Allow: backspace, delete, tab, escape, arrows, home, end
    const allowed = ["Backspace", "Delete", "Tab", "Escape", "ArrowLeft", "ArrowRight", "Home", "End"];
    if (allowed.includes(e.key)) return;
    // Block anything that isn't a digit
    if (!/^\d$/.test(e.key)) {
      e.preventDefault();
    }
  }

  function handleInput(e: React.FormEvent<HTMLInputElement>) {
    const raw = (e.currentTarget.value || "").replace(/\D/g, "");
    const parsed = parseFormatted(raw);
    onChange(parsed);
  }

  // Keep caret at end after re-render
  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus();
      const len = inputRef.current.value.length;
      inputRef.current.setSelectionRange(len, len);
    }
  }, [autoFocus]);

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode="numeric"
      value={displayValue}
      placeholder={placeholder}
      required={required}
      autoFocus={autoFocus}
      onKeyDown={handleKeyDown}
      onInput={handleInput}
      // Prevent React's onChange from conflicting
      onChange={() => {}}
      // Validate min if provided
      onBlur={() => {
        if (min !== undefined && value !== "" && (value as number) < min) {
          onChange("");
        }
      }}
      className={className}
    />
  );
}
