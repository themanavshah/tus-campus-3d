// What a page that embeds the map can lay over it: numbered pins, short tags,
// and plain furniture and figures standing on a floor plan. The page works out
// where everything goes (it can read the campus data from window.__campus)
// and hands it over as numbers. Nothing here knows what any of it means.
//
//   overlay.set({
//     pins:   [{ id, text, building, floor, x, z, span?, room? }],
//     tags:   [{ text, building, floor, x, z, h? }],
//     boxes:  [{ layer, building, floor, color, items: [[x, z, w, d, h, turn?, y?], ...] }],
//     people: [{ layer, building, floor, color, at: [[x, z], ...] }],
//   })
//   overlay.layer(name, on)   show or hide every box and figure in a layer
//   overlay.select(id)        open the pin's floor and fly to it; null lets go of it
//   overlay.onSelect          called with the pin's id (or null) when the chosen pin changes
//
// x and z are metres on the map. A box is w along and d across, h high, turned
// `turn` radians on the map (0 runs east) and lifted y off the floor. A pin's
// span says roughly how many metres it stands for, which sets how close the
// camera goes; room is the id of a space to light up with it.

import * as THREE from 'three';

export function createOverlay({ plans, changed }) {
  let data = { pins: [], tags: [], boxes: [], people: [] };
  const hidden = new Set();
  const groups = [];
  const materials = new Map();
  const material = (color) => {
    if (!materials.has(color)) materials.set(color, new THREE.MeshLambertMaterial({ color }));
    return materials.get(color);
  };
  const BOX = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const BODY = new THREE.CylinderGeometry(0.24, 0.3, 1.25, 8).translate(0, 0.625, 0);
  const HEAD = new THREE.SphereGeometry(0.21, 10, 8).translate(0, 1.48, 0);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();

  function instances(geometry, color, layer, count, each) {
    const mesh = new THREE.InstancedMesh(geometry, material(color), count);
    for (let i = 0; i < count; i++) { each(i); mesh.setMatrixAt(i, m4); }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.userData.layer = layer;
    mesh.visible = !hidden.has(layer);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.raycast = () => {}; // clicks go through to the room underneath
    return mesh;
  }

  function build(building, floor) {
    const here = (set) => set.building === building && set.floor === floor;
    const boxes = data.boxes.filter(here), people = data.people.filter(here);
    if (!boxes.length && !people.length) return null;
    const group = new THREE.Group();
    group.name = 'overlay';
    for (const set of boxes) {
      if (!set.items.length) continue;
      group.add(instances(BOX, set.color, set.layer, set.items.length, (i) => {
        const [x, z, w, d, h, turn = 0, y = 0] = set.items[i];
        m4.compose(p.set(x, y, z), q.setFromAxisAngle(UP, -turn), s.set(w, h, d));
      }));
    }
    for (const set of people) {
      if (!set.at.length) continue;
      const stand = (i) => m4.compose(p.set(set.at[i][0], 0, set.at[i][1]), q.identity(), s.set(1, 1, 1));
      group.add(instances(BODY, set.color, set.layer, set.at.length, stand), instances(HEAD, set.color, set.layer, set.at.length, stand));
    }
    return group;
  }

  /** Called when a building's floor plans are made: puts what belongs on each floor onto it. */
  function attach(building, list) {
    list.forEach((plan, floor) => {
      const group = build(building, floor);
      if (!group) return;
      plan.group.add(group);
      groups.push(group);
    });
  }

  // Over a closed building its pins stand above the roof, where pins for rooms close together (or one above
  // the other) would cover each other: there they are eased apart until each has room.
  const SPREAD = 19;
  let roofs = new Map();
  function spread() {
    roofs = new Map(data.pins.map((pin) => [pin, [pin.x, pin.z]]));
    for (let pass = 0; pass < 40; pass++) {
      for (const a of data.pins) for (const b of data.pins) {
        if (a === b || a.building !== b.building) continue;
        const p = roofs.get(a), o = roofs.get(b);
        let dx = p[0] - o[0], dz = p[1] - o[1];
        const d = Math.hypot(dx, dz);
        if (d >= SPREAD) continue;
        if (d < 0.01) { dx = Math.cos(data.pins.indexOf(a)); dz = Math.sin(data.pins.indexOf(a)); }
        const push = (SPREAD - d) / 4 / (Math.hypot(dx, dz) || 1);
        p[0] += dx * push; p[1] += dz * push;
        o[0] -= dx * push; o[1] -= dz * push;
      }
    }
  }

  const overlay = {
    active: null,
    onSelect: null,
    attach,
    pins: () => data.pins,
    tags: () => data.tags,
    pin: (id) => data.pins.find((pin) => pin.id === id) || null,
    /** Where a pin stands over its building while the building is closed: [x, z]. */
    roof: (pin) => roofs.get(pin) || [pin.x, pin.z],
    set(next = {}) {
      data = { pins: next.pins || [], tags: next.tags || [], boxes: next.boxes || [], people: next.people || [] };
      for (const group of groups.splice(0)) {
        group.parent?.remove(group);
        for (const mesh of group.children) mesh.dispose();
      }
      for (const [building, list] of plans) attach(building, list);
      spread();
      if (overlay.active != null && !overlay.pin(overlay.active)) overlay.active = null;
      changed();
    },
    layer(name, on) {
      if (on) hidden.delete(name); else hidden.add(name);
      for (const group of groups) for (const mesh of group.children) mesh.visible = !hidden.has(mesh.userData.layer);
      changed();
    },
  };
  return overlay;
}
