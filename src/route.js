// The walk-through route. It starts at the Dublin Road gate, comes up the
// garden path to the Main Building's front door, crosses the west lawn, goes
// north past the Mary Ward Centre, out to the Engineering Building's east
// front and back, then along the Arena to the Main Building's entrance court.
//
// Every point lies on a footpath, a paved area or a zebra crossing traced in
// campus-ground-data.js; roads are only crossed at zebra crossings.
// `node scripts/check-route.mjs` checks this, and the clearances.
// Points are [x, z] in metres (x east, z south).

export const ROUTE = [
  // Dublin Road gate, up the hedged path
  [16.4, 154.2], [17.2, 151.8], [19.4, 146.4], [20.6, 142], [24.8, 138.4], [29.3, 135.7], [30.2, 132.6],
  // the garden path, west through the trees to the front door
  [28.4, 130.7], [24, 129], [20, 127.6], [8, 123.2], [0.9, 120.2], [-6, 116.6], [-10.6, 113], [-14.2, 108.6], [-16.6, 103.6], [-17.4, 100.2], [-17.8, 98],
  [-18.6, 95.2],
  // along the front of the building, past the round seat, to the path across the west lawn
  [-22, 92.9], [-30, 90.95], [-34, 89.9], [-37, 88.9], [-41, 88.1], [-45, 87], [-48.9, 86.9], [-50.4, 88.3], [-52, 88.7], [-53.8, 88.2], [-55.6, 87.2], [-57, 86.8],
  [-59.4, 83.6], [-63.2, 78.4], [-67.1, 73.2], [-70.4, 70.8], [-72.8, 69.4],
  // north on the footpath beside the entrance road, over the zebra crossing at the lower roundabout
  [-72.8, 66.6], [-71.8, 63], [-68.9, 53], [-65.2, 43], [-61.2, 34], [-56.6, 28.6], [-52.6, 24.8], [-51.6, 19.5], [-51.4, 14.4],
  // the footpath facing the Mary Ward Centre, to the zebra crossing at the upper roundabout
  [-50, 8.4], [-47.4, 1.6], [-44.6, -4.6], [-41.2, -9.8], [-37.6, -13.4], [-33.6, -15.9], [-30.6, -18.1], [-28, -20.5], [-25.8, -22.4],
  // north along the Arena's west end and up the wide path, then west on the pitch path to the Engineering corner
  [-25.3, -26.6], [-25.6, -32], [-25.7, -38], [-25.6, -44], [-26, -50], [-28.2, -56.8], [-33.4, -62.2], [-37.8, -65.6],
  [-43.7, -66.4], [-50, -66.6], [-56.6, -66.2], [-60.6, -62.8], [-64.6, -62.6], [-72, -62.5], [-79.5, -62.4],
  // up the Engineering east front to the entrance, turn, and back down
  [-83.4, -62.8], [-86.4, -65], [-88.3, -72], [-89.2, -86], [-89.5, -92], [-89.8, -97], [-89.9, -103], [-90.1, -108], [-90, -111.5],
  [-88.95, -113.2], [-87.7, -111.5], [-88.1, -107], [-88.2, -100], [-87.8, -92], [-87.7, -86], [-86.4, -82.6], [-84.6, -80.4],
  // east along the service track, then down the wide path to the Arena
  [-81, -78.6], [-70, -76.5], [-55, -74.8], [-47, -72.6], [-41.4, -71.4], [-37, -70.2], [-32.4, -65.4], [-28, -60.6], [-24.4, -55.6],
  [-23.6, -50], [-24.6, -45.2], [-25.5, -38], [-25.6, -32], [-25.1, -26.8],
  // round the Arena's south-west corner and along its south wall to the forecourt
  [-22.4, -18.4], [-18.2, -12.4], [-13, -6.8], [-2.6, -1.8], [6, -0.3], [12, -0.3], [26, -0.6], [40, 0], [47.5, 2.4], [52, 4.6], [57, 4.6], [64, 3.6],
  [72, 2.4], [84, 3.2], [94, 5], [103, 5.8], [108, 5.4], [112.2, 4],
  // back across the forecourt to its zebra crossing
  [108.4, 7], [104, 11], [99, 14.4], [94, 14.4], [86.5, 14.2], [82.4, 14.4], [80.9, 17.9], [80, 21.4],
  // along the kerb and down to the Main Building's entrance court
  [86.6, 24], [92.4, 25.8], [94.4, 29], [93.2, 35.3], [89.6, 49.3], [86.6, 57], [85.4, 60.6], [83.6, 62.6], [79, 64.4], [73.6, 69.6], [71, 76],
  [68.4, 81], [66.5, 84.6],
];

/** Named places along the route. `at` is the spot on the route, `look` what to face on arrival. */
export const STOPS = [
  { name: 'Dublin Road gate', at: [16.4, 154.2], look: [22, 138] },
  { name: 'Main Building front entrance', at: [-17.4, 100.2], look: [-15.6, 89] },
  { name: 'Library', at: [-63.2, 78.4], look: [-42, 58] },
  { name: 'Mary Ward Centre', at: [-47.4, 1.6], look: [-74, 8], building: 'maryward' },
  { name: 'Engineering Building', at: [-79.5, -62.4], look: [-105, -88] },
  { name: 'Engineering east entrance', at: [-89.5, -92], look: [-93, -103.2] },
  { name: 'International Arena', at: [-37, -70.2], look: [28, -38] },
  { name: 'International Arena entrance', at: [99, 14.4], look: [113, -3] },
  { name: 'Main Building reception', at: [66.5, 84.6], look: [52, 83] },
];

/**
 * Stretches where the real footpath runs between a kerb and a wall and is
 * narrower than the usual 2.5 m clearance from buildings. The route keeps to
 * the kerb side there; `clear` is the least distance from the wall allowed.
 */
export const NARROW = [
  { name: 'Arena south wall footpath', ring: [[-12, -9], [32, -9], [32, 2], [-12, 2]], clear: 1.5 },
  { name: 'Main Building north wing gable', ring: [[84, 24], [98, 24], [98, 60], [82, 60]], clear: 1.2 },
];
