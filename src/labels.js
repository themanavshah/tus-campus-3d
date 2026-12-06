// DOM labels pinned to points in the 3D scene, with a simple declutter pass:
// the heaviest labels are placed first and anything that would overlap one
// already placed is hidden.

import * as THREE from 'three';

const ICONS = {
  stairs: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19h4v-4h4v-4h4V7h4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  lift: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M9.5 10.5 12 7.5l2.5 3M9.5 13.5l2.5 3 2.5-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

export class Labels {
  constructor(container, camera) {
    this.container = container;
    this.camera = camera;
    this.items = [];
    this.dirty = true;
    this.lastMatrix = new THREE.Matrix4();
    this.v = new THREE.Vector3();
    this.enabled = true;
  }

  /**
   * items: [{ kind, text, x, y, z, weight, icon?, html?, onClick?, size? (metres across, for hiding small rooms),
   *   test? (shown only while it returns true), free? (never hidden for overlapping another label),
   *   lift? (pixels it may move up the screen to get clear of a label already placed, before it is hidden instead),
   *   keep? (returns { left, top, right, bottom, always }: the label is moved to stay inside those screen margins,
   *     and with `always` it waits at the edge of the screen even when its point is out of view) }]
   */
  set(items) {
    this.container.replaceChildren();
    this.items = items.map((item) => {
      const el = document.createElement(item.onClick ? 'button' : 'div');
      el.className = `label label-${item.kind}`;
      if (item.icon) el.innerHTML = ICONS[item.icon] || '';
      else if (item.html) el.innerHTML = item.html; // our own markup only, never text from the data
      else el.textContent = item.text;
      if (item.icon) el.title = item.text;
      if (item.onClick) { el.type = 'button'; el.addEventListener('click', (e) => { e.stopPropagation(); item.onClick(item); }); }
      this.container.appendChild(el);
      return { ...item, el, shown: false };
    });
    // measure once
    for (const it of this.items) { it.w = it.el.offsetWidth; it.h = it.el.offsetHeight; }
    this.items.sort((a, b) => b.weight - a.weight);
    this.dirty = true;
  }

  setActive(test) {
    for (const it of this.items) it.el.classList.toggle('is-active', !!test(it));
    this.dirty = true;
  }

  update(width, height) {
    if (!this.dirty && this.lastMatrix.equals(this.camera.matrixWorldInverse)) return;
    this.lastMatrix.copy(this.camera.matrixWorldInverse);
    this.dirty = false;
    const placed = [];
    const pxPerMetreAt1 = height / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    for (const it of this.items) {
      let show = this.enabled;
      let sx = 0, sy = 0;
      if (show) {
        this.v.set(it.x, it.y, it.z);
        const dist = this.v.distanceTo(this.camera.position);
        this.v.project(this.camera);
        if (it.test && !it.test()) show = false;
        const keep = show && it.keep ? it.keep() : null;
        const inView = this.v.z > -1 && this.v.z < 1 && Math.abs(this.v.x) < 1.05 && Math.abs(this.v.y) < 1.05;
        if (show) show = inView || !!keep?.always;
        if (show) {
          sx = (this.v.x * 0.5 + 0.5) * width;
          sy = (-this.v.y * 0.5 + 0.5) * height;
          if (!inView && this.v.z >= 1) {
            // behind the camera: wait at the side of the screen the point is on
            this.v.set(it.x, it.y, it.z).applyMatrix4(this.camera.matrixWorldInverse);
            sx = this.v.x < 0 ? 0 : width;
            sy = height * 0.6;
          }
          if (keep) {
            sx = Math.max(keep.left + it.w / 2, Math.min(width - keep.right - it.w / 2, sx));
            sy = Math.max(keep.top + it.h / 2, Math.min(height - keep.bottom - it.h / 2, sy));
          }
          it.el.classList.toggle('is-away', !inView);
          const active = it.el.classList.contains('is-active');
          if (it.size && !active) {
            const px = (it.size * pxPerMetreAt1) / dist;
            if (it.w > px * 1.5 + 8) show = false;
          }
          if (it.maxDist && dist > it.maxDist && !active) show = false;
          if (show) {
            const box = [sx - it.w / 2 - 3, sy - it.h / 2 - 2, sx + it.w / 2 + 3, sy + it.h / 2 + 2];
            const hits = () => placed.some((p) => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1]);
            if (!active && !it.free && hits()) {
              let up = 0;
              while (up < (it.lift || 0) && hits()) { up += 8; box[1] -= 8; box[3] -= 8; }
              if (hits()) show = false; else sy -= up;
            }
            if (show) placed.push(box);
          }
        }
      }
      if (show) it.el.style.transform = `translate(${Math.round(sx - it.w / 2)}px, ${Math.round(sy - it.h / 2)}px)`;
      if (show !== it.shown) { it.el.style.visibility = show ? 'visible' : 'hidden'; it.shown = show; }
    }
  }
}
