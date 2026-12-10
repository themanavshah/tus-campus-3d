// The college grounds, traced from aerial imagery at about 1 m accuracy.
// Scene metres: x east, z south (the same frame as campus.json). Everything is
// drawn on a flat map; the app lays it over the terrain afterwards.
//
// What is traced from the imagery: carriageways, junctions, the two mini
// roundabouts, zebra crossings, footpaths, plazas, car parks, lawn trees,
// hedges and the pitch fence. What is assumed is marked "assumed" below.

/** Inside this outline the OpenStreetMap roads, paths, car parks and lawns are replaced by the tracing. */
export const CORE = [
  [-241, -186], [214, -186], [214, 62], [168.6, 62], [163.6, 77.4], [158.6, 94], [132.6, 86], [128.6, 83], [125, 82], [125, 150], [62, 150], [60, 169.5], [48, 165.5], [12, 151],
  [-30, 134], [-48, 128], [-74, 118], [-92, 112], [-100, 109], [-100, 62], [-118, 62], [-118, 48], [-152, 48],
  [-152, -40], [-200, -40], [-200, -95], [-241, -95],
];

/** Carriageways: centre line and width. Junctions are closed by the overlap. */
export const ROADS = [
  // the loop road: north of Engineering, down its west side, east past the plaza to the upper roundabout
  { id: 'loop', w: 6.4, line: true, p: [[-89.5, -176.5], [-140, -176.5], [-149, -175.3], [-153.6, -171], [-155.1, -162], [-155.1, -60], [-153.6, -53.2], [-149.5, -48.8], [-143, -47.2], [-120, -47.2], [-100, -47.8], [-90, -48.8], [-83, -50.6], [-75, -53.6], [-69.3, -56.2], [-63, -57.8], [-52, -58], [-46, -56.6], [-41.2, -52.6], [-38.2, -46], [-36.8, -38], [-37.3, -28]] },
  // upper roundabout to lower roundabout, past the Mary Ward Centre
  { id: 'maryward', w: 6.4, line: true, p: [[-37.3, -28], [-40.6, -23], [-44.4, -18], [-48.4, -13.5], [-51.3, -6.6], [-54.2, 0.2], [-56.2, 7.1], [-57, 14], [-57.2, 20.7]] },
  // lower roundabout to the Dublin Road
  { id: 'entrance', w: 6.6, line: true, p: [[-57.2, 20.7], [-61.8, 25.5], [-66, 31.5], [-70.4, 38], [-73, 43.5], [-75.2, 50], [-76.6, 55.5], [-77.8, 62], [-78.2, 68], [-78.6, 82], [-78.3, 97.5], [-79.8, 105.5], [-82.6, 115], [-84.6, 121]] },
  // upper roundabout east along the Arena to the junction by its entrance
  { id: 'arena', w: 6.4, line: true, p: [[-37.3, -28], [-33.8, -22.6], [-30.8, -18.3], [-23.6, -8.5], [-13.9, -1.4], [-2.3, 2.7], [8.4, 3.6], [26.2, 3.5], [40, 6.8], [57.8, 11.3], [77.4, 17], [89.8, 20.2], [100.5, 22]] },
  // east from the Arena junction to University Road
  { id: 'east', w: 6.4, line: true, p: [[100.5, 22], [106, 16.2], [111.2, 10], [116.5, 6], [124, 4.4], [140.2, 7.6], [160.8, 13.8], [171.7, 17.2], [187.5, 22.3], [204.6, 26.6], [217, 30.5]] },
  // south from the Arena junction, round the lawn, up beside the McCormack Building
  { id: 'court', w: 6, p: [[100.5, 22], [98.7, 27.3], [97, 36.2], [93.4, 50.4], [89.8, 60], [88.6, 68], [90, 73.2], [95, 75.6], [108, 75.8], [112.6, 73], [114.4, 64], [116.6, 52], [120.6, 37], [124.4, 23.5], [126, 14]] },
  // south between the Main Building and the McCormack Building to the lower car parks
  { id: 'south', w: 5.5, p: [[112.6, 73.5], [115.6, 84], [116.4, 95], [113, 108], [108.5, 124], [104, 140], [101.5, 152]] },
  // the lane in front of the Main Building
  { id: 'front', w: 5.5, p: [[-78.3, 96.5], [-66, 99.6], [-55.5, 102.6], [-45, 106.5], [-31, 111.6], [-22.5, 114.6]] },
  // the car park mouth east of the lower roundabout
  { id: 'carpark-mouth', w: 6, p: [[-57.2, 20.7], [-51, 19.4], [-44, 17.5]] },
  // the service lane south of Applied Polymer Technologies
  { id: 'polymer-lane', w: 5, p: [[-155.1, -46.6], [-175, -46.8], [-198, -47]] },
];

