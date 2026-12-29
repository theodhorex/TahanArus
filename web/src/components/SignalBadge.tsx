import { CheckCircle2, AlertTriangle, ShieldAlert } from 'lucide-react';
import type { SignalCode } from '../lib/types.ts';

interface SignalBadgeProps {
  signal: SignalCode;
  compact?: boolean;
}

export function SignalBadge({ signal, compact = false }: SignalBadgeProps) {
  if (signal === 2) {
    return (
      <span className="badge badge-red" role="status">
        <ShieldAlert size={14} aria-hidden="true" />
        <span>{compact ? 'MERAH · 0%' : 'MERAH (2) · Henti Jual'}</span>
      </span>
    );
  }
  if (signal === 1) {
    return (
      <span className="badge badge-yellow" role="status">
        <AlertTriangle size={14} aria-hidden="true" />
        <span>{compact ? 'KUNING · 50%' : 'KUNING (1) · Batas 50%'}</span>
      </span>
    );
  }
  return (
    <span className="badge badge-green" role="status">
      <CheckCircle2 size={14} aria-hidden="true" />
      <span>{compact ? 'HIJAU · 100%' : 'HIJAU (0) · Penuh 100%'}</span>
    </span>
  );
}
