import { Vector3 } from "three";
import { bottom, bow, creaseAngle, face, giraffeBaseAt, ochre, point, rotation, sidesOfPaper, spin, top, up, waist } from "./giraffeBase";
import type { Layers, Panel } from "./giraffeBase";
import type { Edge, PaperPose } from "./lessons";

// Caleb Witte's giraffe, following the sequence at https://origami.me/giraffe/ .
export const giraffeSteps = [
  { instruction: "왼쪽 끝을 오른쪽 끝에 맞춰 접었다 펼쳐요.", checkpoint: "세로 중심선이 생겼어요." },
  { instruction: "아래쪽 두 변을 중심선에 맞춰 접었다 펼쳐요.", checkpoint: "양쪽에 긴 사선이 생겼어요." },
  { instruction: "종이를 좌우로 뒤집어요.", checkpoint: "흰 면이 보이나요?" },
  { instruction: "두 사선을 중심선에 모으고 바깥쪽은 다시 펴요.", checkpoint: "양옆에 작은 색깔 삼각형이 보여요." },
  { instruction: "오른쪽 색 경계선을 따라 위 꼭짓점을 접었다 펴요.", checkpoint: "오른쪽에 빗금이 생겼어요." },
  { instruction: "왼쪽도 접었다 펴고 종이를 뒤집어요.", checkpoint: "색깔 면이 보이게 놓아요." },
  { instruction: "왼쪽 위 모서리를 오른쪽 아래 변에 맞춰요. 점선까지만 눌렀다 펴요.", checkpoint: "가운데까지만 선을 냈어요." },
  { instruction: "반대쪽도 모서리를 맞추고 점선까지만 눌렀다 펴요.", checkpoint: "두 선이 가운데에서 만나요." },
  { instruction: "위 양쪽 모서리를 잇는 선을 따라 위 끝을 접었다 펴요.", checkpoint: "위에 가로선이 생겼어요." },
  { instruction: "종이를 다시 좌우로 뒤집어요.", checkpoint: "흰 면이 앞으로 왔어요." },
  { instruction: "왼쪽 맨 위 한 겹만 가까운 사선에 맞추고 가운데까지 눌렀다 펴요.", checkpoint: "왼쪽에 짧은 선이 생겼어요." },
  { instruction: "같은 변을 중심선에 맞추고 방금 만든 선부터 아래 끝까지 눌렀다 펴요.", checkpoint: "아래쪽에 긴 선이 생겼어요." },
  { instruction: "오른쪽도 위 한 겹에 짧은 선과 긴 선을 차례로 만들어요.", checkpoint: "두 쪽의 접은 선이 대칭이에요." },
  { instruction: "양옆을 접은 선대로 안으로 모으며 아래 끝을 위로 들어 올려요.", checkpoint: "가운데에 긴 삼각형이 생겼어요." },
  { instruction: "위아래가 바뀌도록 종이를 뒤집어요.", checkpoint: "짧고 평평한 변이 위로 왔어요." },
  { instruction: "뒤쪽의 긴 날개를 올리고 양쪽을 접은 선대로 오므려요.", checkpoint: "완전히 납작하게 누르지 마세요." },
  { instruction: "긴 날개와 몸통을 함께 잡고 오른쪽 절반을 뒤로 접어요.", checkpoint: "양쪽 다리가 포개졌어요." },
  { instruction: "종이를 시계 반대 방향으로 90° 돌려요.", checkpoint: "긴 날개가 왼쪽에 있어요." },
  { instruction: "왼쪽의 긴 날개를 벌려 바깥으로 뒤집어 목을 세워요.", checkpoint: "긴 목이 위로 올라왔어요." },
  { instruction: "목 끝을 비스듬히 접었다 펴서 머리 위치를 잡아요.", checkpoint: "머리 각도는 조금 달라도 괜찮아요." },
  { instruction: "목 끝을 벌려 방금 낸 선을 따라 왼쪽으로 뒤집어 접어요.", checkpoint: "왼쪽을 향한 머리가 생겼어요." },
  { instruction: "뾰족한 코끝을 두 겹 사이로 밀어 넣어요.", checkpoint: "주둥이가 짧아졌어요." },
  { instruction: "몸통을 벌려 오른쪽 끝을 안으로 넣고 다시 위로 꺾어요.", checkpoint: "뒷다리 위로 꼬리가 솟았어요." },
  { instruction: "종이가 겹치는 선을 따라 꼬리를 왼쪽으로 접었다 펴요.", checkpoint: "꼬리를 꺾을 선이 생겼어요." },
  { instruction: "꼬리를 안팎으로 꺾어 내리고 다리가 아래로 오도록 돌려요.", checkpoint: "기린 완성!" },
];

