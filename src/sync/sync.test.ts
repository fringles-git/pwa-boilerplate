import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { z } from "zod";
import { defineVersions } from "../data/migrations";
import { ENTITY_INDEXES, createStore } from "../data/store";
import type { ChangeRequest } from "./contract";
import { SYNC_TABLES, createSync, type OutboxEntry } from "./sync";

// Uses its own entities, so these tests hold whatever the app stores.
const entities = {
  tasks: z.object({ title: z.string().min(1) }),
  tags: z.object({ label: z.string() }),
};

// Node has Web Locks but no `navigator.onLine`.
const network = { onLine: true, locks: navigator.locks };

let databases: Dexie[] = [];
let stops: (() => void)[] = [];
let requests: ChangeRequest[] = [];
let tokens: (string | null)[] = [];
let token = "";
let respond: (request: ChangeRequest, signal: AbortSignal) => Response | Promise<Response>;

const ok = () => Response.json({ ok: true });
const fail = (status: number) => new Response(null, { status });
const titles = () => requests.map((request) => request.record?.title);
const sortedTitles = () => titles().map(String).sort();
const online = () => window.dispatchEvent(new Event("online"));

function openDatabase(name: string) {
  const db = new Dexie(name);
  defineVersions(db, { tasks: ENTITY_INDEXES, tags: ENTITY_INDEXES, ...SYNC_TABLES }, []);
  databases.push(db);
  return db;
}

/** One open tab. Tabs with the same database name share their data. */
function openTab(name: string = crypto.randomUUID(), backoff = () => 5) {
  const db = openDatabase(name);
  const sync = createSync({
    db,
    entities: Object.keys(entities),
    endpoint: "/sync",
    headers: () => ({ authorization: token }),
    requestTimeoutMs: 50,
    backoff,
  });
  const store = createStore({ db, entities, journal: sync.journal });
  const start = () => stops.push(sync.start());
  start(); // Always, so that teardown can stop its retry timer. Tests call it again to reopen.
  return {
    db,
    sync,
    store,
    start,
    outbox: () => db.table<OutboxEntry>("outbox").toArray(),
    tasks: store.collection("tasks"),
    tags: store.collection("tags"),
  };
}

type Tab = ReturnType<typeof openTab>;
const settled = (tab: Tab, expected = { pending: 0, rejected: 0 }) =>
  vi.waitFor(async () => expect(await tab.sync.status()).toMatchObject(expected));

beforeEach(() => {
  requests = [];
  tokens = [];
  token = "";
  respond = ok;
  vi.stubGlobal("window", new EventTarget());
  network.onLine = true;
  vi.stubGlobal("navigator", network);
  vi.stubGlobal(
    "fetch",
    async (_url: string, init: { body: string; headers: Headers; signal: AbortSignal }) => {
      tokens.push(init.headers.get("authorization"));
      const request = JSON.parse(init.body) as ChangeRequest;
      requests.push(request);
      return respond(request, init.signal);
    },
  );
});

afterEach(async () => {
  // Let running drains finish before their database goes away.
  network.onLine = false;
  for (const db of databases) await navigator.locks.request(`${db.name}-outbox-drain`, () => {});
  for (const stop of stops) stop();
  await Promise.all(databases.map((db) => db.delete()));
  databases = [];
  stops = [];
  vi.unstubAllGlobals();
});