/** Asphalt that is not a simple road: car parks, lay-bys, yards. */
export const ASPHALT = [
  // west car park (north of Applied Polymer Technologies)
  [[-241, -148.5], [-160, -148.5], [-157.6, -103.6], [-171.6, -103.6], [-172, -108.6], [-186.4, -108.6], [-186.4, -103.4], [-200.5, -103.4], [-206, -110], [-206, -119], [-241, -119]],
  // yard south of Applied Polymer Technologies
  [[-198.5, -59.2], [-174.2, -60.4], [-174.2, -49.6], [-157.5, -49.6], [-157.5, -44], [-198.5, -44.4]],
  // lay-by with marked bays on the south side of the loop road, by the plaza
  [[-99.5, -45.6], [-83.4, -48], [-82.6, -43], [-98.8, -40.4]],
  // car park east of the Mary Ward road, against the Main Building's north wall
  [[-49.4, 12.5], [-46, 6], [-43.6, 0], [-41.6, -8.6], [-30, -6.5], [-18.5, 2.4], [-14.5, 5], [-14.2, 13.6], [-4.6, 13.4], [-1.2, 27.6], [1.6, 36.4], [-6, 39.2], [-19, 34.4], [-44.5, 25.6], [-50, 23.6]],
  // parallel bays on the south side of the Arena road
  [[-12.5, 2.6], [-2.6, 6], [8, 6.8], [31, 6.7], [31, 9.3], [8, 9.5], [-3.4, 8.7], [-13.6, 5]],
  // bays north and south of the Arena road by the Arena's east block
  [[40, -0.4], [52.6, 0.7], [52.4, 6.4], [42.7, 4], [40, 3.4]],
  [[40, 9.6], [53.3, 13.4], [75.6, 19.2], [74.2, 24.6], [52, 18.6], [38.6, 14.6]],
  // McCormack Building car park
  [[117, 9.4], [140, 11.6], [160, 17.6], [171.2, 21], [173.6, 31], [172, 50], [168.2, 51.6], [154.2, 46.6], [157, 38.8], [154.3, 37.6], [156.3, 31.4], [135.6, 25], [134.4, 22.6], [131, 20.8], [128, 23.2], [122, 24.5], [118, 23.5], [119, 14]],
  // the marked bays between the two arms of the court road
  [[121.8, 24.8], [110.9, 58.2], [106, 56.6], [116.9, 23.2]],
  // bays against the Main Building's south-east block
  [[84.6, 77], [110, 78], [110, 87.6], [86, 80]],
  // car park in front of the Main Building (by the drum)
  [[-48.4, 103.6], [-46.6, 90], [-41, 87.8], [-21, 94.6], [-12.6, 98.6], [-11.6, 105], [-16, 112.6], [-21, 117], [-31, 114]],
  // bays along the south side of the front lane
  [[-52.6, 105.4], [-29.4, 113.8], [-31.2, 118.7], [-54.3, 110.4]],
  // drop-off west of the entrance road, by the Mary Ward Centre
  [[-98.3, 56.2], [-89, 58.8], [-81.4, 60.2], [-77.6, 61.2], [-78, 66], [-80.6, 65], [-90, 64], [-98.3, 62.4]],
  // marked bay on the west side of the entrance road, below the lower roundabout
  [[-65.9, 25.6], [-67.9, 24.3], [-74.3, 33.6], [-72.3, 34.9]],
];

/** Loose gravel yards. */
export const GRAVEL = [
  [[-189, -170], [-160.5, -170], [-160, -148.5], [-189, -148.5]],
];

/** Worn tarmac service tracks: no kerbs, no markings. */
export const TRACKS = [
  // from the Engineering apron along the south end of the pitches, to the wide path by the Arena
  { w: 6, p: [[-85.4, -79.4], [-70, -76.5], [-55, -74.8], [-47, -72.6], [-41.4, -71.4]] },
];

export const ROUNDABOUTS = [
  { at: [-37.3, -28], r: 7.4, island: 1.9 },
  { at: [-57.2, 20.7], r: 6, island: 1.9 },
];

/** Zebra crossings: centre, the road's direction there, the road width crossed and the crossing's width. All are seen in the imagery. */
export const ZEBRAS = [
  { at: [-62.2, -57.7], dir: [1, -0.02], w: 6.4, l: 3 }, // loop road, plaza to the pitch path
  { at: [-80.8, -51.6], dir: [0.94, -0.34], w: 6.4, l: 2.6 }, // loop road, by the Engineering corner
  { at: [-30.6, -18.1], dir: [0.57, 0.82], w: 6.4, l: 3 }, // Arena road at the upper roundabout
  { at: [8.4, 3.6], dir: [1, 0.02], w: 6.4, l: 3 }, // Arena road, to the Main Building yard
  { at: [80.9, 17.9], dir: [0.96, 0.27], w: 6.4, l: 3.2 }, // Arena forecourt
  { at: [187.5, 22.3], dir: [0.96, 0.29], w: 6.4, l: 3 }, // east road by the track
  { at: [-51.6, 19.5], dir: [0.98, -0.2], w: 9, l: 2.6 }, // car park mouth at the lower roundabout
  { at: [-55.5, 102.6], dir: [0.95, 0.31], w: 5.5, l: 3 }, // front lane, to the Dublin Road steps
];

