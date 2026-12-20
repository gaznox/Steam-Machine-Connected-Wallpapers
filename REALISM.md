# Last Train realism · implementation system

**Status: Phases 1 and 2 approved. Phases 3–8 are being built in one run, for review together. Phase 0 still needs the Steam Machine test.**

The scene looks good but its parts ignore each other. Steam bends in a wind the plants do not feel, and a lit train crosses a city it never lights. In two quiet minutes about 2% of the pixels move. This plan gives every effect one shared world to react to, then adds effects in small, reviewable phases.

## How to run it

| You say | What happens |
| --- | --- |
| **Start** | Phase 0, then Phase 1, stopping at the first review |
| **Start phase N** | That phase, plus any unfinished phase it depends on |
| **Approve** | Commit that phase locally and begin the next one |
| **Change …** | Adjust and show the same review again |
| **Skip phase N** | Leave it out. Later phases that need it are listed below |
| **Push** | Push the approved commits. Nothing is pushed without this |

| Phase | Adds | Needs | You review | Status |
| --- | --- | --- | --- | --- |
| 0 | Shared world, switches, Steam Machine test | – | Nothing to look at | Built, needs your Steam Machine test |
| 1 | Live sky in the screensaver, city reacts to it | 0 | Real-speed clip and one-hour time-lapse | Approved |
| 2 | Plants, vine and antennas in the wind | 0 | **Short test of one plant first**, then the rest | Approved |
| 3 | Train with weight and light | 0 | Passes in both directions | Built, in review |
| 4 | The cat | 0 | **Test of the cut-out cat first**, then its movements | Built, in review |
| 5 | Rain and roofs that get wet and dry | 1 | A storm arriving, raining and drying | Built, in review |
| 6 | Rooms and drifting haze | 1 | Close-ups of four rooms, then the full scene | Built, in review |
| 7 | Headlights, birds, aircraft behind clouds | 1 | One clip per event | Built, in review |
| 8 | Tuning, speed, packaging | all approved | Ten unbroken minutes at real speed | Built, in review |

## Rules for every phase

1. **A lit window is a person.** No effect may light an empty room or suggest someone is in it. Curtains, lamps and TVs only act in occupied rooms.
2. **Cause before effect.** Each effect reads the shared world. None invents its own wind, light or rain.
3. **Quiet by default.** One prominent event at a time. If an effect draws the eye on its own, it is too strong.
4. **Nothing pops.** Effects are functions of time, so a skipped frame, pause or wake never causes a jump.
5. **Pixel art stays pixel art.** Realism comes from light, timing and reaction, not photographic texture.
6. **Every effect has a switch** and can be removed without touching the others.

## The shared world

`engine/world.js` is computed once per frame and handed to every effect.

| Value | Comes from | Used by |
| --- | --- | --- |
| Wind at any place and depth | `wind.js` (exists) | Steam, plants, rain slant, puddles |
| Cloud cover, storm, haze | `climate.js` (exists) | Sky, city light, rain, haze |
| Sun and moon position, color, phase | `heavens.js` (exists) | Sky, city light, reflections |
| How much cloud covers the sun or moon | new | City light, cloud shadows |
| Rain strength and roof wetness | new | Rain, reflections, drips |
| Moving lights, such as the train | new | Walls, viaduct, haze, puddles |

Wetness has to remember earlier rain. It is calculated by looking back over the last two hours of weather, so it is still right after a wake or a fresh start.

### Layers, back to front

1. Live sky, on the GPU
2. Aircraft, meteors and birds, hidden by cloud where it is thick
3. City plate with a transparent sky
4. Train, haze, steam, plants, cat
5. City light: storm dimming, cloud shadows and train glow, with occupied windows left bright
6. Rain

The city is drawn on its own transparent canvas and still redraws only its small moving areas. One GPU pass then puts the sky behind it and lights it. Passing the city to the GPU costs about 0.2 ms a frame.

**Fallback:** without WebGL2, without a graphics chip, or when the page is opened from disk, the current painted sky, moon and sun are used, and everything else still works.

## Phases

### 0 · Foundation
- Work on a new branch in a separate worktree, so the other session's unfinished studio files are not disturbed.
- Bring in the two newer commits from `main` (Random Online and folder names). A trial merge shows conflicts in `package.json` and `tools/install.js` only. Keep both sides, including Maple Street.
- Add `engine/world.js` and per-effect switches in the scene pack.
- Extend the existing Steam Check package to report WebGL2 support, GPU name and sky frame time. **You run this once on the Steam Machine.** It is the largest unknown in the plan.

**Done when** all tests pass, and with every switch off the scene is pixel-identical to today.

### 1 · Live sky and a city that reacts
- Bake transparent city plates for both scenes and put the sky behind them. Last Train stays at night with its moon in place. Last Train Cycle follows the clock.
- Dim and cool the city as cloud thickens. Moonlit and sunlit edges fade when the light is covered.
- Slide soft cloud shadows over the roofs by day, and fainter ones in moonlight.
- Reflect the sky's current color in the wet roofs.
- Only allow the existing shower under storm cloud, so it never rains from a clear sky.

