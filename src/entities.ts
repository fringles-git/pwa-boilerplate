import { type Migration } from "./data/migrations";
import { SYNC_TABLES } from "./sync/sync";

/**
 * What the app stores: the Zod schema of each entity's own fields. The store adds `id`, `createdAt`
 * and `updatedAt`. For example:
 *
 *   tasks: z.object({ title: z.string().trim().min(1) }),
 */
export const entities = {};

/** One table per entity, with the same name: `tasks: ENTITY_INDEXES`, from ./data/store. */
export const tables = {
  ...SYNC_TABLES,
};

/**
 * Once the app is live, add an entry here for every change to `tables`, and for every new or
 * changed field in a schema. Never edit or remove an entry that was released. For example:
 *
 *   { version: 2, records: { tasks: (task) => { task.done ??= false; } } },
 */
export const migrations: Migration[] = [];