const [left, right] = sidesOfPaper;
const cross: Edge = [left.pivot, right.pivot];
const horizontal: Edge = [point(-1, 0.5), point(1, 0.5)];
const around = (edge: Edge, angle: number) => spin(edge, rotation(edge, angle));
const gold = (...vertices: Vector3[]): Panel => ({ ...face(ochre, ...vertices), doubleSided: true });
const middle = point(0, right.pivot.y);
const pleats = sidesOfPaper.map(({ sign, wide, pivot, shallow, steep }) => {
  // Reflect the landing point back onto the original outer edge to locate the short reverse fold.
  const corner = around(shallow, Math.PI).at(waist);
  const reverse: Edge = [pivot, corner];
  return { sign, wide, pivot, steep, shallow, reverse, corner };
});
const collapseLines = [cross, ...pleats.flatMap(({ steep, reverse }) => [steep, reverse])];

// The four creases at each pivot must close together. The inward solution of the
// fixed tip-to-corner distance gives tan(side/2) = ratio * tan(lift/2).
const axis = right.wide.clone().sub(right.pivot).normalize();
const height = middle.y - bottom.y;
const ratio = (height + axis.y * right.pivot.distanceTo(bottom)) / (height * axis.x - right.pivot.x * axis.y);
const shoulderCenter = point(0, left.shoulder.y);
const fixed: Panel[] = [];
for (const { shoulder, wide, pivot } of sidesOfPaper) {
  // Put old creases on the stationary layers, so the rising flap can cover them.
  fixed.push(
    face(up, top, shoulder, shoulderCenter),
    face(up, shoulderCenter, shoulder, pivot, middle),
    face(ochre, shoulder, bow, middle, pivot),
    face(up, bow, wide, waist),
    face(up, waist, wide, pivot, middle),
  );
}

function collapse(t: number): Layers {
  const angle = Math.PI * t;
  const sideAngle = 2 * Math.atan2(ratio * Math.sin(angle / 2), Math.cos(angle / 2));
  const lift = rotation(cross, -angle);
  const tip = spin(cross, lift).at(bottom);
  const normal = up.clone().applyQuaternion(lift);
  const panels = [...fixed];
  for (const { sign, wide, pivot, corner, shallow } of pleats) {
    const turn = rotation(shallow, sign * sideAngle);
    const tucked = spin(shallow, turn).at(corner);
    const inside = tip.clone().sub(pivot).cross(tucked.clone().sub(pivot)).normalize().multiplyScalar(sign);
    panels.push(face(inside, pivot, tip, tucked), face(up.clone().applyQuaternion(turn), pivot, wide, tucked));
  }
  // Keep the seam on the raised sheet, not drawn over the back when step 15 flips it.
  panels.push(face(normal, left.pivot, middle, tip), face(normal, middle, right.pivot, tip));
  return { panels, creases: [] };
}

const collapsed = collapse(1);
function flip(t: number): Layers {
  const turn = rotation(horizontal, Math.PI * t);
  const { panel, edge } = spin(horizontal, turn);
  return { panels: collapsed.panels.map(panel), creases: collapsed.creases.map(edge), layerNormal: up.clone().applyQuaternion(turn) };
}

// Work in the side-view coordinates of step 18. Undoing the 90° turn gives step 17.
const hip = point(left.shoulder.y, left.shoulder.x);
const foot = point(left.wide.y, left.wide.x);
const ankle = point(left.toe.y, left.toe.x);
const rim = point(left.pivot.y, left.pivot.x);
const root = point(middle.y, 0);
const peak = point(middle.y + height, 0);
const spine = point(waist.y, 0);
const heel = point(0.57, 0);
const rump = point(hip.x, 0);
const tail = point(1, 0);
const center: Edge = [spine, tail];
const liftLines: Edge[] = [[spine, foot], [spine, point(foot.x, -foot.y)]];
const leftCrimp: Edge = [hip, heel], rightCrimp: Edge = [hip, rump];
const torso = gold(spine, heel, hip, ankle, foot);
const rear = [gold(heel, hip, rump), gold(hip, rump, tail)];

// The neck and collar are the original flap reflected in the crease from step 16.
const folded = around(liftLines[0], -Math.PI);
const chest = folded.at(rim);
const collar = folded.at(root);
const lowered = folded.at(peak);
const shoulder: Edge = [spine, chest];
const neckTip = around(shoulder, -Math.PI).at(lowered);
const foreleg = gold(foot, spine, chest);
const bib = gold(chest, spine, collar);
const closedNeck = gold(chest, spine, lowered);
const openingAngle = Math.PI / 2;
const hingeSlope = (foot.x - spine.x) / foot.distanceTo(spine);
const balanceAxis: Edge = [spine, point(spine.x, 1)];
const openTilt = 35 * Math.PI / 180;

