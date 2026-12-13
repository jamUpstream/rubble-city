import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Static details share a single vertex-coloured mesh per articulated part.
const finish = new T.MeshStandardMaterial({
  vertexColors: true,
  metalness: 0.26,
  roughness: 0.52,
});
const glow = new T.MeshBasicMaterial({ vertexColors: true });
const black = 0x141b24,
  rubber = 0x29323d,
  gunmetal = 0x445161,
  rim = 0x83939b,
  ivory = 0xe8dfc7,
  yellow = 0xffb726,
  cyan = 0x53f9fb;
const paints = [0x297879, 0xbc4029, 0x707943, 0xe09019];
class Detail {
  solid: T.BufferGeometry[] = [];
  lit: T.BufferGeometry[] = [];
  add(
    geo: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    g.translate(x, y, z);
    const color = new T.Color(c),
      n = g.getAttribute("position").count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) color.toArray(colors, i * 3);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    (c === cyan || c === 0xff5122 ? this.lit : this.solid).push(g);
  }
  box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    this.add(
      new RoundedBoxGeometry(
        w,
        h,
        d,
        1,
        Math.min(0.014, w * 0.18, h * 0.18, d * 0.18),
      ),
      c,
      x,
      y,
      z,
      rx,
      ry,
      rz,
    );
  }
  cylinder(
    c: number,
    z: number,
    r: number,
    length: number,
    x = 0,
    y = 0,
    ratio = 1,
  ) {
    this.add(
      new T.CylinderGeometry(r * ratio, r, length, 16),
      c,
      x,
      y,
      z,
      Math.PI / 2,
    );
  }
  group() {
    const root = new T.Group();
    for (const [i, list] of [this.solid, this.lit].entries())
      if (list.length)
        root.add(new T.Mesh(mergeGeometries(list), i ? glow : finish));
    return root;
  }
}
function glove() {
  const hand = new Detail(),
    b = hand.box.bind(hand);
  b(rubber, 0, -0.015, 0.006, 0.102, 0.12, 0.142);
  b(black, -0.036, -0.018, 0.012, 0.052, 0.102, 0.136);
  b(gunmetal, -0.061, -0.015, 0.012, 0.016, 0.064, 0.098);
  b(yellow, -0.071, -0.021, 0.015, 0.007, 0.012, 0.058);
  for (let i = 0; i < 4; i++) {
    const z = -0.052 + i * 0.034;
    b(black, 0.015, 0.046 - i * 0.003, z, 0.106, 0.048, 0.032, 0, 0, 0.19);
    b(gunmetal, -0.019, 0.065 - i * 0.003, z, 0.048, 0.023, 0.029, 0, 0, 0.22);
    b(rubber, 0.063, 0.044 - i * 0.003, z, 0.028, 0.049, 0.029, 0, 0, -0.21);
  }
  b(rubber, 0.034, 0.002, 0.081, 0.065, 0.098, 0.047, -0.38, 0, -0.45);
  b(black, -0.018, -0.081, 0.029, 0.126, 0.06, 0.148, 0, 0, -0.25);
  return hand.group();
}
function sleeve() {
  const d = new Detail();
  d.cylinder(0x505746, 0.5, 0.084, 1, 0, 0, 1.48);
  d.cylinder(black, 0.065, 0.098, 0.12);
  d.cylinder(0xb5792a, 0.147, 0.096, 0.04);
  return d.group();
}
// Open, stepped housings keep the city visible through a tinted lens.
function optic(id: number, body: Detail) {
  const r = [0.064, 0.058, 0.076][id],
    y = [0.148, 0.135, 0.169][id] + r,
    z = [-0.216, -0.193, -0.236][id];
  const color = [cyan, 0xff5122, yellow][id];
  const b = body.box.bind(body);
  const segments = [32, 8, 40][id];
  const ring = (
    radius: number,
    outer: number,
    depth: number,
    paint: number,
  ) => {
    body.add(
      new T.RingGeometry(radius, outer, segments),
      paint,
      0,
      y,
      z + depth,
    );
  };
  const wall = (
    radius: number,
    depth: number,
    thickness: number,
    paint: number,
    inward = false,
  ) => {
    const shell = new T.CylinderGeometry(
      radius,
      radius,
      thickness,
      segments,
      1,
      true,
    );
    if (inward) shell.scale(-1, 1, 1);
    body.add(shell, paint, 0, y, z + depth, Math.PI / 2);
  };
  const length = [0.155, 0.058, 0.209][id];
  b(black, 0, y - r - 0.019, z - length / 2, 0.115, 0.054, length + 0.045);
  wall(r + 0.017, -length / 2, length, gunmetal);
  wall(r, -length / 2, length, black, true);
  ring(r, r + 0.021, 0, black);
  ring(r + 0.003, r + 0.006, 0.001, rim);
  ring(r + 0.013, r + 0.015, 0.002, id === 1 ? paints[1] : yellow);
  wall(r + 0.021, -0.013, 0.026, rubber);
  for (const side of [-1, 1]) {
    b(black, side * (r + 0.02), y, z - 0.046, 0.036, 0.051, 0.065);
    b(rim, side * (r + 0.024), y, z - 0.011, 0.017, 0.028, 0.005);
    b(color, side * (r + 0.024), y, z - 0.007, 0.008, 0.015, 0.004);
  }
  if (id !== 1) {
    body.add(
      new T.CylinderGeometry(0.034, 0.034, 0.028, 16),
      rubber,
      0,
      y + r + 0.022,
      z - 0.071,
    );
    body.add(
      new T.CylinderGeometry(0.035, 0.035, 0.006, 16),
      rim,
      0,
      y + r + 0.035,
      z - 0.071,
    );
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      b(
        i % 3 === 0 ? yellow : rim,
        Math.sin(a) * (r + 0.009),
        y + Math.cos(a) * (r + 0.009),
        z + 0.002,
        0.002,
        0.005,
        0.002,
        0,
        0,
        -a,
      );
    }
  }
  const lens = new T.Mesh(
    new T.CircleGeometry(r, segments),
    new T.MeshBasicMaterial({
      color: 0x209fbb,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    }),
  );
  lens.position.set(0, y, z - 0.003);
  const mark = new Detail();
  const ink = id === 1 ? 0xff5122 : cyan;
  const line = (x: number, h: number, w: number, d: number) => {
    mark.box(black, x, h, 0, w + 0.0009, d + 0.0009, 0.0003);
    mark.box(ink, x, h, 0.0004, w, d, 0.0003);
  };
  const circle = (radius: number, width: number) => {
    mark.add(
      new T.RingGeometry(radius - width, radius + width, 48),
      black,
      0,
      0,
      0,
    );
    mark.add(
      new T.RingGeometry(radius - width * 0.5, radius + width * 0.5, 48),
      ink,
      0,
      0,
      0.0003,
    );
  };
  mark.add(new T.CircleGeometry(0.0019, 16), black, 0, 0, 0.0005);
  mark.add(new T.CircleGeometry(0.00115, 16), ink, 0, 0, 0.0007);
  if (id === 1) circle(0.023, 0.0016);
  else {
    if (id === 0) circle(0.009, 0.0011);
    for (const sign of [-1, 1]) {
      line(sign * 0.024, 0, 0.021, 0.00085);
      if (id === 2)
        for (let i = 1; i <= 3; i++) line(sign * 0.011 * i, 0, 0.0007, 0.005);
    }
    if (id === 2) {
      line(0, 0.024, 0.0008, 0.029);
      for (let i = 1; i <= 4; i++)
        line(0, -i * 0.009, 0.006 + i * 0.002, 0.0008);
    } else line(0, -0.02, 0.0009, 0.012);
  }
  const reticle = mark.group();
  reticle.position.set(0, y, z + 0.003);
  return { lens, reticle, y };
}
function makeRig(id: number) {
  const body = new Detail(),
    moving = new Detail(),
    cell = new Detail(),
    accent = paints[id];
  const b = body.box.bind(body),
    c = body.cylinder.bind(body),
    a = moving.box.bind(moving),
    p = cell.box.bind(cell);
  const height = [0.09, 0.092, 0.126, 0.13][id],
    width = [0.081, 0.094, 0.13, 0.125][id];
  const origin = new T.Vector3(
    -width,
    -0.014,
    [-0.328, -0.378, -0.405, -0.24][id],
  );
  const grip = new T.Vector3(
    -width - 0.018,
    -height * 0.76,
    id === 3 ? -0.24 : -0.656,
  );
  if (id === 0) {
    b(black, 0, -0.015, -0.36, 0.158, 0.175, 0.59);
    b(accent, 0, 0.031, -0.33, 0.172, 0.117, 0.5);
    b(gunmetal, 0, 0.082, -0.38, 0.133, 0.043, 0.57);
    for (let j = 0; j < 11; j++)
      b(black, 0, 0.106, -0.12 - j * 0.049, 0.119, 0.028, 0.029);
    b(accent, 0, -0.009, -0.734, 0.142, 0.146, 0.31);
    for (let j = 0; j < 5; j++)
      b(
        black,
        -0.061,
        0.047,
        -0.637 - j * 0.048,
        0.03,
        0.04,
        0.026,
        0,
        0,
        -0.59,
      );
    c(black, -0.958, 0.041, 0.209);
    c(rim, -0.91, 0.047, 0.042);
    c(gunmetal, -1.077, 0.053, 0.137);
    for (let j = 0; j < 3; j++) c(black, -1.051 - j * 0.031, 0.054, 0.013);
    a(ivory, -0.084, 0.065, -0.247, 0.028, 0.027, 0.144);
    a(black, -0.092, 0.066, -0.236, 0.03, 0.03, 0.051);
  } else if (id === 1) {
    b(black, 0, -0.018, -0.325, 0.186, 0.189, 0.548);
    b(accent, 0, 0.032, -0.254, 0.195, 0.136, 0.36);
    b(rubber, 0, 0.099, -0.182, 0.18, 0.038, 0.219);
    b(rim, 0, 0.118, -0.182, 0.098, 0.01, 0.168);
    for (const s of [-1, 1]) {
      c(gunmetal, -0.748, 0.053, 0.743, s * 0.056, 0.021);
      for (const z of [-0.45, -0.86, -1.056])
        c(black, z, 0.059, 0.053, s * 0.056, 0.021);
      c(0xe89638, -1.026, 0.055, 0.015, s * 0.056, 0.021);
      b(black, s * 0.062, 0.134, -0.25, 0.039, 0.046, 0.075);
      b(0xff5122, s * 0.062, 0.137, -0.209, 0.014, 0.014, 0.009);
    }
    b(black, 0, 0.086, -0.704, 0.042, 0.026, 0.648);
    b(yellow, 0, 0.105, -0.99, 0.019, 0.021, 0.048);
    a(accent, 0, -0.064, -0.685, 0.219, 0.127, 0.294);
    for (let j = 0; j < 6; j++)
      a(rubber, 0, -0.072, -0.58 - j * 0.041, 0.227, 0.122, 0.022);
  } else if (id === 2) {
    c(black, -0.411, 0.124, 0.807);
    c(accent, -0.357, 0.131, 0.616);
    for (const z of [-0.161, -0.55, -0.702, -0.795]) {
      c(rubber, z, 0.144, 0.054);
      c(rim, z - 0.028, 0.14, 0.009);
    }
    for (let j = 0; j < 8; j++) {
      const t = (j * Math.PI) / 4;
      b(
        gunmetal,
        Math.sin(t) * 0.129,
        Math.cos(t) * 0.129,
        -0.263,
        0.047,
        0.02,
        0.129,
        0,
        0,
        -t,
      );
    }
    c(gunmetal, -0.875, 0.11, 0.132, 0, 0, 0.78);
    c(accent, -1.014, 0.128, 0.192, 0, 0, 0.77);
    c(yellow, -1.08, 0.124, 0.03);
    c(black, -1.126, 0.111, 0.047);
    c(0x4c5b51, -1.207, 0.044, 0.127, 0, 0, 2.45);
    moving.cylinder(black, 0, 0.142, 0.133);
    for (let j = 0; j < 12; j++) {
      const t = (j * Math.PI) / 6;
      a(
        j % 3 ? gunmetal : yellow,
        Math.sin(t) * 0.147,
        Math.cos(t) * 0.147,
        0,
        0.051,
        0.018,
        0.106,
        0,
        0,
        -t,
      );
    }
  } else {
    b(black, 0, 0, -0.244, 0.276, 0.307, 0.158);
    b(accent, 0, 0, -0.225, 0.266, 0.295, 0.15);
    for (const sign of [-1, 1]) {
      b(gunmetal, 0.114 * sign, 0, -0.226, 0.053, 0.33, 0.172);
      b(rubber, 0.112 * sign, 0.021, -0.135, 0.027, 0.203, 0.025);
    }
    b(black, 0, 0.047, -0.147, 0.185, 0.126, 0.037);
    b(0x183d42, 0, 0.047, -0.125, 0.159, 0.102, 0.01);
    for (let i = 0; i < 8; i++)
      b(
        cyan,
        -0.061 + i * 0.017,
        0.038,
        -0.118,
        0.011,
        0.024 + 0.035 * Math.abs(Math.sin(i * 0.8)),
        0.005,
      );
    b(black, 0, -0.071, -0.147, 0.181, 0.085, 0.032);
    for (let j = -1; j <= 1; j++)
      a(j === 0 ? 0xff5122 : rim, j * 0.05, -0.07, -0.119, 0.037, 0.042, 0.023);
    c(black, -0.225, 0.025, 0.063, -0.074, 0.158);
    b(rubber, -0.075, 0.213, -0.221, 0.028, 0.115, 0.027, 0, 0, 0.12);
  }
  // Inset side panel, striped trim, fasteners and a removable power cell.
  const z = origin.z;
  b(black, -width, 0.001, z, 0.044, 0.143, 0.232);
  b(rim, -width - 0.017, 0.059, z, 0.019, 0.012, 0.206);
  for (let i = 0; i < 3; i++)
    b(
      yellow,
      -width - 0.025,
      0.025,
      z + 0.111 - i * 0.022,
      0.008,
      0.041,
      0.011,
      0.38,
    );
  for (const sign of [-1, 1])
    body.add(
      new T.CylinderGeometry(0.009, 0.009, 0.009, 6),
      rim,
      -width - 0.023,
      -0.05,
      z + sign * 0.096,
      0,
      0,
      Math.PI / 2,
    );
  p(rubber, -0.027, 0, 0, 0.086, 0.105, 0.161);
  p(id === 2 ? yellow : accent, -0.071, 0, 0, 0.043, 0.097, 0.156);
  p(black, -0.092, 0, 0, 0.016, 0.073, 0.114);
  for (let i = 0; i < 4; i++)
    p(cyan, -0.101, 0.008, -0.036 + i * 0.024, 0.006, 0.028, 0.012);
  for (const side of [-1, 1])
    p(rim, -0.044, 0, side * 0.077, 0.057, 0.09, 0.009);
  // Rear face remains in view when the rig rolls.
  if (id !== 3) {
    const end = [-0.065, -0.051, 0.002][id];
    b(gunmetal, 0, 0, end + 0.002, 0.121, 0.079, 0.017);
    b(black, 0, 0, end + 0.011, 0.102, 0.061, 0.009);
    for (let i = -1; i <= 1; i++)
      b(
        i === 0 ? yellow : rim,
        i * 0.023,
        0,
        end + 0.018,
        0.011,
        0.031,
        0.006,
        0,
        0,
        -0.36,
      );
    if (id === 2) {
      c(rubber, -0.004, 0.101, 0.014);
      c(gunmetal, 0.005, 0.088, 0.012);
      c(black, 0.012, 0.074, 0.006);
      for (let i = 0; i < 8; i++)
        body.add(
          new T.CylinderGeometry(0.007, 0.007, 0.007, 6),
          rim,
          Math.sin((i * Math.PI) / 4) * 0.092,
          Math.cos((i * Math.PI) / 4) * 0.092,
          0.014,
          Math.PI / 2,
        );
    }
    b(black, 0, -0.157, -0.161, 0.079, 0.202, 0.112, -0.17);
    b(rubber, 0, -0.218, -0.15, 0.09, 0.054, 0.126, -0.17);
    for (let j = 0; j < 4; j++)
      b(gunmetal, -0.039, -0.122 - j * 0.028, -0.159, 0.01, 0.012, 0.087);
  }
  const sight = id < 3 ? optic(id, body) : null;
  const root = body.group(),
    action = moving.group(),
    pack = cell.group(),
    hand = glove(),
    arm = sleeve();
  root.add(action, pack);
  if (sight) root.add(sight.lens, sight.reticle);
  const muzzle = new T.Vector3(
    0,
    id === 1 ? 0.021 : 0,
    id === 2 ? -1.3 : -1.17,
  );
  const support = hand.clone(),
    right = arm.clone();
  support.scale.x = -1;
  support.rotation.z = 0.41;
  support.position.set(
    id === 3 ? 0.124 : 0.043,
    id === 3 ? -0.103 : -0.17,
    id === 3 ? -0.195 : -0.165,
  );
  root.add(support);
  return {
    root,
    sight,
    action,
    pack,
    hand,
    arm,
    origin,
    grip,
    muzzle,
    support,
    right,
  };
}
// Share geometry on city reset. Only transforms and visibility vary per frame.
let library: ReturnType<typeof makeRig>[] | undefined;
export function equipment() {
  library ??= [0, 1, 2, 3].map(makeRig);
  return library;
}
