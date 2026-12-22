// The forms of the start page, in development only.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@ui-sdk/react/button";
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import {
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { Textarea } from "@ui-sdk/react/textarea";
import { Check, ChevronDown, Save } from "lucide-react";
import { z } from "zod";
import {
  DISPLAYS,
  IdentitySchema,
  ManifestSchema,
  OfflineSchema,
  OPTIONAL_FILES,
  ORIENTATIONS,
  shorten,
  slugify,
  type Setup,
} from "../../../scripts/setup-options";
import { ColorPicker } from "./color-picker";
import { save } from "./save";

/** From scripts/setup.ts. */
declare const __SETUP__: Setup;

const { identity, manifest, offline } = __SETUP__;

/** What a step has typed but not saved. Saving another step reloads the page, so it is kept. */
function useDraft<T extends object>(step: string, saved: T) {
  const key = `setup-draft-${step}`;
  const [draft, setDraft] = useState<T>(() => {
    try {
      return { ...saved, ...JSON.parse(sessionStorage.getItem(key) ?? "{}") };
    } catch {
      return saved;
    }
  });
  return {
    draft,
    change(changes: Partial<T>) {
      const next = { ...draft, ...changes };
      sessionStorage.setItem(key, JSON.stringify(next));
      setDraft(next);
    },
    forget: () => sessionStorage.removeItem(key),
  };
}

type Errors = Record<string, string[] | undefined>;

interface SetupFormProps<T> {
  step: string;
  schema: z.ZodType<T>;
  values: unknown;
  message: string;
  onSaved: (values: T) => void;
  children: (errors: Errors) => ReactNode;
}

function SetupForm<T>({ step, schema, values, message, onSaved, children }: SetupFormProps<T>) {
  const form = useRef<HTMLFormElement>(null);
  const [submitted, setSubmitted] = useState(0);
  const [saving, setSaving] = useState(false);
  const parsed = schema.safeParse(values);
  // Shown from the first attempt to save on, and gone as soon as they are fixed.
  const errors: Errors =
    submitted && !parsed.success ? z.flattenError(parsed.error).fieldErrors : {};

  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [submitted]);

  return (
    <details name="setup" className="group">
      <summary className="-mb-2 inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-control text-sm font-medium text-accent hover:underline [&::-webkit-details-marker]:hidden">
        Set it here
        <ChevronDown aria-hidden="true" size={16} className="group-open:rotate-180" />
      </summary>
      <form
        ref={form}
        noValidate
        className="grid gap-4 pt-2 pb-1 sm:grid-cols-2"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!parsed.success) {
            setSubmitted(submitted + 1);
            return;
          }
          setSaving(true);
          if (await save(step, parsed.data, message)) onSaved(parsed.data);
          setSaving(false);
        }}
      >
        {children(errors)}
        <div className="sm:col-span-2">
          <Button type="submit" data-variant="solid" disabled={saving}>
            <Save aria-hidden="true" />
            Save
          </Button>
        </div>
      </form>
    </details>
  );
}

interface SetupFieldProps {
  label: string;
  hint?: ReactNode;
  error?: string[];
  wide?: boolean;
  children: ReactNode;
}

function SetupField({ label, hint, error, wide, children }: SetupFieldProps) {
  return (
    <Field invalid={error ? true : undefined} className={wide ? "sm:col-span-2" : undefined}>
      <FieldLabel>{label}</FieldLabel>
      {children}
      {hint && <FieldDescription>{hint}</FieldDescription>}
      {error && <FieldError match>{error[0]}</FieldError>}
    </Field>
  );
}

function IdentityForm({ onSaved }: { onSaved: (id: string) => void }) {
  const { draft, change, forget } = useDraft("identity", identity);

  function rename(name: string) {
    // The id and short name follow the name until they are edited.
    const follows = (value: string, derive: (name: string) => string) =>
      value === derive(draft.name) || (draft.name === "PWA Boilerplate" && value === "Boilerplate");
    change({
      name,
      ...(follows(draft.id, slugify) && { id: slugify(name) }),
      ...(follows(draft.shortName, shorten) && { shortName: shorten(name) }),
    });
  }

  return (
    <SetupForm
      step="identity"
      schema={IdentitySchema}
      values={draft}
      message="Name saved in the project"
      onSaved={({ id }) => {
        forget();
        onSaved(id);
      }}
    >
      {(errors) => (
        <>
          <SetupField label="Name" error={errors.name}>
            <Input value={draft.name} onChange={(event) => rename(event.target.value)} />
          </SetupField>
          <SetupField
            label="Short name"
            hint="Under the icon. About 12 characters fit."
            error={errors.shortName}
          >
            <Input
              value={draft.shortName}
              onChange={(event) => change({ shortName: event.target.value })}
            />
          </SetupField>
          <SetupField
            wide
            label="Id"
            hint="Names the package and the data on each device. Keep it once the app is live."
            error={errors.id}
          >
            <Input
              value={draft.id}
              spellCheck={false}
              autoCapitalize="none"
              onChange={(event) => change({ id: event.target.value })}
            />
          </SetupField>
          <SetupField wide label="Description" error={errors.description}>
            <Input
              value={draft.description}
              onChange={(event) => change({ description: event.target.value })}
            />
          </SetupField>
        </>
      )}
    </SetupForm>
  );
}

