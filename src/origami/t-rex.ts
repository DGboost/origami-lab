import { fold, foldPaper, rotate, step } from "./folding";

// Adapted from Adriano Mariani's origami T. rex (https://origami.me/t-rex/).
// A simpler, fully foldable generic dinosaur: the tutorial's pre-creased
// collapse and crimps are replaced by a kite base folded in half, then a raised
// neck/head, a folded jaw, and a flat foot. Every action is a real rigid fold.
export const model = foldPaper("diamond", "white", [
  step(
    "왼쪽 꼭짓점을 오른쪽에 맞춰 접었다 펴요.",
    "꼬리와 몸통을 나눌 세로 중심선이 생겼어요.",
    fold(0, -1, 0, 1, { mark: true }),
  ),
  step(
    "왼쪽 위 변을 세로 중심선에 맞춰 접어요.",
    "왼쪽 변이 가운데 선에 붙었어요.",
    fold(Math.SQRT2 - 2, 1 - Math.SQRT2, 0, 1),
  ),
  step(
    "오른쪽 위 변도 세로 중심선에 맞춰 접어요.",
    "양옆 날개가 중심선에서 만나는 연 모양이 됐어요.",
    fold(0, 1, 2 - Math.SQRT2, 1 - Math.SQRT2),
  ),
  step(
    "세로 중심선을 따라 왼쪽 절반을 뒤로 접어요.",
    "모델이 반으로 얇아졌어요.",
    fold(0, -1, 0, 1, { angle: -180 }),
  ),
  step(
    "모델을 시계 방향으로 90도 돌려요.",
    "뾰족한 꼬리는 왼쪽에, 머리 쪽 끝은 오른쪽에 있어요.",
    rotate(-90),
  ),
  step(
    "오른쪽 부분을 비스듬한 접은 선을 따라 위로 크게 접어 올려요.",
    "목과 머리가 될 커다란 삼각형이 위로 솟았어요.",
    fold(0.2, 0, -0.3, -0.539, { tag: "neck" }),
  ),
  step(
    "올라간 부분의 끝을 오른쪽으로 접어 내려 머리를 만들어요.",
    "머리가 오른쪽을 향해 길게 뻗었어요.",
    fold(-0.2, -0.1, 0.18, 0.28, { select: l => l.tags.includes("neck"), tag: "head" }),
  ),
  step(
    "머리 끝을 안쪽으로 꺾어 넓은 턱을 만들어요.",
    "주둥이 끝이 납작하게 접혔어요.",
    fold(0.4, 0.27, 0.44, 0.15, { angle: -180, select: l => l.tags.includes("head") }),
  ),
  step(
    "아래쪽 뾰족한 끝을 위로 접어 평평한 발을 만들어요.",
    "긴 꼬리를 뻗고 두 발로 선 티라노사우루스 완성!",
    fold(1, -0.5, -1, -0.5),
  ),
]);
