import { describe, expect, it } from "vitest";
import { Quaternion, Vector3 } from "three";
import { elephantAt, elephantPatternData, elephantSourceAt, elephantSteps } from "./elephant";
import type { ElephantSourcePanel } from "./elephant";
import type { Edge, PaperPose } from "./lessons";

const epsilon = 1e-6;
const tolerance = 1e-9;
const S2 = Math.SQRT2;
const a = 2 - S2;
const b = S2 - 1;
const c = -1 / 8;
const e = b * (1 + c);
const h = 1 + 2 * c;
const T = new Vector3(0, 1, 0);
const B = new Vector3(0, -1, 0);
const L = new Vector3(-1, 0, 0);
const R = new Vector3(1, 0, 0);
const O = new Vector3(0, 0, 0);
const P0 = new Vector3(0, -b, 0);
const B0 = new Vector3(-c, 0, 0);
const B1 = new Vector3(-c, -e, 0);
const Q = new Vector3(0.08, -b - ((a - b) / b) * 0.08, 0);
const T1 = new Vector3(0.02, 0, 0);
const T2 = new Vector3(0.06, 0, 0);
const up = new Vector3(0, 0, 1);

function intersectLines(firstStart: Vector3, firstEnd: Vector3, secondStart: Vector3, secondEnd: Vector3) {
  const first = firstEnd.clone().sub(firstStart);
  const second = secondEnd.clone().sub(secondStart);
  const denominator = first.x * second.y - first.y * second.x;
  const t = ((secondStart.x - firstStart.x) * second.y - (secondStart.y - firstStart.y) * second.x) / denominator;
  return firstStart.clone().add(first.multiplyScalar(t));
}

const U1 = intersectLines(Q, T1, P0, B1);
const U2 = intersectLines(Q, T2, P0, B1);

const vertices = (pose: PaperPose) => pose.panels.flatMap(panel => panel.vertices);
const extent = (values: number[]) => [Math.min(...values), Math.max(...values)] as const;
const centroid = (points: Vector3[]) =>
  points.reduce((sum, point) => sum.add(point), new Vector3()).multiplyScalar(1 / points.length);

function bounds(pose: PaperPose) {
  const points = vertices(pose);
  const [left, right] = extent(points.map(point => point.x));
  const [bottom, top] = extent(points.map(point => point.y));
  const depth = Math.max(...points.map(point => Math.abs(point.z)));
  return { left, right, bottom, top, width: right - left, height: top - bottom, depth };
}

// Scan across the projected paper without depending on how it is split into panels.
function spansAt(pose: PaperPose, y: number) {
  return pose.panels.flatMap(({ vertices: corners }) => {
    const crossings = corners.flatMap((a, i) => {
      const b = corners[(i + 1) % corners.length];
      return (a.y > y) !== (b.y > y) ? [a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y)] : [];
    }).sort((a, b) => a - b);
    const spans: [number, number][] = [];
    for (let i = 0; i + 1 < crossings.length; i += 2) {
      if (crossings[i + 1] - crossings[i] > epsilon) spans.push([crossings[i], crossings[i + 1]]);
    }
    return spans;
  });
}

