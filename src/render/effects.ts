import * as T from "three";
import { dt } from "../physics/world";
const rand = () => Math.random() - 0.5;
export class Sound {
  ctx?: AudioContext;
  volume = 0.45;
  start() {
    this.ctx ??= new AudioContext();
    void this.ctx.resume();
  }
  private lastPower = -1;
  private engine?: GainNode;
  private filter?: BiquadFilterNode;
  thrust(power: number) {
    const c = this.ctx;
    if (!c || (!power && !this.engine)) return;
    if (power === this.lastPower) return;
    this.lastPower = power;
    if (!this.engine) {
      const src = c.createBufferSource();
      const buffer = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++)
        data[i] =
          rand() * 2 + 0.12 * Math.sin((2 * Math.PI * 74 * i) / c.sampleRate);
      src.buffer = buffer;
      src.loop = true;
      this.filter = c.createBiquadFilter();
      this.engine = c.createGain();
      this.engine.gain.value = 0;
      src.connect(this.filter).connect(this.engine).connect(c.destination);
      src.start();
    }
    this.filter!.frequency.setTargetAtTime(
      400 + power * 1000,
      c.currentTime,
      0.075,
    );
    this.engine.gain.setTargetAtTime(
      this.volume * power * 0.39,
      c.currentTime,
      0.07,
    );
  }
  play(id: number, distance = 0) {
    const c = this.ctx;
    if (!c || !this.volume) return;
    const len = [0.25, 0.48, 0.64, 0.11, 1.36, 0.095, 0.143, 0.073][id];
    const buffer = c.createBuffer(
      1,
      Math.ceil(c.sampleRate * len),
      c.sampleRate,
    );
    const data = buffer.getChannelData(0);
    let prev = 0,
      phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / c.sampleRate;
      prev += (rand() * 2 - prev) * (id === 4 ? 0.09 : 0.55);
      phase +=
        (6.28 *
          ([67, 54, 46, 490, 34, 610, 182, 840][id] +
            180 * Math.exp(-t * 35))) /
        c.sampleRate;
      data[i] =
        (prev * 1.45 + Math.sin(phase) * 0.62) * Math.exp((-5 * t) / len);
    }
    const src = c.createBufferSource(),
      g = c.createGain();
    src.buffer = buffer;
    g.gain.value =
      (this.volume * (id === 4 ? 1.4 : id === 3 || id >= 5 ? 0.19 : 0.72)) /
      (1 + distance * 0.04);
    src.connect(g).connect(c.destination);
    src.start();
  }
}
type Particle = {
  p: T.Vector3;
  v: T.Vector3;
  t: number;
  duration: number;
  size: number;
  color: T.Color;
  hot: boolean;
};
export class Effects {
  particles: Particle[] = [];
  shake = 0;
  cloud = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshLambertMaterial(),
    700,
  );
  light = new T.PointLight(0xff872b, 0, 22);
  marks: T.Mesh[] = [];
  markGeo = new T.CircleGeometry(1, 11);
  markMat = new T.MeshBasicMaterial({
    color: 0x271914,
    transparent: true,
    opacity: 0.69,
    depthWrite: false,
  });
  constructor(
    public scene: T.Scene,
    public sound: Sound,
    public eye: () => T.Vector3,
  ) {
    this.cloud.frustumCulled = false;
    scene.add(this.cloud, this.light);
  }
  burst = (p: T.Vector3, k: string) => {
    const blast = k === "blast",
      trail = k === "trail",
      chip = k === "chip",
      glass = k === "glass";
    if (blast) {
      const d = p.distanceTo(this.eye());
      this.shake = Math.max(this.shake, 0.25 / (1 + d * 0.08));
      this.sound.play(4, d);
      this.light.position.copy(p);
      this.light.intensity = 440;
      if (p.y < 4) {
        const mark = new T.Mesh(this.markGeo, this.markMat);
        mark.rotation.x = -Math.PI / 2;
        mark.position.set(p.x, -1.135, p.z);
        mark.scale.setScalar(2.4);
        this.scene.add(mark);
        this.marks.push(mark);
        if (this.marks.length > 48) this.scene.remove(this.marks.shift()!);
      }
    }
    for (let i = 0; i < (blast ? 114 : trail ? 2 : chip ? 6 : 10); i++) {
      const hot = (blast && i < 60) || (chip && i < 3),
        spark = hot && i < (blast ? 34 : 3);
      const velocity = new T.Vector3(
        rand(),
        rand() + 0.35,
        rand(),
      ).multiplyScalar(spark ? 24 : blast ? 10 : trail ? 1 : 4);
      const duration =
        (0.65 + Math.random() * 0.6) *
        (trail ? 0.54 : hot ? 0.47 : blast ? 2.22 : chip ? 0.21 : 0.84);
      this.particles.push({
        p: p.clone(),
        v: velocity,
        t: 0,
        duration,
        size: spark
          ? 0.045
          : trail
            ? 0.13
            : chip
              ? 0.046
              : glass
                ? 0.092
                : blast
                  ? 0.65 + Math.random() * 0.75
                  : 0.42,
        color: new T.Color(
          glass
            ? 0xaadfed
            : hot
              ? i % 2
                ? 0xff5310
                : 0xffda66
              : blast && i % 2
                ? 0x52484b
                : 0xcab39b,
        ),
        hot,
      });
    }
    if (this.particles.length > 700)
      this.particles.splice(0, this.particles.length - 700);
  };
  step() {
    this.shake *= 0.89;
    this.light.intensity *= 0.78;
    this.particles = this.particles.filter((a) => {
      a.t += dt;
      a.p.addScaledVector(a.v, dt);
      a.v.multiplyScalar(0.97);
      a.v.y += a.hot ? -0.16 : 0.03;
      return a.t < a.duration;
    });
  }
  draw() {
    const m = new T.Matrix4();
    this.cloud.count = this.particles.length;
    this.particles.forEach(({ t, duration, size, color, hot, p }, i) => {
      const f = t / duration,
        s = size * (1 - f) * (1 + f * 3);
      this.cloud.setMatrixAt(i, m.makeScale(s, s, s).setPosition(p));
      this.cloud.setColorAt(i, hot ? color.clone().multiplyScalar(2.8) : color);
    });
    this.cloud.instanceMatrix.needsUpdate = true;
    if (this.cloud.instanceColor) this.cloud.instanceColor.needsUpdate = true;
  }
}
