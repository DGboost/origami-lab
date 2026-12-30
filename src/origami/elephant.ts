import { Quaternion, Vector3 } from "three";
import { heartPattern } from "./heartPattern";
import type { Edge, PaperPose } from "./lessons";

// Folding sequence: https://origami.me/elephant/ . Coordinates are in the flat sheet's frame.
export const elephantSteps = [
  { instruction: "마름모 모양으로 놓고 세로 대각선을 접었다 펼쳐요.", checkpoint: "가운데에 세로 접은 선이 생겼어요." },
  { instruction: "위쪽 두 변을 가운데 선에 맞춰 접고 종이를 뒤집어요.", checkpoint: "색깔 면이 위로 오는 연 모양이 됐어요." },
  { instruction: "맨 위 꼭짓점을 아래 꼭짓점에 맞춰 접어요.", checkpoint: "아래로 뾰족한 오각형이 됐어요." },
  { instruction: "위쪽 겹의 아래 꼭짓점을 점선을 따라 위로 접어요.", checkpoint: "위로 길게 솟은 날개가 생겼어요." },
  { instruction: "모델을 좌우로 뒤집어요.", checkpoint: "아래쪽에 흰 삼각형이 보여요." },
  { instruction: "아래 꼭짓점을 흰 면과 색 면이 만나는 곳까지 올려 접어요.", checkpoint: "아래가 평평해지고 삼각형이 포개졌어요." },
  { instruction: "오른쪽 절반을 왼쪽으로 접고 시계 반대 방향으로 90도 돌려요.", checkpoint: "긴 삼각형이 왼쪽을 향해요." },
  { instruction: "머리 부분을 아래로 살짝 오른쪽으로 밀며 스위블 접기해요.", checkpoint: "머리가 비스듬히 아래를 향해요." },
  { instruction: "머리 끝을 안쪽으로 뒤집어 접어 코를 만들어요.", checkpoint: "코가 아래로 길게 늘어졌어요." },
  { instruction: "코를 한 번 더 안쪽으로 뒤집어 접어 모양을 잡아요.", checkpoint: "코가 왼쪽으로 꺾여 들렸어요." },
  { instruction: "코 끝을 한 번 더 안쪽으로 접어 납작하게 다듬어요.", checkpoint: "코끼리 완성!" },
] as const;

const S2 = Math.SQRT2;
const b = S2 - 1;
const a = 2 - S2;
const inv = Math.SQRT1_2;
const c = -1 / 8;
const e = b * (1 + c);
const h = 1 + 2 * c;
const d = 1 - inv;

const up = new Vector3(0, 0, 1);
const zAxis = new Vector3(0, 0, 1);
const yAxis = new Vector3(0, 1, 0);
const P = (x: number, y: number) => new Vector3(x, y, 0);
const edge = (x: number, y: number, u: number, v: number): Edge => [P(x, y), P(u, v)];

const T = P(0, 1), L = P(-1, 0), B = P(0, -1), R = P(1, 0);
const Hl = P(-a, -b), Hr = P(a, -b);
const B0 = P(-c, 0);
const B1 = P(-c, -e);
const P0 = P(0, -b);
const Q = P(0.08, -b - ((a - b) / b) * 0.08);
const T1 = P(0.02, 0);
const T2 = P(0.06, 0);
const epsilon = 1e-8;

function intersectLines(firstStart: Vector3, firstEnd: Vector3, secondStart: Vector3, secondEnd: Vector3) {
  const first = firstEnd.clone().sub(firstStart);
  const second = secondEnd.clone().sub(secondStart);
  const denominator = first.x * second.y - first.y * second.x;
  const t = ((secondStart.x - firstStart.x) * second.y - (secondStart.y - firstStart.y) * second.x) / denominator;
  return firstStart.clone().add(first.multiplyScalar(t));
}

// Swivel pleat chords on the rest-7 wedge: L1 fixes the seam, M2 separates the pleat.
const U1 = intersectLines(Q, T1, P0, B1);
const U2 = intersectLines(Q, T2, P0, B1);
const L1: Edge = [T1.clone(), U1.clone()];
const M2: Edge = [T2.clone(), U2.clone()];

