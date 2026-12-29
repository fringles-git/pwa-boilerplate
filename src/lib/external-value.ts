import { useSyncExternalStore } from "react";

/** A value kept outside React, that components can follow with `useExternalValue`. */
export function externalValue<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next: T): void => {
      value = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function useExternalValue<T>(source: ReturnType<typeof externalValue<T>>): T {
  return useSyncExternalStore(source.subscribe, source.get);
}
