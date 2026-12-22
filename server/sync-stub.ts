import { ChangeRequestSchema } from "../src/sync/contract.ts";

interface StoredChange {
  changeId: string;
  changedAt: number;
  /** Absent once the record is deleted. */
  record?: Record<string, unknown>;
}

/**
 * An example of the server side of sync, for development and tests. It keeps everything in memory,
 * for anyone who asks: a real one must check who is asking and store each user's records apart.
 * It takes a standard Request, so it also runs in Hono, a Cloudflare Worker or Deno.
 */
export function createSyncStub() {
  const records = new Map<string, StoredChange>();

  return async function handle(request: Request): Promise<Response> {
    if (request.method === "GET") {
      const all = [...records].map(([key, stored]) => ({ key, ...stored }));
      return Response.json(all.filter(({ record }) => record));
    }
    if (request.method !== "POST") return new Response(null, { status: 405 });

    const change = ChangeRequestSchema.safeParse(await request.json().catch(() => null));
    if (!change.success) return Response.json({ error: "Invalid change" }, { status: 400 });
    const { entity, recordId, op, changeId, changedAt, record } = change.data;
    if (op === "upsert" && record?.id !== recordId) {
      return Response.json({ error: "The record does not match its id" }, { status: 422 });
    }

    const key = `${entity}/${recordId}`;
    const current = records.get(key);
    // A retry, or a request that arrives after a newer one, is confirmed but changes nothing.
    if (!current || (current.changeId !== changeId && current.changedAt <= changedAt)) {
      records.set(key, { changeId, changedAt, record: op === "upsert" ? record : undefined });
    }
    return Response.json({ ok: true });
  };
}
