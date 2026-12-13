import { sky } from "./render/sky";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { generate, type Piece } from "./gen/city";
import { Blocks } from "./render/blocks";
import { Physics, dt } from "./physics/world";
import { Damage } from "./destruction/damage";
import { Arsenal } from "./weapons/arsenal";
import { View } from "./render/view";
import { Sound, Effects } from "./render/effects";
import { Debris, prune } from "./render/debris";
import { el, input, hud } from "./ui/menu";
const renderer = new T.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
renderer.autoClear = false;
renderer.shadowMap.type = T.PCFShadowMap;
document.body.append(renderer.domElement);
const camera = new T.PerspectiveCamera(
  70,
  innerWidth / innerHeight,
  0.035,
  270,
);
const sound = new Sound();
const direction = new T.Vector3();
let scene: T.Scene,
  sim: Physics,
  view: View,
  fx: Effects,
  damage: Damage,
  gun: Arsenal,
  debris: Debris,
  sun: T.DirectionalLight;
const requested = new URLSearchParams(location.search).get("seed");
let seed =
    requested && /^\d{1,10}$/.test(requested) ? Number(requested) >>> 0 : 7319,
  paused = true,
  dirty = true,
  started = false;
function resize() {
  const q = input("quality").value;
  renderer.shadowMap.enabled = q !== "Low";
  const res = q === "High" ? 2048 : 1024;
  if (sun.shadow.mapSize.width !== res) {
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    sun.shadow.mapSize.set(res, res);
  }
  renderer.setPixelRatio(
    q === "Low" ? 0.75 : q === "High" ? Math.min(devicePixelRatio, 1.6) : 1,
  );
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  dirty = true;
}
function load() {
  if (scene) {
    sim.world.free();
    scene.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
    });
    sun.shadow.dispose();
    fx.cloud.geometry.dispose();
    fx.cloud.material.dispose();
    fx.markGeo.dispose();
    fx.markMat.dispose();
  }
  scene = new T.Scene();
  scene.add(sky());
  sun = new T.DirectionalLight(0xffd299, 2.55);
  sun.castShadow = true;
  sun.shadow.normalBias = 0.046;
  sun.shadow.bias = -0.00025;
  sun.shadow.radius = 2;
  Object.assign(sun.shadow.camera, {
    left: -43,
    right: 43,
    top: 43,
    bottom: -43,
    near: 1,
    far: 180,
  });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target, new T.HemisphereLight(0xfff4ef, 0xe1bbac, 1.64));
  scene.background = new T.Color(0xffddab);
  scene.fog = new T.FogExp2(0xffccb2, 0.012);
  const city = generate(seed);
  sim = new Physics(city);
  const batches = new Map<Piece, Blocks>();
  for (const list of [...city.buildings, city.streets, city.props]) {
    const batch = new Blocks(scene, list);
    for (const p of list) batches.set(p, batch);
  }
  new Blocks(
    scene,
    [...sim.fixed.keys()].filter((p) => p.kind === "base" && p.s[1] < 5),
  );
  view = new View(scene);
  fx = new Effects(scene, sound, () => sim.player.eye());
  debris = new Debris(scene);
  damage = new Damage(
    sim,
    city.buildings,
    (p) => batches.get(p)?.hide(p),
    fx.burst,
  );
  gun = new Arsenal(sim, {
    cue: (stage) => sound.play(5 + stage),
    shot: (i) => sound.play(i),
    blast: (p, r) => damage.blast(p, r),
    hit: (p, a, n) => damage.hit(p, a, n),
    trail: (p) => fx.burst(p, "trail"),
  });
  el("seed").textContent = String(seed);
  resize();
  started = false;
  el("play").innerHTML = "Enter city <b>&#10095;&#10095;</b>";
}
function pause() {
  paused = true;
  gun.aiming = false;
  gun.ads = 0;
  sound.thrust(0);
  gun.pressed = gun.trigger = false;
  sim.player.keys.clear();
  el("menu").hidden = false;
  el("hud").hidden = true;
  dirty = true;
  el("play").innerHTML = "Resume <b>&#10095;&#10095;</b>";
}
function play() {
  stamp = performance.now();
  frames = 0;
  paused = false;
  started = true;
  el("menu").hidden = true;
  el("hud").hidden = false;
  sim.player.sensitivity = +input("sens").value;
  sound.volume = +input("volume").value / 100;
  gun.unlimited = input("infinite").checked;
  if (gun.unlimited) gun.reload = 0;
}
el("menu").inert = true;
await R.init();
el("menu").inert = false;
el("play").onclick = () => {
  sound.start();
  Promise.resolve(renderer.domElement.requestPointerLock()).catch(() => {
    el("play").textContent = "Retry mouse capture";
  });
};
document.onpointerlockchange = () => {
  if (!document.pointerLockElement) pause();
  else if (paused) play();
};
onblur = () => {
  if (!paused) {
    document.exitPointerLock();
    pause();
  }
};
el("new").onclick = () => {
  seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const url = new URL(location.href);
  url.searchParams.set("seed", String(seed));
  history.replaceState(null, "", url);
  load();
};
el("reset").onclick = load;
onresize = resize;
el("quality").onchange = resize;
onkeydown = (e) => {
  if (paused || e.repeat) return;
  sim.player.keys.add(e.code);
  if (/^Digit[1-4]$/.test(e.code)) gun.select(+e.code[5] - 1);
  if (e.code === "KeyJ") sim.player.toggleFlight();
  if (e.code === "KeyR") gun.refill();
  if (e.code === "KeyF") gun.detonate();
  if (e.code === "Escape") {
    document.exitPointerLock();
    pause();
  }
};
onkeyup = (e) => sim.player.keys.delete(e.code);
onmousemove = (e) => {
  if (!paused) sim.player.look(e.movementX / gun.zoom, e.movementY / gun.zoom);
};
onwheel = (e) => {
  if (!paused) gun.select(gun.id + Math.sign(e.deltaY));
};
renderer.domElement.oncontextmenu = (e) => e.preventDefault();
onmousedown = (e) => {
  if (!paused && e.button === 2) gun.aiming = true;
  if (!paused && e.button === 0) gun.pressed = gun.trigger = true;
};
onmouseup = (e) => {
  if (e.button === 2) gun.aiming = false;
  if (e.button === 0 && !paused) gun.trigger = false;
};
let last = performance.now(),
  acc = 0,
  frames = 0,
  fps = 0,
  stamp = 0;
