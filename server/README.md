# Last Train presence service

The Cloudflare Worker is named `last-train-presence`. It has its own SQLite-backed Durable Object binding, its own rate limit and a single room named `world-v1`. No website credentials, IDs or window data are needed. The original Skyline Window service is independent.

## Staging procedure

Run from the project root with Node 22, npm and zip. The first two commands are local checks. A real deployment creates or updates Cloudflare resources and may incur charges. Use an authorized staging account, check that the Worker name and rate-limit namespace 716243 are available and verify the intended Wrangler account before publishing.

```bash
npm run check
npx wrangler@4.135.0 deploy --dry-run --config server/wrangler.toml
```

For an authorized launch, deploy the separate service with `npx wrangler@4.135.0 deploy --config server/wrangler.toml`. Use the HTTPS hostname returned by Wrangler in the following commands in place of HOST. Keep the same shell for the build and probe. The service URL is public configuration. It must never contain a secret.

```bash
export PRESENCE_URL=wss://HOST/presence
npm run endpoint
npm run build
```

The build always emits the offline artwork and a diagnostic package. Supplying a valid endpoint additionally emits `dist/Last-Train-Online-4K.zip`. The diagnostic package then tests the configured endpoint using the read-only probe. The offline artwork stays disconnected. The endpoint test uses the expected Steam origin to check the server configuration. Only an actual Steam launch can verify its browser origin and network permissions.

## On-device acceptance

1. Install the diagnostic folder with `npm run steam -- check` or extract the matching ZIP into Steam's screensaver overrides. Use Steam's Preview button. Check the host, visible duration, frame rate, canvas and viewport dimensions. With a staging endpoint configured, the socket line should say Connected. The diagnostic never joins the room.
2. Install the online package on two Steam machines. Allow a real idle launch. Check the first apartment and then a second within a few seconds of the second machine's ten-second warmup. Wake the second machine by controller. Confirm the first machine sees a fade, then repeat with a keyboard and suspend.
3. Disconnect one machine, test short and long interruptions, then restore connectivity. Verify an abrupt power loss releases the apartment after the lease and the other machine can still animate. Check the service after a new Worker version and repeat with existing connections.
4. If the checker reports a different host, inspect the browser origin on that device before changing the origin policy. Avoid broadening the allowlist. Verify sustained frame rate, power, long sessions, network costs and concurrent load before distribution.

## Protocol and limits

- `GET /health` returns service identity and protocol version only. `/presence` upgrades to WebSocket. Steam override origins and an optional exact HTTPS `STAGING_ORIGIN` are accepted. The exposed Worker checks the origin and applies a per-location limit of 40 handshake attempts per minute per connecting IP. Origin checks cannot prove the caller is a real Steam machine.
- The first frame must be `probe` or a version 1 JSON hello carrying an ephemeral random UUID and a supported capacity. A probe receives `ready-v1` and closes without entering. The hello receives a snapshot with counts and the viewer's own slot. Only those counts are public. Changes are coalesced for 100 ms. Challenges and manual toggles from the website are unsupported.
- The visible renderer sends `renew` every ten seconds. A normal wake sends `leave`. A five-second grace covers a broken connection. A 30-second lease and alarm handle missing heartbeats. A replacement socket for the same token retains the assigned positions. Active sockets carry their own assignments across hibernation. No historical occupancy table is stored.
- The room handles up to 1,024 active sessions and 64 additional pending connections. Tiers 32, 64 and 100 share one population. Empty positions fill first. Overflow lights use a capped glow and dim as occupants leave. First-in order spreads early viewers across the authored composition.
- The app sends no Steam identity, location, input history or audio. The network provider processes connection metadata including the client IP for rate limiting. No application logging of tokens or addresses is enabled. Review account-level retention and cost settings before release.
- The local loopback development server uses the same room and message handlers with a different entry point. It is only for local testing. The Worker follows Cloudflare's [WebSocket hibernation guidance](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) and [rate-limit binding format](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/).
