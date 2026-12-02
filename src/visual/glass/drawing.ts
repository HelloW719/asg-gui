import {
  asciiCellSize,
  asciiCells,
  asciiPointerCells,
  POINTER_RADIUS,
  type AsciiCell,
} from "./ascii";
import {
  createShapeGeometry,
  type ShapeGeometry,
} from "./geometry";
import {
  type GlassSceneState,
  type ShapeParams,
  type ThemeMode,
} from "./model";
import type { PointerSample } from "./pointer";

const BODY_ALPHA_DARK = 0.84;
const BODY_ALPHA_LIGHT = 0.68;

function drawShape(
  context: CanvasRenderingContext2D,
  geometry: ShapeGeometry,
  shape: ShapeParams,
  alpha: number,
): void {
  const [red, green, blue] = shape.color;
  context.fillStyle = `rgba(${red | 0},${green | 0},${blue | 0},${alpha})`;
  context.fill(geometry.path);
}

function asciiFont(cell: number): string {
  return `${Math.max(10, Math.round(cell * 0.92))}px "SFMono-Regular", "Cascadia Code", Consolas, monospace`;
}

function drawAsciiCells(
  context: CanvasRenderingContext2D,
  cells: readonly AsciiCell[],
  shape: ShapeParams,
  alpha: number,
  cell: number,
): void {
  if (cells.length === 0) return;
  const [red, green, blue] = shape.color;
  const buckets = new Map<number, AsciiCell[]>();

  for (const item of cells) {
    const key = Math.max(
      1,
      Math.min(24, Math.round(item.alpha * alpha * 24)),
    );
    const bucket = buckets.get(key);
    if (bucket) bucket.push(item);
    else buckets.set(key, [item]);
  }

  context.save();
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = asciiFont(cell);
  for (const [key, bucket] of buckets) {
    context.fillStyle = `rgba(${red | 0},${green | 0},${blue | 0},${key / 24})`;
    for (const item of bucket) {
      context.fillText(item.glyph, item.x, item.y);
    }
  }
  context.restore();
}

function drawAsciiShape(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  shape: ShapeParams,
  alpha: number,
): void {
  const cell = asciiCellSize(width, height, shape);
  drawAsciiCells(
    context,
    asciiCells(width, height, time, shape, cell),
    shape,
    alpha,
    cell,
  );
}

function drawPointerCore(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  pointer: PointerSample,
  shape: ShapeParams,
  alpha: number,
  time: number,
): void {
  const cell = Math.max(
    6,
    Math.min(
      12,
      Math.min(width, height) * POINTER_RADIUS * 0.28,
    ),
  );
  drawAsciiCells(
    context,
    asciiPointerCells(
      width,
      height,
      time,
      pointer.x,
      pointer.y,
      cell,
    ),
    shape,
    alpha,
    cell,
  );
}

export interface DrawSceneOptions {
  state: GlassSceneState;
  theme: ThemeMode;
  shape: ShapeParams;
  speed?: number;
  geometry?: ShapeGeometry;
  pointer?: PointerSample | null;
  /** L2 使用字符点阵；L3 保持实心模糊色雾。 */
  ascii?: boolean;
}

export function drawScene(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeMs: number,
  options: DrawSceneOptions,
): void {
  const speed = options.speed ?? 1;
  const time = timeMs * 0.001 * speed;
  const ascii = options.ascii ?? true;
  const alpha =
    options.theme === "dark" ? BODY_ALPHA_DARK : BODY_ALPHA_LIGHT;
  const geometry =
    options.geometry ??
    createShapeGeometry(width, height, time, options.shape);

  context.clearRect(0, 0, width, height);
  context.save();

  if (ascii) {
    drawAsciiShape(context, width, height, time, options.shape, alpha);
  } else {
    drawShape(context, geometry, options.shape, alpha);
  }

  const pointer = options.pointer;
  if (pointer?.phase === "tracking") {
    drawPointerCore(
      context,
      width,
      height,
      pointer,
      options.shape,
      alpha,
      time,
    );
  }
  context.restore();
}
