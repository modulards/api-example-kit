import { sentenceCase } from '#shared/utils/text';

type ConnectionStatusTone = 'success' | 'info' | 'error' | 'neutral';

/** Any status outside these is a connector error code. */
const STATUS_TONE: Record<string, ConnectionStatusTone> = {
  established: 'success',
  maintaining: 'success',
  pending: 'info',
  restoring: 'info',
};

export function connectionStatusTone(status: string | null): ConnectionStatusTone {
  if (status === null) {
    return 'neutral';
  }

  return STATUS_TONE[status] ?? 'error';
}

const LABEL_OVERRIDES: Record<string, string> = {
  established: 'Connection established',
  lost: 'Connection lost',
};

export function connectionStatusLabel(status: string | null): string {
  if (status === null) {
    return 'No connection attempt';
  }

  return LABEL_OVERRIDES[status] ?? sentenceCase(status);
}