/** Speed ramps: a band across the road. */
export const RAMPS = [
  { at: [-96.4, -47.9], dir: [1, -0.04], w: 6.4, l: 3 },
];

/** Footpaths: centre line and width. `paved` ones are laid in the same slabs as the plazas. */
export const FOOTPATHS = [
  // Engineering: the north side of the loop road, from the west corner to the crossing at the south-east corner
  { w: 2.6, p: [[-152, -51.8], [-140, -51.9], [-120, -51.9], [-100, -52.4], [-91, -53.2], [-85.6, -54.8], [-82.4, -56]] },
  // west side of the loop road, along the west car park (broken at its two aisles)
  { w: 2, p: [[-159.5, -148.4], [-159.3, -143.8]] },
  { w: 2, p: [[-159, -135.2], [-158.7, -126.2]] },
  { w: 2, p: [[-158.3, -116], [-157.9, -103.8]] },
  // the pitch path: Engineering's south-east corner east to the service track
  { w: 3, paved: true, p: [[-79, -62.4], [-64.6, -62.6], [-60.4, -62.8], [-57.6, -66], [-50, -66.6], [-43.7, -66.4], [-36.4, -66]] },
  // the path along the Arena's west end, from the wide apron down to the roundabout crossing
  { w: 3.2, p: [[-24.1, -45], [-24.4, -38], [-24.2, -32], [-23.9, -26.4], [-23.8, -23.2]] },
  // Arena: from the roundabout crossing round the south-west corner and along the south wall to the forecourt
  { w: 2.2, p: [[-28, -20.6], [-23.4, -23.6]] },
  { w: 2.4, p: [[-23.9, -26.6], [-21.6, -18], [-12.2, -6.9], [-2, -2.5], [8.4, -0.85], [26, -1.1], [40, -0.6]] },
  // east footpath of the Mary Ward road, roundabout to roundabout
  { w: 2.2, p: [[-33.4, -15.8], [-37.6, -13.4], [-41.2, -9.8], [-44.6, -4.6], [-47.4, 1.6], [-50, 8.4], [-51, 14.8]] },
  // east side of the entrance road, the lower roundabout down to the diagonal path
  { w: 2.2, p: [[-52.2, 24.4], [-56.6, 28.6], [-61.2, 34], [-65.2, 43], [-68.6, 53], [-71.6, 63], [-73.2, 69.4]] },
  // the diagonal across the Main Building's west lawn, to the front lane crossing
  { w: 2.4, p: [[-73.6, 69.2], [-67.1, 73.2], [-59.4, 83.6], [-51.5, 94.1], [-53.4, 99.4]] },
  { w: 2.2, p: [[-56.8, 87], [-54.6, 86.2]] },
  // from the round seat to the forecourt at the front door (seen as far as the seat; the last 8 m are assumed)
  { w: 2.2, assumed: true, p: [[-49.4, 85.6], [-45, 86.8], [-41.2, 88.6]] },
  // to the door in the Main Building's west wall
  { w: 2.4, p: [[-66.6, 46.6], [-60.4, 45.4]] },
  // west side of the entrance road, the drop-off down to the Dublin Road
  { w: 2.2, p: [[-83, 66.2], [-82.6, 80], [-82.4, 96], [-84.4, 104.4], [-87.2, 110.6]] },
  // from the front lane crossing to the Dublin Road steps
  { w: 2.2, p: [[-57.4, 105.8], [-60.6, 108.4], [-66, 110.4]] },
  // the garden path: Dublin Road gate, through the trees, to the Main Building's front door, in dark brick
  { w: 2.2, brick: true, p: [[16.2, 154.8], [17, 152.4], [19.4, 146.4], [20.6, 142], [24.8, 138.4], [29.3, 135.7], [30.9, 131.4]] },
  { w: 2.2, brick: true, p: [[30.9, 131.4], [20, 127.6], [8, 123.2], [0.9, 120.2], [-6, 116.6], [-10.6, 113], [-14.2, 108.6], [-16.6, 103.6], [-17.8, 97.6]] },
  // the same path on to the east, towards the McCormack Building
  { w: 2, p: [[30.9, 131.4], [38.3, 133.8], [52, 139], [67.2, 144.6], [72.9, 146.3], [84.4, 144.1], [95, 145.7]] },
  // Main Building yard path from the Arena road crossing
  { w: 2.4, p: [[8.4, 7], [8, 12], [6, 20], [3.4, 28], [1.4, 34]] },
  // footpath on the north side of the east road, the Arena forecourt on towards the track
  { w: 2.2, p: [[121, 0.4], [131.3, 0.6], [142.9, 3.9], [160, 9.2], [172.6, 13.2], [186.6, 17.6], [205, 22.6], [217, 26.4]] },
  // from the Arena forecourt crossing along the kerb, then down the west side of the court road to the entrance court
  { w: 2.2, p: [[79.4, 22.6], [86.6, 24.4], [92.6, 26], [94.2, 29], [93, 35.3], [89.4, 49.3], [86.4, 57], [85.8, 60]] },
];

