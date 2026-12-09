import { useSyncExternalStore } from 'react';

const subscribe = () => () => undefined;

/**
 * False on the server and while the browser hydrates a pre-rendered page, true from then
 * on. Parts that depend on browser-only state (the session) render what the server
 * rendered until this is true, so hydration never sees a difference.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
