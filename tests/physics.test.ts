import { beforeAll, expect, it } from "vitest";
import R from "@dimforge/rapier3d-compat";
import { Vector3 } from "three";
import { box, generate } from "../src/gen/city";
import { Physics } from "../src/physics/world";
import { Damage } from "../src/destruction/damage";
import { prune } from "../src/render/debris";
import { Arsenal } from "../src/weapons/arsenal";
beforeAll(async () => {
  await R.init();
});
const city = generate(7319);
function setup() {
  const sim = new Physics(city);
  const damage = new Damage(
    sim,
    city.buildings,
    () => {},
    () => {},
  );
  const tick = () => {
    damage.step();
    prune(sim);
    sim.tick();
    for (const l of sim.loose.values()) {
      if (!(l.body.translation().y >= -1.15))
        throw Error("Below bedrock " + JSON.stringify(l.body.translation()));
    }
  };
  return { sim, damage, tick };
}
it("stops sprint and fast debris against an intact facade and ground", () => {
  const { sim, tick } = setup();
  const b = city.buildings.find(
    (b) => b.at(-1)!.p[0] === 12 && b.at(-1)!.p[2] === 12,
  )!;
  const wall = b[0].p[0] - 0.32;
  sim.player.yaw = -Math.PI / 2;
  sim.player.keys = new Set(["KeyW", "ShiftLeft"]);
  const p = box("brick", [3, 2, 11], [0.4, 0.4, 0.4], 1);
  sim.release(p, new Vector3(95, 0, 0));
  let max = -1,
    min = Infinity,
    playerMax = -1;
  for (let i = 0; i < 240; i++) {
    tick();
    const a = sim.player.body.translation(),
      d = sim.loose.get(p)!.body.translation();
    playerMax = Math.max(playerMax, a.x);
    max = Math.max(max, d.x);
    min = Math.min(min, a.y, d.y);
  }
  expect(sim.player.body.translation().x).toBeGreaterThan(wall - 1);
  expect(playerMax).toBeLessThan(wall);
  expect(max).toBeLessThan(
    b.find((p) => p.kind === "glass" && p.p[0] < wall + 0.5)!.p[0] - 0.075,
  );
  expect(min).toBeGreaterThan(0);
  sim.world.free();
});
it("drops into a pavement crater and jumps out", () => {
  const { sim, tick, damage } = setup();
  damage.blast(new Vector3(0, 0, 9), 6.8);
  for (const p of sim.loose.keys()) sim.remove(p);
  for (let i = 0; i < 80; i++) tick();
  expect(sim.player.body.translation().y).toBeCloseTo(-0.225, 1);
  sim.player.yaw = 0;
  sim.player.keys = new Set(["KeyW", "ShiftLeft", "Space"]);
  for (let i = 0; i < 90; i++) tick();
  expect(sim.player.body.translation().y).toBeGreaterThan(0.85);
  sim.world.free();
});
it("releases every remaining collider in a twelve-storey collapse", () => {
  const { sim, tick, damage } = setup();
  const b = city.buildings.find((b) => b.at(-1)!.floor === 11)!;
  for (const p of b.filter((p) => p.floor === 0 && p.kind !== "slab"))
    damage.hit(p, new Vector3(...p.p), 1000);
  tick();
  expect(damage.queue.length).toBeGreaterThan(120);
  for (let i = 0; i < 360; i++) tick();
  expect(b.filter((p) => sim.fixed.has(p))).toHaveLength(0);
  expect(damage.queue).toHaveLength(0);
  expect(
    [...sim.loose.values()].every(
      (l) => l.body.translation().y < 30 && l.body.translation().y > -1.2,
    ),
  ).toBe(true);
  sim.world.free();
}, 20000);
it("fires twenty sequential rockets, bounds debris and settles", () => {
  const { sim, tick, damage } = setup();
  const gun = new Arsenal(sim, {
    blast: (a, r) => damage.blast(a, r),
    shot: () => {},
    hit: () => {},
    trail: () => {},
  });
  gun.trigger = gun.unlimited = true;
  let peak = 0;
  for (let i = 0; i < 1900; i++) {
    gun.trigger = gun.shots < 20;
    const angle = 0.35 + gun.shots * 0.11;
    gun.step(
      new Vector3(Math.sin(angle), -0.055, -Math.cos(angle)).normalize(),
    );
    tick();
    peak = Math.max(peak, sim.loose.size);
  }
  expect(gun.shots).toBe(20);
  expect(gun.launches).toHaveLength(0);
  expect(peak).toBeLessThanOrEqual(256);
  expect(peak).toBeGreaterThan(40);
  expect(
    [...sim.loose.values()].filter((l) => !l.body.isSleeping()),
  ).toHaveLength(0);
  sim.world.free();
}, 30000);

