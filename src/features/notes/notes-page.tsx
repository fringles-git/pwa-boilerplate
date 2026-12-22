import { Link, useNavigate } from "@tanstack/react-router";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ui-sdk/react/menu";
import { toast } from "@ui-sdk/react/toast";
import { useLiveQuery } from "dexie-react-hooks";
import { Ellipsis, NotebookText, Pencil, Pin, PinOff, Plus, SearchX, Trash2 } from "lucide-react";
import { focusRecord, neighborOf, recordTarget } from "../../lib/focus";
import { ButtonLink } from "../../ui/button-link";
import { deleteWithUndo } from "../../ui/delete-with-undo";
import { EmptyState } from "../../ui/empty-state";
import { PageHeader } from "../../ui/page-header";
import { arrangeNotes, formatDate, type Note } from "./note";
import { notes } from "./notes";

/** `query` comes from the address, so a search survives a reload and Back. */
export function NotesPage({ query }: { query: string }) {
  const navigate = useNavigate();
  const all = useLiveQuery(() => notes.list(), []);
  const found = all && arrangeNotes(all, query);

  return (
    <>
      <PageHeader title="Notes">
        <ButtonLink to="/notes/new" variant="solid">
          <Plus aria-hidden="true" />
          New note
        </ButtonLink>
      </PageHeader>

      {all && all.length > 0 && (
        <Field className="mb-4">
          <FieldLabel className="sr-only">Search notes</FieldLabel>
          <Input
            type="search"
            name="q"
            autoComplete="off"
            placeholder="Search notes…"
            value={query}
            onValueChange={(value) =>
              void navigate({ to: "/notes", search: { q: value || undefined }, replace: true })
            }
          />
        </Field>
      )}

      {all?.length === 0 && (
        <EmptyState
          icon={NotebookText}
          title="No notes yet"
          description="What you write is saved on this device, even offline."
        />
      )}
      {all && all.length > 0 && found?.length === 0 && (
        <EmptyState
          icon={SearchX}
          title="No matching notes"
          description={`Nothing contains “${query}”. Try another word.`}
        />
      )}
      {found && found.length > 0 && (
        <ul className="space-y-2">
          {found.map((note) => (
            <NoteRow key={note.id} note={note} />
          ))}
        </ul>
      )}
    </>
  );
}

function NoteRow({ note }: { note: Note }) {
  const navigate = useNavigate();
  const { id, title, body, pinned, updatedAt } = note;

  async function runAction(action: string) {
    if (action === "edit") await navigate({ to: "/notes/$id/edit", params: { id } });
    if (action === "pin") {
      await notes
        .update(id, { pinned: !pinned })
        .catch(() => toast.error(`“${title}” could not be saved. Try again.`));
    }
    if (action === "delete") {
      const next = neighborOf(id);
      if (await deleteWithUndo(notes, id, title)) void focusRecord(next);
    }
  }

  return (
    <li className="relative flex items-center gap-2 rounded-card border border-line bg-surface py-3 pr-2 pl-4 [contain-intrinsic-size:auto_4.75rem] [content-visibility:auto] hover:border-control">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {pinned && (
            <Pin role="img" aria-label="Pinned" size={15} className="shrink-0 text-accent" />
          )}
          {/* The ::after makes the whole row a target, under the menu button. */}
          <Link
            to="/notes/$id"
            params={{ id }}
            {...recordTarget(id)}
            className="min-w-0 truncate font-medium after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent"
          >
            {title}
          </Link>
        </div>
        <p className="truncate text-sm text-muted">
          <time dateTime={new Date(updatedAt).toISOString()}>{formatDate(updatedAt)}</time>
          {body && ` · ${body}`}
        </p>
      </div>
      <Menu onAction={(action) => runAction(action)}>
        <MenuTrigger data-variant="quiet" aria-label={`Actions for ${title}`} className="z-1">
          <Ellipsis aria-hidden="true" />
        </MenuTrigger>
        <MenuContent>
          <MenuItem value="edit">
            <Pencil aria-hidden="true" />
            Edit
          </MenuItem>
          <MenuItem value="pin">
            {pinned ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
            {pinned ? "Unpin" : "Pin"}
          </MenuItem>
          <MenuItem value="delete" className="text-danger">
            <Trash2 aria-hidden="true" />
            Delete
          </MenuItem>
        </MenuContent>
      </Menu>
    </li>
  );
}