// Union of all panel spans on a horizontal line; gaps up to epsilon are closed.
function mergedSpans(pose: PaperPose, y: number) {
  const spans = spansAt(pose, y).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: [number, number][] = [];
  for (const [start, end] of spans) {
    const last = merged.at(-1);
    if (last && start <= last[1] + epsilon) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

// Gaps between merged spans are allowed only when connected to the exterior. The finished
// trunk legitimately leaves an open notch against the body; a tear would enclose empty space.
function enclosedGaps(pose: PaperPose, label: string) {
  const { bottom, top, height, left, right } = bounds(pose);
  if (height < epsilon) return [];
  const rows = 60;
  const infinity = Math.max(Math.abs(left), Math.abs(right)) + 1;
  type Gap = { y: number; start: number; end: number; open: boolean };
  const nodes: Gap[] = [];
  const rowIds: number[][] = [];
  for (let row = 0; row < rows; row++) {
    const y = bottom + height * (row + 0.5) / rows;
    const spans = mergedSpans(pose, y);
    const ids: number[] = [];
    const add = (start: number, end: number, open: boolean) => {
      ids.push(nodes.length);
      nodes.push({ y, start, end, open });
    };
    if (!spans.length) add(-infinity, infinity, true);
    else {
      add(-infinity, spans[0][0], true);
      for (let i = 0; i + 1 < spans.length; i++) add(spans[i][1], spans[i + 1][0], false);
      add(spans.at(-1)![1], infinity, true);
    }
    rowIds.push(ids);
  }
  const adjacent: number[][] = nodes.map(() => []);
  for (let row = 0; row + 1 < rows; row++) {
    for (const a of rowIds[row]) {
      for (const b of rowIds[row + 1]) {
        const first = nodes[a], second = nodes[b];
        if (Math.min(first.end, second.end) - Math.max(first.start, second.start) > -epsilon) {
          adjacent[a].push(b);
          adjacent[b].push(a);
        }
      }
    }
  }
  const open = nodes.map(node => node.open);
  const queue: number[] = [];
  nodes.forEach((node, index) => { if (node.open) queue.push(index); });
  for (let head = 0; head < queue.length; head++) {
    for (const next of adjacent[queue[head]]) {
      if (!open[next]) {
        open[next] = true;
        queue.push(next);
      }
    }
  }
  return nodes.flatMap((node, index) => !open[index] && node.end - node.start > epsilon
    ? [`${label}: y=${node.y.toFixed(3)} gap ${node.start.toFixed(3)}..${node.end.toFixed(3)}`] : []);
}

function area3d(pose: PaperPose) {
  return pose.panels.reduce((total, panel) => {
    const sum = new Vector3();
    panel.vertices.forEach((a, i) => {
      const b = panel.vertices[(i + 1) % panel.vertices.length];
      sum.add(a.clone().cross(b));
    });
    return total + sum.length() / 2;
  }, 0);
}

function pointInPolygon(points: Vector3[], point: Vector3) {
  let sign = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const cross = (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
    if (Math.abs(cross) < tolerance) continue;
    if (sign === 0) sign = Math.sign(cross);
    else if (Math.sign(cross) !== sign) return false;
  }
  return true;
}

function contains(panel: PaperPose["panels"][number], point: Vector3) {
  return pointInPolygon(panel.vertices, point);
}

// Mirrors PaperView's front view: camera basis is identity, so `behind` follows layerNormal.z.
function lastPaintedAt(pose: PaperPose, point: Vector3) {
  const perspective = 1 / 4.5;
  const behind = (pose.layerNormal ? pose.layerNormal.z : 1) < 0;
  const facing = (normal: Vector3, p: Vector3) =>
    normal.z >= perspective * normal.dot(p);
  const stacks = pose.movingStacks?.map(stack => ({
    ...stack,
    reverse: stack.end - stack.start > 1 &&
      facing(stack.topNormal, pose.panels[stack.end - 1].vertices[0]) !== behind,
  }));
  let top: PaperPose["panels"][number] | undefined;
  pose.panels.forEach((_, order) => {
    const layer = behind ? pose.panels.length - 1 - order : order;
    const stack = stacks?.find(({ start, end }) => start <= layer && layer < end);
    const index = stack?.reverse ? stack.start + stack.end - 1 - layer : layer;
    if (contains(pose.panels[index], point)) top = pose.panels[index];
  });
  return top;
}

function hasVertex(panel: PaperPose["panels"][number], point: Vector3) {
  return panel.vertices.some(vertex => vertex.distanceTo(point) < epsilon);
}

function pairwiseDistances(points: Vector3[]) {
  const distances: number[] = [];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) distances.push(points[i].distanceTo(points[j]));
  }
  return distances.sort((first, second) => first - second);
}

function expectRigid(before: Vector3[], after: Vector3[]) {
  const expected = pairwiseDistances(before), actual = pairwiseDistances(after);
  expect(actual).toHaveLength(expected.length);
  expected.forEach((distance, index) => expect(actual[index]).toBeCloseTo(distance, 8));
}

// Invert the source→physical affine map from one panel's corner correspondences.
function sourcePointFor(panel: ElephantSourcePanel, physical: Vector3) {
  for (let i = 0; i < panel.vertices.length; i++) {
    for (let j = i + 1; j < panel.vertices.length; j++) {
      for (let k = j + 1; k < panel.vertices.length; k++) {
        const p0 = panel.vertices[i], p1 = panel.vertices[j], p2 = panel.vertices[k];
        const s0 = panel.source[i], s1 = panel.source[j], s2 = panel.source[k];
        const first = p1.clone().sub(p0), second = p2.clone().sub(p0);
        const det = first.x * second.y - first.y * second.x;
        if (Math.abs(det) < 1e-9) continue;
        const sourceFirst = s1.clone().sub(s0), sourceSecond = s2.clone().sub(s0);
        if (Math.abs(sourceFirst.x * sourceSecond.y - sourceFirst.y * sourceSecond.x) < 1e-9) continue;
        const offset = physical.clone().sub(p0);
        const alpha = (offset.x * second.y - offset.y * second.x) / det;
        const beta = (first.x * offset.y - first.y * offset.x) / det;
        return s0.clone().add(sourceFirst.multiplyScalar(alpha)).add(sourceSecond.multiplyScalar(beta));
      }
    }
  }
  throw new Error("panel has no non-collinear source triangle");
}

