# Crazy_Car

An independent Three.js driving simulator inspired by the BMW M5 G90. Explore the cabin, open the doors, hood and trunk, drive a timed lap on a fictional test circuit or follow the Colombo waterfront from Fort to Kollupitiya. The finished build runs offline in a WebGL 2 browser.

## Try the simulation without a car model

Install Node.js 22 and npm. From the repository root, run the automated driving test.

```sh
npm install --prefix Source
node Source/test-drive.mjs
node Source/test-colombo.mjs --colombo
```

The test exercises M Setup combinations, shifting, launch and sprint times, drift scoring, collisions, traffic and complete manual-input and Autopilot laps. It runs in the terminal and needs no graphics hardware or downloaded model.

## Build the interactive car

The 3D model and its textures are separate downloads. The build depends on the exact mesh ordering of the original file.

1. Obtain [BMW M5 G90 Full Final 11 10 2024 by MattDoesBlender](https://sketchfab.com/3d-models/bmw-m5-g90-full-final-11-10-2024-51cc5edf1ac74c39ad7c042d03aa4141) in its original format.
2. Unpack the ZIP, then extract the RAR inside its `source` folder with a RAR 5 compatible tool.
3. Copy `Bmw M5 G90 Full Final 11 10 2024.glb` to the repository root as `G90-original.glb`. Copy the entire `textures` directory beside it, preserving filenames.
4. After installing dependencies above, run the build and model checks.

```sh
node Source/build.mjs --drive
node Source/verify.mjs --drive
```

Open `Drive.html` locally and select Colombo or the private circuit. Enter through the driver's door, sit down, close the door and press **B** to buckle up. Hold **S**, press **F**, wait for **READY**, then press **G** and **Space** while keeping **S** down. Release **S** and use **W** to accelerate and **A/D** to steer.

In Drive, release the pedals and press **T** for Autopilot or **Y** to cycle traffic. Use **1 / 2** for M presets and **M** for display modes. The in-car **Apps → Telemetry** screen shows laps, drifts and acceleration runs.

See the [controls and model viewer guide](Source/README.md) for camera views, settings and limitations.

## Contribute

Start with the [contributor guide](CONTRIBUTING.md). You can work on physics and regression tests without downloading the car.

## License and credits

Crazy_Car's original simulator code is licensed under the [GNU General Public License version 3 only](LICENSE) (`GPL-3.0-only`). Dependencies retain their own licenses.

The model by MattDoesBlender and its adaptations are credited separately under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). See [map and asset credits](Source/README.md#map-textures-and-audio) for OpenStreetMap ODbL data and Poly Haven CC0 textures. The repository excludes the model, vehicle textures, reference media and generated builds. Generated HTML embeds the car and its textures. Keep those files local.

This is an unofficial simulation with approximate vehicle behavior.
