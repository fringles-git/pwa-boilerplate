import { FieldControl } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { WindowSchema, type Config } from "../../../../scripts/app-config";
import { Advanced, Choices, saved, StepField, StepForm, useDraft, type StepProps } from "./form";
import { WindowPreview } from "./preview";

type Window = Config["window"];

const DISPLAYS: { value: Window["display"]; title: string; description: string }[] = [
  { value: "standalone", title: "Its own window", description: "Like any app. Right for most." },
  {
    value: "minimal-ui",
    title: "Its own window, with browser buttons",
    description: "Adds Back and Reload.",
  },
  { value: "fullscreen", title: "Fullscreen", description: "For games and media." },
  { value: "browser", title: "A browser tab", description: "Only a shortcut to the website." },
];

export function WindowStep({ onSaved, ...step }: StepProps) {
  const { draft, change, forget } = useDraft("window", {
    ...saved.window,
    categories: saved.window.categories.join(", "),
  });
  const categories = draft.categories
    .split(",")
    .map((category) => category.trim())
    .filter(Boolean);

  return (
    <StepForm
      {...step}
      schema={WindowSchema}
      values={{ ...draft, categories }}
      toRequest={(window) => ({ changes: { window } })}
      onSaved={() => {
        forget();
        onSaved();
      }}
      preview={<WindowPreview display={draft.display} />}
    >
      {(errors) => (
        <>
          <Choices
            label="How it opens"
            value={draft.display}
            options={DISPLAYS}
            onChange={(display) => change({ display })}
          />
          <Advanced>
            <StepField label="Orientation">
              <FieldControl
                render={<select />}
                value={draft.orientation}
                onChange={(event: { target: { value: string } }) =>
                  change({ orientation: event.target.value as Window["orientation"] })
                }
                className="h-10 w-full rounded-control border border-control bg-surface px-3"
              >
                <option value="any">Follows the device</option>
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </FieldControl>
            </StepField>
            <StepField label="Start page" hint="The page it opens on." error={errors.startUrl}>
              <Input
                value={draft.startUrl}
                spellCheck={false}
                onChange={(event) => change({ startUrl: event.target.value })}
              />
            </StepField>
            <StepField
              label="Scope"
              hint="Pages outside it open in the browser."
              error={errors.scope}
            >
              <Input
                value={draft.scope}
                spellCheck={false}
                onChange={(event) => change({ scope: event.target.value })}
              />
            </StepField>
            <StepField
              label="Categories"
              hint="For app stores, separated by commas: productivity, health."
            >
              <Input
                value={draft.categories}
                onChange={(event) => change({ categories: event.target.value })}
              />
            </StepField>
          </Advanced>
        </>
      )}
    </StepForm>
  );
}
