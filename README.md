# Steam Machine Connected Wallpapers

Making a new scene, or bringing an existing one to life? Start with the [realism guide](REALISM-GUIDE.md).

## Maple Street

[Afternoon to night in 4K](review/maple-street-4k.mp4) · [Four states](review/maple-street.png) · [Window map](review/maple-street-map.png) · [Night close-up](review/maple-street-windows.png)

![Maple Street from afternoon to night](review/maple-street.png)

An autumn neighborhood drawn at a high three-quarter angle. Each of the 64 numbered windows on the [map](review/maple-street-map.png) belongs to one person running a wallpaper. Maple Street uses the presence service's existing 64-position layout, so no server change is needed. Viewers of Last Train and Lantern Trail share the same room and also light a window here. The first eight positions, outlined in pink, are spread across the whole street so a few people already light every corner. Shops, the diner, café, bus, shelter and street lamps are never residents. They stay lit after dark.

The scene follows the local clock. Afternoon shows the [approved drawing](concepts/maple-street-4k.png). Dusk runs from 17:00 to 19:30 with a brief violet hour. Night holds until a dawn from 5:30 to 7:30. Occupied windows keep their painted glow by day and spill warm light onto the facade at night. Empty windows show dark panes.

**Build** with `npm run maple`, then open `dist/Maple Street/index.html`. The offline package lights 34 windows as a demonstration. Install it with `npm run steam -- maple`. For local shared presence run `npm start` and open http://127.0.0.1:5173/maple/ in several windows. A configured `PRESENCE_URL` also produces a separate online package, installed with `npm run steam -- maple-online`.

**Check** with `npm run maple:check`. It installs the package into a temporary Steam directory, runs the bundled script at night, after a wake and by day, and confirms that every window changes visibly. A fully occupied afternoon must match the approved drawing pixel for pixel away from the windows. A presence test connects five Maple Street viewers alongside a Last Train viewer and a Lantern Trail viewer over in-memory WebSockets. `npm run maple:review` recreates the stills, the window map and a silent 20-second time-lapse.

The [authoring step](scenes/maple-street/bake.js) derives every texture from the single 4K drawing: the empty-window day plate, the night exposure with lamp halos, and lit glass for day and night. A pane switches in proportion to how strongly it glows in the drawing, so frames, sills, brick and stone are never repainted. The [scene definition](scenes/maple-street/pack.js) lists the windows in activation order, two spare panes that are always dark, the shop interiors that stay lit and the lamps. An animated version was tried and set aside in [archive/maple-street-live](archive/maple-street-live/README.md). Steam hardware performance and live multiplayer still need verification.

## The Lantern Trail

