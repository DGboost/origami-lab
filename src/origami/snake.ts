import { flip, fold, foldPaper, step, together, type Layer } from "./folding";

// Zodiac Snake by Oriol Esteve — diagrams by Jimena Candia, tutorial by Florent Fabre.
// Source: https://origami.me/snake/
// Single-sided square paper, coloured side up, diamond orientation.
// The mid-section squash of the source (steps 13-16) is replaced by folding the model in
// half directly; the tail is turned flat on the ground with a 45-degree fold and the
// tongue is formed by folding the front of the hood down so one corner pokes out.

const A = Math.SQRT2 - 1; // 0.41421
const C = 2 - Math.SQRT2; // 0.58579
const R = 3 * Math.SQRT2 - 4; // 0.24264
const H = C * C; // 0.34315
const E = 6 * Math.SQRT2 - 8; // 0.48528
const Y7 = 2 * A - 1; // -0.17157

const has = (layer: Layer, tag: string) => layer.tags.includes(tag);

export const model = foldPaper("diamond", "color", [
  step(
    "색종이를 마름모꼴로 놓고 세로 중심선을 따라 반으로 접었다 펴요.",
    "세로 중심선에 뚜렷한 접은 자국이 생겼어요.",
    fold(0, -1, 0, 1, { mark: true }),
  ),
  step(
    "종이를 좌우로 뒤집어 흰 면이 위로 오게 해요.",
    "흰 면이 위로 오고, 접은 자국은 그대로 세로로 남아 있어요.",
    flip("y"),
  ),
  step(
    "위쪽 두 변을 가운데 세로선에 맞춰 접어요.",
    "위쪽에 색 면이 보이는 삼각형 날개 두 개가 나란히 놓여요.",
    together(
      fold(-C, -A, 0, 1),
      fold(0, 1, C, -A),
    ),
  ),
  step(
    "아래쪽 두 변을 가운데 선에 맞춰 접었다가 펴요. 색 면과 흰 면이 만나는 곳부터 아래 끝까지만 자국을 내요.",
    "아래 삼각형의 양옆에 가운데로 향하는 사선 자국이 생겼어요.",
    together(
      fold(0, -1, -R, -A, { mark: true }),
      fold(R, -A, 0, -1, { mark: true }),
    ),
  ),
  step(
    "아래쪽 두 변을 색 면과 흰 면이 만나는 가로선에 맞춰 접었다가 펴요.",
    "두 사선이 아래 삼각형 안에서 가운데 세로선 위 한 점에서 만나요.",
    fold(R, R - 1, -C, -A, { mark: true }),
    fold(C, -A, -R, R - 1, { mark: true }),
  ),
  step(
    "색깔 면과 흰 면이 만나는 가로선을 따라 아래 꼭짓점을 위로 접어요.",
    "아래 삼각형이 위로 넘어가 색 면이 위로 보이고, 꼭짓점이 가운데 위쪽에 와요.",
    fold(C, -A, -C, -A, { tag: "belly" }),
  ),
  step(
    "5단계에서 낸 두 사선이 만나는 점을 지나도록 윗장을 가로로 내려 접어요.",
    "작은 삼각형 끝이 아래로 내려와 흰 면이 보여요.",
    fold(-H, Y7, H, Y7, { select: layer => has(layer, "belly"), tag: "flap7" }),
  ),
  step(
    "맨 위 꼭짓점을 뒤로 넘겨, 색 면과 흰 면이 만나는 가로선을 따라 산접기해요.",
    "위쪽 삼각형이 뒤로 넘어가고, 모델 아래로 길쭉한 삼각형 끝이 내려와요.",
    fold(-1.2, Y7, 1.2, Y7, { angle: -180, select: layer => !has(layer, "belly") }),
  ),
  step(
    "가운데의 뾰족한 부분을 아래로 당기며 6단계와 7단계에서 접은 것을 펴요.",
    "위쪽에는 색 띠가 남고, 그 아래로 흰 삼각형이 펼쳐지며 아래 끝에 작은 색 삼각형이 보여요.",
    fold(H, Y7, -H, Y7, { select: layer => has(layer, "belly") && has(layer, "flap7") }),
    fold(-1.2, -A, 1.2, -A, { select: layer => has(layer, "belly") }),
  ),
  step(
    "모델을 좌우로 뒤집어요.",
    "뒤쪽 면이 위로 오고, 위는 넓은 색 띠, 가운데는 흰 영역, 아래는 뾰족한 끝이에요.",
    flip("y"),
  ),
  step(
    "왼쪽과 오른쪽 모서리를 각각 아래 삼각형의 변에 맞춰 안으로 접어요.",
    "양옆이 곧은 세로 변이 되어 위쪽이 직사각형처럼 보여요.",
    together(
      fold(-E, -1, -E, 1),
      fold(E, 1, E, -1),
    ),
  ),
  step(
    "모델을 좌우로 뒤집어요.",
    "접어 넣은 안쪽 면이 아래로 가고, 위쪽 사각형과 아래 뾰족한 끝이 보여요.",
    flip("y"),
  ),
  step(
    "세로 중심선을 따라 오른쪽을 왼쪽에 포개요.",
    "폭이 반으로 줄고, 위쪽에 머리 부분, 아래로 뾰족한 몸통 끝이 있는 반쪽 모델이 돼요.",
    fold(0, 1, 0, -1),
  ),
  step(
    "뾰족한 끝을 45도 기울어진 선을 따라 오른쪽 위로 접어 꼬리를 바닥에 눕혀요.",
    "왼쪽에 머리와 몸통이 서 있고, 꼬리가 오른쪽으로 길게 누워요.",
    fold(0, -1, -R, R - 1),
  ),
  step(
    "머리 앞쪽 윗부분을 사선으로 접어 혀를 만들어요.",
    "머리 왼쪽으로 뾰족한 혀가 튀어나와요.",
    fold(-E, -0.29, 0, -0.46),
  ),
  step(
    "머리를 앞쪽으로 살짝 숙여 뱀이 서 있는 자세를 잡아요.",
    "머리가 살짝 앞으로 기울고, 꼬리가 바닥을 받쳐 주는 뱀 모양이 완성돼요.",
    fold(-E, -0.58, 0, -0.50, { angle: 28 }),
  ),
]);
