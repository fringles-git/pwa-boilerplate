import { createHash } from "node:crypto";
import { describe, expect, it } from "vite-plus/test";
import { contentSecurityPolicy } from "./csp";
import { createSyncStub } from "./sync-stub";

describe("contentSecurityPolicy", () => {
  it("allows the inline scripts of the page, and only them", () => {
    const inline = "let a = 1;\nlet b;";
    const policy = contentSecurityPolicy(
      `<script>${inline}</script><script type="module" src="/a.js"></script>`,
      ["https://api.example.com"],
    );
    const hash = createHash("sha256").update(inline).digest("base64");
    expect(policy).toContain(`script-src 'self' 'sha256-${hash}';`);
    expect(policy).toContain("connect-src 'self' https://api.example.com;");
  });
});

describe("createSyncStub", () => {
  const change = (changes: object) => ({
    changeId: crypto.randomUUID(),
    entity: "tasks",
    recordId: "a",
    op: "upsert",
    changedAt: 10,
    record: { id: "a", title: "Ten" },
    ...changes,
  });

  function open() {
    const handle = createSyncStub();
    const url = "http://localhost/api/sync";
    return {
      post: async (body: object) =>
        (await handle(new Request(url, { method: "POST", body: JSON.stringify(body) }))).status,
      records: async () => (await handle(new Request(url))).json(),
    };
  }

  it("keeps the newest change, whatever order requests arrive in", async () => {
    const { post, records } = open();
    expect(await post(change({}))).toBe(200);
    expect(await post(change({ changedAt: 5, record: { id: "a", title: "Five" } }))).toBe(200);
    expect(await records()).toMatchObject([{ key: "tasks/a", record: { title: "Ten" } }]);

    expect(await post(change({ op: "delete", changedAt: 20, record: undefined }))).toBe(200);
    expect(await post(change({ changedAt: 15 }))).toBe(200);
    expect(await records()).toEqual([]);
    expect(await post(change({ changedAt: 30 }))).toBe(200);
    expect(await records()).toHaveLength(1);
  });

  it("refuses what does not follow the contract", async () => {
    const { post } = open();
    expect(await post({ hello: 1 })).toBe(400);
    expect(await post(change({ record: { id: "b" } }))).toBe(422);
  });
});
