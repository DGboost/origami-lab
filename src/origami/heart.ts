import { Quaternion, Vector3 } from "three";
import { heartPattern } from "./heartPattern";
import type { Edge, PaperPose } from "./lessons";

// Folding sequence: https://origami.me/heart/ . Coordinates are in the flat sheet's frame.
const line = (x: number, y: number, u: number, v: number): Edge => [new Vector3(x, y), new Vector3(u, v)];
const vertical = line(0, -1, 0, 1);
const steps = [
  { instruction: "왼쪽 변을 오른쪽 변에 맞춰 접었다 펼쳐요.", checkpoint: "세로 중심선이 생겼어요.", lines: [vertical] },
  { instruction: "아래 변을 위쪽 변에 맞춰 접었다 펼쳐요.", checkpoint: "가운데에 십자 모양이 생겼어요.", lines: [line(1, 0, -1, 0)] },
  { instruction: "아래 변을 가로 중심선까지 올려 접어요.", checkpoint: "아래에 색 띠가 보이나요?", lines: [line(1, -0.5, -1, -0.5)] },
  { instruction: "색 띠가 아래에 오도록 종이를 좌우로 뒤집어요.", checkpoint: "색깔 면이 위로 왔어요.", lines: [] },
  { instruction: "아래쪽 두 변을 세로 중심선에 맞춰 올려 접어요.", checkpoint: "아래가 뾰족해졌어요.", lines: [line(0, -0.5, -1, 0.5), line(1, 0.5, 0, -0.5)] },
  { instruction: "뾰족한 끝을 아래에 두고 좌우로 뒤집어요.", checkpoint: "아래에 색깔 삼각형이 보여요.", lines: [] },
  { instruction: "위쪽 두 모서리를 세로 중심선에 맞춰 내려 접어요.", checkpoint: "양옆에 흰 삼각형이 남아요.", lines: [line(-0.75, 0.25, 0, 1), line(0, 1, 0.75, 0.25)] },
  { instruction: "흰 삼각형은 살짝 들어 두고 위 꼭짓점만 아래 끝에 맞춰요.", checkpoint: "윗부분이 평평해졌어요.", lines: [line(-0.75, 0.25, 0.75, 0.25)] },
  { instruction: "양옆의 흰 삼각형을 색 경계선을 따라 안으로 접어요.", checkpoint: "위에 작은 사각형 두 개가 생겼어요.", lines: [line(-0.5, 0, -0.5, 0.5), line(0.5, 0.5, 0.5, 0)] },
  { instruction: "위의 두 사각형에서 모서리 네 곳을 아래로 접어요.", checkpoint: "봉우리가 두 개 생겼어요.", lines: [
    line(-0.5, 0.25, -0.25, 0.5), line(-0.25, 0.5, 0, 0.25),
    line(0, 0.25, 0.25, 0.5), line(0.25, 0.5, 0.5, 0.25),
  ] },
  { instruction: "두 봉우리의 뾰족한 끝을 조금씩 내려 접어요.", checkpoint: "하트의 윗부분을 다듬었어요.", lines: [line(-0.35, 0.4, -0.15, 0.4), line(0.15, 0.4, 0.35, 0.4)] },
  { instruction: "종이를 뒤집어 하트의 앞면을 확인해요.", checkpoint: "하트 완성!", lines: [] },
];
export { steps as heartSteps };

// Keep unfolded coordinates alongside each cut so the exported crease pattern matches the animation.
type Layer = { vertices: Vector3[]; source: Vector3[]; normal: Vector3; wing: boolean };
type HeartPose = { layers: Layer[]; layerNormal?: Vector3; movingStacks?: PaperPose["movingStacks"] };
const up = new Vector3(0, 0, 1);
const square = [new Vector3(-1, -1), new Vector3(1, -1), new Vector3(1, 1), new Vector3(-1, 1)];
const sheet: Layer = { vertices: square, source: square, normal: up, wing: false };
const epsilon = 1e-8;

