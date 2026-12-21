# Last Train · Steam integration and shared presence

The original web project and Steam installation are untouched. The two distributed packages run offline. The [service and deployment guide](server/README.md) covers building the connected version.

## Verified in this workspace

- The offline and diagnostic builds passed ZIP integrity checks. The online and endpoint-enabled diagnostic packages were built with a placeholder hostname and installed into a temporary Steam directory.
- Eighteen tests cover installation, scene timing, weather, shared glow, vapor, leases, reconnection, 32 and 64 position layouts, overflow and Worker behavior.
- Packaged scripts ran against a simulated Steam host and Skia canvas. Checks included two viewers, short previews, wake, page teardown, freeze and resume, a stalled compositor and the diagnostic probe.
- Tests exchanged WebSocket frames over in-memory streams. A separate synthetic burst exercised 1,000 sessions in the room. The Cloudflare Worker passed a Wrangler dry run. Network throughput and production costs remain unmeasured.
- [Night Shower](review/night-shower-4k.mp4) shows scripted arrivals and departures during rain at 3840 × 2160 and 30 fps with no audio. The live renderer never simulates visitors.
- Outside the five animated vents the opening frame matched the approved source drawn at 3840 × 2160. Compared with the prior build at 0, 0.033, 1.25, 4, 9, 14 and 60 seconds, no pixels changed outside those regions. Inspected all five exposed backgrounds and plumes at multiple time offsets and the encoded detail clip. Inspected the rendered original, solo and empty states, the left fire escape and curtains, a departing train, an arrival, the cleared viaduct, a silhouette and meteor. Also inspected decoded video frames and 1280 × 720 scale previews. The final MP4 is 18 seconds of 3840 × 2160 H.264 at 30 fps with no audio stream.
- The first pass pulled a static pole along with the train. The moving region now excludes that area and clips behind the near roof. The rail strip and some spill edges may still differ slightly from the illustrated still as the train clears or rooms go dark.

## Hardware gate

Local TCP binding and Chromium startup both returned EPERM in this environment. The browser smoke test and on-device Steam test remain open. The 30 fps value is a cap, not a hardware performance measurement.

Test a genuine idle launch, settings preview, controller wake, suspend and resume. Confirm that Steam displays the full canvas at 4K and inspect frame pacing, memory and power. Check which visibility events Steam actually dispatches. Test outbound WSS with an authorized staging service before connecting a public population. The online build waits for ten seconds of visible animation on Steam. Longer settings previews may still join. Check for a reliable way to distinguish them on the device. The diagnostic build never joins. Keep the original web project's room separate.

## Original local clock variant before the moving Moon

The standalone Last Train Cycle package has its own directory and installer target. The original artwork ZIP and diagnostic ZIP retained their SHA-256 hashes. The new package was installed only into a temporary test directory. All 21 unit tests passed. The simulated host loaded the real bundles and compared every pixel of five nighttime frames between the original and the cycle, including the departing train and moving steam. Noon and midnight wake tests passed. Room contrast and continuity checks passed across the lighting stops. No live service, browser or Steam hardware was used for these checks.

## Moving Moon

The current Last Train Cycle replaces the painted disc and its glow. The original night-only and diagnostic ZIPs are byte-for-byte unchanged. The cycle package passed an archive test and a temporary installation. The simulated host checks all nighttime pixels outside the two lunar areas, the absence of a second disc, wake behavior and room contrast. All 25 unit tests passed, including 12 phase reference instants, midnight, bright-side orientation and skyline masking.

The new 20-second preview is a silent 3840 × 2160 H.264 time-lapse at 30 fps. The original day and night film remains available for comparison. The offline build uses the device clock. The scene approximates rise and set times without coordinates. Actual Steam hardware performance remains unverified.

## Multiplayer reconnect test

Run `node tests/reconnect.test.js` with Node 22. The simulated hour starts with 96 clients in the 32 and 64 position layouts. Every minute, 24 clients reconnect within the grace period and retain their slots. Another 32 connections are dropped and allowed to expire before replacements arrive. Each checkpoint checks every connected client's snapshot. The final wake clears all sessions. This uses WebSocket frames on in-memory streams. It measures correctness under churn, not internet latency or server capacity.

## Lantern Trail

The standalone archive under `downloads/` contains the forest and its offline demonstration. The package uses the approved refined illustration in `concepts/`. Build with `npm run trail`, check with `npm run trail:check`, and regenerate the accelerated sunset preview with `npm run trail:review`. The connected build and offline build use separate installation directories. Run `npm run steam -- trail-online` only after building with an active endpoint.

