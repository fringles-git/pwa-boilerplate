import type { Dexie } from "dexie";

/**
 * Changes records saved by an older version of the app. Used on the device's database and on old
 * backup files, so each function must depend on nothing but the record it changes.
 */
export interface Migration {
  /** The version it brings the database to. The first release is version 1. */
  version: number;
  /** By entity. Changes the record in place. */
  // oxlint-disable-next-line typescript/no-explicit-any -- old records have no type
  records: Record<string, (record: any) => void>;
}

export const latestVersion = (migrations: Migration[]) =>
  Math.max(1, ...migrations.map((migration) => migration.version));

/** Declares the database: its tables as they are today, and how to bring older data to them. */
export function defineVersions(
  db: Dexie,
  tables: Record<string, string>,
  migrations: Migration[],
): void {
  db.version(1).stores(tables);
  for (const { version, records } of migrations) {
    db.version(version).upgrade(async (tx) => {
      for (const [entity, migrate] of Object.entries(records)) {
        await tx
          .table(entity)
          .toCollection()
          .modify((record) => {
            migrate(record);
          });
      }
    });
  }
}
