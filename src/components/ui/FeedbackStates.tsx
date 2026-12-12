import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Inbox, Info, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from './MotionPrimitives';

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
      className="border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 rounded-xl p-10 text-center flex flex-col items-center justify-center gap-3"
    >
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ ...SPRING_SNAPPY, delay: 0.05 }}
        className="w-12 h-12 rounded-lg bg-[#fedd16]/20 text-neutral-900 dark:text-[#fedd16] flex items-center justify-center"
      >
        <Inbox className="w-6 h-6" />
      </motion.div>
      <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">{title}</h3>
      <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md">{description}</p>
      {actionLabel && onAction && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={onAction}
          className="mt-2 px-5 py-2.5 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
        >
          {actionLabel}
        </motion.button>
      )}
    </motion.div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  const { t, lang } = useI18n();
  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
      className="border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
            {message || t.common.errorGeneric}
          </p>
        </div>
      </div>
      {onRetry && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={onRetry}
          className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
        >
          {lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}
        </motion.button>
      )}
    </motion.div>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-14 rounded-lg bg-neutral-100 dark:bg-neutral-800/70 animate-pulse border border-neutral-200/70 dark:border-neutral-800"
        />
      ))}
    </div>
  );
}

export function ToastRegion() {
  const { toasts, dismissToast } = useAuth();

  return (
    <div
      aria-live="polite"
      className="fixed top-20 end-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none [&>*]:pointer-events-auto"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: -12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.94 }}
            transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
            className={`relative overflow-hidden flex items-center justify-between gap-3 px-4 py-3 rounded-lg border shadow-lg text-sm font-medium ${
              toast.type === 'error'
                ? 'bg-rose-50 dark:bg-rose-950 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-100'
                : toast.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
                : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100'
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <Info className="w-4 h-4 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.85 }}
              onClick={() => dismissToast(toast.id)}
              aria-label="Close notification"
              className="p-1 opacity-70 hover:opacity-100 transition-opacity"
            >
              <X className="w-4 h-4" />
            </motion.button>
            <motion.div
              aria-hidden="true"
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: 4.5, ease: 'linear' }}
              className="absolute bottom-0 inset-x-0 h-[2px] bg-current/30 origin-start"
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
