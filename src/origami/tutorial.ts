import { Vector3 } from "three";
import type { Edge, PaperPose } from "./lessons";

export const tutorial = [
  { instruction: "왼쪽 꼭짓점을 오른쪽 꼭짓점에 맞춰 접어요.", checkpoint: "세모가 됐어요!" },
  { instruction: "위에 있는 종이를 왼쪽으로 다시 펼쳐요.", checkpoint: "가운데에 접은 선이 생겼어요." },
  { instruction: "왼쪽 아래 변을 가운데 선에 맞춰 접어요.", checkpoint: "왼쪽을 접었어요." },
  { instruction: "오른쪽 아래 변도 가운데 선에 맞춰 접어요.", checkpoint: "연 모양 완성!" },
] as const;

const [T, P, L, B, R, Q] = [0, 1, 2, 3, 4, 5] as const;
const a = 2 - Math.SQRT2;

export const kitePattern = {
  file_spec: 1.2,
  frame_classes: ["creasePattern"],
  vertices_coords: [[0, 1], [-a, 1 - a], [-1, 0], [0, -1], [1, 0], [a, 1 - a]],
  edges_vertices: [
    [B, T], [B, P], [B, Q],
    [T, P], [P, L], [L, B], [B, R], [R, Q], [Q, T],
  ],
  edges_assignment: ["V", "V", "V", "B", "B", "B", "B", "B", "B"],
  faces_vertices: [[T, P, B], [T, B, Q], [B, P, L], [Q, B, R]],
} as const;

const vertices = kitePattern.vertices_coords.map(([x, y]) => new Vector3(x, y, 0));
const front = new Vector3(0, 0, 1);

function foldAlong([start, end]: readonly [number, number], corner: Vector3) {
  const hinge: Edge = [vertices[start], vertices[end]];
  const [base, endpoint] = hinge;
  const axis = endpoint.clone().sub(base).normalize();
  return {
    hinge,
    flap(angle: number) {
      const tip = corner.clone().sub(base).applyAxisAngle(axis, angle).add(base);
      return { vertices: [base, endpoint, tip], normal: front.clone().applyAxisAngle(axis, angle) };
    },
  };
}

const [centerEdge, leftEdge, rightEdge] = kitePattern.edges_vertices;
const [, , leftFace, rightFace] = kitePattern.faces_vertices;
const left = vertices[leftFace[2]];
const right = vertices[rightFace[2]];
const centerFold = foldAlong(centerEdge, left);
const leftFold = foldAlong(leftEdge, left);
const rightFold = foldAlong(rightEdge, right);
const [bottom, top] = centerFold.hinge;
const [, p] = leftFold.hinge;
const [, q] = rightFold.hinge;
const foldedLeft = leftFold.flap(Math.PI);

export function paperAt(position: number): PaperPose {
  if (position < 2) {
    const moving = centerFold.flap(Math.PI * (position < 1 ? position : 2 - position));
    return {
      panels: [{ vertices: [top, bottom, right], normal: front }, moving],
      crease: null,
      hinges: Number.isInteger(position) ? [centerFold.hinge] : [],
    };
  }

  // Outlined panels must not introduce a crease before the flap starts lifting.
  if (position === 2) {
    return {
      panels: [{ vertices: [top, left, bottom, right], normal: front }],
      crease: centerFold.hinge,
      hinges: [leftFold.hinge],
    };
  }
  const lastStep = position > 3;
  const panels = [{ vertices: [top, p, bottom, lastStep ? q : right], normal: front }];
  if (lastStep) {
    panels.push(foldedLeft, rightFold.flap(Math.PI * (3 - position)));
  } else {
    panels.push(leftFold.flap(Math.PI * (position - 2)));
  }
  return {
    panels,
    crease: centerFold.hinge,
    hinges: position === 3 ? [rightFold.hinge] : [],
  };
}
