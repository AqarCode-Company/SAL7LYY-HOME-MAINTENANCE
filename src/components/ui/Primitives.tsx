import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Loader2, Star, X } from 'lucide-react';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from './MotionPrimitives';

/* =========================================================
 * BUTTON (Tactile animated button with variants & sizes)
 * ========================================================= */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon: Icon,
  fullWidth = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const variantCls: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-[#fedd16] hover:bg-[#e5c60d] text-black font-bold border border-transparent shadow-xs',
    secondary:
      'bg-neutral-900 dark:bg-neutral-100 hover:bg-neutral-800 dark:hover:bg-white text-white dark:text-neutral-950 font-bold border border-transparent',
    outline:
      'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 hover:border-[#fedd16] text-neutral-800 dark:text-neutral-100 font-semibold',
    ghost:
      'bg-transparent border border-transparent hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200 font-semibold',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white font-bold border border-transparent',
  };

  const sizeCls: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'h-8 px-3 rounded-lg text-xs gap-1.5',
    md: 'h-10 px-4 rounded-lg text-xs sm:text-sm gap-2',
    lg: 'h-11 px-6 rounded-lg text-sm gap-2',
  };

  return (
    <motion.button
      type={type}
      whileTap={disabled || loading ? undefined : { scale: 0.97 }}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${
        variantCls[variant]
      } ${sizeCls[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
      ) : Icon ? (
        <Icon className="w-4 h-4 shrink-0" />
      ) : null}
      {children}
    </motion.button>
  );
}

/* =========================================================
 * FORM FIELD, INPUT & TEXTAREA
 * ========================================================= */
export function Field({
  label,
  hint,
  error,
  children,
  className = '',
}: {
  label?: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">{label}</label>
          {hint && <span className="text-[11px] text-neutral-500">{hint}</span>}
        </div>
      )}
      {children}
      {error && <p className="text-[11px] text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  icon?: React.ComponentType<{ className?: string }>;
}

export function Input({ icon: Icon, className = '', ...rest }: InputProps) {
  if (Icon) {
    return (
      <div className="relative w-full">
        <Icon className="w-4 h-4 text-neutral-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
        <input
          className={`w-full h-11 ps-9 pe-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#fedd16] focus:border-transparent transition-shadow disabled:opacity-60 ${className}`}
          {...rest}
        />
      </div>
    );
  }

  return (
    <input
      className={`w-full h-11 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#fedd16] focus:border-transparent transition-shadow disabled:opacity-60 ${className}`}
      {...rest}
    />
  );
}

export function Textarea({ className = '', ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`w-full p-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#fedd16] focus:border-transparent transition-shadow disabled:opacity-60 ${className}`}
      {...rest}
    />
  );
}

/* =========================================================
 * CARD CONTAINER
 * ========================================================= */
export function Card({
  children,
  className = '',
  padding = 'md',
}: {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}) {
  const padCls =
    padding === 'none' ? '' : padding === 'sm' ? 'p-4' : padding === 'lg' ? 'p-6 sm:p-8' : 'p-5 sm:p-6';
  return (
    <div
      className={`rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 ${padCls} ${className}`}
    >
      {children}
    </div>
  );
}

/* =========================================================
 * SWITCH / TOGGLE (Accessible animated spring switch)
 * ========================================================= */
export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2.5 text-xs font-bold disabled:opacity-50 cursor-pointer"
    >
      <span
        className={`relative inline-flex items-center w-10 h-6 rounded-full p-0.5 transition-colors ${
          checked ? 'bg-emerald-600' : 'bg-neutral-300 dark:bg-neutral-700'
        }`}
      >
        <motion.span
          layout
          transition={SPRING_SNAPPY}
          className={`w-5 h-5 rounded-full bg-white shadow-sm ${checked ? 'ms-auto' : ''}`}
        />
      </span>
      {label && <span className="text-neutral-800 dark:text-neutral-200 whitespace-nowrap">{label}</span>}
    </button>
  );
}

/* =========================================================
 * ACCORDION ITEM (Smooth GPU height/opacity collapse)
 * ========================================================= */
