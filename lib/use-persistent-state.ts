"use client";

import {
  useCallback,
  useMemo,
  useSyncExternalStore,
  type SetStateAction,
} from "react";

// Keeps the app working in memory when localStorage is blocked or full.
const cache = new Map<string, string | null>();
const listeners = new Set<() => void>();

function read(key: string): string | null {
  if (!cache.has(key)) {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(key);
    } catch {}
    cache.set(key, raw);
  }
  return cache.get(key) ?? null;
}

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null) cache.clear();
    else cache.delete(event.key);
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function decode<T>(raw: string | null, parse: (value: unknown) => T | null) {
  if (raw === null) return null;
  try {
    return parse(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * useState backed by localStorage. The server and hydration render use
 * `fallback`, so saved data never causes a mismatch.
 * `fallback` and `parse` must be stable references.
 */
export function usePersistentState<T>(
  key: string,
  fallback: T,
  parse: (value: unknown) => T | null
) {
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null
  );
  const value = useMemo(
    () => decode(raw, parse) ?? fallback,
    [raw, parse, fallback]
  );

  const setValue = useCallback(
    (next: SetStateAction<T>) => {
      const current = decode(read(key), parse) ?? fallback;
      const resolved =
        typeof next === "function" ? (next as (prev: T) => T)(current) : next;
      const serialized = JSON.stringify(resolved);
      cache.set(key, serialized);
      try {
        window.localStorage.setItem(key, serialized);
      } catch {}
      listeners.forEach((listener) => listener());
    },
    [key, fallback, parse]
  );

  return [value, setValue] as const;
}
