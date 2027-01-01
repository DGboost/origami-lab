import { flip, fold, foldPaper, step, type Layer } from "./folding";

// Peace dove by Alice Gray — https://origami.me/dove/
// Keep the paired layers together along the first horizontal crease. The two
// outside corners become the wings; the inner tips stay together as the tail.
const left = (l: Layer) => l.source.every(p => p.x <= 1e-8);
const right = (l: Layer) => l.source.every(p => p.x >= -1e-8);
const wing = (l: Layer) => l.tags.includes("wing");
const tail = (l: Layer) => !wing(l);
const pinch = () => fold(-1, 0.5, 1, 0.5, { mark: true });

export const model = foldPaper("diamond", "white", [
  step("아래 꼭짓점을 위 꼭짓점에 맞춰 접었다 펴요.", "가운데에 가로 자국이 생겼어요.",
    fold(1, 0, -1, 0, { mark: true })),
  step("가로 자국을 따라 아래를 위로 접고 왼쪽 끝을 오른쪽 끝에 포개요.", "오른쪽으로 뾰족한 삼각형이 됐어요.",
    fold(1, 0, -1, 0), fold(0, -1, 0, 1)),
  step("접혀 있는 앞쪽 두 겹을 잡고 오른쪽 아래 끝을 위로 올려요.", "위쪽에 작은 삼각형이 겹쳐졌어요.",
    fold(0.5, 0.5, 0, 0, { select: left, tag: "wing" })),
  step("위 꼭짓점을 아래로 내려 왼쪽 변 한가운데를 살짝 눌러 표시하고 펴요.", "왼쪽 변에 기준점이 생겼어요.", pinch()),
  step("앞쪽 삼각형의 오른쪽 꼭짓점을 방금 만든 표시에 맞춰 접었다 펴요.", "앞쪽 겹에 세로 자국이 생겼어요.",
    fold(0.25, 0.75, 0.25, 0.25, { mark: true, select: left })),
  step("세로 자국을 따라 앞쪽 삼각형의 끝을 안으로 밀어 넣어요.", "뾰족한 끝이 겹 사이로 들어갔어요.",
    fold(0.25, 0.75, 0.25, 0.25, { select: left, tuck: true })),
  step("종이를 좌우로 뒤집어요.", "반대쪽 면이 위로 왔어요.", flip("y")),
  step("반대쪽 두 겹도 아래 끝을 올리고, 왼쪽 끝을 가운데 표시에 맞춰 접었다 펴요.", "이쪽에도 세로 자국이 생겼어요.",
    fold(0, 0, -0.5, 0.5, { select: right, tag: "wing" }),
    fold(-0.25, 0.25, -0.25, 0.75, { mark: true, select: right })),
  step("새 세로 자국을 따라 왼쪽 끝을 안으로 밀어 넣어요.", "양쪽이 같은 폭으로 모였어요.",
    fold(-0.25, 0.25, -0.25, 0.75, { select: right, tuck: true })),
  step("아래쪽을 들어 위아래로 뒤집어요.", "긴 세로선이 오른쪽에 있어요.", flip("x")),
  step("맨 위 꼭짓점을 비스듬히 내려 접었다가 펴요.", "부리가 될 짧은 사선이 생겼어요.",
    fold(-0.12, 0, 0, -0.32, { mark: true })),
  step("사선을 따라 위 모서리를 앞으로 접어 머리를 만들어요.", "부리 끝이 왼쪽을 가리켜요.",
    fold(-0.12, 0, 0, -0.32)),
  step("왼쪽 위 모서리에서 오른쪽 변의 가운데까지 사선을 잡고 앞쪽 날개를 올려요.", "첫 날개가 오른쪽으로 펼쳐져요.",
    fold(0, -0.5, -0.25, -0.25, { select: l => wing(l) && left(l) })),
  step("뒷날개도 같은 선을 따라 반대쪽으로 올려요.", "양쪽 날개가 나란히 펼쳐졌어요.",
    fold(0, -0.5, -0.25, -0.25, { select: l => wing(l) && right(l), angle: -180 })),
  step("꼬리의 오른쪽 변을 가장 가까운 날개 선에 맞춰 접었다 펴요.", "꼬리 밑동에 첫 번째 자국이 생겼어요.",
    fold(0, -0.5, -0.2071, -1, { mark: true, select: tail })),
  step("같은 점에서 시작해 첫 번째 선과 오른쪽 변 사이를 반 접었다 펴요.", "꼬리에 두 번째 자국이 생겼어요.",
    fold(0, -0.5, -0.09946, -1, { mark: true, select: tail })),
  step("오른쪽 자국을 먼저 뒤로 접은 다음 왼쪽 자국을 따라 앞으로 꺾어요.", "날개와 꼬리를 펼친 평화 비둘기 완성!",
    fold(0, -0.5, -0.09946, -1, { angle: -180, select: tail }),
    fold(0, -0.5, -0.2071, -1, { select: tail, angle: 145 })),
]);