function expectSourceConnected(position: number) {
  const panels = elephantSourceAt(position);
  const sourceTolerance = 1e-7;
  const physicalTolerance = epsilon;
  const vertexGroups: { source: Vector3; physical: Vector3 }[] = [];
  const vertexIds = panels.map(panel => panel.vertices.map((physical, i) => {
    const source = panel.source[i];
    const existing = vertexGroups.findIndex(group => group.source.distanceTo(source) < sourceTolerance);
    if (existing >= 0) {
      expect(physical.distanceTo(vertexGroups[existing].physical)).toBeLessThan(physicalTolerance);
      return existing;
    }
    vertexGroups.push({ source, physical: physical.clone() });
    return vertexGroups.length - 1;
  }));
  const edgeGroups = new Map<string, { first: Vector3; second: Vector3 }>();
  panels.forEach((panel, panelIndex) => {
    panel.vertices.forEach((physical, i) => {
      const j = (i + 1) % panel.vertices.length;
      const idA = vertexIds[panelIndex][i], idB = vertexIds[panelIndex][j];
      if (idA === idB) return;
      const low = Math.min(idA, idB), high = Math.max(idA, idB);
      const lowPoint = idA === low ? physical : panel.vertices[j];
      const highPoint = idA === low ? panel.vertices[j] : physical;
      const key = `${low}:${high}`;
      const group = edgeGroups.get(key);
      if (!group) edgeGroups.set(key, { first: lowPoint.clone(), second: highPoint.clone() });
      else {
        expect(lowPoint.distanceTo(group.first)).toBeLessThan(physicalTolerance);
        expect(highPoint.distanceTo(group.second)).toBeLessThan(physicalTolerance);
      }
    });
  });
}

function expectSameOutline(before: PaperPose, after: PaperPose) {
  const a = bounds(before), b = bounds(after);
  expect(b.left).toBeCloseTo(a.left, 3);
  expect(b.right).toBeCloseTo(a.right, 3);
  expect(b.bottom).toBeCloseTo(a.bottom, 3);
  expect(b.top).toBeCloseTo(a.top, 3);
  for (let i = 1; i < 20; i++) {
    const y = a.bottom + a.height * i / 20;
    const spansA = spansAt(before, y), spansB = spansAt(after, y);
    if (!spansA.length || !spansB.length) continue;
    const [left, right] = extent(spansA.flat());
    const [nextLeft, nextRight] = extent(spansB.flat());
    expect(nextLeft).toBeCloseTo(left, 3);
    expect(nextRight).toBeCloseTo(right, 3);
  }
}

function expectStacksValid(pose: PaperPose) {
  if (!pose.movingStacks) return;
  expect(pose.movingStacks.length).toBeGreaterThan(0);
  let previousEnd = 0;
  for (const stack of pose.movingStacks) {
    expect(stack.start).toBeGreaterThanOrEqual(previousEnd);
    expect(stack.end).toBeGreaterThan(stack.start);
    expect(stack.end).toBeLessThanOrEqual(pose.panels.length);
    expect(stack.end - stack.start).toBeGreaterThan(1);
    expect(stack.topNormal.length()).toBeCloseTo(1, 9);
    previousEnd = stack.end;
  }
}

function expectSharedHinge(hinge: Edge, positions: number[], landed: number) {
  const [first, second] = hinge;
  for (const position of positions) {
    const pose = elephantAt(position);
    expect(pose.movingStacks).toBeDefined();
    const moving = new Set(pose.movingStacks!.flatMap(({ start, end }) =>
      Array.from({ length: end - start }, (_, i) => start + i)));
    expect(moving.size).toBeGreaterThan(1);
    for (const index of moving) {
      const panel = pose.panels[index];
      expect(hasVertex(panel, first)).toBe(true);
      expect(hasVertex(panel, second)).toBe(true);
    }
    expect(pose.panels.some((panel, index) =>
      !moving.has(index) && hasVertex(panel, first) && hasVertex(panel, second))).toBe(true);
  }
  const rest = elephantAt(landed);
  for (const point of [first, second]) {
    expect(rest.panels.filter(panel => hasVertex(panel, point)).length).toBeGreaterThanOrEqual(2);
  }
}

const samples = [0.25, 0.5, 0.75];

