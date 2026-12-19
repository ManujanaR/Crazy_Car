# G90 model review

Follow the [asset setup instructions](../README.md#build-and-play-the-interactive-simulation) first. The optional standalone viewer opens in a WebGL 2 browser without a server. The reference photos and videos mentioned below are kept outside the repository.

The source is [Bmw M5 G90 Full Final 11 10 2024 by MattDoesBlender](https://sketchfab.com/3d-models/bmw-m5-g90-full-final-11-10-2024-51cc5edf1ac74c39ad7c042d03aa4141). The model and adaptations are licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Keep the attribution and license with the model and its derivatives. BMW reference photos are separate.

This adaptation selects stock-style components, combines meshes, separates six panels and seat groups, estimates hinge locations, adds opening clips, changes finishes and embeds the textures used. The downloaded archive omits Wheel_Material.004_baseColor_21.png. The review uses dark tire and rim materials instead. The instrument displays are unlit. The original ZIP is unchanged.

Run from the repository root with Node 22. Install the pinned tools with `npm install --prefix Source`. Run `node Source/build.mjs` to regenerate the GLB and standalone viewer from G90-original.glb and textures. Run `node Source/verify.mjs` for animation and selection checks and create a `Review` directory before running `node Source/render.mjs` for the software previews. The assembly rules use this specific file's mesh indices and coordinates.

## Offline driving simulator

Open **Drive.html** in a current desktop browser with WebGL 2 enabled. The single file contains the adapted M5, textures, circuit and code. It works offline. The original viewer and its model remain separate.

1. Choose a location. Click the driver’s door and seat, or use the onscreen prompts. Close the doors and fasten the belt with **B**.
2. Hold **S**, press **F**, and wait for **READY**. Keep holding **S**, press **G**, then **Space**. Release **S**. For mouse operation use **Hold brake** and release it after shifting. In **Console** view the red Start switch, gear buttons, parking brake and iDrive dial respond to clicks.
3. Accelerate with **W**, steer with **A / D**, and brake with **S**. On the private circuit the car faces the pit exit. Steer right gently as you join the straight. The clock starts as you cross the checkered line. The lap requires three checkpoints in order and a forward finish.
4. Stop, then hold the brake for **R** to reverse or **P** to park. Switch off with **F** in Park. Select **Exit seat** under **Controls** to step outside.

The circuit starts in daylight with metallic blue paint, black wheels, red and black leather and Adaptive quality. Press **Esc** to change paint, leather, weather or quality. The Performance preset caps rendering at 1.5 megapixels, reduces shadow resolution and throttles rear-camera updates. The settings panel reports the active renderer, recent frame rate and drawing resolution after two seconds.

Choose **Studio** in the camera menu while parked to inspect the car under soft lighting. Drag and zoom as in Exterior view. In WebGL 2, **Maximum** adds a planar floor reflection and 32-sample temporal accumulation while the car is off and stationary. Move the camera to reset sampling. Shifting out of Park leaves the studio. WebGL 2 is the default. The optional WebGPU button restarts the session and requires browser GPU support. WebGPU uses the generated HDR environment instead of the local WebGL reflection probe.

The driving build bakes local shading into vertex colors, retains the supplied paint shading and fits the front and rear tire meshes to 285 mm and 295 mm section widths. The visible sky and lighting maps are procedurally generated and embedded in the offline experience.

Maximum targets 1.5× linear resolution at 1080p with a limit of 8.4 megapixels. Adaptive mode lowers resolution when rendering slows down.

Entering the driver’s seat wakes the displays in accessory mode. Starting the car runs the instrument sweep before bringing the center display back online. Tap the center screen after shutdown to return to accessory mode. The camera lifts toward the road as speed increases. Disable **Body motion** to keep the seated angle fixed. In a cabin view the interface hides while driving. **I** toggles immersive driving. Hover or tap at the top right to reveal controls. For touch driving, turn immersive driving off in settings.

Drag to look or orbit. Scroll to zoom outside. Double-click to center. **C** cycles views. **Q / E** shift manually. **G** restores automatic Drive. **N** selects neutral. **Z / X** signal, **L** changes the lights, **K** toggles high beams, and **V** cycles wipers.

Choose **Cockpit** for a wide dashboard view or **Seats** for the upholstery. **Wheel** shows the steering switches and shift paddles. In **Door**, use the center L/R switch to select a mirror and the arrows to adjust it. In **Rear**, use the buttons below the two temperature readouts. All four temperature zones are adjustable from the Climate page. Scroll or drag vertically on either volume roller to adjust local music. Press the roller to play or pause.

Use **Display** for a close view of the touch menus. The top strip returns home. The iDrive arrows move the selection and the dial confirms it. You can also scroll over the dial or drag it sideways. Drag the P rocker up for reverse or down for drive with the brake held. Click the rocker for Park. The home map opens the full circuit. The left shortcuts open Apps, ambient lighting and climate. Choose **Apps → Vehicle** to operate the windows and lighting. The temperature controls on the bottom bar are independent for left and right. Selecting reverse shows the rear camera and a separate overhead view. **Esc** pauses and opens weather, time of day, motion, mirrors, leather, volume, local music and pit reset. Local audio stays in the browser.

### Colombo 2026 and the private circuit

Choose **Colombo 2026** or **Private circuit** when opening Drive.html. In the pause menu use **Change location** to restart elsewhere. The original car, startup sequence, camera views, controls and M profiles work in both places. The private circuit keeps timed laps, pit garages and the closed road. Colombo starts in golden hour at Fort Station. Press **Esc**, choose a start point and click **Restart here** to start at one of six landmarks. This resets the car. Weather, lighting and stored presets remain available.

The city route runs about 3.7 km from Fort Station past York Street, Chatham Street, Old Parliament and Galle Face to Kollupitiya. The return goes via Lotus Road. Drive on the left. The blue line on the central map marks the guided route. On this route **T** in automatic Drive follows the loop and responds to traffic and signals. Manual driving also allows turns onto mapped side roads. Return to the marked route for driving assistance. **Y** cycles between 30, 45, 60, zero and 12 vehicles. City driving is unranked.

This is an artistic reconstruction for simulation. Roundabouts, connecting turns, street access, lamp locations and the 19 signal cycles are simplified. Some side roads end at the map boundary. Autopilot and simulated traffic follow the main route. Pedestrians are animated scenery. Vehicle shapes and most façades are original approximations. The environment does not represent a surveyed street model or live traffic.

Select **One Galle Face** to see the upgraded waterfront toward ITC Ratnadipa. Try **Night** for the lit arcade or **Rain** for wet asphalt. WebGL 2 adds local road reflections at higher quality. Performance mode and lower Adaptive settings reduce distant detail, refresh mirrors less often and disable those reflections.

#### Map, textures and audio

- The geographic database in `colombo.json` and the adapted Colombo route coordinates in `course.mjs` are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), provided under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The December 2026 extract covers 79.8395–79.8535 E and 6.9075–6.937 N. It was filtered, converted to local metres and supplemented with estimated heights and simulator connections. X points west and Z north from 6.92 N, 79.845 E.
- `scenery/` contains converted CC0 textures from Poly Haven. [Asphalt 02](https://polyhaven.com/a/asphalt_02), [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) and [Kloppenheim 06](https://polyhaven.com/a/kloppenheim_06_puresky) provide the road, day and tinted dusk skies. Colombo uses the Asphalt 02 normal and roughness maps, [Concrete Pavement](https://polyhaven.com/a/concrete_pavement) for paving and [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) for turf.
- For the optional local ambience, put [Rain.ogg by ジダネ](https://commons.wikimedia.org/wiki/File:Rain.ogg) (public domain) and [Sea_waves.wav by Ganesh Mohan T](https://commons.wikimedia.org/wiki/File:Sea_waves.wav) ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)) in `Ambience/` at the project root. Use `--ambience` with `--recordings`. The shortened, filtered, looped sea audio retains CC BY-SA 4.0. These are general ambience recordings.

### M Drive Professional

Open **Display → M Setup**, press the console SETUP button or use **Controls**. Tap a setting to cycle its values. Choose DSC first. MDM unlocks 4WD Sport. DSC Off also unlocks 2WD. Restoring assistance limits xDrive to a compatible setting. The D1–D3 and S1–S3 programs set automatic or sequential shifting. The gear indicator gives the actual gear, while the status strip shows the program.

- **Shift + W** gives partial throttle for Electric. Full **W** requests kickdown. Sequential shifting, low charge or exceeding 140 km/h can also start the engine. eControl uses the engine to maintain charge. Dynamic reserves electric energy for repeat runs. Dynamic Plus uses the available battery and thermal headroom.
- Tap **1 / 2** or a red wheel button to recall M1 or M2. Hold for two seconds to save. Reducing stability assistance requires confirmation. M1 starts in Hybrid with D2, Sport engine response and DSC On. M2 starts in Dynamic Plus with S3, 4WD Sport and MDM.
- Hold **Q** or the left paddle for over one second at 30–150 km/h for Boost. Accelerate within two seconds. Lift, brake or cancel Boost to restore the previous setup.
- For Launch Control, stop in Drive with the parking brake released. Recall the default M2, or choose MDM or DSC Off, AWD and S3 in first gear. Hold **S**, press **W** fully, wait for the flag and steady RPM, then release **S**. Launch shifts automatically up to 200 km/h. A run triggers a 30-second cooldown. Switch on **Cold start** before starting to require 10 km in one ignition cycle. Monitor temperature, charge and cooldown in the instruments.
- Tap **M** or the physical M MODE switch for Road and Sport. Hold two seconds and confirm for Track. Track turns off the center screen and driver assistance. Tap again to exit.

### Traffic and timing

On the private circuit **Y** cycles from an empty circuit to six cars and back. In automatic Drive, release the parking brake and pedals. Press **T** or the wheel AP button in Road for Autopilot. Watch its target and planned lane on the HUD. Steering, throttle or brake input takes over immediately. Use **U** for adaptive cruise, **J** for lane guidance, **[ / ]** for speed and **Gap** for following distance. Sport retains cruise and collision warnings. These simulated systems use circuit geometry and scripted traffic.

Open **Apps → Telemetry** for M Laptimer, Drift Analyzer, Sprints and Trip. Sector times appear as you cross the checkpoints. Braking points are circuit distances in meters. Asterisks mark unranked laps. Autopilot, cruise, lane guidance, emergency braking, nearby traffic or contact exclude affected attempts from personal records. Drift scores use measured sideslip and distance. Presets and personal records use browser storage for this file. If storage is blocked, they last for the session.

### Vehicle recordings

The default build has silent vehicle audio. To embed the startup cue and six filtered stereo loops from the two local POV drives, install FFmpeg, place both source videos named in `Source/recordings.mjs` beside the model, and run `node Source/build.mjs --drive --recordings`. Include `--recordings` again when using `--html-only`. Keep the videos and generated HTML private.

The mix follows RPM, throttle, road speed and open windows or panels. The car may start in electric mode. Select Dynamic or accelerate hard to engage the combustion engine. The 1.7-second startup cue comes from the 2025 M5 night drive. It plays once when the car accepts Start. These powertrain clips are cabin recordings, including when viewed from outside. There is no separate exhaust track.

Hold **H**, the steering-wheel pad or **Controls → Horn** to honk. Adjust **Esc → Sound mix → Horn** separately. The optional horn is [BMW’s 2004 M5 recording](https://mediapool.bmwgroup.com/download/edown/audioDownload.mp3?actEvent=audio&dokNo=PA0003657), used as an approximation for the G90. If available for your use, save that specific recording as `Ambience/M5-horn.mp3` before building with `--recordings`. The build uses the first blast and loops its sustained portion. Keep all source recordings and generated pages private. Check the embedded sounds with `node Source/verify.mjs --drive --recordings`.

### Visual references

The video files stay separate from the offline simulator. All three local copies were 1280 × 720. They provided reference frames for these comparisons.

| Video | Moments used |
|---|---|
| POV Night Drive | 0:04–0:10 lighting and display startup, 0:32 grille, 2:35 apps, 2:51 vehicle settings, 6:25 road illumination |
| POV First Drive | 0:03 seated viewpoint, 3:49 parking camera layout, 5:49 daylight map and driving viewpoint |
| INTERIOR REVIEW _ 4K | 2:46 headlight controls, 3:39 cupholders and charging tray, 7:48 dashboard and footwell lighting |

Use the daylight cockpit and center console photos in the Interior folder (02, 05–07) for close checks. The overhead camera is a simulated top view. The navigation map follows the fictional test circuit. The climate controls model temperature and fan settings and a simplified rear demister.

### Build and checks

Run from the repository root after installing the pinned tools described above.

```sh
node Source/build.mjs --drive
node Source/verify.mjs --drive
node Source/test-drive.mjs
node Source/test-colombo.mjs --colombo
```

The build generates **G90-drive.glb** and **Drive.html**. Add `--html-only` to reuse the driving GLB after code changes. The driving adaptation retains the six opening clips, adds separate wheel, brake, pedal and steering pivots, and parents movable glass to each door. The simulator adds screens, switches, mirrors and driving animation at runtime. The driving model follows the same MattDoesBlender attribution and CC BY-NC-SA 4.0 terms as the viewer.

The circuit is fictional. The 120 Hz simulation models separate axle forces, lateral velocity, load transfer, hybrid power, heat, regeneration and approximate contacts. The dry straight-line targets come from [BMW’s launch specifications](https://www.press.bmwgroup.com/slovak/article/attachment/T0443411SK/618859#page=1). The automated lap uses a software driver and tests timing and collision logic. It does not measure graphics performance.

The switch layout, displays, climate feedback, battery and fuel use, mirror views and driving behavior are approximations. Mirror views use reduced-resolution cameras. The application renders the mirrors on the car’s glass geometry and rotates mirror updates at a rate that depends on graphics quality alongside the reverse camera when active. The interface is an independent approximation of BMW Operating System 8.5. Cabin and lens detail combines the downloaded texture atlas with generated surface detail, modelled lights, steering stitches and higher resolution graphics. The renderer can adapt resolution to frame rate when enabled. Exact vehicle behavior, visual fidelity and frame rate depend on the model and hardware.
