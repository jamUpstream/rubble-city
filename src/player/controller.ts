import R from "@dimforge/rapier3d-compat";
import { Vector3 } from "three";
export class Player {
  keys = new Set<string>();
  yaw = -0.32;
  pitch = 0.07;
  sensitivity = 1;
  velocity = 0;
  flying = false;
  readonly ceiling = 60;
  private air = new Vector3();
  toggleFlight() {
    this.flying = !this.flying;
    this.air.set(0, 0, 0);
    this.velocity = this.flying && this.grounded ? 10 : 0;
    if (this.flying) {
      this.controller.disableSnapToGround();
      this.controller.disableAutostep();
    } else {
      this.controller.enableAutostep(0.42, 0.24, true);
      this.controller.enableSnapToGround(0.22);
    }
  }
  grounded = false;
  crouched = false;
  stride = 0;
  body: R.RigidBody;
  collider: R.Collider;
  controller: R.KinematicCharacterController;
  constructor(public world: R.World) {
    this.body = world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.94, 9),
    );
    this.collider = world.createCollider(
      R.ColliderDesc.capsule(0.56, 0.34),
      this.body,
    );
    const controller = (this.controller =
      world.createCharacterController(0.025));
    controller.enableAutostep(0.42, 0.24, true);
    controller.enableSnapToGround(0.22);
    controller.setApplyImpulsesToDynamicBodies(true);
    controller.setCharacterMass(75);
  }
  look(x: number, y: number) {
    this.yaw -= x * 0.002 * this.sensitivity;
    this.pitch = Math.min(
      1.51,
      Math.max(-1.51, this.pitch - y * 0.002 * this.sensitivity),
    );
  }
  eye() {
    const p = this.body.translation();
    return new Vector3(p.x, p.y + (this.crouched ? 0.38 : 0.71), p.z);
  }
  step(dt: number) {
    const key = (k: string) => Number(this.keys.has(k));
    const down = !!(key("KeyC") || key("ControlLeft"));
    const low = !this.flying && down;
    const p = new Vector3().copy(this.body.translation());
    if (low !== this.crouched) {
      const target = p.clone();
      target.y += low ? -0.32 : 0.32;
      const shape = new R.Capsule(low ? 0.24 : 0.56, 0.34);
      if (
        low ||
        !this.world.intersectionWithShape(
          target,
          this.body.rotation(),
          shape,
          undefined,
          undefined,
          this.collider,
        )
      ) {
        this.crouched = low;
        this.collider.setShape(shape);
        this.body.setTranslation(target, true);
        p.copy(target);
      }
    }
    const v = new Vector3(
      key("KeyD") - key("KeyA"),
      0,
      key("KeyS") - key("KeyW"),
    )
      .normalize()
      .applyAxisAngle(new Vector3(0, 1, 0), this.yaw)
      .multiplyScalar(dt * (this.crouched ? 2.6 : key("ShiftLeft") ? 9 : 5));
    if (this.flying) {
      const boost = key("ShiftLeft");
      v.normalize().multiplyScalar(boost ? 26 : 13);
      this.air.lerp(v, 1 - Math.exp(-12 * dt));
      v.copy(this.air).multiplyScalar(dt);
      const target = (key("Space") - Number(down)) * (boost ? 20 : 11);
      this.velocity += (target - this.velocity) * (1 - Math.exp(-10 * dt));
      v.y = Math.min(this.ceiling - p.y, this.velocity * dt);
    } else {
      if (this.grounded && key("Space")) {
        this.velocity = 8.6;
        this.keys.delete("Space");
      }
      this.velocity = Math.max(-30, this.velocity - 20 * dt);
      v.y = this.velocity * dt;
    }
    this.controller.computeColliderMovement(this.collider, v);
    const delta = this.controller.computedMovement();
    this.grounded = this.controller.computedGrounded() && this.velocity <= 0;
    if (this.grounded || (delta.y < v.y - 0.001 && v.y > 0)) this.velocity = 0;
    if (this.grounded && !this.flying)
      this.stride += Math.hypot(delta.x, delta.z) * 1.65;
    this.body.setNextKinematicTranslation(p.add(delta));
  }
}