describe("elephant lesson", () => {
  it("starts as one white diamond with the vertical diagonal guide", () => {
    expect(elephantSteps).toHaveLength(11);
    const start = elephantAt(0);
    expect(start.panels).toHaveLength(1);
    const corners = start.panels[0].vertices;
    expect(corners).toHaveLength(4);
    for (const corner of [T, L, B, R]) {
      expect(corners.some(point => point.distanceTo(corner) < epsilon)).toBe(true);
    }
    expect(corners.every(point => Math.abs(point.z) < tolerance)).toBe(true);
    expect(start.panels[0].normal.z).toBeCloseTo(1, 9);
    expect(start.hinges).toHaveLength(1);
    expect(start.hinges[0][0].distanceTo(T)).toBeLessThan(epsilon);
    expect(start.hinges[0][1].distanceTo(B)).toBeLessThan(epsilon);
    expect(start.crease).toBeNull();
    expect(start.layerNormal).toBeUndefined();
    expect(start.movingStacks).toBeUndefined();
  });

  it("keeps both practice creases and the kite turnover intact in the first two steps", () => {
    for (const step of [1, 2]) {
      const folding = elephantAt(step - 0.75);
      const landing = elephantAt(step - 0.25);
      expect(bounds(folding).depth).toBeGreaterThan(0.2);
      expect(bounds(landing).depth).toBeGreaterThan(0.2);
      expect(bounds(elephantAt(step)).depth).toBeLessThan(epsilon);
    }
    const rest1 = elephantAt(1);
    expect(rest1.panels).toHaveLength(1);
    expect(rest1.panels[0].normal.z).toBeCloseTo(1, 9);
    const landed = elephantAt(2);
    expect(landed.panels).toHaveLength(3);
    expect(landed.panels.at(-1)!.normal.z).toBeCloseTo(-1, 9);
    expect(elephantAt(1.5).layerNormal).toBeUndefined();
    expect(elephantAt(1.75).layerNormal).toBeDefined();
    expect(elephantAt(2).layerNormal).toBeUndefined();
  });

  it("keeps every sampled step pose unit-normal, flat-ordered and area-preserving", () => {
    for (let step = 1; step <= 11; step++) {
      for (const t of samples) {
        const pose = elephantAt(step - 1 + t);
        expect(pose.panels.length).toBeGreaterThan(0);
        for (const panel of pose.panels) {
          expect(panel.normal.length()).toBeCloseTo(1, 9);
          expect(panel.vertices.length).toBeGreaterThanOrEqual(3);
        }
        expect(area3d(pose)).toBeCloseTo(2, 6);
        expect(pose.hinges).toEqual([]);
        expect(pose.crease).toBeNull();
        expectStacksValid(pose);
        const turnover = step === 5 || (step === 2 && t > 0.7);
        if (turnover) {
          expect(pose.layerNormal).toBeDefined();
          expect(pose.layerNormal!.length()).toBeCloseTo(1, 9);
        } else {
          expect(pose.layerNormal).toBeUndefined();
        }
        if (step === 7) {
          if (t <= 0.65) expect(pose.movingStacks).toBeDefined();
          else expect(pose.movingStacks).toBeUndefined();
        } else if ([3, 4, 8, 9, 10, 11].includes(step)) {
          expect(pose.movingStacks).toBeDefined();
        } else {
          expect(pose.movingStacks).toBeUndefined();
        }
      }
    }
  });

  it("shows hinges only on the integer rests waiting for the next action", () => {
    const counts = [1, 2, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0];
    counts.forEach((count, rest) => {
      const pose = elephantAt(rest);
      expect(pose.hinges).toHaveLength(count);
      expect(pose.hinges.every(([a, b]) => a.distanceTo(b) > epsilon)).toBe(true);
      expect(pose.crease).toBeNull();
      expect(pose.layerNormal).toBeUndefined();
      expect(pose.movingStacks).toBeUndefined();
      expect(pose.panels.every(panel => panel.vertices.every(point => Math.abs(point.z) < epsilon))).toBe(true);
    });
    for (let step = 1; step <= 11; step++) {
      for (const t of samples) expect(elephantAt(step - 1 + t).hinges).toEqual([]);
    }
  });

  it("keeps the silhouette continuous across every integer boundary", () => {
    for (let rest = 1; rest < 11; rest++) {
      expectSameOutline(elephantAt(rest - 1e-6), elephantAt(rest + 1e-6));
    }
  });

  it("mirrors the symmetric rests and leaves no enclosed gaps in any projected pose", () => {
    for (const rest of [0, 2, 3, 4, 5, 6]) {
      const pose = elephantAt(rest);
      const { left, right, bottom, height } = bounds(pose);
      expect(Math.abs(left + right)).toBeLessThan(epsilon);
      for (let i = 1; i < 20; i++) {
        const spans = mergedSpans(pose, bottom + height * i / 20);
        if (!spans.length) continue;
        const [spanLeft, spanRight] = extent(spans.flat());
        expect(Math.abs(spanLeft + spanRight)).toBeLessThan(epsilon);
        const mirrored = spans.map(([start, end]) => [-end, -start] as [number, number]).reverse();
        expect(mirrored).toHaveLength(spans.length);
        spans.forEach(([start, end], index) => {
          expect(Math.abs(start - mirrored[index][0])).toBeLessThan(epsilon);
          expect(Math.abs(end - mirrored[index][1])).toBeLessThan(epsilon);
        });
      }
    }

    const diamond = elephantAt(0);
    expect(diamond.panels).toHaveLength(1);
    expect(bounds(diamond).depth).toBeLessThan(epsilon);
    const slices = 200;
    const { bottom, height } = bounds(diamond);
    let area = 0;
    for (let i = 0; i < slices; i++) {
      const spans = mergedSpans(diamond, bottom + height * (i + 0.5) / slices);
      expect(spans).toHaveLength(1);
      area += (spans[0][1] - spans[0][0]) * height / slices;
    }
    expect(area).toBeCloseTo(2, 6);

    for (let rest = 0; rest <= 11; rest++) {
      expect(enclosedGaps(elephantAt(rest), `rest ${rest}`)).toEqual([]);
    }
    for (let step = 1; step <= 11; step++) {
      expect(enclosedGaps(elephantAt(step - 0.5), `step ${step} mid`)).toEqual([]);
    }
  });

  it("keeps every panel rigid throughout each step", () => {
    for (let step = 1; step <= 11; step++) {
      const reference = elephantAt(step - 1 + samples[0]);
      const lengths = reference.panels.map(({ vertices: corners }) =>
        corners.map((point, i) => point.distanceTo(corners[(i + 1) % corners.length])));
      for (const t of [0.5, 0.75, 1 - 1e-6]) {
        const pose = elephantAt(step - 1 + t);
        expect(pose.panels).toHaveLength(reference.panels.length);
        pose.panels.forEach(({ vertices: corners }, index) => {
          expect(corners).toHaveLength(lengths[index].length);
          corners.forEach((point, i) => {
            expect(point.distanceTo(corners[(i + 1) % corners.length])).toBeCloseTo(lengths[index][i], 8);
          });
        });
      }
    }
  });

  it("reports the turnover layer normal during both flips and drops it at rest", () => {
    const half = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
    const expected = up.clone().applyQuaternion(half);
    for (const position of [1.85, 4.5]) {
      const normal = elephantAt(position).layerNormal;
      expect(normal).toBeDefined();
      expect(normal!.distanceTo(expected)).toBeLessThan(epsilon);
      expect(normal!.length()).toBeCloseTo(1, 9);
    }
    const quarter = elephantAt(4.25).layerNormal!;
    const threeQuarter = elephantAt(4.75).layerNormal!;
    expect(quarter.x).toBeCloseTo(Math.SQRT1_2, 6);
    expect(quarter.z).toBeCloseTo(Math.SQRT1_2, 6);
    expect(threeQuarter.x).toBeCloseTo(Math.SQRT1_2, 6);
    expect(threeQuarter.z).toBeCloseTo(-Math.SQRT1_2, 6);
    expect(quarter.distanceTo(threeQuarter)).toBeGreaterThan(0.5);
    for (const position of [4.25, 4.5, 4.75]) expect(elephantAt(position).layerNormal).toBeDefined();
    for (const rest of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
      expect(elephantAt(rest).layerNormal).toBeUndefined();
    }
  });

  it("splits the wedge panels into fixed, pleat and rotated regions for the swivel fold", () => {
    const rest7 = elephantSourceAt(7);
    const wedgeIndices = [2, 3, 10, 11];
    for (const index of wedgeIndices) {
      expect(rest7[index].vertices).toHaveLength(4);
      for (const corner of [O, B0, B1, P0]) {
        expect(rest7[index].vertices.some(point => point.distanceTo(corner) < epsilon)).toBe(true);
      }
    }
    const guide = elephantAt(7).hinges[0];
    expect(guide[0].distanceTo(T1)).toBeLessThan(epsilon);
    expect(guide[1].distanceTo(U1)).toBeLessThan(epsilon);
    expect(T1.x).toBeGreaterThan(0);
    expect(T1.x).toBeLessThan(T2.x);
    expect(T2.x).toBeLessThan(B0.x);
    expect(U1.x).toBeGreaterThan(0);
    expect(U1.x).toBeLessThan(U2.x);
    expect(U2.x).toBeLessThan(B0.x);
    expect(T1.y).toBeGreaterThan(U1.y);
    expect(U1.x).toBeGreaterThan(T1.x);

    expect(elephantAt(7).panels).toHaveLength(14);
    expect(elephantAt(8).panels).toHaveLength(22);
    expect(elephantAt(9).panels).toHaveLength(26);
    expect(elephantAt(10).panels).toHaveLength(30);
    expect(elephantAt(11).panels).toHaveLength(34);

    const mid = elephantAt(7.5);
    expect(mid.movingStacks).toHaveLength(2);
    const [pleatStack, packetStack] = mid.movingStacks!;
    expect(pleatStack.start).toBe(4);
    expect(pleatStack.end).toBe(8);
    expect(packetStack.start).toBe(14);
    expect(packetStack.end).toBe(22);
    expect(pleatStack.topNormal.length()).toBeCloseTo(1, 9);
    expect(packetStack.topNormal.length()).toBeCloseTo(1, 9);

    const theta = 2 * (Math.atan2(T1.y - Q.y, T1.x - Q.x) - Math.atan2(T2.y - Q.y, T2.x - Q.x));
    expect(theta).toBeGreaterThan(0);
    const swivel = (point: Vector3) => point.clone().sub(Q).applyAxisAngle(new Vector3(0, 0, 1), theta).add(Q);
    const expectedHead = [swivel(new Vector3(-0.75, 0, 0)), swivel(B0), swivel(B1)];
    expect(expectedHead[1].x).toBeLessThan(B0.x);
    expect(Math.abs(expectedHead[1].y)).toBeLessThan(0.01);

    const rest7Pose = elephantAt(7), rest8Pose = elephantAt(8);
    expect(bounds(rest8Pose).depth).toBeLessThan(epsilon);
    for (let index = 0; index < 4; index++) {
      const fixed = rest8Pose.panels[index].vertices;
      expect(fixed).toHaveLength(4);
      for (const corner of [O, T1, U1, P0]) {
        expect(fixed.some(point => point.distanceTo(corner) < epsilon)).toBe(true);
      }
    }
    for (let index = 14; index < 18; index++) {
      const rotated = rest8Pose.panels[index].vertices;
      expect(rotated).toHaveLength(4);
      expect(rotated.some(point => point.distanceTo(expectedHead[1]) < epsilon)).toBe(true);
      expect(rotated.some(point => point.distanceTo(expectedHead[2]) < epsilon)).toBe(true);
    }
    const headOrder = [0, 1, 12, 13];
    const headStart = rest8Pose.panels.length - 4;
    const midPanels = elephantSourceAt(7.5);
    headOrder.forEach((sourceIndex, offset) => {
      const before = rest7Pose.panels[sourceIndex].vertices;
      const landed = rest8Pose.panels[headStart + offset].vertices;
      expectRigid(before, landed);
      expectRigid(before, midPanels[headStart + offset].vertices);
      for (const point of landed) {
        expect(Math.abs(point.z)).toBeLessThan(epsilon);
        expect(expectedHead.some(target => point.distanceTo(target) < 1e-8)).toBe(true);
      }
    });
  });

  it("keeps the head on the left through the swivel interpolation samples", () => {
    const rest7 = elephantSourceAt(7);
    const headCorners = [new Vector3(-h, 0, 0), B0, B1];
    const headSources = rest7.flatMap(panel =>
      panel.vertices.length === 3 &&
      headCorners.every(corner => panel.vertices.some(point => point.distanceTo(corner) < epsilon))
        ? [panel.source] : []);
    expect(headSources).toHaveLength(4);

    for (const position of [7.25, 7.5, 7.75]) {
      const headPanels = elephantSourceAt(position).filter(panel =>
        headSources.some(triangle => pointInPolygon(triangle, centroid(panel.source))));
      expect(headPanels).toHaveLength(4);
      const points = headPanels.flatMap(panel => panel.vertices);
      expect(Math.min(...points.map(point => point.x))).toBeLessThan(-0.5);
      expect(Math.max(...points.map(point => point.x))).toBeLessThan(0.2);
      expect(centroid(points).x).toBeLessThan(-0.1);
      expect(Math.max(...points.map(point => Math.abs(point.z)))).toBeLessThan(0.15);
    }

    const theta = 2 * (Math.atan2(T1.y - Q.y, T1.x - Q.x) - Math.atan2(T2.y - Q.y, T2.x - Q.x));
    const expectedHead = headCorners.map(point =>
      point.clone().sub(Q).applyAxisAngle(new Vector3(0, 0, 1), theta).add(Q));
    const rest8Head = elephantAt(8).panels.slice(-4).flatMap(panel => panel.vertices);
    for (const corner of expectedHead) {
      expect(rest8Head.some(point => point.distanceTo(corner) < epsilon)).toBe(true);
    }
  });

  it("keeps every shared source edge and vertex coincident at rests and mid-folds", () => {
    const positions = new Set<number>();
    for (let rest = 0; rest <= 11; rest++) positions.add(rest);
    for (let step = 0; step < 11; step++) {
      for (const t of samples) positions.add(step + t);
    }
    for (const position of [7.25, 7.5, 7.75, 8]) positions.add(position);
    for (const position of [...positions].sort((first, second) => first - second)) {
      expectSourceConnected(position);
    }
  });

  it("keeps the three inside reverse-fold hinges shared while the trunk folds behind", () => {
    const hinge9 = elephantAt(8).hinges[0];
    const hinge10 = elephantAt(9).hinges[0];
    const hinge11 = elephantAt(10).hinges[0];
    expectSharedHinge(hinge9, [8.25, 8.5, 8.75], 9);
    expectSharedHinge(hinge10, [9.25, 9.5, 9.75], 10);
    expectSharedHinge(hinge11, [10.25, 10.5, 10.75], 11);
    expect(bounds(elephantAt(9.5)).depth).toBeGreaterThan(0.1);
    expect(bounds(elephantAt(10.5)).depth).toBeGreaterThan(0.05);
    expect(bounds(elephantAt(11)).depth).toBeLessThan(epsilon);
  });

  it("keeps the visible top of moving stacks on the colored side", () => {
    const stacks: [number, number][] = [
      [3, 0.25], [3, 0.5], [3, 0.75], [4, 0.25], [4, 0.5], [4, 0.75],
      [7, 0.25], [7, 0.5], [8, 0.25], [8, 0.5], [8, 0.75],
      [9, 0.25], [9, 0.5], [9, 0.75], [10, 0.25], [10, 0.5], [10, 0.75],
      [11, 0.25], [11, 0.5], [11, 0.75],
    ];
    for (const [step, t] of stacks) {
      const pose = elephantAt(step - 1 + t);
      for (const stack of pose.movingStacks!) {
        const last = pose.panels[stack.end - 1];
        const top = lastPaintedAt(pose, centroid(last.vertices));
        expect(top).toBeDefined();
        expect(top!.normal.z).toBeLessThanOrEqual(epsilon);
        if (Math.abs(t - 0.5) > tolerance) expect(top!.normal.z).toBeLessThan(0);
      }
    }
    for (const rest of [3, 4, 6, 7, 8, 9, 10, 11]) {
      const pose = elephantAt(rest);
      for (const panel of pose.panels) {
        const top = lastPaintedAt(pose, centroid(panel.vertices));
        expect(top).toBeDefined();
        expect(top!.normal.z).toBeLessThan(-0.99);
      }
    }
  });

  it("finishes as a flat, colored elephant with the body right and a flattened trunk left", () => {
    const final = elephantAt(11);
    const points = vertices(final);
    const box = bounds(final);
    expect(box.depth).toBeLessThan(epsilon);
    expect(final.hinges).toEqual([]);
    expect(final.panels.at(-1)!.normal.z).toBeLessThan(-1 + epsilon);

    const rightmost = points.reduce((a, b) => a.x > b.x ? a : b);
    expect(rightmost.x).toBeCloseTo(Math.SQRT1_2, 3);
    expect(rightmost.y).toBeCloseTo(0, 3);
    expect(points.some(point => point.x > 0.6 && Math.abs(point.y) < 0.05)).toBe(true);

    const leftmost = points.reduce((a, b) => a.x < b.x ? a : b);
    expect(leftmost.x).toBeLessThan(-0.45);
    expect(leftmost.y).toBeLessThan(-0.2);
    expect(leftmost.y).toBeGreaterThan(-0.5);
    expect(points.some(point => point.x < -0.35 && point.y > -0.3 && point.y < -0.1)).toBe(true);

    const leftmostOf = (pose: PaperPose) =>
      vertices(pose).reduce((a, b) => a.x < b.x ? a : b);
    const rest9 = leftmostOf(elephantAt(9));
    const rest10 = leftmostOf(elephantAt(10));
    expect(rest10.x).toBeLessThan(rest9.x - 0.1);
    expect(leftmost.x).toBeGreaterThan(rest10.x + 0.03);
    const tip = points.filter(point => point.x < -0.5);
    const [tipBottom, tipTop] = extent(tip.map(point => point.y));
    expect(tipTop - tipBottom).toBeGreaterThan(0.05);
  });

  it("returns identical geometry regardless of call order and does not share mutable vectors", () => {
    const snapshot = (position: number) => {
      const pose = elephantAt(position);
      return {
        panels: pose.panels.map(({ vertices: corners, normal }) => ({
          vertices: corners.map(point => point.toArray()),
          normal: normal.toArray(),
        })),
        hinges: pose.hinges.map(([a, b]) => [a.toArray(), b.toArray()]),
        crease: pose.crease,
        layerNormal: pose.layerNormal?.toArray(),
        movingStacks: pose.movingStacks?.map(({ start, end, topNormal }) => ({
          start, end, topNormal: topNormal.toArray(),
        })),
      };
    };
    const positions = [11, 4.5, 0, 7.25, 2, 9.5, 1.85, 8, 3.4, 6, 10.75, 1];
    const forward = new Map(positions.map(position => [position, snapshot(position)]));

    for (const position of [...positions].reverse()) {
      expect(snapshot(position)).toEqual(forward.get(position));
    }

    for (const position of [9, 7.5]) {
      const before = snapshot(position);
      const pose = elephantAt(position);
      pose.panels[0].vertices[0].set(99, 99, 99);
      pose.panels[0].normal.set(0, 0, 0);
      if (pose.hinges.length) pose.hinges[0][0].set(99, 99, 99);
      if (pose.layerNormal) pose.layerNormal.set(99, 99, 99);
      if (pose.movingStacks) pose.movingStacks[0].topNormal.set(99, 99, 99);
      expect(snapshot(position)).toEqual(before);
    }
  });
});

