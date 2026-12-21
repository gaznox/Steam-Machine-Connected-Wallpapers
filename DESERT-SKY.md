# Desert Sky (planned, not started)

A painted desert camp under a **real photograph** of the whole night sky. The sky turns exactly as it does over the viewer, about the celestial pole, at the speed of the Earth. It grew out of the Canyon Camp sketch in [concepts/sketches](concepts/sketches/all-six.png). Follow the [guide](REALISM-GUIDE.md) when the work starts.

## The idea

- The ground is painted pixel art: mesas, a river, saguaros, tents and campfires, a coyote.
- The sky is a real all-sky photo, not drawn stars. It is seen from the ground with a true horizon.
- A glowing tent is a person. The fires and tents light the sand and a little of the low sky.

## Choosing the photo

| Source | A real photo? | Size and terms |
| --- | --- | --- |
| [ESO Milky Way panorama](https://www.eso.org/public/images/eso0932a/), Serge Brunier | Yes, a mosaic of about 300 photos from Chile and La Palma | Free download 6000 × 3000, credit "ESO/S. Brunier", copyright Brunier. The 800-megapixel original must be requested from him |
| Axel Mellinger's all-sky panorama | Yes, sharper | Commercial licence, terms unchecked |
| [NASA Deep Star Maps 2020](https://svs.gsfc.nasa.gov/4851) | No, drawn from star catalogues | Up to 65536 × 32768, free. Already in sky coordinates. Only a fallback |

Start with the free ESO image for a prototype. Before release, ask Brunier (or Mellinger) for a larger file and a licence that covers sharing the screensaver.

**Sharpness.** A 4K screen showing about 100° of sky needs about 38 pixels per degree, so a full sky about 14,000 pixels wide. The free 6000-pixel file is 2.3 times too soft at 4K. It is fine for judging the idea.

**Memory.** A 16384 × 8192 texture is 512 MB. Keep only the part of the sky that ever rises at the chosen latitude, try 12288 × 6144 (about 290 MB), and measure with `npm run hour:check`. The GPU's largest texture size is probably 16384. Check it on the Steam Machine.

## How it works

1. **Reproject once, at build time.** The ESO image is laid out in galactic coordinates. Convert it to right ascension and declination, so turning the sky is one rotation.
2. **Turn it in the shader.** For each screen pixel, find its direction (altitude and azimuth) from the camera. Convert that to right ascension and declination using the viewer's latitude and the local sidereal time, then sample the photo. Stars near the pole circle; others rise and set.
3. **Real time by default.** The sky moves 15° an hour, about one pixel every six seconds at 4K. It matches the real sky outside. Keep a switch to speed it up for previews.
4. **Atmosphere near the horizon.** Fade and redden the photo toward the horizon (extinction), add a faint green airglow band, and a little haze that the fires warm. A bare photo against the ground would look pasted on.
5. **Ties into the shared world.** Use `heavens.js` for the sun: the photo appears through dusk and fades at dawn. Draw the moon separately. When it is up, it washes out the faint stars and the Milky Way, as it does in life. Weather from `climate.js` can hide the sky behind cloud.
6. **Ground stays painted.** The ground is drawn over the sky with a clean horizon mask. Tents and fires light the sand using the lamp recipe from Lantern Trail. Sparks rise with `world.wind`.
7. **Small real touches.** A slight twinkle on the brightest stars only, stronger near the horizon. Rare meteors that go behind the mesas. A satellite crossing in the hour after dusk.

## Phases

| Phase | Adds | Done when | Status |
| --- | --- | --- | --- |
| 1 Prototype | Free ESO image, reprojected, turning over the Canyon Camp sketch | A real-speed and a sped-up clip at 4K look like a real sky, not a turning picture | Not started |
| 2 The art | Painted desert from the image tool, unlit and lit plates, horizon mask | Still approved | Not started |
| 3 Sky and air | Horizon fade, airglow, dusk and dawn, moon washing out stars, cloud | Dusk to dawn film | Not started |
| 4 Camp lights | Tents as people, fires lighting sand and low haze, sparks in the wind | Empty, solo and full | Not started |
| 5 Life | Coyote, meteors, a satellite | One clip each | Not started |
| 6 Photo and licence | Larger file, licence, memory and speed on the Steam Machine | `hour:check` and `speed` pass | Not started |

## Risks to check first

- A wide-lens photo may look flat or fake once it turns. Check this in phase 1 before painting anything.
- Panoramas can hold ground, horizon glow or seams at their edges. Mask them.
- Licence. Do not ship the larger photo until the terms are in writing.
