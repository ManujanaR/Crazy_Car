# G90 model review

Open G90.html in a WebGL 2 browser. It includes the model and requires no server. Use Model review.html alongside the Review, Interior and Exterior directories for the photo comparison.

The source is [Bmw M5 G90 Full Final 11 10 2024 by MattDoesBlender](https://sketchfab.com/3d-models/bmw-m5-g90-full-final-11-10-2024-51cc5edf1ac74c39ad7c042d03aa4141). The model and adaptations are licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Keep the attribution and license with the model and its derivatives. BMW reference photos are separate.

This adaptation selects stock-style components, combines meshes, separates six panels and seat groups, estimates hinge locations, adds opening clips, changes finishes and embeds the textures used. The downloaded archive omits Wheel_Material.004_baseColor_21.png. The review uses dark tire and rim materials instead. The instrument displays are unlit. The original ZIP is unchanged.

Run from the BMW folder with Node 22. Install the pinned tools with `npm install --prefix Source`. Run `node Source/build.mjs` to regenerate the GLB and standalone viewer from G90-original.glb and textures. Run `node Source/verify.mjs` for animation and selection checks and `node Source/render.mjs` for the software previews. The assembly rules use this specific file's mesh indices and coordinates.

## Offline driving simulator

Run **./Start.sh** (Windows: **Start.bat**) from the project folder with Node 22 and a WebGL 2 browser. Keep the terminal open during play. It works offline. You can also open Drive.html directly. The original viewer and its model remain separate.

1. Click the driver’s door and seat, or use the onscreen prompts. The door stays open until you close it: tap it from the seat or press **Close the door**. Fasten the belt with **B**.
2. Hold **S**, press **F**, and wait for **READY**. Keep holding **S**, press **G**, then **Space**. Release **S**. With the mouse alone, follow the blue button at the bottom: it always shows the next step and its key. Steering buttons and pedals appear on touch screens, or with **On-screen pedals** in settings; the lock above the brake pedal holds it. In **Console** view the red Start switch, gear buttons, parking brake and iDrive dial respond to clicks.
3. Accelerate with **W**, steer with **A / D**, and brake with **S**. The car starts on the road beside a parking area. The road ahead never ends, and you can turn round and drive back to the start.
4. Stop, then hold the brake for **R** to reverse or **P** to park. Switch off with **F** in Park. Select **Exit seat** under **Controls** to step outside.

The drive starts at the time of your computer's clock, with Marina Bay Blue paint, black wheels, red and black leather and Native quality. Press **Esc** to choose from nine G90 paints and to change leather, weather or quality. The Performance preset caps rendering at 1.5 megapixels, reduces shadow resolution and throttles rear-camera updates. The settings panel reports the active renderer, recent frame rate and drawing resolution after two seconds.

You see everything through your own eyes: there is no outside camera while driving and no camera list. Tap a place in the car (door, console, display, glovebox, seats, wheel) to look at it, and **C** or the button at the bottom right to get back, get out or get in. Outside you walk with **W A S D** and drag to look round; the car, houses, trees and deep water stop you. **eyes.mjs** holds the places and the walking. WebGL 2 is the default. The optional WebGPU button restarts the session and requires browser GPU support.

The driving build bakes local shading into vertex colors, retains the supplied paint shading and fits the front and rear tire meshes to 285 mm and 295 mm section widths. The visible sky and lighting maps are procedurally generated and embedded in the offline experience.

Maximum targets 1.5× linear resolution at 1080p with a limit of 8.4 megapixels. Native, the default, always draws every pixel of the window. Smart lowers the resolution when rendering slows down and raises it again.

### Speed, memory and power

- **Detail** is Automatic: a short test at the first start picks High, Medium or Light for this computer and remembers it. While the drive is slow, Automatic saves in this order: shadows, mirrors, far trees and grass, rain and reflections. High never saves.
- Light also loads the models of `Ready/Light/`, with pictures of half the size. `node Source/light.mjs` writes them again after `prepare.mjs`. Changing to or from Light takes effect with the next start.
- Models of places are read when the road comes near them. 45 seconds after the last one of a kind is out of range, it leaves the memory.
- **Pictures per second** is 60, and 30 on battery where the browser tells. Whole pictures of the screen are left out, so 60 becomes 72 on a screen with 144.
- If the graphics chip runs out of memory, the game starts again in Light.
- `./Start.sh` opens an own Chrome window on the NVIDIA chip of a laptop with two chips. It has its own profile in `~/.local/share/bmw-simulator`, so records from another browser are not in it. `./Start.sh --normal` opens the usual browser.
- Snow lies on the windscreen, its border and the mirrors until the wipers clear their area, seen from inside and outside; heating melts it in about a minute, defrost in half. **film.js** and **glass.js** share what the blades have passed.
- Closing that window also stops the game's server. Starting again while it runs only opens a new window.
- `Source/icon.svg` is the app icon; `node Source/icon.mjs` writes `icon.png`, which the build puts into the page.
- **power.mjs** holds these rules, `node Source/test-power.mjs` tests them.

Entering the driver’s seat wakes the displays in accessory mode. Starting the car runs the instrument sweep before bringing the center display back online. Tap the center screen after shutdown to return to accessory mode. The camera lifts toward the road as speed increases. Disable **Body motion** to keep the seated angle fixed. In a cabin view the interface hides while driving. **I** toggles immersive driving. Hover or tap at the top right to reveal controls. For touch driving, turn immersive driving off in settings.

Drag to look. **C** changes between driving, sitting back and walking. **Q / E** shift manually. **G** restores automatic Drive. **N** selects neutral. **Z / X** signal, **L** changes the lights, **K** toggles high beams, and **V** cycles wipers.

**Wheel** shows the steering switches and shift paddles. In **Door**, choose the left or right mirror with the two small keys and adjust it with the arrows on the round knob. The top key centres both mirrors. Click the front of a window switch to close the window and the back to open it. A tap runs it all the way, and holding the switch stops it on release. The wide key below is the rear child lock. It blocks the window switch on each rear door. The framed key lower on the door opens the trunk. Click the upper half of the left stalk to signal right and the lower half to signal left. The light switches are in the blue strip left of the wheel. In **Rear**, use the buttons below the two temperature readouts. All four temperature zones are adjustable from the Climate page. Scroll or drag vertically on either volume roller to adjust local music. Press the roller to play or pause.

Use **Display** for a close view of the touch menus. The top strip returns home. The skip symbols beside the volume roller move the selection and the dial confirms it. MEDIA, TEL and NAV open their pages. You can also scroll over the dial or drag it sideways. Drag the metal shift lever up for reverse or down for drive with the brake held. Click the lever for Park. The home panels open telemetry, the vehicle page and M Setup. The icons below open media, climate, home, apps and navigation. Tyre pressures are fixed at the cold target. Choose **Apps → Vehicle** to operate the windows and lighting. The temperature controls on the bottom bar are independent for left and right. Selecting reverse shows the rear camera and a separate overhead view. **Esc** pauses and opens weather, time of day, motion, mirrors, leather, volume, local music and pit reset. Local audio stays in the browser.

### Story start

The start screen offers **Story start**, **Free world** (straight to the first fuel station) and **Watch the films**. The story needs the houses and rooms, so it only works through **Start.sh**. You wake up at home, answer the phone, make a coffee, take the key, walk out of the front door to the M5 in the driveway and drive onto the road; from there the world is free. **Space** skips a film, **Enter** uses the thing with the soft light, **Skip to the car** leaves the house. **Restart** puts the car back in the driveway, where **Enter** takes you inside again.

- `story.mjs` holds the script: shots, spoken lines, titles, what to touch and in which order. `cinema.js` plays it live in the game, `home.js` adds the phone, cup and key, `score.mjs` makes the music and household sounds. Voices are the browser's own.
- Home is the American house outside and the apartment inside. It stands only at the start of the story's road (`home` in `stops.mjs`).
- Body movements are ways through a few points (`moves` and `spline` in `eyes.mjs`): duck, sit and swing in, and the same way out. `gait` moves the head with the steps. **Shift** hurries. **Body motion** off keeps the head still while walking.

### Endless forest road

**course.mjs** grows a fictional road from a random seed, so it is different each time the game opens. **track.js** builds the road, ground and forest in pieces around the car and removes those left behind. Forest, town, desert, coast and hills (a climb with hairpins, a flat top and a descent) follow in random order with random lengths, and change into each other over about 500 m. Every few kilometers a signposted crossing leads to three different places: the wheel decides which road becomes the route, the others end as short closed stubs once they are out of sight. Now and then the asphalt gives way to dirt or sand, and outside towns the car can leave the road: **ground.mjs** holds the shape of the ground for both the drawing and the wheels, `surfaces` in physics.mjs the grip, drag and bumps (estimates), and **dust.js** the dust. **places.js** draws the buildings, palms, cacti, lamps and sea. Slopes change speed, traction demand and the hold of the car, and sprints only count on level road. Parking areas with marked bays follow every few kilometers, one of them on each hilltop.

Everything in `scenery/` is made from CC0 scans and photos by Poly Haven: [asphalt_02](https://polyhaven.com/a/asphalt_02), [fir_tree_01](https://polyhaven.com/a/fir_tree_01), [tree_small_02](https://polyhaven.com/a/tree_small_02), [jacaranda_tree](https://polyhaven.com/a/jacaranda_tree), [searsia_lucida](https://polyhaven.com/a/searsia_lucida), [fern_02](https://polyhaven.com/a/fern_02), [grass_medium_01](https://polyhaven.com/a/grass_medium_01), [rock_moss_set_01](https://polyhaven.com/a/rock_moss_set_01), [rock_moss_set_02](https://polyhaven.com/a/rock_moss_set_02), [namaqualand_boulder_02](https://polyhaven.com/a/namaqualand_boulder_02), [namaqualand_boulder_04](https://polyhaven.com/a/namaqualand_boulder_04), [forrest_ground_01](https://polyhaven.com/a/forrest_ground_01), [leafy_grass](https://polyhaven.com/a/leafy_grass), [coast_sand_01](https://polyhaven.com/a/coast_sand_01), [sandy_gravel_02](https://polyhaven.com/a/sandy_gravel_02), [aerial_rocks_02](https://polyhaven.com/a/aerial_rocks_02), [rock_face_03](https://polyhaven.com/a/rock_face_03), [kloofendal_48d_partly_cloudy_puresky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky). `scenery/bake.mjs` shrinks the plants and rocks (millions of triangles) into `nature.bin`, `scenery/pictures.mjs` makes the small pictures. Both are run by hand and need the originals plus the packages `meshoptimizer` and `sharp`; the game itself does not. `nature.js` draws every tree in one of three versions by its distance. For the sound of rain outside, put [Rain.ogg by ジダネ](https://commons.wikimedia.org/wiki/File:Rain.ogg) (public domain) in `Ambience/` and add `--ambience` to `--recordings`.

### Stops, towns and rooms

Started with **Start.sh**, the game also loads its places from `Ready/` while you drive. About every 3.5 km on average a blue sign announces a stop: gas station (two kinds), café, garage, supermarket, car wash, Caffè Misti, parking garage, villa or cabin. The first gas station stands right at the start. Towns mix the downloaded buildings with the drawn ones. Opened as a file, the drawn buildings stay.

- **Fuel and repair:** park at the pumps or in front of the garage and use the hint at the bottom. The menu still does both anywhere.
- **Car wash:** drive into the tunnel and stop. Brushes, water and foam run for 22 seconds.
- **Look inside:** parked near a building with a room, press **Enter** or the button at the bottom right. Walk with **W A S D**, drag to look around, **Enter** brings you back. Rooms: supermarket, café, Caffè Misti, garage, parking garage, and an apartment in the stone shop and the American house.

`Source/stops.mjs` lists where everything stands, its walls and the rooms. `plots.mjs` keeps buildings, trees and cameras out of each other: the outside cameras stay above the ground and come closer when a wall is in the way. `stands.js` draws buildings and trees in three versions by distance, `interior.js` and `inside.mjs` the rooms, `carwash.js` the tunnel. The parking garage's outside and the wash tunnel are drawn in code, because the downloads have none. The road intersection is not used: it is one fixed landscape that cannot join an endless road.

### M Drive Professional

Open **Display → M Setup**, press the console SETUP button or use **Controls**. Tap a setting to cycle its values. Choose DSC first. MDM unlocks 4WD Sport. DSC Off also unlocks 2WD. Restoring assistance limits xDrive to a compatible setting. The D1–D3 and S1–S3 programs set automatic or sequential shifting. The gear indicator gives the actual gear, while the status strip shows the program.

- **Shift + W** gives partial throttle for Electric. Full **W** requests kickdown. Sequential shifting, low charge or exceeding 140 km/h can also start the engine. eControl uses the engine to maintain charge. Dynamic reserves electric energy for repeat runs. Dynamic Plus uses the available battery and thermal headroom.
- Tap **1 / 2** or a red wheel button to recall M1 or M2. Hold for two seconds to save. Reducing stability assistance requires confirmation. M1 starts in Hybrid with D2, Sport engine response and DSC On. M2 starts in Dynamic Plus with S3, 4WD Sport and MDM.
- Hold **Q** or the left paddle for over one second at 30–150 km/h for Boost. Accelerate within two seconds. Lift, brake or cancel Boost to restore the previous setup.
- For Launch Control, stop in Drive with the parking brake released. Any setup except 2WD works, in first gear. Hold **S**, press **W** fully, wait for the flag and steady RPM, then release **S**. Launch shifts automatically up to 200 km/h. A run triggers a 30-second cooldown. Switch on **Cold start** before starting to require 10 km in one ignition cycle. Monitor temperature, charge and cooldown in the instruments.
- Tap **M** or the physical M MODE switch for Road and Sport. Hold two seconds and confirm for Track. Track turns off the center screen and driver assistance. Tap again to exit.

### Water

- **waters.mjs** finds places for rivers, lakes and waterfalls along the finished road, about one every three kilometres, and shapes the ground for them (`carve`). It never changes the course of the road. The first river is about 330 m from the start.
- Rivers cross under a bridge with solid rails. The rails stop the car like the guardrails.
- **surf.js** draws the water: colour by depth, foam at the shore, current, sea waves that grow with the storm, rings of rain. Every water surface knows its own depth.
- Puddles grow in about a minute of heavy rain, mirror the sky, splash, and dry in a few minutes.
- Deeper than 45 cm the engine stops. **Backspace** brings the car back to the road.
- Bridge, rocks and waterfall need the models from `Ready/`, so they appear only when started with **Start.sh**. Without them the bridge has posts and rails.

### Crashes, fuel and battery

- **damage.mjs** works out each crash from speed, angle, place and obstacle, and keeps what is broken in `s.damage`. **wreck.js** draws it: bent metal, scratches, cracked glass, airbags, bits on the road and flat tyres. Damage comes only from the driver's own speed; other cars never damage the car by themselves.
- After a crash choose **Drive on**, **Repair** or **Restart**. Repair is also in settings and Controls, next to the **Crash damage** switch. Damage is not saved. A broken high-voltage system leaves only the V8, a broken engine only the battery, and a write-off needs Repair.
- **engine.js** builds what the car model lacks: V8 block, turbos, manifold, sump, radiator, fan, beams. The model's own engine piece is split into its 600 or so loose pieces, so hard parts shift and turn while only sheet metal folds. Pieces of the body are cut out of the real mesh and thrown on the road.
- Each material breaks in its own way (`crush` in wreck.js): the bonnet folds along one line, wings buckle over the wheels, plastic parts come off whole. Which triangles belong to which part is worked out in `sort`; the bumper first hangs on one side, then falls off. What lies behind comes from **engine.js**.
- Sliding sideways over loose ground at more than about 34 km/h, or into a rock, can roll the car over (`trip` and `tumble` in damage.mjs). It comes to rest on its wheels, side or roof; from side or roof only Repair helps. It never happens on the road surface alone.
- A flat tyre falls apart within about 700 m until only the rim is left. **marks.js** draws skid marks, dug-up soil, scratches of a bare rim and oil tracks.
- Speeds and depths are estimates, compared by eye with photos of a crashed G90, the Euro NCAP test of the 5 Series and older M5s, not BMW data.
- **fire.js** draws flames, smoke, sparks and the oil and coolant puddles. Fire starts only after a very hard front crash or when an overheated engine fails: smoke from the bonnet gaps for 12 seconds, then small flames, after about two minutes the cabin (`spread` in damage.mjs), after about five all is burnt out. Glass and tyres burst from front to back, paint and cabin go black, rain holds it down. Flames and smoke are filmed pictures (`flame.webp`, `wisp.webp` in `scenery/`). A wheel breaks off only when it is hit very hard itself.
- Hard crashes play about two seconds in slow motion. You stay in your seat during the crash. **Look at damage** in the report puts you beside the broken side of the car.
- Fuel is in litres (60 l tank) and the battery in percent of 18.6 kWh. **Refuel** is in Controls when parked and switched off. Range follows the measured average use.
- Crush depth, airbag and blackout limits are estimates, not BMW data. The SOS message is only shown, never sent.

### Time and weather

- The time follows the computer's clock (**weather.mjs**). Press **Esc** for a slider, Morning, Afternoon, Evening, Night and **Real time**. Sunrise and sunset are estimated from the date for 30° north, not from your real location.
- The weather changes by itself every 2.5 to 6.5 minutes and blends over about a minute. A weather button or voice command ("make it rain", "sunny weather") takes over until **Auto**. The desert gets blowing sand, the coast gets rain instead of snow.
- Rain, wind, thunder, sand and all other sounds outside the car are recordings with a **Weather** and a **Traffic & places** volume in settings. Closed windows muffle them. **recordings.mjs** cuts them from `Sounds/`, **sound.js** mixes them by distance and direction.
- Your car and all traffic get wet, snowy and dusty (`coat` in weather.mjs, **film.js**). The car wash rinses it off.
- Wet and snowy roads have less grip. These values are estimates, as are the gusts at high speed.
- **V** cycles the wipers: Rain sensor (standard), Off, Intermittent, Low, High. Drops on the glass (**glass.js**) are drawn from inside the car only.
- The sky (**sky.js**), falling rain, snow and sand (**falling.js**) and drops need WebGL 2. WebGPU shows a plain sky and wet roads only.

### Parking, charging, comfort and voice

- **Auto park** (Controls or Apps → Parking) drives from the road into a marked bay beside it. From outside the car it works like the phone app: the car starts, parks and switches off by itself. **Reversing assist** retraces up to 50 m. Any pedal or steering stops either one.
- In Park, open the **Charging flap** and plug in the **Charging cable**. Charging runs at 7.4 kW, shown 60 times faster than real time. The car stays in Park until it is unplugged and the flap is closed.
- **Lock** works from outside with everything closed. **Fold rear seats** opens the trunk to the cabin. The roof choice is in settings.
- Apps → Seats has heating, ventilation and wheel heating. **Adjust seats** there moves either front seat: position, height, backrest, cushion tilt, thigh support, side support and lumbar. Touch the left half of a tile for less and the right half for more. The **Seat side** camera opens the driver’s door so you can click the two switches on the seat. Rear seats fold only.
- The cabin takes its light from its own windows by day and from its strips and screens at night (**shade.js**, WebGL only).
- Click the map lamps above the mirror, or say "turn on the reading lights", to light the cabin. Each side has its own switch. Both come on with an open door.
- Click the **glovebox** door to open or close it. The **Glovebox** camera opens it and looks inside. With the panoramic glass roof, **Roof blind** closes the shade. The glass itself is fixed.
- The instruments show the limit on the roadside signs. In Road above 70 km/h the car steers back from the edge line unless you indicate. When you steer around an obstacle during emergency braking, it eases the brakes so the tires can turn.
- **O** listens for a spoken command in English, such as “open the trunk” or “set 22 degrees”. Recognition runs on this computer and works in any browser when the game is started with **./Start.sh**. The first use takes some seconds to load. Turn on **Listen for “Hey BMW”** in settings to speak without a key. Say “help” for examples. If Drive.html is opened directly, only the browser's own recogniser is left, which may be online. The game asks before using it.
- The recogniser is Vosk with its small US English model (Apache 2.0), stored in **voice/**.
- **M Driver’s Package** in Controls raises the top speed from 250 to 305 km/h.

### Traffic and timing

Four cars are on the road from the start. **Y** cycles from an empty road to six cars and back. Started with **Start.sh**, the game loads eleven more vehicles from `Ready/` in the first seconds: X5M, Jeep, Civic, Raptor, Elantra, Urus, Accent, S-Class, ambulance, police SUV and fire truck. Opened as a file, `Drive.html` cannot read them, so everybody drives an M5 and most parked cars are simple shapes.

**vehicles.mjs** holds the size, weight, paints and frequency of each: distance keeping, crashes and parked cars use them. A car that leaves the view comes back as another vehicle. About 70 % of the emergency vehicles are on a call: they flash (no siren) and drive 15 % faster. **fleet.js** draws them: the two nearest within 24 m in full, others in two lighter versions. Wheels turn, lamps, brake lights and indicators work, and a hit end is pushed in (not with WebGPU).

Cars come from both sides. Your lane is the right one. **Y** sets how many drive each way, from none to six (four at the start, two with Light).

- Each driver keeps close to the speed limit, slows for bends and follows with the Intelligent Driver Model (**traffic.mjs**).
- They pass only on a dashed line with a free road ahead. The line is solid in bends, before hilltops and at crossings (**rules.mjs**).
- If you are in their lane they flash, sound the horn, move to the edge and slow down. They also make room for blue lights.
- At crossings (**junction.mjs**) side roads have a stop sign. Cars wait, signal and turn. Traffic lights in towns are written and tested but stay off until a model of one is in `Places/TrafficLights`.
- **fines.mjs** watches your own driving: speed, speed cameras, red lights, stop signs, wrong side, solid lines, belt, lights and signals. **Apps → Trip** lists the fines. **Road rules and fines** in the settings switches it off.
- `node Source/test-traffic.mjs` and `node Source/test-fines.mjs` test all this; `node Source/test-traffic.mjs soak 100 120` drives on more roads (`WATCH=1` watches crossings).
 In automatic Drive, release the parking brake and pedals. Press **T** or the wheel MODE button in Road for the Driving Assistant. Watch its target and planned lane on the HUD. Steering, throttle or brake input takes over immediately. Use **U** for adaptive cruise, **J** for lane guidance, **[ / ]** for speed and **Gap** for following distance. The wheel SET button starts cruise, then changes the distance. Sport retains cruise and collision warnings. These simulated systems use road geometry and scripted traffic.

Open **Apps → Telemetry** for Drift Analyzer, Sprints and Trip. The Driving Assistant, cruise, lane guidance, emergency braking, nearby traffic or contact exclude affected attempts from personal records. Drift scores use measured sideslip and distance. Presets and personal records use browser storage for this file. If storage is blocked, they last for the session.

### Vehicle recordings

The default build has silent vehicle audio. To embed the startup cue and six filtered stereo loops from the two local POV drives, install FFmpeg, place both source videos named in `Source/recordings.mjs` beside the model, and run `node Source/build.mjs --drive --recordings --ambience`. Include `--recordings` again when using `--html-only`. Keep the videos and generated HTML private.

The mix follows RPM, throttle, road speed and open windows or panels. The car may start in electric mode. Select Dynamic or accelerate hard to engage the combustion engine. The 1.7-second startup cue comes from the 2025 M5 night drive. It plays once when the car accepts Start. These powertrain clips are cabin recordings that end near 3,100 rpm. The top one is pitched up to the 7,200 rpm redline. The outside exhaust note is the same clips with more bass and edge, and the electric drive tone is generated. Neither is a recording of the real exhaust or electric sound.

Hold **H**, the steering-wheel pad or **Controls → Horn** to honk. Adjust **Esc → Sound mix → Horn** separately. The optional horn is [BMW’s 2004 M5 recording](https://mediapool.bmwgroup.com/download/edown/audioDownload.mp3?actEvent=audio&dokNo=PA0003657), used as an approximation for the G90. If available for your use, save that specific recording as `Ambience/M5-horn.mp3` before building with `--recordings --ambience`. The build uses the first blast and loops its sustained portion. Keep all source recordings and generated pages private. Check the embedded sounds with `node Source/verify.mjs --drive --recordings`.

### Visual references

The video files stay separate from the offline simulator. All three local copies were 1280 × 720. They provided reference frames for these comparisons.

| Video | Moments used |
|---|---|
| POV Night Drive | 0:04–0:10 lighting and display startup, 0:32 grille, 2:35 apps, 2:51 vehicle settings, 6:25 road illumination |
| POV First Drive | 0:03 seated viewpoint, 3:49 parking camera layout, 5:49 daylight map and driving viewpoint |
| INTERIOR REVIEW _ 4K | 2:46 headlight controls, 3:39 cupholders and charging tray, 7:48 dashboard and footwell lighting |

Use the daylight cockpit and center console photos in the Interior folder (02, 05–07) for close checks. The overhead camera is a simulated top view. The navigation map follows the current location. The climate controls model temperature and fan settings and a simplified rear demister.

### Downloaded models

`Traffic/` and `Places/` hold the downloads and are never changed. `node Source/prepare.mjs` writes light copies to `Ready/`; add names to prepare only some (`node Source/prepare.mjs jeep police`). `Source/models.mjs` lists each file with its real length, turn, hidden parts and lamps. Each copy has near, middle and far versions; vehicles also have separate wheels and lamp surfaces. `Start.mjs` serves `Ready/`.

Makers and licences, as written in the files. The copies are changed: turned, scaled, recoloured and simplified. NC models are for non-commercial use only, and Sketchfab Standard does not allow passing the model on.

- [Cafe-Misti](https://sketchfab.com/3d-models/cafe-misti-419c3293b0e54313be4b1f02845d606a) by Simit Rajwadi, CC-BY-4.0
- [Corner cafe](https://sketchfab.com/3d-models/corner-cafe-6dfed585fefe45099901b0a8d61b9879) by patrakeevasveta, CC-BY-4.0
- [Cozy Morning in a Cafe | 3D Editor Challenge](https://sketchfab.com/3d-models/cozy-morning-in-a-cafe-3d-editor-challenge-3e70ea39900848d0951e1b47954361eb) by Wacky, CC-BY-4.0
- [Car Wash](https://sketchfab.com/3d-models/car-wash-5f0696f1e6974c9ba4b54189d37a53ea) by Vladyslav Holhanov, CC-BY-4.0
- [RaceTrac Gas Station](https://sketchfab.com/3d-models/racetrac-gas-station-a6983086356b4689bd8fe0ca54a1b94a) by johnnokomis, CC-BY-4.0
- [Small Red Gas Station](https://sketchfab.com/3d-models/small-red-gas-station-1a0feafb044148e585bfe588afe617b8) by SmashedBones, CC-BY-4.0
- [car garage](https://sketchfab.com/3d-models/car-garage-2fad766df0194511a9641e3e63798b5f) by praveensharma11198, CC-BY-4.0
- [parking garage](https://sketchfab.com/3d-models/parking-garage-98f7bc75350f4fb7ad36830f58fc99be) by SPLEEN VISION, CC-BY-4.0
- [American House](https://sketchfab.com/3d-models/american-house-798ffaeadacf4e08a2665785422fb45d) by AleixoAlonso, CC-BY-4.0
- [House - Stone Cabin - Modern Log Cabin 03](https://sketchfab.com/3d-models/house-stone-cabin-modern-log-cabin-03-9e9195dc0a6f44b2baea0def83602dc7) by MarMel-Bali, CC-BY-4.0
- [Modern Apartment](https://sketchfab.com/3d-models/modern-apartment-1fbb649cd6624f2bb7b7d6e30c6533a5) by Visthétique, CC-BY-4.0
- [Modern Coastal Hillside Villa](https://sketchfab.com/3d-models/modern-coastal-hillside-villa-7aa1124e2f0a4013a16f61404deb8259) by Visthétique, CC-BY-4.0
- [American Road Intersection](https://sketchfab.com/3d-models/american-road-intersection-da0ddea1269c4c99a76ae9e6886f2657) by jimbogies, CC-BY-4.0
- [City street](https://sketchfab.com/3d-models/city-street-cc0eff24a1664b80877cfa071b4c1209) by Artemis, CC-BY-4.0
- [Road Signs](https://sketchfab.com/3d-models/road-signs-c39bf97110494b5db3de84165211f592) by FrodoUndead, CC-BY-4.0
- [Stone Atelier — Two-Storey Shop with Terrace](https://sketchfab.com/3d-models/stone-atelier-two-storey-shop-with-terrace-1c17febb34cd4953baf8580a0f842b45) by uliana, CC-BY-4.0
- [Storefronts with opening doors (empty stores)](https://sketchfab.com/3d-models/storefronts-with-opening-doors-empty-stores-151b488b26dd4ff4b15c4c03dc0711e6) by Jungle Jim, CC-BY-4.0
- [Super market for free](https://sketchfab.com/3d-models/super-market-for-free-c14deca21a994978a8aa304561aced50) by dasy444, SKETCHFAB Standard. Not in the public download; without `Ready/supermarket.glb` the build leaves that stop out
- [Realistic Palm Tree 2 Free](https://sketchfab.com/3d-models/realistic-palm-tree-2-free-d05c8ffb6ec64a7184c4b673e21f7224) by Next Spring, CC-BY-4.0
- [Realistic Trees Collection](https://sketchfab.com/3d-models/realistic-trees-collection-fe67c886eebf4bcb988d7c45e69995ad) by Jungle Jim, CC-BY-4.0
- [2023 Honda Civic Type R](https://sketchfab.com/3d-models/2023-honda-civic-type-r-8c9484184a2b4254aafd67418b8c18db) by Ddiaz Design, CC-BY-NC-SA-4.0
- [2023 Jeep Wrangler Rubicon 392 20th Anniversary](https://sketchfab.com/3d-models/2023-jeep-wrangler-rubicon-392-20th-anniversary-7247a74596224c3dadc219836430279c) by Ddiaz Design, CC-BY-NC-SA-4.0
- [2024 Ford F-150 Raptor R](https://sketchfab.com/3d-models/2024-ford-f-150-raptor-r-91aedf1119724f3396dcfe87686545c1) by Ddiaz Design, CC-BY-NC-SA-4.0
- [2024 Hyundai Elantra N](https://sketchfab.com/3d-models/2024-hyundai-elantra-n-4ba1b1b0eb844e318cc708ada1f2f51f) by Ddiaz Design, CC-BY-NC-SA-4.0
- [2025 Lamborghini Urus SE](https://sketchfab.com/3d-models/2025-lamborghini-urus-se-cc113385b7e34481af5e50a2fb8b6b2e) by Ddiaz Design, CC-BY-4.0
- [BMW X5M Competition 2023](https://sketchfab.com/3d-models/bmw-x5m-competition-2023-5b3a5d97744a46f297c331bb34bf2d05) by MattDoesBlender, CC-BY-4.0
- [Fire Truck](https://sketchfab.com/3d-models/fire-truck-bdaa56e372ac43c7abf2c5d652733e76) by sayedgamal655, CC-BY-4.0
- [hyundai accent 2013](https://sketchfab.com/3d-models/hyundai-accent-2013-cec6b04b06724f1088129c1054ccb1ec) by L95XP, CC-BY-4.0
- [Mercedes Vito Ambulanta](https://sketchfab.com/3d-models/mercedes-vito-ambulanta-c72f3a8962d847949e607e12fb18600f) by solid3DDD, CC-BY-4.0
- [Mersedes-Benz S-class W223 (BRABUS 850)](https://sketchfab.com/3d-models/mersedes-benz-s-class-w223-brabus-850-297e1da45b874276aae24c4a8ec10982) by Black Snow, CC-BY-4.0
- [Police car SUV](https://sketchfab.com/3d-models/police-car-suv-3c00056ec42b4552804fe5f4e5af768f) by k26_k29, CC-BY-4.0

Water:

- [Modular Road Bridge](https://sketchfab.com/3d-models/modular-road-bridge-f14e768fde1d4d4d9ef8886ca55cfc03) by VectorMan, CC-BY-4.0
- [Lowpoly Rocks - 1](https://sketchfab.com/3d-models/lowpoly-rocks-1-d9ffac943bb24a609c1082c1aa118d76) by Loïc Norgeot, CC-BY-4.0
- [Seljalandsfoss Waterfall, Iceland | 3D Scan](https://sketchfab.com/3d-models/seljalandsfoss-waterfall-iceland-3d-scan-2067359ca7e34aeda250bd20b1ea3881) by Sircher, CC-BY-4.0

Sounds and effects:

- V8 loops: performance cars free sample pack by muted.io, CC0
- Truck, sirens, doors, weather, nature, glass and fire: [BigSoundBank](https://bigsoundbank.com) by Joseph Sardin, CC0
- Crashes: Stunt Rally sounds, CC-BY-SA 3.0, and the breaking and falling pack, CC0
- Flame and smoke pictures: Unity Labs VFX image sequences, CC0

### Build and checks

Run from the BMW folder after installing the pinned tools described above.

```sh
node Source/build.mjs --drive
node Source/verify.mjs --drive
node Source/test-drive.mjs
node Source/test-stops.mjs
node Source/test-panels.mjs   # real mouse clicks in Chrome, after the build
node Source/test-story.mjs    # plays the whole story start with keys and mouse, after the build
```

The build generates **G90-drive.glb** and **Drive.html**. Add `--html-only` to reuse the driving GLB after code changes. The driving adaptation retains the six opening clips, adds separate wheel, brake, pedal and steering pivots, and parents movable glass to each door. The simulator adds screens, switches, mirrors and driving animation at runtime. The driving model follows the same MattDoesBlender attribution and CC BY-NC-SA 4.0 terms as the viewer.

The road is fictional. The 120 Hz simulation models separate axle forces, lateral velocity, load transfer, hybrid power, heat, regeneration and approximate contacts. The dry straight-line targets come from [BMW’s launch specifications](https://www.press.bmwgroup.com/slovak/article/attachment/T0443411SK/618859#page=1). The automated drives use a software driver and test the road, traffic and collision logic. It does not measure graphics performance.

The switch layout, displays, climate feedback, battery and fuel use, mirror views and driving behavior are approximations. Mirror views use reduced-resolution cameras. The application renders the mirrors on the car’s glass geometry and rotates mirror updates at a rate that depends on graphics quality alongside the reverse camera when active. The interface is an independent approximation of BMW Operating System 8.5. Cabin and lens detail combines the downloaded texture atlas with generated surface detail, modelled lights, steering stitches and higher resolution graphics. The renderer can adapt resolution to frame rate when enabled. Exact vehicle behavior, visual fidelity and frame rate depend on the model and hardware.
