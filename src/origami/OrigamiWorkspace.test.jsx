// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import OrigamiWorkspace from "./OrigamiWorkspace";
import { lessons } from "./lessons";

const kiteLesson = "튜토리얼 · 연 모양";
const preparation = "정사각형 색종이 한 장을 흰 면이 위로 오게 놓아요. 뾰족한 곳이 위아래로 오게 해요.";
const firstInstruction = "왼쪽 꼭짓점을 오른쪽 꼭짓점에 맞춰 접어요.";
const secondInstruction = "위에 있는 종이를 왼쪽으로 다시 펼쳐요.";

let container;
let host;
let root;
let frames;
let motion;
let hidden;
let previousActEnvironment;
let previousMatchMedia;

const mediaQueryList = (media) => Object.assign(new EventTarget(), {
  media,
  matches: false,
  addListener(listener) { this.addEventListener("change", listener); },
  removeListener(listener) { this.removeEventListener("change", listener); },
});

beforeEach(async () => {
  previousActEnvironment = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  previousMatchMedia = Object.getOwnPropertyDescriptor(window, "matchMedia");
  motion = mediaQueryList("(prefers-reduced-motion: reduce)");
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (query) => query === motion.media ? motion : mediaQueryList(query),
  });
  hidden = false;
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => hidden ? "hidden" : "visible");
  frames = new Map();
  let nextFrame = 0;
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    const id = ++nextFrame;
    frames.set(id, callback);
    return id;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => { frames.delete(id); });

  container = document.body;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root.render(<OrigamiWorkspace />));
  await act(async () => container.querySelector(`button[aria-label="${kiteLesson}"]`).click());
});

afterEach(async () => {
  try {
    if (root) await unmount();
  } finally {
    host.remove();
    vi.restoreAllMocks();
    if (previousMatchMedia) Object.defineProperty(window, "matchMedia", previousMatchMedia);
    else delete window.matchMedia;
    if (previousActEnvironment === undefined) delete globalThis.IS_REACT_ACT_ENVIRONMENT;
    else globalThis.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
  }
});

async function unmount() {
  await act(async () => root.unmount());
  root = null;
}

const button = (label) => [...container.querySelectorAll("button")]
  .find((node) => (node.getAttribute("aria-label") ?? node.textContent.trim()) === label);
