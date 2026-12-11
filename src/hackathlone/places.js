// The places of each year and where to stand to see each, the tour through
// them, and the schedule that leads to them.

/**
 * `inside`: [building, floor, x, z, degrees, and how far up one looks]; `walk`: [x, z, degrees] on foot outdoors, or `stop`, a stop of the walk
 * through. Degrees: 0 faces north, 90 west. `by`: the building a place outdoors is listed with. `photo`: from
 * public/hackathlone/photos; `view`: a picture of the map itself, from public/hackathlone/views. `pin`: its name on
 * the map, always or only from near. `year`: there in that year only.
 */
export const PLACES = {
  gate: { name: 'Dublin Road Gate', where: 'Front lawn', stop: 0, at: [29.7, 134.4], pin: true },

  // the International Arena, where nearly everything is in the plan for 2027
  foyer: { year: 2027, name: 'Registration', where: 'International Arena foyer', inside: ['arena', 0, 112.1, -4.44, -56], at: [112, -9.6], view: 'registration', pin: true },
  hub: { year: 2027, name: 'Control Desks', where: 'International Arena', inside: ['arena', 0, 23.58, -31.04, -92], at: [34.7, -31.6], view: 'desks', pin: 'near' },
  tables: { year: 2027, name: 'Team Tables', where: 'International Arena', inside: ['arena', 1, 79.08, -14.71, 70, -12], at: [12, -38], view: 'tables', pin: true },
  platform: { year: 2027, name: 'Stage', where: 'International Arena', inside: ['arena', 0, 24.6, -3.85, -58], at: [35.8, -12], view: 'stage', pin: true },
  snacks: { year: 2027, name: 'Snacks and Partner Stands', where: 'First floor, International Arena', inside: ['arena', 1, 88.01, -23.22, -144], view: 'snacks', pin: 'near' },
  workshop: { year: 2027, name: 'Workshops', where: 'First floor, International Arena', inside: ['arena', 1, 96.49, -34.71, -60], at: [102, -39], view: 'workshops', pin: 'near' },
  mentoring: { year: 2027, name: 'Mentor Rooms', where: 'First floor, International Arena', inside: ['arena', 1, 97.05, -26.33, -140], at: [101.6, -18.6], view: 'mentors', pin: 'near' },
  operations: { year: 2027, name: 'Event Control Room', where: 'First floor, International Arena', inside: ['arena', 1, 89.2, -28.9, 70], at: [86.4, -30.2], view: 'control', pin: 'near' },
  aid: { year: 2027, name: 'First Aid', where: 'Ground floor, International Arena', inside: ['arena', 0, 92.86, -29.7, 85, -8], view: 'aid', pin: 'near' },

  desk: { year: 2026, name: 'Control Desk', where: 'Engineering Building atrium', inside: ['engineering', 0, -103.14, -112.95, -108], at: [-96.9, -111.6], photo: 'control', pin: true },
  lobby: { year: 2027, name: 'Control Desk', where: 'Engineering Building entrance', inside: ['engineering', 0, -93.59, -105.05, 124], at: [-96.8, -100.4], view: 'lobby', pin: true },
  atriumU: { year: 2026, name: 'Atrium U', where: 'Engineering Building', inside: ['engineering', 0, -96.25, -74.95, 90], photo: 'atrium', pin: 'near' },
  atriumY: { year: 2026, name: 'Atrium Y', where: 'Engineering Building', inside: ['engineering', 0, -114.42, -150.32, -90], photo: 'atrium2', pin: 'near' },
  mentors: { name: 'Mentor Room', where: 'X203, Engineering Building', inside: ['engineering', 1, -99.99, -116.33, -17], photo: 'coffee', pin: 'near' },
  makers: { name: 'Makerspace', where: 'U104, Engineering Building', inside: ['engineering', 0, -102.09, -66.56, 180], photo: 'maker', pin: 'near' },
  labs: { name: 'Electronics Lab', where: 'V206, Engineering Building', inside: ['engineering', 1, -121.1, -87.22, 136], photo: 'labs', pin: 'near' },
  beds: { name: 'Sleeping Area', where: 'Y305, Engineering Building', inside: ['engineering', 2, -102.74, -139.15, -112], photo: 'sleep', pin: 'near' },
  truck: { year: 2026, name: 'Food Truck', where: 'Engineering Building', by: 'engineering', walk: [-91.6, -153, -3], at: [-91.7, -169.6], photo: 'truck', pin: true },

  registration: { year: 2026, name: 'Registration Check-in', where: 'Main Building front hall', inside: ['main', 0, -11.04, 70.46, 142], at: [-15.8, 73.9], photo: 'registration', pin: true },
  theatre: { name: 'Douglas Hyde Theatre', where: 'Main Building', inside: ['main', 0, -19.3, 82.4, 70], photo: 'ceremony', pin: true },
  stage: { name: 'Douglas Hyde Theatre', where: 'Main Building', inside: ['main', 0, -30.6, 77.73, -110], photo: 'finals' },
  canteen: { name: 'Student Canteen', where: 'Main Building', inside: ['main', 0, 9.76, 67.77, 66], photo: 'canteen', pin: true },
  finals: { name: 'Earl of Ross', where: 'Main Building', inside: ['main', 0, 46.17, 71.75, 32], photo: 'crowd', pin: 'near' },
};

/** The tour of each year: 2026 is the weekend in order, 2027 the plan from place to place. */
export const TOURS = {
  2026: [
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
  ],
  2027: [
    { at: 'gate', title: 'Dublin Road Gate' },
    { at: 'foyer', title: 'Registration' },
    { at: 'tables', title: 'Team Tables' },
    { at: 'hub', title: 'Control Desks' },
    { at: 'platform', title: 'Stage' },
    { at: 'aid', title: 'First Aid' },
    { at: 'snacks', title: 'Snacks and Partner Stands' },
    { at: 'workshop', title: 'Workshops' },
    { at: 'mentoring', title: 'Mentor Rooms' },
    { at: 'operations', title: 'Event Control Room' },
    { at: 'lobby', title: 'Control Desk' },
    { at: 'makers', title: 'Makerspace' },
    { at: 'labs', title: 'Electronics Lab' },
    { at: 'beds', title: 'Sleeping Area', night: true },
    { at: 'canteen', title: 'Meals', when: 'Saturday and Sunday' },
    { at: 'theatre', title: 'Judging' },
    { at: 'finals', title: 'Judging' },
  ],
};

/** The weekend by day, for the years that have a schedule. `true`: after dark in November. */
export const WEEKENDS = {
  2026: [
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
  ],
};
