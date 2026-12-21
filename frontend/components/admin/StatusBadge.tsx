import { Badge } from '@/components/shared/Badge';
import type { UploadStatus } from '@/types/api';

export const STATUS_META: Record<UploadStatus, { label: string; tone: 'green' | 'amber' | 'red' | 'navy' | 'neutral' }> = {
  VALIDATED: { label: 'Validated — ready to import', tone: 'navy' },
  VALIDATION_FAILED: { label: 'Validation errors', tone: 'red' },
  IMPORTED: { label: 'Imported', tone: 'green' },
  PARTIALLY_IMPORTED: { label: 'Partially imported', tone: 'amber' },
  IMPORT_FAILED: { label: 'Import failed', tone: 'red' },
};

export function UploadStatusBadge({ status }: { status: UploadStatus }) {
  const m = STATUS_META[status];
  return <Badge tone={m.tone}>{m.label}</Badge>;
}

export function LogStatusBadge({ status }: { status: 'SUCCESS' | 'PARTIAL' | 'FAILED' }) {
  return status === 'SUCCESS' ? <Badge tone="green">Success</Badge> : status === 'PARTIAL' ? <Badge tone="amber">Partial</Badge> : <Badge tone="red">Failed</Badge>;
}

export const TYPE_LABEL = { STATE_INDICATORS: 'State indicators', ENERGY_PROJECTS: 'Energy projects' } as const;
