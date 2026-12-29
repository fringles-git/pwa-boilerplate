import { FieldDescription, FieldLegend, FieldSet } from "@ui-sdk/react/field";
import { Textarea } from "@ui-sdk/react/textarea";
import { UpdatesSchema, type Config } from "../../../../scripts/app-config";
import {
  Advanced,
  Choices,
  Option,
  saved,
  StepField,
  StepForm,
  useDraft,
  type StepProps,
} from "./form";

type RegisterType = Config["updates"]["registerType"];

const MOMENTS: { value: RegisterType; title: string; description: string }[] = [
  {
    value: "prompt",
    title: "Ask first",
    description: "The app offers to reload. Nothing being typed is lost. Right for most.",
  },
  {
    value: "autoUpdate",
    title: "Automatically",
    description: "Open pages reload at once. Unsaved input is lost.",
  },
];

/** The usual ones, and any that was added by hand in app.config.json. */
const FILES = [...new Set(["png", "jpg", "webp", "avif", "woff2", ...saved.updates.files])];

export function UpdatesStep({ onSaved, ...step }: StepProps) {
  const { draft, change, forget } = useDraft("updates", {
    ...saved.updates,
    serverPaths: saved.updates.serverPaths.join("\n"),
  });
  const serverPaths = draft.serverPaths
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <StepForm
      {...step}
      schema={UpdatesSchema}
      values={{ ...draft, serverPaths }}
      toRequest={(updates) => ({ changes: { updates } })}
      onSaved={() => {
        forget();
        onSaved();
      }}
    >
      {(errors) => (
        <>
          <Choices
            label="When it updates"
            value={draft.registerType}
            options={MOMENTS}
            onChange={(registerType) => change({ registerType })}
          />
          <p className="text-sm text-muted">
            The app already works offline. This applies from the next <code>pnpm build</code>.
          </p>
          <Advanced>
            <FieldSet>
              <FieldLegend>Files available offline</FieldLegend>
              <FieldDescription>Scripts, styles, pages and SVG always are.</FieldDescription>
              <div className="flex flex-wrap gap-x-5">
                {FILES.map((file) => (
                  <Option
                    key={file}
                    checked={draft.files.includes(file)}
                    onChange={(checked) =>
                      change({
                        files: FILES.filter((other) =>
                          other === file ? checked : draft.files.includes(other),
                        ),
                      })
                    }
                  >
                    {file}
                  </Option>
                ))}
              </div>
            </FieldSet>
            <StepField
              label="Addresses left to the server"
              hint="One per line, by how they start. Add any sign-in callback, such as /auth/."
              error={errors.serverPaths}
            >
              <Textarea
                rows={3}
                value={draft.serverPaths}
                spellCheck={false}
                className="font-mono"
                onChange={(event) => change({ serverPaths: event.target.value })}
              />
            </StepField>
          </Advanced>
        </>
      )}
    </StepForm>
  );
}