type Region = "fixed" | "pleat" | "rotated";
type Layer = { vertices: Vector3[]; source: Vector3[]; normal: Vector3; tags: string[]; region?: Region };
type MovingStacks = NonNullable<PaperPose["movingStacks"]>;
type State = { layers: Layer[]; layerNormal?: Vector3; movingStacks?: MovingStacks };

function copyLayer(layer: Layer, vertices: Vector3[], normal: Vector3): Layer {
  return {
    vertices, source: layer.source, normal, tags: layer.tags.slice(),
    ...(layer.region ? { region: layer.region } : {}),
  };
}

function sideOf([start, end]: Edge, v: Vector3) {
  return (end.x - start.x) * (v.y - start.y) - (end.y - start.y) * (v.x - start.x);
}

// Cut one layer along a directed hinge; `side` picks which side of the line moves.
function splitLayer(layer: Layer, hinge: Edge, side: number, fixed: Layer[], moving: Layer[]) {
  const { vertices, source } = layer;
  const distances = vertices.map(v => side * sideOf(hinge, v));
  if (distances.every(value => value <= epsilon)) {
    fixed.push(layer);
    return;
  }
  if (distances.every(value => value >= -epsilon)) {
    moving.push(layer);
    return;
  }
  const stay: Layer = {
    vertices: [], source: [], normal: layer.normal.clone(), tags: layer.tags.slice(),
    ...(layer.region ? { region: layer.region } : {}),
  };
  const lift: Layer = {
    vertices: [], source: [], normal: layer.normal.clone(), tags: layer.tags.slice(),
    ...(layer.region ? { region: layer.region } : {}),
  };
  for (let i = 0; i < vertices.length; i++) {
    const j = (i + 1) % vertices.length;
    const current = distances[i], next = distances[j];
    if (current >= -epsilon) {
      lift.vertices.push(vertices[i]);
      lift.source.push(source[i]);
    }
    if (current <= epsilon) {
      stay.vertices.push(vertices[i]);
      stay.source.push(source[i]);
    }
    if ((current > epsilon && next < -epsilon) || (current < -epsilon && next > epsilon)) {
      const t = current / (current - next);
      const cut = vertices[i].clone().lerp(vertices[j], t);
      const original = source[i].clone().lerp(source[j], t);
      lift.vertices.push(cut);
      stay.vertices.push(cut);
      lift.source.push(original);
      stay.source.push(original);
    }
  }
  fixed.push(stay);
  moving.push(lift);
}

function splitAll(layers: Layer[], hinge: Edge, side: number) {
  const fixed: Layer[] = [], moving: Layer[] = [];
  for (const layer of layers) splitLayer(layer, hinge, side, fixed, moving);
  return { fixed, moving };
}

function splitTagged(layers: Layer[], tag: string, hinge: Edge, side: number) {
  const fixed: Layer[] = [], moving: Layer[] = [];
  for (const layer of layers) {
    if (layer.tags.includes(tag)) splitLayer(layer, hinge, side, fixed, moving);
    else fixed.push(layer);
  }
  return { fixed, moving };
}

function turnAbout(hinge: Edge, angle: number) {
  const [start, end] = hinge;
  const axis = end.clone().sub(start).normalize();
  return new Quaternion().setFromAxisAngle(axis, angle);
}

function rotateLayers(layers: Layer[], hinge: Edge, angle: number) {
  const [start] = hinge;
  const turn = turnAbout(hinge, angle);
  return {
    turn,
    layers: layers.map(layer => copyLayer(
      layer,
      layer.vertices.map(v => v.clone().sub(start).applyQuaternion(turn).add(start)),
      layer.normal.clone().applyQuaternion(turn),
    )),
  };
}

// Fold a moving block by 180° toward +z (`front`) or -z; it lands reversed on top.
function folded(fixed: Layer[], moving: Layer[], hinge: Edge, side: number, front: boolean, progress: number, tag?: string) {
  const reversed = moving.slice().reverse();
  const tagged = tag ? reversed.map(layer => ({ ...layer, tags: [...layer.tags, tag] })) : reversed;
  const { layers: rotated, turn } = rotateLayers(tagged, hinge, side * (front ? 1 : -1) * Math.PI * progress);
  const layers = [...fixed, ...rotated];
  const movingStacks: MovingStacks | undefined = rotated.length > 1
    ? [{ start: fixed.length, end: layers.length, topNormal: up.clone().applyQuaternion(turn) }]
    : undefined;
  return { layers, movingStacks, turn };
}