/** Concrete aprons (outlines), laid like the footpaths. */
export const CONCRETE = [
  // the wide path from the pitches down to the Arena's west door
  [[-42, -68.6], [-27.3, -54], [-26.5, -44.6], [-20.2, -44.6], [-20, -58], [-24, -62], [-29, -63.4], [-36.6, -73.6], [-41, -74.2]],
  // Engineering east front: from the wall out to the pitch edge, wide at the south end
  [[-91, -58], [-85.2, -59], [-85.2, -70.5], [-82, -70.5], [-85.5, -86], [-86.2, -110], [-87, -140], [-88, -172], [-88.05, -173.3], [-95.25, -173.3], [-95.2, -172], [-95, -166]], // reaching the road at the service gate
];

/** Paved plazas and forecourts (outlines). */
export const PAVING = [
  // the plaza between the loop road and the Mary Ward Centre: upper terrace
  [[-75, -50.2], [-69.3, -52.8], [-63, -54.4], [-59.5, -54.5], [-59.5, -37], [-75, -37]],
  // the plaza: the flight of steps down to the forecourt
  [[-61.4, -40], [-55.6, -40], [-55.6, -28], [-61.4, -28]],
  // the plaza: the ramps beside the steps
  [[-71, -37], [-61.4, -37], [-61.4, -19.6], [-71, -19.6]],
  // Mary Ward Centre forecourt, out to the road kerb
  [[-63, -28], [-48, -25.5], [-48.2, -19.4], [-52, -15], [-55, -7.6], [-59, -7], [-60.3, -13.8], [-63, -14.8]],
  // the walkway along the Mary Ward Centre's east face
  [[-60, -14], [-56.7, -12.6], [-76.7, 36.4], [-80, 35]],
  // the strip from the lay-by down to the terrace west of the Mary Ward Centre
  [[-87.2, -42.2], [-82.5, -42.9], [-82.5, -28], [-87.2, -28]],
  [[-104, -32], [-87, -32], [-87, -20.5], [-104, -20.5]],
  // the paving at the Mary Ward Centre's south-east door
  [[-80, 35], [-76.7, 36.4], [-76.3, 42.4], [-80.6, 43.6], [-83.2, 43.5], [-81, 38]],
  // the terrace at the Mary Ward Centre's south side, stepping down to the drop-off
  [[-98, 39], [-86.6, 47.2], [-87.8, 48.2], [-83.4, 57], [-82.8, 59.8], [-89, 58.6], [-98.3, 56]],
  // Engineering: the paved strip and corner pad at the south-east, down to the crossing
  [[-85.2, -70.5], [-81.9, -70.5], [-81.9, -59.6], [-85.2, -59]],
  [[-81.9, -64], [-77.5, -64], [-77.5, -57.4], [-81.9, -56.6]],
  // Arena forecourt
  [[40, -4.6], [51, -4.6], [52.6, 0.8], [62, 0.4], [63, -5.6], [77, -6.6], [86, -3.6], [99, -4.6], [100, 2.4], [110, 1.4], [109.6, -2.6], [120.6, -4.2], [121.2, 1], [115.4, 2.4], [109, 7], [103.2, 13.6], [98.6, 18.4], [90.4, 17], [78.2, 13.8], [58.6, 8.1], [52.5, 6.2], [40, 3.4]],
  // Main Building entrance court and the yard between its wings
  [[61.6, 57], [64.6, 54.8], [65.6, 51.3], [84.2, 58], [86.4, 60], [85.4, 68], [86.6, 74.6], [84, 75], [77.4, 72.7], [70.7, 90.6], [57.9, 86.1], [65.4, 66.7], [57, 62.9], [57.6, 60.6]],
  // paved apron of the drop-off (the L by the entrance road)
  [[-98.3, 62.6], [-90, 64.2], [-84, 65.2], [-83.6, 70], [-98.3, 67.6]],
];

/** Dark brick paving (outlines): the forecourt in front of the Main Building's drum and front door. */
export const BRICK = [
  [[-41, 87.8], [-33, 87.4], [-19.2, 89.4], [-15.2, 90.4], [-14, 94.4], [-9.8, 93.4], [-8.4, 97.6], [-12.6, 98.6], [-21, 94.6]],
];

/** Dark concrete slabs (outlines): the fountain garden on the path from the Dublin Road gate (Sahir's photos, 10 December 2026). */
export const SLABS = [[[16.59, 115.44], [1.87, 109.36], [-4.59, 125], [10.13, 131.08]]];

/** The square stone fountain in the garden: centre, side, turn (radians). */
export const FOUNTAINS = [{ at: [9.05, 116.74], s: 4.4, a: -2.75 }];

/** The stone crescent sculpture on its plinth, north of the path through the garden. */
export const SCULPTURES = [{ at: [-1.37, 124.5], a: -0.39 }]; // `a`: the turn that faces it to the path

/** Stone benches: from `a` to `b`. */
export const BENCHES = [{ a: [8.53, 128.7], b: [6.69, 127.94] }];

