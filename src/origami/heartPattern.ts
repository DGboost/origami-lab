import type { Vector3 } from "three";

const epsilon = 1e-10;
const snapBoundary = (n: number) => Math.abs(1 - Math.abs(n)) <= epsilon ? Math.sign(n) : n;

export function heartPattern(faces: readonly Vector3[][]) {
  const vertices_coords: [number, number][] = [];
  const indices = faces.map(face => face.map(point => {
    const x = snapBoundary(point.x);
    const y = snapBoundary(point.y);
    const index = vertices_coords.findIndex(([vx, vy]) =>
      Math.abs(x - vx) <= epsilon && Math.abs(y - vy) <= epsilon);
    return index === -1 ? vertices_coords.push([x, y]) - 1 : index;
  }));

  const edges_vertices: [number, number][] = [];
  const edges_assignment: ("B" | "U")[] = [];
  const edgeIndices = new Map<string, number>();
  const between: number[] = [];
  const faces_vertices = indices.map(face => {
    const splitFace: number[] = [];
    let twiceArea = 0;
    face.forEach((u, i) => {
      const v = face[(i + 1) % face.length];
      if (u === v) return;
      const [x1, y1] = vertices_coords[u];
      const [x2, y2] = vertices_coords[v];
      twiceArea += x1 * y2 - x2 * y1;
      splitFace.push(u);

      // Insert vertices of neighboring faces along this edge before counting shared segments.
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lengthSquared = dx * dx + dy * dy;
      const lineTolerance = epsilon * Math.sqrt(lengthSquared);
      vertices_coords.forEach(([x, y], index) => {
        const px = x - x1;
        const py = y - y1;
        const along = px * dx + py * dy;
        if (along > 0 && along < lengthSquared && Math.abs(px * dy - py * dx) <= lineTolerance) {
          between.push(index);
        }
      });
      if (between.length) {
        between.sort((a, b) => {
          const [ax, ay] = vertices_coords[a];
          const [bx, by] = vertices_coords[b];
          return (ax - bx) * dx + (ay - by) * dy;
        });
        splitFace.push(...between);
        between.length = 0;
      }
    });
    if (twiceArea < 0) splitFace.reverse();

    splitFace.forEach((u, i) => {
      const v = splitFace[(i + 1) % splitFace.length];
      const key = u < v ? `${u}:${v}` : `${v}:${u}`;
      const index = edgeIndices.get(key);
      if (index === undefined) {
        edgeIndices.set(key, edges_vertices.length);
        edges_vertices.push([u, v]);
        edges_assignment.push("B");
      } else {
        edges_assignment[index] = "U";
      }
    });
    return splitFace;
  });

  return { file_spec: 1.2, frame_classes: ["creasePattern"], vertices_coords, edges_vertices, edges_assignment, faces_vertices };
}
