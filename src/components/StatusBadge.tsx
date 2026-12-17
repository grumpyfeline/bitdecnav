import { BuildingStatus } from '../types';

const STATUS_META: Record<
  BuildingStatus,
  { container: string; dot: string; label: string }
> = {
  open: {
    container: 'bg-status-open-container text-on-status-open-container',
    dot: 'bg-status-open',
    label: 'Open',
  },
  event: {
    container: 'bg-status-event-container text-on-status-event-container',
    dot: 'bg-status-event',
    label: 'Event',
  },
  closed: {
    container: 'bg-status-closed-container text-on-status-closed-container',
    dot: 'bg-status-closed',
    label: 'Closed',
  },
};

export function StatusBadge({
  status,
  size = 'sm',
}: {
  status: BuildingStatus;
  size?: 'sm' | 'md';
}) {
  const meta = STATUS_META[status];
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-gutter-xs ${
        size === 'md' ? 'px-gutter-md' : 'px-gutter-sm'
      } py-gutter-xs rounded-full shrink-0 ${meta.container}`}
    >
      <span className={`w-2 h-2 rounded-full ${meta.dot}`} aria-hidden="true" />
      <span className="font-body text-label-sm whitespace-nowrap">{meta.label}</span>
    </span>
  );
}
