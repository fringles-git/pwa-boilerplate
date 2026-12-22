import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@ui-sdk/react/button";
import { useLiveQuery } from "dexie-react-hooks";
import { Pencil, Pin, Trash2 } from "lucide-react";
import { ButtonLink } from "../../ui/button-link";
import { deleteWithUndo } from "../../ui/delete-with-undo";
import { PageHeader } from "../../ui/page-header";
import { formatDate, type Note } from "./note";
import { NoteNotFound } from "./note-not-found";
import { notes } from "./notes";

/** `initial` is what the route loaded. The page then follows changes, such as from another tab. */
export function NotePage({ initial }: { initial: Note }) {
  const navigate = useNavigate();
  /** The note being deleted, still shown until the list opens. */
  const [deleting, setDeleting] = useState<Note>();
  const current = useLiveQuery(() => notes.get(initial.id), [initial.id], initial);
  const note = current ?? deleting;
  if (!note) return <NoteNotFound />;

  async function remove(deleted: Note) {
    setDeleting(deleted);
    if (await deleteWithUndo(notes, deleted.id, deleted.title)) {
      // Replaces this address, so that Back does not return to a deleted note.
      await navigate({ to: "/notes", replace: true });
    }
    setDeleting(undefined);
  }

  return (
    <article>
      <PageHeader title={note.title} back={{ to: "/notes", label: "Notes" }}>
        <ButtonLink to="/notes/$id/edit" params={{ id: note.id }}>
          <Pencil aria-hidden="true" />
          Edit
        </ButtonLink>
        <Button data-variant="destructive" onClick={() => remove(note)}>
          <Trash2 aria-hidden="true" />
          Delete
        </Button>
      </PageHeader>
      <p className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        <span>
          Edited{" "}
          <time dateTime={new Date(note.updatedAt).toISOString()}>
            {formatDate(note.updatedAt)}
          </time>
        </span>
        {note.pinned && (
          <span className="flex items-center gap-1.5 text-accent">
            <Pin aria-hidden="true" size={14} />
            Pinned
          </span>
        )}
      </p>
      {note.body ? (
        <p className="leading-relaxed whitespace-pre-wrap wrap-anywhere">{note.body}</p>
      ) : (
        <p className="text-muted">This note has no text.</p>
      )}
    </article>
  );
}
