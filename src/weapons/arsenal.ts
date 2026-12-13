import { Vector3, Quaternion } from "three";
import type { Piece } from "../gen/city";
import { Physics, dt } from "../physics/world";
export const names = ["Rifle", "Shotgun", "RPG", "Demo charge"];
const capacity = [30, 6, 1, 5],
  intervals = [0.09, 0.64, 0.58, 0.32],
  reloadTime = [1.35, 1.65, 1.25, 1.1];
interface Events {
  cue?: (stage: number) => void;
  shot: (id: number) => void;
  hit: (p: Piece, at: Vector3, damage: number) => void;
  blast: (at: Vector3, r: number) => void;
  trail: (at: Vector3) => void;
}
export class Arsenal {
  id = 2;
  ammo = [...capacity];
  unlimited = false;
  trigger = false;
  aiming = false;
  ads = 0;
  get zoom() {
    return 1 + this.ads * ([2, 1.35, 2.6, 1][this.id] - 1);
  }
  updateAim(elapsed: number) {
    const direction = this.aiming && this.id !== 3 && !this.reload ? 1 : -1;
    this.ads = Math.max(
      0,
      Math.min(1, this.ads + (direction * elapsed) / 0.18),
    );
  }
  pressed = false;
  cool = 0;
  reload = 0;
  kick = 0;
  flash = 0;
  shots = 0;
  launches: { at: Vector3; dir: Vector3; life: number }[] = [];
  charges: { at: Vector3; piece: Piece; local: Vector3 }[] = [];
  constructor(
    public sim: Physics,
    public events: Events,
  ) {}
  select(i: number) {
    this.ads = 0;
    this.id = (i + 4) % 4;
    this.trigger = this.pressed = false;
    this.reload = 0;
    this.kick = 0.45;
    this.flash = 0;
  }
  refill() {
    if (
      !this.unlimited &&
      !this.reload &&
      this.ammo[this.id] < capacity[this.id]
    )
      this.reload = reloadTime[this.id];
  }
  detonate() {
    for (const c of this.charges.splice(0))
      this.events.blast(c.at.clone(), 8.5);
  }
  get reloadProgress() {
    return this.reload ? 1 - this.reload / reloadTime[this.id] : 0;
  }
  step(dir: Vector3) {
    const { id, sim, events } = this;
    this.kick *= 0.81;
    this.flash = Math.max(0, this.flash - dt);
    this.cool = Math.max(0, this.cool - dt);
    if (this.reload > 0) {
      const before = this.reloadProgress;
      this.reload = Math.max(0, this.reload - dt);
      const after = this.reload ? this.reloadProgress : 1;
      for (const [stage, time] of [0.24, 0.67, 0.83].entries())
        if (before < time && after >= time) this.events.cue?.(stage);
      if (!this.reload) this.ammo[id] = capacity[id];
    }
    for (const c of this.charges) {
      const body = sim.loose.get(c.piece)?.body;
      if (body)
        c.at
          .copy(c.local)
          .applyQuaternion(body.rotation())
          .add(body.translation());
      else if (!sim.fixed.has(c.piece)) {
        const down = new Vector3(0, -1, 0);
        const hit = sim.ray(c.at, down, 0.18);
        if (hit) c.at.copy(hit.at);
        else if (c.at.y > -1.1) c.at.y -= 0.18;
      }
    }
    for (const r of [...this.launches]) {
      const step = 46 * dt,
        hit = sim.ray(r.at, r.dir, step);
      r.life -= dt;
      if (hit || r.life <= 0) {
        this.launches.splice(this.launches.indexOf(r), 1);
        events.blast(hit?.at ?? r.at, 6.8);
      } else {
        events.trail(r.at.clone());
        r.at.addScaledVector(r.dir, step);
      }
    }
    const fire = this.pressed || this.trigger;
    this.pressed = false;
    if (!fire || this.cool || this.reload) return;
    if (!this.unlimited && !this.ammo[id]) {
      this.refill();
      return;
    }
    const origin = sim.player.eye();
    if (id === 3) {
      const hit = sim.ray(origin, dir, 6);
      if (!hit?.piece || this.charges.length >= 16) return;
      const body = sim.loose.get(hit.piece)?.body;
      const local = hit.at
        .clone()
        .sub(body?.translation() ?? new Vector3(...hit.piece.p));
      if (body)
        local.applyQuaternion(new Quaternion().copy(body.rotation()).invert());
      this.charges.push({ piece: hit.piece, at: hit.at, local });
      this.trigger = false;
    } else if (id === 2)
      this.launches.push({ at: origin, dir: dir.clone(), life: 4 });
    else
      for (let i = 0; i < (id ? 13 : 1); i++) {
        const spread = () => (id ? (Math.random() - 0.5) * 0.16 : 0);
        const hit = sim.ray(
          origin,
          dir
            .clone()
            .add(new Vector3(spread(), spread(), spread()))
            .normalize(),
          id ? 22 : 180,
        );
        if (hit?.piece) events.hit(hit.piece, hit.at, id ? 42 : 34);
      }
    this.shots++;
    this.cool = intervals[id];
    this.kick = [0.34, 0.89, 1, 0.25][id];
    this.flash = id === 3 ? 0 : 0.07;
    events.shot(id);
    if (!this.unlimited) {
      this.ammo[id]--;
      if (this.ammo[id] === 0) this.refill();
    }
  }
}
