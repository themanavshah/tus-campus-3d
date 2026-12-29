// The campus in use, outdoors: people walking up and down the route of the walk
// through, both ways. From Manav Shah's HackAthlone set-up (src/hackathlone/outside.js),
// without the event's arch, flags, banners and logos.

import * as THREE from 'three';
import { Crowd, place } from './people.js';
import { ROUTE } from '../route.js';

export function createOutside({ scene, terrain }) {
  const group = new THREE.Group();
  group.name = 'life-outside';
  const ground = (x, z) => terrain.heightAt(x, z) + 0.14; // the top of the paving
  const curve = new THREE.CatmullRomCurve3(ROUTE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  curve.arcLengthDivisions = 800;
  const long = curve.getLength();

  const walkers = new Crowd({ lit: true, owner: 'outside', seed: 771 });
  const N = 36;
  for (let i = 0; i < N; i++) {
    const way = i % 2 ? 1 : -1;
    const p = walkers.add(0, 0, 0, 0, { walk: 0.5, pack: walkers.rand() < 0.5 });
    p.s = ((i + walkers.rand() * 0.8) / N) * long; p.v = way * (1.15 + walkers.rand() * 0.35); p.off = way * (0.7 + walkers.rand() * 0.55); p.way = way;
    if (i % 4 === 2 && i > 3) { const q = walkers.list[i - 2]; p.s = q.s + 0.25; p.v = q.v; p.off = q.off + q.way * 0.75; p.way = q.way; } // two walking together
  }
  const moving = walkers.meshes()[0];
  moving.castShadow = false;
  moving.frustumCulled = false;
  const blob = new THREE.InstancedMesh(new THREE.CircleGeometry(0.34, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#16233a', transparent: true, opacity: 0.2, depthWrite: false }), walkers.list.length);
  blob.frustumCulled = false;
  blob.raycast = () => {};
  const at3 = new THREE.Vector3(), way3 = new THREE.Vector3(), m4 = new THREE.Matrix4();
  function stroll(dt) {
    walkers.list.forEach((p, i) => {
      p.s = (p.s + p.v * dt + long) % long;
      curve.getPointAt(p.s / long, at3); curve.getTangentAt(p.s / long, way3);
      p.x = at3.x - way3.z * p.off; p.z = at3.z + way3.x * p.off; p.y = ground(p.x, p.z) - 0.03;
      p.yaw = Math.atan2(way3.x * p.way, way3.z * p.way);
      place(moving, i, p);
      blob.setMatrixAt(i, m4.makeTranslation(p.x, p.y + 0.06, p.z));
    });
    moving.instanceMatrix.needsUpdate = blob.instanceMatrix.needsUpdate = true;
  }
  stroll(0);
  group.add(moving, blob);
  scene.add(group);
  return { group, stroll };
}
