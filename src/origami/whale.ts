import { Vector3 } from "three";
import { custom, flip, fold, foldPaper, line, rotate, split, step, together, turn, type Layer } from "./folding";

// Traditional whale — https://origami.me/whale/
const h = Math.SQRT2 - 1, a = 1 - h;
const c = 0.25;
const f = 1 / Math.SQRT2;

// Close the kite folds together. The ear tip is shared by two triangles: its
// distances to their other corners determine the point above the moving rim.
const collapse = custom(layers => {
  const base: Layer[] = [];
  const ears = [-1, 1].map(sign => {
    const upper: Layer[] = [], lower: Layer[] = [], fin: Layer[] = [];
    const root = new Vector3(sign * h, 0);
    const top = line(sign * h, 0, 0, 1), bottom = line(sign * h, 0, 0, -1);
    for (const layer of layers) {
      const mid = layer.vertices.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(layer.vertices.length);
      const x = sign * mid.x;
      if (x <= 0) continue;
      if (x < h * (1 - Math.abs(mid.y))) base.push(layer);
      else if (mid.y < 0) (x > h * (1 - mid.y) ? fin : lower).push(layer);
      else split(layer, line(sign * h, 0, sign * f, 1 - f), sign > 0 ? fin : upper, sign > 0 ? upper : fin);
    }
    const triangles = fin.map(layer => ({ ...layer, tags: ["fin"] }));
    const n = top[1].clone().sub(root).normalize(), s = bottom[1].clone().sub(root).normalize();
    return (t: number) => {
      const angle = -sign * t * Math.PI;
      const m = new Vector3(sign * f, 1 - f).sub(root).applyAxisAngle(n, angle);
      const b = new Vector3(sign * a, -h).sub(root).applyAxisAngle(s, -angle);
      const u = m.clone().normalize(), v = b.clone().normalize();
      const dot = u.dot(v), k = Math.sin(Math.PI / 8);
      const tip = u.clone().multiplyScalar(f - dot * k).addScaledVector(v, k - dot * f).divideScalar(1 - dot * dot);
      const height = t === 1 ? 0 : Math.sqrt(Math.max(0, 1 - tip.lengthSq()));
      tip.addScaledVector(u.cross(v).normalize(), -sign * height).multiplyScalar(a).add(root);
      m.add(root);
      b.add(root);
      const flaps = triangles.map(layer => {
        const vertices = layer.source.map(p => Math.abs(p.x) > 0.99 ? tip : p.y > 1e-8 ? m : p.y < -1e-8 ? b : root);
        const [p, q, r] = vertices;
        return { ...layer, vertices, normal: q.clone().sub(p).cross(r.clone().sub(p)).normalize() };
      });
      return [...turn(upper, top, -sign * 180 * t), ...turn(lower, bottom, sign * 180 * t), ...flaps];
    };
  });
  return {
    hinges: [line(-h, 0, 0, 1), line(h, 0, 0, 1), line(-h, 0, 0, -1), line(h, 0, 0, -1)],
    at: t => [...base, ...ears[0](t), ...ears[1](t)],
  };
});

export const model = foldPaper("diamond", "white", [
  step("세로 대각선을 접었다 펴요.", "세로 중심선이 생겼어요.", fold(0, 1, 0, -1, { mark: true })),
  step("가로 대각선을 접었다 펴요.", "가운데에 십자 모양 접은 선이 생겼어요.", fold(-1, 0, 1, 0, { mark: true })),
  step("아래쪽 두 변을 세로 중심선에 맞춰 접었다 펴요.", "아래에 마름모꼴 접은 선이 생겼어요.", together(
    fold(0, -1, -a, h, { mark: true }), fold(a, h, 0, -1, { mark: true }),
  )),
  step("위쪽 두 변도 세로 중심선에 맞춰 접었다 펴요.", "위아래 네 변의 접은 선이 가운데에서 만나요.", together(
    fold(-a, -h, 0, 1, { mark: true }), fold(0, 1, a, -h, { mark: true }),
  )),
  step("양쪽 모서리를 들어 올리며 위아래 빗변을 중심선으로 모아요. 튀어나온 두 날개는 위로 눌러요.", "두 날개가 위를 향한 물고기 기본형이 됐어요.", collapse),
  step("위 꼭짓점을 날개 끝 높이에 맞춰 뒤로 접고 종이를 뒤집어요.", "위가 평평해졌어요.", fold(-1, f, 1, f, { angle: -180 }), flip("y")),
  step("왼쪽과 오른쪽 모서리를 조금씩 안으로 접어 가로 중심선에 닿게 해요.", "양옆이 반듯한 세로선이 됐어요.", together(
    fold(-c, -1, -c, 1), fold(c, 1, c, -1),
  )),
  step("오른쪽 절반을 왼쪽으로 접어 포갠 뒤, 반시계 방향으로 90° 돌려요.", "머리 쪽은 왼쪽, 꼬리 쪽은 오른쪽으로 길게 누워요.", fold(0, 1, 0, -1), rotate(90)),
  step("앞뒤의 작은 날개를 사선을 따라 오른쪽 아래로 내려요.", "배 아래로 지느러미가 나왔어요.",
    together(fold(-0.13, -c, 0, 0, { select: l => l.tags.includes("fin") && l.source[0].x < 0 }),
      fold(-0.13, -c, 0, 0, { select: l => l.tags.includes("fin"), angle: -180 }))),
  step("오른쪽 끝을 뒤로 접어 올려 꼬리를 만들어요.", "오른쪽 끝에 꼬리지느러미가 섰어요. 고래 완성!", fold(0.843, 0, 0.699, -0.11, { angle: -180 })),
]);
