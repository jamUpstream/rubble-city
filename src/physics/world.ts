import R from "@dimforge/rapier3d-compat";
import { Vector3 } from "three";
import { box, type Piece, type XYZ, type generate } from "../gen/city";
import { Player } from "../player/controller";
export const dt = 1 / 60;
export const volume = (p: Piece) => p.s[0] * p.s[1] * p.s[2];
export interface Loose {
  piece: Piece;
  body: R.RigidBody;
  age: number;
}
export class Physics {
  world = new R.World({ x: 0, y: -20, z: 0 });
  player = new Player(this.world);
  fixed = new Map<Piece, R.Collider>();
  parts = new Map<number, Piece>();
  quiet = 0;
  loose = new Map<Piece, Loose>();
  constructor(city: ReturnType<typeof generate>) {
    this.world.numSolverIterations = 8;
    this.world.timestep = dt;
    this.world.maxCcdSubsteps = 3;
    const base = (p: XYZ, s: XYZ) =>
      this.add(box("base", p, s, s[0] === 12 ? 0x948578 : 0x684534));
    base([12, -2.15, 0], [180, 2, 156]);
    for (const i of [-1, 1]) {
      base([12 + i * 88.5, 32, 0], [1, 72, 154]);
      base([12, 32, i * 76.5], [178, 72, 1]);
    }
    for (const list of city.buildings) {
      const [x, , z] = list.at(-1)!.p;
      base([x, -0.575, z], [12, 1.15, 12]);
      for (const piece of list) this.add(piece);
    }
    for (const p of [...city.streets, ...city.props]) this.add(p);
    this.world.step();
  }
  add(p: Piece) {
    const c = this.world.createCollider(
      R.ColliderDesc.cuboid(p.s[0] / 2, p.s[1] / 2, p.s[2] / 2).setTranslation(
        ...p.p,
      ),
    );
    this.fixed.set(p, c);
    this.parts.set(c.handle, p);
  }
  remove(p: Piece) {
    const c = this.fixed.get(p);
    if (c) {
      this.parts.delete(c.handle);
      this.fixed.delete(p);
      this.world.removeCollider(c, true);
    }
    const loose = this.loose.get(p);
    if (loose) {
      this.parts.delete(loose.body.collider(0).handle);
      this.world.removeRigidBody(loose.body);
      this.loose.delete(p);
    }
  }
  release(piece: Piece, v: Vector3) {
    this.remove(piece);
    const body = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(...piece.p)
        .setCcdEnabled(true)
        .setLinearDamping(0.42)
        .setAngularDamping(1.7),
    );
    const [x, y, z] = piece.s;
    const c = this.world.createCollider(
      R.ColliderDesc.cuboid(x * 0.475, y * 0.475, z * 0.475)
        .setMass(Math.max(6, Math.min(42, volume(piece) * 12)))
        .setFriction(0.85),
      body,
    );
    this.parts.set(c.handle, piece);
    body.setLinvel(v, true);
    body.setAngvel({ x: v.z * 0.3, y: v.x * 0.16, z: -v.x * 0.3 }, true);
    this.loose.set(piece, { body, piece, age: 0 });
  }
  ray(p: Vector3, d: Vector3, max: number) {
    const hit = this.world.castRay(
      new R.Ray(p, d),
      max,
      true,
      undefined,
      undefined,
      this.player.collider,
    );
    if (hit)
      return {
        piece: this.parts.get(hit.collider.handle),
        at: p.clone().addScaledVector(d, hit.timeOfImpact),
      };
  }
  tick() {
    this.player.step(dt);
    this.world.step();
    let moving = false;
    for (const l of this.loose.values()) {
      l.age += dt;
      if (!moving && !l.body.isSleeping()) {
        const v = l.body.linvel(),
          a = l.body.angvel();
        moving =
          v.x * v.x + v.y * v.y + v.z * v.z > 0.032 ||
          a.x * a.x + a.y * a.y + a.z * a.z > 0.04;
      }
    }
    this.quiet = moving ? 0 : this.quiet + 1;
    if (this.quiet >= 36)
      for (const l of this.loose.values())
        if (!l.body.isSleeping()) l.body.sleep();
  }
}
