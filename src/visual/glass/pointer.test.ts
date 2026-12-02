import { describe, expect, it } from "vitest";
import { normalizePointerPosition } from "./pointer";

describe("glass pointer source", () => {
  const bounds = {
    left: 10,
    top: 20,
    width: 100,
    height: 50,
  };

  it("normalizes coordinates against the glass surface", () => {
    expect(normalizePointerPosition(60, 45, bounds)).toEqual({
      x: 0.5,
      y: 0.5,
      inside: true,
    });
  });

  it("projects a departed pointer onto the nearest boundary", () => {
    expect(normalizePointerPosition(5, 45, bounds)).toMatchObject({
      x: 0,
      y: 0.5,
      inside: false,
    });
    expect(normalizePointerPosition(160, 80, bounds)).toMatchObject({
      x: 1,
      y: 1,
      inside: false,
    });
  });
});
