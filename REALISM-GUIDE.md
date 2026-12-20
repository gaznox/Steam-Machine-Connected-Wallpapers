# Making a painted scene feel alive

This is how Last Train went from a nice picture with moving parts to a place with weather, light and habits. Use it for a new scene, or for one that exists but is still mostly static. It is written for an agent doing the work and assumes no memory of earlier sessions.

[Last Train's plan](REALISM.md) is the worked example. The films in `review/` show the standard to reach: [a minute at real speed](review/live-real-speed.mp4), [train](review/train.mp4), [cat](review/cat.mp4), [rain](review/rain.mp4), [rooms and mist](review/rooms-and-mist.mp4), [background life](review/background-life.mp4).

## The idea in one paragraph

Realism did not come from more animation. It came from things **reacting to each other**. One wind moves the steam, the plants, the rain and the mist. One sun lights the clouds, and when a cloud covers it, the walls lose their warmth. A train lights the viaduct it crosses, and the cat looks up at it. Before adding any motion, ask what causes it and what else that cause should touch.

## Rules that hold in every scene

1. **A light that stands for a person is sacred.** No effect may light an empty position, imitate an arrival, or make an occupied one hard to read.
2. **Cause before effect.** Effects read the shared world in `engine/world.js`. None invents its own wind, light or rain.
3. **Quiet by default.** One prominent event at a time. If an effect draws the eye by itself, it is too strong. Halve it and look again.
4. **Nothing pops.** Every effect is a function of time, never of the previous frame. A pause, wake or dropped frame then cannot cause a jump, and any moment can be photographed directly.
5. **Keep the art's own style.** Realism comes from light, timing and reaction. Snap moving things to the picture's pixel size and reduce smooth shading to a few tones.
6. **Every effect has a switch** and can be removed without touching the others.
7. **Always keep a fallback.** Without WebGL2, without a graphics chip, or opened from disk, the painted scene must still work.

## How to run the work

1. **Work in a separate worktree and branch.** Other sessions may have unfinished files in the main checkout.
2. **Study the scene** (below) and write a plan beside `REALISM.md` with numbered phases, each with a "done when" line and a status.
3. **Build one phase at a time.** Look at stills, film it, run the checks, then make one commit per phase so each can be undone alone.
4. **Test risky ideas small.** One plant before all plants. The cut-out cat before its movements. Drop what looks like a sticker.
5. **Stop for the user's review after each phase** unless told to run on. Send the clip itself. Push or install only when asked.

A good order is: shared world and live light first, because everything reacts to it. Then wind in whatever grows or hangs, the main moving thing, the animal, weather on surfaces, the resident lights, background life, and tuning last.

## Studying a scene

Open the art at full size and go over it in zoomed tiles. Write down:

| Look for | Ask |
| --- | --- |
| Light sources | Sun, moon, lamps, windows, fire. What does each one fall on? What should change when it is covered or switched off? |
| Air | Where is it hazy? Haze shows depth, so it can drift, catch light and thicken after rain |
| Things fixed at one end | Plants, branches, flags, wires. Where is the root? How stiff is it? |
| Things that flow | Water, steam, smoke, cloud. What pushes them? |
| Surfaces that get wet | Which are painted wet already? What would they look like dry? |
| Living things | What do they notice? How do they sit still? |
| What is off screen | A road, a flock, a neighbour. Only its light or shadow needs to show |
| Faults | Straight-line motion, everything moving in step, loops you can count, lights that light nothing |

Then film two quiet minutes of the scene as it is and run `npm run motion`. If almost nothing changes, or everything changes at once, you know what to fix.

## The shared world

`createWorld(pack)` gives every effect the same conditions. `world.at(hour, utc, time)` returns one moment.

| Need | Use | Notes |
| --- | --- | --- |
| Wind anywhere | `world.wind({x, distance})` returns a function of time giving `strength`, `across`, `along` | Distance in metres. The same gust reaches near and far places at different times, and far things ignore small eddies. This is what made the steam believable |
| Weather | `climate.js` | A pattern that **travels** across the scene. Storms arrive from the horizon and never fade in. It follows world time, so all viewers share it |
| Sun and moon | `heavens.js` | Position, color, phase and a blend of dawn, day, dusk and night |
| Rain, wet ground, mist | `air.rain`, `.wet`, `.drip`, `.murk`, `.mist` | Wetness is found by going back over two hours of weather, so it is right after a wake |
| Random but smooth | `noise(seed, t)` in `wind.js` | Never repeats on a schedule. Use it instead of adding sines |
| Timed events | `Timeline` in `scene.js` with `start`, `repeat`, `excludes` | `world.allows` vetoes events that do not suit the weather or hour. Each event gets `dice`, one random number to derive all its variety from |

## Recipes

Each of these is working code. Copy the approach before inventing another.

**Sky.** `engine/sky.js` marches through real cloud volume at half size, then paints edges and a few flat tones at full 4K. Thickness decides color: thin edges glow, dense cores go dark, and the sun or moon brightens the rims it shines through.

**Lamps that light things.** `scenes/lantern-trail/live.js`: light falls off across the picture and into it, using a distance map, and takes the color of whatever it lands on. If the painting has a lamp's reflection baked in, cut it out at build time and add it back only while that lamp is lit.

**A distance map from the paint alone.** `scenes/lantern-trail/depth.js`: near things always hold some nearly black paint, and haze lifts even the darkest strokes of far ones. The darkest value nearby, smoothed along the outlines, is a good map of distance.

**The scene answers the sky.** One last GPU pass lays the art over the sky and relights it with a small map, `surface.png`: red is lamps, green is wet shine, blue is distance. Lamps are protected from dimming. Distance decides how much haze covers a thing. Shadows are looked up by distance, so one cloud shadow slides over roofs of any shape.

**Shade has a color.** When the sun is covered, warm walls fall back to cool shade at noon, and to violet at dawn and dusk. A neutral grey there looks like mold.

**Plants and hanging things.** `scenes/last-train/plants.js` cuts them out and repairs what was behind. `engine/sway.js` bends them from the root, tips later than stems, and lighter parts more. They open exactly in their painted pose. In a picture full of foliage, do it in the shader as `scenes/lantern-trail/foliage.js` and `live.js` do: outline each plant roughly, let color decide which pixels are leaf, fill in what is behind, and move only leaf pixels over that. Trunks, rails and lanterns then stay perfectly still. A branch follows the wind through a damped spring, so it lags, overshoots and settles.

**A large moving thing.** `engine/train.js`: it speeds up and slows down with weight, rocks slightly, and comes from both directions. Its light arrives before it does and leaves after it, falls on what it passes, and mirrors in puddles.

**An animal.** `engine/cat.js`: mostly still. Slow breathing, then rare small movements of one part at a time, with one slow act such as washing. It reacts to the scene's main event. That reaction is the most charming second in the film.

**A head that turns.** `perched` in `scenes/lantern-trail/live.js`: slide the face within its own outline, most at the middle and not at all at the rim. Add a small tilt about the neck. Hold each look for seconds and turn in a third of one, as birds do. Draw eyes in the head's own coordinates so they turn with it.

**Running water.** `scenes/lantern-trail/stream.js`: outline pools and falls, note which way each runs, and slide the painted water itself along that. Two copies half a cycle apart hide each other's restart. Add ripples that catch only light which is really there.

**Small wandering lights.** Let each light the leaves and water around it. That did more for the fireflies than any change to the fireflies.

**Something rare and far off.** `scenes/lantern-trail/deer.js`: give it a place to come from and go back to, such as behind a bush. Build anything that turns as a small solid body (balls along its bones, nearest one wins), never as a flat drawing squeezed sideways. Let it walk round in a curve with its head leading, and light only its outline. Where the painting shows no edge to step out from, bring it out of the shade by degrees and stir the leaves it passes.

**Rain.** Three distances of streaks at different speeds, leaning with the wind a moment late. Rings in puddles, drips that outlast the rain, surfaces that darken in minutes and dry in patches over an hour.

**Resident lights.** `engine/rooms.js`: each has its own warmth and its own way of coming on. Extra behaviour such as a TV only runs where someone is home, and a test proves it.

**Mist.** Long low banks from the cloud noise, drifting between layers by using distance to shift the pattern. Strongest in the middle distance, absent up close.

**Passing life.** `engine/street.js`: draw only the light of a car on a wall, not the car. Birds beat, glide and drift within the flock. Aircraft and meteors go behind clouds.

**Scale of movement.** The average block in the finished scene changes by less than 0.1 of 255 levels per frame. Near plants move a few drawing units, far ones barely.

## Preparing the art

- Art is 1672 × 941 and shown at 3840 × 2160. Keep every coordinate in drawing units in `pack.js`, and all pixel work in `bake.js`.
- Find things by color and place, then **look at the mask**. Yellow headlights were once taken for leaves, and grey leaves for stone.
- Cut-outs need two pictures: the piece with clean edges, and the place behind it. Repair from nearby pixels first. Always draw the repaired back, or a faint halo stays behind.
- A cut-out at rest must reproduce the original. Test it.
- Protect what overlaps. A railing in front of a train needs the train drawn behind it in every mask, including the distance map.
- Where the art shows one state, such as wet roofs, derive the other and review it as a still before animating.
- New art comes from the image tool described in `concepts/PROMPTS.md`. Ask before replacing approved art.

## Performance

There are 33 ms per frame. Aim for 20 ms or less in total. `npm run speed` measures it.

- Move whole-picture effects to one shader pass. Reading a few textures at 4K costs well under 1 ms.
- On a GPU canvas, blend modes such as `color-dodge`, `multiply` or `overlay` copy the whole 4K canvas. One use cost 58 ms. Do them on a small pad, then draw that once with `lighter`, `screen` or plain alpha.
- Redraw only the rectangles that changed, using `saveRect` in `scene.js`.
- Small soft things such as clouds and mist can be computed at a half or an eighth of the size.
- `engine/pace.js` lowers detail gradually when frames run late. Measure first which part is slow. Scaling something cheap gains nothing.

## Traps that cost hours

| Symptom | Cause |
| --- | --- |
| Computer runs out of memory while rendering in Node | `@napi-rs/canvas` records draws until pixels are read. Read pixels every frame, and **run every render under a cap**: `systemd-run --user --scope -q -p MemoryMax=8G -p MemorySwapMax=0 …` |
| Random numbers in a shader fall into rows | Integers default to low precision. Use `precision highp int;` |
| Shader fails to compile on a name you did not touch | A new uniform clashes with a function or variable in the shared code |
| Fine detail turns coarse after hours | Time grew too large for a shader float. Wrap it in JavaScript first |
| Edges shimmer or ghost after a change of light | A cut plate was made before a later change to the art. Cut last |
| First frame differs from the second | A special opening frame. Give it the same light as the rest, or drop it |
| A pulse every 8.3 seconds in a film | The video's own keyframes, not the scene |
| Works on your server, plain when opened from disk | Browsers do not let a `file://` page read its own pictures. Expected, and the fallback handles it |
| Moving water looks scribbled | Each spot had its own timing. Vary it slowly across the water, and only sideways in a fall |
| A small thing blinks out behind another | It was switched by a rule. Let it fade or slip past the edge |
| An animal looks like paper when it turns | It was a drawing squeezed sideways. Build it solid, as in `deer.js` |
| The live view works but the painted fallback crashes | They share drawing code. Run `npm run trail:check` after any change there |

## Looking at it

Numbers do not tell you whether it is good. Look at every change, at full frame and close up.

| Command | Gives |
| --- | --- |
| `npm run look -- OUT.png COLUMNS WIDTH 'JSON'` | Any moments side by side: hour, weather, seed, events, occupancy, crop |
| `EVENTS="birds@2:0.3" CROP=560,0,800 bash tools/sky-film.sh clip NAME cycle 2026-12-23T18:22:00 20` | A real-speed clip of one thing in `review/`. `ROOMS` and `FROM` also work |
| `bash tools/sky-film.sh watch` | Ten minutes exactly as the screensaver plays them |
| `npm run motion -- FILM` | When and where something changes suddenly |

Always compare dawn, noon, dusk and night, in clear sky and storm, with the lights full and empty. The worst faults in Last Train only showed at dusk under cloud. Watch ten unbroken minutes before calling a scene finished. Then ask of each thing that moves: did I notice it because it was lovely, or because it was wrong?

`look` and the films take `night`, `cycle` or `trail` as the scene. To add a scene with its own renderer, give it a `live.js` like Lantern Trail's, set `live:true` in its pack, and add it at the top of `tools/live-stage.js`.

## Checks before a phase is done

- `npm test` covers each effect: it starts and ends at rest, has no jumps between frames, and never acts in an empty position.
- `npm run live:check`: under a clear sky the city matches the painting, every resident stays readable in all weather, frames do not depend on earlier frames, and every fallback works.
- `npm run check` and `npm run cycle:check` run the packaged files in a pretend Steam host.
- `npm run speed`, and `npm run hour:check` for memory.
- Other scenes share `engine/`. Run `npm run trail:check` and `npm run maple:check` after changing it.

Report what was not tested. So far that is always the Steam Machine itself, until the user runs the Steam Check package there.

## Starting points for each scene

| Scene | State | Best next steps |
| --- | --- | --- |
| Last Train, Last Train Cycle | Finished to this standard | Steam Machine test |
| Lantern Trail | Finished through phase 7 of [its plan](LANTERN-REALISM.md) | Review. A good model for any scene without a visible sky |
| Maple Street | Deliberately still. An animated version with people and cars was [rejected on viewing](archive/maple-street-live/README.md) | Ask first. Light, weather and wind in the leaves suit it better than traffic |
| A new scene | – | Choose art with visible depth, one clear light source, something that moves in wind, something that gets wet, and one living thing |
