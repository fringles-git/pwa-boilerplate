import { useEffect } from "react";
import {
  Toast,
  ToastAction,
  ToastClose,
  ToastRegion,
  ToastTitle,
  toast,
} from "@ui-sdk/react/toast";
import { store } from "../db";

/** Shows every `toast(...)` call from `@ui-sdk/react/toast`. Rendered once, in the shell. */
export function Toaster() {
  // An open Undo would bring back a record that another tab has just erased.
  useEffect(() => store.onErasedElsewhere(() => toast.dismiss()), []);

  return (
    <ToastRegion side="bottom" align="center">
      {() => (
        <Toast>
          <ToastTitle />
          <ToastAction data-variant="quiet" className="font-semibold text-accent" />
          <ToastClose aria-label="Dismiss" />
        </Toast>
      )}
    </ToastRegion>
  );
}
