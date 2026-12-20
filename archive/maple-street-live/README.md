# Maple Street Live (archived)

An animated version of Maple Street with moving traffic and people. It was archived on 19 December 2026 because the animation did not work well enough to use. The still [Maple Street](../../README.md#maple-street) is the scene to use.

Nothing here is built, tested or installed by the project. Files keep their original paths inside this folder. To revive it, copy `scenes`, `tools`, `tests` and `concepts` back to the project root, run `node tools/build-maple-live.js`, and add Maple Street Live to `tools/install.js` and `tools/serve-scene.js`. The plate prompts are in [PROMPTS.md](PROMPTS.md) and the films in [review](review).

## Notes from when it was built

These notes describe intent and automated checks. Those checks passed, but the result was rejected on viewing.

An animated edition built beside the still one. The still scene's bake and renderer were split into reusable parts; `npm run maple:check` confirms its output is unchanged.

Generated plates (empty street, second pose, x-rays behind roofs, people silhouettes) are aligned to the 4K master and cut into a sprite atlas by `tools/maple-live-cast.py`. All motion is a function of elapsed time, so pauses and dropped frames cannot desynchronize it. Only the rectangles that changed are repainted.

`npm run maple-live:check` passed: the installed bundle animates, the opening frame equals Maple Street away from the cast, incremental repainting leaves no trails during traffic by day, dusk and night, and all 64 windows still show their resident. Tests walk the whole 20-minute timetable and confirm nobody jumps or vanishes in plain sight. In headless Chromium with software rendering a five-minute run held 30 fps, with a median 4.5 ms of script per frame and memory level near 770 MB. Steam hardware is still unmeasured.

Node's canvas (`@napi-rs/canvas`) has three traps, all handled in the tools. It records every draw, with a copy of the 4K street, until pixels are read: a loop that renders without calling `canvas.data()` can exhaust the machine's memory within a hundred frames. A partial `clearRect` on a reused layer can leave stale pixels. Composite modes are bounded wrongly under a large translation. Browsers are unaffected.

Sprites cannot turn, so vehicles only drive roughly the way they were painted. The cream sedan, the delivery van and a few bystanders stay still.