export function AccordionItem({
  title,
  open,
  onToggle,
  children,
}: {
  title: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-xl border transition-colors ${
        open
          ? 'border-[#fedd16] bg-neutral-50/70 dark:bg-neutral-900'
          : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 hover:border-neutral-300 dark:hover:border-neutral-700'
      }`}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="w-full px-5 py-4 text-start flex items-center justify-between gap-4 font-bold text-sm sm:text-base"
      >
        <span>{title}</span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
          className="shrink-0"
        >
          <ChevronDown className={`w-4 h-4 ${open ? 'text-[#eab308]' : 'text-neutral-400'}`} />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-4 text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* =========================================================
 * TOOLTIP (Hover + Keyboard Focus Accessible, RTL-safe)
 * ========================================================= */
export function Tooltip({
  content,
  children,
  placement = 'bottom',
}: {
  content: React.ReactNode;
  children: React.ReactNode;
  placement?: 'top' | 'bottom' | 'start' | 'end';
}) {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();

  const placementClasses: Record<typeof placement, string> = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    start: 'top-1/2 -translate-y-1/2 end-full me-2',
    end: 'top-1/2 -translate-y-1/2 start-full ms-2',
  };

  const motionOffset: Record<typeof placement, { x: number; y: number }> = {
    top: { x: 0, y: 4 },
    bottom: { x: 0, y: -4 },
    start: { x: 4, y: 0 },
    end: { x: -4, y: 0 },
  };
  const offset = motionOffset[placement];

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      <span aria-describedby={open ? tooltipId : undefined} className="inline-flex">
        {children}
      </span>
      <AnimatePresence>
        {open && content && (
          <span className={`pointer-events-none hidden sm:block absolute z-50 ${placementClasses[placement]}`}>
            <motion.span
              id={tooltipId}
              role="tooltip"
              initial={{ opacity: 0, scale: 0.94, x: offset.x, y: offset.y }}
              animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, x: offset.x * 0.6, y: offset.y * 0.6 }}
              transition={{ duration: 0.13, ease: EASE_OUT_EXPO }}
              className="block px-2.5 py-1.5 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 text-[11px] font-semibold shadow-lg whitespace-nowrap"
            >
              {content}
            </motion.span>
          </span>
        )}
      </AnimatePresence>
    </span>
  );
}

/* =========================================================
 * DROPDOWN (Click-outside, Escape-to-close, ARIA menu)
 * ========================================================= */
export function Dropdown({
  trigger,
  children,
  align = 'end',
  panelClassName = 'w-60',
  fullWidth = false,
  disabled = false,
  open: controlledOpen,
  onOpenChange,
}: {
  trigger: React.ReactNode | ((open: boolean) => React.ReactNode);
  children: React.ReactNode | ((close: () => void) => React.ReactNode);
  align?: 'start' | 'end';
  panelClassName?: string;
  fullWidth?: boolean;
  disabled?: boolean;
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (disabled && next) return;
    if (!isControlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  const containerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
    width?: number;
    origin: 'top' | 'bottom';
  } | null>(null);

  const updateCoords = useCallback(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const isRtl = document.documentElement.dir === 'rtl';
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < 240 && rect.top > spaceBelow;

    const anchorStartToLeft = (align === 'start' && !isRtl) || (align === 'end' && isRtl);
    const next: {
      top?: number;
      bottom?: number;
      left?: number;
      right?: number;
      width?: number;
      origin: 'top' | 'bottom';
    } = {
      origin: openUpward ? 'bottom' : 'top',
    };

    if (openUpward) {
      next.bottom = Math.max(8, window.innerHeight - rect.top + 6);
    } else {
      next.top = Math.min(window.innerHeight - 40, rect.bottom + 6);
    }

    if (fullWidth) {
      next.left = Math.max(8, rect.left);
      next.width = rect.width;
    } else if (anchorStartToLeft) {
      next.left = Math.max(8, Math.min(rect.left, window.innerWidth - 260));
    } else {
      next.right = Math.max(8, Math.min(window.innerWidth - rect.right, window.innerWidth - 260));
    }

    setCoords(next);
  }, [align, fullWidth]);

  useEffect(() => {
    if (!isOpen) {
      setCoords(null);
      return;
    }
    updateCoords();

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (containerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('scroll', updateCoords, true);
    window.addEventListener('resize', updateCoords);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('scroll', updateCoords, true);
      window.removeEventListener('resize', updateCoords);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, updateCoords]);

  const menuContent = (
    <AnimatePresence>
      {isOpen && coords && (
        <motion.div
          ref={menuRef}
          role="menu"
          initial={{ opacity: 0, y: coords.origin === 'top' ? -6 : 6, scale: 0.96, filter: 'blur(2px)' }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: coords.origin === 'top' ? -4 : 4, scale: 0.96, filter: 'blur(1px)' }}
          transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
          style={{
            position: 'fixed',
            top: coords.top,
            bottom: coords.bottom,
            left: coords.left,
            right: coords.right,
            width: coords.width,
          }}
          className={`z-[70] ${
            coords.origin === 'top' ? 'origin-top' : 'origin-bottom'
          } rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl p-1.5 max-w-[calc(100vw-1rem)] ${panelClassName}`}
        >
          {typeof children === 'function' ? children(() => setOpen(false)) : children}
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div ref={containerRef} className={`relative ${fullWidth ? 'block w-full' : 'inline-flex'}`}>
      <div
        onClick={() => setOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className={fullWidth ? 'block w-full' : 'inline-flex'}
      >
        {typeof trigger === 'function' ? trigger(isOpen) : trigger}
      </div>

      {typeof document !== 'undefined' ? createPortal(menuContent, document.body) : null}
    </div>
  );
}

export function DropdownItem({
  icon: Icon,
  label,
  hint,
  danger,
  active,
  onClick,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  label: string;
  hint?: string;
  danger?: boolean;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <motion.button
      type="button"
      role="menuitem"
      whileTap={{ scale: 0.985 }}
      onClick={onClick}
      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-start transition-colors ${
        danger
          ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
          : active
          ? 'bg-[#fedd16]/20 text-neutral-950 dark:text-[#fedd16]'
          : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
      }`}
    >
      <span className="inline-flex items-center gap-2 min-w-0">
        {Icon && <Icon className="w-4 h-4 shrink-0 opacity-80" />}
        <span className="truncate">{label}</span>
      </span>
      <span className="inline-flex items-center gap-1.5 shrink-0">
        {hint && <span className="font-mono-tabular text-[10px] text-neutral-400">{hint}</span>}
        {active && <Check className="w-3.5 h-3.5 text-[#eab308]" />}
      </span>
    </motion.button>
  );
}