function turnOver(layers: Layer[], progress: number) {
  const turn = new Quaternion().setFromAxisAngle(yAxis, Math.PI * progress);
  return {
    turn,
    layers: layers.map(layer => copyLayer(
      layer,
      layer.vertices.map(v => v.clone().applyQuaternion(turn)),
      layer.normal.clone().applyQuaternion(turn),
    )),
  };
}

const rests: Layer[][] = [];
const moves: ((progress: number) => State)[] = [];

const sheet: Layer = {
  vertices: [T.clone(), L.clone(), B.clone(), R.clone()],
  source: [T.clone(), L.clone(), B.clone(), R.clone()],
  normal: up.clone(),
  tags: [],
};
rests[0] = [sheet];

// Step 1: fold and unfold the right half along the vertical diagonal.
const hinge1: Edge = [T.clone(), B.clone()];
{
  const { fixed, moving } = splitAll(rests[0], hinge1, 1);
  moves[0] = (t) => {
    const angle = Math.PI * (1 - Math.abs(2 * t - 1));
    const { layers } = rotateLayers(moving, hinge1, angle);
    return { layers: [...fixed, ...layers] };
  };
  rests[1] = [sheet];
}

// Step 2: bring both top corners to the centerline, then turn the kite over.
const hinge2Left: Edge = [T.clone(), Hl.clone()];
const hinge2Right: Edge = [T.clone(), Hr.clone()];
{
  const stayLeft: Layer[] = [], liftLeft: Layer[] = [];
  splitLayer(sheet, hinge2Left, -1, stayLeft, liftLeft);
  const stayRight: Layer[] = [], liftRight: Layer[] = [];
  splitLayer(stayLeft[0], hinge2Right, 1, stayRight, liftRight);
  const phase1 = (p: number) => {
    const { layers: left } = rotateLayers(liftLeft, hinge2Left, -Math.PI * p);
    const { layers: right } = rotateLayers(liftRight, hinge2Right, Math.PI * p);
    return [...stayRight, ...left, ...right];
  };
  moves[1] = (t) => {
    if (t <= 0.7) return { layers: phase1(Math.min(1, t / 0.7)) };
    const { layers, turn } = turnOver(phase1(1), (t - 0.7) / 0.3);
    return { layers, layerNormal: up.clone().applyQuaternion(turn) };
  };
  rests[2] = turnOver(phase1(1), 1).layers.slice().reverse();
}

// Step 3: fold the top corner down to the bottom corner, moving every layer.
const hinge3: Edge = edge(-b, 0, b, 0);
{
  const { fixed, moving } = splitAll(rests[2], hinge3, 1);
  moves[2] = (t) => {
    const { layers, movingStacks } = folded(fixed, moving, hinge3, 1, true, t, "top3");
    return { layers, movingStacks };
  };
  rests[3] = folded(fixed, moving, hinge3, 1, true, 1, "top3").layers;
}

// Step 4: lift only the lower part of the folded top layers to form the head flap.
const hinge4: Edge = edge(-e, c, e, c);
{
  const { fixed, moving } = splitTagged(rests[3], "top3", hinge4, -1);
  moves[3] = (t) => {
    const { layers, movingStacks } = folded(fixed, moving, hinge4, -1, true, t, "head");
    return { layers, movingStacks };
  };
  rests[4] = folded(fixed, moving, hinge4, -1, true, 1, "head").layers;
}

// Step 5: turn the whole model over.
moves[4] = (t) => {
  const { layers, turn } = turnOver(rests[4], t);
  return { layers, layerNormal: up.clone().applyQuaternion(turn) };
};
rests[5] = turnOver(rests[4], 1).layers.slice().reverse();

// Step 6: fold the bottom point up to the crease where white meets color.
const hinge6: Edge = edge(-d, -inv, d, -inv);
{
  const { fixed, moving } = splitAll(rests[5], hinge6, -1);
  moves[5] = (t) => ({ layers: folded(fixed, moving, hinge6, -1, true, t).layers });
  rests[6] = folded(fixed, moving, hinge6, -1, true, 1).layers;
}