describe("elephant crease pattern", () => {
  it("covers the diamond with positive faces and a clean shared-edge adjacency map", () => {
    const { file_spec, frame_classes, vertices_coords, edges_vertices, edges_assignment, faces_vertices } =
      elephantPatternData;
    expect(file_spec).toBe(1.2);
    expect(frame_classes).toContain("creasePattern");
    expect(edges_assignment).toHaveLength(edges_vertices.length);
    expect(faces_vertices).toHaveLength(34);

    const edgeKey = (u: number, v: number) => `${Math.min(u, v)}:${Math.max(u, v)}`;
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
    expect(totalArea).toBeCloseTo(2, 9);

    const onDiamond = ([x, y]: [number, number]) => Math.abs(Math.abs(x) + Math.abs(y) - 1) < tolerance;
    let perimeter = 0;
    edges_vertices.forEach(([u, v], i) => {
      const first = vertices_coords[u], second = vertices_coords[v];
      const midpoint: [number, number] = [(first[0] + second[0]) / 2, (first[1] + second[1]) / 2];
      const boundary = onDiamond(first) && onDiamond(second) && onDiamond(midpoint);
      expect(edges_assignment[i]).toBe(boundary ? "B" : "U");
      const sides = adjacency.get(edgeKey(u, v));
      expect(sides).toHaveLength(boundary ? 1 : 2);
      adjacency.delete(edgeKey(u, v));
      if (boundary) perimeter += Math.hypot(second[0] - first[0], second[1] - first[1]);
      else {
        expect(sides).toEqual(expect.arrayContaining([[u, v], [v, u]]));
      }
      const [x1, y1] = first, [x2, y2] = second;
      const dx = x2 - x1, dy = y2 - y1;
      expect(vertices_coords.find(([x, y], index) => {
        if (index === u || index === v) return false;
        const t = Math.abs(dx) >= Math.abs(dy) ? (x - x1) / dx : (y - y1) / dy;
        return t > 0 && t < 1 && Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)) < tolerance;
      })).toBeUndefined();
    });
    expect(adjacency.size).toBe(0);
    expect(perimeter).toBeCloseTo(4 * S2, 9);
  });

  it("contains both swivel crease chords from each wedge panel as internal edges", () => {
    const { vertices_coords, edges_vertices, edges_assignment, faces_vertices } = elephantPatternData;
    expect(faces_vertices).toHaveLength(34);
    const rest7 = elephantSourceAt(7);
    const findVertex = (target: Vector3) => vertices_coords.findIndex(([x, y]) =>
      Math.hypot(target.x - x, target.y - y) < epsilon);
    for (const index of [2, 3, 10, 11]) {
      const panel = rest7[index];
      expect(panel.vertices).toHaveLength(4);
      for (const [first, second] of [[T1, U1] as const, [T2, U2] as const]) {
        const sourceFirst = sourcePointFor(panel, first);
        const sourceSecond = sourcePointFor(panel, second);
        const firstIndex = findVertex(sourceFirst), secondIndex = findVertex(sourceSecond);
        expect(firstIndex).toBeGreaterThanOrEqual(0);
        expect(secondIndex).toBeGreaterThanOrEqual(0);
        expect(edges_vertices.some(([u, v], edgeIndex) => edges_assignment[edgeIndex] === "U" &&
          ((u === firstIndex && v === secondIndex) || (u === secondIndex && v === firstIndex)))).toBe(true);
      }
    }
  });
});
