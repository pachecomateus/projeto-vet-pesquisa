import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet';

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-white shadow-sm hover:bg-primary-strong focus-visible:outline-primary',
  secondary:
    'border border-line bg-white text-foreground hover:border-primary/30 hover:bg-mist focus-visible:outline-primary',
  quiet:
    'bg-transparent text-foreground hover:bg-mist focus-visible:outline-primary',
};

export function buttonStyles(
  variant: ButtonVariant = 'primary',
  className?: string,
): string {
  return cn(
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50',
    variantClasses[variant],
    className,
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
};

export function Button({
  className,
  type = 'button',
  variant = 'primary',
  ...props
}: ButtonProps) {
  return (
    <button
      className={buttonStyles(variant, className)}
      type={type}
      {...props}
    />
  );
}