The forest adds a 100-position layout to the shared service. Update the server before connecting forest clients. The local test simulates 96 viewers cycling through 32, 64 and 100 positions. It covers retained assignments during brief outages, dropped sessions and complete cleanup. The preview server and installer read the required textures from the forest scene definition. In particular, both must include canopy.png.

## Maple Street

The third scene was recreated from a supplied reference with Codex image generation, color-matched to the reference with `tools/color-match.py` and resampled to 4K. The prompt is in `concepts/PROMPTS.md`. The 64 presence windows were marked by hand on gridded zoom tiles and refined against the art. Automatic detection could not separate lit glass from autumn leaves. 72 lit windows were found. Five were dropped because leaves, a fire escape or dim glass hid them. One was a duplicate across two annotation tiles. Two spares stay permanently dark so that every lit window represents a person.

`npm run maple:check` passed: the installed bundle, offline residents, wake, daylight, all 64 windows at 23:00 and 13:00 and the local file server. At night the weakest window changes by 51 luminance and the median by 128. By day the weakest is window 25 at 16 and the median 73. Its upper panes are painted with a pale sky reflection. A fully occupied afternoon changed zero pixels outside the window spill areas and the two spares. All 36 unit tests passed, including the shared-room test with Maple Street, Last Train and Lantern Trail viewers. Lantern Trail was rebuilt and rechecked after the packager change that lets any scene supply its own renderer.

An online package built with a placeholder `wss://` endpoint embedded the endpoint, installed into a temporary Steam directory as `maple-street-online` and was then deleted. No live service, browser or Steam hardware was used. Frame pacing and memory on a Steam Machine remain unmeasured. The four 4K textures add about 30 MB to the package.

## Last Train realism

[REALISM.md](REALISM.md) lists the phases and their status. All are approved. Each is its own commit.

- Every effect is a function of time, so a frame is the same however it is reached. Each can be switched off under `sky.effects` or by removing its entry in the scene definition.
- `npm run live:check` compares the live city with the painting under a clear sky, measures the contrast of every resident's window in all weather, and tries hosts without WebGL2 or a graphics chip. `npm run hour:check` plays an hour of the packaged scene and fails if memory grows.
- `bash tools/sky-film.sh watch` films ten minutes exactly as the screensaver plays them. Watching it exposed two faults, both fixed: the first frame of Last Train Cycle showed the train through itself in daylight, and shaded haze turned grey-green at dusk.
- On an RTX 4070 Ti a 4K frame takes about 11 ms, or 15 ms while a train passes. Drawing the city takes 6 ms of processor time and copying it to the graphics chip 1.7 ms. Automatic quality steps only lighten the clouds, about 3 ms, so they cannot help a machine held back by the other two.
- Not tested here: any live service (see Steam Machine below for the device). Online packages were not rebuilt because no `PRESENCE_URL` is configured.

## Steam Machine

Run on the device itself (AMD navi33, radeonsi, Chromium's GPU canvas, 4K), from commit 3f5504c.

- Chromium's GPU drawing of the city canvas leaves stray part-transparent lines on this chip: row 2129 and column 3594, plus more columns during train passes. This failed `live:check` ("A frame depends on the ones before it"). It was not seen on the RTX machine.
- Fix: the city's canvases are drawn in software (`soft()` in `engine/live.js`, `willReadFrequently`). Only the rectangles that changed are uploaded to the sky's texture (`render.changed` in `engine/scene.js`, `texSubImage2D` in `engine/sky.js`). The `live-stage` reference renderer now draws its city the same way.
- Passed: `npm run check`, cycle, trail and maple checks, browser, `live:check`, and a 600-frame scan with no stray lines. `hour:check` showed no growth: night about 930 MB, cycle about 940 MB, trail about 600 MB.
- Speed at 4K, typical / slowest 5%, in ms:

  | Scene | Calm | Rain | Train |
  |---|---|---|---|
  | Last Train | 25.6 / 28.6 | 28.4 / 30.7 | 30.3 / 32.5 |
  | Cycle | 25.6 / 28.7 | 28.2 / 30.5 | 30.2 / 32.0 |
  | Lantern Trail | 4.5 / 4.9 | 6.7 / 7.5 | — |

  All are under the 33 ms limit, but about 3–4 ms slower than the GPU canvas, which measured 22–26 ms with the stray lines.
