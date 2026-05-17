/**
 * DeleteConfirmDialog — AlertDialog wrapper for destructive delete confirmation.
 *
 * Uses a div-based modal overlay (CSS-driven) rather than the native <dialog>
 * element for two reasons:
 *   1. jsdom (used in tests) does not implement showModal() — native dialog
 *      would break the test suite.
 *   2. Tailwind CSS makes a div overlay equally trivial to implement.
 *
 * Props:
 *   open         — controlled open state
 *   onOpenChange — setter for open state
 *   onConfirm    — async handler called when user confirms deletion
 *   pending      — whether the delete fetch is in flight (disables confirm button)
 */

"use client";

import { Button } from "@/components/ui/button";
import { tDetail } from "@/lib/i18n";

export type DeleteConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => Promise<void>;
  pending: boolean;
};

export function DeleteConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  pending,
}: DeleteConfirmDialogProps) {
  if (!open) return null;

  function handleBackdropClick() {
    if (!pending) onOpenChange(false);
  }

  async function handleConfirm() {
    await onConfirm();
  }

  return (
    /* Backdrop */
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={handleBackdropClick}
      role="presentation"
    >
      {/* Dialog panel — stop propagation so clicking inside doesn't close */}
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
        aria-describedby="delete-dialog-body"
        className="relative z-50 w-full max-w-md rounded-lg border border-border bg-background p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="delete-dialog-title" className="text-lg font-semibold tracking-tight">
          {tDetail.deleteDialog.title}
        </h2>
        <p id="delete-dialog-body" className="mt-3 text-sm text-muted-foreground">
          {tDetail.deleteDialog.body}
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={pending}
          >
            {tDetail.deleteDialog.cancel}
          </Button>
          <Button
            variant="destructive"
            onClick={() => { void handleConfirm(); }}
            disabled={pending}
          >
            {pending ? (
              <span className="inline-flex items-center gap-2">
                <Spinner />
                {tDetail.deleteDialog.confirm}
              </span>
            ) : (
              tDetail.deleteDialog.confirm
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Minimal inline spinner — no extra dependency. */
function Spinner() {
  return (
    <svg
      className="animate-spin h-4 w-4"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}
