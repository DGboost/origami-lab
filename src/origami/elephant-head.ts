import { custom, flip, fold, foldPaper, line, rotate, split, step, together, turn } from "./folding";

// 코끼리 얼굴 — Francesco Mancini, https://origami.me/elephant-head/
// 시작: 흰 면이 위로 오는 마름모. 1~5단계는 도안 그대로,
// 도안의 squash fold는 아래 모서리를 위 자국까지 접어 올린 뒤 안쪽 날개 끝을 가로 자국으로 내려 접는 두 동작으로 풀어 썼다.
const k = Math.SQRT2 - 1;
const c = 1 - k;

// 마지막 산 접기는 양쪽을 뒤로 35도씩 접어 겹 순서를 유지한 채 입체감만 준다.
const bend = custom(layers => {
  const left: typeof layers = [], right: typeof layers = [];
  for (const layer of layers) split(layer, line(0, 1, 0, -1), left, right);
  const hinge = line(0, -1, 0, 1);
  return {
    hinges: [hinge],
    at: (t: number) => [...turn(left, hinge, -35 * t), ...turn(right, hinge, 35 * t)],
  };
});

export const model = foldPaper("diamond", "white", [
  step(
    "오른쪽 꼭짓점을 왼쪽 꼭짓점에 포갰다가 펼쳐요.",
    "가운데에 세로 접은 자국이 생겼어요."
  , fold(0, 1, 0, -1, { mark: true })),
  step(
    "아래 왼쪽과 오른쪽 모서리를 각각 가운데 세로선에 맞춰 접어요.",
    "아래쪽 두 변이 가운데 선에 나란히 붙어 연 모양이 됐어요."
  , together(fold(0, -1, -c, k), fold(c, k, 0, -1))),
  step(
    "종이를 왼쪽에서 오른쪽으로 뒤집어요.",
    "색깔 면이 위로 오고, 아래 두 겹의 날개가 뒤로 숨었어요."
  , flip("y")),
  step(
    "아래 모서리를 위 모서리에 맞춰 반으로 접었다가 펼쳐 가운데에 가로 자국을 내요.",
    "가운데에 가로 접은 자국이 생겼어요."
  , fold(1, 0, -1, 0, { mark: true })),
  step(
    "아래 모서리를 방금 낸 가운데 자국에 맞춰 접었다가 펼쳐요. 그다음 종이를 180도 돌려요.",
    "세로로 긴 연 모양이 되었고, 위쪽에 짧은 가로 자국이 두 개 보여요."
  , fold(1, -0.5, -1, -0.5, { mark: true }), rotate(180)),
  step(
    "아래 뾰족한 모서리를 위쪽 가로 자국에 맞춰 접어 올려요.",
    "접어 올린 흰 날개의 끝이 위 자국에 닿고, 양옆에 날개가 남아요."
  , fold(1, -0.25, -1, -0.25, { tag: "inner" })),
  step(
    "접어 올린 안쪽 날개의 위 뾰족한 끝을 가장 가까운 가로 자국에 맞춰 아래로 접어요.",
    "안쪽 날개 끝이 가운데 자국에 닿아 위쪽이 평평해졌어요."
  , fold(-1, 0.25, 1, 0.25, { select: layer => layer.tags.includes("inner") })),
  step(
    "종이를 왼쪽에서 오른쪽으로 뒤집어요.",
    "뒤집어서 색깔 면이 위로 오고, 아래 양옆에 접을 모서리가 보여요."
  , flip("y")),
  step(
    "아래 왼쪽과 오른쪽 모서리를 안쪽 위로 향하게 사선으로 접어요. 양쪽을 같은 크기로 맞춰요.",
    "아래 양옆 모서리가 접혀 작은 흰 삼각형 날개가 생겼어요."
  , together(
      fold(-0.3, -0.25, -0.52, -0.1),
      fold(0.52, -0.1, 0.3, -0.25)
    )),
  step(
    "위쪽 뾰족한 모서리를 안쪽 날개의 가로 가장자리에 맞춰 아래로 접어요.",
    "위 가장자리가 평평해지고, 접어 내린 삼각형이 길게 아래로 뻗은 코가 됐어요."
  , fold(-1, 0.25, 1, 0.25)),
  step(
    "평평한 위쪽의 왼쪽과 오른쪽 모서리를 뒤로 산 접기해 둥글게 다듬어요.",
    "위쪽 두 모서리가 뒤로 접혀 이마가 부드러운 사각형이 됐어요."
  , together(
      fold(-0.29, 0.2, -0.21, 0.25, { angle: -180 }),
      fold(0.21, 0.25, 0.29, 0.2, { angle: -180 })
    )),
  step(
    "세로 중심선을 따라 양쪽을 뒤로 살짝 산 접기해 입체적인 모양을 줘요.",
    "양쪽 귀가 뒤로 살짝 젖혀져 코끼리 얼굴이 입체적으로 완성됐어요."
  , bend),
]);
