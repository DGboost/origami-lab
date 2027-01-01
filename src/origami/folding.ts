import { Quaternion, Vector3 } from "three";
import { heartPattern } from "./heartPattern";
import type { Edge, PaperPose } from "./lessons";

type Panel = PaperPose["panels"][number] & { source: Vector3[] };
export type Layer = Panel & { tags: string[] };
const up = new Vector3(0, 0, 1);
const epsilon = 1e-8;
export const line = (x: number, y: number, u: number, v: number): Edge => [new Vector3(x, y), new Vector3(u, v)];

// Keep each cut in both the current view and the original sheet for the FOLD export.
export function split<T extends Panel>(layer: T, [a, b]: Edge, fixed: T[], moving: T[]) {
  const { vertices, source } = layer;
  const distances = vertices.map(p => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
  if (distances.every(d => d <= epsilon)) {
    fixed.push(layer);
    return;
  }
  if (distances.every(d => d >= -epsilon)) {
    moving.push(layer);
    return;
  }
  const left: T = { ...layer, vertices: [], source: [] };
  const right: T = { ...layer, vertices: [], source: [] };
  for (let i = 0; i < vertices.length; i++) {
    const j = (i + 1) % vertices.length;
    const d = distances[i], next = distances[j];
    if (d >= -epsilon) {
      left.vertices.push(vertices[i]);
      left.source.push(source[i]);
    }
    if (d <= epsilon) {
      right.vertices.push(vertices[i]);
      right.source.push(source[i]);
    }
    if ((d > epsilon && next < -epsilon) || (d < -epsilon && next > epsilon)) {
      const t = d / (d - next);
      const cut = vertices[i].clone().lerp(vertices[j], t);
      const original = source[i].clone().lerp(source[j], t);
      left.vertices.push(cut);
      right.vertices.push(cut);
      left.source.push(original);
      right.source.push(original);
    }
  }
  fixed.push(right);
  moving.push(left);
}

export function rotatePanels<T extends Panel>(layers: T[], origin: Vector3, rotation: Quaternion): T[] {
  return layers.map(layer => ({
    ...layer,
    normal: layer.normal.clone().applyQuaternion(rotation),
    vertices: layer.vertices.map(p => p.clone().sub(origin).applyQuaternion(rotation).add(origin)),
  }));
}

const rotation = (axis: Vector3, degrees: number) => new Quaternion().setFromAxisAngle(axis, degrees * Math.PI / 180);
export function turn(layers: Layer[], [a, b]: Edge, degrees: number) {
  return rotatePanels(layers, a, rotation(b.clone().sub(a).normalize(), degrees));
}

type Options = {
  angle?: number;
  mark?: boolean;
  select?: (layer: Layer, index: number, layers: Layer[]) => boolean;
  tag?: string;
  tuck?: boolean;
};
type Fold = Options & { edge: Edge };
type Motion = { hinges: Edge[]; at: (t: number) => Layer[] };
type Frame = Pick<PaperPose, "movingStacks" | "layerNormal"> & { panels: Layer[] };
type Move = { hinges: Edge[]; frame: (t: number) => Frame; end: Layer[] };
type Action = Fold | ((layers: Layer[]) => Move);
type Step = { instruction: string; checkpoint: string; actions: Action[] };

// Lift the paper on the left of a directed line. Negative angles fold away.
export function fold(x: number, y: number, u: number, v: number, options?: Options): Fold {
  return { edge: line(x, y, u, v), ...options };
}

function hinge(layers: Layer[], origin: Vector3, axis: Vector3): Edge[] {
  let lo = Infinity, hi = -Infinity;
  for (const layer of layers) for (const p of layer.vertices) {
    const x = p.x - origin.x, y = p.y - origin.y;
    if (Math.abs(x * axis.y - y * axis.x) > epsilon) continue;
    const distance = x * axis.x + y * axis.y;
    lo = Math.min(lo, distance);
    hi = Math.max(hi, distance);
  }
  return hi > lo + epsilon ? [[origin.clone().addScaledVector(axis, lo), origin.clone().addScaledVector(axis, hi)]] : [];
}

export function together(...folds: Fold[]) {
  return (layers: Layer[]): Move => {
    let rest = layers;
    const hinges: Edge[] = [];
    // An unfolded flap goes back between the same layers, even after several cuts.
    const order = folds.every(f => f.mark) ? new Map(layers.map((layer, i) => [layer, i])) : null;
    const groups = folds.map(({ edge, angle = 180, mark, select, tag, tuck }) => {
      const fixed: Layer[] = [], moving: Layer[] = [];
      rest.forEach((layer, i) => {
        if (select && !select(layer, i, rest)) {
          fixed.push(layer);
          return;
        }
        const before = moving.length, stationary = fixed.length;
        split(layer, edge, fixed, moving);
        if (moving.length > before) {
          const flap = moving[before];
          if (tag) moving[before] = { ...flap, tags: [...flap.tags, tag] };
          if (order) {
            order.set(moving[before], order.get(layer)!);
            if (fixed.length > stationary) order.set(fixed[stationary], order.get(layer)!);
          }
        }
      });
      rest = fixed;
      const [origin, end] = edge;
      const axis = end.clone().sub(origin).normalize();
      hinges.push(...hinge(moving, origin, axis));
      return { panels: moving.reverse(), origin, axis, angle, mark, below: (angle < 0) !== !!tuck };
    });
    const frame = (t: number): Frame => {
      const panels: Layer[] = [];
      const movingStacks: NonNullable<PaperPose["movingStacks"]> = [];
      for (const below of [true, false]) {
        if (!below) panels.push(...rest);
        for (const group of groups) {
          if (group.below !== below || !group.panels.length) continue;
          const progress = group.mark ? 1 - Math.abs(2 * t - 1) : t;
          const q = rotation(group.axis, group.angle * progress);
          const start = panels.length;
          const flaps = rotatePanels(group.panels, group.origin, q);
          const topNormal = up.clone().applyQuaternion(q);
          if (t === 1 && topNormal.z > 0) flaps.reverse();
          panels.push(...flaps);
          if (flaps.length > 1 && t !== 1) movingStacks.push({ start, end: panels.length, topNormal });
        }
      }
      return { panels, movingStacks };
    };
    const end = order
      ? rest.concat(...groups.map(group => group.panels)).sort((a, b) => order.get(a)! - order.get(b)!)
      : frame(1).panels;
    return { hinges, frame, end };
  };
}

function orient(axis: Vector3, degrees: number) {
  return (layers: Layer[]): Move => {
    const origin = new Vector3();
    const frame = (t: number) => {
      const q = rotation(axis, degrees * t);
      return { panels: rotatePanels(layers, origin, q), layerNormal: up.clone().applyQuaternion(q) };
    };
    const end = frame(1).panels;
    if (axis !== up) end.reverse();
    return { hinges: [], frame, end };
  };
}

export const rotate = (degrees: number) => orient(up, degrees);
export const flip = (axis: "x" | "y") => orient(new Vector3(axis === "x" ? 1 : 0, axis === "y" ? 1 : 0), 180);

export function custom(build: (layers: Layer[]) => Motion) {
  return (layers: Layer[]): Move => {
    const { hinges, at } = build(layers);
    return { hinges, frame: t => ({ panels: at(t) }), end: at(1) };
  };
}

export function step(instruction: string, checkpoint: string, ...actions: Action[]): Step {
  return { instruction, checkpoint, actions };
}

export function foldPaper(shape: "diamond" | "square", side: "white" | "color" | "both", steps: Step[]) {
  const square = shape === "square" ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const vertices = square.map(([x, y]) => new Vector3(x, y));
  let layers: Layer[] = [{ vertices, source: vertices, normal: new Vector3(0, 0, side === "color" ? -1 : 1),
    doubleSided: side === "both", tags: [] }];
  const rests = [layers];
  const moves = steps.map(({ actions }) => {
    const sequence = actions.map(action => {
      const move = (typeof action === "function" ? action : together(action))(layers);
      layers = move.end;
      return move;
    });
    rests.push(layers);
    return sequence;
  });
  const pattern = heartPattern(layers.map(layer => layer.source));
  function pose(position: number): PaperPose {
    const i = Math.floor(position);
    const sequence = moves[i];
    if (position === i) return { panels: rests[i], crease: null, hinges: sequence?.[0].hinges ?? [] };
    const progress = (position - i) * sequence.length;
    const index = Math.floor(progress);
    return { ...sequence[index].frame(progress - index), crease: null, hinges: [] };
  }
  return { steps, pose, pattern };
}
