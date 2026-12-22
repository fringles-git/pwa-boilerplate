import { z } from "zod";
import { latestVersion, type Migration } from "./migrations";
import { storedSchema, type Entities, type Stored } from "./store";

interface BackupOptions {
  app: string;
  entities: Entities;
  migrations: Migration[];
}

const FileSchema = z.object({
  app: z.string(),
  schemaVersion: z.int().positive(),
  data: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});

/** Its message is written for the user. */
export class BackupError extends Error {}

export function createBackup(
  data: Record<string, Stored[]>,
  { app, migrations }: Pick<BackupOptions, "app" | "migrations">,
) {
  return {
    app,
    schemaVersion: latestVersion(migrations),
    exportedAt: new Date().toISOString(),
    data,
  };
}

/**
 * Checks a whole backup file and brings its records to the current version. Throws a `BackupError`
 * if anything is wrong, so a damaged file never changes the device's data.
 */
export function readBackup(
  text: string,
  { app, entities, migrations }: BackupOptions,
): Record<string, Stored[]> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new BackupError("This file is not a backup. Choose a JSON file exported from this app.");
  }
  const file = FileSchema.safeParse(json);
  if (!file.success || file.data.app !== app) {
    throw new BackupError("This file is not a backup. Choose a JSON file exported from this app.");
  }
  const { schemaVersion, data } = file.data;
  if (schemaVersion > latestVersion(migrations)) {
    throw new BackupError(
      "This backup comes from a newer version of the app. Update the app, then try again.",
    );
  }

  const pending = migrations
    .filter(({ version }) => version > schemaVersion)
    .sort((a, b) => a.version - b.version);
  const checked: Record<string, Stored[]> = {};
  for (const [entity, schema] of Object.entries(entities)) {
    const recordSchema = storedSchema(schema);
    checked[entity] = (Object.hasOwn(data, entity) ? data[entity]! : []).map((record, index) => {
      const damaged = (reason: string) =>
        new BackupError(
          `This backup is damaged: item ${index + 1} in “${entity}” is not valid (${reason}). Nothing was imported.`,
        );
      try {
        for (const { records } of pending) records[entity]?.(record);
      } catch {
        throw damaged("it could not be updated to this version");
      }
      const result = recordSchema.safeParse(record);
      if (result.success) return result.data as Stored;
      const issue = result.error.issues[0];
      throw damaged(`${issue?.path.join(".")}: ${issue?.message}`);
    });
  }
  return checked;
}
