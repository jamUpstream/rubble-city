import type { Piece } from "../gen/city";
// Build once per damaged building. Only face contacts transmit load.
export function connections(parts: Piece[]) {
  const graph = new Map(parts.map((p) => [p, [] as Piece[]]));
  for (let i = 0; i < parts.length; i++)
    for (let j = i + 1; j < parts.length; j++) {
      const a = parts[i],
        b = parts[j];
      if (b.floor > a.floor + 1 || a.floor > b.floor + 1) continue;
      let contacts = 0,
        k = 0;
      for (; k < 3; k++) {
        const overlap = (a.s[k] + b.s[k]) / 2 - Math.abs(a.p[k] - b.p[k]);
        if (overlap < -0.001) break;
        if (overlap < 0.001) contacts++;
      }
      if (k === 3 && contacts <= 1) {
        graph.get(a)!.push(b);
        graph.get(b)!.push(a);
      }
    }
  return graph;
}
export function unsupported(
  graph: ReturnType<typeof connections>,
  gone: Set<Piece>,
) {
  const seen = new Set<Piece>();
  for (const p of graph.keys())
    if (!gone.has(p) && p.p[1] - p.s[1] / 2 <= 0.001) seen.add(p);
  for (const p of seen) {
    if (p.kind === "glass") continue;
    for (const n of graph.get(p)!) if (!gone.has(n)) seen.add(n);
  }
  return [...graph.keys()].filter((p) => !gone.has(p) && !seen.has(p));
}