// Step 7: fold the right half over the left, then turn the narrow shape 90° CCW.
const hinge7: Edge = edge(0, -inv, 0, h);
{
  const { fixed, moving } = splitAll(rests[6], hinge7, -1);
  const phaseA = (p: number) => folded(fixed, moving, hinge7, -1, true, p);
  const landed = phaseA(1).layers;
  const phaseB = (q: number) => {
    const turn = new Quaternion().setFromAxisAngle(zAxis, (Math.PI / 2) * q);
    return landed.map(layer => copyLayer(
      layer,
      layer.vertices.map(v => v.clone().applyQuaternion(turn)),
      layer.normal.clone().applyQuaternion(turn),
    ));
  };
  moves[6] = (t) => {
    if (t <= 0.65) {
      const { layers, movingStacks } = phaseA(t / 0.65);
      return { layers, movingStacks };
    }
    return { layers: phaseB((t - 0.65) / 0.35) };
  };
  rests[7] = phaseB(1);
}

// Step 8: swivel pleat the 4 wedge panels. Fixed stays, pleat rotates about L1, and the
// rotated wedges plus the head rotate about M2 then L1 so every shared seam stays coincident.
const wedgeIndices = rests[7].flatMap((layer, index) =>
  layer.tags.includes("top3") && !layer.tags.includes("head") ? [index] : []);
const headIndices = rests[7].flatMap((layer, index) =>
  layer.tags.includes("head") ? [index] : []);
const wedgePieces = wedgeIndices.map(index => {
  const layer = rests[7][index];
  const stayL1: Layer[] = [], liftL1: Layer[] = [];
  splitLayer(layer, L1, sideOf(L1, B0) > 0 ? 1 : -1, stayL1, liftL1);
  const stayM2: Layer[] = [], liftM2: Layer[] = [];
  splitLayer(liftL1[0], M2, sideOf(M2, B0) > 0 ? 1 : -1, stayM2, liftM2);
  return {
    fixed: { ...stayL1[0], region: "fixed" as const },
    pleat: { ...stayM2[0], region: "pleat" as const },
    rotated: { ...liftM2[0], region: "rotated" as const },
  };
});
const fixedWedges = wedgePieces.map(piece => piece.fixed);
const pleatWedges = wedgePieces.map(piece => piece.pleat).reverse();
const rotatedWedges = wedgePieces.map(piece => piece.rotated);
const bodyLayers = rests[7].filter((_, index) => !wedgeIndices.includes(index) && !headIndices.includes(index));
const headLayers = headIndices.map(index => rests[7][index]);

const swivelQ = Q;
const swivelTheta = 2 * (
  Math.atan2(T1.y - Q.y, T1.x - Q.x) - Math.atan2(T2.y - Q.y, T2.x - Q.x)
);
const swivelPoint = (point: Vector3) =>
  point.clone().sub(swivelQ).applyAxisAngle(zAxis, swivelTheta).add(swivelQ);

moves[7] = (t) => {
  const qL1 = turnAbout(L1, Math.PI * t);
  const qM2 = turnAbout(M2, -Math.PI * t);
  const qQ2 = qL1.clone().multiply(qM2);
  const pleatLayers = rotateLayers(pleatWedges, L1, Math.PI * t).layers;
  const aboutM2 = rotateLayers([...rotatedWedges, ...headLayers], M2, -Math.PI * t).layers;
  const rotatedLayers = rotateLayers(aboutM2, L1, Math.PI * t).layers;
  const pleatStart = fixedWedges.length;
  const bodyStart = pleatStart + pleatLayers.length;
  const rotatedStart = bodyStart + bodyLayers.length;
  return {
    layers: [...fixedWedges, ...pleatLayers, ...bodyLayers, ...rotatedLayers],
    movingStacks: [
      {
        start: pleatStart,
        end: bodyStart,
        topNormal: up.clone().applyQuaternion(qL1),
      },
      {
        start: rotatedStart,
        end: rotatedStart + rotatedLayers.length,
        topNormal: up.clone().applyQuaternion(qQ2).negate(),
      },
    ],
  };
};
rests[8] = moves[7](1).layers;

// Rest 8 head triangle, then the three inside reverse folds that form the trunk.
const A2 = swivelPoint(P(-h, 0));
const B0p = swivelPoint(B0);
const B1p = swivelPoint(B1);
const U = A2.clone().lerp(B0p, 0.6);
const V = A2.clone().lerp(B1p, 0.35);
const reflect = (point: Vector3, [start, end]: Edge) =>
  point.clone().sub(start).applyAxisAngle(end.clone().sub(start).normalize(), Math.PI).add(start);

