import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { MathUtils } from "three";

const views = {
  front: { yaw: 0, pitch: 0 },
  quarter: { yaw: 25, pitch: 55 },
};
export type CameraPreset = keyof typeof views;
const arrows: Partial<Record<string, [number, number]>> = {
  ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5],
};
type Contact = { id: number; type: string; x: number; y: number };

export function usePaperCamera() {
  const [{ yaw, pitch }, setView] = useState(views.front);
  const preset: CameraPreset | undefined = yaw === views.front.yaw && pitch === views.front.pitch ? "front"
    : yaw === views.quarter.yaw && pitch === views.quarter.pitch ? "quarter" : undefined;
  const selectPreset = useCallback((mode: CameraPreset) => setView(views[mode]), []);
  const [zoom, setZoom] = useState(1);
  const currentZoom = useRef(1);
  const ref = useRef<SVGSVGElement>(null);
  const contacts = useRef<Contact[]>([]);

  const applyZoom = useCallback((value: number) => {
    const next = Math.min(2.5, Math.max(0.75, value));
    if (next === currentZoom.current) return false;
    currentZoom.current = next;
    setZoom(next);
    return true;
  }, []);

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey || !event.cancelable || event.defaultPrevented) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? svg.clientHeight : 1;
      if (applyZoom(currentZoom.current * Math.exp(-event.deltaY * unit * 0.002))) event.preventDefault();
    };
    // React's delegated wheel listener is passive; only changed zoom should stop scrolling.
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [applyZoom]);

  const rotate = (dx: number, dy: number) => setView((view) => ({
    yaw: MathUtils.euclideanModulo(view.yaw - dx, 360),
    pitch: MathUtils.euclideanModulo(view.pitch - dy, 360),
  }));
  const zoomBy = useCallback((delta: number) => { applyZoom(currentZoom.current + delta); }, [applyZoom]);
  const reset = useCallback(() => {
    setView(views.front);
    applyZoom(1);
  }, [applyZoom]);

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const delta = arrows[event.key];
    if (delta) rotate(...delta);
    else if (event.key === "+" || event.key === "=") zoomBy(0.25);
    else if (event.key === "-") zoomBy(-0.25);
    else if (event.key === "0") reset();
    else return;
    event.preventDefault();
  };

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    const active = contacts.current;
    const first = active[0];
    if (event.button !== 0 || active.length === 2) return;
    if (first ? first.type !== "touch" || event.pointerType !== "touch" : !event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    active.push({ id: event.pointerId, type: event.pointerType, x: event.clientX, y: event.clientY });
  };
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const active = contacts.current;
    const index = active.findIndex(({ id }) => id === event.pointerId);
    if (index < 0) return;
    const point = active[index];
    const other = active[1 - index];
    const { clientX: x, clientY: y } = event;
    if (other) {
      const before = Math.hypot(point.x - other.x, point.y - other.y);
      const after = Math.hypot(x - other.x, y - other.y);
      if (before && after) applyZoom(currentZoom.current * after / before);
    } else {
      rotate((x - point.x) * 0.4, (y - point.y) * 0.4);
    }
    point.x = x;
    point.y = y;
  };
  const endPointer = (event: PointerEvent<SVGSVGElement>) => {
    const active = contacts.current;
    const index = active.findIndex(({ id }) => id === event.pointerId);
    if (index >= 0) active.splice(index, 1);
  };

  return {
    preset, yaw, pitch, selectPreset, zoom, zoomBy, reset,
    bind: { ref, onKeyDown, onPointerDown, onPointerMove, onPointerUp: endPointer, onPointerCancel: endPointer, onLostPointerCapture: endPointer },
  };
}
