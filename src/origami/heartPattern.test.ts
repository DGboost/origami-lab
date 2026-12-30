import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { heartPatternData } from "./heart";
import { heartPattern } from "./heartPattern";

const tolerance = 1e-9;
const edgeKey = (u: number, v: number) => `${Math.min(u, v)}:${Math.max(u, v)}`;

describe("heartPattern", () => {
  it("exports the real heart as a connected crease pattern covering one square", () => {
    const { file_spec, frame_classes, vertices_coords, edges_vertices, edges_assignment, faces_vertices } =
      heartPatternData;
    expect(file_spec).toBe(1.2);
    expect(frame_classes).toContain("creasePattern");

    const adjacency = new Map<string, [number, number][]>();
    let totalArea = 0;
    for (const face of faces_vertices) {
      expect(face).toHaveLength(new Set(face).size);
      let twiceArea = 0;
      face.forEach((u, i) => {
        const v = face[(i + 1) % face.length];
        const [x1, y1] = vertices_coords[u];
        const [x2, y2] = vertices_coords[v];
        twiceArea += x1 * y2 - x2 * y1;
        const key = edgeKey(u, v);
        const sides = adjacency.get(key);
        if (sides) sides.push([u, v]);
        else adjacency.set(key, [[u, v]]);
      });
      expect(twiceArea).toBeGreaterThan(0);
      totalArea += twiceArea / 2;
    }
    expect(totalArea).toBeCloseTo(4, 9);

    let perimeter = 0;
    let vertical = 0;
    let horizontal = 0;
    expect(edges_assignment).toHaveLength(edges_vertices.length);
    edges_vertices.forEach(([u, v], i) => {
      const [x1, y1] = vertices_coords[u];
      const [x2, y2] = vertices_coords[v];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const length = Math.hypot(dx, dy);
      const boundary = (x1 === x2 && Math.abs(x1) === 1) || (y1 === y2 && Math.abs(y1) === 1);
      expect(edges_assignment[i]).toBe(boundary ? "B" : "U");
      const key = edgeKey(u, v);
      const sides = adjacency.get(key);
      expect(sides).toHaveLength(boundary ? 1 : 2);
      adjacency.delete(key);
      if (boundary) {
        perimeter += length;
      } else {
        expect(sides).toEqual(expect.arrayContaining([[u, v], [v, u]]));
        if (Math.abs(x1) < tolerance && Math.abs(x2) < tolerance) vertical += length;
        if (Math.abs(y1) < tolerance && Math.abs(y2) < tolerance) horizontal += length;
      }
      expect(vertices_coords.find(([x, y], index) => {
        if (index === u || index === v) return false;
        const t = Math.abs(dx) >= Math.abs(dy) ? (x - x1) / dx : (y - y1) / dy;
        return t > 0 && t < 1 && Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)) < tolerance;
      })).toBeUndefined();
    });
    expect(adjacency.size).toBe(0);
    expect(perimeter).toBeCloseTo(8, 9);
    expect(vertical).toBeCloseTo(2, 9);
    expect(horizontal).toBeCloseTo(2, 9);
  });

  it("splits a noisy T junction and retains collinear boundary vertices", () => {
    const noise = 1e-12;
    const faces = [
      [[-1, 1], [0, 1], [0, -1], [-1, -1]],
      [[noise, -1 + noise], [0.5, -1], [1, -1], [1, 0], [noise, 0]],
      [[-noise, noise], [1 - noise, 0], [1, 1], [-noise, 1 - noise]],
    ].map((face, z) => face.map(([x, y]) => new Vector3(x, y, z)));
    const { vertices_coords, edges_vertices, edges_assignment } = heartPattern(faces);
    const edgesByAssignment = (assignment: "B" | "U") => edges_vertices.flatMap(([u, v], i) =>
      edges_assignment[i] === assignment ? [[vertices_coords[u], vertices_coords[v]]] : []);

    expect(vertices_coords).toHaveLength(9);
    const junction = vertices_coords.find(([x, y]) => Math.hypot(x, y) < tolerance);
    expect(junction).toBeDefined();
    const creases = edgesByAssignment("U");
    expect(creases).toHaveLength(3);
    for (const endpoint of [[0, -1], [0, 1], [1, 0]]) {
      expect(creases).toContainEqual(expect.arrayContaining([endpoint, junction]));
    }
    const boundary = edgesByAssignment("B");
    expect(boundary).toContainEqual(expect.arrayContaining([[0, -1], [0.5, -1]]));
    expect(boundary).toContainEqual(expect.arrayContaining([[0.5, -1], [1, -1]]));
  });
});
