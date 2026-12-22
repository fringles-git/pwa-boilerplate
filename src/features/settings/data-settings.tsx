import { useState, type ReactNode } from "react";
import { createConfirm } from "@ui-sdk/react/alert-dialog";
import { Button } from "@ui-sdk/react/button";
import { FileInput, FileInputTrigger } from "@ui-sdk/react/file-input";
import { toast } from "@ui-sdk/react/toast";
import { useLiveQuery } from "dexie-react-hooks";
import { Download, Trash2, Upload } from "lucide-react";
import { APP } from "../../app";
import { BackupError, createBackup, readBackup } from "../../data/backup";
import type { ImportSummary } from "../../data/store";
import { store, sync } from "../../db";
import { entities, migrations } from "../../entities";
import { downloadJson } from "../../lib/download";
import { ConfirmDialog } from "../../ui/confirm-dialog";
import { StorageUse } from "./storage-use";

const confirmErase = createConfirm<void>();
const confirmImport = createConfirm<void>();

const items = (count: number) => `${count} item${count === 1 ? "" : "s"}`;

async function exportData(): Promise<void> {
  const backup = createBackup(await store.exportRecords(), { app: APP.id, migrations });
  downloadJson(`${APP.id}-${backup.exportedAt.slice(0, 10)}.json`, backup);
}

async function erase(): Promise<void> {
  if (!(await confirmErase())) return;
  await store.erase();
  toast.dismiss(); // An open Undo would bring a deleted record back.
  toast("Data erased from this device");
}

/** Covers every entity declared in src/entities.ts. */
export function DataSettings() {
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<ImportSummary>();

  async function run(action: () => Promise<void>, failure: string) {
    setError("");
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof BackupError ? cause.message : failure);
    }
  }

  async function importFile(file: File) {
    const data = readBackup(await file.text(), { app: APP.id, entities, migrations });
    const summary = await store.importRecords(data, { dryRun: true });
    if (summary.added + summary.replaced === 0) {
      toast("Nothing to import: this device is already up to date");
      return;
    }
    setPreview(summary);
    if (!(await confirmImport())) return;
    const { added, replaced } = await store.importRecords(data);
    toast.success(`Imported ${items(added + replaced)}`);
  }

  return (
    <>
      <StorageUse />
      <Row title="Export" description="Download a copy of your data as a JSON file.">
        <Button onClick={() => void run(exportData, "The export failed. Try again.")}>
          <Download aria-hidden="true" />
          Export data
        </Button>
      </Row>
      <Row title="Import" description="Add the data of an exported file to this device.">
        {/* The value stays empty, so the same file can be chosen again after a failure. */}
        <FileInput
          aria-label="Backup file"
          accept=".json"
          className="w-fit"
          value={[]}
          onValueChange={([file]) => {
            if (file) void run(() => importFile(file), "The import failed. Nothing was changed.");
          }}
          onReject={() => setError("Choose a JSON file exported from this app.")}
        >
          <FileInputTrigger>
            <Upload aria-hidden="true" />
            Import data
          </FileInputTrigger>
        </FileInput>
      </Row>
      <Row title="Erase" description="Delete all your data from this device.">
        <Button
          data-variant="destructive"
          // Not returned: the button would stay pending for as long as the question is open.
          onClick={() => void run(erase, "The data could not be erased. Try again.")}
        >
          <Trash2 aria-hidden="true" />
          Erase data
        </Button>
      </Row>
      <p role="alert" className="text-sm text-danger empty:hidden">
        {error}
      </p>

      <ConfirmDialog confirm={confirmImport} title="Import this backup?" confirmLabel="Import">
        <ul className="list-disc space-y-1 pl-5">
          {preview && preview.added > 0 && <li>{items(preview.added)} will be added.</li>}
          {preview && preview.replaced > 0 && (
            <li>{items(preview.replaced)} on this device will be replaced by a newer version.</li>
          )}
          {preview && preview.unchanged > 0 && (
            <li>{items(preview.unchanged)} will stay as they are.</li>
          )}
        </ul>
      </ConfirmDialog>
      <EraseDialog />
    </>
  );
}

function Row({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted">{description}</p>
      </div>
      {children}
    </div>
  );
}

function EraseDialog() {
  const status = useLiveQuery(async () => sync?.status(), []);
  const unsent = status ? status.pending + status.rejected : 0;
  return (
    <ConfirmDialog
      confirm={confirmErase}
      title="Erase all data on this device?"
      confirmLabel="Erase everything"
      destructive
    >
      This cannot be undone. Export your data first if you may need it again.
      {unsent > 0 && (
        <strong className="mt-3 block font-medium text-danger">
          {unsent === 1
            ? "1 change has not been synced and will be lost."
            : `${unsent} changes have not been synced and will be lost.`}
        </strong>
      )}
    </ConfirmDialog>
  );
}
