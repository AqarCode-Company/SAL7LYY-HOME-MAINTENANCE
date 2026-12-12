import { CheckCircle2, Clock, AlertCircle, Wrench, Truck, XCircle, ShieldCheck } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';

const STATUS_STYLE: Record<string, { text: string; icon: typeof Clock }> = {
  completed: { text: 'text-emerald-700 dark:text-emerald-400', icon: CheckCircle2 },
  paid: { text: 'text-emerald-700 dark:text-emerald-400', icon: CheckCircle2 },
  approved: { text: 'text-emerald-700 dark:text-emerald-400', icon: ShieldCheck },
  active: { text: 'text-emerald-700 dark:text-emerald-400', icon: CheckCircle2 },
  resolved: { text: 'text-emerald-700 dark:text-emerald-400', icon: CheckCircle2 },
  cancelled: { text: 'text-rose-700 dark:text-rose-400', icon: XCircle },
  rejected: { text: 'text-rose-700 dark:text-rose-400', icon: XCircle },
  disputed: { text: 'text-rose-700 dark:text-rose-400', icon: AlertCircle },
  suspended: { text: 'text-rose-700 dark:text-rose-400', icon: AlertCircle },
  on_the_way: { text: 'text-sky-700 dark:text-sky-400', icon: Truck },
  technician_assigned: { text: 'text-sky-700 dark:text-sky-400', icon: Wrench },
  in_progress: { text: 'text-amber-700 dark:text-amber-400', icon: Wrench },
  inspection: { text: 'text-amber-700 dark:text-amber-400', icon: Wrench },
  waiting_parts: { text: 'text-amber-700 dark:text-amber-400', icon: Clock },
  planned: { text: 'text-neutral-600 dark:text-neutral-400', icon: Clock },
};

export function StatusBadge({ status }: { status: string }) {
  const { statusLabel } = useI18n();
  const cfg = STATUS_STYLE[status] || { text: 'text-neutral-700 dark:text-neutral-300', icon: Clock };
  const Icon = cfg.icon;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${cfg.text}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{statusLabel(status)}</span>
    </span>
  );
}
