import { createFileRoute } from "@tanstack/react-router";
import { NoteFormPage } from "../features/notes/note-form-page";
import { pageTitle } from "../lib/title";

export const Route = createFileRoute("/notes/new")({
  head: () => pageTitle("New note"),
  component: () => <NoteFormPage />,
});
