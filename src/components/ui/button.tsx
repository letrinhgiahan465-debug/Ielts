import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * Buttons have a small "pressable" bottom edge, like a sticker button.
 * Every size keeps a touch target of at least 44px except `sm`, which is
 * for dense desktop tables only.
 */
export const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap font-heading font-extrabold",
    "transition-[transform,background-color,box-shadow,color] duration-150 select-none",
    "disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-[1.15em] [&_svg]:shrink-0",
    "active:translate-y-px",
  ],
  {
    variants: {
      variant: {
        primary: "bg-accent text-on-accent shadow-[var(--shadow-press)] hover:bg-accent-hover active:shadow-none",
        secondary:
          "bg-surface text-ink border-2 border-line shadow-[inset_0_-3px_0_var(--line)] hover:border-line-strong active:shadow-none",
        soft: "bg-sky text-blue hover:brightness-[0.97]",
        success: "bg-leaf text-ink-inverse shadow-[var(--shadow-press)] hover:brightness-110 active:shadow-none",
        danger: "bg-danger text-ink-inverse shadow-[var(--shadow-press)] hover:brightness-110 active:shadow-none",
        ghost: "text-ink hover:bg-sunken",
        link: "text-rose underline-offset-4 hover:underline px-0 h-auto",
      },
      size: {
        sm: "h-9 rounded-chip px-3 text-sm",
        md: "h-11 rounded-control px-5 text-[15px]",
        lg: "h-13 rounded-control px-7 text-base",
        icon: "size-11 rounded-control",
      },
      block: { true: "w-full" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, block, type = "button", ...props },
  ref,
) {
  return <button ref={ref} type={type} className={cn(buttonVariants({ variant, size, block }), className)} {...props} />;
});
