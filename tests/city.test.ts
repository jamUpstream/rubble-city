import { describe, it, expect } from "vitest";
import { generate } from "../src/gen/city";
import { connections, unsupported } from "../src/destruction/support";
const city = generate(7319);
describe("seeded blocks", () => {
  it("replays all geometry and changes with the seed", () => {
    expect(JSON.stringify(generate(7319))).toBe(JSON.stringify(city));
    expect(generate(7320).buildings[0]).not.toEqual(city.buildings[0]);
    expect(city.buildings.length).toBeGreaterThanOrEqual(40);
    for (const b of city.buildings)
      expect(b.at(-1)!.floor + 1).toBeGreaterThanOrEqual(2);
    expect(
      Math.max(...city.buildings.map((b) => b.at(-1)!.floor + 1)),
    ).toBeLessThanOrEqual(12);
  });
  it("keeps intact and partially supported structures", () => {
    for (const b of city.buildings) {
      const graph = connections(b);
      expect(unsupported(graph, new Set())).toHaveLength(0);
      expect(unsupported(graph, new Set([b[0]]))).toHaveLength(0);
    }
  });
  it("finds every piece above severed ground supports, including roofs", () => {
    for (const b of city.buildings) {
      const removed = new Set(
        b.filter((p) => p.floor === 0 && p.kind !== "slab"),
      );
      expect(unsupported(connections(b), removed)).toEqual(
        b.filter((p) => !removed.has(p)),
      );
    }
  });
});
