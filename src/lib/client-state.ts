import { useSyncExternalStore } from "react";

/**
 * Read-only subscriptions to browser state. Using useSyncExternalStore (instead of
 * setState inside useEffect) keeps server and client markup identical: the server
 * snapshot is used during hydration, then the client value takes over.
 */

const CHANGE_EVENT = "neroma-local-change";

// In-memory fallback so the app keeps working when storage is blocked (private mode, etc.).
const memory = new Map<string, string>();

export function getLocal(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

export function setLocal(key: string, value: string): void {
  memory.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // Blocked storage: the memory copy still serves this visit.
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: key }));
}

function subscribeLocal(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

/** Current stored string for a key; re-renders when setLocal writes any key. */
export function useLocal(key: string): string | null {
  return useSyncExternalStore(subscribeLocal, () => getLocal(key), () => null);
}

const noopSubscribe = () => () => {};

/** False during server render and hydration, true after the client has mounted. */
export function useIsClient(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

/** Whether <html> has the "dark" class. Follows changes made by the inline theme script and by toggles. */
export function useHtmlIsDark(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const observer = new MutationObserver(onChange);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      return () => observer.disconnect();
    },
    () => document.documentElement.classList.contains("dark"),
    () => true,
  );
}
