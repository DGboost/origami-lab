import React, { memo, useId, useMemo } from "react";
import { Box, Button, IconButton, Tooltip, Typography } from "@mui/material";
import { keyframes } from "@mui/system";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import RemoveRoundedIcon from "@mui/icons-material/RemoveRounded";
import CenterFocusStrongRoundedIcon from "@mui/icons-material/CenterFocusStrongRounded";
import { MathUtils, Matrix4, Vector3 } from "three";
import grain from "./paperGrain.png";
import type { Lesson } from "./lessons";
import { SegmentedControl } from "./SegmentedControl";
import { usePaperCamera, type CameraPreset } from "./usePaperCamera";

type PaperCamera = ReturnType<typeof usePaperCamera>;

const blink = keyframes`0%, 25%, 100% { opacity: 1; } 60%, 70% { opacity: 0; }`;
const tileSize = 0.26;
const paperColors = {
  kite: { pigment: "173 66%", lightness: 30, edge: "#10625f" },
  heart: { pigment: "350 76%", lightness: 43, edge: "#ad2641" },
  giraffe: { pigment: "39 89%", lightness: 53, edge: "#98601d" },
  elephant: { pigment: "215 58%", lightness: 46, edge: "#2c4d7a" },
  bat: { pigment: "272 52%", lightness: 46, edge: "#5a3b8c" },
  butterfly: { pigment: "326 72%", lightness: 52, edge: "#96275f" },
  snake: { pigment: "144 54%", lightness: 33, edge: "#205d3b" },
  dove: { pigment: "201 55%", lightness: 66, edge: "#487494" },
  crow: { pigment: "225 22%", lightness: 14, edge: "#121626" },
  duck: { pigment: "45 95%", lightness: 50, edge: "#a86a11" },
  lion: { pigment: "27 89%", lightness: 49, edge: "#a44a13" },
  whale: { pigment: "208 70%", lightness: 40, edge: "#194f82" },
  panda: { pigment: "216 14%", lightness: 10, edge: "#0e1521" },
  "t-rex": { pigment: "94 50%", lightness: 37, edge: "#355621" },
  styracosaurus: { pigment: "15 66%", lightness: 48, edge: "#8b3624" },
  "elephant-head": { pigment: "231 36%", lightness: 51, edge: "#3f4777" },
};

const target = new Vector3();
const tableNormal = new Vector3(0, 0, 1);
const distance = 4.5;
const perspective = 1 / distance;
const baseScale = 0.75;

type Camera = {
  matrix: Matrix4["elements"];
  project: (x: number, y: number, z?: number) => { u: number; v: number };
};

function orbitCamera(yaw: number, pitch: number): Camera {
  const azimuth = MathUtils.degToRad(yaw);
  const tilt = MathUtils.degToRad(pitch);
  const sin = Math.sin(tilt), cos = Math.cos(tilt);
  const eye = new Vector3(0, -sin, cos).applyAxisAngle(tableNormal, azimuth).multiplyScalar(distance);
  // Carry the up vector through the poles instead of flipping at a vertical sight line.
  const up = new Vector3(0, cos, sin).applyAxisAngle(tableNormal, azimuth);
  const matrix = new Matrix4().lookAt(eye, target, up).transpose().elements;
  const [xx, xy, xz, , yx, yy, yz, , zx, zy, zz] = matrix;
  const project = (x: number, y: number, z = 0) => {
    const w = 1 - (xz * x + yz * y + zz * z) * perspective;
    return { u: (xx * x + yx * y + zx * z) / w, v: -(xy * x + yy * y + zy * z) / w };
  };
  return { matrix, project };
}