/** The round seat on the Main Building's west lawn. */
export const DISCS = [{ at: [-52, 85.7], r: 3.1 }];

/** Flights of steps: a line across each tread from `a` to `b`, repeated `n` times stepping by `step`. */
export const STEPS = [
  // the plaza's main flight, down to the Mary Ward forecourt
  { a: [-61, -39.4], b: [-56, -39.4], n: 12, step: [0, 0.66] },
  // the plaza's upper terrace (short flights on both walks; number of treads assumed)
  { a: [-74.6, -44.6], b: [-70.8, -44.6], n: 3, step: [0, 0.5] },
  { a: [-63.4, -47], b: [-59.9, -47], n: 3, step: [0, 0.5] },
  // Engineering south-east corner pad
  { a: [-81.5, -60.4], b: [-77.9, -60.4], n: 4, step: [0, 0.5] },
  // the pitch path, a short flight east of the corner pad (Sahir's review, 6 December 2026; number of treads assumed)
  { a: [-72.4, -64.0], b: [-72.4, -61.0], n: 5, step: [0.4, 0] },
  // Dublin Road steps
  { a: [-72.2, 111.4], b: [-66.2, 110.2], n: 6, step: [0.12, 0.7] },
  // Mary Ward south terrace
  { a: [-95.4, 53.6], b: [-89.4, 55], n: 3, step: [-0.2, 0.9] },
];

/** Raised planting beds (outline, wall height). */
export const PLANTERS = [
  { h: 0.45, p: [[-70.4, -48.6], [-64.2, -49.6], [-63.8, -38], [-69.6, -37.6]] }, // plaza, middle bed
  { h: 0.45, p: [[-82.4, -45.4], [-75, -46.8], [-74.4, -29.2], [-82.2, -28.6]] }, // plaza, west bed
  { h: 0.3, p: [[-70.4, -33.4], [-63.4, -33.4], [-63.4, -32.6], [-70.4, -32.6]] }, // between the ramps (assumed)
  { h: 0.3, p: [[-69, -26.6], [-62, -26.6], [-62, -25.8], [-69, -25.8]] },
  // between the Mary Ward walkway and the road
  { h: 0.3, p: [[-59, -7], [-55.4, -7.5], [-58, -0.9], [-60, 6], [-61, 12.4], [-63.4, 15], [-65.6, 20.7], [-68.4, 23.9], [-72.6, 30], [-74.07, 30], [-71.6, 24], [-66.7, 12], [-62.6, 2]] },
  { h: 0.3, p: [[-81.9, -64.2], [-62, -64.4], [-81.9, -69.6]] }, // Engineering south-east corner bed
  { h: 0.35, p: [[-87.6, 48], [-80.6, 43.8], [-76.9, 43.2], [-79, 50], [-80.6, 56.8], [-83, 57]] }, // Mary Ward south terrace
  { h: 0.35, p: [[-104, 46], [-98.6, 46], [-98.6, 53.5], [-104, 53.5]] },
  // west car park: the kerbed islands at the ends of the rows
  { h: 0.3, p: [[-236.3, -134.2], [-233, -134.2], [-233, -122.8], [-236.3, -122.8]] },
  { h: 0.3, p: [[-214.8, -134.2], [-211.5, -134.2], [-211.5, -122.8], [-214.8, -122.8]] },
  { h: 0.3, p: [[-205.6, -135.4], [-202.3, -135.4], [-202.3, -123.8], [-205.6, -123.8]] },
  { h: 0.3, p: [[-201.8, -116], [-199, -116], [-199, -106.8], [-201.8, -106.8]] },
  { h: 0.35, p: [[-30.6, 97], [-27.8, 97.2], [-28.6, 108.4], [-31.6, 108]] }, // front car park island
];

/** Rooms whose floor sits below the ground (the raked Douglas Hyde Theatre): the ground is cut away under them. */
export const SUNK = [{ building: 'main', floor: 0, space: 'Douglas Hyde Theatre' }];

/** Clipped hedges: centre line, width, height. */
export const HEDGES = [
  { w: 1.2, h: 1.4, p: [[15.7, 150.2], [17.45, 145.75], [18.77, 140.84], [23.6, 136.73], [27.35, 134.44]] }, // gate path, west side
  { w: 1.2, h: 1.4, p: [[19.5, 151.8], [21.35, 147.05], [22.43, 143.16], [26, 140.07], [29.45, 137.96]] }, // gate path, east side
  // on along the path to the Main Building's front door, both sides, open round the fountain garden
  { w: 1, h: 1.4, p: [[27.42, 128.23], [24.7, 127.28], [21.97, 126.33], [19.3, 125.37], [16.64, 124.4], [13.97, 123.42]] },
  { w: 1, h: 1.4, p: [[26.2, 131.72], [23.48, 130.77], [20.75, 129.82], [18.03, 128.85], [15.36, 127.87], [12.7, 126.89]] },
  { w: 1, h: 1.4, p: [[-1.69, 116.76], [-4.99, 115.05], [-8.31, 112.44], [-10.07, 110.73], [-12.64, 107.6], [-13.73, 105.3], [-14.33, 104.05]] },
  { w: 1, h: 1.4, p: [[-3.41, 120.04], [-7.01, 118.15], [-10.59, 115.36], [-12.93, 113.07], [-15.76, 109.6], [-17.07, 106.9], [-17.67, 105.65]] },
  { w: 1.2, h: 1, p: [[93.4, 60], [92.6, 67.6], [95, 71.6], [101, 72.6], [107.4, 71.6], [110, 67], [110.4, 60]] }, // lawn tip in the entrance court
  { w: 1.2, h: 1.2, p: [[74, 24.7], [84, 28.4], [91.6, 31.2]] }, // Main Building north wing, east end
];

