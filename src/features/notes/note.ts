import { z } from "zod";
import type { Stored } from "../../data/store";

export const TITLE_MAX = 120;

export const NoteSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(TITLE_MAX),
  body: z.string().max(20_000),
  pinned: z.boolean(),
});

export type Note = Stored<z.infer<typeof NoteSchema>>;

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
export const formatDate = (time: number) => dateFormat.format(time);

/** Pinned notes first, then the last edited, among those that contain `query`. */
export function arrangeNotes(notes: Note[], query: string): Note[] {
  const search = query.trim().toLowerCase();
  return notes
    .filter(({ title, body }) => `${title}\n${body}`.toLowerCase().includes(search))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
}
