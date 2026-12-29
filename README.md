# TUS Athlone Campus in 3D

A 3D map of the TUS Athlone campus that runs in the browser. Search for a room, look at any floor of any building, take a walk through the campus, and walk inside the Engineering Building, the Main Building, the International Arena, Applied Polymer Technologies, the John McCormack Building, the HTL Building and the Mary Ward Centre for Science.

![The campus from the south east, with the International Arena in front](docs/campus.png)

It was built for HackAthlone, the NASA Space Apps Challenge event hosted at TUS Athlone, so that people can find the venues and their rooms before they arrive.

## What you can do

- **See the whole campus.** Ten buildings on real ground levels, with the roads, footpaths, pitches and trees around them.
- **Find a room.** Search 1,400 rooms and places by name or number. The map flies to the room and shows its floor.
- **Look at any floor.** Pick a building, then a floor, to see its plan with every room labelled.
- **Walk through the campus.** Follow the footpath from the Dublin Road gate past each venue, or switch on Free mode and go anywhere.
- **Walk inside seven buildings.** Corridors, stairs, lifts and the main rooms of the Engineering Building, the Main Building and the International Arena, plus the corridors and named rooms of Applied Polymer Technologies, the John McCormack Building, the HTL Building and the Mary Ward Centre for Science.
- **See the campus in use.** People about the paths and corridors, a lecture on in the Douglas Hyde Theatre and the practice halls, and the labs, workshops and classrooms of the Engineering Building open and furnished.
- **Take the tour.** Start the tour goes from the Dublin Road gate round the three buildings, with a photo or a view of each place. Every place in the panel goes straight there.
- **Switch to night.** `N`, or the moon beside the compass: a dark sky with stars, and the windows lit.
- **Read the plans by use.** On the floor plans, teaching rooms, labs and workshops, the library, food and drink, and sport each have their own colour.

| | |
| --- | --- |
| ![A floor plan of the Engineering Building](docs/floor-plan.png) | ![The athletics hall in the International Arena](docs/arena-hall.png) |
| A floor of the Engineering Building | The athletics hall in the International Arena |
| ![The library in the Main Building](docs/main-library.png) | ![The canteen in the Main Building](docs/main-canteen.png) |
| The library in the Main Building | The canteen in the Main Building |
| ![The warm up track above the athletics hall](docs/arena-warm-up-gallery.png) | ![The Douglas Hyde Theatre](docs/main-theatre.png) |
| The warm up track above the athletics hall | The Douglas Hyde Theatre |

## Run it

You need Node 20 or later and pnpm.

```bash
pnpm install
pnpm dev
```

Then open http://localhost:5187.

`pnpm build` makes a static site in `dist` that can be hosted anywhere.

## Controls

| Where | Keys |
| --- | --- |
| Map | Drag to move, scroll to zoom, right drag to turn. The buttons on the right switch floors, 2D and 3D, and the walk. |
| Walk through | Up and down arrows follow the path. Turn towards a building's doors with `A` or `D` and hold `W` to step off the path and walk to them. `F` switches Free mode on and off. `Esc` ends the walk. |
| Free mode | `W` `A` `S` `D` or the arrows to move, drag to look, `E` and `Q` to rise and fall, `Shift` to go faster. |
| Going inside | Press `E` near the doors, or walk at them: the sliding doors open and you glide through. Within about 28 m of the doors, the foyer shows through the glass. |
| Jumping | `Space` on the walk, off the path or inside: a tap is a 1 m hop, and holding it through the top adds a second hop, 2 m in all. Inside, it stops under the ceiling. In free flight `Space` still rises. |
| Inside | `W` `A` `S` `D` or the arrows to move, drag to look, `G` `1` `2` to take the lift. `E` at a door or `Esc` to leave. |
| Anywhere | `N` switches between day and night. |

On a phone or tablet the same controls appear as buttons on the screen.

## How it is made

There is no modelling software and no model files. Everything on screen is generated in the browser from three sets of data.

