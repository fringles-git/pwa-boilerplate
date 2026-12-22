import { useRef, useState, type SubmitEvent } from "react";
import { useBlocker, useNavigate } from "@tanstack/react-router";
import { createConfirm } from "@ui-sdk/react/alert-dialog";
import { Button } from "@ui-sdk/react/button";
import { Field, FieldError, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { Textarea } from "@ui-sdk/react/textarea";
import { ButtonLink } from "../../ui/button-link";
import { ConfirmDialog } from "../../ui/confirm-dialog";
import { PageHeader } from "../../ui/page-header";
import { NoteSchema, TITLE_MAX, type Note } from "./note";
import { notes } from "./notes";

const confirmLeave = createConfirm<void>();

/** Creates a note, or edits the one it is given. */
export function NoteFormPage({ note }: { note?: Note }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState(note?.title ?? "");
  const [body, setBody] = useState(note?.body ?? "");
  const [pinned, setPinned] = useState(note?.pinned ?? false);
  const [titleError, setTitleError] = useState("");
  const [saveError, setSaveError] = useState("");
  const titleInput = useRef<HTMLInputElement>(null);
  const saved = useRef(false);

  const changed =
    title !== (note?.title ?? "") ||
    body !== (note?.body ?? "") ||
    pinned !== (note?.pinned ?? false);
  useBlocker({
    shouldBlockFn: async () => changed && !saved.current && !(await confirmLeave()),
    enableBeforeUnload: () => changed && !saved.current,
  });

  async function save(event: SubmitEvent) {
    event.preventDefault();
    setSaveError("");
    const result = NoteSchema.safeParse({ title, body, pinned });
    if (!result.success) {
      setTitleError(result.error.issues[0]?.message ?? "Enter a title.");
      titleInput.current?.focus();
      return;
    }
    try {
      // Another tab may have deleted the note meanwhile: what was typed is then saved as a new one.
      const updated = note && (await notes.update(note.id, result.data));
      const { id } = updated ? note : await notes.create(result.data);
      saved.current = true;
      // Replaces the form's address, so that Back does not return to it.
      await navigate({ to: "/notes/$id", params: { id }, replace: true });
    } catch {
      setSaveError("The note could not be saved. This device may be out of space.");
    }
  }

  return (
    <>
      <PageHeader title={note ? "Edit note" : "New note"} />
      <form onSubmit={save} noValidate className="space-y-5">
        <Field invalid={titleError ? true : undefined}>
          <FieldLabel>Title</FieldLabel>
          <Input
            ref={titleInput}
            name="title"
            autoComplete="off"
            maxLength={TITLE_MAX}
            required
            value={title}
            onValueChange={(value) => {
              setTitle(value);
              setTitleError("");
            }}
          />
          {titleError && <FieldError match>{titleError}</FieldError>}
        </Field>
        <Field>
          <FieldLabel>Text</FieldLabel>
          <Textarea
            name="body"
            autoComplete="off"
            rows={10}
            maxLength={20_000}
            value={body}
            onValueChange={(value) => setBody(value)}
          />
        </Field>
        <label className="flex! min-h-11 w-fit cursor-pointer items-center! gap-3! font-medium">
          <Switch name="pinned" checked={pinned} onCheckedChange={(value) => setPinned(value)}>
            <SwitchThumb />
          </Switch>
          Pin to the top
        </label>
        <p role="alert" className="text-sm text-danger empty:hidden">
          {saveError}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" data-variant="solid">
            Save note
          </Button>
          {note ? (
            <ButtonLink to="/notes/$id" params={{ id: note.id }} replace>
              Cancel
            </ButtonLink>
          ) : (
            <ButtonLink to="/notes" replace>
              Cancel
            </ButtonLink>
          )}
        </div>
      </form>
      <ConfirmDialog
        confirm={confirmLeave}
        title="Leave without saving?"
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        destructive
      >
        What you changed in this note will be lost.
      </ConfirmDialog>
    </>
  );
}
