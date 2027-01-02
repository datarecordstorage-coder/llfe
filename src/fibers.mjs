import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const V = T.Vector3,
  tau = Math.PI * 2;
function seed(n = 3) {
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

function packed(mesh) {
  return {
    index: mesh.index.array,
    position: mesh.attributes.position.array,
    normal: mesh.attributes.normal.array,
  };
}
export function unpack({ index, position, normal }) {
  const geometry = new T.BufferGeometry();
  geometry.setIndex(new T.BufferAttribute(index, 1));
  geometry.setAttribute('position', new T.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new T.BufferAttribute(normal, 3));
  return geometry;
}
export function strandPoint(j, i) {
  const a = (i * tau) / 10.5 + j * 2.72;
  return new V(Math.cos(a) * 0.395, i * 0.12, Math.sin(a) * 0.395);
}
export function backbone(j) {
  const points = Array.from({ length: 25 }, (_, i) => strandPoint(j, i - 12));
  return packed(new T.TubeGeometry(new T.CatmullRomCurve3(points), 240, 0.025, 10));
}
export function axons() {
  const random = seed(35);
  const light = [];
  const strands = [];
  function branch(start, dir, length, depth) {
    const vertices = [start.clone()];
    let last = start;
    for (let i = 0; i < 7; i++) {
      dir.add(new V(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.37)).normalize();
      last = last.clone().addScaledVector(dir, length / 7);
      vertices.push(last);
    }
    const curve = new T.CatmullRomCurve3(vertices);
    curve.arcLengthDivisions = 48;
    const tube = new T.TubeGeometry(curve, 15, 0.004 * depth ** 1.61, 6);
    strands.push(tube);
    if (depth >= 2 && random() < 0.65) light.push([vertices.map((v) => v.toArray()), random()]);
    if (depth > 1)
      for (let k = 0; k < 2; k++) {
        branch(
          last,
          dir
            .clone()
            .add(new V(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(1.6))
            .normalize(),
          length * 0.68,
          depth - 1,
        );
      }
  }
  for (let i = 0; i < 11; i++) {
    const a = (tau * i) / 11;
    branch(new V(), new V(Math.cos(a), Math.sin(a), random() - 0.5).normalize(), 0.52, 4);
  }
  return { geometry: packed(mergeGeometries(strands)), light };
}