describe("sending", () => {
  it("sends each entity's changes, then forgets them", async () => {
    const tab = openTab();
    const task = await tab.tasks.create({ title: "Task" });
    await tab.tags.create({ label: "Tag" });
    await settled(tab);

    expect(requests).toMatchObject([
      { entity: "tasks", op: "upsert", recordId: task.id, record: task },
      { entity: "tags", op: "upsert", record: { label: "Tag" } },
    ]);
    expect(await tab.outbox()).toEqual([]);
  });

  it("sends changes in the order they were made, even within a millisecond", async () => {
    network.onLine = false;
    const tab = openTab();
    const now = vi.spyOn(Date, "now").mockReturnValue(Date.now());
    const labels = ["1", "2", "3", "4", "5", "6"];
    for (const title of labels) await tab.tasks.create({ title });
    now.mockRestore();

    network.onLine = true;
    online();
    await settled(tab);
    expect(titles()).toEqual(labels);
  });

  it("queues each record once, and sends its latest state", async () => {
    network.onLine = false;
    const tab = openTab();
    const task = await tab.tasks.create({ title: "Draft" });
    await tab.tasks.update(task.id, { title: "Final" });
    await tab.tags.create({ label: "Other entity" });
    expect(await tab.outbox()).toHaveLength(2);

    network.onLine = true;
    online();
    await settled(tab);
    expect(titles()).toEqual(["Final", undefined]);
  });

  it("sends a long queue completely", async () => {
    network.onLine = false;
    const tab = openTab();
    const expected = Array.from({ length: 60 }, (_, i) => `Task ${i}`);
    for (const title of expected) await tab.tasks.create({ title });
    network.onLine = true;
    tab.start();
    await settled(tab);

    expect(sortedTitles()).toEqual(expected.sort());
  });

  it("sends a change made to a record while its previous version is in flight", async () => {
    let release = () => {};
    respond = () => new Promise((resolve) => (release = () => resolve(ok())));
    const tab = openTab();
    const task = await tab.tasks.create({ title: "Old" });
    await vi.waitFor(() => expect(requests).toHaveLength(1));
    await tab.tasks.update(task.id, { title: "New" });
    respond = ok;
    release();
    await settled(tab);

    expect(titles()).toEqual(["Old", "New"]);
    expect(requests[1]!.changedAt).toBeGreaterThan(requests[0]!.changedAt);
  });

  it("two tabs send each change once", async () => {
    network.onLine = false;
    const name = crypto.randomUUID();
    const [first, second] = [openTab(name), openTab(name)];
    for (const title of ["A", "B", "C"]) await first.tasks.create({ title });
    respond = () => new Promise((resolve) => setTimeout(() => resolve(ok()), 5));
    network.onLine = true;
    first.start();
    second.start();
    await settled(first);

    expect(sortedTitles()).toEqual(["A", "B", "C"]);
  });

  it("sends what the app saved before sync was turned on, once", async () => {
    const db = openDatabase(crypto.randomUUID());
    const task = await createStore({ db, entities }).collection("tasks").create({ title: "Old" });
    db.close();

    const tab = openTab(db.name);
    await vi.waitFor(() => expect(requests).toHaveLength(1));
    expect(requests).toMatchObject([{ record: task, changedAt: task.updatedAt }]);
    await settled(tab);

    tab.start();
    await tab.tasks.create({ title: "New" });
    await settled(tab);
    expect(titles()).toEqual(["Old", "New"]);
  });

  it("sends imported records", async () => {
    const tab = openTab();
    await tab.store.importRecords({
      tasks: [{ id: "a", createdAt: 1, updatedAt: 1, title: "Imported" } as never],
    });
    await settled(tab);
    expect(titles()).toEqual(["Imported"]);
  });
});

describe("failures", () => {
  it("writes during an outage wait for the backoff, then all are sent", async () => {
    respond = () => fail(503);
    const tab = openTab(undefined, () => 60_000);
    await tab.tasks.create({ title: "First" });
    await vi.waitFor(async () => expect((await tab.outbox())[0]?.attempts).toBe(1));
    for (const title of ["Second", "Third"]) await tab.tasks.create({ title });
    expect(titles()).toEqual(["First"]);

    respond = ok;
    online();
    await settled(tab);
    expect(sortedTitles()).toEqual(["First", "First", "Second", "Third"]);
    const [id, retryId] = requests
      .filter((request) => request.record?.title === "First")
      .map((request) => request.changeId);
    expect(retryId).toBe(id);
  });

  it("a change that always fails is kept and does not block the others", async () => {
    respond = ({ record }) => (record?.title === "Bad" ? fail(500) : ok());
    const tab = openTab();
    await tab.tasks.create({ title: "Bad" });
    await vi.waitFor(() => expect(requests.length).toBeGreaterThan(10));
    await tab.tasks.create({ title: "Good" });
    await settled(tab, { pending: 1, rejected: 0 });

    expect(titles()).toContain("Good");
  });

  it("gives up on a hung request and tries again", async () => {
    respond = (_request, signal) => {
      if (requests.length > 1) return ok();
      return new Promise((_, reject) =>
        signal.addEventListener("abort", () => reject(new Error("Timed out"))),
      );
    };
    const tab = openTab();
    await tab.tasks.create({ title: "Slow" });
    await settled(tab);

    expect(titles()).toEqual(["Slow", "Slow"]);
  });

  it("tries again when the local database fails after a change was sent", async () => {
    const tab = openTab();
    respond = () => {
      vi.spyOn(tab.db, "transaction").mockRejectedValueOnce(new Error("Disk full"));
      respond = ok;
      return ok();
    };
    await tab.tasks.create({ title: "Task" });
    await settled(tab);

    expect(new Set(requests.map((request) => request.changeId)).size).toBe(1);
    expect(requests).toHaveLength(2);
  });

  it("does not take an HTML page for a confirmation", async () => {
    respond = () => (requests.length > 1 ? ok() : new Response("<!doctype html>"));
    const tab = openTab();
    await tab.tasks.create({ title: "Task" });
    await settled(tab);

    expect(requests).toHaveLength(2);
  });

  it("sets a refused change aside until it is retried", async () => {
    respond = ({ record }) => (record?.title === "Bad" ? fail(422) : ok());
    const tab = openTab();
    await tab.tasks.create({ title: "Bad" });
    await tab.tasks.create({ title: "Good" });
    await settled(tab, { pending: 0, rejected: 1 });
    expect(await tab.sync.rejected()).toMatchObject([
      { entity: "tasks", record: { title: "Bad" }, lastError: expect.stringContaining("422") },
    ]);

    respond = ok;
    await tab.sync.retryRejected();
    await settled(tab);
    expect(titles().filter((title) => title === "Bad")).toHaveLength(2);
  });
});

