import * as React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from '@/lib/http';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

/**
 * Maps ChakraCore HTTP 422 field errors (`Record<string, string[]>`) directly to React Hook Form fields.
 * Handles PascalCase (.NET) to camelCase (TS) property matching automatically.
 */
export function applyApiValidationErrors<TFieldValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TFieldValues>,
): boolean {
  if (!(error instanceof ApiError) || !error.fieldErrors) {
    return false;
  }

  let mapped = false;
  for (const [rawKey, messages] of Object.entries(error.fieldErrors)) {
    if (!messages?.length || !rawKey || rawKey === '$') continue;
    const camelKey = rawKey
      .split('.')
      .map((seg) => (seg.length > 0 ? seg.charAt(0).toLowerCase() + seg.slice(1) : seg))
      .join('.');
    setError(camelKey as Path<TFieldValues>, {
      type: 'server',
      message: messages[0],
    });
    mapped = true;
  }
  return mapped;
}

/**
 * Formats an error for toast/alert display, appending Trace ID on server or unexpected failures
 * so operators can jump directly to Audit Logs.
 */
export function formatApiError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.traceId && error.statusCode >= 500) {
      return `${error.message} (Trace ID: ${error.traceId})`;
    }
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

/**
 * Exports an array of flat objects to a downloadable CSV file.
 */
export function exportToCsv<T extends Record<string, unknown>>(
  rows: T[],
  columns: { key: keyof T; label: string }[],
  filename: string,
) {
  const escape = (val: unknown) => {
    let str = val === null || val === undefined ? '' : String(val);
    if (str && /^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const header = columns.map((c) => escape(c.label)).join(',');
  const body = rows.map((row) => columns.map((c) => escape(row[c.key])).join(',')).join('\n');
  const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Debounces rapidly changing values (such as search inputs) before firing network queries.
 */
export function useDebouncedValue<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = React.useState(value);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
