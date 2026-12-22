import Dexie from "dexie";
import { defineVersions } from "./data/migrations";
import { createStore } from "./data/store";
import { entities, migrations, tables } from "./entities";
import { databaseName } from "./lib/account";
import { createSync } from "./sync/sync";

export const db = new Dexie(databaseName);
defineVersions(db, tables, migrations);

/** Off unless `VITE_SYNC_URL` is set at build time. See "Sync" in the README. */
const endpoint = import.meta.env.VITE_SYNC_URL;
export const sync = endpoint
  ? createSync({ db, entities: Object.keys(entities), endpoint })
  : undefined;

export const store = createStore({ db, entities, journal: sync?.journal });
