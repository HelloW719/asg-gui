import type { ShapeParams } from "./model";

const TAU = Math.PI * 2;
const SHAPE_STEPS = 200;

export interface ShapeGeometry {
  path: Path2D;
  cx: number;
  cy: number;
  r: number;
}

export interface ScenePoint {
  x: number;
  y: number;
}

/** 当前帧的几何中心，几何与字符点阵共用。 */
export function shapeCenterAt(
  width: number,
  height: number,
  time: number,
  shape: ShapeParams,
): ScenePoint {
  const minDim = Math.min(width, height);
  return {
    x: width * shape.cx + Math.sin(time * 0.37 + 0.4) * minDim * 0.004,
    y: height * shape.cy + Math.cos(time * 0.43 + 0.8) * minDim * 0.003,
  };
}

/** 不含 ripple 的基础半径，供 halo 和字符网格估算使用。 */
export function shapeBaseRadius(
  width: number,
  height: number,
  time: number,
  shape: ShapeParams,
): number {
  const minDim = Math.min(width, height);
  const breathe =
    1 +
    Math.sin(time * 0.9) * 0.028 +
    Math.sin(time * 1.55 + 1.1) * 0.007;
  return minDim * shape.r * breathe;
}

/**
 * 给定从中心指向外的角度，返回当前可见边界半径。
 * 角度是实际位置角，内部会反解回边界采样角，保持与 Path2D 一致。
 */
export function shapeRadiusAt(
  width: number,
  height: number,
  time: number,
  shape: ShapeParams,
  angle: number,
): number {
  const radius = shapeBaseRadius(width, height, time, shape);
  const spin = time * 0.55 * shape.spin;
  const boundaryAngle = angle - spin * 0.35 - shape.twist;
  const ripple =
    shape.amp *
    (Math.sin(shape.lobes * boundaryAngle + spin * 2) +
      0.42 *
        Math.sin(shape.lobes * 0.5 * boundaryAngle - spin * 3.1));
  const membrane =
    shape.amp < 0.01
      ? Math.sin(time * 0.9 + 0.7) *
        0.008 *
        Math.cos(boundaryAngle * 2 + 0.5)
      : 0;
  return radius * (1 + ripple + membrane);
}

/** 同一时刻、同一尺寸下的背景边界点，供几何与颗粒回流共用。 */
export function shapeBoundaryPoint(
  width: number,
  height: number,
  time: number,
  shape: ShapeParams,
  angle: number,
): ScenePoint {
  const center = shapeCenterAt(width, height, time, shape);
  const spin = time * 0.55 * shape.spin;
  const currentAngle = angle + spin * 0.35 + shape.twist;
  const currentRadius = shapeRadiusAt(
    width,
    height,
    time,
    shape,
    currentAngle,
  );
  return {
    x: center.x + Math.cos(currentAngle) * currentRadius,
    y: center.y + Math.sin(currentAngle) * currentRadius,
  };
}

/** 真实形状路径；同一场景帧的 L2 与 L3 会复用此结果。 */
export function createShapeGeometry(
  width: number,
  height: number,
  time: number,
  shape: ShapeParams,
): ShapeGeometry {
  const center = shapeCenterAt(width, height, time, shape);
  const radius = shapeBaseRadius(width, height, time, shape);
  const path = new Path2D();

  for (let index = 0; index <= SHAPE_STEPS; index += 1) {
    const point = shapeBoundaryPoint(
      width,
      height,
      time,
      shape,
      (index / SHAPE_STEPS) * TAU,
    );
    if (index === 0) path.moveTo(point.x, point.y);
    else path.lineTo(point.x, point.y);
  }
  path.closePath();
  return {
    path,
    cx: center.x,
    cy: center.y,
    r: radius,
  };
}