// The part to the left of a directed fold lifts towards the viewer.
function split(layer: Layer, [a, b]: Edge, fixed: Layer[], moving: Layer[]) {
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
  const left: Layer = { ...layer, vertices: [], source: [] };
  const right: Layer = { ...layer, vertices: [], source: [] };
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

function foldGroup(layers: Layer[], [start, end]: Edge) {
  const axis = end.clone().sub(start).normalize();
  return (angle: number) => {
    const turn = new Quaternion().setFromAxisAngle(axis, angle);
    return {
      layers: layers.map(layer => ({
        ...layer,
        normal: layer.normal.clone().applyQuaternion(turn),
        vertices: layer.vertices.map(p => p.clone().sub(start).applyQuaternion(turn).add(start)),
      })),
      topNormal: up.clone().applyQuaternion(turn),
    };
  };
}

// Cut only at lesson creation. Seeking replays just the current hinges, never the earlier frames.
function buildStep(layers: Layer[], index: number): { at: (angle: number) => HeartPose; end: Layer[] } {
  const { lines } = steps[index];
  if (!lines.length) {
    const turn = foldGroup(layers, vertical);
    return {
      at: (angle) => {
        const { layers, topNormal } = turn(angle);
        return { layers, layerNormal: topNormal };
      },
      end: turn(Math.PI).layers.reverse(),
    };
  }
  let rest = layers;
  const groups = lines.map((edge, i) => {
    const fixed: Layer[] = [], moving: Layer[] = [];
    for (const layer of rest) {
      // Leave the tucked layers from step 5 out of the top flap. Each lobe has its own inner corner.
      const otherLobe = index === 9 && (i === 1 || i === 2) &&
        layer.vertices.every(p => i === 1 ? p.x >= -epsilon : p.x <= epsilon);
      if ((index === 7 && layer.wing) || otherLobe) fixed.push(layer);
      else split(layer, edge, fixed, moving);
    }
    rest = fixed;
    const landed = moving.reverse();
    return foldGroup(index === 4 ? landed.map(layer => ({ ...layer, wing: true })) : landed, edge);
  });
  // The small white triangles stay above the folding flap so they can be tucked on the next step.
  const tabs = index === 7 ? rest.filter(layer => layer.wing && layer.vertices.every(p => Math.abs(p.x) >= 0.5 - epsilon)) : [];
  if (tabs.length) rest = rest.filter(layer => !tabs.includes(layer));
  const at = (angle: number): HeartPose => {
    const layers = [...rest];
    const movingStacks: NonNullable<PaperPose["movingStacks"]> = [];
    for (const rotate of groups) {
      const { layers: flaps, topNormal } = rotate(angle);
      const start = layers.length;
      layers.push(...flaps);
      if (flaps.length > 1) movingStacks.push({ start, end: layers.length, topNormal });
    }
    layers.push(...tabs);
    return { layers, movingStacks };
  };
  return { at, end: at(index < 2 ? 0 : Math.PI).layers };
}

const poses = [[sheet]];
const moves = steps.map((_, index) => {
  const step = buildStep(poses[index], index);
  poses.push(step.end);
  return step.at;
});
export const heartPatternData = heartPattern(poses[steps.length].map(layer => layer.source));

export function heartAt(position: number): PaperPose {
  const index = Math.floor(position);
  const progress = position - index;
  const angle = Math.PI * (index < 2 ? 1 - Math.abs(2 * progress - 1) : progress);
  const { layers, layerNormal, movingStacks }: HeartPose = progress ? moves[index](angle) : { layers: poses[index] };
  // Reframe gradually as the upper flap and sides close, keeping the finished heart centered.
  const close = Math.min(1, Math.max(0, (position - 7) / 2));
  const size = 0.78 + 0.88 * close;
  const point = (p: Vector3) => new Vector3(p.x * size, p.y * size, p.z * size);
  return {
    panels: layers.map(({ vertices, normal }) => ({ vertices: vertices.map(point), normal })),
    crease: null,
    hinges: progress || !steps[index] ? [] : steps[index].lines.map(([a, b]) => [point(a), point(b)]),
    layerNormal: layerNormal ?? up,
    movingStacks,
  };
}
