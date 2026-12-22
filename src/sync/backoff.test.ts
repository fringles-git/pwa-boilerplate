import { describe, expect, it } from "vite-plus/test";
import { calculateBackoff } from "./backoff";

describe("calculateBackoff", () => {
  const midpoint = () => 0.5; // zero jitter

  it("doubles per attempt from one second", () => {
    expect(calculateBackoff(0, midpoint)).toBe(1000);
    expect(calculateBackoff(1, midpoint)).toBe(2000);
    expect(calculateBackoff(3, midpoint)).toBe(8000);
  });

  it("caps at 30 seconds", () => {
    expect(calculateBackoff(20, midpoint)).toBe(30_000);
  });

  it("keeps jitter within ±50%", () => {
    const low = calculateBackoff(2, () => 0);
    const high = calculateBackoff(2, () => 1);
    expect(low).toBe(2000);
    expect(high).toBe(6000);
  });
});
