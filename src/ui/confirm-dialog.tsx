import type { ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  type createConfirm,
} from "@ui-sdk/react/alert-dialog";

interface ConfirmDialogProps {
  /** From `createConfirm()`. Call it to ask: it resolves to whether the user agreed. */
  confirm: ReturnType<typeof createConfirm<void>>;
  title: string;
  /** What agreeing does. */
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
}

/** For what cannot be undone. When it can, do it at once and offer an undo (`deleteWithUndo`). */
export function ConfirmDialog({
  confirm,
  title,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive,
}: ConfirmDialogProps) {
  return (
    // Not a box, so that a spaced list around it adds no margin to the backdrop.
    <div className="contents">
      <AlertDialog controller={confirm.controller}>
        <AlertDialogBackdrop />
        <AlertDialogContent keepMounted>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription render={<div />}>{children}</AlertDialogDescription>
          <div className="flex flex-wrap justify-end gap-3">
            <AlertDialogClose>{cancelLabel}</AlertDialogClose>
            <AlertDialogClose
              value="confirm"
              data-variant={destructive ? "destructive" : "solid"}
              data-agent-confirm={`${title} ${confirmLabel}`}
            >
              {confirmLabel}
            </AlertDialogClose>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
