import { describe, expect, it } from "vitest";
import { Quaternion, Vector3 } from "three";
import { batAt, batPatternData, batSourceAt, batSteps } from "./bat";
import type { BatSourcePanel } from "./bat";
import type { PaperPose } from "./lessons";

const epsilon = 1e-6;
const tolerance = 1e-9;
const theta = Math.PI / 18;
const cos10 = Math.cos(theta);
const sin10 = Math.sin(theta);
const rr = 1 / (cos10 + sin10);
const hVal = 0.855;
const h2Val = 0.92;
const T = new Vector3(0, 1, 0);
const L = new Vector3(-1, 0, 0);
const B = new Vector3(0, -1, 0);
const R = new Vector3(1, 0, 0);
const diagA = new Vector3(-cos10 * rr, -sin10 * rr, 0);
const diagB = new Vector3(cos10 * rr, sin10 * rr, 0);
const F = new Vector3(0, rr / 2, 0);
const Kpoint = new Vector3(-0.25878624628779673, rr, 0);
const K2point = new Vector3(0.25878624628779673, rr, 0);
const up = new Vector3(0, 0, 1);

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

function expectMirrorSymmetric(pose: PaperPose) {
  const box = bounds(pose);
  expect(Math.abs(box.left + box.right)).toBeLessThan(epsilon);
  for (let i = 1; i < 20; i++) {
    const spans = mergedSpans(pose, box.bottom + box.height * i / 20);
    if (!spans.length) continue;
    const mirrored = spans.map(([start, end]) => [-end, -start] as [number, number]).reverse();
    expect(mirrored).toHaveLength(spans.length);
    spans.forEach(([start, end], index) => {
      expect(Math.abs(start - mirrored[index][0])).toBeLessThan(epsilon);
      expect(Math.abs(end - mirrored[index][1])).toBeLessThan(epsilon);
    });
  }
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

// Mirrors PaperView's front view: camera basis is identity, so `behind` follows layerNormal.z.
function lastPaintedAt(pose: PaperPose, point: Vector3) {
  const perspective = 1 / 4.5;
  const behind = (pose.layerNormal ? pose.layerNormal.z : 1) < 0;
  const facing = (normal: Vector3, p: Vector3) => normal.z >= perspective * normal.dot(p);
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
    if (pointInPolygon(pose.panels[index].vertices, point)) top = pose.panels[index];
  });
  return top;
}

