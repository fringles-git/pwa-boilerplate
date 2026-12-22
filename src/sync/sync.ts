import type { Dexie, Table } from "dexie";
import type { Change, Journal, Stored } from "../data/store";
import { calculateBackoff } from "./backoff";
import { AckSchema, type ChangeRequest } from "./contract";

// Optional. Follows the store's writes in an outbox and sends them in the background. The outbox
// only names the records that changed: their content is read when it is sent.

/** A record whose latest state has not reached the server. At most one per record. */
export interface OutboxEntry extends Change {
  /** New for each change, so an answer about an older one is not taken for it. */
  changeId: string;
  changedAt: number;
  attempts: number;
  lastError?: string;
  /**
   * `rejected`: refused by the server, not sent again until the user retries.
   * `unauthorized`: answered 401, so nothing is sent until `resume`.
   */
  state: "pending" | "rejected" | "unauthorized";
}

/** Tables the sync module needs in the Dexie database. */
export const SYNC_TABLES = { outbox: "[entity+recordId]", syncMeta: "key" };

/** The server understood the change and refused it, so sending it again cannot help. */
const REJECTED_STATUSES = new Set([400, 403, 409, 413, 422]);

class RejectedError extends Error {}
class UnauthorizedError extends Error {}

interface SyncOptions {
  db: Dexie;
  /** Names of the entities to send, which are also their tables. */
  entities: string[];
  /** Receives a `ChangeRequest` and answers `{ "ok": true }`. See ./contract.ts. */
  endpoint: string;
  /** Extra headers, such as `authorization`. Called for each request, so a new token is used. */
  headers?: () => HeadersInit;
  requestTimeoutMs?: number;
  /** Delay before the next try, from the number of failures in a row. */
  backoff?: (failures: number) => number;
}

