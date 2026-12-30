import { Quaternion, Vector3 } from "three";
import type { Edge, PaperPose } from "./lessons";

export type Panel = PaperPose["panels"][number];
export type Layers = Omit<PaperPose, "crease" | "hinges"> & { creases: Edge[] };

const point = (x: number, y: number) => new Vector3(x, y, 0);
const top = point(0, 1), bottom = point(0, -1);
const up = new Vector3(0, 0, 1), ochre = new Vector3(0, 0, -1);
const vertical: Edge = [bottom, top];
const face = (normal: Vector3, ...vertices: Vector3[]): Panel => ({ vertices, normal });
const sides = [-1, 1] as const;

function alongTop(angle: number) {
  const slope = Math.tan(angle);
  return 2 * slope / (1 + slope);
}

// These bisectors bring the two lower edges, then their creases, to the centerline.
const earlyX = alongTop(Math.PI / 8), shoulderX = alongTop(Math.PI / 16);
const bow = point(0, Math.hypot(earlyX, 2 - earlyX) - 1);
const waist = point(0, 0.114);
const wideX = Math.SQRT2 * Math.sin(Math.PI / 8), wideY = Math.SQRT2 * Math.cos(Math.PI / 8) - 1;
// Steps 11 and 12 bisect the angles at the wide corner and bottom tip respectively.
const shallowAngle = (Math.atan2(wideY - waist.y, wideX) + 3 * Math.PI / 8) / 2;
const lower = point(0, wideY - wideX * Math.tan(shallowAngle));
const pivotX = (lower.y - bottom.y) / (1 / Math.tan(Math.PI / 16) - Math.tan(shallowAngle));
const sidesOfPaper = sides.map(sign => {
  const tip = point(sign, 0), old = point(sign * earlyX, 1 - earlyX);
  const shoulder = point(sign * shoulderX, 1 - shoulderX), wide = point(sign * wideX, wideY);
  const oldHinge: Edge = [bottom, old], shoulderHinge: Edge = [bottom, shoulder];
  const toeX = (bow.y + 1) / ((shoulder.y + 1) / shoulderX - (wideY - bow.y) / wideX);
  const toe = point(sign * toeX, -1 + (shoulder.y + 1) * toeX / shoulderX);
  const pivot = lower.clone().lerp(wide, pivotX / wideX);
  return { sign, tip, old, shoulder, wide, pivot, toe, oldHinge, shoulderHinge,
    middle: face(ochre, bottom, toe, shoulder, bow), front: face(up, bottom, bow, wide),
    angled: [wide, waist] as Edge, shallow: [wide, lower] as Edge, steep: [pivot, bottom] as Edge };
});
const [left, right] = sidesOfPaper;
const oldHinges = sidesOfPaper.map(side => side.oldHinge);
const diamond = (normal: Vector3) => face(normal, top, left.tip, bottom, right.tip);
const initial: Layers = { panels: [diamond(ochre)], creases: [] };
const diagonal = { ...initial, creases: [vertical] };
const afterEdges = { ...initial, creases: [vertical, ...oldHinges] };
const whiteDiamond = { ...afterEdges, panels: [diamond(up)] };

function rotation([a, b]: Edge, angle: number) {
  return new Quaternion().setFromAxisAngle(b.clone().sub(a).normalize(), angle);
}

function spin(hinge: Edge, turn: Quaternion) {
  const pivot = hinge[0];
  const at = (p: Vector3) => p.clone().sub(pivot).applyQuaternion(turn).add(pivot);
  return {
    at,
    panel: (panel: Panel): Panel => ({ ...panel, vertices: panel.vertices.map(at), normal: panel.normal.clone().applyQuaternion(turn) }),
    edge: ([a, b]: Edge): Edge => [at(a), at(b)],
  };
}

const creaseAngle = (progress: number) => Math.PI * (1 - Math.abs(2 * progress - 1));
const addCreases = (pose: Layers, ...edges: Edge[]) => ({ ...pose, creases: [...pose.creases, ...edges] });

const openBase = face(up, top, left.shoulder, bottom, right.shoulder);
const front: Layers = {
  panels: [openBase, left.middle, right.middle, left.front, right.front],
  creases: [vertical],
};
const rightTop: Edge = [bow, right.shoulder], leftTop: Edge = [left.shoulder, bow];
const across: Edge = [left.shoulder, right.shoulder];
const markedFront = addCreases(front, rightTop, leftTop);

function turnOver(pose: Layers, progress: number): Layers {
  const turn = rotation(vertical, Math.PI * progress);
  const { panel, edge } = spin(vertical, turn);
  const panels = pose.panels.map(panel);
  // Until the flip lands, the renderer uses the original stack's moving normal.
  return { panels, creases: pose.creases.map(edge), layerNormal: up.clone().applyQuaternion(turn) };
}

const back: Layers = {
  panels: [left.front, right.front, left.middle, right.middle, openBase].map(({ vertices, normal }) => ({
    vertices: vertices.map(({ x, y }) => point(-x, y)), normal: normal === up ? ochre : up,
  })),
  creases: markedFront.creases,
};
const backRight = addCreases(back, right.angled);
const backBoth = addCreases(backRight, left.angled);
const backHorizontal = addCreases(backBoth, across);
const frontHorizontal = addCreases(markedFront, left.angled, right.angled, across);
const frontShallow = addCreases(frontHorizontal, left.shallow);
const frontLeft = addCreases(frontShallow, left.steep);
const frontRightShallow = addCreases(frontLeft, right.shallow);
const terminal = addCreases(frontRightShallow, right.steep);

function diagonalAt(progress: number): Layers {
  const moving = spin(vertical, rotation(vertical, creaseAngle(progress)));
  return { ...initial, panels: [face(ochre, top, bottom, right.tip), moving.panel(face(ochre, top, left.tip, bottom))] };
}

