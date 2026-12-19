# G90 model review

Follow the [asset setup instructions](../README.md#build-the-interactive-car) first. The optional standalone viewer opens in a WebGL 2 browser without a server. The reference photos and videos mentioned below are kept outside the repository.

The source is [Bmw M5 G90 Full Final 11 10 2024 by MattDoesBlender](https://sketchfab.com/3d-models/bmw-m5-g90-full-final-11-10-2024-51cc5edf1ac74c39ad7c042d03aa4141). The model and adaptations are licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Keep the attribution and license with the model and its derivatives. BMW reference photos are separate.

This adaptation selects stock-style components, combines meshes, separates six panels and seat groups, estimates hinge locations, adds opening clips, changes finishes and embeds the textures used. The downloaded archive omits Wheel_Material.004_baseColor_21.png. The review uses dark tire and rim materials instead. The instrument displays are unlit. The original ZIP is unchanged.

Run from the repository root with Node 22. Install the pinned tools with `npm install --prefix Source`. Run `node Source/build.mjs` to regenerate the GLB and standalone viewer from G90-original.glb and textures. Run `node Source/verify.mjs` for animation and selection checks and create a `Review` directory before running `node Source/render.mjs` for the software previews. The assembly rules use this specific file's mesh indices and coordinates.

## Offline driving simulator

Open **Drive.html** in a current desktop browser with WebGL 2 enabled. The single file contains the adapted M5, textures, circuit and code. It works offline. The original viewer and its model remain separate.

1. Click the driver’s door and seat, or use the onscreen prompts. Close the doors and fasten the belt with **B**.
2. Hold **S**, press **F**, and wait for **READY**. Keep holding **S**, press **G**, then **Space**. Release **S**. For mouse operation use **Hold brake** and release it after shifting. In **Console** view the red Start switch, gear buttons, parking brake and iDrive dial respond to clicks.
3. Accelerate with **W**, steer with **A / D**, and brake with **S**. The car faces the pit exit. Steer right gently as you join the straight. The clock starts as you cross the checkered line. The lap requires three checkpoints in order and a forward finish.
4. Stop, then hold the brake for **R** to reverse or **P** to park. Switch off with **F** in Park. Select **Exit seat** under **Controls** to step outside.

The simulator starts in daylight with metallic blue paint, black wheels, red and black leather and Adaptive quality. Press **Esc** to change paint, leather, weather or quality. The Performance preset caps rendering at 1.5 megapixels, reduces shadow resolution and throttles rear-camera updates. The settings panel reports the active renderer, recent frame rate and drawing resolution after two seconds.

Choose **Studio** in the camera menu while parked to inspect the car under soft lighting. Drag and zoom as in Exterior view. In WebGL 2, **Maximum** adds a planar floor reflection and 32-sample temporal accumulation while the car is off and stationary. Move the camera to reset sampling. Shifting out of Park leaves the studio. WebGL 2 is the default. The optional WebGPU button restarts the session and requires browser GPU support. WebGPU uses the generated HDR environment instead of the local WebGL reflection probe.

The driving build bakes local shading into vertex colors, retains the supplied paint shading and fits the front and rear tire meshes to 285 mm and 295 mm section widths. The visible sky and lighting maps are procedurally generated and embedded in the offline experience.

Maximum targets 1.5× linear resolution at 1080p with a limit of 8.4 megapixels. Adaptive mode lowers resolution when rendering slows down.

Entering the driver’s seat wakes the displays in accessory mode. Starting the car runs the instrument sweep before bringing the center display back online. Tap the center screen after shutdown to return to accessory mode. The camera lifts toward the road as speed increases. Disable **Body motion** to keep the seated angle fixed. In a cabin view the interface hides while driving. **I** toggles immersive driving. Hover or tap at the top right to reveal controls. For touch driving, turn immersive driving off in settings.

Drag to look or orbit. Scroll to zoom outside. Double-click to center. **C** cycles views. **Q / E** shift manually. **G** restores automatic Drive. **N** selects neutral. **Z / X** signal, **L** changes the lights, **K** toggles high beams, and **V** cycles wipers. **1 / 2** recall M setups. Change drive and hybrid modes, then use **Save M1** or **Save M2** to remember a combination for the session.

Choose **Cockpit** for a wide dashboard view or **Seats** for the upholstery. **Wheel** shows the steering switches and shift paddles. In **Door**, use the center L/R switch to select a mirror and the arrows to adjust it. In **Rear**, use the buttons below the two temperature readouts. All four temperature zones are adjustable from the Climate page. Scroll or drag vertically on either volume roller to adjust local music. Press the roller to play or pause.

Use **Display** for a close view of the touch menus. The top strip returns home. The iDrive arrows move the selection and the dial confirms it. You can also scroll over the dial or drag it sideways. Drag the P rocker up for reverse or down for drive with the brake held. Click the rocker for Park. The home map opens the full circuit. The left shortcuts open Apps, ambient lighting and climate. Choose **Apps → Vehicle** to operate the windows and lighting. The temperature controls on the bottom bar are independent for left and right. Selecting reverse shows the rear camera and a separate overhead view. M Setup includes accelerator response and steering sensitivity. Save M1 or M2 to retain these settings with the drive and hybrid modes. The vehicle menu includes windows and lights. **Esc** pauses and opens weather, time of day, motion, mirrors, leather, volume, local music and pit reset. Local audio stays in the browser. Settings and lap times last for the open session.

### Vehicle recordings

The default build has silent vehicle audio. To embed the six filtered stereo loops from the two local POV drives, install FFmpeg, place both source videos named in `Source/recordings.mjs` beside the model, and run `node Source/build.mjs --drive --recordings`. Include `--recordings` again when using `--html-only`. Keep the videos and generated HTML private.

The mix follows RPM, throttle, road speed and open windows or panels. The car may start in electric mode. Select M1 or accelerate hard to engage the combustion engine. A silent start, horn pad, switches and doors are intentional. These clips are cabin recordings, including when viewed from outside. There is no separate exhaust track.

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
```

The build generates **G90-drive.glb** and **Drive.html**. Add `--html-only` to reuse the driving GLB after code changes. The driving adaptation retains the six opening clips, adds separate wheel, brake, pedal and steering pivots, and parents movable glass to each door. The simulator adds screens, switches, mirrors and driving animation at runtime. The driving model follows the same MattDoesBlender attribution and CC BY-NC-SA 4.0 terms as the viewer.

The circuit is fictional. The 120 Hz simulation uses assisted steering, a simplified hybrid power curve, regenerative deceleration, body pitch and roll, and approximate barrier contacts. The dry straight-line targets come from [BMW’s launch specifications](https://www.press.bmwgroup.com/slovak/article/attachment/T0443411SK/618859#page=1). The automated lap uses a software driver and tests timing and collision logic. It does not measure graphics performance.

The switch layout, displays, climate feedback, battery and fuel use, mirror views and driving behavior are approximations. Mirror views use reduced-resolution cameras. The application renders the mirrors on the car’s glass geometry and refreshes one mirror per frame alongside the reverse camera when active. The interface is an independent approximation of BMW Operating System 8.5. Cabin and lens detail combines the downloaded texture atlas with generated surface detail, modelled lights, steering stitches and higher resolution graphics. The renderer can adapt resolution to frame rate when enabled. Exact vehicle behavior, visual fidelity and frame rate depend on the model and hardware.
