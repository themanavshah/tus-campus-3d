// The places of the weekend and where to stand to see each, the tour through
// them, and the schedule that leads to them.

/**
 * `inside`: [building, floor, x, z, degrees]; `walk`: [x, z, degrees] on foot outdoors, or `stop`, a stop of the walk
 * through. Degrees: 0 faces north, 90 west. `photo`: from public/hackathlone/photos. `pin`: its
 * name on the map, always or only from near.
 */
export const PLACES = {
  gate: { name: 'Dublin Road Gate', where: 'Front lawn', stop: 0, at: [29.7, 134.4], pin: true },
  registration: { name: 'Registration Check-in', where: 'Main Building front hall', inside: ['main', 0, -11.04, 70.46, 142], at: [-15.8, 73.9], photo: 'registration', pin: true },
  theatre: { name: 'Douglas Hyde Theatre', where: 'Main Building', inside: ['main', 0, -19.3, 82.4, 70], photo: 'ceremony', pin: true },
  stage: { name: 'Douglas Hyde Theatre', where: 'Main Building', inside: ['main', 0, -30, 76, -110], photo: 'finals' },
  canteen: { name: 'Student Canteen', where: 'Main Building', inside: ['main', 0, 18.4, 74.9, 62], photo: 'canteen', pin: true },
  desk: { name: 'Control Desk', where: 'Engineering Building atrium', inside: ['engineering', 0, -103.14, -112.95, -108], at: [-96.9, -111.6], photo: 'control', pin: true },
  atriumU: { name: 'Atrium U', where: 'Engineering Building', inside: ['engineering', 0, -96.25, -74.95, 90], photo: 'atrium', pin: 'near' },
  atriumY: { name: 'Atrium Y', where: 'Engineering Building', inside: ['engineering', 0, -114.42, -150.32, -90], photo: 'atrium2', pin: 'near' },
  mentors: { name: 'Mentor Room', where: 'X203, Engineering Building', inside: ['engineering', 1, -99.99, -116.33, -17], photo: 'coffee', pin: 'near' },
  makers: { name: 'Makerspace', where: 'U104, Engineering Building', inside: ['engineering', 0, -102.09, -66.56, 180], photo: 'maker', pin: 'near' },
  labs: { name: 'Electronics Lab', where: 'V206, Engineering Building', inside: ['engineering', 1, -121.1, -87.22, 136], photo: 'labs', pin: 'near' },
  beds: { name: 'Sleeping Area', where: 'Y305, Engineering Building', inside: ['engineering', 2, -102.74, -139.15, -112], photo: 'sleep', pin: 'near' },
  truck: { name: 'Food Truck', where: 'Engineering Building', walk: [-91.6, -153, -3], at: [-91.7, -169.6], photo: 'truck', pin: true },
  finals: { name: 'Earl of Ross', where: 'Main Building', inside: ['main', 0, 46.17, 71.75, 32], photo: 'crowd', pin: 'near' },
  arena: { name: 'HackAthlone Arena', where: 'TUS International Arena', inside: ['arena', 0, 47, -16, 20], photo: 'build', pin: true },
};

/** The tour: the weekend in order. */
export const TOUR = [
  { at: 'gate', title: 'Dublin Road Gate', when: 'Friday' },
  { at: 'registration', title: 'Registration Check-in', when: 'Friday 16:00' },
  { at: 'theatre', title: 'Opening Ceremony', when: 'Friday 18:00', night: true },
  { at: 'desk', title: 'Overnight Coffee', when: 'Friday 23:59', night: true },
  { at: 'beds', title: 'Sleeping Area', when: 'Friday night', night: true },
  { at: 'canteen', title: 'Breakfast', when: 'Saturday 08:00' },
  { at: 'atriumU', title: 'Project Work Begins', when: 'Saturday 09:00' },
  { at: 'mentors', title: 'Mentor Slot 1', when: 'Saturday 09:00' },
  { at: 'makers', title: 'Makerspace', when: 'Saturday' },
  { at: 'labs', title: 'Electronics Lab', when: 'Saturday' },
  { at: 'truck', title: 'Sunday Brunch', when: 'Sunday 10:30' },
  { at: 'finals', title: 'Final Presentations', when: 'Sunday 11:30' },
  { at: 'stage', title: 'Closing Talk and Awards', when: 'Sunday 17:30', night: true },
  { at: 'arena', title: 'HackAthlone Arena', when: '2027' },
];

/** The weekend by day. `night`: after dark in November. */
export const WEEKEND = [
  ['Friday', [
    ['16:00', 'Registration Check-in', 'registration'],
    ['18:00', 'Opening Ceremony and HACK101', 'theatre', true],
    ['19:20', 'Pitch-Fest', 'stage', true],
    ['23:59', 'Overnight Coffee', 'desk', true],
  ]],
  ['Saturday', [
    ['08:00', 'Breakfast', 'canteen'],
    ['09:00', 'Project Work Begins', 'atriumU'],
    ['09:00', 'Mentor Slot 1', 'mentors'],
    ['13:00', 'Lunch', 'canteen'],
    ['23:59', 'Overnight Coffee and Tea', 'desk', true],
  ]],
  ['Sunday', [
    ['10:30', 'Sunday Brunch', 'truck'],
    ['11:30', 'Final Presentations', 'finals'],
    ['17:30', 'Closing Talk and Awards', 'stage', true],
  ]],
];
