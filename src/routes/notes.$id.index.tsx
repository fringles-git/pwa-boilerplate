import { createFileRoute } from "@tanstack/react-router";
import { NoteNotFound } from "../features/notes/note-not-found";
import { NotePage } from "../features/notes/note-page";
import { noteRoute } from "../features/notes/notes";
import { pageTitle } from "../lib/title";

export const Route = createFileRoute("/notes/$id/")({
  ...noteRoute,
  head: ({ loaderData }) => pageTitle(loaderData?.title ?? "Note not found"),
  notFoundComponent: NoteNotFound,
  component: function Page() {
    const note = Route.useLoaderData();
    return <NotePage key={note.id} initial={note} />;
  },
});