export function DropdownDivider() {
  return <div className="my-1 border-t border-neutral-200 dark:border-neutral-800" />;
}

/* =========================================================
 * SELECT DROPDOWN (Accessible Custom Filter / Form Picker)
 * ========================================================= */
export interface SelectOption<T extends string> {
  value: T;
  label: string;
  badge?: string | number;
  icon?: React.ComponentType<{ className?: string }>;
}

export function SelectDropdown<T extends string>({
  value,
  options,
  onChange,
  label,
  placeholder,
  fullWidth = false,
  size = 'md',
  align = 'start',
  disabled = false,
  className = '',
}: {
  value: T;
  options: Array<SelectOption<T>>;
  onChange: (next: T) => void;
  label?: string;
  placeholder?: string;
  fullWidth?: boolean;
  size?: 'sm' | 'md';
  align?: 'start' | 'end';
  disabled?: boolean;
  className?: string;
}) {
  const current = options.find((o) => o.value === value);
  const displayLabel = current?.label ?? placeholder ?? '';

  const sizeCls = size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-11 px-3 text-xs sm:text-sm';

  return (
    <Dropdown
      align={align}
      fullWidth={fullWidth}
      disabled={disabled}
      panelClassName={fullWidth ? 'max-h-72 overflow-y-auto' : 'w-64 max-h-72 overflow-y-auto'}
      trigger={(open) => (
        <motion.button
          type="button"
          whileTap={disabled ? undefined : { scale: 0.99 }}
          disabled={disabled}
          className={`${sizeCls} ${
            fullWidth ? 'w-full' : ''
          } rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-semibold text-neutral-800 dark:text-neutral-100 inline-flex items-center justify-between gap-2 hover:border-[#fedd16] focus:outline-none focus:ring-2 focus:ring-[#fedd16] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${className}`}
        >
          <span className="truncate text-start">
            {label ? <span className="text-neutral-400 me-1.5 font-normal">{label}:</span> : null}
            <span className={!current && placeholder ? 'text-neutral-400 font-normal' : ''}>
              {displayLabel}
            </span>
          </span>
          <motion.span
            animate={{ rotate: open ? 180 : 0 }}
            transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
            className="inline-flex shrink-0"
          >
            <ChevronDown className="w-4 h-4 text-neutral-400" />
          </motion.span>
        </motion.button>
      )}
    >
      {(close) => (
        <div className="space-y-0.5">
          {options.map((opt) => (
            <DropdownItem
              key={opt.value || '__empty__'}
              icon={opt.icon}
              label={opt.label}
              hint={opt.badge !== undefined ? String(opt.badge) : undefined}
              active={opt.value === value}
              onClick={() => {
                onChange(opt.value);
                close();
              }}
            />
          ))}
        </div>
      )}
    </Dropdown>
  );
}

