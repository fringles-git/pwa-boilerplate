import { createFileRoute } from "@tanstack/react-router";
import { NoteFormPage } from "../features/notes/note-form-page";
import { NoteNotFound } from "../features/notes/note-not-found";
import { noteRoute } from "../features/notes/notes";
import { pageTitle } from "../lib/title";

export const Route = createFileRoute("/notes/$id/edit")({
  ...noteRoute,
  head: ({ loaderData }) => pageTitle(loaderData ? "Edit note" : "Note not found"),
  notFoundComponent: NoteNotFound,
  component: function Page() {
    const note = Route.useLoaderData();
    return <NoteFormPage key={note.id} note={note} />;
  },
});