export function createSync({
  db,
  entities,
  endpoint,
  headers,
  requestTimeoutMs = 15_000,
  backoff = calculateBackoff,
}: SyncOptions) {
  const outbox: Table<OutboxEntry, [string, string]> = db.table("outbox");
  const meta: Table<{ key: string }, string> = db.table("syncMeta");
  const lockName = `${db.name}-outbox-drain`;

  let consecutiveFailures = 0;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let drainQueued = false;
  /** Changes are sent in this order, so two of them in one millisecond must differ. */
  let lastChangedAt = 0;

  const keyOf = (entry: Change): [string, string] => [entry.entity, entry.recordId];
  const newEntry = (change: Change, changedAt: number): OutboxEntry => ({
    ...change,
    changedAt,
    changeId: crypto.randomUUID(),
    attempts: 0,
    state: "pending",
  });

  async function send(entry: OutboxEntry, record?: Stored): Promise<void> {
    const { changeId, entity, recordId, op, changedAt } = entry;
    const body: ChangeRequest = { changeId, entity, recordId, op, changedAt, record };
    const requestHeaders = new Headers(headers?.());
    requestHeaders.set("content-type", "application/json");
    const response = await fetch(endpoint, {
      method: "POST",
      headers: requestHeaders,
      body: JSON.stringify(body),
      // Without a timeout, one hung request would block the whole outbox.
      signal: AbortSignal.timeout(requestTimeoutMs),
    });
    if (response.status === 401) throw new UnauthorizedError("HTTP 401");
    if (REJECTED_STATUSES.has(response.status)) {
      throw new RejectedError(`Refused by the server (HTTP ${response.status})`);
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    // An SPA fallback can answer 200 with HTML; only a JSON ack counts as success.
    AckSchema.parse(await response.json());
  }

  function clearRetry(): void {
    clearTimeout(retryTimer);
    retryTimer = undefined;
  }

  function scheduleRetry(): void {
    consecutiveFailures += 1;
    clearRetry();
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      void drain();
    }, backoff(consecutiveFailures));
  }

  /** Changes an entry, unless the record changed again since it was read. */
  function settle(entry: OutboxEntry, change: (current: OutboxEntry) => Promise<unknown>) {
    return db.transaction("rw", outbox, async () => {
      const current = await outbox.get(keyOf(entry));
      if (current?.changeId === entry.changeId) await change(current);
    });
  }

  /** Returns false when sending must stop. */
  async function process(entry: OutboxEntry): Promise<boolean> {
    let record: Stored | undefined;
    if (entry.op === "upsert") {
      // An entity removed from the app may still have entries, but no table.
      if (entities.includes(entry.entity)) {
        record = await db.table<Stored, string>(entry.entity).get(entry.recordId);
      }
      if (!record) {
        await settle(entry, (current) => outbox.delete(keyOf(current)));
        return true;
      }
    }

    try {
      await send(entry, record);
    } catch (error) {
      const rejected = error instanceof RejectedError;
      const unauthorized = error instanceof UnauthorizedError;
      await settle(entry, (current) =>
        outbox.put({
          ...current,
          attempts: current.attempts + 1,
          lastError: error instanceof Error ? error.message : String(error),
          state: rejected ? "rejected" : unauthorized ? "unauthorized" : "pending",
        }),
      );
      // A refused change is set aside so it does not hold up the others.
      if (!rejected && !unauthorized) scheduleRetry();
      return rejected;
    }
    await settle(entry, (current) => outbox.delete(keyOf(current)));
    consecutiveFailures = 0;
    return true;
  }

  const withState = (state: OutboxEntry["state"]) =>
    outbox.filter((entry) => entry.state === state);

  async function sendQueued(): Promise<void> {
    while ((await withState("unauthorized").count()) === 0) {
      // The least attempted first, so one change that keeps failing cannot hold up the others.
      const batch = (await withState("pending").toArray()).sort(
        (a, b) => a.attempts - b.attempts || a.changedAt - b.changedAt,
      );
      if (batch.length === 0) return;
      for (const { entity, recordId } of batch) {
        if (!navigator.onLine || retryTimer !== undefined) return;
        // Read again: the record may have changed since the batch was read.
        const entry = await outbox.get([entity, recordId]);
        if (entry?.state === "pending" && !(await process(entry))) return;
      }
    }
  }

  /**
   * Sends until the outbox is empty. Stops at the first transient failure; until its backoff
   * elapses, further calls do nothing. Also stops at a 401, until `resume`.
   */
  async function drain(): Promise<void> {
    // A drain that is waiting for the lock will already see every change queued so far.
    if (drainQueued || retryTimer !== undefined) return;
    drainQueued = true;
    // The lock is shared by all tabs, so a change is never sent twice in parallel.
    await navigator.locks.request(lockName, async () => {
      drainQueued = false;
      try {
        await sendQueued();
      } catch {
        // The local database failed. Sending a change again is safe: its `changeId` is the same.
        scheduleRetry();
      }
    });
  }

  /** Sends right away, without waiting for a backoff or for a new sign-in. */
  async function resume(): Promise<void> {
    consecutiveFailures = 0;
    clearRetry();
    // Under the lock, so a request already under way cannot pause the queue again afterwards.
    await navigator.locks.request(lockName, () =>
      withState("unauthorized").modify({ state: "pending" }),
    );
    await drain();
  }

  /** The first time sync runs on a device, queues what the app saved without it. */
  async function queueExisting(): Promise<void> {
    const tables = entities.map((name) => db.table<Stored, string>(name));
    await db.transaction("rw", [...tables, outbox, meta], async () => {
      if (await meta.get("queuedExisting")) return;
      for (const table of tables) {
        for (const { id, updatedAt } of await table.toArray()) {
          const change: Change = { entity: table.name, recordId: id, op: "upsert" };
          if (!(await outbox.get(keyOf(change)))) await outbox.add(newEntry(change, updatedAt));
        }
      }
      await meta.put({ key: "queuedExisting" });
    });
  }

  const journal: Journal = {
    tables: [outbox],
    async record(change) {
      const previous = await outbox.get(keyOf(change));
      // Always later than the change it replaces, even if the device's clock went back.
      const changedAt = Math.max(Date.now(), (previous?.changedAt ?? 0) + 1, lastChangedAt + 1);
      lastChangedAt = changedAt;
      await outbox.put(newEntry(change, changedAt));
    },
    committed(event) {
      if (event === "erase") {
        // The next change must not wait for a retry of the erased ones.
        consecutiveFailures = 0;
        clearRetry();
      }
      void drain();
    },
  };

  return {
    /** Pass it to `createStore`. */
    journal,

    /** How many changes wait to be sent, how many were refused, and whether to sign in again. */
    async status(): Promise<{ pending: number; rejected: number; unauthorized: boolean }> {
      const entries = await outbox.toArray();
      const rejected = entries.filter((entry) => entry.state === "rejected").length;
      return {
        rejected,
        pending: entries.length - rejected,
        unauthorized: entries.some((entry) => entry.state === "unauthorized"),
      };
    },

    /** The refused changes, with the reason in `lastError`, and their records unless deleted. */
    async rejected(): Promise<(OutboxEntry & { record?: Stored })[]> {
      const entries = await withState("rejected").toArray();
      return Promise.all(
        entries.map(async (entry) => ({
          ...entry,
          record: entities.includes(entry.entity)
            ? await db.table<Stored, string>(entry.entity).get(entry.recordId)
            : undefined,
        })),
      );
    },

    /** Call after the same user signs in again. Loading the app and coming back online do it too. */
    resume,

    /** Puts refused changes back in the queue and sends right away. */
    async retryRejected(): Promise<void> {
      await withState("rejected").modify({ state: "pending" });
      await resume();
    },

    /** Sends on load and whenever connectivity returns. Returns a cleanup function. */
    start(): () => void {
      const handleOnline = () => void resume();
      window.addEventListener("online", handleOnline);
      queueExisting()
        .catch(() => {}) // The next start tries again.
        .then(resume)
        .catch(scheduleRetry);
      return () => {
        window.removeEventListener("online", handleOnline);
        clearRetry();
      };
    },
  };
}
