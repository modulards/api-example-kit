import { sentenceCase } from '#shared/utils/text';

// The badge tone and the sites filter work per group; the proxy expands a group into its statuses.
export const CONNECTED = ['established', 'maintaining'] as const;
export const CONNECTING = ['pending', 'restoring'] as const;
export const FAILED = [
  'lost',
] as const;

export const SITE_CONNECTION_STATUSES = [...CONNECTED, ...CONNECTING, ...FAILED] as const;
export type SiteConnectionStatus = typeof SITE_CONNECTION_STATUSES[number];

type ConnectionStatusTone = 'success' | 'info' | 'error' | 'neutral';

export function connectionStatusTone(status: string | null): ConnectionStatusTone {
  if ((CONNECTED as readonly string[]).includes(status ?? '')) {
    return 'success';
  }

  if ((CONNECTING as readonly string[]).includes(status ?? '')) {
    return 'info';
  }

  if ((FAILED as readonly string[]).includes(status ?? '')) {
    return 'error';
  }

  return 'neutral';
}

const LABEL_OVERRIDES: Partial<Record<SiteConnectionStatus, string>> = {
  established: 'Connection established',
  lost: 'Connection lost',
};

export function connectionStatusLabel(status: string | null): string {
  if (status === null) {
    return 'No connection attempt';
  }

  return LABEL_OVERRIDES[status as SiteConnectionStatus] ?? sentenceCase(status);
}
