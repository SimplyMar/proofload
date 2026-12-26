import type { ReactNode } from 'react';

/** One drawing per component kind. All share a 24 by 24 grid and the same stroke. */
const KIND_ICONS: Record<string, ReactNode> = {
  client: <path d="M4 6h16v10H4zM9 20h6M12 16v4" />,
  load_balancer: <path d="M4 12h6m0 0 8-6m-8 6h8m-8 0 8 6M20 6h.01M20 12h.01M20 18h.01" />,
  service: <path d="M4 5h16v6H4zM4 13h16v6H4zM7.5 8h.01M7.5 16h.01M11 8h5M11 16h5" />,
  cache: <path d="M13 3 5 13h6l-1 8 9-11h-6z" />,
  database: (
    <path d="M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3zM5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" />
  ),
  queue: <path d="M3 8h4v8H3zM10 8h4v8h-4zM17 8h4v8h-4z" />,
  worker: (
    <path d="M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
  ),
  rate_limiter: <path d="M4 17a8 8 0 1 1 16 0M12 17l4-6M4 17h2M18 17h2" />,
};

export function KindIcon({ kind, size = 20 }: { kind: string; size?: number }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      {KIND_ICONS[kind] ?? <path d="M5 5h14v14H5z" />}
    </svg>
  );
}

const STATUS = {
  pass: { path: 'M5 12.5l4.5 4.5L19 7.5', label: 'Passed' },
  fail: { path: 'M6 6l12 12M18 6L6 18', label: 'Failed' },
  warn: { path: 'M12 5v9M12 18.5v.5', label: 'Advice' },
  none: { path: 'M6 12h12', label: 'Not tested' },
} as const;

/** Shape and text carry the meaning. Colour only supports it. */
export function StatusIcon({ status }: { status: keyof typeof STATUS }) {
  const { path, label } = STATUS[status];
  return (
    <svg
      className={`status status-${status}`}
      viewBox="0 0 24 24"
      width="20"
      height="20"
      role="img"
      aria-label={label}
    >
      <path d={path} />
    </svg>
  );
}
