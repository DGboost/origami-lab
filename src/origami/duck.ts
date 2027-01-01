import { custom, flip, fold, foldPaper, line, rotate, split, step, together, turn } from "./folding";
import type { Layer } from "./folding";

// Folding sequence: https://origami.me/duck/ (traditional, diagrams by Nick Robinson).
// White side up, diamond corners (0,1) top, (1,0) right, (0,-1) bottom, (-1,0) left.
const h = Math.SQRT2 - 1; // 0.414: side corners after the two kite folds
const a = 2 - Math.SQRT2; // 0.586: where the side edges meet the centre line
const tailA = [-0.28, -0.336] as const; // tail crease ends on the lower-left edge
const tailB = [0, -0.104] as const; // and on the folded right edge
const neckA = [-0.1574, 0.62] as const; // neck crease across the top corner
const neckB = [0, 0.52] as const;
const headA = [-0.1, 0.735] as const;
const headB = [0.065, 0.545] as const;
const neck = (layer: Layer) => layer.tags.includes("neck");

// Inside reverse fold: the flap swings toward the viewer, then tucks under the fixed
// paper. At half way the flap is edge-on, so switching the draw order there is seamless.
const reverseFold = (x1: number, y1: number, x2: number, y2: number, select?: (layer: Layer) => boolean, tag?: string) =>
  custom((layers: Layer[]) => {
    const edge = line(x1, y1, x2, y2);
    const fixed: Layer[] = [], moving: Layer[] = [];
    for (const layer of layers) {
      if (select && !select(layer)) fixed.push(layer);
      else split(layer, edge, fixed, moving);
    }
    const flap = moving.reverse().map(layer => tag ? { ...layer, tags: [...layer.tags, tag] } : layer);
    return {
      hinges: [edge],
      at: (t: number) => {
        const moved = turn(flap, edge, 180 * t);
        return t < 0.5 ? [...fixed, ...moved] : [...moved, ...fixed];
      },
    };
  });

export const model = foldPaper("diamond", "white", [
  step("두 대각선을 각각 접었다 펴요.", "가운데에 십자 모양 접은 선이 생겼어요.",
    fold(0, 1, 0, -1, { mark: true }), fold(-1, 0, 1, 0, { mark: true })),
  step("아래쪽 두 변을 세로 중심선에 맞춰 접어요.", "아래에 색깔 삼각형이 모여 연 모양이 됐어요.", together(
    fold(0, -1, -a, h), fold(a, h, 0, -1),
  )),
  step("위쪽 두 변도 세로 중심선에 맞춰 접어요.", "옆모서리가 가운데로 모여 좁은 마름모가 됐어요.", together(
    fold(-h, 0, 0, 1), fold(0, 1, h, 0),
  )),
  step("종이를 좌우로 뒤집어요.", "뒤집어서 반대쪽 면이 위로 왔어요.", flip("y")),
  step("오른쪽 절반을 왼쪽으로 접어 반으로 나눠요.", "세로로 긴 삼각형이 됐어요.", fold(0, 1, 0, -1)),
  step("아래 꼭짓점을 왼쪽 위로 접었다 펴요.", "아래쪽에 비스듬한 접은 선이 생겼어요.",
    fold(tailB[0], tailB[1], tailA[0], tailA[1], { mark: true })),
  step("방금 만든 선을 따라 아래 끝을 안쪽으로 뒤집어 접어요.", "왼쪽으로 길게 나온 곳이 목이 돼요.",
    reverseFold(tailB[0], tailB[1], tailA[0], tailA[1], undefined, "neck")),
  step("위 꼭짓점을 왼쪽 아래로 접었다 펴요.", "윗부분에 비스듬한 접은 선이 생겼어요.",
    fold(neckA[0], neckA[1], neckB[0], neckB[1], { mark: true })),
  step("그 선을 따라 위 끝을 안쪽으로 뒤집어 접어요.", "위쪽에 뾰족한 꼬리가 생겼어요.",
    reverseFold(neckA[0], neckA[1], neckB[0], neckB[1])),
  step("모델을 시계 방향으로 90° 돌려요.", "긴 목이 위로 올라오고 꼬리는 오른쪽에 있어요.", rotate(-90)),
  step("목 윗부분을 왼쪽 아래로 접었다 펴요.", "목 위쪽에 짧은 접은 선이 생겼어요.",
    fold(headA[0], headA[1], headB[0], headB[1], { mark: true, select: neck })),
  step("그 선을 따라 목 끝을 안쪽으로 뒤집어 접어요.", "왼쪽 위로 머리와 부리가 생겼어요.",
    reverseFold(headA[0], headA[1], headB[0], headB[1], neck)),
  step("몸통 아랫변을 살짝 뒤로 꺾어 바닥을 만들어요.", "꼬리를 치켜든 오리 완성!",
    fold(1, 0.085, -1, 0.085, { angle: -70 })),
]);
