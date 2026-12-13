import * as T from "three";
import type { Piece } from "../gen/city";
import { Blocks } from "./blocks";
import { Physics, volume } from "../physics/world";
const cube = new T.BoxGeometry(),
  mat = new T.MeshStandardMaterial();
// Dither the last second of each shard without sorting transparent instances.
const opacity = new T.InstancedBufferAttribute(new Float32Array(256), 1);
cube.setAttribute("fade", opacity);
mat.onBeforeCompile = (shader) => {
  shader.vertexShader =
    "attribute float fade; varying float visibility;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n visibility = fade;",
    );
  shader.fragmentShader =
    "varying float visibility;\n" +
    shader.fragmentShader.replace(
      "#include <clipping_planes_fragment>",
      "#include <clipping_planes_fragment>\n if (visibility < fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.00583))))) discard;",
    );
};
export class Debris {
  mesh = new T.InstancedMesh(cube, mat, 256);
  props = new Map<Piece, T.InstancedMesh>();
  constructor(public scene: T.Scene) {
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    scene.add(this.mesh);
  }
  draw(sim: Physics) {
    const m = new T.Matrix4(),
      s = new T.Vector3(),
      q = new T.Quaternion(),
      v = new T.Vector3();
    let n = 0;
    for (const [piece, mesh] of this.props)
      if (!sim.loose.has(piece)) {
        this.scene.remove(mesh);
        mesh.dispose();
        this.props.delete(piece);
      }
    for (const { piece, body, age } of sim.loose.values()) {
      v.copy(body.translation());
      q.copy(body.rotation());
      const scale = Math.max(0, Math.min(1, lifetime(piece) - age));
      if (["car", "lamp", "barrier", "tree"].includes(piece.kind)) {
        let mesh = this.props.get(piece);
        if (!mesh) {
          mesh = new Blocks(this.scene, [{ ...piece, p: [0, 0, 0] }]).mesh;
          this.props.set(piece, mesh);
        }
        mesh.position.copy(v);
        mesh.quaternion.copy(q);
        mesh.scale.setScalar(scale);
      } else {
        opacity.setX(n, scale);
        this.mesh.setMatrixAt(
          n,
          m.compose(v, q, s.set(...piece.s).multiplyScalar(0.95)),
        );
        this.mesh.setColorAt(n++, new T.Color(piece.color));
      }
    }
    opacity.needsUpdate = true;
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
function lifetime(p: Piece) {
  return Math.min(28, 6 + volume(p) * 3);
}
export function prune(sim: Physics) {
  for (const { piece, age } of sim.loose.values())
    if (age >= lifetime(piece)) sim.remove(piece);
  if (sim.loose.size > 256) {
    const sorted = [...sim.loose.values()].sort(
      (a, b) => volume(a.piece) - volume(b.piece) || b.age - a.age,
    );
    for (const { piece } of sorted.slice(0, sorted.length - 256))
      sim.remove(piece);
  }
}
