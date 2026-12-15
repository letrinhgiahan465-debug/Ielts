import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: ReactNode;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox({ label, className, id, ...props }, ref) {
  return (
    <label htmlFor={id} className={cn("flex min-h-11 cursor-pointer items-center gap-3 text-ink", className)}>
      <input
        ref={ref}
        id={id}
        type="checkbox"
        className="size-5 shrink-0 cursor-pointer rounded-md accent-[var(--blue)]"
        {...props}
      />
      <span className="text-sm">{label}</span>
    </label>
  );
});
