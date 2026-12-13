import * as T from "three";
import type { Piece, XYZ } from "../gen/city";
const cube = new T.BoxGeometry(),
  mat = new T.MeshStandardMaterial({ roughness: 0.85 });
export class Blocks {
  mesh: T.InstancedMesh;
  slots = new Map<Piece, number[]>();
  constructor(scene: T.Scene, list: Piece[]) {
    const shapes: { p: XYZ; s: XYZ; color: number }[] = [];
    for (const part of list) {
      const ids: number[] = [];
      this.slots.set(part, ids);
      const {
        p: [x, y, z],
        s: [w, h, d],
        kind: k,
        color: c,
        style: t,
      } = part;
      function add(
        a: number,
        b: number,
        e: number,
        u: number,
        v: number,
        l: number,
        color: number,
      ) {
        ids.push(shapes.length);
        shapes.push({ p: [x + a, y + b, z + e], s: [u, v, l], color });
      }
      if (k === "car") {
        add(0, -0.13, 0, w, 0.61, d, c);
        add(0, -0.28, 0, w + 0.05, 0.11, d + 0.1, 0x232a30);
        add(0, -0.09, 0, 0.68, 0.19, d + 0.06, 0x323d42);
        add(0, 0.39, 0.1, 1.7, 0.53, 0.12, c);
        add(0, 0.4, 0.18, 1.61, 0.48, 2.35, 0x223543);
        add(0, 0.67, 0.18, 1.65, 0.1, 2.4, c);
        for (const i of [-1, 1])
          for (const j of [-1, 1]) {
            add(i * 0.84, -0.43, j * 1.26, 0.24, 0.58, 0.63, 0x1a2029);
            add(
              i * 0.6,
              -0.08,
              j * 2,
              0.46,
              0.17,
              0.04,
              j === 1 ? 0xffefab : 0xe54a28,
            );
          }
      } else if (k === "tree") {
        add(0, -0.8, 0, 0.38, 2.8, 0.38, 0x694630);
        add(0, 0.86, 0, 2.15, 2.12, 2.1, c);
        add(0.25, 1.94, 0, 1.4, 0.84, 1.5, c);
        add(-0.6, 0.57, 0.6, 1.46, 1.43, 1.64, c);
      } else {
        add(0, 0, 0, w, h, d, c);
        if (k === "roof") {
          add(0, h / 2, 0, w + 0.16, 0.17, d + 0.16, 0x494f56);
          for (let i = -1; i <= 1; i++)
            add(i * 0.74, h / 2 + 0.18, 0, 0.52, 0.24, 2, 0x555f67);
        }

        if (k === "lamp") {
          add(0, -2.27, 0, 0.43, 0.46, 0.43, 0x52585c);
          add(-0.72, 2.45, 0, 1.65, 0.17, 0.27, c);
          add(-1.4, 2.31, 0, 0.7, 0.14, 0.36, 0xffefb3);
        }
        if (k === "barrier")
          for (let a = -1; a <= 1; a += 0.5)
            add(a, 0.1, 0, 0.23, 0.54, 0.6, 0xffedcd);
        if (k === "glass")
          for (let i = 1; i <= t + 1; i++) {
            const r = i / (t + 2) - 0.5;
            add(
              w > d ? r * w : 0,
              0,
              d > w ? r * d : 0,
              w > d ? 0.09 : 0.24,
              h,
              d > w ? 0.09 : 0.24,
              0x202e3c,
            );
          }
        if (k === "walk") {
          add(0, 0.67, 0, 1.95, 0.014, 1.95, 0xd6cbbd);
        }
        if (k === "road") {
          if (t === 2 || t === 3)
            for (const n of [-0.5, 0.5])
              add(
                t === 3 ? n : 0,
                0.584,
                t === 2 ? n : 0,
                t === 2 ? 1.56 : 0.52,
                0.018,
                t === 2 ? 0.52 : 1.56,
                0xf3e7d5,
              );
          if (t === 4 || t === 5) {
            const a = t === 4 ? x : z,
              b = t === 4 ? z : x;
            if (Math.floor(b / 2) % 2 === 0)
              add(
                t === 4 ? -0.89 * Math.sign(a - 24 * Math.round(a / 24)) : 0,
                0.585,
                t === 5 ? -0.89 * Math.sign(a - 24 * Math.round(a / 24)) : 0,
                t === 4 ? 0.1 : 1.92,
                0.02,
                t === 4 ? 1.92 : 0.1,
                0xf8b94a,
              );
          }
        }
      }
    }
    const m = (this.mesh = new T.InstancedMesh(cube, mat, shapes.length));
    shapes.forEach(({ p, s, color }, i) => {
      m.setMatrixAt(i, new T.Matrix4().makeScale(...s).setPosition(...p));
      m.setColorAt(i, new T.Color(color));
    });
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
  hide(piece: Piece) {
    for (const i of this.slots.get(piece)!)
      this.mesh.setMatrixAt(i, new T.Matrix4().makeScale(0, 0, 0));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
