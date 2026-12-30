import { describe, expect, it } from "vitest";
import { giraffeAt, giraffeModel } from "./giraffe";
import type { PaperPose } from "./lessons";

const epsilon = 1e-6;
const vertices = (pose: PaperPose) => pose.panels.flatMap((panel) => panel.vertices);
const extent = (values: number[]) => [Math.min(...values), Math.max(...values)] as const;

function bounds(pose: PaperPose) {
  const points = vertices(pose);
  const [left, right] = extent(points.map((p) => p.x));
  const [bottom, top] = extent(points.map((p) => p.y));
  const depth = Math.max(...points.map((p) => Math.abs(p.z)));
  return { bottom, top, width: right - left, height: top - bottom, depth };
}

// Scan across the projected paper, without depending on how it is split into panels.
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

function expectDiamond(pose: PaperPose) {
  const points = vertices(pose);
  expect(points.every((p) => Math.abs(p.x) + Math.abs(p.y) <= 1 + epsilon && Math.abs(p.z) < epsilon)).toBe(true);
  for (const [x, y] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) {
    expect(points.some((p) => Math.hypot(p.x - x, p.y - y) < epsilon)).toBe(true);
  }
}

describe("giraffe lesson", () => {
  it("starts with a colored diamond and closes and reopens the first two creases", () => {
    const start = giraffeAt(0);
    expectDiamond(start);
    expect(start.panels.every(({ normal }) => normal.z < -1 + epsilon)).toBe(true);

    for (const step of [1, 2]) {
      const folding = bounds(giraffeAt(step - 0.75));
      const closed = bounds(giraffeAt(step - 0.5));
      // At 90° the side tips are still inside the width of the stationary center.
      const opening = bounds(giraffeAt(step - 0.125));
      expect(folding.depth).toBeGreaterThan(0.15);
      expect(closed.depth).toBeLessThan(epsilon);
      expect(closed.width).toBeLessThan(1.3);
      expect(opening.depth).toBeGreaterThan(0.15);
      expect(opening.width).toBeGreaterThan(closed.width);
      expectDiamond(giraffeAt(step));
    }
  });

  it("leaves the opposite side in place for the one-layer creases before the collapse", () => {
    const leftFold = vertices(giraffeAt(10.25));
    expect(leftFold.some(p => p.z > 0.1)).toBe(true);
    const rightSide = vertices(giraffeAt(10)).filter(p => p.x > epsilon);
    for (const corner of rightSide) expect(leftFold).toContainEqual(corner);
    expect(giraffeAt(12).hinges).toHaveLength(2);
    expect(giraffeAt(13).hinges.length).toBeGreaterThan(2);
  });

  it("collapses the bottom flap, then turns and raises the long neck", () => {
    expect(bounds(giraffeAt(13.5)).depth).toBeGreaterThan(0.8);
    expect(bounds(giraffeAt(14)).depth).toBeLessThan(epsilon);
    expect(bounds(giraffeAt(16)).height).toBeGreaterThan(bounds(giraffeAt(15)).height);
    const horizontal = bounds(giraffeAt(18));
    expect(horizontal.width).toBeGreaterThan(horizontal.height);
    expect(bounds(giraffeAt(18.5)).depth).toBeGreaterThan(0.2);
    expect(bounds(giraffeAt(19)).top).toBeGreaterThan(horizontal.top);
    expect(giraffeAt(20).panels).toEqual(giraffeAt(19).panels);
  });

  it("keeps both side pleats attached without stretching or shrinking them during step 14", () => {
    const start = giraffeAt(13);
    const bottom = vertices(start).find(p => p.y === -1)!;
    const corners = start.hinges.filter(([a, b]) => a.y > b.y && b.y > bottom.y);
    expect(corners).toHaveLength(2);
    const span = bounds(start).width;
    for (const position of [13.01, 13.25, 13.5, 13.75, 13.95, 14]) {
      const pose = giraffeAt(position);
      const scale = bounds(pose).width / span;
      expect(pose.hinges).toHaveLength(0);
      for (const [pivot, corner] of corners) {
        const lengths = [pivot.distanceTo(bottom), corner.distanceTo(bottom), pivot.distanceTo(corner)];
        const flap = pose.panels.find(({ vertices: v }) => v.length === 3 &&
          Math.abs(v[0].x / scale - pivot.x) < epsilon &&
          Math.abs(v[1].distanceTo(v[0]) / scale - lengths[0]) < epsilon);
        expect(flap).toBeDefined();
        const [p, tip, tuck] = flap!.vertices;
        expect(tuck.distanceTo(tip) / scale).toBeCloseTo(lengths[1], 6);
        expect(tuck.distanceTo(p) / scale).toBeCloseTo(lengths[2], 6);
        expect(Math.abs(tuck.x / scale)).toBeLessThan(Math.abs(corner.x));
        expect(tuck.z).toBeGreaterThanOrEqual(-epsilon);
        expect(pose.panels.some(panel => panel !== flap && panel.vertices.some(v => v.equals(tuck)))).toBe(true);
      }
    }
  });

  it("lands the long colored flap just below the upper point with both side wings still visible", () => {
    const pose = giraffeAt(14);
    const { top, bottom, height, width } = bounds(pose);
    const crest = vertices(pose).filter(p => Math.abs(p.x) < epsilon && p.y < top - epsilon);
    const tip = Math.max(...crest.map(p => p.y));
    expect(tip).toBeGreaterThan(top - 0.1 * height);
    for (const side of [-1, 1]) {
      const wing = pose.panels.find(panel => panel.normal.z < -0.99 &&
        panel.vertices.some(p => Math.abs(p.x - side * width / 2) < epsilon));
      expect(wing?.vertices.some(p => Math.abs(p.y - bottom) < epsilon)).toBe(true);
    }
  });

  it("keeps the folded side wings in place when the turnover lands", () => {
    const before = giraffeAt(15 - epsilon);
    const after = giraffeAt(15);
    const { bottom, height } = bounds(after);
    for (const fraction of [0.54, 0.65, 0.73, 0.81, 0.92]) {
      const y = bottom + height * fraction;
      const [left, right] = extent(spansAt(before, y).flat());
      const [nextLeft, nextRight] = extent(spansAt(after, y).flat());
      expect(nextLeft).toBeCloseTo(left, 4);
      expect(nextRight).toBeCloseTo(right, 4);
    }
  });

  it("keeps the narrow base flat and symmetric at checkpoint 13", () => {
    const pose = giraffeAt(13);
    const { bottom, width, height, depth } = bounds(pose);
    expect(depth).toBeLessThan(epsilon);
    expect(width).toBeLessThan(height * 0.7);
    for (const fraction of [0.2, 0.4, 0.6, 0.8]) {
      const [left, right] = extent(spansAt(pose, bottom + height * fraction).flat());
      expect(right).toBeGreaterThan(0);
      expect(left).toBeCloseTo(-right, 5);
    }
  });

  it("finishes as a tall, left-facing giraffe with a separate tail and two pointed leg shapes", () => {
    const pose = giraffeAt(25);
    const { bottom, width, height } = bounds(pose);
    const atHeight = (fraction: number) => spansAt(pose, bottom + height * fraction);
    expect(height).toBeGreaterThan(width * 1.3);
    expect(pose.hinges).toHaveLength(0);

    const [headLeft] = extent(atHeight(0.9).flat());
    const [neckLeft, neckRight] = extent(atHeight(0.65).flat());
    expect(neckRight - neckLeft).toBeGreaterThan(0);
    expect(neckRight - neckLeft).toBeLessThan(width * 0.4);
    expect(headLeft).toBeLessThan(neckLeft - width * 0.08);

    const legs = atHeight(0.1);
    const [frontLeg, backLeg] = extent(legs.flat());
    expect(backLeg - frontLeg).toBeGreaterThan(width * 0.4);
    const gap = (frontLeg + backLeg) / 2;
    expect(legs.every(([left, right]) => gap < left || gap > right)).toBe(true);

    const tail = vertices(pose).reduce((furthest, point) => point.x > furthest.x ? point : furthest);
    expect(tail.x).toBeGreaterThan(backLeg + width * 0.04);
    expect(tail.y).toBeGreaterThan(bottom + height * 0.05);
    expect(tail.y).toBeLessThan(bottom + height * 0.5);
  });
});

