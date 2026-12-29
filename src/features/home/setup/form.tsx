import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@ui-sdk/react/button";
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@ui-sdk/react/field";
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { toast } from "@ui-sdk/react/toast";
import { Check, ChevronDown } from "lucide-react";
import { z } from "zod";
import appConfig from "../../../../app.config.json" with { type: "json" };
import type { Config } from "../../../../scripts/app-config";
import { ButtonLink } from "../../../ui/button-link";
import { asset } from "../../../lib/asset";

/** The settings as they are saved. The page reloads when they change. */
export const saved = appConfig as Config;

export interface StepProps {
  back?: string;
  next: string;
  /** With the app's id when the step changes it. */
  onSaved: (appId?: string) => void;
  /** Before `onSaved`, when the server restarts and the page is about to reload. */
  onRestart: () => void;
}

/** Address of a screen, for a link or for `navigate`. */
export function stepLink(step: string) {
  const search: object = { step };
  return { to: "/", search } as const;
}

/** What a screen has typed but not saved, kept while another one is open or the page reloads. */
export function useDraft<T extends object>(step: string, initial: T) {
  const key = `setup-${step}`;
  const [draft, setDraft] = useState<T>(() => {
    try {
      return { ...initial, ...JSON.parse(sessionStorage.getItem(key) ?? "{}") };
    } catch {
      return initial;
    }
  });
  return {
    draft,
    change: (changes: Partial<T>) => {
      const next = { ...draft, ...changes };
      sessionStorage.setItem(key, JSON.stringify(next));
      setDraft(next);
    },
    forget: () => sessionStorage.removeItem(key),
  };
}

type Errors = Record<string, string[] | undefined>;

interface StepFormProps<T> extends Omit<StepProps, "onSaved"> {
  schema: z.ZodType<T>;
  values: unknown;
  /** What to send to scripts/setup.ts. */
  toRequest: (values: T) => { changes: Partial<Config>; icon?: string };
  onSaved: (values: T) => void;
  /** Beside the form on large screens, under it on small ones. */
  preview?: ReactNode;
  children: (errors: Errors) => ReactNode;
}

export function StepForm<T>(props: StepFormProps<T>) {
  const { schema, values, toRequest, onSaved, onRestart, back, next, preview, children } = props;
  const form = useRef<HTMLFormElement>(null);
  const [attempts, setAttempts] = useState(0);
  const [saving, setSaving] = useState(false);
  const parsed = schema.safeParse(values);
  // Shown from the first attempt to save on, and gone as soon as they are fixed.
  const errors: Errors =
    attempts && !parsed.success ? z.flattenError(parsed.error).fieldErrors : {};

  useEffect(() => {
    const invalid = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    const closed = invalid?.closest("details");
    if (closed) closed.open = true;
    invalid?.focus();
  }, [attempts]);

  async function save() {
    if (!parsed.success) {
      setAttempts(attempts + 1);
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(asset("__setup/save"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(toRequest(parsed.data)),
      });
      if (!response.ok) throw new Error(await response.text());
      if ((await response.text()) === "restarting") onRestart();
      onSaved(parsed.data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "This could not be saved.");
      setSaving(false);
    }
  }

  return (
    <form
      ref={form}
      noValidate
      className="space-y-8"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className={preview ? "grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem]" : undefined}>
        <div className="space-y-5">{children(errors)}</div>
        {preview}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-5">
        {back && <ButtonLink {...stepLink(back)}>Back</ButtonLink>}
        <ButtonLink {...stepLink(next)} variant="quiet" className="ms-auto">
          Skip
        </ButtonLink>
        <Button type="submit" data-variant="solid" disabled={saving}>
          {saving ? "Saving…" : "Save and continue"}
        </Button>
      </div>
    </form>
  );
}

interface StepFieldProps {
  label: string;
  hint?: ReactNode;
  error?: string[];
  children: ReactNode;
}

export function StepField({ label, hint, error, children }: StepFieldProps) {
  return (
    <Field invalid={error ? true : undefined}>
      <FieldLabel>{label}</FieldLabel>
      {children}
      {hint && <FieldDescription>{hint}</FieldDescription>}
      {error && <FieldError match>{error[0]}</FieldError>}
    </Field>
  );
}

/** What has a good default, out of the way. */
export function Advanced({ children }: { children: ReactNode }) {
  return <Disclosure label="Advanced">{children}</Disclosure>;
}

export function Disclosure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-control text-sm font-medium text-accent hover:underline [&::-webkit-details-marker]:hidden">
        {label}
        <ChevronDown aria-hidden="true" size={16} className="group-open:rotate-180" />
      </summary>
      <div className="space-y-5 pt-3">{children}</div>
    </details>
  );
}

interface OptionProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}

export function Option({ checked, onChange, children }: OptionProps) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2">
      <Checkbox checked={checked} onCheckedChange={(next) => onChange(next === true)}>
        <CheckboxIndicator>
          <Check aria-hidden="true" />
        </CheckboxIndicator>
      </Checkbox>
      {children}
    </label>
  );
}

interface ChoicesProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; title: string; description: string }[];
  onChange: (value: T) => void;
}

export function Choices<T extends string>({ label, value, options, onChange }: ChoicesProps<T>) {
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => onChange(next as T)}
      className="grid gap-3"
    >
      {options.map((option) => (
        <label
          key={option.value}
          className="flex cursor-pointer items-start gap-3 rounded-card border border-line bg-surface p-4 hover:border-control has-[[data-checked]]:border-accent has-[[data-checked]]:bg-accent-soft"
        >
          <Radio value={option.value} className="mt-0.5">
            <RadioIndicator />
          </Radio>
          <span>
            <span className="block font-semibold">{option.title}</span>
            <span className="block text-sm text-muted">{option.description}</span>
          </span>
        </label>
      ))}
    </RadioGroup>
  );
}