function expectSourceCoherent(panels: BatSourcePanel[], physicalTolerance = epsilon) {
  const sourceTolerance = 1e-7;
  const vertexGroups: { source: Vector3; physical: Vector3 }[] = [];
  const vertexIds = panels.map(panel => {
    expect(panel.vertices).toHaveLength(panel.source.length);
    return panel.vertices.map((physical, i) => {
      const source = panel.source[i];
      const existing = vertexGroups.findIndex(group => group.source.distanceTo(source) < sourceTolerance);
      if (existing >= 0) {
        expect(physical.distanceTo(vertexGroups[existing].physical)).toBeLessThan(physicalTolerance);
        return existing;
      }
      vertexGroups.push({ source: source.clone(), physical: physical.clone() });
      return vertexGroups.length - 1;
    });
  });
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

function expectSourceConnected(position: number) {
  expectSourceCoherent(batSourceAt(position));
}

function expectSameSources(first: number, second: number, physicalTolerance = epsilon) {
  expectSourceCoherent([...batSourceAt(first), ...batSourceAt(second)], physicalTolerance);
}

function expectSameOutline(before: PaperPose, after: PaperPose) {
  const first = bounds(before), second = bounds(after);
  expect(second.left).toBeCloseTo(first.left, 3);
  expect(second.right).toBeCloseTo(first.right, 3);
  expect(second.bottom).toBeCloseTo(first.bottom, 3);
  expect(second.top).toBeCloseTo(first.top, 3);
  for (let i = 1; i < 20; i++) {
    const y = first.bottom + first.height * i / 20;
    const spansFirst = mergedSpans(before, y), spansSecond = mergedSpans(after, y);
    if (!spansFirst.length || !spansSecond.length) continue;
    const [left, right] = extent(spansFirst.flat());
    const [nextLeft, nextRight] = extent(spansSecond.flat());
    expect(nextLeft).toBeCloseTo(left, 3);
    expect(nextRight).toBeCloseTo(right, 3);
  }
}

function expectRigid(position: number) {
  const pose = batAt(position);
  const sources = batSourceAt(position);
  expect(pose.panels).toHaveLength(sources.length);
  pose.panels.forEach((panel, index) => {
    expect(panel.normal.length()).toBeCloseTo(1, 9);
    const source = sources[index].source;
    expect(panel.vertices).toHaveLength(source.length);
    expect(panel.vertices.length).toBeGreaterThanOrEqual(3);
    panel.vertices.forEach((point, i) => {
      const next = panel.vertices[(i + 1) % panel.vertices.length];
      expect(point.distanceTo(next)).toBeCloseTo(source[i].distanceTo(source[(i + 1) % source.length]), 6);
    });
  });
  expect(area3d(pose)).toBeCloseTo(2, 6);
  expect(pose.crease).toBeNull();
}

const sampleOffsets = [0.25, 0.5, 0.75];
const samplePositions = sampleOffsets.flatMap(t => Array.from({ length: 12 }, (_, index) => index + t));

function stackRanges(pose: PaperPose) {
  return pose.movingStacks?.map(({ start, end }) => [start, end] as [number, number]);
}

function centerMaxY(pose: PaperPose) {
  const center = pose.panels.filter(panel => panel.vertices.every(point => Math.abs(point.x) < 0.28));
  expect(center.length).toBeGreaterThan(0);
  return Math.max(...center.flatMap(panel => panel.vertices.map(point => point.y)));
}

describe("bat lesson", () => {
  it("defines the 12 Korean steps and starts from one white diamond with the off-axis diagonal", () => {
    expect(batSteps).toHaveLength(12);
    for (const step of batSteps) {
      expect(step.instruction.length).toBeGreaterThan(0);
      expect(step.checkpoint.length).toBeGreaterThan(0);
    }
    expect(batSteps[11].checkpoint).toContain("박쥐 완성!");

    const start = batAt(0);
    expect(start.panels).toHaveLength(1);
    const corners = start.panels[0].vertices;
    expect(corners).toHaveLength(4);
    for (const corner of [T, L, B, R]) {
      expect(corners.some(point => point.distanceTo(corner) < epsilon)).toBe(true);
    }
    expect(bounds(start)).toMatchObject({ left: -1, right: 1, bottom: -1, top: 1 });
    expect(bounds(start).depth).toBeLessThan(epsilon);
    expect(start.panels[0].normal.z).toBeCloseTo(1, 9);
    expect(start.hinges).toHaveLength(1);
    expect(start.hinges[0][0].distanceTo(diagA)).toBeLessThan(epsilon);
    expect(start.hinges[0][1].distanceTo(diagB)).toBeLessThan(epsilon);
    expect(start.layerNormal).toBeUndefined();
    expect(start.movingStacks).toBeUndefined();
  });

  it("is deterministic, pure and isolates returned vectors from stored state", () => {
    const poseSnapshot = (position: number) => {
      const pose = batAt(position);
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
    const sourceSnapshot = (position: number) => batSourceAt(position).map(panel => ({
      vertices: panel.vertices.map(point => point.toArray()),
      source: panel.source.map(point => point.toArray()),
    }));
    const positions = [12, 7.5, 0, 8.25, 3, 11.5, 6.5, 9.4, 1.72, 10.5, 4.5, 2];
    const poseForward = new Map(positions.map(position => [position, poseSnapshot(position)]));
    const sourceForward = new Map(positions.map(position => [position, sourceSnapshot(position)]));
    for (const position of [...positions].reverse()) {
      expect(poseSnapshot(position)).toEqual(poseForward.get(position));
      expect(sourceSnapshot(position)).toEqual(sourceForward.get(position));
    }

    for (const position of [0, 6.5, 9, 9.5, 11.5]) {
      const poseBefore = poseSnapshot(position);
      const sourceBefore = sourceSnapshot(position);
      const pose = batAt(position);
      pose.panels[0].vertices[0].set(99, 99, 99);
      pose.panels[0].normal.set(0, 0, 0);
      if (pose.hinges.length) pose.hinges[0][0].set(99, 99, 99);
      if (pose.layerNormal) pose.layerNormal.set(99, 99, 99);
      if (pose.movingStacks) pose.movingStacks[0].topNormal.set(99, 99, 99);
      const source = batSourceAt(position);
      source[0].vertices[0].set(99, 99, 99);
      source[0].source[0].set(99, 99, 99);
      expect(poseSnapshot(position)).toEqual(poseBefore);
      expect(sourceSnapshot(position)).toEqual(sourceBefore);
    }

    expect(poseSnapshot(-1)).toEqual(poseSnapshot(0));
    expect(poseSnapshot(13)).toEqual(poseSnapshot(12));
    expect(sourceSnapshot(-1)).toEqual(sourceSnapshot(0));
    expect(sourceSnapshot(13)).toEqual(sourceSnapshot(12));
  });

  it("keeps unit normals, total area 2 and valid moving stacks at every sample", () => {
    for (const rest of Array.from({ length: 13 }, (_, index) => index)) {
      const pose = batAt(rest);
      expect(pose.hinges.length).toBeGreaterThanOrEqual(0);
      expect(pose.movingStacks).toBeUndefined();
      expect(pose.layerNormal).toBeUndefined();
      expectRigid(rest);
    }
    for (const position of samplePositions) {
      expectRigid(position);
    }
    for (const position of samplePositions) {
      const pose = batAt(position);
      if (!pose.movingStacks) continue;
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
    expect(stackRanges(batAt(0.25))).toBeUndefined();
    expect(stackRanges(batAt(0.5))).toBeUndefined();
    expect(stackRanges(batAt(0.75))).toBeUndefined();
    expect(stackRanges(batAt(1.25))).toEqual([[2, 4]]);
    expect(stackRanges(batAt(2.25))).toEqual([[2, 4]]);
    expect(stackRanges(batAt(3.25))).toEqual([[4, 8]]);
    expect(stackRanges(batAt(4.25))).toEqual([[8, 12]]);
    expect(stackRanges(batAt(5.25))).toEqual([[12, 16]]);
    expect(stackRanges(batAt(6.25))).toBeUndefined();
    expect(stackRanges(batAt(7.25))).toEqual([[16, 20]]);
    expect(stackRanges(batAt(7.75))).toEqual([[20, 24]]);
    expect(stackRanges(batAt(8.25))).toEqual([[0, 12]]);
    expect(stackRanges(batAt(9.25))).toEqual([[32, 34]]);
    expect(stackRanges(batAt(10.25))).toEqual([[34, 36]]);
    expect(stackRanges(batAt(11.25))).toEqual([[0, 12], [12, 24]]);
    expect(stackRanges(batAt(11.5))).toEqual([[0, 12], [12, 24]]);
    expect(stackRanges(batAt(11.75))).toEqual([[36, 38]]);
  });

  it("keeps every shared source vertex and edge coincident at rests and mid-folds", () => {
    const positions = new Set<number>();
    for (let rest = 0; rest <= 12; rest++) positions.add(rest);
    for (const position of samplePositions) positions.add(position);
    for (const position of [
      7.25, 7.5, 7.75, 8, 8.25, 8.5, 8.75, 9,
      9.25, 9.5, 9.75, 10, 10.5, 11, 11.5,
    ]) positions.add(position);
    for (const position of [...positions].sort((first, second) => first - second)) {
      expectSourceConnected(position);
    }
  });

  it("keeps the silhouette continuous across integer and phase boundaries", () => {
    const boundaries = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0.72, 6.5, 7.5, 8.4, 11.7];
    const pairs: [number, number][] = [[0, 1e-6], [12 - 1e-6, 12]];
    for (const boundary of boundaries) pairs.push([boundary - 1e-6, boundary + 1e-6]);
    for (const [first, second] of pairs) {
      // A rotation by pi over an offset of 1e-6 moves vertices up to ~6e-6; the source
      // points still agree within the Lipschitz bound and the outlines match.
      expectSameSources(first, second, 1e-5);
      expectSameOutline(batAt(first), batAt(second));
      for (const position of [first, second]) {
        const pose = batAt(position);
        if (!Number.isInteger(position)) expect(pose.hinges).toEqual([]);
        expect(pose.panels.every(panel => Math.abs(panel.normal.length() - 1) < 1e-9)).toBe(true);
      }
    }
    // At a 1e-8 offset the rigid motion is small enough to enforce 1e-6 continuity directly.
    const tightPairs: [number, number][] = [[0, 1e-8], [12 - 1e-8, 12]];
    for (const boundary of boundaries) tightPairs.push([boundary - 1e-8, boundary + 1e-8]);
    for (const [first, second] of tightPairs) expectSameSources(first, second);
  });

  it("shows the next crease only on integer rests waiting for a fold", () => {
    const counts = [1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0];
    counts.forEach((count, rest) => {
      const pose = batAt(rest);
      expect(pose.hinges).toHaveLength(count);
      expect(pose.hinges.every(([a, b]) => a.distanceTo(b) > epsilon)).toBe(true);
      expect(pose.crease).toBeNull();
      expect(bounds(pose).depth).toBeLessThan(epsilon);
    });
    for (const position of samplePositions) expect(batAt(position).hinges).toEqual([]);
    for (const boundary of [0.72, 6.5, 7.5, 8.4, 11.7]) expect(batAt(boundary).hinges).toEqual([]);

    const guide = (rest: number) => batAt(rest).hinges[0];
    expect(guide(0)[0].distanceTo(diagA)).toBeLessThan(epsilon);
    expect(guide(0)[1].distanceTo(diagB)).toBeLessThan(epsilon);
    expect(guide(1)[0].distanceTo(new Vector3(0, 0, 0))).toBeLessThan(epsilon);
    expect(guide(1)[1].distanceTo(new Vector3(0, cos10, 0))).toBeLessThan(epsilon);
    expect(guide(2)[0].distanceTo(new Vector3(-1, rr / 2, 0))).toBeLessThan(epsilon);
    expect(guide(2)[1].distanceTo(new Vector3(1, rr / 2, 0))).toBeLessThan(epsilon);
    expect(guide(3)[0].distanceTo(new Vector3(0, rr / 2, 0))).toBeLessThan(epsilon);
    expect(guide(3)[1].distanceTo(new Vector3(0, cos10, 0))).toBeLessThan(epsilon);
    expect(guide(4)[0].distanceTo(Kpoint)).toBeLessThan(epsilon);
    expect(guide(4)[1].distanceTo(F)).toBeLessThan(epsilon);
    const rest5Top = bounds(batAt(5)).top;
    expect(guide(5)[0].distanceTo(new Vector3(0, rr / 2, 0))).toBeLessThan(epsilon);
    expect(guide(5)[1].distanceTo(new Vector3(0, rest5Top, 0))).toBeLessThan(epsilon);
    expect(guide(7)[0].distanceTo(K2point)).toBeLessThan(epsilon);
    expect(guide(7)[1].distanceTo(F)).toBeLessThan(epsilon);
    expect(guide(9)[0].distanceTo(new Vector3(Kpoint.x, rr, 0))).toBeLessThan(epsilon);
    expect(guide(9)[1].distanceTo(new Vector3(K2point.x, rr, 0))).toBeLessThan(epsilon);
    expect(guide(10)[0].distanceTo(new Vector3(-0.259, hVal, 0))).toBeLessThan(epsilon);
    expect(guide(10)[1].distanceTo(new Vector3(0.259, hVal, 0))).toBeLessThan(epsilon);
    expect(guide(11)[0].distanceTo(new Vector3(-0.259, h2Val, 0))).toBeLessThan(epsilon);
    expect(guide(11)[1].distanceTo(new Vector3(0.259, h2Val, 0))).toBeLessThan(epsilon);
  });

  it("reports the turnover layer normal only during step 7", () => {
    const expected = (progress: number) => {
      const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI * progress);
      return up.clone().applyQuaternion(turn);
    };
    for (const progress of [0.25, 0.5, 0.75]) {
      const normal = batAt(6 + progress).layerNormal;
      expect(normal).toBeDefined();
      expect(normal!.length()).toBeCloseTo(1, 9);
      expect(normal!.distanceTo(expected(progress))).toBeLessThan(epsilon);
    }
    expect(batAt(6.25).layerNormal!.z).toBeGreaterThan(0.5);
    expect(Math.abs(batAt(6.5).layerNormal!.z)).toBeLessThan(epsilon);
    expect(batAt(6.75).layerNormal!.z).toBeLessThan(-0.5);
    for (const rest of Array.from({ length: 13 }, (_, index) => index)) {
      expect(batAt(rest).layerNormal).toBeUndefined();
    }
    for (const position of samplePositions) {
      if (position > 6 && position < 7) continue;
      expect(batAt(position).layerNormal).toBeUndefined();
    }
  });

  it("folds the off-axis diagonal into two offset ears and reopens on step 2", () => {
    const rest1 = batAt(1);
    const box1 = bounds(rest1);
    expect(box1.left).toBeCloseTo(-cos10, 6);
    expect(box1.right).toBeCloseTo(cos10, 6);
    expect(box1.bottom).toBeCloseTo(0, 6);
    expect(box1.top).toBeCloseTo(cos10, 6);
    expect(box1.depth).toBeLessThan(epsilon);
    const points = vertices(rest1);
    expect(points.some(point => point.distanceTo(new Vector3(-sin10, cos10, 0)) < epsilon)).toBe(true);
    expect(points.some(point => point.distanceTo(new Vector3(sin10, cos10, 0)) < epsilon)).toBe(true);
    expect(2 * sin10).toBeGreaterThan(0.25);
    expect(points.some(point => point.distanceTo(new Vector3(-rr, 0, 0)) < epsilon)).toBe(true);
    expect(points.some(point => point.distanceTo(new Vector3(rr, 0, 0)) < epsilon)).toBe(true);
    expect(vertices(rest1).filter(point => point.y > 0.95).length).toBeGreaterThanOrEqual(2);

    const rest2 = batAt(2);
    expect(rest2.panels).toEqual(rest1.panels);
    expect(bounds(rest2)).toEqual(box1);
  });

  it("forms the folded silhouettes through rests 3 to 8", () => {
    const b3 = bounds(batAt(3));
    expect(b3.left).toBeCloseTo(-cos10, 6);
    expect(b3.right).toBeCloseTo(cos10, 6);
    expect(b3.bottom).toBeCloseTo(rr / 2, 6);
    expect(b3.top).toBeCloseTo(cos10, 6);

    const b4 = bounds(batAt(4));
    expect(b4.left).toBeCloseTo(-cos10, 6);
    expect(b4.right).toBeCloseTo(0, 6);
    expect(b4.bottom).toBeCloseTo(rr / 2, 6);
    expect(b4.top).toBeCloseTo(cos10, 6);

    const b5 = bounds(batAt(5));
    expect(b5.left).toBeCloseTo(-cos10, 6);
    expect(b5.left).toBeLessThan(-0.9);
    expect(b5.right).toBeGreaterThan(0.25);
    expect(b5.right).toBeLessThan(0.32);
    expect(b5.bottom).toBeCloseTo(rr / 2, 6);
    expect(b5.top).toBeGreaterThan(1.35);
    expect(b5.top).toBeLessThan(1.5);

    const b6 = bounds(batAt(6));
    expect(b6.left).toBeCloseTo(-cos10, 6);
    expect(b6.right).toBeCloseTo(0, 6);
    expect(b6.bottom).toBeCloseTo(rr / 2, 6);
    expect(b6.top).toBeCloseTo(b5.top, 6);

    const b7 = bounds(batAt(7));
    expect(b7.left).toBeCloseTo(0, 6);
    expect(b7.right).toBeCloseTo(cos10, 6);
    expect(b7.bottom).toBeCloseTo(rr / 2, 6);
    expect(b7.top).toBeCloseTo(b5.top, 6);

    const b8 = bounds(batAt(8));
    expect(b8.left).toBeCloseTo(0, 6);
    expect(b8.right).toBeGreaterThan(0.25);
    expect(b8.right).toBeLessThan(0.32);
    expect(b8.bottom).toBeCloseTo(rr / 2, 6);
    expect(b8.top).toBeCloseTo(b5.top, 6);
    expect(b8.width).toBeLessThan(0.35);
    expect(b8.height).toBeGreaterThan(0.9);
    expect(b8.height).toBeLessThan(1.1);
    expect(stackRanges(batAt(7.25))).toEqual([[16, 20]]);
    expect(stackRanges(batAt(7.75))).toEqual([[20, 24]]);

    const [panelCount0, panelCount1, panelCount2, panelCount3, panelCount4, panelCount5,
      panelCount6, panelCount7, panelCount8, panelCount9, panelCount10, panelCount11, panelCount12] =
      Array.from({ length: 13 }, (_, rest) => batAt(rest).panels.length);
    expect([panelCount0, panelCount1, panelCount2, panelCount3, panelCount4, panelCount5,
      panelCount6, panelCount7, panelCount8, panelCount9, panelCount10, panelCount11, panelCount12])
      .toEqual([1, 2, 2, 4, 8, 12, 16, 16, 24, 24, 34, 36, 38]);
  });

  it("opens the lower page behind the sheet and keeps both wings in front as they lift", () => {
    for (const position of [8.1, 8.2, 8.3]) {
      const depths = vertices(batAt(position)).map(point => point.z);
      expect(Math.min(...depths)).toBeLessThan(-0.1);
      expect(Math.max(...depths)).toBeLessThan(epsilon);
    }

    for (const x of [-0.1, 0.1]) {
      const point = new Vector3(x, 0.81, 0);
      const visibleSource = (position: number) => {
        const pose = batAt(position);
        const panel = lastPaintedAt(pose, point)!;
        return batSourceAt(position)[pose.panels.indexOf(panel)].source;
      };
      const beforeLift = visibleSource(8.4 - epsilon);
      expect(visibleSource(8.4 + epsilon)).toEqual(beforeLift);
      expect(visibleSource(8.5)).toEqual(beforeLift);
      expect(visibleSource(8.9)).not.toEqual(beforeLift);
    }
  });

  it("opens into a symmetric V-shaped bat at rest 9", () => {
    const pose = batAt(9);
    const box = bounds(pose);
    expect(box.left).toBeCloseTo(-box.right, 6);
    expect(box.width).toBeGreaterThan(1.5);
    expect(box.height).toBeCloseTo(0.675, 2);
    expect(box.bottom).toBeCloseTo(rr / 2, 6);
    expect(box.depth).toBeLessThan(epsilon);
    expectMirrorSymmetric(pose);

    const points = vertices(pose);
    expect(points.filter(point => point.y < rr / 2 + epsilon).every(point => Math.abs(point.x) < epsilon)).toBe(true);
    expect(points.some(point => Math.abs(point.x - 0.762) < 0.01 && Math.abs(point.y - 1.107) < 0.01)).toBe(true);
    expect(points.some(point => Math.abs(point.x + 0.762) < 0.01 && Math.abs(point.y - 1.107) < 0.01)).toBe(true);
    expect(Math.max(...points.map(point => Math.abs(point.x)))).toBeCloseTo(0.839, 2);
    expect(centerMaxY(pose)).toBeCloseTo(0.9848, 3);

    for (const position of [8.5, 8.75]) {
      const mid = batAt(position);
      for (const stack of mid.movingStacks!) {
        const stackPoints = mid.panels.slice(stack.start, stack.end).flatMap(panel => panel.vertices);
        expect(Math.max(...stackPoints.map(point => point.z))).toBeGreaterThan(0);
      }
    }
  });

  it("folds the ears down, raises the head and shapes the final flat bat", () => {
    const rest9 = batAt(9);
    const box9 = bounds(rest9);
    const rest10 = batAt(10);
    const box10 = bounds(rest10);
    expect(box10.left).toBeCloseTo(box9.left, 6);
    expect(box10.right).toBeCloseTo(box9.right, 6);
    expect(box10.bottom).toBeCloseTo(box9.bottom, 6);
    expect(box10.top).toBeCloseTo(box9.top, 6);
    expect(centerMaxY(rest10)).toBeCloseTo(0.8632, 3);
    expect(centerMaxY(rest10)).toBeLessThan(centerMaxY(rest9) - 0.1);

    const rest11 = batAt(11);
    const box11 = bounds(rest11);
    expect(box11.left).toBeCloseTo(box9.left, 6);
    expect(box11.right).toBeCloseTo(box9.right, 6);
    expect(box11.bottom).toBeCloseTo(box9.bottom, 6);
    expect(box11.top).toBeCloseTo(box9.top, 6);
    expect(centerMaxY(rest11)).toBeCloseTo(0.9684, 3);
    expect(centerMaxY(rest11)).toBeGreaterThan(centerMaxY(rest10) + 0.05);

    const final = batAt(12);
    const box = bounds(final);
    expect(box.left).toBeCloseTo(box9.left, 6);
    expect(box.right).toBeCloseTo(box9.right, 6);
    expect(box.bottom).toBeCloseTo(box9.bottom, 6);
    expect(box.top).toBeCloseTo(box9.top, 6);
    expect(box.depth).toBeLessThan(epsilon);
    expect(final.hinges).toEqual([]);
    expect(box.width).toBeGreaterThan(1.6);
    expectMirrorSymmetric(final);
    expect(centerMaxY(final)).toBeCloseTo(0.92, 3);
    expect(centerMaxY(final)).toBeGreaterThan(0.863);
    expect(centerMaxY(final)).toBeLessThan(centerMaxY(rest11));

    const points = vertices(final);
    expect(points.filter(point => point.y < rr / 2 + epsilon).every(point => Math.abs(point.x) < epsilon)).toBe(true);
    expect(points.some(point => Math.abs(point.y - 0.872) < 1e-3 && Math.abs(point.x + 0.174) < 0.01)).toBe(true);
    expect(points.some(point => Math.abs(point.y - 0.872) < 1e-3 && Math.abs(point.x - 0.174) < 0.01)).toBe(true);
    expect(points.some(point => Math.abs(point.y - 0.92) < 1e-6 && point.x < -0.05 && point.x > -0.25)).toBe(true);
    expect(points.some(point => Math.abs(point.y - 0.92) < 1e-6 && point.x > 0.05 && point.x < 0.25)).toBe(true);
    for (const value of [box.left, box.right, box.bottom, box.top]) {
      expect(Math.abs(value)).toBeLessThanOrEqual(1.14);
    }

    const visible = final.panels.map(panel => lastPaintedAt(final, centroid(panel.vertices)));
    expect(visible.every(Boolean)).toBe(true);
    expect(visible.some(panel => panel!.normal.z < -0.99)).toBe(true);
    expect(visible.some(panel => panel!.normal.z > 0.99)).toBe(true);

    for (const position of [11.25, 11.5]) {
      const mid = batAt(position);
      const pointsAt = vertices(mid);
      expect(Math.max(...pointsAt.map(point => Math.abs(point.z)))).toBeGreaterThan(0.2);
      for (const stack of mid.movingStacks!) {
        const stackPoints = mid.panels.slice(stack.start, stack.end).flatMap(panel => panel.vertices);
        const far = stackPoints.reduce((current, point) => Math.abs(point.x) > Math.abs(current.x) ? point : current);
        expect(far.z).toBeGreaterThan(0.1);
      }
    }
  });

  it("orders multi-layer moving stacks and colors the visible top face in front view", () => {
    const earlyRests = [1, 2, 3, 4, 5, 6];
    for (const rest of earlyRests) {
      const pose = batAt(rest);
      for (const panel of pose.panels) {
        const top = lastPaintedAt(pose, centroid(panel.vertices));
        expect(top).toBeDefined();
        expect(top!.normal.z).toBeLessThan(-0.99);
      }
    }
    const start = batAt(0);
    expect(lastPaintedAt(start, centroid(start.panels[0].vertices))!.normal.z).toBeCloseTo(1, 9);

    for (const position of samplePositions) {
      const pose = batAt(position);
      if (!pose.movingStacks) continue;
      for (const stack of pose.movingStacks) {
        const last = pose.panels[stack.end - 1];
        const top = lastPaintedAt(pose, centroid(last.vertices));
        expect(top).toBeDefined();
        const topIndex = pose.panels.indexOf(top!);
        expect(topIndex).toBeGreaterThanOrEqual(stack.start);
        expect(top!.normal.length()).toBeCloseTo(1, 9);
        const front = top!.normal.z >= (1 / 4.5) * top!.normal.dot(top!.vertices[0]);
        if (top!.normal.z > 0.05) expect(front).toBe(true);
        if (top!.normal.z < -0.05) expect(front).toBe(false);
      }
    }
  });

  it("keeps wing top faces and center-over-wing order after the step-9 opening", () => {
    const wingSamples = [[-0.55, 0.85], [0.55, 0.85], [-0.3, 0.6], [0.3, 0.6]] as const;
    const sourceSpan = (source: BatSourcePanel["source"]) => {
      const xs = source.map(point => point.x);
      return { span: Math.max(...xs) - Math.min(...xs), maxAbs: Math.max(...xs.map(Math.abs)) };
    };
    for (const rest of [9, 10, 11, 12]) {
      const pose = batAt(rest);
      const sources = batSourceAt(rest);
      for (const [x, y] of wingSamples) {
        const top = lastPaintedAt(pose, new Vector3(x, y, 0));
        expect(top).toBeDefined();
        expect(top!.normal.z).toBeLessThan(-0.99);
      }
      for (const [x, y] of [[0, 0.6], [0.09, 0.72]]) {
        const top = lastPaintedAt(pose, new Vector3(x, y, 0));
        expect(top).toBeDefined();
        expect(top!.normal.z).toBeLessThan(-0.99);
        const source = sourceSpan(sources[pose.panels.indexOf(top!)].source);
        expect(source.span).toBeLessThan(0.5);
        expect(source.maxAbs).toBeLessThan(0.4);
      }
      const wingTop = lastPaintedAt(pose, new Vector3(-0.55, 0.85, 0))!;
      expect(sourceSpan(sources[pose.panels.indexOf(wingTop)].source).span).toBeGreaterThan(0.5);
    }
    for (const position of [9.5, 10.5]) {
      const pose = batAt(position);
      for (const [x, y] of [[-0.3, 0.6], [0.3, 0.6], [0, 0.6]]) {
        const top = lastPaintedAt(pose, new Vector3(x, y, 0));
        expect(top).toBeDefined();
        expect(top!.normal.z).toBeLessThan(-0.99);
      }
    }
  });

  it("keeps wing stack material on top through the step-12 flap", () => {
    const mapPoint = (from: Vector3[], to: Vector3[], point: Vector3) => {
      const ax = from[1].x - from[0].x, ay = from[1].y - from[0].y;
      const bx = from[2].x - from[0].x, by = from[2].y - from[0].y;
      const det = ax * by - ay * bx;
      const ux = point.x - from[0].x, uy = point.y - from[0].y;
      const u = (ux * by - uy * bx) / det;
      const v = (ax * uy - ay * ux) / det;
      const dx1 = to[1].x - to[0].x, dy1 = to[1].y - to[0].y;
      const dx2 = to[2].x - to[0].x, dy2 = to[2].y - to[0].y;
      return new Vector3(to[0].x + u * dx1 + v * dx2, to[0].y + u * dy1 + v * dy2, 0);
    };
    const rest11 = batAt(11);
    const rest11Sources = batSourceAt(11);
    const samples = [[-0.55, 0.85], [0.55, 0.85], [-0.3, 0.6], [0.3, 0.6]] as const;
    const wingTop = samples.map(([x, y]) => {
      const point = new Vector3(x, y, 0);
      const top = lastPaintedAt(rest11, point);
      expect(top).toBeDefined();
      return { index: rest11.panels.indexOf(top!), point };
    });
    for (const position of [11.05, 11.25, 11.5]) {
      const pose = batAt(position);
      const sources = batSourceAt(position);
      for (const { index, point } of wingTop) {
        const stack = pose.movingStacks!.find(({ start, end }) => start <= index && index < end);
        const flipped = stack ? stack.start + stack.end - 1 - index : index;
        const mapped = mapPoint(rest11.panels[index].vertices, pose.panels[flipped].vertices, point);
        const top = lastPaintedAt(pose, mapped);
        expect(top).toBeDefined();
        const topSource = sources[pose.panels.indexOf(top!)].source;
        const expected = rest11Sources[index].source;
        expect(topSource).toHaveLength(expected.length);
        topSource.forEach((vertex, i) => expect(vertex.distanceTo(expected[i])).toBeLessThan(epsilon));
      }
    }
  });
});

describe("bat crease pattern", () => {
  it("covers the diamond with positive faces and a clean shared-edge adjacency map", () => {
    const { file_spec, frame_classes, vertices_coords, edges_vertices, edges_assignment, faces_vertices } =
      batPatternData;
    expect(file_spec).toBe(1.2);
    expect(frame_classes).toContain("creasePattern");
    expect(faces_vertices).toHaveLength(38);
    expect(edges_assignment).toHaveLength(edges_vertices.length);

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
    const boundaryVertices = new Map<number, number>();
    let perimeter = 0;
    let internalEdges = 0;
    const slopes = new Set<string>();
    edges_vertices.forEach(([u, v], i) => {
      const first = vertices_coords[u], second = vertices_coords[v];
      const midpoint: [number, number] = [(first[0] + second[0]) / 2, (first[1] + second[1]) / 2];
      const boundary = onDiamond(first) && onDiamond(second) && onDiamond(midpoint);
      expect(edges_assignment[i]).toBe(boundary ? "B" : "U");
      const sides = adjacency.get(edgeKey(u, v));
      expect(sides).toHaveLength(boundary ? 1 : 2);
      adjacency.delete(edgeKey(u, v));
      if (boundary) {
        perimeter += Math.hypot(second[0] - first[0], second[1] - first[1]);
        boundaryVertices.set(u, (boundaryVertices.get(u) ?? 0) + 1);
        boundaryVertices.set(v, (boundaryVertices.get(v) ?? 0) + 1);
      } else {
        internalEdges++;
        expect(sides).toEqual(expect.arrayContaining([[u, v], [v, u]]));
        const angle = Math.atan2(second[1] - first[1], second[0] - first[0]);
        const normalized = ((angle % Math.PI) + Math.PI) % Math.PI;
        slopes.add(normalized.toFixed(4));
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
    expect(perimeter).toBeCloseTo(4 * Math.SQRT2, 9);
    expect(boundaryVertices.size).toBeGreaterThan(4);
    expect([...boundaryVertices.values()].every(degree => degree === 2)).toBe(true);
    expect(internalEdges).toBeGreaterThanOrEqual(10);
    expect(slopes.size).toBeGreaterThanOrEqual(4);

    const hasVertex = (target: Vector3) => vertices_coords.some(([x, y]) =>
      Math.hypot(x - target.x, y - target.y) < epsilon);
    expect(hasVertex(diagA)).toBe(true);
    expect(hasVertex(diagB)).toBe(true);
    const residual = ([x, y]: [number, number]) => Math.abs(sin10 * x - cos10 * y);
    expect(edges_vertices.some(([u, v], i) => edges_assignment[i] === "U" &&
      residual(vertices_coords[u]) < epsilon && residual(vertices_coords[v]) < epsilon)).toBe(true);
  });

  it("ties all 38 final source panels into the original diamond", () => {
    const panels = batSourceAt(12);
    expect(panels).toHaveLength(38);
    let totalArea = 0;
    for (const panel of panels) {
      const src = panel.source;
      expect(src.length).toBeGreaterThanOrEqual(3);
      let twiceArea = 0;
      src.forEach((point, i) => {
        const next = src[(i + 1) % src.length];
        twiceArea += point.x * next.y - next.x * point.y;
        expect(Math.abs(point.x) + Math.abs(point.y)).toBeLessThanOrEqual(1 + epsilon);
      });
      expect(Math.abs(twiceArea) / 2).toBeGreaterThan(epsilon);
      totalArea += Math.abs(twiceArea) / 2;
    }
    expect(totalArea).toBeCloseTo(2, 6);
    const used = new Set(panels.map(panel => panel.vertices.length));
    expect(used.size).toBeGreaterThan(0);
  });
});
