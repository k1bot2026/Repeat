/**
 * AutomationActions — client component for activate / deactivate / delete buttons.
 *
 * Rendered by the server detail page; manages all mutation state client-side.
 * No optimistic UI — waits for server roundtrip, then calls router.refresh() to
 * re-fetch the updated automation row from the DB.
 *
 * Button sets by status:
 *   inactive / draft  → [Activeren] [Verwijderen]
 *   active            → [Deactiveren] [Verwijderen]
 *   paused / error    → [Activeren] [Verwijderen]
 *
 * Error handling (TASK-025):
 *   API routes now return { error: { code, message, action } } with Dutch
 *   messages already translated server-side. We use `error.message` directly
 *   in toasts. If `error.action` is present and has an href, we render a
 *   clickable link below the toast.
 */

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DeleteConfirmDialog } from "@/components/automations/delete-confirm-dialog";
import { tDetail } from "@/lib/i18n";
import type { AutomationStatus } from "@/components/automations/status-badge";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ApiErrorAction = {
  label: string;
  href?: string;
};

type ApiErrorResponse = {
  error?: {
    code?: string;
    message?: string;
    action?: ApiErrorAction | null;
  };
};

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export type AutomationActionsProps = {
  automationId: string;
  status: AutomationStatus;
};

// ---------------------------------------------------------------------------
// Helper — parse API error from a non-ok response
// ---------------------------------------------------------------------------

async function parseApiError(
  res: Response,
  fallbackMessage: string,
): Promise<{ message: string; action: ApiErrorAction | null }> {
  try {
    const data = (await res.json()) as ApiErrorResponse;
    const message = data.error?.message ?? fallbackMessage;
    const action = data.error?.action ?? null;
    return { message, action };
  } catch {
    return { message: fallbackMessage, action: null };
  }
}

// ---------------------------------------------------------------------------
// Helper — show a toast with an optional action link
// ---------------------------------------------------------------------------

function showErrorToast(
  message: string,
  action: ApiErrorAction | null,
): void {
  if (action?.href) {
    toast.error(message, {
      action: {
        label: action.label,
        onClick: () => {
          window.location.href = action.href ?? "/";
        },
      },
    });
  } else {
    toast.error(message);
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function AutomationActions({ automationId, status }: AutomationActionsProps) {
  const router = useRouter();

  /** Which action is in flight; null = none */
  type PendingAction = "activate" | "deactivate" | "delete" | null;
  const [pending, setPending] = useState<PendingAction>(null);

  /** Whether the delete confirm dialog is open */
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const anyPending = pending !== null;

  // -------------------------------------------------------------------------
  // Handlers
  // -------------------------------------------------------------------------

  async function handleActivate() {
    setPending("activate");
    try {
      const res = await fetch(`/api/automations/${automationId}/activate`, {
        method: "POST",
      });

      if (!res.ok) {
        const { message, action } = await parseApiError(
          res,
          tDetail.errors.activateFailed,
        );
        showErrorToast(message, action);
        return;
      }

      toast.success(tDetail.actions.activated);
      router.refresh();
    } catch {
      toast.error(tDetail.errors.activateFailed);
    } finally {
      setPending(null);
    }
  }

  async function handleDeactivate() {
    setPending("deactivate");
    try {
      const res = await fetch(`/api/automations/${automationId}/deactivate`, {
        method: "POST",
      });

      if (!res.ok) {
        const { message, action } = await parseApiError(
          res,
          tDetail.errors.deactivateFailed,
        );
        showErrorToast(message, action);
        return;
      }

      toast.success(tDetail.actions.deactivated);
      router.refresh();
    } catch {
      toast.error(tDetail.errors.deactivateFailed);
    } finally {
      setPending(null);
    }
  }

  async function handleDeleteConfirm() {
    setPending("delete");
    try {
      const res = await fetch(`/api/automations/${automationId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const { message, action } = await parseApiError(
          res,
          tDetail.errors.deleteFailed,
        );
        showErrorToast(message, action);
        return;
      }

      setDeleteDialogOpen(false);
      toast.success(tDetail.actions.deleted);
      router.push("/");
    } catch {
      toast.error(tDetail.errors.deleteFailed);
    } finally {
      setPending(null);
    }
  }

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  const showActivate = status !== "active";
  const showDeactivate = status === "active";

  return (
    <>
      <div className="flex flex-wrap gap-3">
        {showActivate && (
          <Button
            onClick={() => { void handleActivate(); }}
            disabled={anyPending}
            aria-busy={pending === "activate"}
          >
            {pending === "activate" ? (
              <span className="inline-flex items-center gap-2">
                <Spinner />
                {tDetail.actions.activate}
              </span>
            ) : (
              tDetail.actions.activate
            )}
          </Button>
        )}

        {showDeactivate && (
          <Button
            variant="secondary"
            onClick={() => { void handleDeactivate(); }}
            disabled={anyPending}
            aria-busy={pending === "deactivate"}
          >
            {pending === "deactivate" ? (
              <span className="inline-flex items-center gap-2">
                <Spinner />
                {tDetail.actions.deactivate}
              </span>
            ) : (
              tDetail.actions.deactivate
            )}
          </Button>
        )}

        <Button
          variant="outline"
          className="text-destructive border-destructive hover:bg-destructive hover:text-destructive-foreground"
          onClick={() => setDeleteDialogOpen(true)}
          disabled={anyPending}
        >
          {tDetail.actions.delete}
        </Button>
      </div>

      <DeleteConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={handleDeleteConfirm}
        pending={pending === "delete"}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Inline spinner — same as in delete-confirm-dialog.tsx, kept local to avoid
// a shared helper for such a small utility.
// ---------------------------------------------------------------------------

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