function floorGrid({ matrix, project }: Camera) {
  const lines: string[] = [];
  const extent = 28;
  // Clip lines on the camera side of the table before perspective division.
  function line(x: number, y: number, dx: number, dy: number) {
    const w = 1 - (matrix[2] * x + matrix[6] * y) * perspective;
    const dw = -(matrix[2] * dx + matrix[6] * dy) * perspective;
    const near = 0.1;
    if (w < near && w + dw < near) return;
    const from = w < near ? (near - w) / dw : 0;
    const to = w + dw < near ? (near - w) / dw : 1;
    const a = project(x + from * dx, y + from * dy);
    const b = project(x + to * dx, y + to * dy);
    lines.push(`M${a.u},${a.v}L${b.u},${b.v}`);
  }
  for (let i = -extent; i <= extent; i += 0.25) {
    line(i, -extent, 0, 2 * extent);
    line(-extent, i, 2 * extent, 0);
  }
  return lines.join("");
}

function projectPaper(lesson: Lesson, position: number, { matrix, project }: Camera) {
  const [, , xz, , , , yz, , , , zz] = matrix;
  const { panels, crease, creases, hinges, layerNormal, movingStacks } = lesson.pose(position);
  const behind = (layerNormal ? xz * layerNormal.x + yz * layerNormal.y + zz * layerNormal.z : zz) < 0;
  const facing = (normal: Vector3, point: Vector3) =>
    xz * normal.x + yz * normal.y + zz * normal.z >= perspective * normal.dot(point);
  const stacks = movingStacks?.map(stack => ({
    ...stack,
    reverse: stack.end - stack.start > 1 && facing(stack.topNormal, panels[stack.end - 1].vertices[0]) !== behind,
  }));
  const paper = paperColors[lesson.id];
  const projected = new Map<Vector3, string>();
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  let minU = Infinity, minV = Infinity, maxU = -Infinity, maxV = -Infinity;

  function points(vertices: Vector3[]) {
    let result = "";
    for (const vertex of vertices) {
      let point = projected.get(vertex);
      if (point === undefined) {
        const { x, y, z } = vertex;
        const { u, v } = project(x, y, z);
        minU = Math.min(minU, u);
        maxU = Math.max(maxU, u);
        minV = Math.min(minV, v);
        maxV = Math.max(maxV, v);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        point = `${u},${v}`;
        projected.set(vertex, point);
      }
      result += result ? ` ${point}` : point;
    }
    return result;
  }

  // Many coplanar layers share one paper texture, especially when turning the entire sheet.
  const colors: string[] = [];
  const faces = panels.map((_, order) => {
    // Seen from behind, the same folds sit underneath the base.
    const layer = behind ? panels.length - 1 - order : order;
    const stack = stacks?.find(({ start, end }) => start <= layer && layer < end);
    const index = stack?.reverse ? stack.start + stack.end - 1 - layer : layer;
    const { vertices, normal, doubleSided } = panels[index];
    const { x, y, z } = normal;
    const light = Math.abs(0.9 * z + 0.35 * y - 0.2 * x);
    const front = !doubleSided && facing(normal, vertices[0]);
    const color = `hsl(${front ? "45 32%" : paper.pigment} ${(front ? 84 : paper.lightness) + Math.round(13 * light)}%)`;
    const match = colors.indexOf(color);
    const texture = match < 0 ? colors.push(color) - 1 : match;
    return { index, points: points(vertices), texture, color, stroke: front ? "#889c9c" : paper.edge };
  });
  // Frame only the projected paper, not guides, the shadow or the floor.
  const frame = { x: (minU + maxU) / 2, y: (minV + maxV) / 2, width: maxU - minU, height: maxV - minV };
  // Project the shadow's center and both ground-plane axes along with the sheet.
  const cx = (left + right) / 2 + 0.025, cy = (top + bottom) / 2 - 0.06;
  const center = project(cx, cy);
  const side = project(cx + (right - left) / 2 + 0.1, cy);
  const end = project(cx, cy + (bottom - top) / 2 + 0.08);
  const creaseLayers: string[][] = [];
  if (creases?.length) {
    const baseEnd = behind ? panels.length : movingStacks?.[0]?.start ?? panels.length;
    creaseLayers[baseEnd - 1] = creases.map(points);
  }
  movingStacks?.forEach(({ start, end, creases }) => {
    if (creases?.length) creaseLayers[(behind ? panels.length - start : end) - 1] = creases.map(points);
  });
  return {
    faces, colors, creaseLayers, frame,
    shadow: `matrix(${side.u - center.u} ${side.v - center.v} ${end.u - center.u} ${end.v - center.v} ${center.u} ${center.v})`,
    crease: crease && points(crease),
    hinges: hinges.map(points),
  };
}

