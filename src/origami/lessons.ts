import type { Vector3 } from "three";
import { batAt, batPatternData, batSteps } from "./bat";
import { elephantAt, elephantPatternData, elephantSteps } from "./elephant";
import { heartAt, heartPatternData, heartSteps } from "./heart";
import { giraffeAt, giraffeModel, giraffeSteps } from "./giraffe";
import { kitePattern, paperAt, tutorial } from "./tutorial";

export type Edge = [Vector3, Vector3];
export type PaperPose = {
  panels: { vertices: Vector3[]; normal: Vector3; doubleSided?: boolean }[];
  crease: Edge | null;
  creases?: Edge[]; // Stationary base strokes, below any moving stacks.
  hinges: Edge[];
  layerNormal?: Vector3;
  movingStacks?: {
    // Ordered, non-overlapping ranges; panels within each range are in landed draw order.
    start: number;
    end: number; // Exclusive.
    topNormal: Vector3; // Rotated original top, through the last panel and independent of paper color.
    creases?: Edge[]; // Strokes carried by this stack.
  }[];
};

export type Lesson = {
  id: "kite" | "heart" | "giraffe" | "elephant" | "bat";
  title: string;
  level: string;
  paper: "단면" | "양면";
  materials: string;
  preparation: string;
  steps: readonly { instruction: string; checkpoint: string }[];
  pose: (position: number) => PaperPose;
  pattern: typeof kitePattern | typeof heartPatternData | typeof giraffeModel | typeof elephantPatternData | typeof batPatternData;
};

export const lessons: readonly Lesson[] = [
  {
    id: "kite", title: "연 모양", level: "입문", paper: "단면", materials: "정사각형 색종이 1장",
    preparation: "정사각형 색종이 한 장을 흰 면이 위로 오게 놓아요. 뾰족한 곳이 위아래로 오게 해요.",
    steps: tutorial, pose: paperAt, pattern: kitePattern,
  },
  {
    id: "heart", title: "하트", level: "초급", paper: "단면", materials: "정사각형 색종이 1장 (15 × 15 cm 권장)",
    preparation: "정사각형 색종이 한 장을 흰 면이 위로 오게 반듯하게 놓아요.",
    steps: heartSteps, pose: heartAt, pattern: heartPatternData,
  },
  {
    id: "giraffe", title: "기린", level: "초급 5", paper: "단면", materials: "정사각형 색종이 1장 (15 × 15 cm 권장)",
    preparation: "색깔 면이 위로 오도록 색종이를 마름모 모양으로 놓아요.",
    steps: giraffeSteps, pose: giraffeAt, pattern: giraffeModel,
  },
  {
    id: "elephant", title: "코끼리", level: "초급 1", paper: "단면", materials: "정사각형 색종이 1장 (15 × 15 cm 권장)",
    preparation: "정사각형 색종이 한 장을 흰 면이 위로 오게 마름모 모양으로 놓아요.",
    steps: elephantSteps, pose: elephantAt, pattern: elephantPatternData,
  },
  {
    id: "bat", title: "박쥐", level: "초급 3", paper: "양면", materials: "정사각형 색종이 1장 (15 × 15 cm 권장)",
    preparation: "앞뒤가 같은 색인 양면지를 마름모 모양으로 놓아요. 단면지라면 흰 면을 위로 놓아요.",
    steps: batSteps, pose: batAt, pattern: batPatternData,
  },
];
