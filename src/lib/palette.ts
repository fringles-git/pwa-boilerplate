// The app's colors all come from one hue, `hue` in app.config.json. src/styles.css uses it directly;
// this is for what cannot read CSS: the manifest, the browser's bars and the icon.

/** An OKLCH color as hex, clipped to sRGB like browsers do. */
export function oklchToHex(lightness: number, chroma: number, hue: number): string {
  const angle = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(angle);
  const b = chroma * Math.sin(angle);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const channels = linear.map((value) => {
    const encoded = value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
    const byte = Math.round(Math.min(1, Math.max(0, encoded)) * 255);
    return byte.toString(16).padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

/** The page background. The same as `--color-canvas` in src/styles.css. */
export const canvasColors = (hue: number) => ({
  light: oklchToHex(0.977, 0.003, hue),
  dark: oklchToHex(0.187, 0.008, hue),
});

/** The same as `--color-accent` in src/styles.css, in light. */
export const accentColor = (hue: number) => oklchToHex(0.47, 0.12, hue);

/** Colors of public/icon.svg, which `pnpm theme` replaces. */
export const iconColors = (hue: number) => [
  accentColor(hue),
  oklchToHex(0.93, 0.035, hue),
  oklchToHex(0.8, 0.12, hue),
];

/** Far enough from the current one to look like another color. */
export const randomHue = (current: number) => Math.round(current + 40 + Math.random() * 280) % 360;
