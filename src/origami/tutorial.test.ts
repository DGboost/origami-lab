import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { kitePattern, paperAt } from "./tutorial";

const tolerance = 1e-6;
const top = new Vector3(0, 1, 0);
const bottom = new Vector3(0, -1, 0);
const left = new Vector3(-1, 0, 0);
const right = new Vector3(1, 0, 0);
const a = 2 - Math.SQRT2;
const leftHingeEnd = new Vector3(-a, 1 - a, 0);
const rightHingeEnd = new Vector3(a, 1 - a, 0);
const center = new Vector3(0, Math.SQRT2 - 1, 0);

describe("kitePattern", () => {
  it("has counterclockwise faces joined by three valleys and split boundary edges", () => {
    const { vertices_coords, edges_vertices, edges_assignment, faces_vertices } =
      JSON.parse(JSON.stringify(kitePattern)) as typeof kitePattern;
    const edgeKey = (u: number, v: number) => `${Math.min(u, v)}:${Math.max(u, v)}`;
    const adjacency = new Map<string, number>();
    for (const face of faces_vertices) {
      let twiceArea = 0;
      face.forEach((u, i) => {
        const v = face[(i + 1) % face.length];
        const [x1, y1] = vertices_coords[u];
        const [x2, y2] = vertices_coords[v];
        twiceArea += x1 * y2 - x2 * y1;
        const edge = edgeKey(u, v);
        adjacency.set(edge, (adjacency.get(edge) ?? 0) + 1);
      });
      expect(twiceArea).toBeGreaterThan(0);
    }

    expect(edges_assignment).toHaveLength(edges_vertices.length);
    const valleys = edges_vertices.flatMap(([u, v], i) => {
      const edge = edgeKey(u, v);
      const valley = edges_assignment[i] === "V";
      if (!valley) expect(edges_assignment[i]).toBe("B");
      expect(adjacency.get(edge)).toBe(valley ? 2 : 1);
      adjacency.delete(edge);
      return valley ? [[vertices_coords[u], vertices_coords[v]].sort((a, b) => a[1] - b[1])] : [];
    });
    expect(adjacency.size).toBe(0);
    expect(valleys).toHaveLength(3);
    for (const { x, y } of [top, leftHingeEnd, rightHingeEnd]) {
      expect(valleys).toContainEqual([[bottom.x, bottom.y], [x, y]]);
    }
  });
});

function lastFlap(position: number) {
  const { panels } = paperAt(position);
  return panels[panels.length - 1].vertices;
}

function expectVertex(actual: Vector3, expected: Vector3) {
  expect(actual.distanceTo(expected)).toBeLessThanOrEqual(tolerance);
}

describe("paperAt", () => {
  it("previews the upcoming hinge only before each step", () => {
    [top, top, leftHingeEnd, rightHingeEnd].forEach((end, step) => {
      expect(paperAt(step).hinges).toEqual([[bottom, end]]);
      expect(paperAt(step + 0.5).hinges).toHaveLength(0);
    });
  });

  it("lifts the left corner, matches it to the right, and reopens the sheet", () => {
    expectVertex(lastFlap(0.5)[2], new Vector3(0, 0, 1));
    expectVertex(lastFlap(1)[2], right);
    const reopened = paperAt(2);
    expect(reopened.panels.map((panel) => panel.vertices)).toEqual([[top, left, bottom, right]]);
    expect(reopened.crease).toEqual([bottom, top]);
  });

  it("lifts both kite flaps toward the viewer and joins their tips at the center", () => {
    expect(lastFlap(2.5)[2].z).toBeGreaterThan(tolerance);
    const leftFolded = paperAt(3);
    expect(leftFolded.panels).toHaveLength(2);
    expect(leftFolded.panels[0].vertices).toEqual([top, leftHingeEnd, bottom, right]);
    expectVertex(leftFolded.panels[1].vertices[2], center);
    expect(lastFlap(3.5)[2].z).toBeGreaterThan(tolerance);

    const completed = paperAt(4);
    expectVertex(completed.panels[1].vertices[2], center);
    expectVertex(completed.panels[completed.panels.length - 1].vertices[2], center);
    expect(completed.hinges).toHaveLength(0);
  });

  it.each([
    { position: 0.5, hingeEnd: top, originalTip: left },
    { position: 1.5, hingeEnd: top, originalTip: left },
    { position: 2.5, hingeEnd: leftHingeEnd, originalTip: left },
    { position: 3.5, hingeEnd: rightHingeEnd, originalTip: right },
  ])("keeps the hinge fixed and the flap rigid at $position", ({ position, hingeEnd, originalTip }) => {
    const [base, end, tip] = lastFlap(position);
    expectVertex(base, bottom);
    expectVertex(end, hingeEnd);
    expect(Math.abs(base.distanceTo(tip) - bottom.distanceTo(originalTip))).toBeLessThanOrEqual(
      tolerance,
    );
    expect(Math.abs(end.distanceTo(tip) - hingeEnd.distanceTo(originalTip))).toBeLessThanOrEqual(
      tolerance,
    );
  });

  it("reproduces the same vertices after rewinding", () => {
    const coordinates = (panels: { vertices: Vector3[] }[]) =>
      panels.map(({ vertices }) => vertices.map((vertex) => vertex.toArray()));
    const position = 3.375;
    const pose = paperAt(position);
    const original = coordinates(pose.panels);

    paperAt(4);
    paperAt(0.5);
    paperAt(0);

    expect(coordinates(pose.panels)).toEqual(original);
    expect(coordinates(paperAt(position).panels)).toEqual(original);
  });
});
