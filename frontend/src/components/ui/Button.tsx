import { forwardRef } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size    = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 font-bold rounded-xl transition-all duration-200 " +
  "disabled:opacity-50 disabled:cursor-not-allowed motion-safe:hover:scale-[1.02] motion-safe:active:scale-[0.98] motion-reduce:transition-none " +
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-plu-ink dark:focus-visible:ring-plu-yellow";

const variants: Record<Variant, string> = {
  primary:   "bg-[var(--plu-accent)] text-black hover:bg-[var(--plu-accent-hover)] shadow-[0_4px_14px_0_rgba(255,200,0,0.39)] hover:shadow-[0_6px_20px_rgba(255,200,0,0.5)]",
  secondary: "bg-surface text-text border-2 border-border hover:border-text shadow-sm hover:shadow-md",
  ghost:     "text-text hover:bg-ink-50 dark:hover:bg-ink-800",
  danger:    "bg-[var(--plu-danger)] text-white hover:bg-[var(--plu-danger-hover)] shadow-[0_4px_14px_0_rgba(255,0,51,0.39)] hover:shadow-[0_6px_20px_rgba(255,0,51,0.5)]",
};

const sizes: Record<Size, string> = {
  sm: "h-9  px-4 text-sm",
  md: "h-11 px-6 text-[15px]",
  lg: "h-13 px-8 text-base",
};

export const Button = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean }
>(({ variant = "primary", size = "md", loading, className = "", children, disabled, ...rest }, ref) => (
  <button
    ref={ref}
    disabled={disabled || loading}
    className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
    {...rest}
  >
    {loading && <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />}
    {children}
  </button>
));
Button.displayName = "Button";
