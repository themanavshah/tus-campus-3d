// Which rooms HackAthlone uses, what each is for and how it is furnished.
// `open` adds to the rooms that can already be walked into (src/inside.js).

// from the 2026 venue map
const WORK = ['U103', 'V103', 'V105', 'Z104', 'Z105', 'Y207'];
const COMPUTERS = ['U105', 'V203', 'W202', 'W203', 'X205', 'X206', 'Y202', 'Y203'];
const BENCHES = ['V206', 'V207', 'W207'];
const SLEEP = ['V305', 'V306', 'Y305', 'Y306'];
const all = (list, kind) => Object.fromEntries(list.map((n) => [n, kind]));
const named = (list, what) => Object.fromEntries(list.map((n) => [n, `${what} ${n}`]));

const FLOORS = {
  teams: '#cfc8bb', computers: '#5f7193', benches: '#c6ccd1', makers: '#c6ccd1', machines: '#aeb5bd',
  mentors: '#6b7f9f', pantry: '#ded2bd', beds: '#4a5872', games: '#39455f', control: '#ece8de', registration: '#ece8de', arenaDesk: '#ece8de', lobby: '#6b7f9f',
};

export const ROOMS = {
  engineering: {
    entranceFit: 'control',
    floors: FLOORS,
    open: {
      ...all(WORK, 'teams'), ...all(COMPUTERS, 'computers'), ...all(BENCHES, 'benches'), ...all(SLEEP, 'beds'),
      U104: 'makers', W106: 'machines', W108: 'machines', X203: 'mentors', W205: 'pantry', X207: 'games', V300: 'lobby',
    },
    tags: [{ j: 2, uv: [84, 15], n: 'Lobby', fit: 'lobby', open: true }], // the way to Y305 and Y306, unnamed on the map
    names: {
      ...named(WORK, 'Workspace'), ...named(COMPUTERS, 'Computer Lab'), ...named(SLEEP, 'Sleeping Area'),
      U104: 'Makerspace U104', U105: 'CAD Lab U105', V206: 'Electronics Lab V206', V207: 'Electronics Lab V207', W207: 'Soldering Lab W207',
      W106: 'CNC Workshop W106', W108: 'Mechanical Workshop W108', X203: 'Mentor Room X203', W205: 'Pantry W205', X207: 'Game Dev Lab X207', W00: 'Control Desk',
    },
  },
  main: {
    entranceFit: 'registration',
    floors: FLOORS,
    open: { C1164: 'hall' },
    names: { 'Main Building Foyer': 'Registration Check-in', C1164: 'Earl of Ross' },
  },
  arena: {
    floors: FLOORS,
    bareTrack: true,
    names: { 'Indoor Athletics Track': 'HackAthlone Arena' },
    tags: [{ j: 0, uv: [75, 30], n: 'Entrance Foyer', fit: 'arenaDesk' }, { j: 1, uv: [61.65, 24.35], n: 'Warm Up Track', open: true }],
  },
};

/** Rooms with their own printed sign at the door, and the picture of it. */
export const signFor = (room) => ([...WORK, ...COMPUTERS, ...BENCHES, ...SLEEP, 'U104', 'W106', 'W108', 'X103', 'Y103', 'Y206', 'X203', 'W205', 'X207'].includes(room) ? `sign-${room}` : null);
