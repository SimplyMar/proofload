import { useSyncExternalStore } from 'react';

const base = import.meta.env.BASE_URL;
export const REPO_URL = 'https://github.com/sirojkhuja/proofload';

/** The path inside the app, without slashes at the ends. */
export function currentPath(): string {
  const path = window.location.pathname;
  return (path.startsWith(base) ? path.slice(base.length) : path).replace(/^\/|\/$/g, '');
}
export const href = (path: string): string => `${base}${path}`;

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function navigate(path: string): void {
  window.history.pushState(null, '', href(path));
  window.scrollTo(0, 0);
  notify();
}

export const usePath = (): string =>
  useSyncExternalStore((listener) => {
    listeners.add(listener);
    window.addEventListener('popstate', listener);
    return () => {
      listeners.delete(listener);
      window.removeEventListener('popstate', listener);
    };
  }, currentPath);
