import type { Vector3 } from "three";
import { batAt, batPatternData, batSteps } from "./bat";
import { elephantAt, elephantPatternData, elephantSteps } from "./elephant";
import { heartAt, heartPatternData, heartSteps } from "./heart";
import { giraffeAt, giraffeModel, giraffeSteps } from "./giraffe";
import { kitePattern, paperAt, tutorial } from "./tutorial";
import { model as butterfly } from "./butterfly";
import { model as snake } from "./snake";
import { model as dove } from "./dove";
import { model as crow } from "./crow";
import { model as duck } from "./duck";
import { model as lion } from "./lion";
import { model as whale } from "./whale";
import { model as panda } from "./panda";
import { model as tyrannosaurus } from "./t-rex";
import { model as styracosaurus } from "./styracosaurus";
import { model as elephantHead } from "./elephant-head";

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
  id: "kite" | "heart" | "giraffe" | "elephant" | "bat" | "butterfly" | "snake" | "dove" | "crow"
    | "duck" | "lion" | "whale" | "panda" | "t-rex" | "styracosaurus" | "elephant-head";
  title: string;
  level: string;
  paper: "단면" | "양면";
  materials: string;
  preparation: string;
  steps: readonly { instruction: string; checkpoint: string }[];
  pose: (position: number) => PaperPose;
  pattern: typeof kitePattern | typeof heartPatternData | typeof giraffeModel | typeof elephantPatternData | typeof batPatternData;
};

const materials = "정사각형 색종이 1장 (15 × 15 cm 권장)";
const whiteDiamond = "흰 면이 위로 오게 색종이를 마름모 모양으로 놓아요.";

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
  {
    id: "butterfly", title: "나비", level: "초급 3", paper: "단면", materials,
    preparation: "흰 면이 위로 오도록 색종이를 반듯한 정사각형으로 놓아요.", ...butterfly,
  },
  {
    id: "snake", title: "뱀", level: "초급 5", paper: "단면", materials,
    preparation: "색깔 면이 위로 오도록 색종이를 마름모 모양으로 놓아요.", ...snake,
  },
  {
    id: "dove", title: "비둘기", level: "초급 4", paper: "단면", materials,
    preparation: whiteDiamond, ...dove,
  },
  {
    id: "crow", title: "까마귀", level: "초급 3", paper: "양면", materials,
    preparation: "앞뒤가 같은 짙은 색의 양면지를 마름모 모양으로 놓아요.", ...crow,
  },
  {
    id: "duck", title: "오리", level: "초급 1", paper: "단면", materials,
    preparation: whiteDiamond, ...duck,
  },
  {
    id: "lion", title: "사자", level: "초급 5", paper: "단면", materials,
    preparation: "흰 면을 위로 하고 아래 변이 책상 앞쪽과 나란하게 놓아요.", ...lion,
  },
  {
    id: "whale", title: "고래", level: "초급 2", paper: "단면", materials,
    preparation: whiteDiamond, ...whale,
  },
  {
    id: "panda", title: "판다", level: "초급 3", paper: "단면", materials,
    preparation: "검은색과 흰색이 있는 색종이를 검은 면이 위로 오게 마름모 모양으로 놓아요.", ...panda,
  },
  {
    id: "t-rex", title: "티라노사우루스", level: "초급 5", paper: "단면", materials,
    preparation: whiteDiamond, ...tyrannosaurus,
  },
  {
    id: "styracosaurus", title: "스티라코사우루스", level: "초급 4", paper: "단면", materials,
    preparation: whiteDiamond, ...styracosaurus,
  },
  {
    id: "elephant-head", title: "코끼리 얼굴", level: "초급 3", paper: "단면", materials,
    preparation: whiteDiamond, ...elephantHead,
  },
];
