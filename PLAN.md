# The Skyline Window · Steam screensaver

**Approved visual direction — A · Last Train**  
Design plan for the new project. The original web project remains separate. The still below is a reference for composition and mood. Its glowing rooms and train are examples of live elements.

![Last Train, the approved night city concept](concepts/last-train.png)

[Scene pack design](SCENES.md) · [Alternate study · Blue Harbor](concepts/blue-harbor.png) · [Concept prompts](concepts/PROMPTS.md)

## What someone sees

Steam goes idle. Moonlight catches the wet edge of a roof. A cat sits above the tracks. One apartment warms up behind a fire escape, picking out a plant and a strip of brick. That's your light. As other screensavers come on around the world, other rooms light up. A train occasionally crosses the gap. When you pick up the controller, Steam returns immediately and your room fades on everyone else's screen.

The scene is silent. No audio files, audio initialization, HUD, names, mouse interaction, visible counters, prompt to interact or persistent logo. No system-wide input monitoring. A person can understand the idea by noticing a single change.

**One shared population across all themes.** Each running, visible screensaver contributes one anonymous session. A person watching the forest can light a room in my city. I can light a firefly in their forest. Neither needs to know which scene the other chose. This is a proposed default. The service counts screensaver sessions, not unique Steam accounts.

## Last Train art direction

| Keep from the approved study | Give it a job in the live scene |
| --- | --- |
| Left brick building, diagonal fire escape | Put the first few arrivals in prominent rooms across different buildings. Let light hit a sill, the underside of a railing and a few bricks. |
| Cloud gap and small moon toward the right | Keep the brightest area of sky away from the nearest rooms. Slowly passing clouds change roof highlights and wet surfaces together. |
| Middle distance viaduct | Leave the track empty most of the time. A train disappears behind foreground buildings and carries a narrow moving reflection. |
| Cat, plants and wet roof on the right | A second place for the eye to settle. Occasional ear flick, tail curl or stretch. Preserve the silhouette against the haze. |
| Hazy stepped towers | Use depth, dim roof beacons and atmospheric light to keep the shape legible at low occupancy. Reserve recognizable apartment illumination for real sessions. |

**Light belongs to a room.** Start with a cool, fully unlit plate. Paint a separate lit interior and short-range spill for each addressable room. A window's panes, reflections and spill share one control. Railings and mullions stay in front. Vary the tungsten warmth, curtains, lamps and plants with a few cool rooms. Keep bright edges crisp and halos small. Test a crowded city with a fixed exposure curve so a busy block still has individual rooms. Never dim all other rooms abruptly when someone arrives.

**Design for the first person.** Even if there are no online neighbors, the moon, viaduct lamps, roof reflections and drifting steam carry the composition. Render an offline-local light for the actual viewer once the saver is visible. When connected, use the assigned room for that light. Keep it on a brief disconnect. Let stale neighbors expire and keep the scenery running. No synthetic residents in release builds.

![Quiet lighting study with empty tracks](concepts/last-train-quiet.png)

*Empty lighting study between trains. The sky and bridge carry the scene. The stills differ slightly in geometry. Build both states on the same production canvas to prevent movement when a light changes.*

### Motion and surprises

The camera rests. Draw animation on the pixel grid, varying the timing of loops so the city never resets as one. The following ranges are starting points for a living-room viewing test.

| Layer | Timing | Example and limits |
| --- | --- | --- |
| Ambient | Continuous | Long cloud drift, rooftop steam rising and dissolving, intermittent droplet rings in puddles. Keep most pixels still. |
| Small detail | Every 25–90 seconds | A cat glances down, a leaf trembles or a shadow crosses an occupied room. A dark room can never host an interior event. |
| Passing event | Every 3–7 minutes | A 10–16 second train passage, or a distant aircraft. Give the train a minimum interval of five minutes. |
| Weather | Occasional 10–25 minute phases | Fine rain gradually wets exposed surfaces. Keep some long clear spells. No lightning flashes. |
| Rare sight | About once per 30–90 minutes in aggregate | A brief meteor through clear sky, or the cat moves to a different perch. Some sessions will see neither. |

