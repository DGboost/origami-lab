import { Vector3 } from "three";
import { custom, flip, fold, foldPaper, line, step, together, turn, type Layer } from "./folding";

// Traditional butterfly — https://origami.me/butterfly/
// At either end of the folded doors, each corner is a fan of four triangles.
// In local half-square units the two rim points X,Y travel on circles. The
// original corner D stays one unit from both and √2 from the fan's centre.
function spread(side: number) {
  return custom(layers => {
    const base: Layer[] = [];
    const fan = layers.flatMap(layer => {
      const centre = new Vector3();
      for (const p of layer.source) centre.add(p);
      centre.divideScalar(layer.source.length);
      const x = Math.abs(centre.x), y = centre.y * side;
      if (y < 0 || (y < 0.5 && x + y < 1)) {
        base.push(layer);
        return [];
      }
      const order = y < 0.5 ? 0 : x < 0.5 ? 3 : x > y ? 1 : 2;
      return [{ layer, order, sign: Math.sign(centre.x) }];
    }).sort((a, b) => a.order - b.order);
    const h = side * 0.5;
    return {
      hinges: [line(-0.5, h, 0.5, h), line(-0.5, h, 0, 0), line(0, 0, 0.5, h)],
      at(t) {
        const a = Math.PI * t, c = Math.cos(a), s = Math.sin(a);
        const X = new Vector3(-(1 + c) / 2, (c - 1) / 2, s / Math.SQRT2);
        const Y = new Vector3(0, c, s);
        const dot = X.dot(Y);
        const D = t === 1 ? new Vector3(1, -1, 0) : X.clone().add(Y).divideScalar(1 + dot)
          .addScaledVector(Y.clone().cross(X).normalize(), Math.sqrt(2 * dot / (1 + dot)));
        const panels = fan.map(({ layer, sign }) => {
          const vertices = layer.source.map(p => {
            const u = Math.round(2 * Math.abs(p.x) - 1), v = Math.round(2 * p.y * side - 1);
            const r = u === 1 ? (v === 1 ? D : v === 0 ? X : new Vector3(-1, -1))
              : v === 1 ? new Vector3(u, Y.y, Y.z) : new Vector3(u, v);
            return new Vector3(sign * (1 + r.x) / 2, side * (1 + r.y) / 2, r.z / 2);
          });
          const [p, q, r] = vertices;
          const normal = q.clone().sub(p).cross(r.clone().sub(p)).normalize();
          return { ...layer, vertices, normal };
        });
        return [...base, ...panels];
      },
    };
  });
}

export const bottomFan = (layer: Layer) => layer.source.every(p => p.y <= 1e-8 && Math.abs(p.x) - p.y >= 1 - 1e-8);
const lower = (layer: Layer) => layer.source.every(p => p.y <= 1e-8);
const left = (layer: Layer) => layer.source.every(p => p.x <= 1e-8);