it("crouches and walks over a curb-height obstacle", () => {
  const { sim, tick } = setup();
  sim.add(box("base", [0, 0.165, 6], [3, 0.33, 1.2], 1));
  sim.player.keys.add("KeyC");
  for (let i = 0; i < 10; i++) tick();
  expect(sim.player.eye().y).toBeLessThan(1.1);
  sim.player.yaw = 0;
  sim.player.keys = new Set(["KeyW"]);
  let high = 0;
  for (let i = 0; i < 90; i++) {
    tick();
    high = Math.max(high, sim.player.body.translation().y);
  }
  expect(high).toBeGreaterThan(1.2);
  expect(sim.player.body.translation().z).toBeLessThan(4);
  sim.world.free();
});
it("places multiple charges and detonates once per placement", () => {
  const { sim, tick, damage } = setup();
  let blasts = 0;
  const gun = new Arsenal(sim, {
    blast: (a, r) => {
      blasts++;
      damage.blast(a, r);
    },
    shot: () => {},
    hit: () => {},
    trail: () => {},
  });
  gun.select(3);
  for (const x of [-1, 1]) {
    gun.pressed = true;
    for (let i = 0; i < 25; i++) {
      gun.step(new Vector3(x, -1, 0).normalize());
      tick();
    }
  }
  expect(gun.charges.length).toBe(2);
  expect(gun.ammo[3]).toBe(3);
  gun.detonate();
  gun.detonate();
  tick();
  expect(blasts).toBe(2);
  expect(gun.charges).toHaveLength(0);
  expect(sim.loose.size).toBeGreaterThan(0);
  sim.world.free();
});
it("breaks glass before masonry, launches a car and triggers its explosion", () => {
  const { sim, tick, damage } = setup();
  const b = city.buildings[0];
  const pane = b.find((p) => p.kind === "glass")!,
    sill = b.find((p) => p.kind === "brick")!;
  for (const p of [pane, sill]) damage.hit(p, new Vector3(...p.p), 34);
  tick();
  expect(sim.fixed.has(pane)).toBe(false);
  expect(sim.fixed.has(sill)).toBe(true);
  const car = city.props.find((p) => p.kind === "car")!;
  damage.blast(new Vector3(...car.p), 6.8);
  for (let i = 0; i < 10; i++) tick();
  expect(sim.loose.get(car)!.body.translation().y).toBeGreaterThan(
    car.p[1] + 0.2,
  );
  for (let i = 0; i < 20; i++) tick();
  expect(sim.loose.has(car)).toBe(false);
  sim.world.free();
});
it("synchronizes reload cues and resets interrupted clips", () => {
  const { sim } = setup();
  const cues: number[] = [];
  const gun = new Arsenal(sim, {
    cue: (stage) => cues.push(stage),
    shot: () => {},
    hit: () => {},
    trail: () => {},
    blast: () => {},
  });
  const direction = new Vector3(0, 0, -1);
  for (const [id, capacity] of [30, 6, 1, 5].entries()) {
    gun.select(id);
    gun.ammo[id] = 0;
    gun.refill();
    for (let n = 0; n < 10; n++) gun.step(direction);
    expect(gun.reloadProgress).toBeGreaterThan(0);
    gun.select(id + 1);
    expect(gun.reloadProgress).toBe(0);
    expect(gun.ammo[id]).toBe(0);
    gun.select(id);
    gun.refill();
    for (let n = 0; n < 105; n++) gun.step(direction);
    expect(cues.splice(0)).toEqual([0, 1, 2]);
    expect(gun.ammo[id]).toBe(capacity);
    expect(gun.reloadProgress).toBe(0);
  }
  sim.world.free();
});

it("flies, hovers, stops at walls and descends onto a rooftop", () => {
  const { sim, tick } = setup();
  const player = sim.player;
  const run = (frames: number, ...keys: string[]) => {
    player.keys = new Set(keys);
    for (let i = 0; i < frames; i++) tick();
    return player.body.translation();
  };
  run(10);
  player.yaw = -Math.PI / 2;
  player.toggleFlight();
  const wall = run(70, "KeyW", "ShiftLeft");
  expect(wall.x).toBeLessThan(7);
  expect(wall.y).toBeGreaterThan(1.3);
  const high = run(240, "Space", "ShiftLeft");
  expect(high.y).toBeCloseTo(player.ceiling, 1);
  const hover = run(60);
  expect(hover.y).toBeCloseTo(high.y, 1);
  const over = run(24, "KeyW");
  expect(over.x).toBeGreaterThan(9);
  const roof = run(240, "KeyC", "ShiftLeft");
  const tower = city.buildings.find(
    (b) => b.at(-1)!.p[0] === 12 && b.at(-1)!.p[2] === 12,
  )!;
  const top = (tower.at(-1)!.floor + 1) * 3.4;
  expect(roof.y).toBeCloseTo(top + 0.925, 1);
  player.toggleFlight();
  expect(run(20).y).toBeCloseTo(roof.y, 1);
  expect(player.grounded).toBe(true);
  sim.world.free();
});
it("aims only with optics and lowers the sight during reload", () => {
  const { sim } = setup();
  const gun = new Arsenal(sim, {
    shot: () => {},
    hit: () => {},
    trail: () => {},
    blast: () => {},
  });
  gun.aiming = true;
  for (const [id, zoom] of [2, 1.35, 2.6, 1].entries()) {
    gun.select(id);
    gun.updateAim(0.2);
    expect(gun.zoom).toBeCloseTo(zoom);
    gun.ammo[id] = 0;
    gun.refill();
    gun.updateAim(0.2);
    expect(gun.zoom).toBe(1);
  }
  sim.world.free();
});