describe("signing in", () => {
  it("pauses on a 401 until resumed, then sends everything with the new token", async () => {
    token = "expired";
    respond = () => (token === "expired" ? fail(401) : ok());
    const tab = openTab();
    await tab.tasks.create({ title: "First" });
    await vi.waitFor(async () =>
      expect(await tab.sync.status()).toMatchObject({ unauthorized: true }),
    );
    await tab.tasks.create({ title: "Second" });
    await new Promise((resolve) => setTimeout(resolve, 50)); // Ten times the backoff.
    expect(titles()).toEqual(["First"]);

    token = "fresh";
    await tab.sync.resume();
    await settled(tab);
    expect(await tab.sync.status()).toMatchObject({ unauthorized: false });
    expect(sortedTitles()).toEqual(["First", "First", "Second"]);
    expect(tokens).toEqual(["expired", "fresh", "fresh"]);
  });

  it("stays able to send when resumed while a request that ends in 401 is under way", async () => {
    let answer!: (response: Response) => void;
    respond = () => new Promise((resolve) => (answer = resolve));
    const tab = openTab();
    await tab.tasks.create({ title: "Task" });
    await vi.waitFor(() => expect(requests).toHaveLength(1));

    const resumed = tab.sync.resume();
    respond = ok;
    answer(fail(401));
    await resumed;
    await settled(tab);
  });
});

describe("deletes", () => {
  it("sends the delete without the record, and can still undo it", async () => {
    const tab = openTab();
    const task = await tab.tasks.create({ title: "Oops" });
    await settled(tab);
    const removed = await tab.tasks.remove(task.id);
    await settled(tab);
    expect(requests.at(-1)).toMatchObject({ op: "delete", recordId: task.id });
    expect(requests.at(-1)).not.toHaveProperty("record");

    await tab.tasks.restore(removed!);
    await settled(tab);
    expect(requests.at(-1)).toMatchObject({ op: "upsert", record: task });
  });

  it("sends only the restored record when undone before the delete was sent", async () => {
    network.onLine = false;
    const tab = openTab();
    const task = await tab.tasks.create({ title: "Stay" });
    await tab.tasks.restore((await tab.tasks.remove(task.id))!);
    network.onLine = true;
    online();
    await settled(tab);

    expect(requests.map((request) => request.op)).toEqual(["upsert"]);
  });
});

describe("erase", () => {
  it("forgets the changes not sent yet", async () => {
    network.onLine = false;
    const tab = openTab();
    await tab.tasks.create({ title: "Gone" });
    await tab.store.erase();
    network.onLine = true;
    online();
    await settled(tab);
    expect(requests).toEqual([]);
  });

  it.each([200, 422, 503])("stays erased when a request under way ends with %i", async (code) => {
    let answer!: (response: Response) => void;
    respond = () => new Promise((resolve) => (answer = resolve));
    const tab = openTab();
    await tab.tasks.create({ title: "Sending" });
    await vi.waitFor(() => expect(requests).toHaveLength(1));

    await tab.store.erase();
    answer(code === 200 ? ok() : fail(code));
    await navigator.locks.request(`${tab.db.name}-outbox-drain`, () => {});
    expect(await tab.outbox()).toEqual([]);
    expect(await tab.tasks.list()).toEqual([]);
  });

  it("sends the next change at once, even if a retry was waiting", async () => {
    respond = () => fail(503);
    const tab = openTab(undefined, () => 60_000);
    await tab.tasks.create({ title: "Failing" });
    await vi.waitFor(async () => expect((await tab.outbox())[0]?.attempts).toBe(1));

    await tab.store.erase();
    respond = ok;
    await tab.tasks.create({ title: "New" });
    await settled(tab);
    expect(titles()).toEqual(["Failing", "New"]);
  });
});