const DISPLAY_LABELS: Record<(typeof DISPLAYS)[number], string> = {
  standalone: "Standalone: its own window",
  "minimal-ui": "Minimal UI: back, reload",
  fullscreen: "Fullscreen: for games",
  browser: "Browser: a normal tab",
};
const ORIENTATION_LABELS: Record<(typeof ORIENTATIONS)[number], string> = {
  any: "Any: follows the device",
  portrait: "Portrait",
  landscape: "Landscape",
};

interface ChoiceProps<T extends string> {
  value: T;
  labels: Record<T, string>;
  onChange: (value: T) => void;
}

function Choice<T extends string>({ value, labels, onChange }: ChoiceProps<T>) {
  return (
    <FieldControl
      render={<select />}
      value={value}
      onChange={(event: { target: { value: string } }) => onChange(event.target.value as T)}
      className="h-10 w-full rounded-control border border-control bg-surface px-3"
    >
      {(Object.entries(labels) as [T, string][]).map(([option, label]) => (
        <option key={option} value={option}>
          {label}
        </option>
      ))}
    </FieldControl>
  );
}

function ManifestForm({ onSaved }: { onSaved: () => void }) {
  const { draft, change, forget } = useDraft("manifest", {
    ...manifest,
    categories: (manifest.categories ?? []).join(", "),
  });
  const categories = draft.categories
    .split(",")
    .map((category) => category.trim())
    .filter(Boolean);

  return (
    <SetupForm
      step="manifest"
      schema={ManifestSchema}
      values={{ ...draft, categories }}
      message="Manifest saved in the project"
      onSaved={() => {
        forget();
        onSaved();
      }}
    >
      {(errors) => (
        <>
          <SetupField label="Display">
            <Choice
              value={draft.display}
              labels={DISPLAY_LABELS}
              onChange={(display) => change({ display })}
            />
          </SetupField>
          <SetupField label="Orientation">
            <Choice
              value={draft.orientation}
              labels={ORIENTATION_LABELS}
              onChange={(orientation) => change({ orientation })}
            />
          </SetupField>
          <SetupField label="Start page" hint="The page the app opens on." error={errors.start_url}>
            <Input
              value={draft.start_url}
              spellCheck={false}
              onChange={(event) => change({ start_url: event.target.value })}
            />
          </SetupField>
          <SetupField label="Scope" hint="The addresses that belong to it." error={errors.scope}>
            <Input
              value={draft.scope}
              spellCheck={false}
              onChange={(event) => change({ scope: event.target.value })}
            />
          </SetupField>
          <SetupField
            wide
            label="Categories"
            hint="For app stores, separated by commas: productivity, health."
          >
            <Input
              value={draft.categories}
              onChange={(event) => change({ categories: event.target.value })}
            />
          </SetupField>
        </>
      )}
    </SetupForm>
  );
}

function OfflineForm({ onSaved }: { onSaved: () => void }) {
  const { draft, change, forget } = useDraft("offline", {
    ...offline,
    denylist: offline.denylist.join("\n"),
  });
  const denylist = draft.denylist
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <SetupForm
      step="offline"
      schema={OfflineSchema}
      values={{ ...draft, denylist }}
      message="Saved for the next build"
      onSaved={() => {
        forget();
        onSaved();
      }}
    >
      {(errors) => (
        <>
          <SetupField
            wide
            label="Updates"
            hint={
              draft.registerType === "prompt"
                ? "The app offers to reload. Nothing being typed is lost."
                : "Open pages reload at once. Unsaved input is lost."
            }
          >
            <SegmentedControl
              value={draft.registerType}
              onValueChange={(value) => {
                if (value === "prompt" || value === "autoUpdate") change({ registerType: value });
              }}
            >
              <SegmentedControlIndicator />
              <SegmentedControlItem value="prompt">Ask first</SegmentedControlItem>
              <SegmentedControlItem value="autoUpdate">Automatic</SegmentedControlItem>
            </SegmentedControl>
          </SetupField>
          <FieldSet className="sm:col-span-2">
            <FieldLegend>Files available offline</FieldLegend>
            <FieldDescription>Scripts, styles, pages and SVG always are.</FieldDescription>
            <div className="flex flex-wrap gap-x-5">
              {OPTIONAL_FILES.map((file) => (
                <label key={file} className="flex min-h-11 cursor-pointer items-center gap-2">
                  <Checkbox
                    checked={draft.files.includes(file)}
                    onCheckedChange={(checked) =>
                      change({
                        files: OPTIONAL_FILES.filter((other) =>
                          other === file ? checked : draft.files.includes(other),
                        ),
                      })
                    }
                  >
                    <CheckboxIndicator>
                      <Check aria-hidden="true" />
                    </CheckboxIndicator>
                  </Checkbox>
                  {file}
                </label>
              ))}
            </div>
          </FieldSet>
          <SetupField
            wide
            label="Addresses left to the server"
            hint="One pattern per line. Add any sign-in callback."
            error={errors.denylist}
          >
            <Textarea
              rows={3}
              value={draft.denylist}
              spellCheck={false}
              className="font-mono"
              onChange={(event) => change({ denylist: event.target.value })}
            />
          </SetupField>
        </>
      )}
    </SetupForm>
  );
}

/** The form of a step, for the steps that have one. */
export default function StepSetup(props: { step: string; onSaved: (appId?: string) => void }) {
  const onSaved = () => props.onSaved();
  if (props.step === "name") return <IdentityForm onSaved={props.onSaved} />;
  if (props.step === "color") return <ColorPicker onSaved={onSaved} />;
  if (props.step === "manifest") return <ManifestForm onSaved={onSaved} />;
  if (props.step === "offline") return <OfflineForm onSaved={onSaved} />;
  return null;
}
