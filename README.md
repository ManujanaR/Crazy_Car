# Crazy_Car

A driving simulator for your browser, inspired by the BMW M5 G90. Wake up at home, take your key, get into the car and drive into a world with no end. It runs offline on your own computer.

![The M5 in front of the house](Source/start.jpg)

## Play

1. Download **Crazy_Car.zip** from the [latest release](https://github.com/ManujanaR/Crazy_Car/releases/latest) and unpack the whole folder.
2. Start it:
   - **Windows:** double-click `Start.bat`. Nothing to install.
   - **Linux and Mac:** install [Node.js](https://nodejs.org) 22, open a terminal in the folder and run `sh Start.sh`.
3. The game opens in its own window or in your browser. If it does not, open `http://127.0.0.1:45890/`. Keep the black window open while you play.

You need a current desktop browser with WebGL 2, such as Chrome or Edge, and about 1 GB of free disk space. If it runs slowly, press **Esc** and set **Detail** to **Light**.

**Story start** begins at home, **Free world** begins on the road.

## Drive away

Follow the blue button at the bottom, it always shows the next step. With the keyboard:

1. Get in, close the door and press **B** for the belt.
2. Hold **S** (brake), press **F** to start and wait for **READY**.
3. Still holding **S**, press **G** for Drive and **Space** for the parking brake.
4. Release **S** and drive.

| Key | What it does |
|---|---|
| W / S, A / D | Gas / brake, steer |
| Z / X | Turn signals |
| L, K, V | Lights, high beam, wipers |
| H | Horn |
| T | Driving Assistant |
| Y | Number of cars each way |
| R, P | Reverse, park |
| C | Look around, get in or out |
| Esc | Pause and settings |

## What is in it

- An endless road through forest, towns, desert, coast and hills, different every time
- Cars from both sides that keep to the rules, pass, signal and stop at crossings
- Road rules for you too: speed limits, stop signs, speed cameras and fines (can be switched off in the settings)
- Rain, snow, day and night, damage, fire, fuel stations, cafés and a car wash
- A cabin to touch: doors, seats, screens, switches and mirrors

## Build it yourself

You need Git and Node.js 22.

```sh
git clone https://github.com/ManujanaR/Crazy_Car.git
cd Crazy_Car
npm install --prefix Source
node Source/build.mjs --drive
node Source/verify.mjs --drive
```

The houses, places, other cars and voice control are too big for git. Copy the folders `Ready` and `voice` from the release zip into `Crazy_Car` **before** you build, then run `sh Start.sh` or `Start.bat`. A build of your own uses generated sounds; the [developer guide](Source/README.md) explains how to add recorded ones.

These tests need no 3D models and no graphics card:

```sh
node Source/test-drive.mjs
node Source/test-traffic.mjs
node Source/test-fines.mjs
node Source/test-stops.mjs
node Source/test-power.mjs
```

The earlier version with the Colombo map is kept under the tag [`v1.0.0`](https://github.com/ManujanaR/Crazy_Car/tree/v1.0.0).

## Contribute

Start with the [contributor guide](CONTRIBUTING.md). You can work on physics and tests without downloading the models.

## License and credits

Crazy_Car's original simulator code is licensed under the [GNU General Public License version 3 only](LICENSE) (`GPL-3.0-only`). Dependencies keep their own licenses.

The 3D models, pictures and sounds are **not** under the GPL. The M5 (`G90-original.glb` and `textures/`) is by [MattDoesBlender](https://sketchfab.com/3d-models/bmw-m5-g90-full-final-11-10-2024-51cc5edf1ac74c39ad7c042d03aa4141) under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Some of the other cars are non-commercial too, so **the game as a whole may not be sold**. Every maker and license is listed under [Downloaded models](Source/README.md#downloaded-models).

This is an unofficial fan project with approximate vehicle behavior. It is not connected to BMW or any other brand shown.
