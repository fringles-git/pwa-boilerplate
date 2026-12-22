import { z } from "zod";
import { ENTITY_INDEXES } from "../../src/data/store";
import type { Migration } from "../../src/data/migrations";
import { SYNC_TABLES } from "../../src/sync/sync";

/** Stands for src/entities.ts in the tests, so that they do not depend on the app's own data. */
export const entities = { items: z.object({ title: z.string().trim().min(1) }) };
export const tables = { items: ENTITY_INDEXES, ...SYNC_TABLES };
export const migrations: Migration[] = [];