const hinge9: Edge = [U.clone(), V.clone()];
const side9 = sideOf(hinge9, A2) > 0 ? 1 : -1;
{
  const { fixed, moving } = splitTagged(rests[8], "head", hinge9, side9);
  moves[8] = (t) => {
    const { layers, movingStacks } = folded(fixed, moving, hinge9, side9, false, t, "trunk");
    return { layers, movingStacks };
  };
  rests[9] = folded(fixed, moving, hinge9, side9, false, 1, "trunk").layers;
}

const trunkTip = reflect(A2, hinge9);
const W1 = trunkTip.clone().lerp(U, 0.6);
const W2 = trunkTip.clone().lerp(V, 0.6);
const hinge10: Edge = [W1.clone(), W2.clone()];
const side10 = sideOf(hinge10, trunkTip) > 0 ? 1 : -1;
{
  const { fixed, moving } = splitTagged(rests[9], "trunk", hinge10, side10);
  moves[9] = (t) => {
    const { layers, movingStacks } = folded(fixed, moving, hinge10, side10, false, t, "trunk2");
    return { layers, movingStacks };
  };
  rests[10] = folded(fixed, moving, hinge10, side10, false, 1, "trunk2").layers;
}

const trunkTip2 = reflect(trunkTip, hinge10);
const W3 = trunkTip2.clone().lerp(W1, 0.4);
const W4 = trunkTip2.clone().lerp(W2, 0.4);
const hinge11: Edge = [W3.clone(), W4.clone()];
const side11 = sideOf(hinge11, trunkTip2) > 0 ? 1 : -1;
{
  const { fixed, moving } = splitTagged(rests[10], "trunk2", hinge11, side11);
  moves[10] = (t) => {
    const { layers, movingStacks } = folded(fixed, moving, hinge11, side11, false, t, "trunk3");
    return { layers, movingStacks };
  };
  rests[11] = folded(fixed, moving, hinge11, side11, false, 1, "trunk3").layers;
}

const guides: Edge[][] = [
  [[T.clone(), B.clone()]],
  [[T.clone(), Hl.clone()], [T.clone(), Hr.clone()]],
  [edge(-b, 0, b, 0)],
  [edge(-e, c, e, c)],
  [],
  [edge(-d, -inv, d, -inv)],
  [edge(0, -inv, 0, h)],
  [[T1.clone(), U1.clone()]],
  [[U.clone(), V.clone()]],
  [[W1.clone(), W2.clone()]],
  [[W3.clone(), W4.clone()]],
  [],
];

export const elephantPatternData = heartPattern(rests[elephantSteps.length].map(layer => layer.source));

function toPose(layers: Layer[], hinges: Edge[], layerNormal?: Vector3, movingStacks?: MovingStacks): PaperPose {
  return {
    panels: layers.map(layer => ({
      vertices: layer.vertices.map(v => v.clone()),
      normal: layer.normal.clone(),
    })),
    crease: null,
    hinges: hinges.map(([start, end]) => [start.clone(), end.clone()] as Edge),
    ...(layerNormal ? { layerNormal: layerNormal.clone() } : {}),
    ...(movingStacks ? { movingStacks: movingStacks.map(stack => ({ ...stack, topNormal: stack.topNormal.clone() })) } : {}),
  };
}

export type ElephantSourcePanel = { vertices: Vector3[]; source: Vector3[] };

function stateAt(position: number): { state: State; hinges: Edge[] } {
  const clamped = Math.max(0, Math.min(elephantSteps.length, position));
  const index = Math.floor(clamped);
  const progress = clamped - index;
  if (!progress) return { state: { layers: rests[index] }, hinges: guides[index] };
  return { state: moves[index](progress), hinges: [] };
}

export function elephantAt(position: number): PaperPose {
  const { state, hinges } = stateAt(position);
  return toPose(state.layers, hinges, state.layerNormal, state.movingStacks);
}

export function elephantSourceAt(position: number): ElephantSourcePanel[] {
  const { state } = stateAt(position);
  return state.layers.map(layer => ({
    vertices: layer.vertices.map(vertex => vertex.clone()),
    source: layer.source.map(vertex => vertex.clone()),
  }));
}
