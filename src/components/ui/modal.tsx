"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  /** Decorative art shown above the title, such as a mascot. */
  art?: ReactNode;
  className?: string;
}

/**
 * Accessible modal built on the native <dialog> element: the browser handles
 * focus trapping, Escape to close and the inert background for us.
 */
export function Modal({ open, onClose, title, description, children, footer, art, className }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClose={onClose}
      onClick={(event) => {
        // Clicking the backdrop (the dialog element itself) closes the modal.
        if (event.target === event.currentTarget) onClose();
      }}
      className={cn(
        "m-auto w-[min(92vw,28rem)] rounded-panel border border-line bg-surface p-0 text-ink shadow-lift",
        "backdrop:bg-[rgb(40_30_40/0.45)] backdrop:backdrop-blur-[2px] open:animate-pop",
        className,
      )}
    >
      <div className="relative p-6 sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 grid size-11 place-items-center rounded-full text-ink-muted hover:bg-sunken"
        >
          <X className="size-5" />
        </button>
        {art && <div className="mb-3 flex justify-center">{art}</div>}
        <h2 id={titleId} className="pr-8 font-heading text-xl font-extrabold">
          {title}
        </h2>
        {description && (
          <p id={descId} className="mt-1.5 text-ink-muted">
            {description}
          </p>
        )}
        {children && <div className="mt-4">{children}</div>}
        {footer && <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div>}
      </div>
    </dialog>
  );
}