/** Black metal railings (posts and two rails, 1.1 m). They run beside paths, never across one. */
export const RAILINGS = [
  // the north edge of the wide path from the pitches down to the Arena, from the pitch path junction (Sahir's review, 6 December 2026)
  { p: [[-37.78, -63.72], [-28.38, -54.32]] },
  // the plaza's main flight, both sides
  { p: [[-61.2, -39.6], [-61.2, -31.6]] },
  { p: [[-55.8, -39.6], [-55.8, -31.6]] },
  // Dublin Road steps, both sides
  { p: [[-72.6, 111.2], [-71.6, 115.6]] },
  { p: [[-66.4, 110], [-65.4, 114.4]] },
];

/** Tall ball-stop fences (posts and netting). */
export const FENCES = [
  { h: 4.5, closed: true, p: [[73.4, -165.2], [157.4, -165.2], [157.4, -54.6], [73.4, -54.6]], gaps: [[[73.4, -112], [73.4, -106]]] },
];

/**
 * Railing fences: upright bars between posts, with gates. A gate is given by a point on the line, its
 * width, whether it stands open, and the side its two leaves fold back to.
 */
export const BAR_FENCES = [
  // The Engineering forecourt: the east front is closed off from the main gate by the south-east court
  // to the service gate on the road at the north end. A black railing along the pitch edge of the strip
  // shows in photos of the front; its exact line, its height and both gates are assumed.
  {
    assumed: true, h: 1.8,
    p: [[-92.0, -86], [-85.6, -86], [-85.75, -89], [-86.35, -110], [-87.15, -140], [-88.1, -171.7], [-95.3, -171.7], [-95.3, -168.2]],
    gates: [
      { name: 'Engineering main gate', at: [-88.8, -86], w: 5.6, open: true, inward: [0, -1] },
      { name: 'Engineering service gate', at: [-91.7, -171.7], w: 5, open: false, inward: [0, 1] },
    ],
  },
];

/** A railing fence cut at its gates: the runs of fence, and each gate's two posts, direction and inward side. */
export function fenceParts(f) {
  const pts = f.p, cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const pointAt = (d) => {
    let i = 1;
    while (i < pts.length - 1 && cum[i] < d) i++;
    const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
  };
  const gates = (f.gates || []).map((g) => {
    let at = 0, bd = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((g.at[0] - pts[i][0]) * dx + (g.at[1] - pts[i][1]) * dz) / l2));
      const d = Math.hypot(g.at[0] - pts[i][0] - dx * t, g.at[1] - pts[i][1] - dz * t);
      if (d < bd) { bd = d; at = cum[i] + t * Math.sqrt(l2); }
    }
    const a = pointAt(at - g.w / 2), b = pointAt(at + g.w / 2);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const side = -d[1] * g.inward[0] + d[0] * g.inward[1] < 0 ? -1 : 1;
    return { name: g.name, from: at - g.w / 2, to: at + g.w / 2, a, b, d, n: [-d[1] * side, d[0] * side], w: g.w, open: !!g.open };
  }).sort((p, q) => p.from - q.from);
  const runs = [];
  const cut = (d0, d1) => {
    if (d1 - d0 < 0.05) return;
    const run = [pointAt(d0)];
    for (let i = 1; i < pts.length - 1; i++) if (cum[i] > d0 + 1e-6 && cum[i] < d1 - 1e-6) run.push(pts[i]);
    run.push(pointAt(d1));
    runs.push(run);
  };
  let from = 0;
  for (const g of gates) { cut(from, g.from); from = g.to; }
  cut(from, cum[cum.length - 1]);
  return { runs, gates };
}

