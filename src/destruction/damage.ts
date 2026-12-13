import { Ball } from "@dimforge/rapier3d-compat";
import { Vector3 } from "three";
import { box, rng, type Piece, type Kind } from "../gen/city";
import { Physics, volume } from "../physics/world";
import { connections, unsupported } from "./support";
const strength: Record<Kind, number> = {
  glass: 15,
  brick: 105,
  pillar: 245,
  slab: 265,
  roof: 130,
  road: 260,
  walk: 200,
  car: 145,
  tree: 85,
  barrier: 80,
  lamp: 75,
  base: Infinity,
};

export class Damage {
  private random = rng(771);
  private rand = () => this.random() - 0.5;
  hp = new Map<Piece, number>();
  gone = new Set<Piece>();
  graphs = new Map<number, ReturnType<typeof connections>>();
  dirty = new Set<number>();
  queue: { p: Piece; v: Vector3; shatter: boolean }[] = [];
  cars = new Map<Piece, number>();
  constructor(
    public sim: Physics,
    public buildings: Piece[][],
    public hide: (p: Piece) => void,
    public fx: (at: Vector3, kind: string) => void,
  ) {}
  hit(p: Piece, at: Vector3, amount: number, blast = false) {
    if (!blast) this.fx(at, "chip");
    if (p.kind === "base" || (this.gone.has(p) && p.kind !== "car")) return;
    const hp = (this.hp.get(p) ?? strength[p.kind]) - amount;
    this.hp.set(p, hp);
    if (p.kind === "car" && hp <= 0 && !this.cars.has(p)) this.cars.set(p, 24);
    if (hp > 0 || !this.sim.fixed.has(p)) return;
    if (p.kind === "road" || p.kind === "walk") {
      if (blast) this.crater(p, at);
      return;
    }
    const v = new Vector3(...p.p)
      .sub(at)
      .normalize()
      .multiplyScalar(blast ? 9 : 1.4);
    v.y = Math.max(v.y, blast ? 5 : 1);
    this.detach(p, v, p.building >= 0);
  }
  detach(p: Piece, v: Vector3, shatter = false) {
    if (this.gone.has(p)) return;
    this.gone.add(p);
    if (p.building >= 0) this.dirty.add(p.building);
    this.queue.push({ p, v, shatter });
  }
  blast(at: Vector3, r: number) {
    this.fx(at, "blast");
    for (const { body, piece } of this.sim.loose.values()) {
      const d = new Vector3().copy(body.translation()).sub(at),
        power = 1 - d.length() / (r * 1.5);
      if (power <= 0) continue;
      body.applyImpulse(
        d
          .normalize()
          .add(new Vector3(0, 0.75, 0))
          .multiplyScalar(power * 16 * body.mass()),
        true,
      );
      if (piece.kind === "car") this.hit(piece, at, power * 270, true);
    }
    const hits: Piece[] = [];
    this.sim.world.intersectionsWithShape(
      at,
      { x: 0, y: 0, z: 0, w: 1 },
      new Ball(r),
      (c) => {
        const p = this.sim.parts.get(c.handle);
        if (p && this.sim.fixed.has(p) && !this.gone.has(p)) hits.push(p);
        return true;
      },
    );
    for (const p of hits) {
      const delta = p.p.map((a, i) =>
        Math.max(0, Math.abs(a - at.getComponent(i)) - p.s[i] / 2),
      );
      const power = 1 - Math.hypot(...delta) / r;
      if (
        p.building < 0 &&
        !["base", "road", "walk"].includes(p.kind) &&
        power > 0.09
      ) {
        this.detach(
          p,
          new Vector3(...p.p)
            .sub(at)
            .normalize()
            .add(new Vector3(0, 1.1, 0))
            .multiplyScalar(14 * power),
        );
      }
      this.hit(p, at, power * 425, true);
    }
  }
  crater(p: Piece, at: Vector3) {
    this.gone.add(p);
    this.sim.remove(p);
    this.hide(p);
    for (const a of [-0.48, 0.48])
      for (const b of [-0.48, 0.48]) {
        const frag = box(
          "brick",
          [p.p[0] + a, p.kind === "walk" ? 0 : -0.2, p.p[2] + b],
          [0.45 + this.random() * 0.45, 0.31, 0.44 + this.random() * 0.42],
          p.color,
        );
        this.sim.release(
          frag,
          new Vector3(...frag.p)
            .sub(at)
            .setY(3)
            .normalize()
            .multiplyScalar(5 + this.random() * 9),
        );
      }
  }
  step() {
    for (const [p, t] of this.cars) {
      if (t > 0) this.cars.set(p, t - 1);
      else {
        const at = new Vector3().copy(
          this.sim.loose.get(p)?.body.translation() ?? new Vector3(...p.p),
        );
        this.cars.delete(p);
        this.queue = this.queue.filter((entry) => entry.p !== p);
        this.sim.remove(p);
        this.hide(p);
        this.blast(at, 5.7);
      }
    }
    for (const id of this.dirty) {
      let graph = this.graphs.get(id);
      if (!graph) {
        graph = connections(this.buildings[id]);
        this.graphs.set(id, graph);
      }
      for (const p of unsupported(graph, this.gone))
        this.detach(p, new Vector3(this.rand() * 3, -1, this.rand() * 3));
    }
    this.dirty.clear();
    for (const { p, v, shatter } of this.queue.splice(0, 12)) {
      this.sim.remove(p);
      this.hide(p);
      if (shatter || p.kind === "glass") {
        this.fx(new Vector3(...p.p), p.kind === "glass" ? "glass" : "dust");
        if (p.kind !== "glass") {
          for (const n of [-1, 1]) {
            const size = Math.min(1, Math.cbrt(volume(p)) * 0.48);
            const axis = p.s.indexOf(Math.max(...p.s));
            const frag = box(
              "brick",
              [...p.p],
              [size, size * 0.7, size * 0.8],
              p.color,
            );
            frag.p[axis] += n * p.s[axis] * 0.23;
            this.sim.release(
              frag,
              v
                .clone()
                .add(
                  new Vector3(this.rand() * 3, this.rand(), this.rand() * 3),
                ),
            );
          }
        }
      } else this.sim.release(p, v);
    }
  }
}
