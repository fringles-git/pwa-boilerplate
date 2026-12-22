import { useState } from "react";
import { Button } from "@ui-sdk/react/button";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { useLiveQuery } from "dexie-react-hooks";
import { Inbox } from "lucide-react";
import type { createStore } from "../../src/data/store";
import { store } from "../../src/db";
import { focusRecord, neighborOf, recordTarget } from "../../src/lib/focus";
import { deleteWithUndo } from "../../src/ui/delete-with-undo";
import { EmptyState } from "../../src/ui/empty-state";
import { PageHeader } from "../../src/ui/page-header";
import type { entities } from "./entities";

const items = (store as unknown as ReturnType<typeof createStore<typeof entities>>).collection(
  "items",
);

/** Stands for the app's home page in the tests: the least that saves, lists and deletes records. */
export function HomePage() {
  const all = useLiveQuery(() => items.list(), []);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");

  async function add() {
    setError("");
    try {
      await items.create({ title });
      setTitle("");
    } catch {
      setError("Not saved.");
    }
  }

  async function remove(id: string, label: string) {
    const next = neighborOf(id);
    if (await deleteWithUndo(items, id, label)) void focusRecord(next);
  }

  return (
    <>
      <PageHeader title="Items" />
      <Field>
        <FieldLabel>Title</FieldLabel>
        <Input value={title} onValueChange={(value) => setTitle(value)} />
      </Field>
      <Button onClick={() => void add()}>Add item</Button>
      <p role="alert">{error}</p>
      {all?.length === 0 && (
        <EmptyState icon={Inbox} title="No items yet" description="Add the first one." />
      )}
      <ul>
        {all?.map(({ id, title }) => (
          <li key={id} className="flex">
            <span className="min-w-0 flex-1 truncate">{title}</span>
            <Button {...recordTarget(id)} onClick={() => void remove(id, title)}>
              Delete <span className="sr-only">{title}</span>
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}