function edgesAt(progress: number): Layers {
  const angle = creaseAngle(progress);
  return { ...diagonal, panels: [face(ochre, top, left.old, bottom, right.old), ...sidesOfPaper.map(side => {
    const moving = spin(side.oldHinge, rotation(side.oldHinge, -side.sign * angle));
    return moving.panel(face(ochre, bottom, side.old, side.tip));
  })] };
}

function accordionAt(progress: number): Layers {
  const angle = Math.PI * progress;
  const middle: Panel[] = [], outside: Panel[] = [];
  for (const side of sidesOfPaper) {
    const shoulder = rotation(side.shoulderHinge, -side.sign * angle);
    middle.push(spin(side.shoulderHinge, shoulder).panel(face(up, bottom, side.shoulder, side.old)));
    // Both folds pivot at the bottom tip. The old crease counterfolds within the new fold.
    const accordion = shoulder.multiply(rotation(side.oldHinge, side.sign * angle));
    outside.push(spin(side.shoulderHinge, accordion).panel(face(up, bottom, side.old, side.tip)));
  }
  return { panels: [openBase, ...middle, ...outside], creases: [vertical] };
}

function precrease(pose: Layers, hinge: Edge, flap?: typeof left) {
  const [a, b] = hinge;
  function divide(vertices: Vector3[], closed: boolean) {
    const distance = (p: Vector3) => {
      const value = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
      return Math.abs(value) < 1e-8 ? 0 : value;
    };
    const d = vertices.map(distance);
    if (d.every(value => value <= 0)) return [vertices, []];
    if (d.every(value => value >= 0)) return [[], vertices];
    const fixed: Vector3[] = [], moving: Vector3[] = [];
    for (let i = 0; i < vertices.length; i++) {
      if (i || closed) {
        const previous = (i + vertices.length - 1) % vertices.length;
        if (d[i] * d[previous] < 0) {
          const intersection = vertices[previous].clone().lerp(vertices[i], d[previous] / (d[previous] - d[i]));
          fixed.push(intersection);
          moving.push(intersection);
        }
      }
      if (d[i] <= 0) fixed.push(vertices[i]);
      if (d[i] >= 0) moving.push(vertices[i]);
    }
    return [fixed, moving];
  }

  const fixed: Panel[] = [], moving: Panel[] = [];
  for (const panel of pose.panels) {
    if (flap && panel !== flap.front) fixed.push(panel);
    else {
      const [stay, lift] = divide(panel.vertices, true);
      if (stay.length) fixed.push({ ...panel, vertices: stay });
      if (lift.length) moving.push({ ...panel, vertices: lift });
    }
  }
  const stationaryCreases: Edge[] = [], raisedCreases: Edge[] = [];
  for (const crease of pose.creases) {
    if (flap && crease[0] !== flap.wide && crease[0] !== flap.pivot) stationaryCreases.push(crease);
    else {
      const [stay, lift] = divide(crease, false);
      if (stay.length === 2) stationaryCreases.push([stay[0], stay[1]]);
      if (lift.length === 2) raisedCreases.push([lift[0], lift[1]]);
    }
  }

  // A partial crease uses the extended hinge while lifting but only marks the specified segment at rest.
  const landed = moving.reverse();
  return (progress: number): Layers => {
    if (progress === 0 || progress === 1) return pose;
    const turn = rotation(hinge, creaseAngle(progress));
    const { panel, edge } = spin(hinge, turn);
    const panels = [...fixed, ...landed.map(panel)];
    return {
      panels,
      creases: stationaryCreases,
      movingStacks: [{
        start: fixed.length, end: panels.length, topNormal: up.clone().applyQuaternion(turn),
        creases: raisedCreases.map(edge),
      }],
    };
  };
}

const leftShallow: Edge = [lower, left.wide], rightShallow: Edge = right.shallow;
const leftSteep: Edge = [bottom, left.pivot], rightSteep: Edge = right.steep;
const foldLeftTop = precrease(addCreases(front, rightTop), leftTop);
const foldRightShallow = precrease(frontLeft, rightShallow, right);
const foldRightSteep = precrease(frontRightShallow, rightSteep, right);
const rests = [initial, diagonal, afterEdges, whiteDiamond, front, addCreases(front, rightTop), back, backRight,
  backBoth, backHorizontal, frontHorizontal, frontShallow, frontLeft, terminal];
const guides: Edge[][] = [
  [vertical], oldHinges, [], [...sidesOfPaper.map(side => side.shoulderHinge), ...oldHinges],
  [rightTop], [leftTop], [right.angled], [left.angled], [across], [], [left.shallow], [left.steep], [right.shallow, right.steep], [],
];
const moves = [
  diagonalAt, edgesAt, (p: number) => turnOver(afterEdges, p), accordionAt,
  precrease(front, rightTop),
  (p: number) => p < 2 / 3 ? foldLeftTop(p * 1.5) : turnOver(markedFront, 3 * p - 2),
  precrease(back, [waist, right.wide]), precrease(backRight, left.angled), precrease(backBoth, across),
  (p: number) => turnOver(backHorizontal, p), precrease(frontHorizontal, leftShallow, left),
  precrease(frontShallow, leftSteep, left),
  (p: number) => p < 0.5 ? foldRightShallow(p * 2) : foldRightSteep(2 * p - 1),
];

export { face, point, rotation, spin, sidesOfPaper, up, ochre, top, bottom, bow, waist, creaseAngle };

export function giraffeBaseAt(position: number): PaperPose {
  const index = Math.floor(position), progress = position - index;
  const pose = progress ? moves[index](progress) : rests[index];
  return { ...pose, crease: null, hinges: progress ? [] : guides[index] };
}