function foldBody(raise: number, close: number) {
  // Both halves share the same neck ridge. Solve the diagonal hinge angle so their
  // ridge endpoints coincide while the right half travels behind the left.
  const bend = openingAngle * raise + (Math.PI - openingAngle) * close;
  const diagonal = 2 * Math.atan2(Math.sin(bend / 2), hingeSlope * Math.cos(bend / 2));
  const leftTilt = openingAngle * raise * (1 - close) / 2;
  // Tip the open model forward as in the demonstration, then lay it flat on closing.
  const balance = around(balanceAxis, openTilt * raise * (1 - close));
  const front: Panel[] = [], back: Panel[] = [];
  let ridge = peak;
  for (const [i, hinge] of liftLines.entries()) {
    const side = (p: Vector3) => i === 0 ? p : point(p.x, -p.y);
    const half = around(center, leftTilt - i * bend);
    const lift = around(hinge, i === 0 ? -diagonal : diagonal);
    const body = [torso, ...rear].map(panel => half.panel({ ...panel, vertices: panel.vertices.map(side) }));
    const foldedRim = side(rim);
    const leg = half.panel(lift.panel(gold(side(foot), spine, foldedRim)));
    const yoke = half.panel(lift.panel(gold(foldedRim, spine, root)));
    const neck = half.panel(lift.panel(gold(foldedRim, spine, peak)));
    if (i === 0) {
      ridge = neck.vertices[2];
      if (diagonal < Math.PI / 2) front.push(neck, ...body, leg, yoke);
      else front.push(...body, leg, yoke, neck);
    } else {
      back.push(neck, ...body, leg, yoke);
    }
  }
  return {
    panels: [...back, ...front].map(balance.panel),
    creases: [],
    hinges: [[balance.at(ridge), spine], balance.edge(center)] as Edge[],
  };
}

// Intersect the neck and snout edges with their crease lines. Shared corners stay joined at any angle.
function intersect(a: Vector3, b: Vector3, distance: (p: Vector3) => number) {
  return a.clone().lerp(b, distance(a) / (distance(a) - distance(b)));
}
const headLine = (v: Vector3) => v.y - 0.48 + (v.x + 0.09) * 0.245;
const jaw = intersect(spine, neckTip, headLine);
const crown = intersect(chest, neckTip, headLine);
const head: Edge = [jaw, crown];
const upright = gold(spine, jaw, crown, chest);
const pointed = gold(jaw, crown, neckTip);
const muzzle = around(head, Math.PI).at(neckTip);
const temple = jaw.clone().lerp(crown, 0.58);
const forehead = around([jaw, muzzle], Math.PI).at(temple);
const snout = jaw.clone().sub(muzzle).normalize();
const noseLine = (v: Vector3) => snout.dot(v) - snout.dot(muzzle) - 0.115;
const chin = intersect(muzzle, crown, noseLine);
const ridge = intersect(muzzle, jaw, noseLine);
const brow = intersect(muzzle, forehead, noseLine);
const nose: Edge = [chin, brow];

function neckAndHead(position: number): Panel[] {
  if (position < 19) {
    const angle = Math.PI * (position - 18);
    const lift = around(shoulder, -angle);
    // Spread the two layers about their common long edge, then close them over the shoulder.
    const outer = around([chest, lowered], 0.9 * Math.sin(angle)).panel(closedNeck);
    return [bib, lift.panel(outer), lift.panel(closedNeck)];
  }
  if (position <= 20) {
    return [upright, around(head, creaseAngle(position - 19)).panel(pointed)];
  }
  if (position < 21) {
    const angle = Math.PI * (position - 20);
    const fold = around(head, angle);
    const upper = around([jaw, neckTip], -angle).panel(gold(jaw, temple, neckTip));
    const flap = fold.panel(upper);
    return [upright, fold.panel(pointed), flap, gold(jaw, crown, flap.vertices[1])];
  }

  const tuck = around(nose, -Math.PI * Math.min(1, position - 21));
  return [
    upright, gold(jaw, crown, forehead), tuck.panel(gold(chin, muzzle, brow, ridge)),
    gold(jaw, crown, chin, ridge), gold(jaw, ridge, brow, forehead),
  ];
}

// Each crimp has two hinges. The second is carried by the first, not fixed in world space.
function crimp(first: Edge, second: Edge, inner: Panel, outer: Panel, progress: number) {
  const inside = around(first, Math.PI * progress);
  const outside = around(second, -Math.PI * progress);
  return [inside.panel(inner), inside.panel(outside.panel(outer))];
}

