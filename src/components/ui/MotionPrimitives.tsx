import React, { useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';

export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;
export const SPRING_SNAPPY = { type: 'spring', stiffness: 460, damping: 32, mass: 0.8 } as const;
export const SPRING_GENTLE = { type: 'spring', stiffness: 300, damping: 28, mass: 0.9 } as const;

/* =========================================================
 * SCROLL PROGRESS BAR (RTL-aware via scaleX + origin-start)
 * ========================================================= */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 34,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed top-0 inset-x-0 h-[2.5px] bg-[#fedd16] origin-start z-50 pointer-events-none"
    />
  );
}

/* =========================================================
 * MOTION REVEAL (Viewport GPU Entrance)
 * ========================================================= */
export function MotionReveal({
  children,
  className = '',
  delay = 0,
  y = 14,
  x = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  x?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? { opacity: 1 } : { opacity: 0, y, x }}
      whileInView={{ opacity: 1, y: 0, x: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.42, delay, ease: EASE_OUT_EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* =========================================================
 * STAGGER GROUP & ITEM (Fast, non-blocking grid orchestration)
 * ========================================================= */
export function StaggerGroup({
  children,
  className = '',
  stagger = 0.045,
  delayChildren = 0.02,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
  delayChildren?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? 'visible' : 'hidden'}
      whileInView="visible"
      viewport={{ once: true, amount: 0.12 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: reduced ? 0 : stagger,
            delayChildren: reduced ? 0 : delayChildren,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = '',
  y = 14,
}: {
  children: React.ReactNode;
  className?: string;
  y?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      variants={{
        hidden: reduced ? { opacity: 1, y: 0 } : { opacity: 0, y },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.36, ease: EASE_OUT_EXPO },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* =========================================================
 * KINETIC HERO HEADLINE / BLUR-UP TEXT REVEAL
 * ========================================================= */
export function KineticTextReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 16, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.45, delay, ease: EASE_OUT_EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* =========================================================
 * SPOTLIGHT INTERACTIVE CARD (Zero re-render cursor glow + hover lift)
 * ========================================================= */
export function SpotlightCard({
  children,
  className = '',
  onClick,
  glowColor = 'rgba(254, 221, 22, 0.14)',
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  glowColor?: string;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reduced || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    cardRef.current.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    cardRef.current.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  return (
    <motion.div
      ref={cardRef}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      whileHover={reduced ? undefined : { y: -3 }}
      transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
      className={`group relative overflow-hidden ${className}`}
    >
      {!reduced && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-px opacity-0 group-hover:opacity-100 transition-opacity duration-200 rounded-[inherit]"
          style={{
            background: `radial-gradient(280px circle at var(--mx, 50%) var(--my, 50%), ${glowColor}, transparent 75%)`,
          }}
        />
      )}
      {children}
    </motion.div>
  );
}

/* =========================================================
 * ANIMATED STATISTIC COUNTER (Preserves formatted strings like "15,000+" or "90%")
 * ========================================================= */
export function AnimatedCounter({
  value,
  duration = 1.05,
  className = '',
}: {
  value: string | number;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const reduced = useReducedMotion();

  const rawStr = String(value);
  const match = rawStr.match(/^([^\d]*)([\d,]+(?:\.\d+)?)(.*)$/);
  const prefix = match?.[1] ?? '';
  const numericText = match?.[2] ?? '';
  const suffix = match?.[3] ?? '';
  const hasComma = numericText.includes(',');
  const decimals = numericText.includes('.') ? (numericText.split('.')[1]?.length ?? 0) : 0;
  const target = numericText ? Number(numericText.replace(/,/g, '')) : NaN;

  const [displayValue, setDisplayValue] = useState<string>(rawStr);

  useEffect(() => {
    if (!inView || Number.isNaN(target) || reduced) {
      setDisplayValue(rawStr);
      return;
    }

    const controls = animate(0, target, {
      duration,
      ease: EASE_OUT_EXPO,
      onUpdate: (latest) => {
        const rounded = decimals > 0 ? latest.toFixed(decimals) : Math.round(latest).toString();
        const formatted = hasComma ? Number(rounded).toLocaleString('en-US') : rounded;
        setDisplayValue(`${prefix}${formatted}${suffix}`);
      },
    });

    return () => controls.stop();
  }, [inView, target, rawStr, prefix, suffix, hasComma, decimals, duration, reduced]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {displayValue}
    </span>
  );
}

/* =========================================================
 * PARALLAX HERO SHOWCASE (Scroll-linked GPU depth for hero imagery)
 * ========================================================= */
export function ParallaxHeroFrame({
  children,
  background,
}: {
  children: React.ReactNode;
  background?: React.ReactNode;
}) {
  const containerRef = useRef<HTMLElement | null>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], reduced ? [0, 0] : [0, 44]);
  const bgScale = useTransform(scrollYProgress, [0, 1], reduced ? [1, 1] : [1, 1.06]);

  return (
    <section ref={containerRef} className="relative overflow-hidden bg-neutral-950 text-white">
      {background && (
        <motion.div
          aria-hidden="true"
          style={{ y: bgY, scale: bgScale }}
          className="absolute inset-0 pointer-events-none"
        >
          {background}
        </motion.div>
      )}
      {children}
    </section>
  );
}

/* =========================================================
 * MAGNETIC PRESSABLE CTA WRAPPER
 * ========================================================= */
export function TactileButtonWrapper({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      whileHover={reduced ? undefined : { scale: 1.015 }}
      whileTap={reduced ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.14, ease: EASE_OUT_EXPO }}
      className={`inline-flex ${className}`}
    >
      {children}
    </motion.div>
  );
}

/* =========================================================
 * ROUTE ENTRANCE WRAPPER (Non-blocking, instant DOM presence)
 * ========================================================= */
export function RouteEntrance({
  routeKey,
  children,
}: {
  routeKey: string;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      key={routeKey}
      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
    >
      {children}
    </motion.div>
  );
}
