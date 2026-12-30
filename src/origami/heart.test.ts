import { describe, expect, it } from "vitest";
import { heartAt } from "./heart";

function verticesAt(position: number) {
  return heartAt(position).panels.flatMap(panel => panel.vertices);
}

describe("heart lesson", () => {
  it("opens both practice folds and keeps both white side tabs out of the top fold", () => {
    for (const step of [1, 2]) {
      const corners = verticesAt(step);
      expect(corners.every(p => Math.abs(p.z) < 1e-8)).toBe(true);
      expect(Math.min(...corners.map(p => p.x))).toBeCloseTo(-Math.max(...corners.map(p => p.x)));
      expect(Math.min(...corners.map(p => p.y))).toBeCloseTo(-Math.max(...corners.map(p => p.y)));
    }
    const lifted = verticesAt(7.5);
    expect(Math.max(...lifted.map(p => p.z))).toBeGreaterThan(0.5);
    for (const side of [-1, 1]) {
      const tip = lifted.reduce((a, b) => side * a.x > side * b.x ? a : b);
      expect(tip.z).toBeCloseTo(0);
      expect(tip.y).toBeCloseTo(Math.abs(tip.x) / 3);
    }
  });

  it("turns over a symmetric heart with two flat lobes, a notch and a single bottom point", () => {
    const final = verticesAt(12);
    const width = Math.max(...final.map(p => p.x));
    const high = Math.max(...final.map(p => p.y));
    const low = Math.min(...final.map(p => p.y));
    const notch = Math.max(...final.filter(p => Math.abs(p.x) < 1e-8).map(p => p.y));
    expect(notch).toBeGreaterThan(0);
    expect(notch).toBeLessThan(high);
    expect(low).toBeCloseTo(-width);
    expect(final.filter(p => p.y < low + 1e-8).every(p => Math.abs(p.x) < 1e-8)).toBe(true);
    const peaks = final.filter(p => p.y > high - 1e-8).map(p => p.x / width);
    for (const x of [-0.7, -0.3, 0.3, 0.7]) expect(peaks.some(value => Math.abs(value - x) < 1e-8)).toBe(true);
    expect(heartAt(12).panels.at(-1)?.normal.z).toBeCloseTo(-1);
  });
});