[Afternoon to moonrise](review/lantern-trail-4k.mp4) · [Four moods](review/trail.png) · [Close up](review/trail-lanterns.png) · [Download Lantern Trail for Steam](https://github.com/gaznox/Steam-Machine-Connected-Wallpapers/raw/refs/heads/main/downloads/Lantern-Trail-4K.zip)

![The Lantern Trail before sunset, at noon, by moonlight and in a storm](review/trail.png)

**Install the offline screensaver** by extracting the ZIP into `~/.steam/root/config/uioverrides/screensavers/`. Check that `Lantern Trail/index.html` is directly inside that directory. Choose Lantern Trail under Customization in Steam Big Picture. You can also extract the folder elsewhere and open its index.html in a browser. Keep the accompanying files together. No server or Node installation is required for the offline download.

**Build from source** with Node 22 and zip installed. Run `npm ci`, then `npm run trail`. Open `dist/Lantern Trail/index.html` for the standalone preview or run `npm run steam -- trail` to install it alongside Last Train. The offline demonstration has seven lit lanterns and 26 fireflies. The silent film speeds up the sky from late afternoon through moonrise with all 100 positions occupied. Everything else moves at its normal speed.

For local shared presence run `npm start` and open http://127.0.0.1:5173/trail/ on the local server. The 100 positions include 12 lanterns interleaved with 88 blinking fireflies. Further arrivals share positions. A configured `PRESENCE_URL` produces a separate online ZIP for Steam. The server must support the new 100-position layout. Run `npm run trail:check` to test the built scene and `npm run trail:review` to recreate the previews.

**A living forest.** With WebGL2 and a graphics chip, the scene is lit live in [one pass](scenes/lantern-trail/live.js) over the approved 1672 × 941 illustration, at 3840 × 2160:

- Lit lanterns light the boards, bark and leaves near them. A dark lantern leaves no light behind.
- One breeze moves [branches, ferns and moss](scenes/lantern-trail/foliage.js), the crowns that let the sun and moon through, and every falling leaf.
- The [stream](scenes/lantern-trail/stream.js) runs, breaks below its falls and sometimes carries a leaf away.
- The [owl](scenes/lantern-trail/owl.js) sleeps by day. At night it looks around, tilts its head and watches leaves fall.
- Storms come from the same weather as Last Train. Rain rings on the walk, roofs and moss drip, and the boards dry over about an hour.
- [Fireflies and moths](scenes/lantern-trail/critters.js). Fireflies light what they pass. Moths only visit lit lanterns.
- [A deer](scenes/lantern-trail/deer.js), rarely. It is a small solid body, so it can walk round in a curve and look at you.

Each effect has a switch under `sky.effects` in [the scene definition](scenes/lantern-trail/pack.js). Without WebGL2, without a graphics chip, or when index.html is opened from disk, a simpler painted version runs by itself. Use `npm start` to see the live one on a computer. `node tools/hour-check.js trail` plays an hour quickly and fails if memory grows. `bash tools/trail-film.sh` films any moment. [The plan](LANTERN-REALISM.md) records how it was built.

The forest keeps fixed local dawn and dusk times and stays in autumn. Steam hardware performance and live multiplayer still need verification.

## Last Train

[Watch Night Shower](review/night-shower-4k.mp4) · [Offline screensaver](dist/Last-Train-4K.zip) · [Steam Check](dist/Last-Train-Check-4K.zip) · [Presence service](server/README.md)

Night Shower is a silent 14-second 4K preview. Scripted sessions enter and leave during the rain to show how the apartments respond. The service has not been deployed.

[Watch the 18-second review](review/last-train-4k.mp4) · [Steam close-up](review/steam-detail.mp4) · [Opening frame](review/last-train-4k.png) · [One room](review/one-room-4k.png) · [Steam-format ZIP](dist/Last-Train-4K.zip)

The silent review video is 3840 × 2160 at 30 fps. Three apartments change on a scripted schedule to demonstrate their masks. A passerby and a meteor appear early for review. The screensaver runs its own clock.

## Optional local day and night

[Watch moonrise in 4K](review/moonrise-4k.mp4) · [Compare eight phases](review/moon-phases.png) · [Evening sky in 4K](review/moon-evening-4k.png)

The moving Moon follows the current phase offline. The 20-second film shows a waning gibbous Moon from the evening of December 26 into the morning of December 27, 2026, at UTC−8. The phase sheet shows a waxing crescent through full across the top, then a waning gibbous through new across the bottom. The last panel intentionally shows an empty sky. Recreate these previews with `npm run moon:review`.

[Original day and night time-lapse](review/local-time-4k.mp4) · [Compare four times of day](review/local-time.png) · [Download Last Train Cycle](dist/Last-Train-Cycle-4K.zip) · [Open the local version](dist/Last%20Train%20Cycle/index.html)

Last Train Cycle installs alongside Last Train. The 24-second film advances the clock from 4 AM to 9 PM with scripted window changes. The train and steam move at their usual pace. The four stills show morning, noon, sunset and night in reading order.

The screensaver reads local time on activation and follows it while running. The sky starts to brighten at 5 AM. The sun crosses the horizon around 6:30 AM and 6:30 PM. The night palette returns by 8 PM. These hours are artistic defaults for every season. No location, time service or permission is needed. A clock correction during a session takes about a minute per hour of difference. A new activation picks up the local time immediately.

The [lunar calculation](engine/moon.js) uses the device timestamp in UTC to estimate the angular separation of the Moon and Sun along the ecliptic. The illuminated fraction and bright side change continuously. It follows [Paul Schlyter’s orbital model](https://www.stjarnhimlen.se/comp/ppcomp.html) and is tested against [Fred Espenak’s UTC phase tables](https://www.astropixels.com/ephemeris/phasescat/phases2001.html).

The Moon travels behind clouds and rooftops and fades in daylight. Its 12-hour path is tied to the illustrated sunrise, shifted by phase. A full Moon rises around sunset, a last-quarter Moon around midnight, and the new Moon disappears. See [NASA’s guide to the lunar phases](https://science.nasa.gov/moon/moon-phases/). Local horizon crossings are approximate. No coordinates are collected. The default northern view lights the right side when waxing. Set `moon.southern` in the scene definition and rebuild to mirror the disc.

The [cycle scene](scenes/last-train-cycle/pack.js) owns the palette schedule and solar arc. Its [lighting code](scenes/last-train-cycle/bake.js) prepares matching exposures of the approved city, rail and apartment masks. The renderer blends complete exposures and draws sunlight through a skyline and cloud mask. A session's light stays in the same window through each transition. Daylight is local to each device and never changes the shared population.

- Use `npm run cycle` to build this variant separately, then `npm run steam -- cycle` to install it. Choose Last Train Cycle in Steam. To return to the approved night scene, choose Last Train.
- The downloadable cycle runs offline with the illustrated windows lit. A build with the [staging endpoint](server/README.md) configured also creates `Last-Train-Cycle-Online-4K.zip`. Install that version with `npm run steam -- cycle-online`.
- Use `npm run cycle:check` after both variants have been built to compare night frames, check wake behavior and test the light transitions. Use `npm run cycle:review` to refresh the original day and night preview and stills with the current renderer.
- The extra exposures use more memory than the night build. Test startup time, frame pacing, memory and power consumption on the actual Steam device before release.

## View the artwork

Open [the standalone HTML](dist/Last%20Train/index.html) or extract the ZIP and open its index.html. Keep the folder intact. The offline art preview preserves the original lighting, runs the train and incidental animation, and makes no network requests. It never generates fake visitors. Only connected builds vary apartment lights with sessions.

For a SteamOS trial, extract the ZIP so that the entry point is `~/.steam/root/config/uioverrides/screensavers/Last Train/index.html`. Use the actual Steam root on other installations. In Steam's Big Picture settings, open Customization and select Last Train under screensavers. [Valve's custom screensaver notes](https://store.steampowered.com/news/posts/?enddate=1791934733&feed=steam_community_announcements) describe the override folder. To remove the preview, select a different screensaver and remove only the Last Train folder.

Alternatively, run `npm run steam -- art` from this folder after building. Use `npm run steam -- check` for a separate diagnostic view showing the host, frame rate and display dimensions. It never occupies a room. The installer detects standard and Flatpak Steam folders. Set `STEAM_ROOT` for a custom location. Add `--replace` to back up and update an existing installation.

**Update everything at once** with `npm run update`. It rebuilds every scene under the 8 GB memory cap, removes only this project's old folders and backups from the screensaver folder, and installs the new builds. Online packages are included when `PRESENCE_URL` is set in the environment or in a local `.env` file. Add `--no-build` to reinstall what is already in `dist/`.

Steam controls the idle timer and wake behavior. No installation or system changes have been made. Discovery, rendering and wake behavior still require a Steam Machine test.

## Connected development build

[Compare midnight and noon](review/shared-city.png) in two simulated sessions at the same instant. Run `npm run cycle` alongside the standard build and open http://127.0.0.1:5173/cycle/ after starting the server. Both paths share one room. Use `npm run cycle:check` to repeat the two-time-zone test without a network connection.

Use Node 22, npm and zip. Run `npm ci`, `npm run build`, then `npm start`. Open http://127.0.0.1:5173/ in two visible windows. Minimize or close one and watch the other apartment dim. A hidden page sends a leave and stops drawing. An unexpected disconnect has a five-second grace period. A silent connection expires after 30 seconds plus cleanup time.

The loopback server and Cloudflare Worker share the same message handlers and room allocation. Each visible session has a random token. The first 32 sessions light separate apartments. Additional sessions share the least occupied apartments, adding a small capped glow. A room stays lit until its last occupant leaves.

The [staging guide](server/README.md) covers deployment and testing. Building with `PRESENCE_URL=wss://HOST/presence` creates an additional online package. Install it with `npm run steam -- online`. The online saver waits ten seconds before joining on Steam. A long settings preview may still count as idle. Use the diagnostic package to test networking without occupying a room.

## Artwork and scenes

The original drawing is 1672 × 941. We preserve its entire composition by sampling it once onto a 3840 × 2160 canvas, with no generative redraw or crop. Its pixel detail comes from the source. The renderer keeps the full 4K buffer and fits it into the display, letterboxing other aspect ratios. It uses Canvas 2D and limits animation to 30 fps.

The five rooftop plumes use [a single moving density field per vent](engine/vapor.js). Each field follows the wind, rolls into smaller eddies and thins with height. A shared [breeze](engine/wind.js) wanders in strength and heading, so plumes lean right most of the time, stand up in lulls and sometimes blow back to the left. Gusts cross the city from near roofs to far ones. Distant plumes climb more slowly and shrug off small eddies. Weather differs each time the screensaver loads. The [background plate](scenes/last-train/clear.png) is sampled only behind the original steam trails. The scene starts with the plumes already flowing.

The vine, the window box, four potted plants and the two nearest antennas [move in the same breeze](engine/sway.js). They are [cut from the painting](scenes/last-train/plants.js) at build time, with the wall, haze or sky behind them repaired. Plants open in their painted pose, follow gusts as they cross the roofs and keep the light of the room beside them. Opened straight from disk they stay still, because a browser will not let the page read its own pictures there.

### What moves

[Train](review/train.mp4) · [Cat](review/cat.mp4) · [Rain](review/rain.mp4) · [Rooms and mist](review/rooms-and-mist.mp4) · [Background life](review/background-life.mp4)

- The [train](engine/train.js) pulls away or glides in with weight. Its windows light the viaduct and the puddles below.
- The [cat](engine/cat.js) breathes, flicks an ear, washes and looks up when a train passes.
- [Rain](engine/world.js) falls from storms overhead at three distances. Roofs darken, then dry over about an hour.
- Each [room](engine/rooms.js) has its own warmth and switches on in its own way. Five rooms sometimes watch a screen. None of this can light an empty room.
- [Cars](engine/street.js) pass behind the viaduct, mostly in the evening. Birds cross at first and last light. Clouds hide aircraft and meteors.

### Live sky

[A minute at real speed](review/live-real-speed.mp4) · [One hour in a minute](review/live-one-hour.mp4) · [Twenty skies](review/sky/sheet.png)

Last Train and Last Train Cycle draw a [WebGL sky](engine/sky.js) with volumetric clouds behind the city. [Weather](engine/climate.js) is a pattern that blows across the city, so fronts arrive from the horizon instead of fading in. The [sun and moon](engine/heavens.js) light the clouds according to how dense they are. The city answers: cloud shadows cross the roofs, sunlight leaves the walls when the sun is covered, wet roofs reflect the sky, and storms dim everything except lamps and occupied rooms. Every effect reads the same [world](engine/world.js), and each can be switched off under `sky.effects` in the [scene definition](scenes/last-train/pack.js). Weather follows world time, so all viewers share it. It is not a local forecast.

When frames keep arriving late, the [clouds lose detail](engine/pace.js) gradually, and regain it after a long smooth spell. Steam Check shows the current level.

The painted sky returns by itself without WebGL2, without a graphics chip, or when index.html is opened straight from disk. Use `npm start` to preview the live sky on a computer. `npm run live:check` tests both versions in Chromium and needs a GPU. Run both builds first. `npm run hour:check` plays an hour quickly and fails if memory grows. `npm run sky:stills` and `bash tools/sky-film.sh` recreate the stills and films.

Last Train adds a distant aircraft. Under the painted sky it also has occasional five-minute showers with fine rain and rooftop ripples, the first 12–25 minutes into a session. Under the live sky, rain follows the weather instead.

The [scene definition](scenes/last-train/pack.js) owns the 32 light regions, reflected light, train path, foreground exclusions, events and timing. The [authoring step](scenes/last-train/bake.js) generates an atlas of individual shadow masks. The train uncovers a narrow color-matched rail strip from the quiet study. The sky, facades, scenery and fire escapes remain registered. Small distant lights are decorative. The original light positions constrain this first set of rooms.

For another trusted scene, supply a folder under `scenes/` with its own pack.js and bake.js, then build with `SCENE_PACK=folder-name npm run build`. The authoring code runs locally at build time. The runtime expects a 4K backdrop named city, a shadows atlas and a tile per position, plus rail if using a passage. The shared renderer implements this first set of effects. Lantern Trail uses its own renderer and build command. Its scene folder contains the canopy model, maple leaves, lighting and presence layout. The shared service supports scenes with 32, 64 or 100 positions. The [scene plan](SCENES.md) describes future support for additional motion primitives and live swaps.

## Checks and remaining work

- `npm run check` builds, runs unit tests and exercises two instances of the packaged script with in-memory sockets and simulated visibility events. It renders the scene through a Skia canvas, compares the opening pixels outside the five vents with the approved source rendered directly at UHD, and writes the two review stills.
- `npm run browser` runs the additional browser and local WebSocket test where loopback and Chromium are available. Install the matching browser with `npx playwright install chromium` if needed.
- `npm run film` recreates the review clip and close-up with FFmpeg and libx264 after a default build.
- `npm run rain` recreates Night Shower with scripted room changes.
- [Handoff](HANDOFF.md) records the checks performed. [Project plan](PLAN.md) covers the longer-term work.
