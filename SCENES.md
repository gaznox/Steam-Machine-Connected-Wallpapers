# Scene packs

[Return to the screensaver plan](PLAN.md)

A scene pack owns the picture, the places that respond to people, the way light behaves, the ambient motion and the complete event list. Each pack should work in isolation. Installing one new theme should require only a new folder and a package build. The first proof is to swap a city fragment for a forest clearing before finishing the city.

## What changes with a scene

| Pack | One idle session | Always present | Occasional events | Rare event |
| --- | --- | --- | --- | --- |
| Last Train | A lit apartment with spill on the brick | Clouds, steam, a cat, moonlit puddles | Train crosses the gap, curtain moves in an occupied room | Meteor appears between clouds |
| Fantasy | A lantern in a terraced citadel | Mist beneath the keep, banners, waterfall | Messenger crosses a bridge, a lantern casts a passing shadow | A distant winged silhouette crosses the moon |
| Forest | A luminous firefly that stays near a particular fern | Silver stream, shifting leaves, drifting low fog | Deer at water's edge, falling leaves | Moonbeam reveals a hidden path |
| Blue Harbor | A hillside home with a reflection on the inlet | Ripple bands, harbor markers | Ferry and its wake, swaying flowers | A pod surfaces beyond the bridge |

These are independent catalogs. In the forest, keep ambient pollen dim and visually distinct from the fireflies. A firefly can hover and breathe gently, but it stays visibly luminous until its session ends. No random event can simulate a new participant.

## Boundaries

- **Steam host** owns activation, visibility, suspension, teardown, local preferences and pack selection. It offers a development preview isolated from production presence.
- **Presence client** owns the connection, lease, recovery, current population and caller's assigned position. It survives an in-process theme change. No art files or game-specific objects travel over the wire.
- **Shared renderer** owns the pixel canvas, compositing, masks, glow, sprite animation, paths, weather primitives, budgets and resource release. It accepts generic layers, points, regions and tracks. It knows nothing about apartment floors or castles.
- **Event scheduler** supplies a seeded clock, eligibility checks, weighted choices, cooldowns and concurrency limits. Every actual event, condition, route and sprite comes from the current pack. Default event list is empty.
- **Scene pack** declares the data below. Use local data and art with a validated set of effects. If a future scene needs a new effect, add a tested reusable primitive to the engine. Do not run arbitrary pack scripts or load external code.

## One population, many layouts

A position is a small integer. An **anchor** is a named place in the drawing that represents one or more idle sessions. It can be a fixed region, a point or a confined moving sprite. An ordered list of anchors translates positions into art.

1. Start with a small set of supported capacities, for example 64, 128, 256, 512 and 1,024. Choose the largest tier the scene can clearly show after the art review. These are proposed tiers, independent of image resolution. Smaller test tiers are useful for fixtures.
2. The room tracks one membership list. For each supported capacity, it maintains a separate assignment of **everyone** to positions. On join, prefer free positions in a low, lightly randomized range. Each pack interleaves near and far sites and spreads its first positions across the composition. Never move existing lights just to fill a gap.
3. Send only the chosen tier's snapshot, count changes and caller's position to each client. Clients on the same pack version therefore see the same rooms occupied, even if they join late. No scene name, asset manifest or server-side building generator is required.
4. If all positions are busy, add the session to a least-loaded position. Let brightness or halo radius grow with a cap. If departures leave gaps, allow existing shared lights to persist until those sessions leave. New arrivals use free positions first. This trades perfect redistribution after a crowd for visual continuity.
5. A theme change to the same capacity reuses the current state directly. For another capacity, request that tier's snapshot with a fresh subscription revision over the same socket. Keep the lease alive once. Ignore late messages for the old revision. A person changing scenes never adds an extra resident.

For example, three idle machines contribute a total of three to every tier. In the city they might light a top-floor apartment, a room across the tracks and a room beside the cat. In a small forest they might light three fireflies by the stream. When one machine wakes, the matching light fades in both scenes. No scene-specific event has to know who left.

## Proposed folder template

