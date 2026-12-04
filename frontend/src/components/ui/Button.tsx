import { motion, type HTMLMotionProps } from 'motion/react';
import type { ReactNode } from 'react';

type Variant = 'gold' | 'wine' | 'ghost';

const styles: Record<Variant, string> = {
  gold:
    'bg-[linear-gradient(135deg,#f6e39e,#d4af37_45%,#b8902a)] text-forest shadow-[0_18px_40px_-14px_rgba(212,175,55,.65)] hover:brightness-110',
  wine:
    'bg-[linear-gradient(135deg,#b4404f,#8d2535)] text-ivory shadow-[0_18px_40px_-14px_rgba(141,37,53,.8)] ring-1 ring-gold/30 hover:brightness-110',
  ghost: 'bg-ivory/5 text-ivory ring-1 ring-gold/30 hover:bg-ivory/10',
};

interface Props extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant;
  children: ReactNode;
}

export function Button({ variant = 'gold', className = '', children, ...rest }: Props) {
  return (
    <motion.button
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.97 }}
      className={`inline-flex items-center justify-center gap-2.5 rounded-full px-7 py-3.5 font-semibold tracking-wide transition-[filter,background-color] disabled:cursor-not-allowed disabled:opacity-55 ${styles[variant]} ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  );
}
