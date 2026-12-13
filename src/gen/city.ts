export type XYZ = [number, number, number];
export type Kind =
  | "glass"
  | "brick"
  | "pillar"
  | "slab"
  | "roof"
  | "road"
  | "walk"
  | "car"
  | "tree"
  | "lamp"
  | "barrier"
  | "base";
export interface Piece {
  p: XYZ;
  s: XYZ;
  color: number;
  kind: Kind;
  building: number;
  floor: number;
  style: number;
}
export const box = (
  kind: Kind,
  p: XYZ,
  s: XYZ,
  color: number,
  building = -1,
  floor = 0,
  style = 0,
): Piece => ({ kind, p, s, color, building, floor, style });
export function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
export function generate(seed: number) {
  const random = rng(seed),
    pick = (a: number[]) => a[Math.floor(random() * a.length)];
  const buildings: Piece[][] = [],
    streets: Piece[] = [],
    props: Piece[] = [];
  for (let i = -3; i < 4; i++)
    for (let j = -3; j < 3; j++) {
      const x = i * 24 + 12,
        z = j * 24 + 12,
        w = pick([9, 10, 11, 12]),
        d = pick([9, 10, 11, 12]);
      const floors = 2 + Math.floor(random() * 11),
        facade = pick([
          0xcf7153, 0xe7bc8b, 0xa65c4d, 0x789499, 0xb7b4aa, 0xe9d7bc,
        ]),
        trim = pick([0xf2dcc1, 0xdac5af, 0x596273]),
        style = pick([0, 1, 2]);
      const list: Piece[] = [],
        id = buildings.length;
      for (let f = 0; f < floors; f++) {
        const add = (
          k: Kind,
          a: number,
          b: number,
          c: number,
          u: number,
          v: number,
          h: number,
          col: number,
        ) =>
          list.push(
            box(k, [x + a, f * 3.4 + b, z + c], [u, v, h], col, id, f, style),
          );
        for (const a of [-1, 1])
          for (const b of [-1, 1]) {
            add(
              "pillar",
              a * (w / 2 - 0.32),
              1.5,
              b * (d / 2 - 0.32),
              0.64,
              3,
              0.64,
              trim,
            );
            add(
              "slab",
              (a * w) / 4,
              3.2,
              (b * d) / 4,
              w / 2 + 0.12,
              0.4,
              d / 2 + 0.12,
              trim,
            );
            for (const side of [true, false]) {
              const len = ((side ? w : d) - 1.28) / 2,
                offset = (a * len) / 2,
                edge = b * ((side ? d : w) / 2 - 0.32);
              const sill = f === 0 ? 0.48 : style === 1 ? 1.55 : 1.1;
              const panel = (
                k: Kind,
                y: number,
                height: number,
                t: number,
                color: number,
              ) =>
                add(
                  k,
                  side ? offset : edge,
                  y,
                  side ? edge : offset,
                  side ? len : t,
                  height,
                  side ? t : len,
                  color,
                );
              panel("brick", sill / 2, sill, 0.62, facade);
              panel(
                "glass",
                1.5 + sill / 2,
                3 - sill,
                0.15,
                random() < 0.15
                  ? 0xffce78
                  : pick([0x375569, 0x45667a, 0x294553, 0x587685]),
              );
            }
          }
        if (f === floors - 1)
          add(
            "roof",
            0,
            3.4 + (style + 1) * 0.4,
            0,
            3,
            (style + 1) * 0.8,
            3,
            0x808080,
          );
      }
      buildings.push(list);
      props.push(
        box(
          "car",
          [x - 9.4, 0.72, z + 2],
          [1.82, 1.44, 4],
          pick([0xcb4331, 0xf6b93e, 0x49869c, 0xd7d2c2, 0x42605a]),
        ),
      );
      props.push(
        box("lamp", [x - 7, 2.69, z - 6], [0.24, 5, 0.24], 0x394150),
        box(
          "tree",
          [x + 7, 2.39, z + 4],
          [0.65, 4.4, 0.65],
          pick([0x78863b, 0xce7033, 0xb0ab42, 0x678654]),
        ),
      );
      if (random() < 0.55)
        props.push(
          box("barrier", [x + 3, 0.46, z - 8.7], [2.4, 0.92, 0.58], 0xf29035),
        );
    }
  for (let x = -75; x < 100; x += 2)
    for (let z = -75; z < 76; z += 2) {
      const ax = Math.abs(x - Math.round(x / 24) * 24),
        az = Math.abs(z - Math.round(z / 24) * 24),
        r = Math.min(ax, az);
      if (r >= 7) continue;
      const walk = r === 5,
        stripe = Math.max(ax, az) === 5 && r < 4;
      streets.push(
        box(
          walk ? "walk" : "road",
          [x, walk ? -0.48 : -0.575, z],
          [2, walk ? 1.34 : 1.15, 2],
          walk
            ? pick([0xbfb6aa, 0xc8bfb0])
            : pick([0x505360, 0x515465, 0x555866]),
          -1,
          0,
          stripe
            ? ax === 5
              ? 2
              : 3
            : r === 1 && Math.max(ax, az) > 5
              ? ax === 1
                ? 4
                : 5
              : 0,
        ),
      );
    }
  return { buildings, props, streets };
}
