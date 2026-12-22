import { readFileSync } from "node:fs";
import { expect, it } from "vite-plus/test";
import { accentColor, canvasColors, oklchToHex } from "./palette";

const css = readFileSync("src/styles.css", "utf8");
const number = String.raw`([\d.]+)`;
const color = String.raw`oklch\(${number} ${number} var\(--hue\)\)`;

/** Lightness and chroma of a token of src/styles.css, in light and in dark. */
function token(name: string) {
  const match = new RegExp(`--color-${name}: light-dark\\(\\s*${color},\\s*${color}`).exec(css);
  if (!match) throw new Error(`--color-${name} not found`);
  const [lightL, lightC, darkL, darkC] = match.slice(1).map(Number) as [
    number,
    number,
    number,
    number,
  ];
  return { light: [lightL, lightC], dark: [darkL, darkC] } as const;
}

function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((at) => {
    const value = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The lowest contrast between two tokens, over every hue. */
function lowestContrast(front: string, back: string, scheme: "light" | "dark"): number {
  const colors = [token(front)[scheme], token(back)[scheme]];
  const ratios = Array.from({ length: 360 }, (_, hue) => {
    const [one, two] = colors.map(([l, c]) => luminance(oklchToHex(l, c, hue)) + 0.05);
    return Math.max(one! / two!, two! / one!);
  });
  return Math.min(...ratios);
}

const BACKGROUNDS = ["canvas", "surface", "raised"];
const TEXT = [
  ...["ink", "muted", "accent"].flatMap((text) =>
    [...BACKGROUNDS, "accent-soft"].map((back) => [text, back] as const),
  ),
  ["on-accent", "accent"] as const,
];

it.each(["light", "dark"] as const)("is readable in %s, whatever the hue", (scheme) => {
  for (const [text, back] of TEXT) {
    expect(lowestContrast(text, back, scheme), `${text} on ${back}`).toBeGreaterThan(4.5);
  }
  for (const back of BACKGROUNDS) {
    expect(lowestContrast("control", back, scheme), `control on ${back}`).toBeGreaterThan(3);
  }
});

it("gives the manifest the colors of the page", () => {
  expect(accentColor(250)).toBe(oklchToHex(...token("accent").light, 250));
  const { light, dark } = token("canvas");
  expect(canvasColors(250)).toEqual({
    light: oklchToHex(...light, 250),
    dark: oklchToHex(...dark, 250),
  });
});
