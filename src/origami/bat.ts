import { Quaternion, Vector3 } from "three";
import { heartPattern } from "./heartPattern";
import type { Edge, PaperPose } from "./lessons";

// Folding sequence: https://origami.me/bat/ (Sébastien Limet, 12 steps).
export const batSteps = [
  { instruction: "마름모로 놓고 위아래 꼭짓점을 살짝 어긋나게 ‘엇각 대각선’으로 아래 꼭짓점을 위로 접어요.", checkpoint: "위쪽에 높이가 살짝 다른 두 귀 끝이 생겼어요." },
  { instruction: "세로 가운데선을 따라 반으로 접었다 펼쳐요.", checkpoint: "가운데에 세로 접은 선이 생겼어요." },
  { instruction: "아래 변을 두 귀가 만나는 곳까지 올려 접어요.", checkpoint: "아래가 짧고 넓은 모양이 됐어요." },
  { instruction: "세로 중심선을 따라 오른쪽 절반을 왼쪽으로 접어요.", checkpoint: "폭이 절반으로 줄었어요." },
  { instruction: "접은 오른쪽 위 겹을 날개와 귀가 만나는 선을 따라 위로 접어 올려요.", checkpoint: "한쪽 날개가 위로 솟아 L자 모양이 됐어요." },
  { instruction: "솟은 날개의 아래 변을 세로 중심선 쪽으로 접어 날개를 좁혀요.", checkpoint: "날개가 반듯하게 좁아졌어요." },
  { instruction: "모델을 좌우로 뒤집어요.", checkpoint: "반대쪽 면이 위로 오고 날개가 왼쪽에 있어요." },
  { instruction: "다른 날개도 같은 방법으로 접어 올리고 좁혀요.", checkpoint: "두 날개가 모두 접혀 좁은 모양이 됐어요." },
  { instruction: "모델을 책 펴듯 조심히 벌려 가운데를 드러내요.", checkpoint: "두 날개가 좌우로 펼쳐진 V자 모양이 됐어요." },
  { instruction: "가운데 윗겹을 눌러 V자 점선을 따라 안쪽으로 접어 내려요.", checkpoint: "귀 사이의 가운데 날개가 아래로 접혔어요." },
  { instruction: "방금 접은 가운데 날개의 끝을 위로 뒤집어 접어요.", checkpoint: "가운데에 뾰족한 머리와 귀 모양이 솟았어요." },
  { instruction: "모델을 다시 오므려 접은 선을 다듬은 뒤 날개를 천천히 펼쳐요.", checkpoint: "박쥐 완성!" },
] as const;

const theta = Math.PI / 18;
const c = Math.cos(theta);
const s = Math.sin(theta);
const r = 1 / (c + s);
const h = 0.855;
const h2 = 0.92;
const epsilon = 1e-8;

const up = new Vector3(0, 0, 1);
const yAxis = new Vector3(0, 1, 0);
const zAxis = new Vector3(0, 0, 1);
const P = (x: number, y: number) => new Vector3(x, y, 0);
const edge = (x: number, y: number, u: number, v: number): Edge => [P(x, y), P(u, v)];

const T = P(0, 1), L = P(-1, 0), B = P(0, -1), R = P(1, 0);
const diagA = P(-c * r, -s * r), diagB = P(c * r, s * r);
const line1: Edge = [diagA.clone(), diagB.clone()];
const line2: Edge = [P(0, 1), P(0, -1)];
const line3: Edge = [P(-1, r / 2), P(1, r / 2)];
const lineX: Edge = [P(0, -1), P(0, 1)];
const F = P(0, r / 2);
const line10: Edge = [P(-1, r), P(1, r)];
const line11: Edge = [P(-1, h), P(1, h)];
const line12: Edge = [P(-1, h2), P(1, h2)];

type Layer = { vertices: Vector3[]; source: Vector3[]; normal: Vector3; tags: string[] };
type MovingStacks = NonNullable<PaperPose["movingStacks"]>;
type State = { layers: Layer[]; layerNormal?: Vector3; movingStacks?: MovingStacks };

function copyLayer(layer: Layer, vertices: Vector3[], normal: Vector3): Layer {
  return { vertices, source: layer.source, normal, tags: layer.tags.slice() };
}

