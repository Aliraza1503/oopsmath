import type { ReactNode } from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';

interface GlassCardProps extends HTMLMotionProps<'div'> {
  children: ReactNode;
  className?: string;
  strong?: boolean;
  hover?: boolean;
}

export function GlassCard({
  children,
  className = '',
  strong = false,
  hover = false,
  ...rest
}: GlassCardProps) {
  return (
    <motion.div
      className={`${strong ? 'glass-panel-strong' : 'glass-panel'} rounded-2xl ${
        hover
          ? 'transition-all duration-200 hover:border-white/15 hover:bg-[#151C2C]/90 active:scale-[0.99]'
          : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
