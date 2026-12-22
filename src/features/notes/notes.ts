import { notFound } from "@tanstack/react-router";
import { store } from "../../db";

export const notes = store.collection("notes");

/** For a route's options: loads its note, or shows its not found page. */
export const noteRoute = {
  loader: async ({ params }: { params: { id: string } }) => {
    const note = await notes.get(params.id);
    if (!note) throw notFound();
    return note;
  },
  // The database is local: read it again each time instead of keeping an older copy, which the
  // edit page would save over newer changes.
  staleTime: 0,
  gcTime: 0,
};
