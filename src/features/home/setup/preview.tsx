import { useEffect, useState } from "react";
import type { Config } from "../../../../scripts/app-config";
import { accentColor, iconColors } from "../../../lib/palette";
import { saved } from "./form";
import { asset } from "../../../lib/asset";

/** The icon in use, as text. Empty while it loads. */
export function useSavedIcon(): string {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    fetch(asset("icon.svg"))
      .then((response) => response.text())
      .then(setSvg, () => {});
  }, []);
  return svg;
}

/** The starter's icon in another color. Other icons stay as they are. */
export const recolor = (svg: string, hue: number) =>
  iconColors(saved.hue).reduce(
    (text, color, index) => text.replaceAll(color, iconColors(hue)[index]!),
    svg,
  );

export const SHAPES = { circle: "50%", squircle: "32%", rounded: "22%" };
export type Shape = keyof typeof SHAPES;

interface CroppedIconProps {
  svg: string;
  hue: number;
  icon: Config["icon"];
  shape: Shape;
  className?: string;
}

/** The icon as a phone crops it. The same drawing as in scripts/icons.ts. */
export function CroppedIcon({ svg, hue, icon, shape, className = "" }: CroppedIconProps) {
  return (
    <span
      className={`block aspect-square overflow-hidden ${className}`}
      style={{
        background: icon.background ?? accentColor(hue),
        borderRadius: SHAPES[shape],
        padding: `${icon.padding}%`,
      }}
    >
      {svg && <Drawing svg={svg} className="size-full object-contain" />}
    </span>
  );
}

const Drawing = ({ svg, className }: { svg: string; className: string }) => (
  <img src={`data:image/svg+xml,${encodeURIComponent(svg)}`} alt="" className={className} />
);

interface PreviewProps {
  svg: string;
  name?: string;
  shortName?: string;
  hue?: number;
  icon?: Config["icon"];
  shape?: Shape;
}

/** The app on a phone's home screen, and in the install window of a computer. */
export function Preview({
  svg,
  name = saved.name,
  shortName = saved.shortName,
  hue = saved.hue,
  icon = saved.icon,
  shape = "squircle",
}: PreviewProps) {
  return (
    <section
      aria-label="Preview"
      className="grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-1"
    >
      <div className="rounded-card border border-line bg-raised p-4">
        <p className="text-xs font-medium text-muted">Home screen</p>
        <div className="mt-3 grid grid-cols-3 gap-3">
          <div className="min-w-0 text-center">
            <CroppedIcon svg={svg} hue={hue} icon={icon} shape={shape} className="mx-auto w-14" />
            <span className="mt-1.5 block truncate text-xs">{shortName || "Short name"}</span>
          </div>
          {["a", "b"].map((key) => (
            <div key={key} aria-hidden="true">
              <span
                className="mx-auto block size-14 bg-line"
                style={{ borderRadius: SHAPES[shape] }}
              />
              <span className="mx-auto mt-2.5 block h-2 w-10 rounded-full bg-line" />
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-card border border-line bg-surface p-4">
        <p className="text-xs font-medium text-muted">Install window</p>
        <div className="mt-3 flex items-center gap-3">
          <span className="size-10 shrink-0">
            {svg && <Drawing svg={svg} className="size-full object-contain" />}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{name || "Name"}</span>
            <span className="block truncate text-xs text-muted">your-address.com</span>
          </span>
        </div>
      </div>
    </section>
  );
}

/** The app's window, with what the browser adds to it. */
export function WindowPreview({ display }: { display: Config["window"]["display"] }) {
  return (
    <section aria-label="Preview" className="space-y-2">
      <div
        aria-hidden="true"
        className="overflow-hidden rounded-card border border-control bg-surface text-xs"
      >
        {display === "browser" && (
          <div className="flex gap-1 bg-line px-2 pt-2">
            <span className="max-w-28 truncate rounded-t-md bg-raised px-3 py-1">{saved.name}</span>
          </div>
        )}
        {display !== "fullscreen" && (
          <div className="flex h-8 items-center gap-2 bg-raised px-3 text-muted">
            {(display === "browser" || display === "minimal-ui") && (
              <span className="flex gap-1">
                <span className="size-2.5 rounded-full border border-control" />
                <span className="size-2.5 rounded-full border border-control" />
              </span>
            )}
            {display === "browser" ? (
              <span className="flex-1 truncate rounded-full bg-surface px-3 py-0.5">
                your-address.com
              </span>
            ) : (
              <span className="flex-1 truncate">{saved.name}</span>
            )}
          </div>
        )}
        <div className="h-32 space-y-2 p-3">
          <span className="block h-3 w-1/2 rounded-full bg-accent" />
          <span className="block h-2 w-3/4 rounded-full bg-line" />
          <span className="block h-2 w-2/3 rounded-full bg-line" />
        </div>
      </div>
      <p className="text-center text-xs text-muted">On a computer</p>
    </section>
  );
}