function step() {
  const player = sim.player;
  direction
    .set(0, 0, -1)
    .applyEuler(new T.Euler(player.pitch, player.yaw, 0, "YXZ"));
  gun.step(direction);
  damage.step();
  prune(sim);
  sim.tick();
  fx.step();
}
function frame(now: number) {
  const elapsed = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  if (paused && !dirty) return;
  dirty = false;
  if (!paused) {
    acc += elapsed * (input("slow").checked ? 0.35 : 1);
    while (acc >= dt) {
      step();
      acc -= dt;
    }
    gun.updateAim(elapsed);
    const pilot = sim.player;
    sound.thrust(
      pilot.flying
        ? pilot.keys.has("ShiftLeft")
          ? 1
          : Math.min(0.85, 0.25 + Math.abs(pilot.velocity) * 0.045)
        : 0,
    );
    frames++;
    if (now - stamp >= 600) {
      fps = Math.round((frames * 1000) / (now - stamp));
      stamp = now;
      frames = 0;
    }
    let active = 0;
    for (const l of sim.loose.values()) if (!l.body.isSleeping()) active++;
    hud(gun, fps, active, seed);
  }
  const player = sim.player;
  if (camera.zoom !== gun.zoom) {
    camera.zoom = gun.zoom;
    camera.updateProjectionMatrix();
  }
  camera.position.copy(player.eye());
  const shake = () => fx.shake * (Math.random() - 0.5);
  camera.rotation.set(
    player.pitch + gun.kick * 0.038 * (1 - gun.ads) + shake(),
    player.yaw + shake(),
    shake() * 0.5,
    "YXZ",
  );
  if (!started) {
    camera.position.set(-1, 2.4, 11);
    camera.rotation.set(0.17, -0.48, 0, "YXZ");
  }
  sun.target.position.set(
    Math.round(camera.position.x),
    0,
    Math.round(camera.position.z),
  );
  sun.position.copy(sun.target.position).add(new T.Vector3(-46, 56, 38));
  fx.draw();
  debris.draw(sim);
  view.update(gun, camera.aspect);
  renderer.clear();
  renderer.render(scene, camera);
  if (!paused) view.draw(renderer);
}

load();
renderer.setAnimationLoop(frame);
