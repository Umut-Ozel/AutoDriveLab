import Link from 'next/link';
import type { ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';

interface BaseProps {
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
}

type ButtonProps =
  | (BaseProps & {
      href: string;
      onClick?: never;
      type?: never;
    })
  | (BaseProps & {
      href?: never;
      onClick?: () => void;
      type?: 'button' | 'submit' | 'reset';
    });

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-racing text-white hover:bg-racing-hover border border-racing shadow-[0_0_24px_rgba(220,38,38,0.22)]',
  secondary:
    'bg-anthracite text-white hover:bg-anthracite/80 border border-silver/20 hover:border-silver/40',
  ghost:
    'bg-transparent text-silver hover:text-white border border-transparent',
};

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const baseClasses =
    'inline-flex items-center justify-center gap-2 rounded-md px-5 py-2.5 text-sm font-medium tracking-wide transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-racing focus-visible:ring-offset-2 focus-visible:ring-offset-carbon';

  const classes = `${baseClasses} ${variantStyles[variant]} ${className}`;

  if ('href' in rest && rest.href) {
    return (
      <Link href={rest.href} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type={rest.type ?? 'button'}
      onClick={rest.onClick}
      className={classes}
    >
      {children}
    </button>
  );
}
