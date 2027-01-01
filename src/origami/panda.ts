import { Vector3 } from "three";
import { custom, flip, fold, foldPaper, line, split, step, together, turn } from "./folding";
import type { Layer } from "./folding";

// "Kung Fu Panda" designed by Adriano Mariani. Tutorial: https://origami.me/panda/
// Single-sided black/white paper, black side up, diamond orientation.
// Sheet frame: x right, y up; start diamond corners (0,1),(1,0),(0,-1),(-1,0).

const centroid = (layer: Layer) => layer.vertices.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(layer.vertices.length);

const head = (layer: Layer) => layer.tags.includes("head");
const top = (layer: Layer) => layer.tags.includes("top");
const side = (layer: Layer) => layer.tags.includes("flapL") || layer.tags.includes("flapR");

export const model = foldPaper("diamond", "color", [
  step(
    "마름모의 가로 대각선을 따라 아래로 접었다가 펴요.",
    "종이 가운데에 가로 자국이 생겼어요.",
    fold(-1, 0, 1, 0, { mark: true }),
  ),
  step(
    "오른쪽 꼭짓점을 왼쪽 꼭짓점에 맞춰 접었다가 펴요.",
    "세로 대각선을 따라 반듯한 자국이 생겼어요.",
    fold(0, 1, 0, -1, { mark: true }),
  ),
  step(
    "왼쪽과 오른쪽 꼭짓점을 가운데 점에 맞춰 함께 접어요.",
    "양옆이 가운데에 닿아 세로로 긴 육각형이 됐어요.",
    together(
      fold(-0.5, -0.5, -0.5, 0.5, { tag: "flapL" }),
      fold(0.5, 0.5, 0.5, -0.5, { tag: "flapR" }),
    ),
  ),
  step(
    "종이를 뒤집어요.",
    "흰 면이 위로 오고, 접었던 삼각형은 뒤에 숨어요.",
    flip("y"),
  ),
  step(
    "양옆 가장자리를 가운데선에 맞춰 접어요. 겉면 한 겹만 접어요.",
    "뒤에 있던 검은 삼각형이 따라 올라와 가운데에 흰 마름모가 생겼어요.",
    custom(layers => {
      const center: Layer[] = [], stripsL: Layer[] = [], stripsR: Layer[] = [];
      for (const layer of layers.filter(l => !side(l))) {
        const rest: Layer[] = [];
        split(layer, line(-0.25, -1, -0.25, 1), rest, stripsL);
        for (const piece of rest) split(piece, line(0.25, 1, 0.25, -1), center, stripsR);
      }
      const tagged = (ls: Layer[]) => ls.map(l => ({ ...l, tags: [...l.tags, "strip"] }));
      const left = layers.filter(l => side(l) && centroid(l).x < 0);
      const right = layers.filter(l => side(l) && centroid(l).x >= 0);
      const edgeL = line(-0.25, -0.75, -0.25, 0.75), edgeR = line(0.25, -0.75, 0.25, 0.75);
      const sl = tagged(stripsL), sr = tagged(stripsR);
      const at = (t: number): Layer[] => [
        ...center,
        ...turn(sl, edgeL, 180 * t), ...turn(left, edgeL, 180 * t),
        ...turn(sr, edgeR, -180 * t), ...turn(right, edgeR, -180 * t),
      ];
      return { hinges: [edgeL, edgeR], at };
    }),
  ),
  step(
    "종이를 다시 뒤집어요.",
    "가운데 세로 칸이 검게 보이고 양옆에 검은 삼각형 끝이 남아요.",
    flip("y"),
  ),
  step(
    "아래 꼭짓점을 가운데 점에 맞춰 위로 접어요.",
    "아래쪽에 흰 마름모가 올라와요.",
    fold(0.25, -0.5, -0.25, -0.5),
  ),
  step(
    "위 꼭짓점을 가운데 점에 맞춰 접었다가 펴요.",
    "가운데 높이에 가로 자국이 생겼어요.",
    fold(-0.25, 0.5, 0.25, 0.5, { mark: true }),
  ),
  step(
    "위쪽 삼각형을 점선을 따라 아래로 접어요.",
    "흰 삼각형이 앞으로 내려와요.",
    fold(-0.25, 0.8, 0.25, 0.8, { tag: "head" }),
  ),
  step(
    "방금 만든 흰 삼각형의 아래 끝을 조금 접었다가 펴요.",
    "아래 끝 근처에 작은 가로 자국이 생겼어요.",
    fold(0.25, 0.625, -0.25, 0.625, { mark: true, select: head, tag: "head" }),
  ),
  step(
    "같은 아래 끝을 점선을 따라 다시 위로 접어요.",
    "작은 삼각형이 위로 올라가요.",
    fold(0.25, 0.672, -0.25, 0.672, { select: head, tag: "head" }),
  ),
  step(
    "흰 삼각형 전체를 위로 접어 올려요.",
    "머리 부분이 작은 사다리꼴로 접혀요.",
    fold(0.25, 0.78, -0.25, 0.78, { select: head, tag: "head" }),
  ),
  step(
    "모델 윗부분을 가운데 가로 자국을 따라 아래로 접어요.",
    "머리 덮개가 몸통 위로 내려와요.",
    fold(-0.25, 0.5, 0.25, 0.5, { tag: "top" }),
  ),
  step(
    "머리를 잠깐 들어 올리고 위쪽을 뒤로 접어요. 접힌 띠의 절반을 다시 앞으로 꺾은 뒤 머리를 내려요.",
    "귀퉁이 두 개가 팔과 같은 높이에 오고 얼굴은 배 위에 놓여요.",
    fold(0.25, 0.5, -0.25, 0.5, { select: top }),
    fold(-1, 0.25, 1, 0.25, { angle: -180, tag: "pleat" }),
    fold(1, 0.125, -1, 0.125, { select: l => l.tags.includes("pleat") }),
    fold(-1, 0.25, 1, 0.25, { select: top }),
  ),
  step("오른쪽 팔 끝을 안쪽으로 접어 흰 발을 만들어요.", "오른팔 끝이 네모나게 바뀌었어요.",
    fold(0.375, 1, 0.375, -1)),
  step("왼쪽 끝도 같은 폭으로 접어요.", "양쪽에 흰 발이 나란히 보여요.",
    fold(-0.375, -1, -0.375, 1)),
  step("양팔은 그대로 두고 머리 양옆을 사선으로 뒤로 접은 다음 종이를 뒤집어요.", "뒷면에 삼각형 두 개가 모였어요.",
    together(
      fold(-0.25, 0, 0, 0.25, { angle: -180, select: l => !side(l), tag: "earL" }),
      fold(0, 0.25, 0.25, 0, { angle: -180, select: l => !side(l), tag: "earR" }),
    ), flip("y")),
  step("안쪽 두 끝을 빗변과 나란한 선을 따라 비스듬히 올려요.", "양쪽 귀가 머리 밖으로 나왔어요.",
    together(
      fold(0.19, 0, 0, 0.19, { select: l => l.tags.includes("earL") }),
      fold(0, 0.19, -0.19, 0, { select: l => l.tags.includes("earR") }),
    )),
  step("팔 윗부분을 사선으로 접어 어깨를 낮춰요.", "팔과 귀 사이에 홈이 생겼어요.",
    together(fold(-0.375, 0.03, -0.25, 0.155, { select: side }), fold(0.25, 0.155, 0.375, 0.03, { select: side }))),
  step("종이를 다시 뒤집어 얼굴을 확인해요.", "흰 얼굴 아래에 작은 코가 보여요.", flip("y")),
  step("양쪽 귀 끝을 조금씩 뒤로 접어요.", "귀 윗부분이 둥글어졌어요.",
    together(fold(-0.19, 0.135, -0.14, 0.19, { angle: -180, select: l => l.tags.includes("earL") }),
      fold(0.14, 0.19, 0.19, 0.135, { angle: -180, select: l => l.tags.includes("earR") }))),
  step("아래 두 모서리를 같은 크기로 뒤로 접어 발을 다듬어요.", "하얀 배와 까만 귀가 있는 판다 완성!",
    together(fold(-0.18, -0.5, -0.25, -0.43, { angle: -180 }), fold(0.25, -0.43, 0.18, -0.5, { angle: -180 }))),
]);