export const CameraControls = memo(function CameraControls({ hintId, preset, selectPreset, zoom, zoomBy, reset }: {
  hintId: string; preset: CameraPreset | undefined; selectPreset: (preset: CameraPreset) => void;
  zoom: number; zoomBy: (delta: number) => void; reset: () => void;
}) {
  return (
    <Box sx={{ gridArea: "camera", height: 48, minHeight: 48, minWidth: { xs: 0, md: 380 },
      display: "flex", alignItems: "center", justifyContent: "space-between", columnGap: 0.5 }}>
      <SegmentedControl<CameraPreset>
        aria-label="종이 시점"
        options={[{ value: "front", label: "정면" }, { value: "quarter", label: "쿼터뷰" }]}
        value={preset}
        onChange={selectPreset}
        optionSx={{ height: 44, minWidth: 44, px: 0, fontSize: 14 }}
        sx={{ flexShrink: 0, "& button > span": { px: 0 } }}
      />
      <Typography id={hintId} color="text.secondary" sx={{ display: { xs: "none", lg: "block" },
        minWidth: 0, px: 0.5, fontSize: 13, lineHeight: 1.3, textAlign: "center" }}>
        끌어서 시점 이동 · 휠이나 두 손가락으로 확대
      </Typography>
      <Box sx={{ flexShrink: 0, display: "flex", alignItems: "center",
        "& .MuiIconButton-root": { width: 44, height: 44, flexShrink: 0 } }}>
        <IconButton aria-label="축소" disabled={zoom <= 0.75} onClick={() => zoomBy(-0.25)}><RemoveRoundedIcon fontSize="small" /></IconButton>
        <Typography sx={{ width: 44, flexShrink: 0, whiteSpace: "nowrap", textAlign: "center", fontWeight: 700, fontSize: 14, fontVariantNumeric: "tabular-nums" }}>{Math.round(zoom * 100)}%</Typography>
        <IconButton aria-label="확대" disabled={zoom >= 2.5} onClick={() => zoomBy(0.25)}><AddRoundedIcon fontSize="small" /></IconButton>
        <Tooltip title="시점 초기화">
          <Button color="inherit" aria-label="시점 초기화" startIcon={<CenterFocusStrongRoundedIcon fontSize="small" />} onClick={reset}
            sx={{ minWidth: 44, height: 44, flexShrink: 0, px: { xs: 0, md: 1 }, whiteSpace: "nowrap",
              "& .MuiButton-startIcon": { m: { xs: 0, md: "0 8px 0 -2px" } } }}>
            <Box component="span" sx={{ display: { xs: "none", md: "inline" } }}>시점 초기화</Box>
          </Button>
        </Tooltip>
      </Box>
    </Box>
  );
});

export function LessonPreview({ lesson }: { lesson: Lesson }) {
  const { faces, crease, frame } = projectPaper(lesson, lesson.steps.length, orbitCamera(0, 0));
  const width = frame.width * 1.2, height = frame.height * 1.2;
  const viewBox = `${frame.x - width / 2} ${frame.y - height / 2} ${width} ${height}`;
  return (
    <svg width="100%" height="100%" viewBox={viewBox}
      strokeLinejoin="round" aria-hidden="true">
      {faces.map(({ index, points, color, stroke }) => (
        <polygon key={index} points={points} fill={color} stroke={stroke} strokeWidth={0.009} />
      ))}
      {crease && <polyline points={crease} stroke="#365559" strokeWidth={0.009} opacity={0.48} />}
    </svg>
  );
}

