// Walk-through: a first-person camera that follows the campus route over the
// real ground. The up and down arrows move along the path. With free mode on,
// the camera leaves the path and flies anywhere outside the buildings.

import * as THREE from 'three';
import { ROUTE, STOPS } from './route.js';
import { barriers as groundBarriers } from './campus-ground-data.js';
import { createJump } from './jump.js';

const EYE = 1.7;
const WALK_SPEED = 6; // metres a second along the path
const FLY_SPEED = 16;
const TURN = 1.7; // radians a second
const CLEAR = 1.2; // metres the camera keeps from a building's walls and roof

export function createWalk({ camera, scene, canvas, terrain, solids = [], stopShown = () => true, stepOff = () => null, onStepOff, onChange, onCut }) {
  const groundAt = (x, z) => (terrain ? terrain.heightAt(x, z) : 0);
  // railings, fences and gates, as short lines with the height of their tops
  const barriers = [];
  for (const b of groundBarriers()) {
    for (let i = 0; i < b.p.length - 1; i++) {
      const [ax, az] = b.p[i], [bx, bz] = b.p[i + 1];
      barriers.push({ ax, az, bx, bz, x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz), top: Math.max(groundAt(ax, az), groundAt(bx, bz)) + b.h });
    }
  }
  const curve = new THREE.CatmullRomCurve3(ROUTE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  curve.arcLengthDivisions = 800;
  const length = curve.getLength();
  const SAMPLES = 900;
  const samples = curve.getSpacedPoints(SAMPLES);
  const nearest = (x, z) => {
    let best = 0, bd = Infinity;
    for (let i = 0; i <= SAMPLES; i++) {
      const d = (samples[i].x - x) ** 2 + (samples[i].z - z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return (best / SAMPLES) * length;
  };
  const stops = STOPS.map((s) => ({ ...s, s: nearest(s.at[0], s.at[1]) }));

  // the route drawn on the ground
  const line = (() => {
    const pos = [], idx = [];
    const half = 0.4;
    for (let i = 0; i <= SAMPLES; i++) {
      const p = samples[i];
      const t = curve.getTangentAt(i / SAMPLES);
      const lx = p.x - t.z * half, lz = p.z + t.x * half, rx = p.x + t.z * half, rz = p.z - t.x * half;
      pos.push(lx, groundAt(lx, lz) + 0.16, lz, rx, groundAt(rx, rz) + 0.16, rz);
      if (i < SAMPLES) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#1f6feb', transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }));
    m.renderOrder = 5;
    m.visible = false;
    m.name = 'walk-route';
    scene.add(m);
    return m;
  })();

  const st = {
    active: false,
    free: false,
    stroll: false, // free mode at walking pace on the ground, after stepping off the path towards a door
    entering: false, // gliding to where the walker stands
    gliding: 0, // seconds that has gone on for
    door: null, // the doors being walked to, after stepping off the path
    s: 0,
    heading: 0, // path direction as a camera yaw
    look: 0, // yaw offset from the path while locked
    yaw: 0, // absolute yaw in free mode
    pitch: 0,
    pos: new THREE.Vector3(),
    label: '',
  };
  const keys = new Set();
  const held = new Set();
  let lastHop = 0;
  const jumper = createJump(); // Space on the path or walking off it; in free flight Space still rises
  const on = (...names) => names.some((n) => keys.has(n) || held.has(n));
  const yawOf = (t) => Math.atan2(-t.x, -t.z);
  const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

  // ---------------------------------------------------------------- solids
  const inRing = (x, z, ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, zi] = ring[i], [xj, zj] = ring[j];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  };
  const nearRing = (x, z, ring, reach) => {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, az] = ring[j], [bx, bz] = ring[i];
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < reach) return true;
    }
    return false;
  };
  /** The building a point is inside (or within CLEAR of), if it is below that building's roof. */
  function solidAt(x, y, z) {
    for (const s of solids) {
      if (s.off) continue; // a building switched off in the settings
      const [x0, z0, x1, z1] = s.bounds;
      if (x < x0 - CLEAR || x > x1 + CLEAR || z < z0 - CLEAR || z > z1 + CLEAR || y > s.top + CLEAR) continue;
      if (s.rings.some((ring) => inRing(x, z, ring) || nearRing(x, z, ring, CLEAR))) return s;
    }
    return null;
  }
  /** How near a point is to a railing, fence or gate it is not above. */
  const barrierDist = (x, y, z) => {
    let best = Infinity;
    for (const b of barriers) {
      if (y > b.top || x < b.x0 - 1 || x > b.x1 + 1 || z < b.z0 - 1 || z > b.z1 + 1) continue;
      const dx = b.bx - b.ax, dz = b.bz - b.az;
      const t = Math.max(0, Math.min(1, ((x - b.ax) * dx + (z - b.az) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(x - b.ax - dx * t, z - b.az - dz * t));
    }
    return best;
  };
  /** True when a step would walk into a fence (stepping away from one is always allowed). */
  const fenced = (x, y, z, nx, nz) => { const d = barrierDist(nx, y, nz); return d < 0.4 && d < barrierDist(x, y, z); };
  /** True when the straight line between two points passes through a building. */
  function blocked(a, b) {
    const n = Math.max(2, Math.ceil(a.distanceTo(b) / 1.5));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (solidAt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t)) return true;
    }
    return false;
  }
  const routePoint = new THREE.Vector3();
  function routeEye(s) {
    curve.getPointAt(s / length, routePoint);
    routePoint.y = groundAt(routePoint.x, routePoint.z) + EYE;
    return routePoint;
  }
  /** Move to a place on the route: glide when the way there from `from` is clear, cut when a building is in the way. */
  function arrive(from = camera.position) {
    const target = routeEye(st.s);
    if (from.distanceTo(target) > 400 || blocked(from, target)) {
      camera.position.copy(target);
      st.entering = false;
      st.snap = true;
      onCut?.();
    } else { st.entering = true; st.gliding = 0; }
  }

  function label() {
    if (st.stroll) return 'Walking off the path';
    if (st.free) return 'Free mode';
    let here = null, next = null;
    for (const stop of stops) {
      if (!stopShown(stop)) continue; // its building is switched off
      if (Math.abs(stop.s - st.s) < 24) here = stop;
      else if (stop.s > st.s && !next) next = stop;
    }
    return here ? here.name : next ? `To ${next.name}` : stops.at(-1).name;
  }
  function notify(force) {
    const l = label();
    if (force || l !== st.label) { st.label = l; onChange?.(); }
  }

  /** Start on the path, nearest the point `from`. With `glide` the camera is coming out of a doorway, and `from` is just outside it. */
  function start(from, glide = false) {
    st.active = true;
    lastHop = 0; jumper.reset();
    st.free = false;
    st.stroll = false;
    st.door = null;
    if (from) st.s = nearest(from[0], from[1]);
    st.look = 0;
    st.pitch = 0;
    st.heading = yawOf(curve.getTangentAt(st.s / length));
    arrive(glide ? new THREE.Vector3(from[0], groundAt(from[0], from[1]) + EYE, from[1]) : undefined);
    line.visible = true;
    notify(true);
  }
  /** Start in free mode at a point, facing `yaw` (coming back out of a building). */
  function startFree(x, y, z, yaw, stroll = false, glide = false) {
    st.active = true;
    lastHop = 0; jumper.reset();
    st.free = true;
    st.stroll = stroll;
    st.door = null;
    st.pos.set(x, y, z);
    st.yaw = yaw;
    st.pitch = 0;
    st.snap = !glide;
    st.entering = glide;
    st.gliding = 0;
    line.visible = true;
    notify(true);
  }
  function stop() {
    st.active = false;
    lastHop = 0; jumper.reset();
    keys.clear();
    held.clear();
    line.visible = false;
    notify(true);
  }
  function setFree(free) {
    st.stroll = false;
    st.door = null;
    if (free === st.free) return;
    st.free = free;
    if (free) {
      st.pos.copy(camera.position);
      const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
      st.yaw = e.y;
      st.pitch = e.x;
    } else {
      st.s = nearest(camera.position.x, camera.position.z);
      st.heading = yawOf(curve.getTangentAt(st.s / length));
      st.look = 0;
      st.pitch = 0;
      arrive();
    }
    notify(true);
  }
  function jump(i) {
    const target = stops[i];
    if (!target) return;
    st.free = false;
    st.stroll = false;
    st.door = null;
    st.s = target.s;
    st.heading = yawOf(curve.getTangentAt(st.s / length));
    st.look = 0;
    if (target.look) {
      // arrive facing the building
      const p = curve.getPointAt(st.s / length);
      st.look = wrap(Math.atan2(-(target.look[0] - p.x), -(target.look[1] - p.z)) - st.heading);
    }
    st.pitch = 0.06;
    arrive();
    notify(true);
  }

  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const want = new THREE.Quaternion();
  const goal = new THREE.Vector3();
  function update(dt) {
    if (!st.active) return;
    dt = Math.min(dt, 0.1);
    jumper.held = keys.has('Space');
    const hop = !st.free || st.stroll ? jumper.update(dt) : (jumper.reset(), 0);
    const fast = on('ShiftLeft', 'ShiftRight') ? 2.6 : 1;
    const fwd = (on('ArrowUp', 'KeyW', 'fwd') ? 1 : 0) - (on('ArrowDown', 'KeyS', 'back') ? 1 : 0);
    let yaw;
    // turned off the path towards a building's doors and walking on: step off the path and walk to them
    const ahead = !st.free && fwd > 0 && Math.abs(st.look) > 0.5 && !st.entering ? stepOff(camera.position.x, camera.position.z, st.heading + st.look) : null;
    if (ahead) {
      st.free = true;
      st.stroll = true;
      st.door = ahead;
      st.pos.copy(camera.position);
      st.yaw = wrap(st.heading + st.look);
      st.pitch = 0;
      onStepOff?.();
      notify(true);
    }
    if (!st.free) {
      const turn = (on('ArrowLeft', 'KeyA', 'left') ? 1 : 0) - (on('ArrowRight', 'KeyD', 'right') ? 1 : 0);
      st.s = THREE.MathUtils.clamp(st.s + fwd * WALK_SPEED * fast * dt, 0, length);
      const u = st.s / length;
      const p = curve.getPointAt(u);
      st.heading += wrap(yawOf(curve.getTangentAt(u)) - st.heading) * (1 - Math.exp(-dt * 5));
      st.look = THREE.MathUtils.clamp(wrap(st.look + turn * TURN * dt), -2.6, 2.6);
      if (fwd && !turn && !drag) { // ease back to the path direction while walking
        st.look *= Math.exp(-dt * 0.9);
        st.pitch *= Math.exp(-dt * 0.9);
      }
      goal.set(p.x, groundAt(p.x, p.z) + EYE, p.z);
      yaw = st.heading + st.look;
    } else {
      // A and D turn while strolling, as they do on the path; when flying they step sideways
      const turn = (on('ArrowLeft', 'left') || (st.stroll && on('KeyA')) ? 1 : 0) - (on('ArrowRight', 'right') || (st.stroll && on('KeyD')) ? 1 : 0);
      const strafe = st.stroll ? 0 : (on('KeyD') ? 1 : 0) - (on('KeyA') ? 1 : 0);
      const lift = (on('KeyE', 'up') || (!st.stroll && on('Space')) ? 1 : 0) - (on('KeyQ', 'down') ? 1 : 0);
      if (lift) st.stroll = false; // rising or falling: back to flying
      st.yaw = wrap(st.yaw + turn * TURN * dt);
      // strolling to a door: ease onto the line straight out from its middle, so the walker meets the opening square on.
      // Turning away from the doors lets go of them.
      if (st.door) {
        const dx = st.door.x - st.pos.x, dz = st.door.z - st.pos.z;
        const aside = Math.abs(wrap(Math.atan2(-dx, -dz) - st.yaw));
        if (aside > Math.max(0.6, Math.atan2(st.door.w / 2 + 1, Math.hypot(dx, dz)))) st.door = null;
      }
      if (st.stroll && st.door && fwd > 0 && !turn && !drag) {
        const d = st.door, out = -((st.pos.x - d.x) * d.nx + (st.pos.z - d.z) * d.nz);
        const ax = d.x - d.nx * out * 0.5, az = d.z - d.nz * out * 0.5;
        st.yaw = wrap(st.yaw + wrap(Math.atan2(-(ax - st.pos.x), -(az - st.pos.z)) - st.yaw) * (1 - Math.exp(-dt * 3)));
      }
      const cp = Math.cos(st.pitch), sp = Math.sin(st.pitch);
      const step = (st.stroll ? WALK_SPEED : FLY_SPEED) * fast * dt;
      // move one axis at a time, so the camera slides along a wall or a roof it meets
      const dx = (-Math.sin(st.yaw) * cp * fwd + Math.cos(st.yaw) * strafe) * step;
      const dz = (-Math.cos(st.yaw) * cp * fwd - Math.sin(st.yaw) * strafe) * step;
      const dy = (sp * fwd + lift) * step;
      if (!solidAt(st.pos.x + dx, st.pos.y, st.pos.z) && !fenced(st.pos.x, st.pos.y, st.pos.z, st.pos.x + dx, st.pos.z)) st.pos.x += dx;
      if (!solidAt(st.pos.x, st.pos.y, st.pos.z + dz) && !fenced(st.pos.x, st.pos.y, st.pos.z, st.pos.x, st.pos.z + dz)) st.pos.z += dz;
      const y = st.stroll ? groundAt(st.pos.x, st.pos.z) + EYE : THREE.MathUtils.clamp(st.pos.y + dy, groundAt(st.pos.x, st.pos.z) + 1.2, 600);
      if (!solidAt(st.pos.x, y, st.pos.z)) st.pos.y = y;
      // already inside (free mode was switched on beside a wall): rise out through the roof
      const stuck = solidAt(st.pos.x, st.pos.y, st.pos.z);
      if (stuck) st.pos.y = Math.min(600, stuck.top + CLEAR + 0.01);
      goal.copy(st.pos);
      yaw = st.yaw;
    }
    // a glide starts gently, then catches up, so a walker who is already moving on is not left trailing behind
    if (st.entering) st.gliding += dt;
    const k = st.snap ? 1 : 1 - Math.exp(-dt * (st.entering ? 3.2 + 8.8 * THREE.MathUtils.smoothstep(st.gliding, 0.8, 2) : 12));
    st.snap = false;
    camera.position.y -= lastHop; // the hop goes on after the easing, so the jump is exactly its height
    camera.position.lerp(goal, k);
    camera.position.y += hop; lastHop = hop;
    euler.set(st.pitch, yaw, 0);
    want.setFromEuler(euler);
    camera.quaternion.slerp(want, k);
    if (st.entering && (st.gliding > 2 || camera.position.distanceTo(goal) < 0.4)) st.entering = false;
    notify(false);
  }

  // keyboard
  const MOVE = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'Space', 'ShiftLeft', 'ShiftRight']);
  window.addEventListener('keydown', (e) => {
    if (!st.active || e.target.matches?.('input, textarea')) return;
    if (MOVE.has(e.code)) { keys.add(e.code); e.preventDefault(); }
    if (e.code === 'Space' && !e.repeat && (!st.free || st.stroll)) jumper.press();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); held.clear(); });

  // drag to look around (the view follows the pointer, like a street view)
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!st.active) return;
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!st.active || !drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    if (st.free) st.yaw = wrap(st.yaw + dx * 0.004);
    else st.look = THREE.MathUtils.clamp(st.look + dx * 0.004, -2.6, 2.6);
    st.pitch = THREE.MathUtils.clamp(st.pitch + dy * 0.004, -1.3, 1.3);
  });
  const release = () => { drag = null; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  return {
    get active() { return st.active; },
    get free() { return st.free; },
    get stroll() { return st.stroll; },
    get gliding() { return st.entering; },
    get label() { return st.label; },
    get progress() { return st.s / length; },
    /** The stops on offer: those whose building is drawn. */
    get stops() { return stops.map((s, i) => ({ name: s.name, i })).filter((s) => stopShown(stops[s.i])); },
    length,
    start,
    startFree,
    stop,
    setFree,
    jump,
    update,
    /** Turn to face north (the compass). */
    faceNorth() {
      if (st.free) st.yaw = 0;
      else st.look = THREE.MathUtils.clamp(wrap(-st.heading), -2.6, 2.6);
    },
    /** On-screen buttons: hold('fwd' | 'back' | 'left' | 'right' | 'up' | 'down', true | false) */
    hold(name, down) { if (down) held.add(name); else held.delete(name); },
    /** Where the walker is looking, for handing the view back to the map. */
    pose() {
      const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
      return { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: e.y, pitch: e.x };
    },
    /** True when no building stands between the walker and a point on the ground. */
    sees(x, z) {
      const { x: ax, z: az } = camera.position;
      const n = Math.ceil(Math.hypot(x - ax, z - az) / 0.5);
      for (let i = 1; i < n; i++) if (solids.some((s) => s.rings.some((ring) => inRing(ax + ((x - ax) * i) / n, az + ((z - az) * i) / n, ring)))) return false;
      return true;
    },
  };
}
