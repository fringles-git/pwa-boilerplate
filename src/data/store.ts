import type { Dexie, Table } from "dexie";
import { z } from "zod";

// The app's data, in IndexedDB. Works alone: a sync module can follow the writes through `journal`,
// but nothing here depends on one.

/** Fields the store adds to every record. */
const MetaSchema = z.object({
  id: z.string().min(1),
  createdAt: z.number().nonnegative(),
  updatedAt: z.number().nonnegative(),
});
export type RecordMeta = z.infer<typeof MetaSchema>;
export type Stored<T = unknown> = T & RecordMeta;

export type Entities = Record<string, z.ZodObject>;

/** A schema for a whole stored record, for data that comes from outside, such as a backup. */
export const storedSchema = (schema: z.ZodObject) => schema.extend(MetaSchema.shape);

/** Dexie indexes the store needs on each entity's table. Add your own after them. */
export const ENTITY_INDEXES = "id, createdAt";

export interface Change {
  entity: string;
  recordId: string;
  op: "upsert" | "delete";
}

/** What a sync module implements to follow every write. */
export interface Journal {
  /** Tables it writes to. Emptied by `erase`. */
  tables: Table[];
  /** Runs inside the write's transaction, so a write and its journal entry succeed together. */
  record(change: Change): Promise<void>;
  /** Runs after a write, or an erase, is saved. */
  committed(event: "write" | "erase"): void;
}

/** Reads and writes for one entity. Reads are live inside `useLiveQuery`. */
export interface Collection<S extends z.ZodObject> {
  /** Every record, newest first. */
  list(): Promise<Stored<z.output<S>>[]>;
  /** `null` when there is no such record, since `useLiveQuery` gives `undefined` while loading. */
  get(id: string): Promise<Stored<z.output<S>> | null>;
  /** Rejects with a `ZodError` when the data does not match the schema. */
  create(data: z.input<S>): Promise<Stored<z.output<S>>>;
  /** Resolves to false, and saves nothing, if the record is gone: another tab may have deleted it. */
  update(id: string, changes: Partial<z.input<S>>): Promise<boolean>;
  /** Deletes a record and returns it as it was, for `restore`. */
  remove(id: string): Promise<Stored<z.output<S>> | null>;
  /** Undoes `remove`. */
  restore(removed: Stored<z.output<S>>): Promise<void>;
}

export interface ImportSummary {
  added: number;
  /** Records on the device replaced by a newer version from the file. */
  replaced: number;
  /** Records the device already has, in the same or a newer version. */
  unchanged: number;
}

interface StoreOptions<E> {
  db: Dexie;
  /** Schema of each entity's own fields. The key is also the name of its Dexie table. */
  entities: E;
  journal?: Journal;
}

export function createStore<E extends Entities>({ db, entities, journal }: StoreOptions<E>) {
  const names = Object.keys(entities);
  const eraseChannel = `${db.name}-erased`;
  /** Tells this tab's own erase messages from those of other tabs. */
  const tabId = crypto.randomUUID();
  let askedToPersist = false;

  async function write<R>(tables: Table[], change: () => Promise<R>): Promise<R> {
    const result = await db.transaction("rw", [...tables, ...(journal?.tables ?? [])], change);
    journal?.committed("write");
    if (!askedToPersist) {
      askedToPersist = true;
      // Asks the browser not to evict the data. Here and not at startup, since Firefox prompts.
      void globalThis.navigator?.storage?.persist?.();
    }
    return result;
  }

  return {
    collection<K extends keyof E & string>(name: K): Collection<E[K]> {
      type Row = Stored<z.output<E[K]>>;
      const schema = entities[name]!;
      const table = db.table<Row, string>(name);

      async function save(row: Row): Promise<void> {
        await table.put(row);
        await journal?.record({ entity: name, recordId: row.id, op: "upsert" });
      }

      return {
        list: () => table.orderBy("createdAt").reverse().toArray(),

        get: async (id) => (await table.get(id)) ?? null,

        async create(data) {
          const now = Date.now();
          const meta: RecordMeta = { id: crypto.randomUUID(), createdAt: now, updatedAt: now };
          const row = { ...schema.parse(data), ...meta } as Row;
          await write([table], () => save(row));
          return row;
        },

        update: (id, changes) =>
          write([table], async () => {
            const current = await table.get(id);
            if (!current) return false;
            const { createdAt } = current;
            const fields = schema.parse({ ...current, ...changes });
            await save({ ...fields, id, createdAt, updatedAt: Date.now() } as Row);
            return true;
          }),

        remove: (id) =>
          write([table], async () => {
            const current = await table.get(id);
            if (!current) return null;
            await table.delete(id);
            await journal?.record({ entity: name, recordId: id, op: "delete" });
            return current;
          }),

        restore: (removed) => write([table], () => save(removed)),
      };
    },

    /** Every record, by entity. */
    exportRecords(): Promise<Record<string, Stored[]>> {
      // One transaction, so records of different entities match each other. On every table, since
      // IndexedDB refuses one on none: an app may have no entity yet.
      return db.transaction("r", db.tables, async () => {
        const data: Record<string, Stored[]> = {};
        for (const name of names) data[name] = await db.table(name).orderBy("createdAt").toArray();
        return data;
      });
    },

    /**
     * Merges records into the device's, all or nothing. The newest version of a record wins, and
     * nothing is deleted. Expects data checked by `readBackup`. With `dryRun`, only counts.
     */
    importRecords(data: Record<string, Stored[]>, { dryRun = false } = {}): Promise<ImportSummary> {
      const tables = Object.keys(data).map((name) => db.table<Stored, string>(name));
      const merge = async () => {
        const summary: ImportSummary = { added: 0, replaced: 0, unchanged: 0 };
        for (const table of tables) {
          for (const record of data[table.name]!) {
            const current = await table.get(record.id);
            if (current && current.updatedAt >= record.updatedAt) {
              summary.unchanged += 1;
              continue;
            }
            summary[current ? "replaced" : "added"] += 1;
            if (dryRun) continue;
            await table.put(record);
            await journal?.record({ entity: table.name, recordId: record.id, op: "upsert" });
          }
        }
        return summary;
      };
      return dryRun ? db.transaction("r", db.tables, merge) : write(tables, merge);
    },

    /** Deletes every record on this device. A server, if there is one, is not told. */
    async erase(): Promise<void> {
      const tables = [...names.map((name) => db.table(name)), ...(journal?.tables ?? [])];
      await db.transaction("rw", db.tables, () =>
        Promise.all(tables.map((table) => table.clear())),
      );
      journal?.committed("erase");
      const channel = new BroadcastChannel(eraseChannel);
      channel.postMessage(tabId);
      channel.close();
    },

    /** Calls back when another tab erases the data. Returns a cleanup function. */
    onErasedElsewhere(callback: () => void): () => void {
      const channel = new BroadcastChannel(eraseChannel);
      channel.addEventListener("message", (event) => {
        if (event.data !== tabId) callback();
      });
      return () => channel.close();
    },
  };
}
