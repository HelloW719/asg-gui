import { describe, expect, it } from "vitest";
import {
  ASCII_GLYPHS,
  asciiCellSize,
  asciiCells,
  asciiGlyph,
  asciiPointerCells,
} from "./ascii";
import {
  shapeBoundaryPoint,
  shapeCenterAt,
  shapeRadiusAt,
} from "./geometry";
import { shapeOf } from "./shapes";

describe("ascii glass geometry", () => {
  it("keeps a sparse cell for large geometry and a denser cell for small geometry", () => {
    const healthy = shapeOf("healthy", "dark");
    const working = shapeOf("working", "dark");

    expect(asciiCellSize(960, 640, healthy)).toBeCloseTo(14.08, 1);
    expect(asciiCellSize(960, 640, working)).toBeGreaterThanOrEqual(9);
    expect(asciiCellSize(960, 640, working)).toBeLessThanOrEqual(12);
  });

  it("only emits printable ASCII glyphs", () => {
    for (const glyph of ASCII_GLYPHS) {
      expect(glyph.charCodeAt(0)).toBeGreaterThanOrEqual(0x20);
      expect(glyph.charCodeAt(0)).toBeLessThan(0x7f);
    }
    expect(ASCII_GLYPHS).toMatch(/[A-Za-z]/);
    expect(asciiGlyph(7, 1)).toMatch(/[A-Za-z0-9@]/);
    expect(asciiGlyph(7, 0.4)).toBe(asciiGlyph(7, 0.4));
  });

  it("keeps every cell inside the current shape boundary", () => {
    const width = 960;
    const height = 640;
    const time = 2.4;
    const shape = shapeOf("healthy", "dark");
    const center = shapeCenterAt(width, height, time, shape);
    const cells = asciiCells(width, height, time, shape);

    expect(cells.length).toBeGreaterThan(100);
    for (const cell of cells) {
      const dx = cell.x - center.x;
      const dy = cell.y - center.y;
      const distance = Math.hypot(dx, dy);
      const radius = shapeRadiusAt(
        width,
        height,
        time,
        shape,
        Math.atan2(dy, dx),
      );
      expect(distance).toBeLessThanOrEqual(radius + 1e-6);
      expect(ASCII_GLYPHS).toContain(cell.glyph);
    }
  });

  it("matches the sampled boundary point radius", () => {
    const width = 1200;
    const height = 800;
    const time = 1.7;
    const shape = shapeOf("degraded", "dark");
    const center = shapeCenterAt(width, height, time, shape);
    const point = shapeBoundaryPoint(width, height, time, shape, 1.1);
    const angle = Math.atan2(point.y - center.y, point.x - center.x);
    const expected = shapeRadiusAt(width, height, time, shape, angle);
    const actual = Math.hypot(point.x - center.x, point.y - center.y);

    expect(actual).toBeCloseTo(expected, 6);
  });

  it("renders the pointer core as ascii cells", () => {
    const cells = asciiPointerCells(960, 640, 0, 0.5, 0.5);

    expect(cells.length).toBeGreaterThan(0);
    expect(
      cells.every((cell) => ASCII_GLYPHS.includes(cell.glyph)),
    ).toBe(true);

    const nearest = cells.reduce((best, cell) => {
      const distance = Math.hypot(cell.x - 480, cell.y - 320);
      const bestDistance = Math.hypot(best.x - 480, best.y - 320);
      return distance < bestDistance ? cell : best;
    });
    expect(nearest.alpha).toBeGreaterThan(0.9);
  });
});