Launch with steam, clouds, the cat, a passing silhouette, a train and a rare meteor. Add changing rain after the dry scene holds up. Randomize the first delay. Never guarantee an attraction on startup. Limit the scene to one prominent event at a time. Drop missed events after suspension. Events may change reflections and cast shadows, but only presence can light or extinguish a room. [Scene rules and authoring](SCENES.md) cover the scheduler.

## How it fits Steam

Valve's [October 13 Steam client notes](https://store.steampowered.com/news/posts/?enddate=1791934733&feed=steam_community_announcements) document custom screensavers in Settings → Customization, the override directory and the bundled bouncing-logo example. The installed Flatpak example here contains an HTML entry point, CSS and JavaScript using animation frames.

Package a self-contained folder with relative asset paths and a local JavaScript bundle. Install under `~/.steam/root/config/uioverrides/screensavers/Last Train/` on a standard SteamOS installation, resolving the actual Steam root at install time. Keep artwork local. Steam handles the idle interval, game exclusions, wake input and suspend settings. The initial distribution can be a versioned ZIP with installation, privacy, update and removal instructions. Never patch Valve's files or change a user's power policy.

**First engineering test on Steam Machine.** Use a tiny disposable test scene and staging endpoint. Confirm discovery, distinguish real activation from any settings preview or preload, record the visible, hidden and teardown behavior, verify WebGL2, image loading and an outbound secure WebSocket, and try wake, sleep and resume. Confirm the actual origin and timer behavior. The installed example establishes the file format only. These runtime capabilities still need hardware verification.

- If WebGL2 fails, test a low-resolution Canvas 2D compositor with precomputed glow sprites.
- If sockets fail, test permitted HTTPS snapshot and lease requests with backoff. If all outbound access is blocked, the native package can run locally. Evaluate a separate opt-in companion or standalone mode before promising networked behavior. Do not bypass Steam restrictions.
- If the host never reports dismissal, stop renewal when visible frames stop and use the short server expiry below. If settings preview and real idle cannot be distinguished, resolve that before counting previews as players.

## Presence and reliability

Use a separate Cloudflare Worker and Durable Object for this screensaver. Begin with one authoritative room worldwide. Keep the original website and its visitors outside the new population. Run a local room and a staging room for tests.

| Moment | Client | Server and other viewers |
| --- | --- | --- |
| Genuine activation | Show local art immediately. Open one secure connection with a fresh random token held in memory. | Assign a free position, send the current snapshot, its sequence and the caller's position. Broadcast the change. |
| First second | Show existing lights at their settled values. Warm the viewer's own room in about 1.5 seconds. Avoid lighting the whole city in a startup wave. | Other clients ease the new room on. A quick departure reverses from the current brightness. |
| Visible | Renew every 10 seconds only while receiving visible frames. | Renew a 30-second lease. Send batched changes only. Clients animate locally. |
| Normal wake or hide | Cancel renewals, retries and animation. Send a best-effort leave and close. Never delay Steam's return. | Release immediately on a confirmed leave. Other viewers see the light fade over about 3 seconds. |
| Lost network, crash or suspend | Retry with randomized backoff while visible. Reuse the token only for this activation. | Hold a short reconnect grace for an unexpected close. Expire silent sessions within 30 seconds of the last renewal plus sweep time. Old sockets cannot release a replacement session. |
| Recovery | Reconcile a fresh snapshot. Clear stale neighbors if data remains unavailable. | Reject stale updates by sequence and room generation. Rebuild state after server restart from reconnecting active clients. |

Send compact occupancy counts keyed by position, never per-frame visuals. Use a sequence gap to request a fresh snapshot. Cap queues and reconnect rate, validate message types and sizes, and make leave idempotent. No Steam ID, names, locations, device fingerprints, presence history or chat. The service sees connection metadata such as IP addresses. Review infrastructure logging, minimize retention and disclose network behavior before distribution. Offer an offline-only package or local setting. Anonymous clients can imitate sessions, so apply sensible join and connection limits without treating a shared household as one player.

