import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { NotesPage } from "../features/notes/notes-page";
import { pageTitle } from "../lib/title";

export const Route = createFileRoute("/notes/")({
  validateSearch: z.object({ q: z.coerce.string().optional().catch(undefined) }),
  head: () => pageTitle("Notes"),
  component: function Page() {
    return <NotesPage query={Route.useSearch().q ?? ""} />;
  },
});
