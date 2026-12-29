import { FieldControl } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { Textarea } from "@ui-sdk/react/textarea";
import { WindowSchema, type Config } from "../../../../scripts/app-config";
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
    shortcuts: saved.window.shortcuts.map(({ name, url }) => `${name}: ${url}`).join("\n"),
  });
  const categories = draft.categories
    .split(",")
    .map((category) => category.trim())
    .filter(Boolean);

  const shortcuts = draft.shortcuts
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => {
      const colon = line.lastIndexOf(":");
      return { name: line.slice(0, Math.max(colon, 0)).trim(), url: line.slice(colon + 1).trim() };
    });
  const ownWindow = draft.display === "standalone" || draft.display === "minimal-ui";

  return (
    <StepForm
      {...step}
      schema={WindowSchema}
      values={{ ...draft, categories, shortcuts }}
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
            <div>
              <Option
                checked={draft.reuseWindow}
                onChange={(reuseWindow) => change({ reuseWindow })}
              >
                Open links in the window it already has
              </Option>
              {ownWindow && (
                <Option
                  checked={draft.ownTitleBar}
                  onChange={(ownTitleBar) => change({ ownTitleBar })}
                >
                  On computers, use the space of the title bar
                </Option>
              )}
            </div>
            <StepField
              label="Shortcuts"
              hint="In the menu of its icon. One per line, as Name: /page."
              error={errors.shortcuts && ["Write each one as Name: /page, inside the scope."]}
            >
              <Textarea
                rows={2}
                value={draft.shortcuts}
                spellCheck={false}
                onChange={(event) => change({ shortcuts: event.target.value })}
              />
            </StepField>
            <StepField label="Orientation">
              <FieldControl
                render={<select />}
                value={draft.orientation}
                onChange={(event: { target: { value: string } }) =>
                  change({ orientation: event.target.value as Window["orientation"] })
                }
                className="h-(--control-size) w-full rounded-control border border-control bg-surface px-3"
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