const tailTip = around(leftCrimp, Math.PI).at(around(rightCrimp, Math.PI).at(tail));
const tailKnee = tailTip.clone().lerp(hip, 0.525);
const tailCrimp: Edge = [heel, tailKnee];
const standingAngle = Math.atan2(hip.y - foot.y, hip.x - foot.x);

function profile(position: number): Panel[] {
  const body = [torso, foreleg, ...neckAndHead(position)];
  if (position < 23) {
    const fold = Math.max(0, position - 22);
    return [...crimp(leftCrimp, rightCrimp, rear[0], rear[1], fold), ...body];
  }
  if (position < 24) {
    const precrease = around(leftCrimp, -creaseAngle(position - 23));
    return [...body, precrease.panel(gold(heel, hip, tailTip))];
  }
  const fold = Math.min(1, (position - 24) * 1.5);
  return [...crimp(leftCrimp, tailCrimp, gold(heel, hip, tailKnee), gold(heel, tailKnee, tailTip), fold), ...body];
}

const openBody = foldBody(1, 0);
const sideView = profile(18);
const guides: Edge[][] = [collapseLines, [], liftLines, openBody.hinges, [], [shoulder], [head], [head], [nose],
  [leftCrimp, rightCrimp], [leftCrimp], [leftCrimp, tailCrimp], []];

export function giraffeAt(position: number): PaperPose {
  if (position < 13) return giraffeBaseAt(position);
  const step = Math.floor(position), t = position - step;
  const hinges = t === 0 ? guides[step - 13] : [];
  if (position === 13) return { ...giraffeBaseAt(13), hinges };

  let layers: Layers;
  let angle = 0, scale = 1, centerX = 0, centerY = 0;
  if (position < 15) {
    layers = position < 14 ? collapse(t) : flip(t);
    // Reframe only as the raised flap lands so the crease stays still while lifting.
    const finish = position < 14 ? Math.max(0, 4 * t - 3) : 1;
    const reframe = finish * finish * (3 - 2 * finish);
    centerY = 0.5 * reframe;
    scale += 0.5 * reframe;
  } else {
    const raise = Math.min(1, position - 15);
    const close = Math.min(1, Math.max(0, position - 16));
    const turn = Math.min(1, Math.max(0, position - 17));
    const neck = Math.min(1, Math.max(0, position - 18));
    const stand = Math.max(0, 1 - (25 - position) * 3);
    if (position === 16) layers = openBody;
    else if (position < 17) layers = foldBody(raise, close);
    else layers = { panels: position <= 18 ? sideView : profile(position), creases: [] };
    angle = (turn - 1) * Math.PI / 2 - stand * standingAngle;
    centerX = 0.5 - 0.38 * raise + 0.11 * close + 0.07 * neck - 0.05 * stand;
    centerY = -0.2 * close + 0.3 * neck - 0.08 * Math.min(1, Math.max(0, position - 20));
    scale = 1.5 - 0.22 * raise - 0.14 * close + 0.14 * neck + 0.26 * stand;
  }
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const transform = (p: Vector3) => {
    const x = p.x - centerX, y = p.y - centerY;
    return new Vector3(x * cos - y * sin, x * sin + y * cos, p.z).multiplyScalar(scale);
  };
  const edge = ([a, b]: Edge): Edge => [transform(a), transform(b)];
  const panels = layers.panels.map(panel => ({
    ...panel, vertices: panel.vertices.map(transform), normal: panel.normal.clone().applyAxisAngle(up, angle),
  }));
  return {
    panels, crease: null, creases: layers.creases.map(edge), hinges: hinges.map(edge), layerNormal: layers.layerNormal,
    movingStacks: step === 13 ? [{ start: fixed.length, end: panels.length, topNormal: panels[panels.length - 1].normal }] : undefined,
  };
}

function foldedModel() {
  const vertices_coords: number[][] = [];
  const faces_vertices = giraffeAt(25).panels.map(({ vertices }) => {
    const ids = vertices.map(({ x, y }) => {
      const index = vertices_coords.findIndex(([u, v]) => Math.abs(u - x) + Math.abs(v - y) < 1e-8);
      return index === -1 ? vertices_coords.push([x, y]) - 1 : index;
    });
    const area = vertices.reduce((sum, a, i) => {
      const b = vertices[(i + 1) % vertices.length];
      return sum + a.x * b.y - a.y * b.x;
    }, 0);
    return area > 0 ? ids : ids.reverse();
  });
  return { file_spec: 1.2, frame_classes: ["foldedForm"], file_title: "Giraffe — Caleb Witte", vertices_coords, faces_vertices };
}

export const giraffeModel = foldedModel();