1. **Floor plans** come from the public TUS Athlone Campus map on Mappedin. `scripts/build-data.mjs` turns that map into `public/data/campus.json`: every room, wall, door, stair and lift, in metres.
2. **Surroundings** come from OpenStreetMap. `scripts/build-context.mjs` turns them into the roads, paths, pitches and neighbouring buildings.
3. **Ground levels** come from open LiDAR flown for the Office of Public Works. `scripts/build-terrain.mjs` turns the survey tiles into the terrain the map is draped over.

`pnpm data` runs all three.

The outsides of the three venues are written by hand as code, from photographs, in `src/buildings`. The other seven buildings are plain blocks raised from their floor plans.

The insides are generated from the floor plans. The corridors, walls, doors and room names are the real ones. Rooms that are open to walk into are furnished to suit what they are: a canteen gets tables, the library gets shelves, the Arena gets its track.

## Project layout

```
index.html
src/
  main.js              scene, camera, state and picking
  ui.js                panel, search, floor picker and buttons
  kit.js               shared shapes and materials
  terrain.js           the ground
  ground.js            roads, footpaths and planting inside the college
  buildings/           the outside of each building
  interiors.js         floor plans on the map
  inside.js            walking inside a building
  inside-fit.js        what stands in the rooms
  overlay.js           pins and furniture from a page that embeds the map
  route.js, walk.js    the walk through the campus
  jump.js              jumping, on the walk and inside
  life/                the campus in use: people, rooms in use, night, places and the tour
scripts/
  build-data.mjs       Mappedin map to campus.json
  build-context.mjs    OpenStreetMap extract to context.json
  build-terrain.mjs    LiDAR tiles to terrain
  check-inside.mjs     walks every interior and reports what it could not reach
  check-route.mjs      checks the walk stays on footpaths and crossings
  shot.mjs             screenshots of any view
source/                the raw map, OpenStreetMap extract and LiDAR tiles
public/data/           the data the page loads
```

## Inside another page

Add `?embed=1` to show the map in a frame on another site. The search and the building list go, and the page around the map can lay its own things over it through `window.__campus.overlay`: numbered pins, short tags, and plain furniture and figures on a floor plan. `src/overlay.js` sets out what it takes.

```bash
pnpm build --base ./ --outDir <folder on the other site>
```

## Checks

With the dev server running:

```bash
node scripts/check-inside.mjs     # every floor and staircase can be reached on foot
node scripts/check-route.mjs      # the walk keeps to footpaths and zebra crossings
node scripts/shot.mjs out.png "b=arena&az=0&el=25&dist=200"
```

The checks and the screenshot tool use Google Chrome through `playwright-core`.

## What is real and what is assumed

- Room layouts, room names, doors and the positions of stairs and lifts are from the campus map.
- Ground levels are from a 2011 survey. The Mary Ward Centre and the finished Arena were built after it, so the levels round them are estimates.
- The shape of each staircase is assumed. The map gives a point for each stair, not its layout.
- The Arena's hall follows photographs and published descriptions of the track. In the Main Building, the canteen and the Douglas Hyde Theatre follow photographs. The furniture and finishes elsewhere in it are generic.
- Items on the ground that could not be seen in aerial photographs are marked `assumed` in `src/campus-ground-data.js`.
- The uses of the Engineering Building's labs and workshops are from the HackAthlone 2026 venue map. Rooms it only gave a number are set out as classrooms, which is assumed. The people are made up.

## Data and credits

- Floor plans from the TUS Athlone Campus map on Mappedin.
- Surroundings © OpenStreetMap contributors, under the Open Database License.
- Ground levels contain Irish Public Sector Data (Geological Survey Ireland and the Office of Public Works), licensed under CC BY 4.0.
- Rendering with three.js.
- Photos in the places panel, from Wikimedia Commons under CC BY-SA 4.0: the main campus entrance, the Main Building entrance and the Engineering Building by 瑞丽江的河水, and the indoor athletics track by Sliothar. The other pictures are views of the map itself.
- The campus in use (`src/life`) is adapted from the HackAthlone set-up on the `HackAthlone` branch, with the event taken out. Links can open a place (`?place=theatre`), a stop of the tour (`?tour=3`) or the night (`?night=1`).

This is an independent project. It is not an official TUS map.
