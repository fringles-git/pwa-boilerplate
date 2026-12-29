# Data

Records live in IndexedDB. Declare an entity in `src/entities.ts`:

```ts
export const entities = { tasks: z.object({ title: z.string().trim().min(1) }) };
export const tables = { tasks: ENTITY_INDEXES, ...SYNC_TABLES };
```

and use it anywhere:

```tsx
const tasks = store.collection("tasks");

const all = useLiveQuery(() => tasks.list(), []); // undefined while loading
const task = await tasks.create({ title: "Hello" }); // adds id, createdAt and updatedAt
await tasks.update(task.id, { title: "Edited" }); // false if the record is gone
await deleteWithUndo(tasks, task.id, task.title);
```

- The schema applies to every write, with its defaults and transforms. `create` and `update` reject when the data does not match, or when the device cannot save, for example because it is full.
- A schema checks the whole record again on every update and import. Its transforms must give the same result when repeated, like `.trim()`, and keep the type. Its fields must be JSON values, so that a backup can hold them.
- Reads return records as they were saved, so an old record only gets a new field through a migration.
- After a delete, move the focus: the button that had it is gone. `e2e/fixture/home-page.tsx` shows how, with `neighborOf` and `focusRecord`.
- `list()` loads every record. For thousands of them, query `db.table("tasks")` by page.
- Export, import and erase in the settings cover every entity. An import merges: the newest version of each record wins, nothing is deleted, and a file with one invalid record is refused whole.

## Migrations

Once the app is live, every change to a schema or to `tables` needs a new entry in `migrations`, in `src/entities.ts`:

```ts
export const migrations: Migration[] = [
  {
    version: 2,
    records: {
      tasks: (task) => {
        task.done ??= false; // a new field
        task.title = task.name; // a renamed one
        delete task.name;
      },
    },
  },
  { version: 3, records: {} }, // only a new table or index
];
```

The same functions update the database of each device and the backups exported by older versions. A function must depend on nothing but the record it receives. Never edit an entry once it is released.
