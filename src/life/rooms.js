// Which rooms are open to walk into beyond the map's own, what each is for and how it is furnished.
// `open` adds to the rooms that can already be walked into (src/inside.js). The uses come from the
// HackAthlone 2026 venue map, which named the labs and workshops of the Engineering Building; rooms
// it only gave a number are set out as classrooms. What a room is for also colours it on the plans.

const COMPUTERS = ['V203', 'W202', 'W203', 'X205', 'X206', 'Y202', 'Y203'];
const BENCHES = ['V206', 'V207', 'W207'];
const TEACHING = ['U103', 'V103', 'V105', 'Z104', 'Z105', 'Y207', 'V305', 'V306', 'Y305', 'Y306', 'X203', 'W205', 'X207'];
const all = (list, kind) => Object.fromEntries(list.map((n) => [n, kind]));

const FLOORS = { computers: '#5f7193', benches: '#c6ccd1', makers: '#c6ccd1', machines: '#aeb5bd', classroom: '#cfc8bb' };

export const ROOMS = {
  engineering: {
    floors: FLOORS,
    open: { ...all(COMPUTERS, 'computers'), U105: 'computers', ...all(BENCHES, 'benches'), ...all(TEACHING, 'classroom'), U104: 'makers', W106: 'machines', W108: 'machines', V300: true },
    // the way to Y305 and Y306, unnamed on the map
    tags: [{ j: 2, uv: [84, 15], n: 'Lobby', open: true }],
    names: {
      ...Object.fromEntries(COMPUTERS.map((n) => [n, `Computer Lab ${n}`])),
      U104: 'Makerspace U104', U105: 'CAD Lab U105', V206: 'Electronics Lab V206', V207: 'Electronics Lab V207', W207: 'Soldering Lab W207',
      W106: 'CNC Workshop W106', W108: 'Mechanical Workshop W108',
    },
  },
  main: {
    open: { C1164: 'hall' },
    names: { C1164: 'Earl of Ross' },
  },
};

/** What is open in a building beyond the map's own, or null. */
export const roomsOf = (id) => ROOMS[id] || null;

/** What a room is used for, for its colour on the plans: by the kind it is furnished as, or by its name. */
const USES = {
  teaching: { label: 'Teaching', hex: '#f2c879', kinds: ['classroom', 'hall', 'theatre'], names: ['Douglas Hyde Theatre', 'Earl of Ross', 'X103', 'Y103', 'Y206', 'Collaborative Learning Hub', 'Yellow Room', 'Orange Room', 'Blue Room', 'Pink Room', 'Pod 1', 'Pod 2', 'Pod 3', 'Pod 4', 'Pod 5', 'Pod 6'] },
  labs: { label: 'Labs and workshops', hex: '#8fb6ff', kinds: ['computers', 'benches', 'makers', 'machines'], names: ['Computer centre', 'Sports Science Lab', 'Bio Mechanics lab'] },
  library: { label: 'Library', hex: '#b7a6e3', kinds: ['library'], names: ['Library', 'Library Lobby', 'Library Reception', 'Archive and Special Collections'] },
  food: { label: 'Food and drink', hex: '#f4a582', kinds: ['canteen', 'cafe', 'tables'], names: ['Student Canteen', 'Café Barista', 'Café West', 'Staff Canteen'] },
  sport: { label: 'Sport', hex: '#88cfa3', kinds: ['track', 'warmup', 'gym'], names: ['Indoor Athletics Track', 'Warm Up Track', 'GYM', 'Group Exercise Studio', 'Indoor Cycling Studio', 'High Performance Training Room'] },
};
export const USE_LIST = Object.values(USES);
/** The use of a room on a building's plan, from what the building opens it as, or null. */
export function useOf(id, open, name) {
  if (!name) return null;
  const kind = open?.[name];
  return USE_LIST.find((u) => u.names.includes(name) || (typeof kind === 'string' && u.kinds.includes(kind))) || null;
}
