// The places on the campus worth going to, where to stand to see each, and the tour through them.

/**
 * `inside`: [building, floor, x, z, degrees, and how far up one looks]; `stop`: a stop of the walk through
 * (src/route.js). Degrees: 0 faces north, 90 west. `by`: the building a place outdoors is listed with.
 * `photo`: from public/life/photos, with its `credit`; `view`: a picture of the map itself, from
 * public/life/views. `pin`: its name on the map, always or only from near.
 */
const COMMONS = (file, by, lic = 'CC BY-SA 4.0') => ({ by, lic, src: `https://commons.wikimedia.org/wiki/File:${file}` });

export const PLACES = {
  gate: { name: 'Dublin Road Gate', where: 'The main entrance to the campus', stop: 0, at: [16.4, 154.2], by: 'main', photo: 'gate', credit: COMMONS('TUS_Athlone_Main_Campus_Entrance,_2022-12-20.jpg', '瑞丽江的河水'), pin: true },
  front: { name: 'Main Building', where: 'The front entrance', stop: 1, at: [-17.4, 100.2], by: 'main', photo: 'main', credit: COMMONS('TUS_Athlone_Main_Institute_Building_Entrance,_2022-12-20.jpg', '瑞丽江的河水') },
  foyer: { name: 'Main Foyer', where: 'Main Building', inside: ['main', 0, -11.04, 70.46, 142], view: 'foyer' },
  theatre: { name: 'Douglas Hyde Theatre', where: 'Main Building', inside: ['main', 0, -19.3, 82.4, 70], view: 'theatre', pin: true },
  canteen: { name: 'Student Canteen', where: 'Main Building', inside: ['main', 0, 9.76, 67.77, 66], view: 'canteen', pin: true },
  library: { name: 'Library', where: 'Main Building', inside: ['main', 0, -36.5, 56.5, 30], view: 'library', pin: true },
  earl: { name: 'Earl of Ross', where: 'Main Building', inside: ['main', 0, 46.17, 71.75, 32], view: 'earl', pin: 'near' },

  engineering: { name: 'Engineering Building', where: 'From the path', stop: 4, at: [-79.5, -62.4], by: 'engineering', photo: 'engineering', credit: COMMONS('TUS_Athlone_Engineering_&_Science_Building,_2022-12-20.jpg', '瑞丽江的河水') },
  hall: { name: 'Entrance Hall', where: 'Engineering Building', inside: ['engineering', 0, -103.14, -112.95, -108], view: 'hall', pin: 'near' },
  atrium: { name: 'Atrium U', where: 'Engineering Building', inside: ['engineering', 0, -96.25, -74.95, 90], view: 'atrium', pin: 'near' },
  makers: { name: 'Makerspace', where: 'U104, Engineering Building', inside: ['engineering', 0, -102.09, -66.56, 180], view: 'makers', pin: 'near' },
  labs: { name: 'Electronics Lab', where: 'V206, Engineering Building', inside: ['engineering', 1, -121.1, -87.22, 136], view: 'labs', pin: 'near' },

  track: { name: 'Indoor Athletics Track', where: 'International Arena', inside: ['arena', 1, 79.08, -14.71, 70, -12], at: [34.8, -31.6], photo: 'track', credit: COMMONS('Athlone_IT.jpg', 'Sliothar'), pin: true },
  foyerArena: { name: 'Arena Foyer', where: 'International Arena', inside: ['arena', 0, 112.1, -4.44, -56], view: 'arena-foyer', pin: 'near' },
};

/** The tour, from the gate round the three buildings. */
export const TOUR = ['gate', 'front', 'foyer', 'theatre', 'canteen', 'library', 'engineering', 'hall', 'atrium', 'makers', 'labs', 'track', 'foyerArena'];