/** Every line that cannot be walked through: railings, fences, shut gates and the leaves of open ones. { p, h, what } */
export function barriers() {
  const out = [];
  for (const r of RAILINGS) out.push({ p: r.p, h: 1.1, what: 'railing' });
  for (const f of FENCES) {
    const line = f.closed ? [...f.p, f.p[0]] : f.p;
    const gap = (a, b) => (f.gaps || []).some(([p, q]) => {
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((mx - p[0]) * dx + (mz - p[1]) * dz) / l2));
      return Math.hypot(mx - p[0] - dx * t, mz - p[1] - dz * t) < 0.2;
    });
    for (let i = 0; i < line.length - 1; i++) {
      const [a, c] = [line[i], line[i + 1]];
      const parts = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / 3));
      for (let k = 0; k < parts; k++) {
        const p = [a[0] + ((c[0] - a[0]) * k) / parts, a[1] + ((c[1] - a[1]) * k) / parts];
        const q = [a[0] + ((c[0] - a[0]) * (k + 1)) / parts, a[1] + ((c[1] - a[1]) * (k + 1)) / parts];
        if (!gap(p, q)) out.push({ p: [p, q], h: f.h, what: 'fence' });
      }
    }
  }
  for (const f of BAR_FENCES) {
    const { runs, gates } = fenceParts(f);
    for (const p of runs) out.push({ p, h: f.h, what: 'fence' });
    for (const g of gates) {
      if (!g.open) { out.push({ p: [g.a, g.b], h: f.h, what: 'gate' }); continue; }
      for (const hinge of [g.a, g.b]) out.push({ p: [hinge, [hinge[0] + (g.n[0] * g.w) / 2, hinge[1] + (g.n[1] * g.w) / 2]], h: f.h, what: 'gate leaf' });
    }
  }
  return out;
}

/** Bollard lights (black post, white head) along the Engineering east front: seen in photos, spacing assumed. */
export const BOLLARDS = [[-86.6, -94], [-87, -106], [-87.3, -118], [-87.6, -130], [-88, -142], [-88.3, -154], [-88.7, -166]];

/** Bike shelters: roof outline. */
export const SHELTERS = [
  [[-13.8, 6.4], [-3.4, 6.2], [-3.2, 12.8], [-13.6, 13]],
  [[61.6, 22.2], [69.2, 24.2], [67.6, 29.2], [60, 27.2]],
  // the long shelter west of the entrance road (its use is assumed)
  [[-97.6, 70.4], [-91.2, 70.4], [-91.2, 83.6], [-97.6, 83.6]],
];

/** Bike stands (hoops) at the Engineering south-east corner: seen in photos, position assumed. */
export const BIKE_STANDS = [[-84.4, -69.8], [-84.4, -68.8], [-84.4, -67.8], [-84.4, -66.8], [-84.4, -65.8]];

/** Parking bays: a row from `a` to `b` along the aisle edge, `n` bays, `depth` to the left (+) or right (-) of a->b. */
export const BAYS = [
  // west car park
  { a: [-236, -148], b: [-165, -148], n: 28, depth: -4.8 },
  { a: [-232.6, -130.7], b: [-215, -130.7], n: 7, depth: 4.8 },
  { a: [-232.6, -130.7], b: [-215, -130.7], n: 7, depth: -4.8 },
  { a: [-202, -130.7], b: [-163.2, -130.7], n: 16, depth: 4.8 },
  { a: [-202, -130.7], b: [-163.2, -130.7], n: 16, depth: -4.8 },
  { a: [-198.8, -111.6], b: [-166, -111.6], n: 13, depth: 4.8 },
  { a: [-198.8, -111.6], b: [-186.2, -111.6], n: 5, depth: -4.8 },
  // lay-by by the plaza (marked accessible bays)
  { a: [-98.6, -45.4], b: [-84, -47.6], n: 5, depth: -4.6, blue: true },
  // car park east of the Mary Ward road
  { a: [-19.8, 12.2], b: [-22.6, 26.8], n: 6, depth: 4.8 },
  { a: [-12.6, 15], b: [-8.6, 31], n: 6, depth: 4.8 },
  // Arena road
  { a: [40.4, 3.6], b: [52.2, 6.2], n: 5, depth: 4.4 },
  { a: [40.4, 9.8], b: [75.2, 19.2], n: 14, depth: -4.8 },
  // McCormack Building: the two blue rows and the open bays
  { a: [121.6, 25.4], b: [111, 57.6], n: 13, depth: -5, blue: true },
  { a: [121.4, 15], b: [133.6, 15.8], n: 5, depth: 4.8, blue: true },
  { a: [137, 13], b: [156, 18.4], n: 8, depth: -4.8 },
  { a: [137.4, 26.6], b: [153.4, 31.6], n: 7, depth: 4.8 },
  { a: [172, 26], b: [170.6, 48], n: 9, depth: -4.8 },
  // Main Building south-east block
  { a: [86, 77.4], b: [109.4, 78.4], n: 9, depth: -4.6 },
  // front of the Main Building
  { a: [-52.2, 106], b: [-29.8, 114.2], n: 9, depth: -4.6 },
  { a: [-46, 90.4], b: [-47, 99.6], n: 4, depth: 4.6 },
  { a: [-27.4, 97.4], b: [-28, 105], n: 3, depth: 4.6 },
];

/** Yellow hatched boxes. */
export const HATCH = [
  [[-39.5, 99.6], [-33.4, 101.6], [-35.4, 107.4], [-41.4, 105.4]],
];

/** Yellow boxes with a cross, kept clear: in front of the Main Building's front doors. */
export const HATCH_X = [[[-18.78, 89.26], [-15.2, 90.53], [-16.47, 94.11], [-20.05, 92.84]]];

