// Jumping while walking: tap Space for a 1 m hop, hold it for a second hop at the top (a double jump, 2 m).
// update(dt) returns how far above the ground the walker is now, in metres. Upstream candidate.

const GRAVITY = 25; // metres a second, per second
const HOP = Math.sqrt(2 * GRAVITY * 1); // take-off speed for a 1 m hop; two hops reach 2 m

export function createJump({ cap = Infinity } = {}) {
  let h = 0, vy = 0, air = false, doubled = false, down = false;
  return {
    /** Space went down: take off, if on the ground. */
    press() {
      if (air) return;
      vy = HOP; air = true; doubled = false;
    },
    /** Whether Space is held now. Held through the top of the first hop gives the second. */
    set held(v) { down = v; },
    update(dt) {
      if (!air) return 0;
      if (down && !doubled && vy <= 0) { vy = HOP; doubled = true; }
      h += vy * dt - 0.5 * GRAVITY * dt * dt; // exact for steady gravity, so the hop is 1 m at any frame rate
      vy -= GRAVITY * dt;
      if (h > cap) { h = cap; if (vy > 0) vy = 0; } // a ceiling overhead
      if (h <= 0) { h = 0; vy = 0; air = false; }
      return h;
    },
    reset() { h = 0; vy = 0; air = false; doubled = false; },
  };
}