**Done when** city pixels match today's under a neutral sky, no frame pops across an hour and a full day, every window reads clearly as lit or empty in all weather, and the fallback works.

### 2 · Wind in the plants
- Cut out the vine, four planters and antennas, and paint clean wall and sky behind them.
- Bend each from its root with the local wind. Tips lag and the vine ripples downward. Antennas only tremble.
- Keep movement to a few drawing units, with near plants livelier than far ones.

**Done when** a still frame matches the original, no edge shows a gap or ghost, and steam and plants on the same roof lean together.

### 3 · The train
- Ease the speed as it enters and leaves, with a slight sway.
- Alternate directions. The return train needs a mirrored front corrected for the slope of the track.
- Sweep window light along the viaduct and nearby walls. Add a headlight cone that shows more in haze and rain, and a reflection on wet roofs.
- Add a rare spark at the rail, at most one pass in six.

**Done when** light appears and leaves with the train, foreground railings still cover it, and no occupied-window reading is changed by the glow.

### 4 · The cat
- Cut out the cat as body, head, ears and tail, with clean sky behind it.
- Tail flick, ear turn, and the existing blink. The head follows a passing train.
- A rare stretch or wash. It shelters or hunches in heavy rain.

**Done when** it is still most of the time, never repeats a visible pattern in ten minutes, and the silhouette looks natural in every pose.

### 5 · Rain and wet roofs
- Rain begins and ends with the storm overhead and slants with the wind at each depth.
- Streaks in front of lit windows and ripples in puddles. Drips from ledges continue after it stops, and distant buildings soften.
- Roofs darken and shine as they get wet, then dry in patches over about an hour. This needs a dry version of each wet roof.

**Done when** a sunny dry spell shows dry roofs, rain and steam never lean opposite ways on the same roof, and drying has no visible steps.

### 6 · Rooms and haze
- Vary how lights come on: lamp flicker, ceiling light, slow dimmer. Give each room a fixed, slightly different warmth.
- Occasional TV glow or curtain movement in occupied rooms.
- Drift the mist between the building layers, thicker at dawn and after rain.

**Done when** tests prove no effect runs in an empty room, and arrivals and departures remain obvious.

### 7 · Background life
- Headlights passing under the arches, more often in the evening.
- A few birds at dawn and dusk.
- Aircraft and meteors move into the sky layer and vanish behind cloud. The beacon stays steady. Puddle glints follow the wind.

**Done when** events never overlap a prominent one, and none appears in the first moments after launch.

### 8 · Tune and package
- Watch ten quiet minutes and remove anything distracting.
- Automatic quality steps: cloud samples, then cloud resolution. Changes are gradual. Shadows stay, since they cost only 0.1 ms.
- Rebuild offline packages, previews and documentation. Online and Random Online packages need a `PRESENCE_URL` and are not built yet.

## Checks

| Check | Passes when | Runs |
| --- | --- | --- |
| Unchanged areas | Pixels outside an effect's declared area are identical | Every phase |
| No pops | Frame-to-frame change stays in line with its neighbours | Every phase |
| Honest windows | Same occupancy gives the same lit windows with effects on or off | Every phase |
| Pause and wake | Jumping to a time matches playing up to it | Every phase |
| Real browser | Live sky and fallback both run in Chromium without errors | From phase 1 |
| Memory | No growth across a simulated hour. All render jobs run under a memory cap | Every phase |
| Speed | Budget below | Every phase |

**Speed budget.** There are 33 ms per frame at 30 fps. The aim is 20 ms or less in total on a Steam Machine.

| Part | Limit on the RTX 4070 Ti |
| --- | --- |
| Sky | 5 ms (now 2–5 ms) |
| Steam | 4 ms (now 3.7 ms) |
| All new effects together | 3 ms |

These development limits are placeholders until the Phase 0 test gives real Steam Machine numbers.

## Risks

| Risk | Plan |
| --- | --- |
| Steam's view has no WebGL2 or is slow | Phase 0 test, automatic quality steps, painted-sky fallback |
| Cut-out plants or cat look like stickers | One small test each before doing the rest. Drop the effect if it fails |
| Clean backgrounds behind cut-outs | Repair by hand from nearby pixels first. Use the existing Codex image tool only if that fails |
| Dry roofs look invented | Derive them from the painted roof and review as stills before animating |
| Another session edits the same files | Separate worktree, and only this work is committed |

## Choices already made

Tell me if you want any of these changed. Otherwise they stand.

- Both Last Train and Last Train Cycle get every effect that suits them.
- All viewers share the same weather, based on world time. It is not your local forecast.
- No sound.
- Approved phases are committed separately, so any one can be undone.
- The sky look and weather pace stay as approved in the one-hour and one-day films.