function cloneLayers(layers: Layer[]) {
  return layers.map(layer => ({
    vertices: layer.vertices.map(vertex => vertex.clone()),
    source: layer.source.map(vertex => vertex.clone()),
    normal: layer.normal.clone(),
    tags: layer.tags.slice(),
  }));
}

function retag(layer: Layer, tags: string[]): Layer {
  return { ...layer, tags: tags.slice() };
}

function addTag(layer: Layer, tag: string): Layer {
  return { ...layer, tags: layer.tags.includes(tag) ? layer.tags.slice() : [...layer.tags, tag] };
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
  const stay: Layer = { vertices: [], source: [], normal: layer.normal.clone(), tags: layer.tags.slice() };
  const lift: Layer = { vertices: [], source: [], normal: layer.normal.clone(), tags: layer.tags.slice() };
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

function foldLayerGroups(fixed: Layer[], moving: Layer[], hinge: Edge, side: number, front: boolean, progress: number, tag?: string) {
  const reversed = moving.slice().reverse();
  const tagged = tag ? reversed.map(layer => addTag(layer, tag)) : reversed;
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

function rotateZ(layers: Layer[], angle: number) {
  const turn = new Quaternion().setFromAxisAngle(zAxis, angle);
  return layers.map(layer => copyLayer(
    layer,
    layer.vertices.map(v => v.clone().applyQuaternion(turn)),
    layer.normal.clone().applyQuaternion(turn),
  ));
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

// Step 1: fold the lower side up along the off-center diagonal, then turn the folded shape back.
{
  const { fixed, moving } = splitAll(rests[0], line1, -1);
  const folded = foldLayerGroups(fixed, moving, line1, -1, true, 1).layers;
  rests[1] = rotateZ(folded, -theta);
  moves[0] = (t) => {
    if (t <= 0.72) {
      const { layers, movingStacks } = foldLayerGroups(fixed, moving, line1, -1, true, t / 0.72);
      return { layers, movingStacks };
    }
    return { layers: rotateZ(folded, -theta * (t - 0.72) / 0.28) };
  };
}

// Step 2: fold and unfold the right half along the vertical centerline.
{
  const { fixed, moving } = splitAll(rests[1], line2, 1);
  const reversed = moving.slice().reverse();
  moves[1] = (t) => {
    const angle = Math.PI * (1 - Math.abs(2 * t - 1));
    const { layers: rotated, turn } = rotateLayers(reversed, line2, angle);
    const layers = [...fixed, ...rotated];
    const movingStacks: MovingStacks | undefined = rotated.length > 1
      ? [{ start: fixed.length, end: layers.length, topNormal: up.clone().applyQuaternion(turn) }]
      : undefined;
    return { layers, movingStacks };
  };
  rests[2] = cloneLayers(rests[1]);
}

// Step 3: bring the bottom edge up to the ear line.
{
  const { fixed, moving } = splitAll(rests[2], line3, -1);
  moves[2] = (t) => {
    const { layers, movingStacks } = foldLayerGroups(fixed, moving, line3, -1, true, t);
    return { layers, movingStacks };
  };
  rests[3] = foldLayerGroups(fixed, moving, line3, -1, true, 1).layers;
}

// Step 4: fold the right half over the left along the vertical centerline.
{
  const { fixed, moving } = splitAll(rests[3], lineX, -1);
  moves[3] = (t) => {
    const { layers, movingStacks } = foldLayerGroups(fixed, moving, lineX, -1, true, t);
    return { layers, movingStacks };
  };
  rests[4] = foldLayerGroups(fixed, moving, lineX, -1, true, 1).layers;
}

// Step 5: lift the top wing layers along the ear-wing line K-F.
const l1 = rests[4][1];
const earA = l1.vertices[0], earB = l1.vertices[1];
const earT = (r - earA.y) / (earB.y - earA.y);
const K = P(earA.x + earT * (earB.x - earA.x), r);
const K2 = P(-K.x, r);
const KF: Edge = [K.clone(), F.clone()];
const K2F: Edge = [K2.clone(), F.clone()];
{
  const centerBottom = rests[4].slice(0, 4).map(layer => retag(layer, ["center"]));
  const top = rests[4].slice(4);
  const fixedTop: Layer[] = [], movingTop: Layer[] = [];
  for (const layer of top) splitLayer(layer, KF, -1, fixedTop, movingTop);
  const fixedCenter = fixedTop.map(layer => retag(layer, ["center"]));
  moves[4] = (t) => {
    const { layers, movingStacks } = foldLayerGroups(
      [...centerBottom, ...fixedCenter], movingTop, KF, -1, true, t, "wing1",
    );
    return { layers, movingStacks };
  };
  rests[5] = foldLayerGroups(
    [...centerBottom, ...fixedCenter], movingTop, KF, -1, true, 1, "wing1",
  ).layers;
}

// Step 6: fold the raised wing against the vertical centerline.
{
  const nonwing = rests[5].slice(0, 8);
  const wing = rests[5].slice(8);
  const { fixed, moving } = splitAll(wing, lineX, -1);
  moves[5] = (t) => {
    const { layers, movingStacks } = foldLayerGroups([...nonwing, ...fixed], moving, lineX, -1, true, t);
    return { layers, movingStacks };
  };
  rests[6] = foldLayerGroups([...nonwing, ...fixed], moving, lineX, -1, true, 1).layers;
}

// Step 7: turn the model over like a page.
moves[6] = (t) => {
  const { layers, turn } = turnOver(rests[6], t);
  return { layers, layerNormal: up.clone().applyQuaternion(turn) };
};
rests[7] = turnOver(rests[6], 1).layers.slice().reverse();

// Step 8: fold the other top layers along K2-F, then close that wing against the centerline.
{
  const top = rests[7].slice(12);
  const fixedTopRaw: Layer[] = [], movingTopRaw: Layer[] = [];
  for (const layer of top) splitLayer(layer, K2F, 1, fixedTopRaw, movingTopRaw);
  const fixedTop = fixedTopRaw.map(layer => retag(layer, ["center"]));
  const movingTop = movingTopRaw.map(layer => retag(layer, ["wing2"]));
  const phaseA = (p: number) => foldLayerGroups(
    [...rests[7].slice(0, 12), ...fixedTop], movingTop, K2F, 1, true, p,
  );
  const rest8a = phaseA(1).layers;
  const baseLayers = rest8a.slice(0, 16);
  const wing2Raw = rest8a.slice(16);
  const fixedW2Raw: Layer[] = [], movingW2Raw: Layer[] = [];
  for (const layer of wing2Raw) splitLayer(layer, lineX, 1, fixedW2Raw, movingW2Raw);
  const fixedW2 = fixedW2Raw.map(layer => retag(layer, ["wing2"]));
  const movingW2 = movingW2Raw.map(layer => retag(layer, ["wing2"])).reverse();
  moves[7] = (t) => {
    if (t <= 0.5) {
      const { layers, movingStacks } = phaseA(t / 0.5);
      return { layers, movingStacks };
    }
    const { layers: rotated, turn } = rotateLayers(movingW2, lineX, Math.PI * (t - 0.5) / 0.5);
    const layers = [...baseLayers, ...fixedW2, ...rotated];
    const movingStacks: MovingStacks | undefined = rotated.length > 1
      ? [{
        start: baseLayers.length + fixedW2.length,
        end: layers.length,
        topNormal: up.clone().applyQuaternion(turn),
      }]
      : undefined;
    return { layers, movingStacks };
  };
  rests[8] = [...baseLayers, ...fixedW2, ...rotateLayers(movingW2, lineX, Math.PI).layers];
}

// Step 9: open the book and spread both wings.
const lowerPage = rests[8].slice(0, 12).reverse();
const L8 = rests[8].slice(12);
// The model was turned over in step 7: undo the center fold behind the stationary page.
const openPage = (progress: number) => rotateLayers(lowerPage, lineX, Math.PI * progress);
const Ropen = openPage(1).layers;
const center9 = [...Ropen.slice(0, 4), ...L8.slice(0, 4)];
const wing1Base = Ropen.slice(4);
const wing2Base = L8.slice(4);
const wing1OpenFar = wing1Base.flatMap(layer => layer.vertices)
  .reduce((current, point) => point.x < current.x ? point : current);
const wing2OpenFar = wing2Base.flatMap(layer => layer.vertices)
  .reduce((current, point) => point.x > current.x ? point : current);
const wing1OpenSign = sideOf(KF, wing1OpenFar) > 0 ? 1 : -1;
const wing2OpenSign = sideOf(K2F, wing2OpenFar) > 0 ? 1 : -1;
const wing1BaseRev = wing1Base.slice().reverse();
const wing2BaseRev = wing2Base.slice().reverse();
const wing1At = (progress: number) => rotateLayers(wing1BaseRev, KF, wing1OpenSign * Math.PI * progress);
const wing2At = (progress: number) => rotateLayers(wing2BaseRev, K2F, wing2OpenSign * Math.PI * progress);
moves[8] = (t) => {
  if (t <= 0.4) {
    const { layers, turn } = openPage(t / 0.4);
    return {
      layers: [...layers, ...L8],
      movingStacks: [{ start: 0, end: layers.length, topNormal: up.clone().applyQuaternion(turn) }],
    };
  }
  const s2 = (t - 0.4) / 0.6;
  const wing1 = wing1At(s2), wing2 = wing2At(s2);
  // Both wings lift toward the viewer, so they still cover the body until they spread apart.
  const layers = [...center9, ...wing1.layers, ...wing2.layers];
  const start1 = center9.length;
  const start2 = start1 + wing1.layers.length;
  const movingStacks: MovingStacks = [
    { start: start1, end: start2, topNormal: up.clone().applyQuaternion(wing1.turn) },
    { start: start2, end: start2 + wing2.layers.length, topNormal: up.clone().applyQuaternion(wing2.turn) },
  ];
  return { layers, movingStacks };
};
rests[9] = [...wing1At(1).layers, ...wing2At(1).layers, ...center9];

// Step 10: fold the center ears down while the wing tops stay in place.
const split10 = splitAll(rests[9], line10, 1);
const earMovingRaw = split10.moving.filter(layer =>
  Math.max(...layer.vertices.map(v => Math.abs(v.x))) < 0.28);
const wingMoving = split10.moving.filter(layer => !earMovingRaw.includes(layer));
const earMoving = earMovingRaw.map(layer => addTag(layer, "ear"));
const centerFixed10 = split10.fixed.filter(layer => layer.tags.includes("center"));
const wing1Fixed10 = split10.fixed.filter(layer => layer.tags.includes("wing1"));
const wing2Fixed10 = split10.fixed.filter(layer => layer.tags.includes("wing2"));
const wing1Moving10 = wingMoving.filter(layer => layer.tags.includes("wing1"));
const wing2Moving10 = wingMoving.filter(layer => layer.tags.includes("wing2"));
const wing1Group10 = [...wing1Fixed10, ...wing1Moving10];
const wing2Group10 = [...wing2Fixed10, ...wing2Moving10];
const rest10Prefix = [...wing1Group10, ...wing2Group10, ...centerFixed10];
const earReversed = earMoving.slice().reverse();
const earDown = rotateLayers(earReversed, line10, Math.PI).layers;
moves[9] = (t) => {
  const { layers: rotated, turn } = rotateLayers(earReversed, line10, Math.PI * t);
  const layers = [...rest10Prefix, ...rotated];
  const movingStacks: MovingStacks | undefined = rotated.length > 1
    ? [{ start: rest10Prefix.length, end: layers.length, topNormal: up.clone().applyQuaternion(turn) }]
    : undefined;
  return { layers, movingStacks };
};
rests[10] = [...rest10Prefix, ...earDown];

// Step 11: fold the ear tips up to form the head.
const bases11: Layer[] = [], tips11: Layer[] = [];
for (const layer of earDown) splitLayer(layer, line11, -1, bases11, tips11);
const tips11Reversed = tips11.slice().reverse();
const tipsUp = rotateLayers(tips11Reversed, line11, -Math.PI).layers;
moves[10] = (t) => {
  const { layers: rotated, turn } = rotateLayers(tips11Reversed, line11, -Math.PI * t);
  const layers = [...rest10Prefix, ...bases11, ...rotated];
  const movingStacks: MovingStacks | undefined = rotated.length > 1
    ? [{ start: rest10Prefix.length + bases11.length, end: layers.length, topNormal: up.clone().applyQuaternion(turn) }]
    : undefined;
  return { layers, movingStacks };
};
rests[11] = [...rest10Prefix, ...bases11, ...tipsUp];

// Step 12: flap the wings once, then fold the head tip flat.
const tipBase12: Layer[] = [], tipTop12: Layer[] = [];
for (const layer of tipsUp) splitLayer(layer, line12, 1, tipBase12, tipTop12);
const tipTopReversed = tipTop12.slice().reverse();
const wing1Points = wing1Group10.flatMap(layer => layer.vertices);
const wing2Points = wing2Group10.flatMap(layer => layer.vertices);
const wing1Far = wing1Points.reduce((current, point) => point.x < current.x ? point : current);
const wing2Far = wing2Points.reduce((current, point) => point.x > current.x ? point : current);
const wing1Sign = sideOf(KF, wing1Far) > 0 ? 1 : -1;
const wing2Sign = sideOf(K2F, wing2Far) > 0 ? 1 : -1;
moves[11] = (t) => {
  if (t <= 0.7) {
    const angle = (Math.PI / 2) * Math.sin(Math.PI * t / 0.7);
    const wing1 = rotateLayers(wing1Group10.slice().reverse(), KF, wing1Sign * angle);
    const wing2 = rotateLayers(wing2Group10.slice().reverse(), K2F, wing2Sign * angle);
    const layers = [...wing1.layers, ...wing2.layers, ...centerFixed10, ...bases11, ...tipsUp];
    const start1 = 0;
    const start2 = wing1.layers.length;
    const movingStacks: MovingStacks = [
      { start: start1, end: start2, topNormal: up.clone().applyQuaternion(wing1.turn) },
      { start: start2, end: start2 + wing2.layers.length, topNormal: up.clone().applyQuaternion(wing2.turn) },
    ];
    return { layers, movingStacks };
  }
  const s2 = (t - 0.7) / 0.3;
  const { layers: rotated, turn } = rotateLayers(tipTopReversed, line12, Math.PI * s2);
  const layers = [...rest10Prefix, ...bases11, ...tipBase12, ...rotated];
  const movingStacks: MovingStacks | undefined = rotated.length > 1
    ? [{
      start: rest10Prefix.length + bases11.length + tipBase12.length,
      end: layers.length,
      topNormal: up.clone().applyQuaternion(turn),
    }]
    : undefined;
  return { layers, movingStacks };
};
rests[12] = [
  ...rest10Prefix, ...bases11, ...tipBase12,
  ...rotateLayers(tipTopReversed, line12, Math.PI).layers,
];

const rest5MaxY = Math.max(...rests[5].flatMap(layer => layer.vertices.map(v => v.y)));
const guides: Edge[][] = [
  [[diagA.clone(), diagB.clone()]],
  [edge(0, 0, 0, c)],
  [edge(-1, r / 2, 1, r / 2)],
  [edge(0, r / 2, 0, c)],
  [[K.clone(), F.clone()]],
  [edge(0, r / 2, 0, rest5MaxY)],
  [],
  [[K2.clone(), F.clone()]],
  [],
  [[P(K.x, r), P(-K.x, r)]],
  [edge(-0.259, h, 0.259, h)],
  [edge(-0.259, h2, 0.259, h2)],
  [],
];

export const batPatternData = heartPattern(rests[batSteps.length].map(layer => layer.source));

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

export type BatSourcePanel = { vertices: Vector3[]; source: Vector3[] };

function stateAt(position: number): { state: State; hinges: Edge[] } {
  const clamped = Math.max(0, Math.min(batSteps.length, position));
  const index = Math.floor(clamped);
  const progress = clamped - index;
  if (!progress) return { state: { layers: rests[index] }, hinges: guides[index] };
  return { state: moves[index](progress), hinges: [] };
}

export function batAt(position: number): PaperPose {
  const { state, hinges } = stateAt(position);
  return toPose(state.layers, hinges, state.layerNormal, state.movingStacks);
}

export function batSourceAt(position: number): BatSourcePanel[] {
  const { state } = stateAt(position);
  return state.layers.map(layer => ({
    vertices: layer.vertices.map(vertex => vertex.clone()),
    source: layer.source.map(vertex => vertex.clone()),
  }));
}