function extreme(pose: PaperPose, axis: "x" | "y", direction = 1) {
  return vertices(pose).reduce((tip, p) => direction * (p[axis] - tip[axis]) > 0 ? p : tip);
}

function expectSameOutline(before: PaperPose, after: PaperPose) {
  const { bottom, top, height } = bounds(before);
  const next = bounds(after);
  expect(next.bottom).toBeCloseTo(bottom, 4);
  expect(next.top).toBeCloseTo(top, 4);
  for (let i = 1; i < 20; i++) {
    const y = bottom + height * i / 20;
    const [left, right] = extent(spansAt(before, y).flat());
    const [nextLeft, nextRight] = extent(spansAt(after, y).flat());
    expect(nextLeft).toBeCloseTo(left, 4);
    expect(nextRight).toBeCloseTo(right, 4);
  }
}

const foldSamples = [0.25, 0.5, 0.75];

describe("late giraffe folds", () => {
  it("folds along the full centerline in step 17 without popping the shoulder or body at landing", () => {
    const open = giraffeAt(16);
    const top = extreme(open, "y");
    const bottom = extreme(open, "y", -1);
    expect(bottom.x).toBeCloseTo(top.x, 4);
    const axisPieces = open.hinges
      .filter(([a, b]) => Math.abs(a.x - top.x) < epsilon && Math.abs(b.x - top.x) < epsilon)
      .map(([a, b]) => extent([a.y, b.y]))
      .sort(([a], [b]) => a - b);
    let reached = bottom.y;
    for (const [start, end] of axisPieces) {
      if (start <= reached + epsilon) reached = Math.max(reached, end);
    }
    expect(reached).toBeCloseTo(top.y, 4);

    // The two faces of the long flap must share one tip throughout the fold, even in depth.
    for (const t of foldSamples) {
      const moving = giraffeAt(16 + t);
      const tip = extreme(moving, "y");
      const adjacent = moving.panels.filter(panel => panel.vertices.some(p => p.distanceTo(tip) < epsilon));
      expect(adjacent.length).toBeGreaterThanOrEqual(2);
      const upper = vertices(moving).filter(p => p.y > tip.y - bounds(moving).height * 0.2);
      expect(upper.every(p => p.distanceTo(tip) < epsilon)).toBe(true);
    }
    const closed = giraffeAt(17);
    expect(bounds(closed).width).toBeLessThan(bounds(open).width);
    expectSameOutline(giraffeAt(17 - epsilon), closed);
  });

  it("turns the folded shape 90° counterclockwise in step 18 without folding it again", () => {
    const start = giraffeAt(17);
    const end = giraffeAt(18);
    // Align the rotated outline without requiring a particular center of rotation.
    const { top, depth } = bounds(start);
    const dx = extreme(end, "x", -1).x + top;
    const dy = bounds(end).bottom - extreme(start, "x", -1).x;
    const turned = {
      ...start,
      panels: start.panels.map(panel => ({
        ...panel, vertices: panel.vertices.map(p => p.clone().set(dx - p.y, dy + p.x, p.z)),
      })),
    };
    expectSameOutline(turned, end);
    for (const t of [...foldSamples, 1]) {
      expect(bounds(giraffeAt(17 + t)).depth).toBeCloseTo(depth, 4);
    }
  });

  it("raises a long, narrow neck above the back in step 19", () => {
    const lowered = giraffeAt(18);
    expect(extreme(lowered, "x", -1).y).toBeLessThan(extreme(lowered, "x").y);

    const raised = giraffeAt(19);
    const tail = extreme(raised, "x");
    const rise = bounds(raised).top - tail.y;
    expect(rise).toBeGreaterThan(bounds(raised).width / 3);
    const [left, right] = extent(spansAt(raised, tail.y + rise / 2).flat());
    expect(right - left).toBeGreaterThan(0);
    expect(right - left).toBeLessThan(rise / 2);
  });

  it("keeps the silhouette connected across the neck, snout and tail handoffs", () => {
    for (const step of [19, 20, 21, 22, 23, 24]) {
      expectSameOutline(giraffeAt(step - epsilon), giraffeAt(step));
      expectSameOutline(giraffeAt(step), giraffeAt(step + epsilon));
    }
  });

  it("turns the upright neck tip down and left to form the head in step 21", () => {
    const neck = giraffeAt(20);
    const head = giraffeAt(21);
    const tip = extreme(neck, "y").clone().sub(extreme(neck, "x"));
    const muzzle = extreme(head, "x", -1).clone().sub(extreme(head, "x"));
    expect(muzzle.x).toBeLessThan(tip.x);
    expect(muzzle.y).toBeLessThan(tip.y);
  });

  it("tucks the pointed snout into a shorter, blunt snout in step 22", () => {
    const pointed = giraffeAt(21);
    const tucked = giraffeAt(22);
    const { width } = bounds(pointed);
    expect(extreme(tucked, "x", -1).x).toBeGreaterThan(extreme(pointed, "x", -1).x + width * 0.02);
    const tail = extreme(pointed, "x");
    expect(foldSamples.some(t => vertices(giraffeAt(21 + t)).some(p =>
      p.y > tail.y && Math.abs(p.z) > width * 0.01))).toBe(true);
    expect(pointed.hinges.some(([a, b]) => [0.25, 0.75].every(t => {
      const { x, y } = a.clone().lerp(b, t);
      const [left] = extent(spansAt(tucked, y).flat());
      return Math.abs(left - x) < width * 0.001;
    }))).toBe(true);
  });

  it("keeps the tucked snout connected by shared edges in the downloaded model", () => {
    const { faces_vertices: faces } = giraffeModel;
    const neighbors = new Map<string, number[]>();
    faces.forEach((face, i) => face.forEach((a, j) => {
      const b = face[(j + 1) % face.length];
      const edge = a < b ? `${a}:${b}` : `${b}:${a}`;
      if (!neighbors.has(edge)) neighbors.set(edge, []);
      neighbors.get(edge)!.push(i);
    }));
    const connected = new Set([0]);
    for (const i of connected) {
      for (const sharing of neighbors.values()) {
        if (sharing.includes(i)) sharing.forEach(other => connected.add(other));
      }
    }
    expect(connected.size).toBe(faces.length);
  });

  it("raises the tail in step 23, restores it after the precrease, then crimps it down", () => {
    const rearCorner = giraffeAt(22);
    const raised = giraffeAt(23);
    const reopened = giraffeAt(24);
    const tailHeight = (pose: PaperPose) => {
      const { bottom, height } = bounds(pose);
      return (extreme(pose, "x").y - bottom) / height;
    };
    expect(tailHeight(raised)).toBeGreaterThan(tailHeight(rearCorner));
    expectSameOutline(raised, reopened);
    expect(tailHeight(giraffeAt(25))).toBeLessThan(tailHeight(reopened));
    for (const step of [23, 24, 25]) {
      const start = giraffeAt(step - 1);
      const rear = (extreme(start, "x").x + extreme(start, "x", -1).x) / 2;
      const { width } = bounds(start);
      expect(foldSamples.some(t => vertices(giraffeAt(step - 1 + t)).some(p =>
        p.x > rear && Math.abs(p.z) > width * 0.01))).toBe(true);
    }
  });
});
