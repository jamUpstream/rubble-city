import { equipment } from "./equipment";
import * as T from "three";
import { Arsenal } from "../weapons/arsenal";
const unit = new T.BoxGeometry(),
  tube = new T.CylinderGeometry(1, 1, 1, 12);
const materials = new Map<number, T.Material>();
function part(
  g: T.Group,
  color: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  round = false,
) {
  if (!materials.has(color))
    materials.set(
      color,
      new T.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.18 }),
    );
  const m = new T.Mesh(round ? tube : unit, materials.get(color));
  m.position.set(x, y, z);
  if (round) {
    m.rotation.x = Math.PI / 2;
    m.scale.set(w / 2, d, h / 2);
  } else m.scale.set(w, h, d);
  g.add(m);
  return m;
}
const dark = 0x222933,
  gold = 0xffac26,
  olive = 0x788558;
const axis = new T.Vector3(0, 0, 1);
const smooth = T.MathUtils.smoothstep;
const temp = new T.Vector3();
const local = new T.Vector3();
const rotation = new T.Quaternion();
function pose(rig: ReturnType<typeof equipment>[number], gun: Arsenal) {
  const { root, pack, action, hand, arm, grip, origin, support, right } = rig;
  const { id, kick, reloadProgress: t } = gun;
  const stride = gun.sim.player.stride;
  const lift = smooth(t, 0.015, 0.26) - smooth(t, 0.77, 1);
  const reach = smooth(t, 0.055, 0.245) - smooth(t, 0.69, 0.925);
  const remove = smooth(t, 0.24, 0.42),
    insert = smooth(t, 0.45, 0.67);
  const out = remove - insert;
  const seat = Math.sin(Math.PI * smooth(t, 0.665, 0.755));
  const lock = Math.sin(Math.PI * smooth(t, 0.716, 0.856));
  const swing = out * (1 - smooth(t, 0.4, 0.64));
  const a = id === 3;
  const arc = Math.sin(Math.PI * out);
  const twist = [0.14, -0.19, 0.11, -0.12][id] * arc;
  // Rotate each rig around its support hand as the load shifts.

  root.position.set(
    (a ? 0.304 : 0.285) + Math.sin(stride) * 0.008 + lift * 0.065,
    (a ? -0.213 : id === 2 ? -0.282 : -0.248) -
      Math.cos(stride * 2) * 0.005 +
      lift * (a ? 0.052 : 0.11) -
      seat * 0.021,
    (a ? -0.444 : -0.38) + kick * 0.066 - lift * 0.128 + seat * 0.016,
  );
  root.rotation.set(
    kick * 0.135 +
      lift * [0.14, 0.035, 0.095, 0.015][id] -
      lock * 0.034 +
      twist * 0.33,
    (a ? 0.24 : 0.14) + lift * [0.64, 0.53, 0.46, 0.19][id] + seat * 0.036,
    -lift * [0.58, 0.86, 0.43, 0.24][id] + kick * 0.038 + seat * 0.052 + twist,
    "YXZ",
  );
  if (rig.sight) {
    const ads = smooth(gun.ads, 0, 1);
    root.position.lerp(temp.set(0, -rig.sight.y, -0.15 + kick * 0.022), ads);
    root.quaternion.slerp(rotation.identity(), ads);
    rig.sight.reticle.visible = gun.ads > 0.98;
    rig.sight.lens.material.opacity = 0.32 - 0.21 * ads;
  }
  // The old cell leaves the frame before a fresh one sweeps back in.
  pack.position.copy(origin);
  pack.position.x -= out * [0.255, 0.21, 0.31, 0.205][id] - 0.009 * seat;
  pack.position.y -= out * out * 0.28;
  pack.position.z += out * (0.13 - 0.32 * smooth(t, 0.39, 0.54));
  temp.set(-arc * [0.035, 0.012, 0.093, 0.02][id], -Math.pow(out, 3) * 0.62, 0);
  pack.position.add(
    temp.applyQuaternion(rotation.copy(root.quaternion).invert()),
  );
  pack.rotation.set(swing * 0.49, -out * 0.47, out * 0.63);
  pack.children[1].visible = t === 0 || t > 0.43;
  const cycle = gun.cool;
  const slide =
    id === 1 && !gun.reload
      ? Math.sin(Math.PI * smooth(0.64 - cycle, 0.09, 0.44))
      : 0;
  action.position.set(
    0,
    0,
    id === 2
      ? -0.627
      : id === 3
        ? -0.02 * (lock + kick)
        : id === 1
          ? 0.127 * (slide + lock)
          : 0.083 * (kick + lock),
  );
  action.rotation.z =
    id === 2 ? (Math.PI / 2) * smooth(t, 0.62, 0.83) + kick * 0.18 : 0;
  // Compute the grip in camera space, then stretch the sleeve to the wrist.
  local
    .set(-0.126, -0.037, 0)
    .applyQuaternion(pack.quaternion)
    .add(pack.position);
  hand.position.copy(grip);
  hand.position.z += (slide + (id === 1 ? lock : 0)) * 0.127;
  hand.position.lerp(local, reach);
  hand.position.y -= Math.sin(Math.PI * reach) * 0.084;
  hand.position.x -= Math.sin(Math.PI * reach) * 0.065;
  hand.position.applyQuaternion(root.quaternion).add(root.position);
  rotation.setFromAxisAngle(axis, -0.32 + reach * 0.39);
  hand.quaternion
    .copy(root.quaternion)
    .multiply(rotation)
    .multiply(pack.quaternion);
  arm.position
    .set(-0.023, -0.083, 0.028)
    .applyQuaternion(hand.quaternion)
    .add(hand.position);
  temp.set(-0.38, -0.54, -0.12).sub(arm.position);
  arm.scale.z = temp.length();
  arm.quaternion.setFromUnitVectors(axis, temp.normalize());
  right.position
    .set(0.024, -0.079, 0.02)
    .applyQuaternion(support.quaternion)
    .add(support.position)
    .applyQuaternion(root.quaternion)
    .add(root.position);
  temp.set(0.54, -0.49, -0.09).sub(right.position);
  right.scale.z = temp.length();
  right.quaternion.setFromUnitVectors(axis, temp.normalize());
}
export class View {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(62, 1, 0.015, 4);
  models = equipment();
  flash = new T.Mesh(
    new T.IcosahedronGeometry(0.13),
    new T.MeshBasicMaterial({ color: 0xffdd75 }),
  );
  light = new T.PointLight(0xffae45, 0, 2);
  projectiles: T.Group[] = [];
  constructor(public world: T.Scene) {
    const sun = new T.DirectionalLight(0xffd9a7, 2.8);
    sun.position.set(-2, 3, 1);
    const back = new T.DirectionalLight(0xbcdcff, 2);
    back.position.set(1, 2, -3);
    this.scene.add(back);
    this.scene.add(
      ...this.models.flatMap((r) => [r.root, r.hand, r.arm, r.right]),
      sun,
      new T.HemisphereLight(0xfff4ed, 0xbb9c8a, 1.6),
      this.light,
      this.flash,
    );
  }
  update(gun: Arsenal, aspect: number) {
    this.camera.aspect = aspect;
    this.camera.zoom = 1 + gun.ads * [0.55, 0.24, 0.68, 0][gun.id];
    this.camera.updateProjectionMatrix();
    this.models.forEach((r, i) => {
      r.root.visible =
        r.right.visible =
        r.arm.visible =
        r.hand.visible =
          i === gun.id;
    });
    const rig = this.models[gun.id];
    pose(rig, gun);
    this.flash.visible = gun.flash > 0;
    this.flash.position
      .copy(rig.muzzle)
      .applyQuaternion(rig.root.quaternion)
      .add(rig.root.position);
    this.flash.scale.setScalar(gun.flash * 14);
    this.light.position.copy(this.flash.position);
    this.light.position.y += 0.1;
    this.light.intensity = gun.flash * 26;
    const all = [...gun.launches, ...gun.charges];
    while (this.projectiles.length < all.length) {
      const g = new T.Group();
      part(g, olive, 0, 0, 0, 0.16, 0.16, 0.54, true);
      part(g, gold, 0, 0, -0.245, 0.17, 0.17, 0.081, true);
      part(g, dark, 0, 0, 0, 0.34, 0.27, 0.32);
      part(g, 0xff4824, 0, 0, 0, 0.35, 0.09, 0.34);
      this.world.add(g);
      this.projectiles.push(g);
    }
    this.projectiles.forEach((g, i) => {
      const a = all[i];
      g.visible = !!a;
      if (!a) return;
      g.position.copy(a.at);
      g.children.forEach((m, j) => (m.visible = j < 2 === "dir" in a));
      if ("dir" in a) g.lookAt(a.at.clone().add(a.dir));
    });
  }
  draw(renderer: T.WebGLRenderer) {
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  }
}