```text
scenes/last-train/
  scene.json          identity, format version, canvas, safe area, capacity
  layers.json         ordered layers, compositing, masks and color ramps
  anchors.json        ordered presence targets, masks, glow and depth
  ambient.json        continuous motion and weather states
  events.json         timed events, weights, exclusions and curves
  paths.json          named routes, perches, areas and clipping regions
  art/                unlit planes, lit variants, spill and foreground masks
  sprites/            sprite sheets and frame metadata
  preview.png         still for the local picker or installer
  credits.md          provenance and redistribution terms
```

The editable source can be a layered drawing or a flat unlit PNG plus hand-drawn masks and sprite sheets. A single picture is sufficient for a static backdrop. Independent lighting needs anchors, and moving objects need clean scenery behind them. The build step should export aligned planes, compact textures and an anchor lookup from one source. A unique ID image is convenient for lots of windows. A list of points and constrained paths is simpler for fireflies.

### Example data fragments

Illustrative values only. The production coordinates come from the approved pixel layout. The first definition ties an interior and its spill to the same presence value. The second attaches a sprite to a small area.

```json
[
  {
    "id": "landing-3",
    "kind": "region",
    "layer": "west-brick",
    "mask": "pane-3",
    "litArt": "curtain-amber",
    "spill": "sill-3",
    "tags": ["interior", "near"]
  },
  {
    "id": "fern-7",
    "kind": "sprite",
    "layer": "stream-bank",
    "sprite": "gold-firefly",
    "path": "fern-7-hover",
    "tags": ["clearing", "near"]
  }
]
```

These two entries belong in different packs. An example Last Train event follows.

```json
{
  "id": "eastbound",
  "group": "prominent",
  "weight": 3,
  "cooldownSeconds": 300,
  "durationSeconds": [10, 16],
  "tracks": [
    {"kind": "followPath", "sprite": "train", "path": "viaduct", "layer": "rails"},
    {"kind": "reflectedLight", "source": "train", "mask": "roof-puddles"}
  ]
}
```

### Timing and switching

Use separate schedules for small details, prominent events and weather. Choose an eligible event by weight after a randomized delay. Conditions can include weather, visibility, time in scene and occupancy of a tagged anchor. If no event qualifies, wait quietly. For a room silhouette, select a large occupied interior, clip to its panes, and stop when the occupancy drops to zero. Generate animation locally. Shared occupancy is synchronized. Local events may differ between homes.

In the first release, build each selected pack as a self-contained Steam screensaver folder. Steam's picker can select the installed theme. Keep an internal loader for authoring and future rotation. A later optional rotation can choose a pack once per activation. Avoid automatic cuts during viewing by default.

For a live swap, validate the replacement, prepare its assets within a memory budget, resolve occupancy, then switch on a frame boundary with a short fade. Cancel all old timers, particles, routes and async loads. Dispose of the old textures and buffers. If validation or loading fails, keep the current scene. Cold startup needs a bundled, quiet fallback. The fallback remains silent and does not create an extra session.

## Authoring and test checklist

1. Approve a lit reference and an empty lighting study. Lock composition and pixel scale. Mark the area visible on every supported aspect ratio.
2. Paint the empty scene, then the controllable lights, foreground occluders, effects and paths. Preview each anchor in isolation and all together. Check that every live position has visible pixels after occlusion.
3. Validate schema version, unique IDs, local file paths, dimensions, capacity, target references, sprite bounds, timing ranges, resource budgets and a complete list of positions. Reject invalid packs with an actionable build error.
4. Preview a fixed random seed at empty, solo, sparse, busy, full and overflow loads. Force every event and test exclusions. Inspect a late join, a wake during an event and a dropped connection. Production never exposes the preview controls.
5. Automated invariants include the sum of each tier's counts equaling the global session count, identical snapshots for clients on the same tier, no duplicate lease on swap, no occupancy change from an event and no activity after disposal. Test a missing texture, stale subscription response and 100 alternating loads. Track memory after warmup.
6. Record a real Steam Machine visual pass and package size before release. Adding a forest should require no edits to the city, network protocol or server when it uses an existing tier.
