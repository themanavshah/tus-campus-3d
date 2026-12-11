// Which rooms HackAthlone uses, what each is for and how it is furnished.
// `open` adds to the rooms that can already be walked into (src/inside.js).
// `zones`: places with no room of their own on the map: the part of floor `j` from u0 to u1 and v0 to v1
// in the building's axes, and the middle of it on the map.
// `2026`, `2027`: what is used, or is for something else, in that year only.
// 2027 is the plan on hackathlone.com/gen5: nearly all of it is in the Arena.

import { year } from './year.js';

// from the 2026 venue map
const WORK = ['U103', 'V103', 'V105', 'Z104', 'Z105', 'Y207'];
const COMPUTERS = ['U105', 'V203', 'W202', 'W203', 'X205', 'X206', 'Y202', 'Y203'];
const BENCHES = ['V206', 'V207', 'W207'];
const SLEEP = ['V305', 'V306', 'Y305', 'Y306'];
// from the plan for 2027; which studio is for which is not settled
const CHANGING_ROOMS = ['Male Changing Room', 'Female Changing Room', 'Team Changing Room 1', 'Team Changing Room 2', 'Team Changing Room 3', 'Team Changing Room 4'];
const CONTROL = ['Event Control Room', 'Timing Control Room'];
const MENTORS = ['High Performance Training Room', 'Indoor Cycling Studio'];
const WORKSHOPS = ['Sports Science Lab', 'Group Exercise Studio'];
const all = (list, kind) => Object.fromEntries(list.map((n) => [n, kind]));
const named = (list, what) => Object.fromEntries(list.map((n) => [n, `${what} ${n}`]));

const FLOORS = {
  teams: '#cfc8bb', computers: '#5f7193', benches: '#c6ccd1', makers: '#c6ccd1', machines: '#aeb5bd',
  mentors: '#6b7f9f', pantry: '#ded2bd', beds: '#4a5872', games: '#39455f', pizza: '#ece8de', welcome: '#ece8de', foyer: '#ece8de', lobby: '#6b7f9f',
  medical: '#dfe5e6', stores: '#b9bec4', changing: '#c9d5d8', control: '#39455f', workshop: '#5f7193',
};

export const ROOMS = {
  engineering: {
    floors: FLOORS,
    open: {
      ...all(WORK, 'teams'), ...all(COMPUTERS, 'computers'), ...all(BENCHES, 'benches'), ...all(SLEEP, 'beds'),
      U104: 'makers', W106: 'machines', W108: 'machines', X203: 'mentors', W205: 'pantry', X207: 'games', V300: 'lobby',
    },
    tags: [{ j: 2, uv: [84, 15], n: 'Lobby', fit: 'lobby', open: true }], // the way to Y305 and Y306, unnamed on the map
    names: {
      ...named(WORK, 'Workspace'), ...named(COMPUTERS, 'Computer Lab'), ...named(SLEEP, 'Sleeping Area'),
      U104: 'Makerspace U104', U105: 'CAD Lab U105', V206: 'Electronics Lab V206', V207: 'Electronics Lab V207', W207: 'Soldering Lab W207',
      W106: 'CNC Workshop W106', W108: 'Mechanical Workshop W108', X203: 'Mentor Room X203', W205: 'Pantry W205', X207: 'Game Dev Lab X207',
    },
    2026: { entranceFit: 'pizza', zones: [{ j: 0, uv: [50.9, 57.8, 0, 11], at: [-96.9, -111.6], n: 'Control Desk' }] },
    2027: { entranceFit: 'welcome', zones: [{ j: 0, uv: [38.7, 47.4, 2.6, 6], at: [-96.8, -100.4], n: 'Control Desk' }] },
  },
  main: {
    floors: FLOORS,
    open: { C1164: 'hall' },
    names: { C1164: 'Earl of Ross' },
    2026: { zones: [{ j: 0, uv: [-16.2, -5.1, -15.2, -4.2], at: [-15.8, 73.9], n: 'Registration Check-in' }] },
  },
  arena: {
    2027: {
      floors: FLOORS,
      bareTrack: true,
      open: {
        'Medical Room': 'medical', 'Store Room': 'stores',
        ...all(CHANGING_ROOMS, 'changing'), ...all(CONTROL, 'control'), ...all(MENTORS, 'mentors'), ...all(WORKSHOPS, 'workshop'),
      },
      names: {
        'Indoor Athletics Track': 'HackAthlone Arena', 'Medical Room': 'First Aid', 'Store Room': 'Stores', Mezzanine: 'Snacks and Partner Stands', Foyer: 'Snacks and Drinks',
        ...Object.fromEntries(MENTORS.map((n) => [n, `Mentor Room, ${n}`])), ...Object.fromEntries(WORKSHOPS.map((n) => [n, `Workshops, ${n}`])),
      },
      closed: [[0, 86.24, -26.23]], // the other, smaller Store Room
      tags: [{ j: 0, uv: [75, 30], n: 'Entrance Foyer', fit: 'foyer' }, { j: 1, uv: [61.65, 24.35], n: 'Warm Up Track', open: true }],
      zones: [
        { j: 0, uv: [68, 94, 26, 34.9], at: [112, -9.6], n: 'Registration' },
        { j: 0, uv: [-4.4, 13.6, -7.8, 10.2], at: [34.7, -31.6], n: 'Control Desks' },
        { j: 0, uv: [-3, 12.2, 17, 25.6], at: [35.8, -12], n: 'Stage' },
        { j: 0, uv: [-38, 47, -22, 24.4], at: [12, -38], n: 'Team Tables' },
      ],
    },
  },
};

/** How a building is used in the year on show, or null when it is not. */
export function roomsOf(id) {
  const rooms = ROOMS[id], own = rooms?.[year];
  if (!rooms || !(own || rooms.open)) return null;
  return { ...rooms, ...own, open: { ...rooms.open, ...own?.open }, names: { ...rooms.names, ...own?.names } };
}
/** The buildings whose inside is not the same from year to year. */
export const CHANGING = Object.keys(ROOMS).filter((id) => ROOMS[id][2026] || ROOMS[id][2027]);

/** Rooms with their own printed sign at the door, and the picture of it. */
const SIGNS = Object.fromEntries([...WORK, ...COMPUTERS, ...BENCHES, ...SLEEP, 'U104', 'W106', 'W108', 'X103', 'Y103', 'Y206', 'X203', 'W205', 'X207'].map((n) => [n, `sign-${n}`]));
Object.assign(SIGNS, all(CHANGING_ROOMS, 'door-showers'), all(CONTROL, 'door-control'), all(MENTORS, 'door-mentors'), all(WORKSHOPS, 'door-workshops'), { 'Medical Room': 'door-aid', 'Store Room': 'door-stores' });
export const signFor = (room) => SIGNS[room] || null;
