import Dexie from "dexie";
import { defineVersions, type Migration } from "./data/migrations";
import { ENTITY_INDEXES, createStore } from "./data/store";
import { NoteSchema } from "./features/notes/note"; // example
import { databaseName } from "./lib/account";
import { SYNC_TABLES, createSync } from "./sync/sync";

/** Zod schema of each entity's own fields. The store adds `id`, `createdAt` and `updatedAt`. */
export const entities = {
  notes: NoteSchema, // example
};

/** One table per entity, with the same name, plus those of the sync module. */
const tables = {
  notes: ENTITY_INDEXES, // example
  ...SYNC_TABLES,
};

/**
 * Once the app is live, add an entry here for every change to `tables`, and for every new or
 * changed field in a schema. Never edit or remove an entry that was released. For example:
 *
 *   { version: 2, records: { notes: (note) => { note.pinned ??= false; } } },
 */
export const migrations: Migration[] = [];

export const db = new Dexie(databaseName);
defineVersions(db, tables, migrations);

/** Off unless `VITE_SYNC_URL` is set at build time. See "Sync" in the README. */
const endpoint = import.meta.env.VITE_SYNC_URL;
export const sync = endpoint
  ? createSync({ db, entities: Object.keys(entities), endpoint })
  : undefined;

export const store = createStore({ db, entities, journal: sync?.journal });