/** Lawn trees: [x, z, height]. Positions from the imagery; heights by eye. */
export const TREES = [
  // Main Building front and west lawn
  [-85.8, 98.6, 9], [-64.6, 106.4, 10], [-69, 90.6, 8], [-48.8, 96.6, 6], [-52.8, 111.4, 7], [-39.5, 118.4, 7], [-60.4, 38.4, 5], [-68.3, 58.2, 5],
  // the garden between the Main Building and the Dublin Road
  [-15, 122, 9], [-6, 126, 10], [-2, 108.6, 9], [8.8, 104.6, 6], [5, 129, 9, 'conifer'], [11.85, 114.67, 9, 'cypress'], [8.54, 113.3, 9, 'cypress'], [12, 136, 10], [22, 119, 9], [27.6, 124.4, 8], [37, 114, 8], [41, 146, 12], [50, 128, 7], [56, 156, 8],
  // Arena road and the entrance court
  [17, 13, 7], [36, 14.4, 9], [48.9, 21.4, 9], [107.6, 30.8, 7], [103.2, 41.5, 7], [98.4, 52.8, 7], [70.6, 68, 5.5], [64.4, 80.6, 5.5], [101.4, 64.6, 4.5],
  // roundabout lawns
  [-50.6, -46.4, 5], [-46.6, -40.6, 5], [-56.4, -51.3, 5], [-53.3, -35.7, 5], [-30.4, -52.2, 6], [-29.8, -39.4, 6], [-28.2, -28, 5], [-37.4, -61.3, 5],
  // Mary Ward lawns
  [-104.4, -34, 5], [-94.2, -35.7, 5], [-89.8, -37, 5], [-100.4, -30.6, 5], [-105.8, -24.4, 5], [-112, -30, 5], [-120, -24, 5], [-128, -30, 5], [-136, -20, 5], [-118, -12, 5], [-130, -8, 5], [-142, -6, 5], [-112, -2, 5], [-124, 4, 5],
  // McCormack and HTL
  [116.5, 12.4, 4], [176, 52, 8], [186, 40, 8], [200, 46, 9], [205, 60, 8],
];

/** A row of small trees along the Dublin Road boundary. */
export const TREE_ROWS = [
  { h: 4, gap: 5.6, p: [[-73.3, 117.2], [-48, 126.4], [-30, 132.6], [10, 149]] },
  { h: 4, gap: 6, p: [[24, 154.6], [47, 164]] },
];

/** The all-weather pitch (drawn darker than the grass pitches). */
export const ALL_WEATHER = [[74.6, -164.2], [156.4, -164.2], [156.4, -55.6], [74.6, -55.6]];

// ---------------------------------------------------------------------------
// Derived lists, shared by the map and by scripts/check-route.mjs

/** Every traced tree as [x, z, height]: the single trees plus the rows. */
export function treeSpots() {
  const spots = TREES.map((t) => [...t]);
  for (const row of TREE_ROWS) {
    let carry = 0;
    for (let i = 0; i < row.p.length - 1; i++) {
      const [ax, az] = row.p[i], [bx, bz] = row.p[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      let d = carry;
      for (; d <= len; d += row.gap) spots.push([ax + ((bx - ax) * d) / len, az + ((bz - az) * d) / len, row.h]);
      carry = d - len;
    }
  }
  return spots;
}

/** How far a walker must stay from a tree's trunk: clear of the crown when it hangs below head height. */
export function treeClearance(h) {
  return h * 0.234 < 2.1 ? h * 0.33 + 0.3 : 1;
}

/**
 * Everything a walker must not pass through, as simple shapes.
 * points: { at, r, what } keep `r` from the point
 * lines: { p, r, what } keep `r` from the polyline
 * rings: { p, r, what } stay outside the outline and `r` from its edge
 */
export function obstacles() {
  const points = [], lines = [], rings = [];
  for (const [x, z, h] of treeSpots()) points.push({ at: [x, z], r: treeClearance(h), what: 'tree' });
  for (const b of BOLLARDS) points.push({ at: b, r: 1, what: 'bollard' });
  for (const b of BIKE_STANDS) points.push({ at: b, r: 1.2, what: 'bike stand' });
  for (const d of DISCS) points.push({ at: d.at, r: 1.4 + 1, what: 'round seat' });
  for (const f of FOUNTAINS) points.push({ at: f.at, r: f.s * 0.71 + 1, what: 'fountain' });
  for (const sc of SCULPTURES) points.push({ at: sc.at, r: 1.8, what: 'sculpture' });
  for (const b of BENCHES) lines.push({ p: [b.a, b.b], r: 1, what: 'bench' });
  for (const b of barriers()) lines.push({ p: b.p, r: 1, what: b.what });
  for (const h of HEDGES) lines.push({ p: h.p, r: h.w / 2 + 1, what: 'hedge' });
  for (const pl of PLANTERS) rings.push({ p: pl.p, r: 1, what: 'planting bed' });
  for (const sh of SHELTERS) rings.push({ p: sh, r: 1, what: 'bike shelter' });
  return { points, lines, rings };
}
