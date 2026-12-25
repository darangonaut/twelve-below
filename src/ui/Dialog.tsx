import { useEffect, useRef, type ReactNode } from 'react';

interface DialogProps {
  label: string;
  className?: string;
  /** Bez neho Escape nič nerobí: kartu, ktorá čaká na rozhodnutie, nesmie zavrieť. */
  onEscape?: () => void;
  children: ReactNode;
}

export function Dialog({ label, className, onEscape, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={className}
      onCancel={(event) => {
        event.preventDefault();
        onEscape?.();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        onEscape?.();
      }}
    >
      {children}
    </dialog>
  );
}
