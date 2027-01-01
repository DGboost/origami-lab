import { Vector3 } from "three";
import { custom, flip, fold, foldPaper, line, split, step, together, type Layer } from "./folding";

// Traditional standing crow — https://origami.me/crow/
// Make the four-layer square in two passes, then open its opposite petals.
const h = Math.SQRT1_2, w = 1 - h;
const onRight = (l: Layer) => l.source.every(p => p.x >= -1e-8);
const front = (l: Layer) => l.source.every(p => p.x >= Math.abs(p.y) - 1e-8);
const back = (l: Layer) => l.source.every(p => -p.x >= Math.abs(p.y) - 1e-8);
const nearFoot = (l: Layer) => l.source.every(p => p.y >= Math.abs(p.x) - 1e-8);
const farFoot = (l: Layer) => l.source.every(p => -p.y >= Math.abs(p.x) - 1e-8);
const upper = line(-w, -w, w, -w);
const sides = [line(0, -1, -w, -w), line(w, -w, 0, -1)];

// Each side corner is shared by a rising petal and a stationary inner leaf.
// Its distances to their tips stay h, and to the outer crease endpoint stay w.
function petal(first: boolean) {
  return custom(layers => {
    const fixed: Layer[] = [], panels: Layer[] = [];
    for (const l of layers) {
      if (onRight(l) !== first) {
        fixed.push(l);
        continue;
      }
      const below: Layer[] = [];
      split(l, upper, below, fixed);
      for (const p of below) {
        const middle: Layer[] = [];
        split(p, sides[0], middle, panels);
        for (const m of middle) split(m, sides[1], panels, panels);
      }
    }
    const lifts = first ? front : back;
    panels.sort((a, b) => Number(lifts(a)) - Number(lifts(b)));
    return {
      hinges: [upper, ...sides],
      at(t) {
        const angle = t * Math.PI, sign = first ? 1 : -1;
        const c = Math.cos(angle / 2), s = Math.sin(angle / 2), k = w / h;
        const r = 2 * w * c / (c * c + k * k);
        const tip = new Vector3(0, -w - h * Math.cos(angle), sign * h * Math.sin(angle));
        const moving = panels.map(layer => {
          const vertices = layer.vertices.map(p => {
            if (p.y < -1 + 1e-8 && lifts(layer)) return tip;
            if (Math.abs(p.x) < 0.5 - 1e-8) return p;
            return new Vector3(Math.sign(p.x) * r * c, -w - k * r * c, sign * k * r * s);
          });
          const [a, b, d] = vertices;
          const normal = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
          return { ...layer, vertices, normal, tags: [...layer.tags, "petal"] };
        });
        return first ? [...fixed, ...moving] : [...moving.reverse(), ...fixed];
      },
    };
  });
}

export const model = foldPaper("diamond", "both", [
  step("위아래, 좌우 꼭짓점을 차례로 맞춰 접었다 펴요.", "가운데에 십자 자국이 생겼어요.",
    fold(-1, 0, 1, 0, { mark: true }), fold(0, -1, 0, 1, { mark: true })),
  step("종이를 좌우로 뒤집어요.", "마름모 방향은 그대로예요.", flip("y")),
  step("서로 마주 보는 두 변을 차례로 맞춰 접었다 펴요.", "중심을 지나는 사선 두 개가 더해졌어요.",
    fold(-1, -1, 1, 1, { mark: true }), fold(1, -1, -1, 1, { mark: true })),
  step("왼쪽 위 변을 오른쪽 아래 변에 맞춰 접고 오른쪽 위 변도 왼쪽 아래로 포개요.", "끝이 아래로 열리는 작은 정사각형이에요.",
    fold(-1, -1, 1, 1), fold(-1, 1, 1, -1)),
  step("앞쪽 아래 두 변을 세로 중심선에 맞춰요.", "아래가 좁아진 연 모양이에요.",
    together(fold(0, -1, -w, -w, { select: onRight, tag: "left" }), fold(w, -w, 0, -1, { select: onRight, tag: "right" }))),
  step("위 삼각형을 두 날개 윗변에 맞춰 내렸다 펴요.", "가로로 접은 자국이 남았어요.", fold(-w, -w, w, -w, { mark: true })),
  step("양옆의 날개를 다시 펼쳐요.", "아래쪽이 넓은 정사각형으로 돌아왔어요.",
    together(fold(-w, -w, 0, -1, { select: l => l.tags.includes("left") }), fold(0, -1, w, -w, { select: l => l.tags.includes("right") }))),
  step("앞쪽 아래 끝을 잡고 가로 자국까지 들어 올려요. 양옆을 안으로 모으며 위로 눌러요.", "꽃잎처럼 긴 삼각형이 솟았어요.", petal(true)),
  step("뒷면에서도 아래 끝을 위로 올리며 양옆을 중심으로 모아요.", "위아래가 길고 좁은 새 기본형이에요.", petal(false)),
  step("앞쪽 긴 삼각형만 가로선을 따라 아래로 내려요.", "꼬리가 될 긴 날개가 내려왔어요.",
    fold(-w, -w, w, -w, { select: l => front(l) && l.tags.includes("petal") })),
  step("종이를 좌우로 뒤집어요.", "위쪽에는 머리로 쓸 긴 끝이 남아요.", flip("y")),
  step("아래쪽 두 속겹 중 앞쪽 끝을 왼쪽으로 접었다 펴요.", "한쪽 발에 사선 자국이 생겼어요.", fold(0, -0.78, -0.1, -0.85, { mark: true, select: nearFoot })),
  step("방금 만든 사선을 따라 발을 왼쪽으로 꺾어요.", "왼발이 옆으로 나왔어요.", fold(0, -0.78, -0.1, -0.85, { select: nearFoot })),
  step("반대쪽 속겹도 같은 높이에서 오른쪽으로 접어요.", "두 발이 양옆으로 나왔어요.", fold(0.1, -0.85, 0, -0.78, { select: farFoot })),
  step("세로 중심선을 따라 오른쪽 절반을 왼쪽에 포개요.", "꼬리와 두 발이 겹쳐졌어요.", fold(0, 1, 0, -1)),
  step("위 끝을 왼쪽 아래로 접었다 펴서 머리 크기를 정해요.", "부리를 만들 사선이 생겼어요.", fold(-0.1186, 0.1278, 0, 0.0271, { mark: true })),
  step("같은 선을 따라 끝을 안으로 밀어 넣고 부리를 왼쪽으로 빼요.", "왼쪽을 향한 까마귀 완성!", fold(-0.1186, 0.1278, 0, 0.0271, { tuck: true })),
]);
