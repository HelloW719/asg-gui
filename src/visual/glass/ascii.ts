import {
  type ScenePoint,
  shapeCenterAt,
  shapeRadiusAt,
} from "./geometry";
import type { ShapeParams } from "./model";

/** 字符按视觉密度分档：边缘符号，内部字母与数字。 */
const GLYPH_TIERS = [
  ".:-=+",
  "*#%&$?!",
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@",
] as const;

/** 纯 ASCII 字符全集，供绘制与测试使用。 */
export const ASCII_GLYPHS = GLYPH_TIERS.join("");

export interface AsciiCell {
  x: number;
  y: number;
  glyph: string;
  /** 0–1，绘制时再乘主题 body alpha。 */
  alpha: number;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function hash2(x: number, y: number): number {
  let hash = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

/** 大几何使用稀疏字符，中心小几何保持更密的点阵。 */
export function asciiCellSize(
  width: number,
  height: number,
  shape: ShapeParams,
): number {
  const minDim = Math.min(width, height);
  if (shape.amp > 0.01) {
    return Math.min(12, Math.max(9, minDim * 0.016));
  }
  return Math.min(18, Math.max(12, minDim * 0.022));
}

export function asciiGlyph(seed: number, density: number): string {
  const weighted = Math.pow(clamp01(density), 0.45);
  const tierIndex = Math.min(
    GLYPH_TIERS.length - 1,
    Math.floor(weighted * GLYPH_TIERS.length),
  );
  const tier = GLYPH_TIERS[tierIndex] ?? GLYPH_TIERS[0];
  const index = Math.floor(
    hash2(seed * 131, seed * 197) * tier.length,
  );
  return tier[index] ?? ".";
}

function asciiGridCells(
  width: number,
  height: number,
  center: ScenePoint,
  reach: number,
  cell: number,
  sample: (x: number, y: number) => number | null,
): AsciiCell[] {
  const cells: AsciiCell[] = [];
  const startX = center.x - Math.ceil(reach / cell) * cell;
  const startY = center.y - Math.ceil(reach / cell) * cell;
  const endX = center.x + reach;
  const endY = center.y + reach;
  let row = 0;

  for (let y = startY; y <= endY; y += cell, row += 1) {
    let column = 0;
    for (let x = startX; x <= endX; x += cell, column += 1) {
      const px = x + cell / 2;
      const py = y + cell / 2;
      if (px < 0 || px > width || py < 0 || py > height) continue;
      const density = sample(px, py);
      if (density === null || density <= 0) continue;
      const clamped = clamp01(density);
      cells.push({
        x: px,
        y: py,
        glyph: asciiGlyph(row * 131 + column, clamped),
        alpha: 0.75 + 0.25 * clamped,
      });
    }
  }
  return cells;
}

/** 按当前几何半径生成字符点阵；返回空数组表示该帧没有可见字符。 */
export function asciiCells(
  width: number,
  height: number,
  time: number,
  shape: ShapeParams,
  cell = asciiCellSize(width, height, shape),
): AsciiCell[] {
  const center = shapeCenterAt(width, height, time, shape);
  const minDim = Math.min(width, height);
  const reach =
    minDim * shape.r * (1 + Math.abs(shape.amp) * 1.6 + 0.06);
  return asciiGridCells(width, height, center, reach, cell, (x, y) => {
    const dx = x - center.x;
    const dy = y - center.y;
    const distance = Math.hypot(dx, dy);
    if (distance <= 0.0001) return 1;
    const angle = Math.atan2(dy, dx);
    const radius = shapeRadiusAt(width, height, time, shape, angle);
    if (distance > radius) return null;
    return 1 - distance / radius;
  });
}

/** 指针核心半径占短边的比例，与字符网格共用。 */
export const POINTER_RADIUS = 0.055;

/** 指针核心也用字符圆表达，cell 比背景几何更密以保证可辨认。 */
export function asciiPointerCells(
  width: number,
  height: number,
  time: number,
  pointerX: number,
  pointerY: number,
  cell?: number,
): AsciiCell[] {
  const center = { x: pointerX * width, y: pointerY * height };
  const pulse = 1 + Math.sin(time * 1.45) * 0.025;
  const radius = Math.min(width, height) * POINTER_RADIUS * pulse;
  const resolvedCell =
    cell ?? Math.max(6, Math.min(12, radius * 0.28));
  return asciiGridCells(
    width,
    height,
    center,
    radius + resolvedCell,
    resolvedCell,
    (x, y) => {
      const distance = Math.hypot(x - center.x, y - center.y);
      if (distance > radius) return null;
      return 1 - distance / radius;
    },
  );
}
