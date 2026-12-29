import { useEffect } from "react";
import { Button } from "@ui-sdk/react/button";
import { Input } from "@ui-sdk/react/input";
import { Dices } from "lucide-react";
import { NameSchema } from "../../../../scripts/app-config";
import { randomHue } from "../../../lib/palette";
import { Advanced, saved, StepField, StepForm, useDraft, type StepProps } from "./form";
import { Preview, recolor, useSavedIcon } from "./preview";

const rainbow = `linear-gradient(to right in oklch longer hue, oklch(0.7 0.13 0), oklch(0.7 0.13 359))`;

/** A name as an id: "Café Notes" becomes "cafe-notes". */
const slugify = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** The first words of a name that fit under an icon. */
function shorten(name: string): string {
  const [first = "", ...words] = name.trim().split(/\s+/);
  let short = first;
  for (const word of words) {
    if (`${short} ${word}`.length > 12) break;
    short += ` ${word}`;
  }
  return short;
}

export function NameStep({ onSaved, ...step }: StepProps) {
  const { draft, change, forget } = useDraft("name", {
    name: saved.name,
    shortName: saved.shortName,
    id: saved.id,
    description: saved.description,
    lang: saved.lang,
    hue: saved.hue,
  });
  const svg = useSavedIcon();

  // The whole page shows the color before it is saved.
  useEffect(() => {
    const { style } = document.documentElement;
    style.setProperty("--hue", String(draft.hue));
    return () => void style.removeProperty("--hue");
  }, [draft.hue]);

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
    <StepForm
      {...step}
      schema={NameSchema}
      values={draft}
      toRequest={(changes) => ({ changes })}
      onSaved={({ id }) => {
        forget();
        onSaved(id);
      }}
      preview={<Preview {...draft} svg={recolor(svg, draft.hue)} />}
    >
      {(errors) => (
        <>
          <StepField label="Name" error={errors.name}>
            <Input value={draft.name} onChange={(event) => rename(event.target.value)} />
          </StepField>
          <StepField label="Color">
            <div className="flex items-center gap-4">
              <input
                type="range"
                aria-label="Color"
                min={0}
                max={359}
                value={draft.hue}
                onChange={(event) => change({ hue: event.target.valueAsNumber })}
                style={{ backgroundImage: rainbow }}
                className="h-3 min-w-0 flex-1 cursor-pointer appearance-none rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent [&::-moz-range-thumb]:size-6 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-4 [&::-moz-range-thumb]:border-solid [&::-moz-range-thumb]:border-surface [&::-moz-range-thumb]:bg-accent [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-4 [&::-webkit-slider-thumb]:border-solid [&::-webkit-slider-thumb]:border-surface [&::-webkit-slider-thumb]:bg-accent [&::-webkit-slider-thumb]:shadow-md"
              />
              <Button onClick={() => change({ hue: randomHue(draft.hue) })}>
                <Dices aria-hidden="true" />
                Random
              </Button>
            </div>
          </StepField>
          <Advanced>
            <StepField
              label="Short name"
              hint={
                draft.shortName.length > 12
                  ? "Longer than 12 characters: a phone may cut it under the icon."
                  : "Under the icon on a phone."
              }
              error={errors.shortName}
            >
              <Input
                value={draft.shortName}
                onChange={(event) => change({ shortName: event.target.value })}
              />
            </StepField>
            <StepField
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
            </StepField>
            <StepField label="Description" hint="For search engines and app stores.">
              <Input
                value={draft.description}
                onChange={(event) => change({ description: event.target.value })}
              />
            </StepField>
            <StepField
              label="Language"
              hint="Of the text you write, such as fr or pt-BR. The starter's own is in English."
              error={errors.lang}
            >
              <Input
                value={draft.lang}
                spellCheck={false}
                autoCapitalize="none"
                onChange={(event) => change({ lang: event.target.value })}
              />
            </StepField>
          </Advanced>
        </>
      )}
    </StepForm>
  );
}