const click = async (label) => { await act(async () => button(label).click()); };
const progress = () => container.querySelector('input[type="range"][aria-label="접기 진행률"]');
const local = () => progress().valueAsNumber;
const stage = () => {
  const match = container.querySelector('[aria-live="polite"]').textContent.match(/(\d+)\s*\/\s*(\d+)단계/);
  return { index: Number(match[1]) - 1, total: Number(match[2]) };
};
const percent = () => Number(progress().getAttribute("aria-valuetext").match(/(\d+)\s*%/)[1]);
const position = () => stage().index + local();
const seekLocal = async (value) => {
  await act(async () => {
    const input = progress();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, String(value));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};
const seek = async (value) => {
  const { total } = stage();
  const target = Math.min(Math.floor(value), total - 1);
  const fraction = Number((value - target).toFixed(2));
  let guard = total * 2 + 4;
  while (stage().index !== target) {
    if (guard-- <= 0) throw new Error(`could not navigate to fold ${target}`);
    await click(stage().index < target ? "다음 단계" : "이전 단계");
  }
  await seekLocal(fraction);
};
const instruction = (text) => expect(container.textContent).toContain(text);
const tick = async (timestamp) => {
  await act(async () => {
    // A callback's next frame must wait for the next tick.
    for (const [id, callback] of [...frames]) {
      if (frames.delete(id)) callback(timestamp);
    }
  });
};

it("returns from a playing lesson to the full list and resets playback", async () => {
  expect(document.body.querySelector('[role="dialog"]').closest('[aria-hidden="true"]')).toBeNull();
  await click("재생");
  await tick(0);
  await tick(1500);
  expect(position()).toBe(0.5);

  await click("레슨 목록");
  expect(progress()).toBeNull();
  expect(container.querySelectorAll('[role="list"] button')).toHaveLength(lessons.length);
  expect(document.body.querySelector('[role="list"]').closest('[aria-hidden="true"]')).toBeNull();
  for (const [label, level] of [[kiteLesson, "입문"], ["하트", "초급"], ["기린", "초급 5"], ["코끼리", "초급 1"]]) {
    const card = button(label);
    expect(card.textContent).toContain(`난이도 ${level}`);
    expect(card.textContent).toContain("단면 색종이");
    expect(card.textContent).toContain("정사각형 색종이 1장");
    expect(card.textContent).toContain("가위·풀 필요 없음");
  }
  const elephantCard = button("코끼리");
  expect(elephantCard.textContent).toContain("11단계");
  expect(elephantCard.textContent).toContain("정사각형 색종이 1장 (15 × 15 cm 권장)");
  expect(elephantCard.textContent).toContain("가위·풀 필요 없음");
  const batCard = button("박쥐");
  expect(batCard.textContent).toContain("난이도 초급 3");
  expect(batCard.textContent).toContain("양면 색종이");
  expect(batCard.textContent).toContain("앞뒤가 같은 색 권장");
  expect(batCard.textContent).toContain("12단계");
  expect(batCard.textContent).toContain("정사각형 색종이 1장 (15 × 15 cm 권장)");
  expect(batCard.textContent).toContain("가위·풀 필요 없음");

  await click(kiteLesson);
  await tick(3000);
  expect(position()).toBe(0);
  expect(button("일시정지")).toBeUndefined();
  instruction(preparation);
});

it("filters lessons by recommended paper and remembers the selection after a lesson", async () => {
  const choices = () => [...container.querySelectorAll('[role="list"] button')].map(card => card.getAttribute("aria-label"));
  await click("레슨 목록");
  await click("단면 색종이");
  expect(choices()).toEqual([kiteLesson, "하트", "기린", "코끼리", "나비", "뱀", "비둘기", "오리",
    "사자", "고래", "판다", "티라노사우루스", "스티라코사우루스", "코끼리 얼굴"]);
  await click("양면 색종이");
  expect(choices()).toEqual(["박쥐", "까마귀"]);
  await click("박쥐");
  instruction("앞뒤가 같은 색인 양면지");
  await click("레슨 목록");
  expect(button("양면 색종이").getAttribute("aria-pressed")).toBe("true");
  expect(choices()).toEqual(["박쥐", "까마귀"]);
  await click("전체");
  expect(choices()).toHaveLength(lessons.length);
});

it("downloads each lesson's Korean PDF guide from its card without selecting the lesson", async () => {
  const pdfLinks = () => [...container.querySelectorAll('[role="list"] a[download]')];
  await click("레슨 목록");
  expect(pdfLinks()).toHaveLength(lessons.length);
  for (const { id: lessonId, title, steps } of lessons) {
    const cardButton = button(lessonId === "kite" ? kiteLesson : title);
    expect(cardButton.textContent).toContain(`${steps.length}단계`);
    const link = cardButton.closest("li").querySelector("a[download]");
    expect(link.download).toBe(`종이접기-${title}-설명서.pdf`);
    expect(cardButton.contains(link)).toBe(false);
    expect(link.getAttribute("href")).toBe(`/origami/${lessonId}.pdf`);
    expect(link.getAttribute("aria-label")).toBe(`${title} PDF 설명서 다운로드`);
  }
  await click("양면 색종이");
  expect(pdfLinks().map(link => link.download)).toEqual(["종이접기-박쥐-설명서.pdf", "종이접기-까마귀-설명서.pdf"]);
  await click("전체");
  expect(pdfLinks()).toHaveLength(lessons.length);
});

it("shows the open lesson's Korean PDF guide beside a distinct FOLD download", async () => {
  await click("레슨 목록");
  await click("기린");
  const giraffePdf = container.querySelector('[role="dialog"] a[download="종이접기-기린-설명서.pdf"]');
  expect(giraffePdf.getAttribute("href")).toBe("/origami/giraffe.pdf");
  expect(container.querySelector('a[download="giraffe.fold"]').getAttribute("aria-label")).toBe("완성 모양 저장 (.fold)");

  await click("레슨 목록");
  await click("코끼리");
  expect(container.querySelector('a[download="종이접기-코끼리-설명서.pdf"]').getAttribute("href"))
    .toBe("/origami/elephant.pdf");
  expect(container.querySelector('a[download="elephant.fold"]').getAttribute("aria-label")).toBe("전개도 저장 (.fold)");
});

it("plays and seeks through the giraffe folds, then returns to the lesson list", async () => {
  await click("레슨 목록");
  await click("기린");
  const sheet = container.querySelector('svg[aria-label="종이접기 3D 보기"]');
  const hinges = () => sheet.querySelectorAll("[stroke-dasharray]");
  const caption = () => container.querySelector('[aria-live="polite"]').textContent;
  const silhouetteBounds = () => {
    const points = [...sheet.querySelectorAll("polygon")].flatMap((panel) =>
      panel.getAttribute("points").split(" ").map((point) => point.split(",").map(Number)));
    return [0, 1].flatMap((axis) => {
      const values = points.map((point) => point[axis]);
      return [Math.min(...values).toFixed(3), Math.max(...values).toFixed(3)];
    });
  };

  expect(position()).toBe(0);
  expect(progress()).toMatchObject({ min: "0", max: "1", step: "0.01" });
  expect(container.textContent).toContain("1 / 25단계");
  expect(caption()).toContain("색깔 면");
  expect(caption()).toContain("마름모");
  expect(caption()).toMatch(/접.*(?:펼|펴)/);
  expect(hinges()).toHaveLength(1);
  const open = silhouetteBounds();
  await click("재생");
  expect(hinges()).toHaveLength(0);
  await tick(0);
  await tick(750);
  expect(position()).toBe(0.25);
  expect(hinges()).toHaveLength(0);
  expect(silhouetteBounds()).not.toEqual(open);
  await tick(3000);
  expect(position()).toBe(1);
  expect(button("일시정지")).toBeUndefined();
  expect(silhouetteBounds()).toEqual(open);
  expect(hinges()).toHaveLength(2);

  await click("재생");
  expect(hinges()).toHaveLength(0);
  await seek(17);
  expect(position()).toBe(17);
  expect(button("일시정지")).toBeUndefined();
  expect(caption()).toContain("90");
  expect(hinges()).toHaveLength(0);
  const beforeRotation = silhouetteBounds();
  await seek(17.5);
  expect(hinges()).toHaveLength(0);
  expect(silhouetteBounds()).not.toEqual(beforeRotation);

  await seek(18);
  expect(caption()).toContain("목");
  expect(hinges().length).toBeGreaterThan(0);
  const beforeNeck = silhouetteBounds();
  await seek(18.5);
  expect(hinges()).toHaveLength(0);
  expect(silhouetteBounds()).not.toEqual(beforeNeck);

  await seek(23);
  expect(caption()).toContain("꼬리");
  expect(hinges().length).toBeGreaterThan(0);
  await seek(24);
  expect(caption()).toContain("꼬리");
  expect(hinges().length).toBeGreaterThan(0);
  const beforeTail = silhouetteBounds();
  await click("재생");
  await tick(4000);
  await tick(5500);
  expect(position()).toBe(24.5);
  expect(hinges()).toHaveLength(0);
  expect(silhouetteBounds()).not.toEqual(beforeTail);
  await tick(7000);
  expect(position()).toBe(25);
  expect(caption()).toContain("기린 완성!");
  expect(hinges()).toHaveLength(0);
  expect(button("재생")).toHaveProperty("disabled", true);

  await click("레슨 목록");
  expect(progress()).toBeNull();
  await click("기린");
  expect(position()).toBe(0);
  expect(caption()).toContain("마름모");
});

it("folds the elephant from a diamond, swivels the head, reverse-folds the trunk, and resets on re-entry", async () => {
  await click("레슨 목록");
  await click("코끼리");
  const hinges = () => container.querySelector('svg[aria-label="종이접기 3D 보기"]').querySelectorAll("[stroke-dasharray]");
  const caption = () => container.querySelector('[aria-live="polite"]').textContent;
  const silhouetteBounds = () => {
    const sheet = container.querySelector('svg[aria-label="종이접기 3D 보기"]');
    const points = [...sheet.querySelectorAll("polygon")].flatMap((panel) =>
      panel.getAttribute("points").split(" ").map((point) => point.split(",").map(Number)));
    return [0, 1].flatMap((axis) => {
      const values = points.map((point) => point[axis]);
      return [Math.min(...values).toFixed(3), Math.max(...values).toFixed(3)];
    });
  };

  expect(position()).toBe(0);
  expect(progress()).toMatchObject({ min: "0", max: "1", step: "0.01" });
  expect(container.textContent).toContain("1 / 11단계");
  expect(caption()).toContain("정사각형 색종이 한 장을 흰 면이 위로 오게 마름모 모양으로 놓아요.");
  expect(caption()).toContain("마름모 모양으로 놓고 세로 대각선을 접었다 펼쳐요.");
  expect(hinges()).toHaveLength(1);

  for (const [rest, count] of [[4, 0], [7, 1], [8, 1], [9, 1], [10, 1], [11, 0]]) {
    await seek(rest);
    expect(hinges()).toHaveLength(count);
  }

  for (const folding of [0.5, 6.5, 7.5, 8.5, 9.5, 10.5]) {
    await seek(folding);
    expect(hinges()).toHaveLength(0);
  }

  await seek(7);
  const beforeSwivel = silhouetteBounds();
  await seek(7.5);
  expect(hinges()).toHaveLength(0);
  expect(silhouetteBounds()).not.toEqual(beforeSwivel);

  for (const [rest, folding] of [[8, 8.5], [9, 9.5], [10, 10.5]]) {
    await seek(rest);
    const before = silhouetteBounds();
    await seek(folding);
    expect(silhouetteBounds()).not.toEqual(before);
  }

  await seek(10);
  expect(hinges()).toHaveLength(1);
  await click("재생");
  await tick(0);
  await tick(1500);
  expect(position()).toBe(10.5);
  expect(hinges()).toHaveLength(0);
  await tick(3000);
  expect(position()).toBe(11);
  expect(caption()).toContain("코끼리 완성!");
  expect(hinges()).toHaveLength(0);
  expect(button("재생")).toHaveProperty("disabled", true);
  expect(button("다음 단계")).toHaveProperty("disabled", true);

  await click("레슨 목록");
  expect(progress()).toBeNull();
  await click("코끼리");
  expect(position()).toBe(0);
  expect(caption()).toContain("정사각형 색종이 한 장을 흰 면이 위로 오게 마름모 모양으로 놓아요.");
  expect(hinges()).toHaveLength(1);
});

it("folds and plays the bat lesson, then resets on re-entry", async () => {
  await click("레슨 목록");
  await click("박쥐");
  const hinges = () => container.querySelector('svg[aria-label="종이접기 3D 보기"]').querySelectorAll("[stroke-dasharray]");
  const caption = () => container.querySelector('[aria-live="polite"]').textContent;
  const silhouetteShape = () => {
    const sheet = container.querySelector('svg[aria-label="종이접기 3D 보기"]');
    return [...sheet.querySelectorAll("polygon")].map((panel) => panel.getAttribute("points")).join("|");
  };

  expect(position()).toBe(0);
  expect(progress()).toMatchObject({ min: "0", max: "1", step: "0.01" });
  expect(container.textContent).toContain("1 / 12단계");
  expect(caption()).toContain("앞뒤가 같은 색인 양면지를 마름모 모양으로 놓아요. 단면지라면 흰 면을 위로 놓아요.");
  expect(caption()).toContain("마름모로 놓고 위아래 꼭짓점을 살짝 어긋나게 ‘엇각 대각선’으로 아래 꼭짓점을 위로 접어요.");
  expect(hinges()).toHaveLength(1);

  const restHinges = [1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0];
  for (let rest = 0; rest <= 12; rest++) {
    await seek(rest);
    expect(hinges()).toHaveLength(restHinges[rest]);
  }

  for (const folding of [0.5, 6.5, 7.5, 8.5, 9.5, 10.5, 11.5]) {
    await seek(folding);
    expect(hinges()).toHaveLength(0);
  }

  for (const [rest, folding] of [[6, 6.5], [8, 8.5], [9, 9.5], [11, 11.5]]) {
    await seek(rest);
    const before = silhouetteShape();
    await seek(folding);
    expect(hinges()).toHaveLength(0);
    expect(silhouetteShape()).not.toEqual(before);
  }

  await seek(11);
  expect(hinges()).toHaveLength(1);
  await click("재생");
  await tick(0);
  await tick(1500);
  expect(position()).toBe(11.5);
  expect(hinges()).toHaveLength(0);
  await tick(3000);
  expect(position()).toBe(12);
  expect(caption()).toContain("박쥐 완성!");
  expect(hinges()).toHaveLength(0);
  expect(button("재생")).toHaveProperty("disabled", true);
  expect(button("다음 단계")).toHaveProperty("disabled", true);

  await click("레슨 목록");
  expect(progress()).toBeNull();
  await click("박쥐");
  expect(position()).toBe(0);
  expect(caption()).toContain("앞뒤가 같은 색인 양면지를 마름모 모양으로 놓아요. 단면지라면 흰 면을 위로 놓아요.");
  expect(hinges()).toHaveLength(1);
});

it("plays the heart lesson from one square sheet and keeps camera controls at completion", async () => {
  await click("레슨 목록");
  await click("하트");
  const hinge = () => container.querySelector('[aria-label="종이접기 3D 보기"] [stroke-dasharray]');
  const caption = () => container.querySelector('[aria-live="polite"]').textContent;
  expect(position()).toBe(0);
  expect(progress()).toMatchObject({ min: "0", max: "1", step: "0.01" });
  expect(container.textContent).toContain("1 / 12단계");
  expect(caption()).toMatch(/정사각형 색종이 (?:한|1)\s*장/);
  expect(caption()).toMatch(/접.*(?:펼|펴|열)/);
  expect(hinge()).not.toBeNull();

  await click("쿼터뷰");
  await click("확대");
  await click("재생");
  await tick(0);
  await tick(1500);
  expect(position()).toBe(0.5);
  await tick(3000);
  expect(position()).toBe(1);
  expect(button("일시정지")).toBeUndefined();

  for (let step = 2; step <= 12; step++) {
    // At a resting checkpoint the preview shows the upcoming action.
    if ([4, 6, 12].includes(step)) expect(hinge()).toBeNull();
    if (step === 4) expect(caption()).toMatch(/뒤집/);
    await click("다음 단계");
    expect(position()).toBe(step);
  }
  instruction("하트 완성!");
  expect(hinge()).toBeNull();
  expect(button("재생")).toHaveProperty("disabled", true);
  expect(button("쿼터뷰").getAttribute("aria-pressed")).toBe("true");
  instruction("125%");
  await click("시점 초기화");
  expect(button("정면").getAttribute("aria-pressed")).toBe("true");
  instruction("100%");
  expect(position()).toBe(12);
});

it("hides the preview on play, including the first frame, and through partial folds", async () => {
  const sheet = container.querySelector('svg[aria-label="종이접기 3D 보기"]');
  const hinges = () => sheet.querySelectorAll("[stroke-dasharray]");
  const noCornerCues = () => {
    expect(sheet.querySelector("circle")).toBeNull();
    expect(hinges()[0]?.parentElement.querySelector("path")).toBeFalsy();
  };
  expect(hinges()).toHaveLength(1);
  noCornerCues();

  for (let step = 1; step <= 4; step++) {
    await click("재생");
    expect(hinges()).toHaveLength(0);
    await tick(0);
    expect(hinges()).toHaveLength(0);
    await tick(1500);
    expect(hinges()).toHaveLength(0);
    noCornerCues();

    await tick(3000);
    expect(position()).toBe(step);
    expect(hinges()).toHaveLength(step === 4 ? 0 : 1);
    noCornerCues();
  }

  await click("이전 단계");
  expect(hinges()).toHaveLength(1);
  await seek(2.25);
  expect(hinges()).toHaveLength(0);
  expect(sheet.querySelectorAll("polyline")).toHaveLength(1);
  noCornerCues();
});

it.each(["ArrowRight", "ArrowDown"])("orbits a full turn with %s, showing the back only on vertical tilt", async (key) => {
  for (let step = 0; step < 4; step++) await click("다음 단계");
  const sheet = container.querySelector('[aria-label="종이접기 3D 보기"]');
  const corners = () => [...sheet.querySelectorAll("polygon")].map((p) =>
    p.getAttribute("points").split(/[ ,]/).map(Number));
  const front = corners();
  await orbit(key, 36);
  if (key === "ArrowRight") {
    const overhead = corners();
    front.forEach((panel, i) => panel.forEach((coord, j) => expect(overhead[i][j]).toBeCloseTo(-coord, 6)));
  } else {
    // The four-corner base covers the triangular flaps from underneath.
    expect(corners()[2]).toHaveLength(8);
  }
  await orbit(key, 36);
  const turned = corners();
  front.forEach((panel, i) => panel.forEach((coord, j) => expect(turned[i][j]).toBeCloseTo(coord, 6)));
  expect(position()).toBe(4);
});

it("moves the visible track and thumb with the fold without tweening between frames", async () => {
  const track = container.querySelector(".MuiSlider-track");
  const thumb = container.querySelector(".MuiSlider-thumb");
  await click("재생");
  await tick(0);
  await tick(750);
  expect(getComputedStyle(track).transition).toBe("none");
  expect(getComputedStyle(thumb).transition).toBe("none");
  expect(track.style.width).toBe("25%");
  expect(thumb.style.left).toBe("25%");
  await tick(1500);
  expect(track.style.width).toBe("50%");
  expect(thumb.style.left).toBe("50%");
});

it("pauses a partial fold and stops after one full fold from the slider minimum", async () => {
  expect(position()).toBe(0);
  expect(progress()).toMatchObject({ min: "0", max: "1", step: "0.01" });
  expect(container.textContent).toContain("1 / 4단계");
  instruction(preparation);
  instruction(firstInstruction);
  expect(button("이전 단계")).toHaveProperty("disabled", true);
  expect(button("역재생")).toBeUndefined();
  expect(button("다음 단계")).toHaveProperty("disabled", false);

  await click("재생");
  expect(button("일시정지")).toHaveProperty("disabled", false);
  await tick(0);
  await tick(1500);
  expect(position()).toBe(0.5);
  await click("일시정지");
  await tick(5000);
  expect(position()).toBe(0.5);
  instruction(firstInstruction);

  await seek(0);
  expect(position()).toBe(0);
  expect(button("이전 단계")).toHaveProperty("disabled", true);
  instruction(preparation);

  await click("재생");
  await tick(8000);
  await tick(15_000);
  await tick(20_000);
  expect(position()).toBe(1);
  expect(button("일시정지")).toBeUndefined();
  expect(button("재생")).toHaveProperty("disabled", false);
  instruction("세모가 됐어요!");
  instruction(secondInstruction);
});

it("changes speed mid-fold without jumping or running into the next step", async () => {
  const speed = container.querySelector('select[aria-label="재생 속도"]');
  const changeSpeed = async (rate) => {
    await act(async () => {
      speed.value = String(rate);
      speed.dispatchEvent(new Event("change", { bubbles: true }));
    });
  };
  await changeSpeed(0.5);
  await click("재생");
  await tick(0);
  await tick(1500);
  expect(position()).toBe(0.25);
  await changeSpeed(2);
  await tick(1600);
  expect(position()).toBe(0.25);
  await tick(2350);
  expect(position()).toBe(0.75);
  await tick(3000);
  expect(position()).toBe(1);
  expect(button("일시정지")).toBeUndefined();
});

async function orbit(key, count) {
  const sheet = container.querySelector('[aria-label="종이접기 3D 보기"]');
  await act(async () => {
    for (let i = 0; i < count; i++) {
      sheet.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    }
  });
}

it("keeps the original top of each heart flap visible until the camera sees its reverse", async () => {
  await click("레슨 목록");
  await click("하트");
  const sheet = container.querySelector('[aria-label="종이접기 3D 보기"]');
  await seek(4);
  const red = [...sheet.querySelectorAll("polygon")].at(-1).getAttribute("stroke");
  const checkFlaps = () => {
    // Each moving corner contains a double layer. The last face painted at the same
    // four corners must show the colored surface, regardless of viewing direction.
    const layers = new Map();
    for (const panel of sheet.querySelectorAll("polygon")) {
      const corners = panel.getAttribute("points").split(" ");
      if (corners.length !== 4) continue;
      const key = corners.map(p => p.split(",").map(v => Math.round(Number(v) * 1e5)).join(",")).sort().join(" ");
      layers.set(key, [...(layers.get(key) ?? []), panel.getAttribute("stroke")]);
    }
    expect(layers.size).toBe(2);
    for (const colors of layers.values()) {
      expect(colors).toHaveLength(2);
      expect(colors[0]).not.toBe(red);
      expect(colors[1]).toBe(red);
    }
  };
  await seek(4.3);
  checkFlaps();
  await click("쿼터뷰");
  checkFlaps();
  await click("정면");
  await orbit("ArrowDown", 36);
  checkFlaps();
  await click("정면");
  await seek(4.99);
  checkFlaps();
  await seek(5);
  checkFlaps();
});

it("orders the giraffe's raised precrease layers by view rather than fold angle", async () => {
  await click("레슨 목록");
  await click("기린");
  await seek(6.3);
  const sheet = container.querySelector('[aria-label="종이접기 3D 보기"]');
  const topCorners = () => [...sheet.querySelectorAll("polygon")].at(-1).getAttribute("points").split(" ");
  expect(topCorners()).toHaveLength(3);
  await click("쿼터뷰");
  // Quarter view still sees the broad outer sheet over the smaller interior layers.
  expect(topCorners()).toHaveLength(5);
});

it("paints giraffe crease segments with their own layer when the top flap covers them", async () => {
  await click("레슨 목록");
  await click("기린");
  await seek(8.5);
  const sheet = container.querySelector('[aria-label="종이접기 3D 보기"]');
  const layers = () => {
    const paint = [...sheet.querySelectorAll("polygon, polyline")];
    const panels = paint.filter(node => node.localName === "polygon");
    const center = paint.filter(node => node.localName === "polyline" &&
      node.getAttribute("points").split(" ").every(point => point.startsWith("0,")));
    const stationary = center.find(node => node.getAttribute("points").split(" ")
      .some(point => Math.abs(Number(point.split(",")[1])) > 0.9));
    const raised = center.find(node => node !== stationary);
    return { paint, panels, stationary, raised };
  };

  const front = layers();
  expect(front.paint.indexOf(front.stationary)).toBeGreaterThan(front.paint.indexOf(front.panels.at(-2)));
  expect(front.paint.indexOf(front.stationary)).toBeLessThan(front.paint.indexOf(front.panels.at(-1)));
  expect(front.paint.indexOf(front.raised)).toBeGreaterThan(front.paint.indexOf(front.panels.at(-1)));

  await orbit("ArrowDown", 36);
  const back = layers();
  expect(back.paint.indexOf(back.raised)).toBeGreaterThan(back.paint.indexOf(back.panels[0]));
  expect(back.paint.indexOf(back.raised)).toBeLessThan(back.paint.indexOf(back.panels[1]));
  expect(back.paint.indexOf(back.stationary)).toBeGreaterThan(back.paint.indexOf(back.panels.at(-1)));
});

it("projects the same raised flap and grid at matching angles from either preset", async () => {
  await seek(0.4);
  const sheet = container.querySelector('[aria-label="종이접기 3D 보기"]');
  const scene = () => [
    ...Array.from(sheet.querySelectorAll("polygon"), panel => panel.getAttribute("points")),
    sheet.querySelector("path").getAttribute("d"),
  ];
  const overhead = scene();
  await click("쿼터뷰");
  const angled = scene();
  expect(angled).not.toEqual(overhead);
  await orbit("ArrowRight", 5);
  await orbit("ArrowDown", 11);
  expect(scene()).toEqual(overhead);
  await click("쿼터뷰");
  await click("정면");
  await orbit("ArrowLeft", 5);
  await orbit("ArrowUp", 11);
  expect(scene()).toEqual(angled);
  expect(position()).toBe(0.4);
});

it("orbits the quarter-view camera without sliding the paper across the floor", async () => {
  const sheet = container.querySelector('[aria-label="종이접기 3D 보기"]');
  const grid = () => sheet.querySelector("path").getAttribute("d");
  await click("쿼터뷰");
  const start = grid();
  await orbit("ArrowRight", 11);
  expect(grid()).not.toBe(start);
  await orbit("ArrowUp", 3);

  // The three stationary corners lie on grid intersections, even after changing both camera angles.
  const lines = grid().split("M").slice(1).map(line => line.split(/[,L]/).map(Number));
  const corners = sheet.querySelector("polygon").getAttribute("points").split(" ");
  for (const pair of corners) {
    const [x, y] = pair.split(",").map(Number);
    const crossing = lines.filter(([a, b, c, d]) =>
      Math.abs((x - a) * (d - b) - (y - b) * (c - a)) / Math.hypot(c - a, d - b) < 1e-7);
    expect(crossing).toHaveLength(2);
  }
  await orbit("ArrowDown", 3);
  await orbit("ArrowRight", 61);
  expect(grid()).toBe(start);
});

it("switches between a flat front view and quarter view without interrupting a fold", async () => {
  const sheet = container.querySelector('[aria-label="종이접기 3D 보기"]');
  const base = () => sheet.querySelector("polygon").getAttribute("points").split(/[ ,]/).map(Number);
  await click("확대");
  await click("재생");
  await tick(0);
  await tick(750);
  expect(base()).toEqual([0, -1, 0, 1, 1, 0]);

  await click("쿼터뷰");
  expect(button("쿼터뷰").getAttribute("aria-pressed")).toBe("true");
  const [farX, farY, nearX, nearY] = base();
  expect(farY).toBeLessThan(0);
  expect(nearY).toBeGreaterThan(-farY);
  expect(Math.abs(nearX)).toBeGreaterThan(Math.abs(farX));
  expect(position()).toBe(0.25);
  await tick(1500);
  await click("일시정지");
  expect(position()).toBe(0.5);
  const raisedTip = sheet.querySelectorAll("polygon")[1].getAttribute("points").split(/[ ,]/).map(Number);
  expect(raisedTip[5]).toBeLessThan(farY);

  await click("정면");
  expect(base()).toEqual([0, -1, 0, 1, 1, 0]);
  expect(position()).toBe(0.5);
  expect(container.textContent).toContain("125%");
  await click("쿼터뷰");
  await click("시점 초기화");
  expect(button("정면").getAttribute("aria-pressed")).toBe("true");
  expect(container.textContent).toContain("100%");
});

it("centers the folded silhouette at the new default scale, including after zoom and rotation", async () => {
  const sheet = container.querySelector('[aria-label="종이접기 3D 보기"]');
  const checkFrame = (expectedScale) => {
    const panels = [...sheet.querySelectorAll("polygon")];
    const points = panels.flatMap(panel => panel.getAttribute("points").split(" ").map(pair => pair.split(",").map(Number)));
    const transform = panels[0].parentElement.getAttribute("transform");
    const [, scale, dx, dy] = transform.match(/^scale\((.+)\) translate\((.+) (.+)\)$/).map(Number);
    expect(scale).toBeCloseTo(expectedScale);
    for (const [axis, offset] of [dx, dy].entries()) {
      const coords = points.map(point => point[axis]);
      expect((Math.min(...coords) + Math.max(...coords)) / 2 + offset).toBeCloseTo(0);
    }
  };
  await click("다음 단계");
  checkFrame(0.75);
  await click("확대");
  await click("쿼터뷰");
  checkFrame(0.75 * 1.25);
  await click("시점 초기화");
  checkFrame(0.75);
});

it("keeps zoom while seeking and resets only the camera on request", async () => {
  await seek(0.5);
  await click("확대");
  expect(container.textContent).toContain("125%");
  await seek(2.5);
  expect(container.textContent).toContain("125%");
  await click("시점 초기화");
  expect(container.textContent).toContain("100%");
  expect(position()).toBe(2.5);
  await click("축소");
  expect(button("축소")).toHaveProperty("disabled", true);
  await click("처음부터");
  expect(container.textContent).toContain("100%");
  expect(position()).toBe(0);
});

it("seeks across steps, pausing playback and playing from the scrubbed position", async () => {
  await click("재생");
  await tick(0);
  await tick(1500);
  expect(position()).toBe(0.5);

  await seek(2.25);
  expect(position()).toBe(2.25);
  expect(button("일시정지")).toBeUndefined();
  instruction("왼쪽 아래 변을 가운데 선에 맞춰 접어요.");
  await tick(5000);
  expect(position()).toBe(2.25);

  await seek(1.25);
  expect(position()).toBe(1.25);
  instruction(secondInstruction);
  await click("재생");
  await tick(6000);
  expect(position()).toBe(1.25);
  await tick(7500);
  expect(position()).toBe(1.75);
  expect(button("일시정지")).toHaveProperty("disabled", false);
  await tick(8250);
  expect(position()).toBe(2);
  expect(button("일시정지")).toBeUndefined();
  instruction("가운데에 접은 선이 생겼어요.");
});

it.each([["이전 단계", 1], ["다음 단계", 2]])(
  "%s jumps to the adjacent checkpoint and cancels a partial fold",
  async (label, checkpoint) => {
    await click("다음 단계");
    await click("재생");
    await tick(0);
    await tick(1500);
    expect(position()).toBe(1.5);

    await click(label);
    expect(position()).toBe(checkpoint);
    expect(button("일시정지")).toBeUndefined();
    await tick(5000);
    expect(position()).toBe(checkpoint);
  },
);

it.each(["blur", "hide"])("pauses on %s and does not catch up or resume on return", async (reason) => {
  await click("재생");
  await tick(0);
  await tick(1500);
  expect(position()).toBe(0.5);

  const changeFocus = async (active) => {
    await act(async () => {
      if (reason === "blur") window.dispatchEvent(new Event(active ? "focus" : "blur"));
      else {
        hidden = !active;
        document.dispatchEvent(new Event("visibilitychange"));
      }
    });
  };
  await changeFocus(false);
  expect(button("일시정지")).toBeUndefined();
  await tick(7000);
  expect(position()).toBe(0.5);
  await changeFocus(true);
  await tick(8000);
  expect(position()).toBe(0.5);
  instruction(firstInstruction);

  await click("재생");
  await tick(10_000);
  await tick(11_500);
  expect(position()).toBe(1);
});

it("seeks to completion and back, then restarts during play", async () => {
  await seek(4);
  expect(position()).toBe(4);
  instruction("연 모양 완성!");
  expect(button("재생")).toHaveProperty("disabled", true);
  expect(button("다음 단계")).toHaveProperty("disabled", true);
  expect(button("이전 단계")).toHaveProperty("disabled", false);

  await seek(3);
  expect(position()).toBe(3);
  instruction("왼쪽을 접었어요.");
  expect(button("일시정지")).toBeUndefined();
  expect(button("다음 단계")).toHaveProperty("disabled", false);
  await click("재생");
  await tick(0);
  await tick(1500);
  expect(position()).toBe(3.5);

  await click("처음부터");
  expect(position()).toBe(0);
  expect(button("일시정지")).toBeUndefined();
  await tick(5000);
  expect(position()).toBe(0);
  instruction(preparation);
  instruction(firstInstruction);
});

it("pauses when reduced motion is enabled mid-fold and jumps from a scrubbed position", async () => {
  await click("재생");
  await tick(0);
  await tick(1500);
  expect(position()).toBe(0.5);

  await act(async () => {
    motion.matches = true;
    motion.dispatchEvent(Object.assign(new Event("change"), { matches: true, media: motion.media }));
  });
  await tick(5000);
  expect(position()).toBe(0.5);
  expect(button("일시정지")).toBeUndefined();
  instruction(firstInstruction);

  await seek(2.25);
  expect(position()).toBe(2.25);
  await click("재생");
  expect(position()).toBe(3);
  expect(button("일시정지")).toBeUndefined();

  await seek(1.75);
  expect(position()).toBe(1.75);
  instruction(secondInstruction);
  await click("이전 단계");
  expect(position()).toBe(1);
});

it("keeps the local slider at 100% on the selected fold and reports rounded percent without marks", async () => {
  const sheet = container.querySelector('svg[aria-label="종이접기 3D 보기"]');
  const shape = () => [...sheet.querySelectorAll("polygon")]
    .map((panel) => panel.getAttribute("points")).join("|");

  expect(progress()).toMatchObject({ min: "0", max: "1", step: "0.01" });
  expect(container.querySelectorAll(".MuiSlider-mark, .MuiSlider-markLabel")).toHaveLength(0);
  expect(percent()).toBe(0);
  expect(container.textContent).toContain("1 / 4단계");

  await seekLocal(0.33);
  expect(percent()).toBe(33);
  await seekLocal(0.5);
  expect(local()).toBe(0.5);
  expect(position()).toBe(0.5);
  expect(percent()).toBe(50);
  instruction(firstInstruction);

  await seekLocal(1);
  expect(local()).toBe(1);
  expect(percent()).toBe(100);
  expect(stage().index).toBe(0);
  expect(container.textContent).toContain("1 / 4단계");
  instruction(firstInstruction);
  expect(container.textContent).not.toContain(secondInstruction);
  const endpoint = shape();
  expect(button("일시정지")).toBeUndefined();
  expect(button("재생")).toHaveProperty("disabled", false);

  await click("다음 단계");
  expect(stage().index).toBe(1);
  expect(shape()).toEqual(endpoint);
  await click("이전 단계");
  expect(stage().index).toBe(0);
  expect(local()).toBe(0);

  await seekLocal(1);
  await seekLocal(0.4);
  expect(percent()).toBe(40);
  expect(stage().index).toBe(0);
  expect(local()).toBe(0.4);
  expect(position()).toBe(0.4);
  instruction(firstInstruction);
  expect(container.textContent).not.toContain(secondInstruction);

  // Without repeat, manually scrubbed 100% replays the selected fold, then stops at the next checkpoint.
  await seekLocal(1);
  expect(button("현재 단계 반복").getAttribute("aria-pressed")).toBe("false");
  await click("재생");
  await tick(1000);
  expect(stage().index).toBe(0);
  expect(local()).toBe(0);
  await tick(2500);
  expect(stage().index).toBe(0);
  expect(local()).toBe(0.5);
  await tick(4000);
  expect(stage().index).toBe(1);
  expect(local()).toBe(0);
  expect(button("일시정지")).toBeUndefined();
});

it("repeats only the current fold with elapsed remainder and keeps repeat through navigation and pauses", async () => {
  const repeat = "현재 단계 반복";
  expect(button(repeat).getAttribute("aria-pressed")).toBe("false");
  await click("다음 단계");
  expect(container.textContent).toContain("2 / 4단계");
  await click(repeat);
  expect(button(repeat).getAttribute("aria-pressed")).toBe("true");

  await click("재생");
  await tick(0);
  await tick(1500);
  expect(stage().index).toBe(1);
  expect(local()).toBe(0.5);
  await tick(5250);
  expect(stage().index).toBe(1);
  expect(local()).toBe(0.75);
  await tick(7500);
  expect(stage().index).toBe(1);
  expect(local()).toBe(0.5);
  expect(button("일시정지")).toHaveProperty("disabled", false);

  await seekLocal(0.25);
  expect(stage().index).toBe(1);
  expect(local()).toBe(0.25);
  expect(button("일시정지")).toBeUndefined();
  expect(button(repeat).getAttribute("aria-pressed")).toBe("true");
  await tick(9000);
  expect(local()).toBe(0.25);

  await click("재생");
  await tick(10_000);
  await tick(10_750);
  expect(local()).toBe(0.5);
  expect(button("일시정지")).toHaveProperty("disabled", false);
  await click("다음 단계");
  expect(stage().index).toBe(2);
  expect(local()).toBe(0);
  expect(button("일시정지")).toBeUndefined();
  expect(button(repeat).getAttribute("aria-pressed")).toBe("true");
  await tick(11_500);
  expect(local()).toBe(0);
  await click("이전 단계");
  expect(stage().index).toBe(1);
  expect(local()).toBe(0);
  expect(button(repeat).getAttribute("aria-pressed")).toBe("true");

  await seekLocal(0.25);
  await click("재생");
  await tick(12_000);
  await tick(13_500);
  expect(stage().index).toBe(1);
  expect(local()).toBe(0.75);
  await tick(15_000);
  expect(stage().index).toBe(1);
  expect(local()).toBe(0.25);
  expect(button("일시정지")).toHaveProperty("disabled", false);

  await click("처음부터");
  expect(position()).toBe(0);
  expect(button("일시정지")).toBeUndefined();
  expect(button(repeat).getAttribute("aria-pressed")).toBe("false");
  await tick(16_000);
  expect(position()).toBe(0);

  await click(repeat);
  expect(button(repeat).getAttribute("aria-pressed")).toBe("true");
  await click("레슨 목록");
  expect(progress()).toBeNull();
  await click(kiteLesson);
  expect(position()).toBe(0);
  expect(button(repeat).getAttribute("aria-pressed")).toBe("false");
});

it("starts repeat from 100% on a middle fold and loops the last fold from partial and completion", async () => {
  const repeat = "현재 단계 반복";
  await click("다음 단계");
  await seekLocal(1);
  expect(stage().index).toBe(1);
  expect(local()).toBe(1);
  expect(container.textContent).toContain("2 / 4단계");
  instruction(secondInstruction);
  await click(repeat);
  await click("재생");
  await tick(0);
  expect(stage().index).toBe(1);
  expect(local()).toBe(0);
  await tick(1500);
  expect(stage().index).toBe(1);
  expect(local()).toBe(0.5);
  await tick(3000);
  expect(stage().index).toBe(1);
  expect(local()).toBe(0);
  expect(button("일시정지")).toHaveProperty("disabled", false);

  await click("다음 단계");
  await click("다음 단계");
  expect(stage().index).toBe(3);
  expect(button("일시정지")).toBeUndefined();
  expect(button(repeat).getAttribute("aria-pressed")).toBe("true");
  await seekLocal(0.5);
  await click("재생");
  await tick(4000);
  await tick(4750);
  expect(stage().index).toBe(3);
  expect(local()).toBe(0.75);
  await tick(6250);
  expect(stage().index).toBe(3);
  expect(local()).toBe(0.25);
  expect(button("일시정지")).toHaveProperty("disabled", false);

  await click("일시정지");
  await seekLocal(1);
  expect(stage().index).toBe(3);
  expect(local()).toBe(1);
  expect(position()).toBe(4);
  instruction("연 모양 완성!");
  expect(button("재생")).toHaveProperty("disabled", false);
  await click("재생");
  await tick(7000);
  expect(stage().index).toBe(3);
  expect(local()).toBe(0);
  expect(container.textContent).not.toContain("연 모양 완성!");
  await tick(8500);
  expect(local()).toBe(0.5);
  await tick(10_000);
  expect(local()).toBe(0);
  expect(button("일시정지")).toHaveProperty("disabled", false);

  await click(repeat);
  expect(button(repeat).getAttribute("aria-pressed")).toBe("false");
  await tick(11_500);
  expect(stage().index).toBe(3);
  expect(local()).toBe(0.5);
  expect(button("일시정지")).toHaveProperty("disabled", false);
  await tick(13_000);
  expect(stage().index).toBe(3);
  expect(local()).toBe(1);
  expect(position()).toBe(4);
  instruction("연 모양 완성!");
  expect(button("일시정지")).toBeUndefined();
  expect(button("재생")).toHaveProperty("disabled", true);
  await tick(14_000);
  expect(position()).toBe(4);
});

it("toggles repeat mid-play without resetting the clock and stops after finishing the fold when turned off", async () => {
  const repeat = "현재 단계 반복";
  await click("다음 단계");
  expect(button(repeat).getAttribute("aria-pressed")).toBe("false");

  await click("재생");
  await tick(0);
  await tick(1500);
  expect(local()).toBe(0.5);
  await click(repeat);
  expect(button(repeat).getAttribute("aria-pressed")).toBe("true");
  await tick(2250);
  expect(stage().index).toBe(1);
  expect(local()).toBe(0.75);
  await tick(4500);
  expect(stage().index).toBe(1);
  expect(local()).toBe(0.5);
  expect(button("일시정지")).toHaveProperty("disabled", false);

  await click(repeat);
  expect(button(repeat).getAttribute("aria-pressed")).toBe("false");
  await tick(5250);
  expect(stage().index).toBe(1);
  expect(local()).toBe(0.75);
  expect(button("일시정지")).toHaveProperty("disabled", false);
  await tick(6000);
  expect(stage().index).toBe(2);
  expect(local()).toBe(0);
  expect(button("일시정지")).toBeUndefined();
  expect(button(repeat).getAttribute("aria-pressed")).toBe("false");
  await tick(8000);
  expect(stage().index).toBe(2);
  expect(local()).toBe(0);
});

it("disables repeat and never loops under reduced motion", async () => {
  const repeat = "현재 단계 반복";
  await click(repeat);
  expect(button(repeat).getAttribute("aria-pressed")).toBe("true");
  await act(async () => {
    motion.matches = true;
    motion.dispatchEvent(Object.assign(new Event("change"), { matches: true, media: motion.media }));
  });
  expect(button(repeat)).toHaveProperty("disabled", true);
  expect(button(repeat).getAttribute("aria-pressed")).toBe("false");

  await click("재생");
  expect(stage().index).toBe(1);
  expect(local()).toBe(0);
  expect(button("일시정지")).toBeUndefined();
  expect(frames.size).toBe(0);

  await click("재생");
  expect(stage().index).toBe(2);
  expect(local()).toBe(0);
  expect(button("일시정지")).toBeUndefined();
  expect(frames.size).toBe(0);

  await click("다음 단계");
  await seekLocal(0.5);
  expect(stage().index).toBe(3);
  expect(button("일시정지")).toBeUndefined();
  expect(frames.size).toBe(0);
  await click("재생");
  expect(stage().index).toBe(3);
  expect(local()).toBe(1);
  expect(position()).toBe(4);
  instruction("연 모양 완성!");
  expect(button("일시정지")).toBeUndefined();
  expect(button("재생")).toHaveProperty("disabled", true);
  expect(frames.size).toBe(0);
});

it("cancels the pending animation frame on unmount", async () => {
  await click("재생");
  await tick(0);
  await tick(1500);
  expect(position()).toBe(0.5);
  expect(frames.size).toBe(1);

  await unmount();
  expect(frames.size).toBe(0);
});
