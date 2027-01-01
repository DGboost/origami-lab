import { flip, fold, foldPaper, rotate, step, together } from "./folding";

// Nick Robinson's origami Styracosaurus, following https://origami.me/styracosaurus/ .
// White side up, diamond (corners on the axes). Real flat folds only: the pre-creased sheet
// collapses into a kite base, is narrowed into a dart, folded in half, rotated 90 degrees
// counterclockwise, and opened up into the horned side view.
// Source steps 1-7 become the pre-crease steps, step 8 the three-fold collapse, steps 11-17
// the dart and half folds, and steps 24-28 the head, horn and leg shaping.

export const model = foldPaper("diamond", "white", [
  step(
    "흰 면이 위로 오게 마름모꼴로 놓고, 왼쪽과 오른쪽 모서리가 만나도록 반으로 접었다 펴요.",
    "세로 중심선이 생겼어요.",
    fold(0, -1, 0, 1, { mark: true }),
  ),
  step(
    "종이를 좌우로 뒤집어요.",
    "색깔 면이 위로 왔어요.",
    flip("y"),
  ),
  step(
    "아래 모서리를 위 모서리에 맞춰 접었다 펴요.",
    "가운데에 가로 접은 선이 생겼어요.",
    fold(1, 0, -1, 0, { mark: true }),
  ),
  step(
    "아래 모서리를 방금 만든 가운데 표시에 맞춰 접었다 펴요.",
    "아래쪽에 짧은 가로 표시가 생겼어요.",
    fold(1, -0.5, -1, -0.5, { mark: true }),
  ),
  step(
    "위 모서리를 아래쪽 표시에 맞춰 접었다 펴고, 종이를 다시 뒤집어요.",
    "위쪽에 가로 접은 선이 생기고 흰 면이 다시 위로 왔어요.",
    fold(-1, 0.25, 1, 0.25, { mark: true }),
    flip("y"),
  ),
  step(
    "위 모서리를 왼쪽 가장자리의 표시에 맞춰 접었다 펴요.",
    "위쪽에 왼쪽으로 기운 사선 접은 선이 생겼어요.",
    fold(-0.375, 0.625, 0.625, -0.375, { mark: true }),
  ),
  step(
    "위 모서리를 이번에는 오른쪽 가장자리의 표시에 맞춰 접었다 펴요.",
    "좌우에 마주 보는 사선 접은 선이 생겼어요.",
    fold(-0.625, -0.375, 0.375, 0.625, { mark: true }),
  ),
  step(
    "접은 선을 따라 왼쪽과 오른쪽 아래를 차례로 접어 올린 다음, 위 삼각형을 아래로 접어요.",
    "세 모서리가 아래 표시에서 만나 납작한 연 모양 밑모양이 됐어요.",
    fold(0.625, -0.375, -0.375, 0.625),
    fold(0.375, 0.625, -0.625, -0.375),
    fold(-1, 0.25, 1, 0.25),
  ),
  step(
    "왼쪽과 오른쪽 모서리를 세로 중심선에 맞춰 접어요.",
    "양옆 모서리가 중심선에 닿아 길쭉한 다트 모양이 됐어요.",
    together(
      fold(-0.3125, -1, -0.3125, 1),
      fold(0.3125, 1, 0.3125, -1),
    ),
  ),
  step(
    "오른쪽 절반을 뒤로 접어 반으로 접고, 반시계 방향으로 90도 돌려요.",
    "머리가 왼쪽, 꼬리가 오른쪽에 있는 옆모습이 됐어요.",
    fold(0, 1, 0, -1, { angle: -180 }),
    rotate(90),
  ),
  step(
    "왼쪽 위 모서리를 비스듬한 선을 따라 오른쪽 위로 접어 올려요.",
    "머리 끝이 등 위로 솟아 뿔처럼 튀어나왔어요.",
    fold(0.24, -0.3125, 0.04, 0, { tag: "head" }),
  ),
  step(
    "방금 세운 부분만 잡고 위쪽 끝을 왼쪽으로 꺾어요.",
    "머리 앞에 짧은 뿔이 나왔어요.",
    fold(0, 0.063, 0.2, -0.177, { select: l => l.tags.includes("head") }),
  ),
  step(
    "아래쪽 앞뒤 모서리를 위로 접어 넣어 발을 만들어요.",
    "짧은 뿔과 긴 꼬리가 있는 스티라코사우루스 완성!",
    together(
      fold(0.22, -0.3125, 0.094, -0.2),
      fold(0.78, -0.22, 0.55, -0.3125),
    ),
  ),
]);
