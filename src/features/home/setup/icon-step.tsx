import { useState } from "react";
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { FileInput, FileInputDropzone, FileInputTrigger } from "@ui-sdk/react/file-input";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { Check, Upload } from "lucide-react";
import { IconSchema } from "../../../../scripts/app-config";
import { APP } from "../../../app";
import { Advanced, saved, StepForm, useDraft, type StepProps } from "./form";
import { CroppedIcon, Preview, SHAPES, useSavedIcon, type Shape } from "./preview";

const MAX_SIZE = 200_000;

/** What is wrong with a file, or null when it can be the icon. */
function problemWith(svg: string): string | null {
  const root = new DOMParser().parseFromString(svg, "image/svg+xml").documentElement;
  if (root.localName !== "svg") return "This file is not an SVG drawing.";
  if (!root.hasAttribute("viewBox")) return "This SVG has no viewBox, so it cannot be resized.";
  return null;
}

/** The color that fills a drawing up to its corner, or null when that is transparent. */
async function backgroundOf(svg: string): Promise<string | null> {
  const image = new Image(64, 64);
  image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await image.decode();
  const context = document.createElement("canvas").getContext("2d")!;
  context.drawImage(image, 0, 0, 64, 64);
  const [red, green, blue, alpha] = context.getImageData(1, 1, 1, 1).data;
  if (alpha !== 255) return null;
  return `#${[red, green, blue].map((value) => value!.toString(16).padStart(2, "0")).join("")}`;
}

export function IconStep({ onSaved, ...step }: StepProps) {
  const { draft, change, forget } = useDraft<{
    svg: string | null;
    padding: number;
    background: string | null;
  }>("icon", { svg: null, ...saved.icon });
  const [shape, setShape] = useState<Shape>("circle");
  const [problem, setProblem] = useState<string | null>(null);
  const current = useSavedIcon();
  const svg = draft.svg ?? current;
  const icon = { padding: draft.padding, background: draft.background };

  async function choose(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    const found = problemWith(text);
    setProblem(found);
    if (found) return;
    try {
      // Room for the crop, in the drawing's own color, so that no frame shows around it.
      change({ svg: text, padding: 10, background: await backgroundOf(text) });
    } catch {
      setProblem("The browser cannot draw this SVG.");
    }
  }

  return (
    <StepForm
      {...step}
      schema={IconSchema}
      values={icon}
      toRequest={(icon) => ({ changes: { icon }, icon: draft.svg ?? undefined })}
      onSaved={() => {
        forget();
        onSaved();
      }}
      preview={<Preview svg={svg} icon={icon} shape={shape} />}
    >
      {() => (
        <>
          <FileInput
            accept={[".svg"]}
            className="max-w-none"
            maxSize={MAX_SIZE}
            onValueChange={(files) => void choose(files[0])}
            onReject={() => setProblem("Choose an SVG file under 200 KB.")}
          >
            <FileInputDropzone>
              <Upload aria-hidden="true" />
              <p>Drop an SVG here, or keep this icon and skip.</p>
              <FileInputTrigger>Choose a file</FileInputTrigger>
            </FileInputDropzone>
          </FileInput>
          <p role="alert" className="text-sm text-danger empty:hidden">
            {problem}
          </p>

          <div className="flex flex-wrap items-center gap-6">
            <div className="relative w-36 shrink-0">
              <CroppedIcon svg={svg} hue={saved.hue} icon={icon} shape={shape} />
              <span
                aria-hidden="true"
                className="absolute inset-[10%] rounded-full border-2 border-dashed border-white mix-blend-difference"
              />
            </div>
            <div className="min-w-52 flex-1 space-y-4">
              <SegmentedControl
                aria-label="Shape of the phone's icons"
                value={shape}
                onValueChange={(value) => {
                  if (typeof value === "string" && value in SHAPES) setShape(value as Shape);
                }}
              >
                <SegmentedControlIndicator />
                <SegmentedControlItem value="circle">Circle</SegmentedControlItem>
                <SegmentedControlItem value="squircle">Squircle</SegmentedControlItem>
                <SegmentedControlItem value="rounded">Rounded</SegmentedControlItem>
              </SegmentedControl>
              <label className="block space-y-2 text-sm font-medium">
                <span className="flex justify-between">
                  Space around it
                  <span className="text-muted tabular-nums">{draft.padding}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={25}
                  value={draft.padding}
                  onChange={(event) => change({ padding: event.target.valueAsNumber })}
                  className="block h-6 w-full cursor-pointer accent-accent"
                />
              </label>
              <p className="text-sm text-muted">
                Phones crop the icon to their own shape. Keep what matters inside the dashed circle.
              </p>
            </div>
          </div>

          <Advanced>
            <label className="flex min-h-11 cursor-pointer items-center gap-2">
              <Checkbox
                checked={draft.background === null}
                onCheckedChange={(checked) => change({ background: checked ? null : APP.accent })}
              >
                <CheckboxIndicator>
                  <Check aria-hidden="true" />
                </CheckboxIndicator>
              </Checkbox>
              Use the app's color behind the icon
            </label>
            {draft.background !== null && (
              <label className="flex min-h-11 items-center gap-3">
                <input
                  type="color"
                  value={draft.background}
                  onChange={(event) => change({ background: event.target.value })}
                  className="h-10 w-14 cursor-pointer rounded-control border border-control bg-surface p-1"
                />
                Background
              </label>
            )}
          </Advanced>
        </>
      )}
    </StepForm>
  );
}
