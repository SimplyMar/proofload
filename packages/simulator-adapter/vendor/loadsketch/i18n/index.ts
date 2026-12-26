// PROOFLOAD SHIM. This file is not from upstream.
// Upstream's src/i18n/index.ts loads language catalogues with import.meta.glob and node:fs. The
// engine only needs English message formatting, so this shim provides the four names it imports.
// See docs/architecture/upstream-integration.md.

export const stripContext = (message: string): string => {
  const at = message.indexOf('@@');
  return at < 0 ? message : message.slice(0, at);
};

export function t(message: string, vars?: Record<string, string | number>): string {
  const text = stripContext(message);
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(vars, key) ? String(vars[key]) : match,
  );
}

export const tx = (message: string): string => message;

export const getLocaleInfo = (): { wordSeparator: string } => ({ wordSeparator: ' ' });
