import { bottomFan, windmillBase } from "./butterfly";
import { fold, foldPaper, step, together, type Layer } from "./folding";

// Inspired by Sébastien Limet's lion (https://origami.me/lion/). This variation
// uses the windmill base to give the legs, mane and tail separate free corners.
const upper = (layer: Layer) => layer.source.every(p => p.y >= -1e-8 && Math.abs(p.x) + p.y >= 1 - 1e-8);

export const model = foldPaper("square", "white", [
  ...windmillBase,
  step("아래 사다리꼴의 양 끝을 각각 비스듬히 내려요. 두 끝 사이에 간격을 남겨요.", "앞다리와 뒷다리가 아래로 나왔어요.",
    together(fold(-0.85, -0.5, -0.22, 0, { select: bottomFan }), fold(0.22, 0, 0.85, -0.5, { select: bottomFan }))),
  step("아래로 나온 두 끝을 같은 높이에서 뒤로 접어요.", "발바닥이 나란히 평평해졌어요.",
    fold(1, -0.67, -1, -0.67, { angle: -180 })),
  step("위쪽의 가로 띠를 뒤로 접어 몸통을 조금 낮춰요.", "양 끝에 뾰족한 삼각형 두 개가 남았어요.",
    fold(-1, 0.32, 1, 0.32, { angle: -180 })),
  step("왼쪽 위 날개 끝을 잡고 등 위로 비스듬히 세워요.", "왼쪽에 꼬리가 올라왔어요.",
    fold(-0.53, 0, -0.83, 0.29, { select: upper, tag: "tail" })),
  step("오른쪽 위 날개는 꼬리보다 넓게 잡고 위로 올려요.", "오른쪽에 갈기가 될 삼각형이 생겼어요.",
    fold(0.81, 0.29, 0.33, 0, { select: upper, tag: "mane" })),
  step("오른쪽 삼각형의 윗부분을 바깥으로 꺾어 주둥이를 만들어요.", "갈기 앞쪽으로 얼굴이 나왔어요.",
    fold(0.43, 0.24, 0.83, 0.50, { select: l => l.tags.includes("mane") })),
  step("코끝을 조금만 뒤로 접어 둥글게 다듬어요.", "주둥이 끝이 반듯해졌어요.",
    fold(0.79, 0.52, 0.84, 0.08, { angle: -180 })),
  step("왼쪽 꼬리 끝을 뒤로 살짝 꺾어요.", "갈기를 세우고 꼬리를 올린 사자 완성!",
    fold(-0.67, 0.32, -0.44, 0.41, { select: l => l.tags.includes("tail") })),
]);
