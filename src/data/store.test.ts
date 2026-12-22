import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { z } from "zod";
import { BackupError, createBackup, readBackup } from "./backup";
import { defineVersions, type Migration } from "./migrations";
import { ENTITY_INDEXES, createStore, type Stored } from "./store";

// Uses its own entities, so these tests hold whatever the app stores.
const entities = {
  tasks: z.object({ title: z.string().trim().min(1), rank: z.number().default(0) }),
  tags: z.object({ label: z.string() }),
};
const tables = { tasks: ENTITY_INDEXES, tags: ENTITY_INDEXES };

let databases: Dexie[] = [];

function openStore(name: string = crypto.randomUUID()) {
  const db = new Dexie(name);
  defineVersions(db, tables, []);
  databases.push(db);
  const store = createStore({ db, entities });
  return { db, store, tasks: store.collection("tasks"), tags: store.collection("tags") };
}

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(databases.map((db) => db.delete()));
  databases = [];
});

describe("collections", () => {
  it("lists the newest records first and applies updates", async () => {
    const { db, tasks } = openStore();
    const first = await tasks.create({ title: "First" });
    await db.table("tasks").update(first.id, { createdAt: 1 });
    await tasks.create({ title: "Second" });
    await tasks.update(first.id, { title: "First, edited" });

    expect((await tasks.list()).map((task) => task.title)).toEqual(["Second", "First, edited"]);
    expect(await tasks.get(first.id)).toMatchObject({ createdAt: 1, rank: 0 });
  });

  it("applies the schema on every write, and saves nothing invalid", async () => {
    const { tasks } = openStore();
    const task = await tasks.create({ title: "  Trimmed  " });
    expect(task.title).toBe("Trimmed");
    await expect(tasks.create({ title: " " })).rejects.toThrow(z.ZodError);
    await expect(tasks.update(task.id, { title: "" })).rejects.toThrow(z.ZodError);
    expect(await tasks.list()).toEqual([task]);
  });

  it("cannot change a record's id or creation date", async () => {
    const { tasks } = openStore();
    const task = await tasks.create({ title: "Task" });
    await tasks.update(task.id, { id: "other", createdAt: 1 } as never);
    expect(await tasks.list()).toMatchObject([{ id: task.id, createdAt: task.createdAt }]);
  });

  it("restores a deleted record as it was", async () => {
    const { tasks } = openStore();
    const task = await tasks.create({ title: "Oops" });
    const removed = await tasks.remove(task.id);
    expect(await tasks.get(task.id)).toBeNull();
    expect(await tasks.remove(task.id)).toBeNull();
    expect(await tasks.update(task.id, { title: "Too late" })).toBe(false);
    expect(await tasks.list()).toEqual([]);
    await tasks.restore(removed!);
    expect(await tasks.list()).toEqual([task]);
  });
});

