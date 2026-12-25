"use client";

import React, { useLayoutEffect, useRef } from "react";

interface ModalProps {
  labelledBy: string;
  className?: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** Native modal dialog: traps and restores focus; closes on Escape or backdrop. */
export default function Modal({
  labelledBy,
  className = "",
  onClose,
  children,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (!ref.current?.open) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`m-auto w-[calc(100%-2rem)] rounded-[28px] bg-white p-0 text-[#17231D] shadow-xl backdrop:bg-black/40 ${className}`}
    >
      {children}
    </dialog>
  );
}