**Capacity.** The scene format permits different numbers of lights. Within capacity, each session gets a distinct light. Above it, several sessions may share one light. A departure reduces its glow and the last departure extinguishes it. Small scenes can reach this point earlier. See [mapping and overflow](SCENES.md#one-population-many-layouts). Load-test fan-out, memory, reconnect bursts and operating cost before launch. Batch changes and measure throughput before adding regional relays. Avoid splitting the world into unrelated cities.

## Starting from the original project

The reference checkout is `~/Github/The Skyline Window`. Reuse tested pieces selectively in `~/Github/The Skyline Window 2`. Keep the new build independent of the sibling checkout.

| Original component | Decision |
| --- | --- |
| `src/render`, `src/state/windowState.ts`, `src/city/generate.ts` | Keep pixel scaling, depth, occlusion, lighting, state textures and fades. Move city-specific drawing into Last Train. Allow shaped masks and sprite anchors in other packs. |
| `src/sim/windowEvents.ts` and weather | Keep weighted timing and testing patterns. Move the catalog, dependencies and art into each pack. Cancel an interior performance if its room empties. |
| `src/net/presence.ts`, `src/net/wire.ts`, `server/src/room.ts` | Keep snapshot, delta and reconnect concepts. Replace tab presence, per-city checksums, building selection and manual toggles with lifecycle leases and neutral positions. |
| `server/src/windows.ts`, `src/net/assign.ts` | Remove the server's need to generate buildings. Use capacities and a local authored ordering. The existing metadata marks 864 middle and 132 near windows as occupiable. Recount visible sites for the new art. |
| `src/main.ts`, `src/audio`, `public/audio` | Build a small screensaver entry point. Exclude the website's simulation, HUD, hover, click, glass frame, pointer parallax, audio code and recordings. |

## Build and acceptance sequence

1. **Art approval and Steam proof.** Last Train was selected. Next verify Steam behavior on the target device. Make a production pixel study of the left facade, a dark pane, its lit twin and the occluding stair. Check it from couch distance before drawing every window.
2. **Pack system first.** Load a city fragment and a tiny forest test fixture with different masks, motion and events. Swap repeatedly without reconnecting, leaking assets, leaving trains in trees or changing the shared count. Pass automated validation of both packs.
3. **Vertical slice.** Two real clients use a staging room. Check a join, normal wake, network loss, abrupt exit and recovery. Verify one city light and one forest light respond to the same session. No release depends on an event successfully completing.
4. **Finish the city.** Paint the unlit scene, addressable interiors, reflected light, masks, paths and sprites. Inspect empty, solo, sparse, half-full, full and overflow states. Review a full-length train passage and a 20-minute quiet run before adding weather.
5. **Release rehearsal.** Check installation, upgrade, offline startup and removal. Test a slow connection, old/new packs, a service restart, a crowded room and an overnight soak. Record measured power, memory, frame timing, bandwidth, wake reliability and server cost. Ship only after real-device validation.

Start with a 480×270 art grid (4× at 1080p and 8× at 4K). Compare a 640×360 crop study if the curtains or railings lose clarity. Use nearest-neighbor integer scaling, extend nonessential sky and roof margins for other aspects, and protect all live positions. Target a 30 fps cap with lower-rate sprite animation and a 15 fps economy mode. Use low-resolution effects buffers even on 4K TVs. Avoid static bright features, let the moon and highlights move gradually, respect display sleep and provide a dimmer profile. These measures cannot guarantee burn-in prevention.

For each feature, pair automated tests with visual checks in the running build. Include 720p, 1080p, 4K and 16:10. Log screenshots, device details and unresolved issues in the new project's handoff. The concept stills are design references only. No runtime or hardware test has been performed yet.