describe("backups", () => {
  const app = "test";
  const read = (file: unknown, migrations: Migration[] = []) =>
    readBackup(JSON.stringify(file), { app, entities, migrations });

  async function backup() {
    const { store, tasks, tags } = openStore();
    const task = await tasks.create({ title: "Task", rank: 2 });
    const tag = await tags.create({ label: "Tag" });
    const file = createBackup(await store.exportRecords(), { app, migrations: [] });
    return { file, task, tag };
  }

  it("restores an export on another device", async () => {
    const { file, task, tag } = await backup();
    const other = openStore();
    const data = read(file);
    expect(await other.store.importRecords(data, { dryRun: true })).toMatchObject({ added: 2 });
    expect(await other.tasks.list()).toEqual([]);

    expect(await other.store.importRecords(data)).toEqual({ added: 2, replaced: 0, unchanged: 0 });
    expect(await other.store.exportRecords()).toEqual({ tasks: [task], tags: [tag] });
    expect(await other.store.importRecords(data)).toEqual({ added: 0, replaced: 0, unchanged: 2 });
  });

  it("keeps the newest version of each record, and deletes nothing", async () => {
    const { store, tasks } = openStore();
    vi.useFakeTimers({ now: 1000, toFake: ["Date"] });
    const [newerHere, newerInFile] = [
      await tasks.create({ title: "Here, old" }),
      await tasks.create({ title: "File, old" }),
    ];
    const extra = await tasks.create({ title: "Only here" });
    vi.setSystemTime(2000);
    await tasks.update(newerHere.id, { title: "Here, new" });

    const summary = await store.importRecords({
      tasks: [newerHere, { ...newerInFile, title: "File, new", updatedAt: 3000 } as Stored],
    });
    expect(summary).toEqual({ added: 0, replaced: 1, unchanged: 1 });
    const titles = (await tasks.list()).map((task) => task.title);
    expect(titles.sort()).toEqual(["File, new", "Here, new", extra.title]);
  });

  it("brings an older backup to the current version", async () => {
    const { file } = await backup();
    const old = {
      ...file,
      data: { tasks: [{ id: "a", createdAt: 1, updatedAt: 1, name: "Old" }] },
    };
    const migrations: Migration[] = [
      {
        version: 3,
        records: { tasks: (task) => (task.title = task.name.toUpperCase()) },
      },
      { version: 2, records: { tasks: (task) => (task.name = `${task.name}!`) } },
    ];
    expect(read(old, migrations)).toEqual({
      tasks: [{ id: "a", createdAt: 1, updatedAt: 1, title: "OLD!", rank: 0 }],
      tags: [],
    });
    expect(createBackup({}, { app, migrations }).schemaVersion).toBe(3);
  });

  it("refuses a file it cannot trust, and says why", async () => {
    const { file } = await backup();
    const [task] = file.data.tasks!;
    expect(() => readBackup("not json", { app, entities, migrations: [] })).toThrow(BackupError);
    expect(() => read([])).toThrow("not a backup");
    expect(() => read({ ...file, app: "other" })).toThrow("not a backup");
    expect(() => read({ ...file, schemaVersion: 2 })).toThrow("newer version");
    const damaged = { ...file, data: { tasks: [task, { ...task, title: 5 }] } };
    expect(() => read(damaged)).toThrow(/item 2 in “tasks” is not valid \(title: /);
    expect(() => read({ ...file, data: { tasks: [{ title: "No id" }] } })).toThrow("(id: ");
  });

  it("saves nothing when a write fails half way", async () => {
    const { db, store, tasks } = openStore();
    const { file } = await backup();
    vi.spyOn(db.table("tags"), "put").mockRejectedValueOnce(new Error("Disk full"));
    await expect(store.importRecords(read(file))).rejects.toThrow("Disk full");
    expect(await tasks.list()).toEqual([]);
  });
});

describe("migrations", () => {
  it("bring a device's records and indexes to the current version", async () => {
    const before = openStore();
    const task = await before.tasks.create({ title: "Old" });
    before.db.close();

    const db = new Dexie(before.db.name);
    databases.push(db);
    defineVersions(db, { ...tables, tasks: `${ENTITY_INDEXES}, title`, extra: ENTITY_INDEXES }, [
      { version: 2, records: { tasks: (record) => (record.title += ", migrated") } },
      { version: 3, records: { tasks: (record) => (record.title += " twice") } },
    ]);
    expect(await db.table("tasks").where("title").equals("Old, migrated twice").toArray()).toEqual([
      { ...task, title: "Old, migrated twice" },
    ]);
    expect(await db.table("extra").count()).toBe(0);
  });
});

describe("erase", () => {
  it("deletes every record and tells the other tabs, and only them", async () => {
    const name = crypto.randomUUID();
    const [first, second] = [openStore(name), openStore(name)];
    await first.tasks.create({ title: "Gone" });
    const [here, there] = [vi.fn(), vi.fn()];
    const stops = [first.store.onErasedElsewhere(here), second.store.onErasedElsewhere(there)];
    await first.store.erase();
    await vi.waitFor(() => expect(there).toHaveBeenCalledOnce());
    expect(here).not.toHaveBeenCalled();
    expect(await second.store.exportRecords()).toEqual({ tasks: [], tags: [] });
    for (const stop of stops) stop();
  });
});
