/**
 * RunStatusIcon — decorative icon for a run's status.
 *
 * Renders a Lucide icon with semantic colour.
 * aria-hidden="true": the surrounding row's text label is the accessible label.
 *
 * Server component — no hooks needed.
 */

import { CheckCircle2, XCircle, Loader2, MinusCircle } from "lucide-react";
import type { Run } from "@/lib/db/schema";

type RunStatusIconProps = {
  status: Run["status"];
  className?: string;
};

export function RunStatusIcon({ status, className = "" }: RunStatusIconProps) {
  switch (status) {
    case "success":
      return (
        <CheckCircle2
          aria-hidden="true"
          className={`text-green-500 ${className}`}
          size={16}
        />
      );
    case "failed":
      return (
        <XCircle
          aria-hidden="true"
          className={`text-red-500 ${className}`}
          size={16}
        />
      );
    case "running":
      return (
        <Loader2
          aria-hidden="true"
          className={`text-blue-500 animate-spin ${className}`}
          size={16}
        />
      );
    case "cancelled":
    default:
      return (
        <MinusCircle
          aria-hidden="true"
          className={`text-muted-foreground ${className}`}
          size={16}
        />
      );
  }
}
