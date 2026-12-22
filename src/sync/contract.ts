import { z } from "zod";

// The whole agreement between the app and its server. `POST` one change, get `{ "ok": true }`.

export const ChangeRequestSchema = z.object({
  /** The same on every retry of a change, to recognize one already applied. */
  changeId: z.string().min(1),
  entity: z.string().min(1),
  recordId: z.string().min(1),
  op: z.enum(["upsert", "delete"]),
  /** When the user made the change. A server ignores a change older than the one it has. */
  changedAt: z.number(),
  /** The full record. Absent for a delete. */
  record: z.record(z.string(), z.unknown()).optional(),
});
export type ChangeRequest = z.infer<typeof ChangeRequestSchema>;

export const AckSchema = z.object({ ok: z.literal(true) });
