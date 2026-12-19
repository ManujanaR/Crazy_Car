# Contributing to Crazy_Car

Fork the repository, create a branch from `main` and keep each pull request focused on one change. Follow the [setup instructions](README.md) and run commands from the repository root.

## Where to start

- For handling, gears and startup behavior, edit `Source/physics.mjs` and add a regression case in `Source/test-drive.mjs`.
- For the interior, see `Source/cockpit.js` for the screens and `Source/controls.js` for clickable switches.
- For lights and surface detail, see `Source/optics.js` and `Source/finishes.js`. The assembly script relies on the original model's node indices.

## Before opening a pull request

1. Run `node Source/test-drive.mjs`.
2. For visual or model changes, rebuild with `node Source/build.mjs --drive` and run `node Source/verify.mjs --drive`. Open `Drive.html` and check the affected view in daylight and at night.
3. Review `git diff --cached`. Keep generated HTML, model files, textures, downloaded media, private configuration and dependencies out of commits.
4. Describe the problem, the change, your test results and any checks you skipped. For rendering bugs include browser, GPU, camera view and reproduction steps.

Submit only code you can share under GPL-3.0-only. Preserve model credits in the viewer and build scripts.
