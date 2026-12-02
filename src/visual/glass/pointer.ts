export interface PointerPoint {
  x: number;
  y: number;
}

export type PointerPhase = "hidden" | "tracking";

export interface PointerSample extends PointerPoint {
  active: boolean;
  phase: PointerPhase;
}

export interface PointerBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface NormalizedPointer extends PointerPoint {
  inside: boolean;
}

const INITIAL_POINTER = { x: 0.62, y: 0.58 };

let targetPointer = { ...INITIAL_POINTER };
let smoothedPointer = { ...INITIAL_POINTER };
let pointerActive = false;
let pointerPhase: PointerPhase = "hidden";
let pointerUpdatedAt = 0;
let cachedPointer: PointerSample = {
  ...smoothedPointer,
  active: false,
  phase: "hidden",
};

function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** 把窗口坐标转换为玻璃表面内的归一化坐标。 */
export function normalizePointerPosition(
  clientX: number,
  clientY: number,
  bounds: PointerBounds,
): NormalizedPointer {
  const width = Math.max(1, bounds.width);
  const height = Math.max(1, bounds.height);
  const x = (clientX - bounds.left) / width;
  const y = (clientY - bounds.top) / height;
  return {
    x: clampUnit(x),
    y: clampUnit(y),
    inside: x >= 0 && x <= 1 && y >= 0 && y <= 1,
  };
}

/**
 * 在玻璃表面内监听指针；返回 cleanup。
 *
 * 指针进入后直接进入跟随状态，离开窗口或失焦时立即隐藏。
 */
export function installPointerSource(surface: HTMLElement | null): () => void {
  if (typeof window === "undefined") return () => {};

  const currentBounds = (): PointerBounds => {
    if (surface) {
      const bounds = surface.getBoundingClientRect();
      return {
        left: bounds.left,
        top: bounds.top,
        width: bounds.width,
        height: bounds.height,
      };
    }
    return {
      left: 0,
      top: 0,
      width: window.innerWidth,
      height: window.innerHeight,
    };
  };

  const beginTrack = (position: PointerPoint) => {
    const wasInactive = !pointerActive;
    targetPointer = { ...position };
    if (wasInactive) smoothedPointer = { ...position };
    pointerActive = true;
    pointerPhase = "tracking";
  };

  const hidePointer = () => {
    if (pointerPhase === "hidden") return;
    pointerActive = false;
    pointerPhase = "hidden";
  };

  const move = (event: PointerEvent) => {
    const position = normalizePointerPosition(
      event.clientX,
      event.clientY,
      currentBounds(),
    );
    if (!position.inside) {
      hidePointer();
      return;
    }
    beginTrack(position);
  };

  const leave = () => {
    hidePointer();
  };

  const loseFocus = () => {
    hidePointer();
  };

  const hidePage = () => {
    if (document.visibilityState === "hidden") hidePointer();
  };

  const pointerOut = (event: PointerEvent) => {
    if (!event.relatedTarget) hidePointer();
  };

  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerdown", move, { passive: true });
  window.addEventListener("pointerleave", leave);
  window.addEventListener("pointerout", pointerOut);
  window.addEventListener("blur", loseFocus);
  document.documentElement.addEventListener("pointerleave", leave);
  document.addEventListener("visibilitychange", hidePage);

  return () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerdown", move);
    window.removeEventListener("pointerleave", leave);
    window.removeEventListener("pointerout", pointerOut);
    window.removeEventListener("blur", loseFocus);
    document.documentElement.removeEventListener("pointerleave", leave);
    document.removeEventListener("visibilitychange", hidePage);
  };
}

/** 指数平滑跟随，指针进入后直接处于跟踪状态。 */
export function pointerAt(now: number): PointerSample {
  if (pointerUpdatedAt > 0 && now - pointerUpdatedAt < 0.5) {
    return cachedPointer;
  }

  const elapsedMs =
    pointerUpdatedAt > 0
      ? Math.max(0, now - pointerUpdatedAt)
      : 1000 / 60;
  const dt = Math.min(0.05, elapsedMs / 1000);
  pointerUpdatedAt = now;

  const ease = 1 - Math.exp(-dt * 14);
  smoothedPointer = {
    x: smoothedPointer.x + (targetPointer.x - smoothedPointer.x) * ease,
    y: smoothedPointer.y + (targetPointer.y - smoothedPointer.y) * ease,
  };

  cachedPointer = {
    ...smoothedPointer,
    active: pointerActive,
    phase: pointerPhase,
  };
  return cachedPointer;
}
