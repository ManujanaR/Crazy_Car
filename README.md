# Crazy_Car

An independent Three.js driving simulator inspired by the BMW M5 G90. Explore the cabin, open the doors, hood and trunk, drive a timed lap on a fictional test circuit or follow the Colombo waterfront from Fort to Kollupitiya. The finished build runs offline in a WebGL 2 browser.

## Run the model-free tests

Clone the repository, install Node.js 22 (which includes npm), and run these commands from the repository root:

```sh
git clone https://github.com/ManujanaR/Crazy_Car.git
cd Crazy_Car
npm install --prefix Source
node Source/test-drive.mjs
node Source/test-colombo.mjs --colombo
```

These terminal tests cover vehicle behavior, traffic, and manual and Autopilot laps. They need no car model or graphics hardware, but they are not the graphical driving simulation.

## Build and play the interactive simulation

You can build and play immediately after cloning using the built-in procedural fallback car:

```sh
git clone https://github.com/ManujanaR/Crazy_Car.git
cd Crazy_Car
npm install --prefix Source
node Source/build.mjs --drive
node Source/verify.mjs --drive
```

Open the generated `Drive.html` in a current desktop browser with WebGL 2 enabled, then select Colombo or the private circuit. The built page is self-contained and works offline.

### Optional: build with the BMW M5 G90 3D model

The repository does not include the third-party 3D car model or its textures, and there is no hosted playable demo. To replace the procedural fallback car with the detailed M5 model, obtain the specific model separately (the build depends on its exact mesh ordering):

1. Obtain [BMW M5 G90 Full Final 11 10 2024 by MattDoesBlender](https://sketchfab.com/3d-models/bmw-m5-g90-full-final-11-10-2024-51cc5edf1ac74c39ad7c042d03aa4141) in its original format. Follow the model's [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) terms.
2. Unpack the downloaded ZIP, then extract the RAR inside its `source` folder with a RAR 5-compatible tool.
3. From the extracted model files, copy `Bmw M5 G90 Full Final 11 10 2024.glb` into the **Crazy_Car project folder** (the folder containing this README) and rename it `G90-original.glb`. Copy the complete `textures` directory into that same folder without changing its name or filenames. Do not put these files in `Source/` or only beside the `Crazy_Car` folder. Before building, check that the paths exist from the project folder:

```sh
ls -lh G90-original.glb
ls textures
```

If either command reports that the path is missing, move or copy the model and textures into the project folder before continuing.

If you already have `G90-original.glb` and `textures/` in the folder immediately above `Crazy_Car`, run these from the project folder to copy them into the required locations:

```sh
cp ../G90-original.glb .
cp -a ../textures .
```

4. In a terminal, change into the **Crazy_Car project folder** (the directory containing this README). For example, if the terminal is in the folder containing `Crazy_Car`, run `cd Crazy_Car`. Then rebuild:

```sh
npm install --prefix Source
node Source/build.mjs --drive
node Source/verify.mjs --drive
```

Then open the updated `Drive.html` in a current desktop browser with WebGL 2 enabled.

Enter through the driver's door, sit down, close the door and press **B** to buckle up. Hold **S**, press **F**, wait for **READY**, then press **G** and **Space** while keeping **S** down. Release **S** and use **W** to accelerate and **A/D** to steer.

In Drive, release the pedals and press **T** for Autopilot or **Y** to cycle traffic. Use **1 / 2** for M presets and **M** for display modes. The in-car **Apps → Telemetry** screen shows laps, drifts and acceleration runs.

See the [controls and model viewer guide](Source/README.md) for camera views, settings and limitations.

## Contribute

Start with the [contributor guide](CONTRIBUTING.md). You can work on physics and regression tests without downloading the car.

## License and credits

Crazy_Car's original simulator code is licensed under the [GNU General Public License version 3 only](LICENSE) (`GPL-3.0-only`). Dependencies retain their own licenses.

The model by MattDoesBlender and its adaptations are credited separately under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). See [map and asset credits](Source/README.md#map-textures-and-audio) for OpenStreetMap ODbL data and Poly Haven CC0 textures. The repository excludes the model, vehicle textures, reference media and generated builds. Generated HTML embeds the car and its textures. Keep those files local.

This is an unofficial simulation with approximate vehicle behavior.