/* =========================================================
 * SCROLL TABS (Single-line scrollable tabs + sliding layoutId indicator)
 * ========================================================= */
export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  count?: number;
}

export function ScrollTabs<T extends string>({
  items,
  activeId,
  onChange,
}: {
  items: Array<TabItem<T>>;
  activeId: T;
  onChange: (id: T) => void;
}) {
  const groupId = useId();

  return (
    <div
      role="tablist"
      className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.id === activeId;
        return (
          <motion.button
            key={item.id}
            role="tab"
            type="button"
            whileTap={{ scale: 0.97 }}
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`relative inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              active
                ? 'text-black'
                : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`scroll-tab-bg-${groupId}`}
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-lg bg-[#fedd16] shadow-xs"
              />
            )}
            {Icon && <Icon className="relative z-10 w-4 h-4 shrink-0" />}
            <span className="relative z-10">{item.label}</span>
            {item.count !== undefined && item.count > 0 && (
              <span
                className={`relative z-10 px-1.5 py-0.5 rounded-md font-mono-tabular text-[10px] leading-none ${
                  active ? 'bg-black/15 text-black' : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200'
                }`}
              >
                {item.count}
              </span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}

/* =========================================================
 * ACCESSIBLE MODAL + CONFIRM DIALOG + IMAGE LIGHTBOX
 * ========================================================= */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-lg',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={SPRING_SNAPPY}
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${maxWidth} rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col`}
          >
            <div className="px-5 sm:px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                {subtitle && <div className="font-mono-tabular text-xs font-bold text-neutral-500 truncate">{subtitle}</div>}
                <h2 id={titleId} className="font-display font-bold text-base sm:text-lg truncate">
                  {title}
                </h2>
              </div>
              <motion.button
                type="button"
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.88 }}
                transition={{ duration: 0.15 }}
                onClick={onClose}
                aria-label="Close"
                className="p-2 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </motion.button>
            </div>
            <div className="overflow-y-auto">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  danger = false,
  loading = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="p-5 sm:p-6 space-y-5">
        <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">{description}</p>
        <div className="flex items-center justify-end gap-2.5">
          <Button variant="outline" size="sm" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            size="sm"
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function ImageLightbox({
  src,
  alt,
  onClose,
}: {
  src: string | null;
  alt?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [src, onClose]);

  return (
    <AnimatePresence>
      {src && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={onClose}
        >
          <motion.button
            type="button"
            whileHover={{ scale: 1.08, rotate: 90 }}
            whileTap={{ scale: 0.9 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            aria-label="Close preview"
            className="absolute top-4 end-4 p-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </motion.button>
          <motion.img
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={SPRING_SNAPPY}
            src={src}
            alt={alt || 'Uploaded photo'}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85dvh] rounded-xl object-contain shadow-2xl border border-white/10"
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* =========================================================
 * STAR RATING DISPLAY
 * ========================================================= */
export function StarRatingDisplay({
  rating,
  size = 'sm',
  showNumeric = true,
}: {
  rating: number;
  size?: 'xs' | 'sm' | 'md';
  showNumeric?: boolean;
}) {
  const iconCls = size === 'xs' ? 'w-3.5 h-3.5' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';
  const rounded = Math.round(rating);
  return (
    <span className="inline-flex items-center gap-1">
      <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            className={`${iconCls} transition-colors ${
              i <= rounded ? 'fill-[#fedd16] text-[#eab308]' : 'text-neutral-300 dark:text-neutral-700'
            }`}
          />
        ))}
      </span>
      {showNumeric && <span className="font-mono-tabular text-xs font-bold">{Number(rating).toFixed(1)}</span>}
    </span>
  );
}
