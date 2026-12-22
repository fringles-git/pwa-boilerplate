import { useEffect, useState } from "react";
import { Button } from "@ui-sdk/react/button";
import { toast } from "@ui-sdk/react/toast";
import { Dices, Save } from "lucide-react";
import { APP } from "../../app";
import { randomHue } from "../../lib/palette";

const rainbow = `linear-gradient(to right in oklch longer hue, oklch(0.7 0.13 0), oklch(0.7 0.13 359))`;

/** Previews a color on the whole app, and saves it in the project. Only in development. */
export function ColorPicker() {
  const [hue, setHue] = useState<number>(APP.hue);

  useEffect(() => {
    const { style } = document.documentElement;
    style.setProperty("--hue", String(hue));
    return () => void style.removeProperty("--hue");
  }, [hue]);

  async function save() {
    try {
      const response = await fetch("/__theme", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hue }),
      });
      if (!response.ok) throw new Error(await response.text());
      toast.success("Color saved in the project");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The color could not be saved.");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 pt-2">
      <input
        type="range"
        aria-label="App color"
        min={0}
        max={359}
        value={hue}
        onChange={(event) => setHue(event.target.valueAsNumber)}
        style={{ backgroundImage: rainbow }}
        className="h-3 min-w-40 flex-1 cursor-pointer appearance-none rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent [&::-moz-range-thumb]:size-6 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-4 [&::-moz-range-thumb]:border-solid [&::-moz-range-thumb]:border-surface [&::-moz-range-thumb]:bg-accent [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-4 [&::-webkit-slider-thumb]:border-solid [&::-webkit-slider-thumb]:border-surface [&::-webkit-slider-thumb]:bg-accent [&::-webkit-slider-thumb]:shadow-md"
      />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setHue(randomHue(hue))}>
          <Dices aria-hidden="true" />
          Random
        </Button>
        <Button data-variant="solid" disabled={hue === APP.hue} onClick={save}>
          <Save aria-hidden="true" />
          Save color
        </Button>
      </div>
    </div>
  );
}