export default function PaperView({ lesson, position, playing, camera, hintId }: {
  lesson: Lesson; position: number; playing: boolean; camera: PaperCamera; hintId: string;
}) {
  const { yaw, pitch, zoom, bind } = camera;
  const id = useId();
  const view = useMemo(() => orbitCamera(yaw, pitch), [yaw, pitch]);
  const grid = useMemo(() => floorGrid(view), [view]);
  const { faces, colors, shadow, crease, creaseLayers, hinges, frame } = useMemo(() => projectPaper(lesson, position, view),
    [lesson, position, view]);
  const viewHeight = lesson.id === "bat" ? 2.84 : 2.28;
  // Preserve the old 75% viewport scale unless the sheet would cover the caption.
  const fit = viewHeight / (baseScale * Math.max(2, frame.height));

  return (
    <Box component="svg" role="img" aria-label="종이접기 3D 보기" aria-describedby={hintId} tabIndex={0}
      {...bind}
      onDragStart={(event) => event.preventDefault()}
      viewBox={`-1.14 ${-viewHeight / 2} 2.28 ${viewHeight}`}
      style={{ maxHeight: `calc((100% - 2 * min(35%, var(--caption-space))) * ${fit})` }}
      sx={{ display: "block", width: "100%", minWidth: 0, height: "100dvh", overflow: "visible",
        cursor: "grab", touchAction: "none",
        userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", WebkitTapHighlightColor: "transparent",
        "&:active": { cursor: "grabbing" }, "&:focus-visible": { outline: "3px solid", outlineColor: "primary.main", outlineOffset: -3 } }}>
        <defs>
          <radialGradient id={`${id}-shadow`}>
            <stop stopColor="#0f2936" stopOpacity={0.32} />
            <stop offset="1" stopColor="#0f2936" stopOpacity={0} />
          </radialGradient>
          {colors.map((color, index) => (
            <pattern key={index} id={`${id}-grain-${index}`} patternUnits="userSpaceOnUse" width={tileSize} height={tileSize}>
              <rect width={tileSize} height={tileSize} fill={color} />
              <image width={tileSize} height={tileSize} href={grain} />
            </pattern>
          ))}
        </defs>
        <g transform={`scale(${baseScale * zoom}) translate(${-frame.x} ${-frame.y})`} strokeLinejoin="round">
          <path aria-hidden="true" d={grid} fill="none" stroke="currentColor" strokeWidth={1}
            vectorEffect="non-scaling-stroke" opacity={Math.min(0.1, Math.abs(view.matrix[10]))} pointerEvents="none" />
          <ellipse rx={1} ry={1} transform={shadow} fill={`url(#${id}-shadow) none`} />
          {faces.map(({ index, points, texture, color, stroke }, order) => (
            <React.Fragment key={index}>
              <polygon points={points} fill={`url(#${id}-grain-${texture}) ${color}`} stroke={stroke} strokeWidth={0.006} />
              {index === 0 && crease && <polyline points={crease} stroke="#365559" strokeWidth={0.009} opacity={0.48} />}
              {creaseLayers[order]?.map((line, i) => (
                <polyline key={i} points={line} stroke="#75532c" strokeWidth={0.007} opacity={0.55} />
              ))}
            </React.Fragment>
          ))}
          {!playing && hinges.length > 0 && (
            <Box component="g" key={position} fill="none" strokeLinecap="round"
              sx={{ "@media (prefers-reduced-motion: no-preference)": { animation: `${blink} 1.5s ease-in-out infinite` } }}>
              {hinges.map((hinge, i) => (
                <g key={i}>
                  <polyline points={hinge} vectorEffect="non-scaling-stroke" stroke="white" strokeWidth={6} />
                  <polyline points={hinge} vectorEffect="non-scaling-stroke"
                    stroke={lesson.id === "heart" ? "#402054" : lesson.id === "elephant" ? "#2c4d7a" : lesson.id === "bat" ? "#5a3b8c" : "#b72d48"}
                    strokeWidth={3.5} strokeDasharray="10 8" />
                </g>
              ))}
            </Box>
          )}
        </g>
    </Box>
  );
}