export const windmillBase = [
  step("종이를 가로로 반 접었다 펴요.", "가운데에 가로 자국이 생겼어요.",
    fold(1, 0, -1, 0, { mark: true })),
  step("왼쪽 변을 오른쪽 변에 맞춰 세로로 접었다 펴요.", "가로 자국과 세로 자국이 십자로 만났어요.",
    fold(0, -1, 0, 1, { mark: true })),
  step("색깔 면이 위로 오도록 종이를 뒤집어요.", "이제 색깔 면이 보여요.",
    flip("x")),
  step("왼쪽 아래 모서리를 오른쪽 위 모서리에 포갰다가 펼쳐요.", "대각선 자국이 하나 생겼어요.",
    fold(1, -1, -1, 1, { mark: true })),
  step("다른 대각선도 접었다 펴요.", "두 대각선이 가운데에서 만났어요.",
    fold(-1, -1, 1, 1, { mark: true })),
  step("오른쪽 위 모서리를 가운데로 접었다 펴요.", "모서리에서 가운데로 가는 자국이 생겼어요.",
    fold(0, 1, 1, 0, { mark: true })),
  step("왼쪽 위 모서리도 가운데로 접었다 펴요.", "두 자국이 윗변의 한가운데에서 만났어요.",
    fold(-1, 0, 0, 1, { mark: true })),
  step("왼쪽 아래 모서리도 가운데로 접었다 펴요.", "아래쪽에도 자국이 생겼어요.",
    fold(0, -1, -1, 0, { mark: true })),
  step("오른쪽 아래 모서리도 가운데로 접었다 펴요.", "네 모서리 자국이 작은 마름모를 만들었어요.",
    fold(1, 0, 0, -1, { mark: true })),
  step("흰 면이 위로 오도록 다시 뒤집어요.", "흰 면에 자국이 비쳐 보여요.",
    flip("x")),
  step("왼쪽 변을 세로 중심선에 맞춰 접었다 펴요.", "왼쪽에 반을 접는 자국이 생겼어요.",
    fold(-0.5, -1, -0.5, 1, { mark: true })),
  step("오른쪽 변도 세로 중심선에 맞춰 접었다 펴요.", "세로로 네 칸이 나뉘었어요.",
    fold(0.5, 1, 0.5, -1, { mark: true })),
  step("아랫변을 가로 중심선에 맞춰 접었다 펴요.", "아래쪽에 가로 자국이 생겼어요.",
    fold(1, -0.5, -1, -0.5, { mark: true })),
  step("윗변도 가로 중심선에 맞춰 접었다 펴요.", "준비할 자국을 모두 냈어요.",
    fold(-1, 0.5, 1, 0.5, { mark: true })),
  step("왼쪽 변을 세로 중심선까지 접어요.", "왼쪽 가장자리가 가운데에 붙었어요.",
    fold(-0.5, -1, -0.5, 1)),
  step("오른쪽 변도 세로 중심선까지 접어요.", "양옆이 모여 종이가 길쭉해졌어요.",
    fold(0.5, 1, 0.5, -1)),
  step("윗변을 가운데로 내리면서 안쪽 두 귀를 양옆으로 꺼내 눌러요.", "위에 사다리꼴이 생겼어요.", spread(1)),
  step("아랫변도 가운데로 올리며 두 귀를 꺼내 눌러요.", "두 사다리꼴이 맞닿아 육각형이 됐어요.", spread(-1)),
];

export const model = foldPaper("square", "white", [
  ...windmillBase,
  step("아래 사다리꼴의 양 끝을 잡고 사선을 따라 아래로 접어요.", "가운데에 뾰족한 끝 두 개가 만나요.",
    together(fold(-0.5, -0.5, 0, 0, { select: bottomFan }), fold(0, 0, 0.5, -0.5, { select: bottomFan }))),
  step("위쪽 사다리꼴 전체를 가운데 가로선을 따라 뒤로 넘겨요.", "긴 날개가 뒤에 보여요.",
    fold(-1, 0, 1, 0, { angle: -180 })),
  step("앞쪽 두 겹의 바깥 모서리를 아래 사선의 중점과 위 꼭짓점을 잇는 선을 따라 안으로 접어요.", "아랫날개 폭이 좁아졌어요.",
    together(fold(-0.25, -0.75, -0.5, 0, { select: lower }), fold(0.5, 0, 0.25, -0.75, { select: lower }))),
  step("왼쪽 절반을 오른쪽에 포개요.", "두 날개가 나란히 겹쳐졌어요.", fold(0, -1, 0, 0)),
  step("맨 위 날개를 왼쪽으로 열어요. 위쪽은 조금 넓게, 아래쪽은 좁게 남겨요.", "한쪽 날개가 살짝 위로 향해요.",
    fold(0.135, 0, 0, -0.5, { select: left, angle: 160 })),
  step("종이를 좌우로 뒤집어요.", "아직 펴지 않은 날개가 위에 있어요.", flip("y")),
  step("반대 날개도 같은 각도로 접고, 몸통을 잡고 양쪽 날개를 펼쳐요.", "위아래 날개가 한 쌍씩 달린 나비 완성!",
    fold(0, -0.5, -0.135, 0, { select: layer => !left(layer), angle: 160 }),
    custom(layers => {
      const moving = layers.filter(left), fixed = layers.filter(l => !left(l));
      const hinge = line(0, -0.5, 0, 0);
      return { hinges: [hinge], at: t => [...turn(moving, hinge, 180 * t).reverse(), ...fixed] };
    })),
]);
