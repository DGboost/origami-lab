import { expect, it } from "vitest";
import type { Vector3 } from "three";
import { fold, foldPaper, step, together, type Layer } from "./folding";
import { lessons } from "./lessons";

it("unfolds a marked flap back into its original layer and keeps the crease for export", () => {
  const model = foldPaper("square", "white", [
    step("반으로 접기", "직사각형", fold(0, -1, 0, 1)),
    step("위아래 접었다 펴기", "가로선 두 개", together(
      fold(0, 0.5, 1, 0.5, { mark: true }), fold(1, -0.5, 0, -0.5, { mark: true }),
    )),
  ]);
  expect(model.pose(1).hinges).toHaveLength(2);
  expect(model.pose(1.25).panels.some(p => p.vertices.some(v => v.z > 0.49))).toBe(true);
  expect(model.pose(1.5).hinges).toEqual([]);
  const { panels } = model.pose(2);
  expect(panels.map(p => Math.round(p.normal.z))).toEqual([1, 1, 1, -1, -1, -1]);
  expect(model.pattern.vertices_coords).toEqual(expect.arrayContaining([[0, 0.5], [0, -0.5]]));
});

for (const { title, pose, pattern, steps } of lessons) {
  if (!("actions" in steps[0])) continue;
  it(`${title}: preserves seams and sheet area when seeking across folds and exporting`, () => {
    const area = (position: number) => {
      const points = new Map<string, Vector3>();
      let sum = 0, gap = 0;
      for (const panel of pose(position).panels) {
        const { vertices, source } = panel as Layer;
        for (let j = 0; j < vertices.length; j++) {
          const { x, y } = source[j];
          const key = `${Math.round(x * 1e7)}:${Math.round(y * 1e7)}`;
          const other = points.get(key);
          if (other) gap = Math.max(gap, other.distanceTo(vertices[j]));
          else points.set(key, vertices[j]);
          if (j < 2) continue;
          const u = vertices[j - 1].clone().sub(vertices[0]), v = vertices[j].clone().sub(vertices[0]);
          sum += u.cross(v).length() / 2;
        }
      }
      expect(gap, `seam at ${position}`).toBeLessThan(1e-6);
      return sum;
    };
    const original = area(0);
    expect(pose(steps.length).hinges).toEqual([]);
    expect(area(steps.length)).toBeCloseTo(original, 6);
    for (let i = steps.length - 1; i >= 0; i--) {
      for (const t of [0, 1e-6, 0.25, 0.5, 0.75, 1 - 1e-6]) {
        expect(area(i + t), `step ${i + 1} at ${t}`).toBeCloseTo(original, 6);
      }
    }
    const { faces_vertices, vertices_coords } = pattern;
    let twiceArea = 0;
    for (const face of faces_vertices) {
      face.forEach((v, i) => {
        const [x, y] = vertices_coords[v], [u, w] = vertices_coords[face[(i + 1) % face.length]];
        twiceArea += x * w - y * u;
      });
    }
    expect(twiceArea / 2).toBeCloseTo(original, 6);
  });
}
